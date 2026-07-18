import type { Categories, Product } from "./types";

/**
 * PRD §8.1 "사이즈 판정·추천 규칙 ★ (2026-07-18 확정)" 구현.
 * 순수 함수 — 축·가중치·여유 구간·선호핏 목표는 전부 categories 파라미터에서 온다.
 * 여기에 판정 상수를 새로 만들지 않는다 (FIT_DISPLAY_DELTA 하나만 예외, 아래 주석).
 */

export type BodyInput = {
  shoulder?: number;
  chest?: number;
  waist?: number;
  hip?: number;
  thigh?: number;
  inseam?: number;
  torso?: number;
};

export type Preference = { top: string; bottom: string };

export type AxisResult = {
  key: string;
  label: string;
  ease: number | null;
  target: number | null;
  min: number;
  max: number;
  verdict: "small" | "slim" | "fit" | "loose" | "big" | "missing";
};

export type SizeResult = {
  size: string;
  axes: AxisResult[];
  score: number;
  penalty: number;
  wearable: boolean;
  totalEase: number;
};

/**
 * 구간 안 여유량을 선호핏 목표와 비교해 슬림/딱맞음/여유로 나눌 때의 표시용 문턱값.
 * PRD가 정하지 않은 값이라 엔지니어링 결정으로 둔다 — 점수·추천에는 전혀 안 쓰인다.
 */
const FIT_DISPLAY_DELTA = 1.5;

function stretchAdjust(cats: Categories, value: string | null): number {
  if (!value) return 0;
  const v = cats._stretchAdjust[value];
  return typeof v === "number" ? v : 0;
}

export function evaluateSize(
  cats: Categories,
  product: Product,
  body: BodyInput,
  preference: Preference,
  size: string,
): SizeResult {
  const code = product.category.code;
  const spec = cats[code];
  const targets = spec.fitPreferenceEase[preference[code]] ?? {};
  const s = stretchAdjust(cats, product.stretch.value);
  const m = product.measurements[size] ?? {};

  const axes: AxisResult[] = [];
  for (const [key, axis] of Object.entries(spec.bodyAxes)) {
    if (m[key] === undefined) continue; // 상품이 선언하지 않은 축은 비교하지 않는다
    const label = spec.measurementPoints.find((p) => p.key === key)?.label ?? key;
    const min = axis.minEase - s;
    const max = axis.maxEase + s;
    const target = targets[key] ?? null;

    // 실측 → 신체와 비교 가능한 값으로 환산
    let garment: number | null = null;
    if (axis.compare === "circumference") garment = m[key] * 2; // 단면 ×2
    else if (axis.compare === "width") garment = m[key];
    else if (axis.compare === "inseam") garment = m.rise !== undefined ? m[key] - m.rise : null;
    // compare === "length"(상의 총장 vs torso)는 측정점이 달라 v1 엔진 비교 제외 — PRD §8.1

    const bodyVal = body[axis.body as keyof BodyInput];
    if (garment === null || bodyVal === undefined || bodyVal === null) {
      axes.push({ key, label, ease: null, target, min, max, verdict: "missing" });
      continue;
    }

    const ease = garment - bodyVal;
    let verdict: AxisResult["verdict"];
    if (ease < min) verdict = "small";
    else if (ease > max) verdict = "big";
    else if (target === null) verdict = "fit";
    else if (ease < target - FIT_DISPLAY_DELTA) verdict = "slim";
    else if (ease > target + FIT_DISPLAY_DELTA) verdict = "loose";
    else verdict = "fit";

    axes.push({ key, label, ease, target, min, max, verdict });
  }

  // 점수: 값·목표가 있는 축만, 가중치 재정규화 — PRD §8.1 누락 축 처리
  const scored = axes.filter((a) => a.ease !== null && a.target !== null);
  const wSum = scored.reduce((acc, a) => acc + spec.bodyAxes[a.key].weight, 0);
  let score = 0;
  let penalty = 0;
  // penalty 합산을 scored 축으로 한정한 것은 의도된 것: 현재 데이터는 target 없는 축이 length뿐이고
  // 그들은 설계상 always ease=null이므로 이 한정은 동작에 영향 없다. 향후 target 없이도 ease가 있는
  // 축이 추가되면 noneWearable 페널티가 누락되므로 그때 재검토하라.
  for (const a of scored) {
    const w = spec.bodyAxes[a.key].weight / (wSum || 1);
    score += w * Math.abs((a.ease as number) - (a.target as number));
    penalty += w * Math.max(0, a.min - (a.ease as number), (a.ease as number) - a.max);
  }

  const wearable = axes.every((a) => a.ease === null || (a.ease >= a.min && a.ease <= a.max));
  const totalEase = scored.reduce((acc, a) => acc + (a.ease as number), 0);

  return { size, axes, score, penalty, wearable, totalEase };
}

export function recommend(
  cats: Categories,
  product: Product,
  body: BodyInput,
  preference: Preference,
): { recommended: string; noneWearable: boolean; results: SizeResult[] } {
  const results = product.sizes.map((size) => evaluateSize(cats, product, body, preference, size));
  const wearable = results.filter((r) => r.wearable);
  const noneWearable = wearable.length === 0;
  // 전 사이즈 착용 불가면 이탈 페널티를 점수에 더해 최소를 고른다 — PRD §8.1 규칙 4
  const pool = noneWearable ? results : wearable;
  const keyOf = (r: SizeResult) => (noneWearable ? r.score + r.penalty : r.score);

  let best = pool[0];
  for (const r of pool.slice(1)) {
    const diff = keyOf(r) - keyOf(best);
    if (diff < -1e-9) best = r;
    else if (Math.abs(diff) <= 1e-9 && r.totalEase < best.totalEase) best = r; // 동점 → 정핏 쪽
  }
  return { recommended: best.size, noneWearable, results };
}
