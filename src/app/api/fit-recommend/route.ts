import { NextResponse } from "next/server";
import { categories, getProduct } from "@/lib/data";
import { evaluateSize, recommend, type BodyInput, type Preference } from "@/lib/engine";
import { askLLM, LlmError } from "@/lib/llm";

const PREF_LABEL: Record<string, string> = {
  slim: "슬림",
  regular: "정핏",
  overfit: "오버핏",
  wide: "와이드",
};

/**
 * PRD §6.3 — 엔드포인트 하나, `size` 유무로 모드가 갈린다.
 *  - size 생략 = 배지 모드: 전 사이즈 rule 계산, LLM 없음 (진입 시 1회)
 *  - size 지정 = 설명 모드: 해당 사이즈 rule + GPT 2문장. LLM 실패 시 aiText null — 지어내지 않는다.
 */
export async function POST(req: Request) {
  let payload: {
    productId?: number;
    body?: BodyInput;
    preference?: Preference;
    size?: string;
  };
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const { body, preference, size } = payload;
  const product = getProduct(Number(payload.productId));
  if (!product) return NextResponse.json({ error: "unknown productId" }, { status: 404 });
  if (!body || !preference?.top || !preference?.bottom) {
    return NextResponse.json({ error: "body/preference required" }, { status: 400 });
  }

  if (size === undefined) {
    const r = recommend(categories, product, body, preference);
    return NextResponse.json({
      mode: "badge",
      recommended: r.recommended,
      noneWearable: r.noneWearable,
      sizes: r.results,
    });
  }

  if (!product.sizes.includes(size)) {
    return NextResponse.json({ error: "unknown size" }, { status: 400 });
  }

  const result = evaluateSize(categories, product, body, preference, size);
  const { noneWearable } = recommend(categories, product, body, preference);

  // LLM 프롬프트 — PRD §8.1: 들어가는 건 여유량 + 신축성뿐. 리뷰·소재 텍스트를 먹이지 않는다.
  const prefKey = preference[product.category.code];
  const easeLines = result.axes
    .filter((a) => a.ease !== null)
    .map((a) => `${a.label} 여유 ${(a.ease as number) >= 0 ? "+" : ""}${(a.ease as number).toFixed(1)}cm`)
    .join(", ");

  let aiText: string | null = null;
  let aiError: string | null = null;
  try {
    aiText = await askLLM(
      "너는 무신사 상품 상세의 핏 설명 도우미다. 주어진 여유량과 신축성 외의 근거를 지어내지 않는다. " +
        "숫자(cm)를 문장에 그대로 쓰지 않는다. 한국어로 자연스러운 2문장만 출력한다.",
      `사용자는 ${PREF_LABEL[prefKey] ?? prefKey} 핏을 원함.\n` +
        `${easeLines}.\n` +
        `상품 신축성: ${product.stretch.value ?? "정보 없음"} — 그만큼 허용 여유폭을 넓게 잡았음.\n` +
        `선택한 사이즈 ${size}의 핏을 설명해줘.`,
    );
  } catch (e) {
    aiError = e instanceof LlmError ? e.kind : "unknown";
  }

  return NextResponse.json({ mode: "explain", size, result, noneWearable, aiText, aiError });
}
