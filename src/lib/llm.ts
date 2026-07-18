/**
 * OpenAI 호출 래퍼. **서버에서만 부른다** — 라우트 핸들러 / 서버 컴포넌트.
 * 클라이언트 컴포넌트에서 import하면 키가 번들에 박힌다.
 *
 * SDK를 쓰지 않고 fetch로 간다. 호출 지점이 하나뿐이고, 설치·버전 드리프트가 없다.
 *
 * 이 파일은 "말을 만드는" 곳이다. 핏 판정은 여기서 하지 않는다 —
 * CLAUDE.md §API 계약: 판정은 규칙 계산부, LLM은 설명 문장만.
 */

const ENDPOINT = "https://api.openai.com/v1/chat/completions";
const TIMEOUT_MS = 15_000;

/** 호출부가 원인별로 다르게 대응할 수 있게 종류를 남긴다. 메시지에 키는 절대 담지 않는다. */
export type LlmFailure =
  | "no_key" // .env.local 미설정
  | "auth" // 401 — 키가 틀렸거나 만료
  | "rate_limit" // 429
  | "timeout"
  | "bad_request" // 400/404 — 우리 쪽 배선 문제 (모델명·바디 형태)
  | "upstream" // 5xx
  | "network";

export class LlmError extends Error {
  constructor(
    readonly kind: LlmFailure,
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "LlmError";
  }
}

export function hasApiKey(): boolean {
  const key = process.env.OPENAI_API_KEY;
  // 플레이스홀더가 남아 있으면 키가 없는 것으로 친다. 401을 기다리느라 15초 쓰지 않는다.
  return !!key && !key.includes("PLACEHOLDER");
}

/**
 * 기본값은 gpt-5.4-nano — 2026-07-18(본선일) 결정, PRD §15.1 비용표와 같은 모델.
 * 이전 기본값 gpt-4.1은 4o-mini와의 A/B(실제 핏 프롬프트 각 4~5회)로 골랐던 값이다:
 * 지연 중앙값 1036ms vs 1536ms, 신축성 언급 4/4 vs 2/4. 5.4-nano는 본선 전에
 * 같은 프롬프트로 스모크 테스트하고, 문제가 보이면 OPENAI_MODEL=gpt-4.1로 즉시 롤백한다.
 */
export function modelName(): string {
  return process.env.OPENAI_MODEL || "gpt-5.4-nano";
}

/**
 * 시스템/유저 프롬프트 → 텍스트 한 덩이.
 * 실패하면 LlmError를 던진다. 호출부가 "설명 없이 수치만" 폴백을 결정한다 —
 * 여기서 문장을 지어내 채우지 않는다 (CLAUDE.md §1).
 */
export async function askLLM(
  system: string,
  user: string,
  opts: { maxTokens?: number; temperature?: number } = {},
): Promise<string> {
  const key = process.env.OPENAI_API_KEY;
  if (!key || key.includes("PLACEHOLDER")) {
    throw new LlmError("no_key", "OPENAI_API_KEY가 .env.local에 없습니다.");
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: modelName(),
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        // max_tokens가 아니라 max_completion_tokens를 쓴다. 4o/4.1은 둘 다 받지만
        // 추론계열(o시리즈 등)은 max_tokens를 거부한다. 모델을 갈아도 안 깨지는 쪽으로.
        max_completion_tokens: opts.maxTokens ?? 300,
        // temperature는 명시했을 때만 보낸다. gpt-5 계열(5.4-nano 포함)은 기본값 외
        // temperature를 400으로 거부한다 — gpt-4.1로 롤백해도 동작이 같도록 생략이 기본.
        ...(opts.temperature !== undefined ? { temperature: opts.temperature } : {}),
      }),
      signal: ctrl.signal,
    });
  } catch (e) {
    if (e instanceof Error && e.name === "AbortError") {
      throw new LlmError("timeout", `${TIMEOUT_MS}ms 안에 응답이 없습니다.`);
    }
    throw new LlmError("network", e instanceof Error ? e.message : "네트워크 오류");
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    // OpenAI 에러 바디에는 키가 들어 있지 않다. 그대로 읽어서 원인만 옮긴다.
    const detail = await res.text().catch(() => "");
    throw new LlmError(kindOf(res.status), trim(detail) || res.statusText, res.status);
  }

  const json = await res.json();
  const text = json?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) {
    throw new LlmError("upstream", "응답에 본문이 없습니다.", res.status);
  }
  return text.trim();
}

function kindOf(status: number): LlmFailure {
  if (status === 401 || status === 403) return "auth";
  if (status === 429) return "rate_limit";
  if (status >= 500) return "upstream";
  return "bad_request";
}

/**
 * 에러 바디를 응답·로그에 내보내기 전에 다듬는다.
 *
 * 키를 지우는 게 핵심이다. OpenAI는 401 본문에 보낸 키를 되돌려준다 —
 * 자기들이 가운데를 가리지만 앞뒤는 남는다("sk-proj-*****test").
 * 그대로 흘리면 오타난 진짜 키 조각이 브라우저와 로그에 박힌다.
 */
function trim(s: string): string {
  const flat = s
    .replace(/sk-[A-Za-z0-9_*-]+/g, "sk-[REDACTED]")
    .replace(/\s+/g, " ")
    .trim();
  return flat.length > 300 ? `${flat.slice(0, 300)}…` : flat;
}
