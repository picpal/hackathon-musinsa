import type { Product } from "./types";

/** mock/trends.json 스키마 — tools/build_trends.py 산출물과 1:1 */
export interface Trend {
  trend_id: string;
  name: string;
  category: "top" | "bottom";
  attributes: {
    silhouette: { fit: string | null; length: string | null };
    material: { texture: string[]; visual_property: string[] };
  };
  signals: { content_count: number; independent_authors: number; source_count: number };
  evidence: {
    content_id: string;
    url: string;
    published_at: string | null;
    author_id: string | null;
    source: string | null;
    original_text: string;
    evidence_span: string;
    /** Mock Collector 산출물 표시 — 실콘텐츠와 구분(§데이터 경계). trend.ts는 이 값을 판정에 쓰지 않는다. */
    synthetic?: boolean;
  }[];
  confidence: number;
}

/**
 * 상품 쪽 핏 신호. 핏 라벨은 §8.1 엔진 입력은 아니지만(판정 금지),
 * PRD §8.3이 명시한 트렌드 "표시 계층" 매칭 속성으로는 허용된다.
 * 라벨과 상품명 어디서 왔는지 matchedOn에 기록해 카드에 근거로 보여준다.
 *
 * `p.fitLabel.value`는 이미 영문 정규화된 값이다(mock/products.json 산출물 계약).
 * `p.fitLabel.raw`가 원본 한글 라벨(있을 때만) — matchedOn 표시에 그걸 우선 쓴다.
 */
const FIT_LABEL_MAP: Record<string, string> = {
  overfit: "overfit",
  loose: "overfit", // 루즈는 overfit 버킷으로 정규화
  slim: "slim",
  regular: "regular",
  wide: "wide",
};

const NAME_KEYWORDS: [string, string][] = [
  ["오버핏", "overfit"],
  ["오버 핏", "overfit"],
  ["와이드", "wide"],
  ["슬림", "slim"],
  ["크롭", "crop"],
];

function productFitSignals(p: Product): { value: string; on: string }[] {
  const signals: { value: string; on: string }[] = [];
  const label = p.fitLabel.value;
  if (label && FIT_LABEL_MAP[label]) {
    const display = p.fitLabel.raw ?? label;
    signals.push({ value: FIT_LABEL_MAP[label], on: `핏 라벨 '${display}'` });
  }
  for (const [kw, value] of NAME_KEYWORDS) {
    if (p.name.includes(kw)) signals.push({ value, on: `상품명 '${kw}'` });
  }
  return signals;
}

/** 트렌드 1개 ↔ 상품 전체 매칭. 근거(matchedOn) 없는 상품은 반환하지 않는다. */
export function matchTrendProducts(
  trend: Trend,
  products: Product[],
): { product: Product; matchedOn: string[] }[] {
  const wantFit = trend.attributes.silhouette.fit;
  const wantLength = trend.attributes.silhouette.length;
  const results: { product: Product; matchedOn: string[] }[] = [];
  for (const p of products) {
    if (p.category.code !== trend.category) continue;
    const matchedOn = productFitSignals(p)
      .filter((s) => s.value === wantFit || (wantLength === "crop" && s.value === "crop"))
      .map((s) => s.on);
    if (matchedOn.length > 0) results.push({ product: p, matchedOn: [...new Set(matchedOn)] });
  }
  return results;
}
