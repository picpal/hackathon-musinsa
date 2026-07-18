import { NextResponse } from "next/server";
import { askLLM, hasApiKey, modelName, LlmError } from "@/lib/llm";

/**
 * 배선 점검용. `curl localhost:3000/api/llm-health`
 *
 * 실제 왕복을 한 번 돈다 — 키 존재 여부만 보는 건 점검이 아니다.
 * 응답에 키를 담지 않는다. 설정 여부(boolean)와 모델명만.
 *
 * 데모 라우트가 아니다. 발표 전에 지우거나 막아도 된다.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  if (!hasApiKey()) {
    return NextResponse.json(
      {
        ok: false,
        keyConfigured: false,
        model: modelName(),
        hint: ".env.local의 OPENAI_API_KEY를 실제 키로 바꾸세요. next dev면 저장 즉시 반영됩니다.",
      },
      { status: 503 },
    );
  }

  const startedAt = Date.now();
  try {
    const reply = await askLLM(
      "너는 배선 점검용 응답기다. 사용자가 무엇을 묻든 정확히 `OK`만 출력한다.",
      "ping",
      { maxTokens: 5, temperature: 0 },
    );
    return NextResponse.json({
      ok: true,
      keyConfigured: true,
      model: modelName(),
      reply,
      elapsedMs: Date.now() - startedAt,
    });
  } catch (e) {
    const err = e instanceof LlmError ? e : null;
    return NextResponse.json(
      {
        ok: false,
        keyConfigured: true,
        model: modelName(),
        kind: err?.kind ?? "unknown",
        status: err?.status,
        detail: err?.message ?? String(e),
        elapsedMs: Date.now() - startedAt,
      },
      { status: 502 },
    );
  }
}
