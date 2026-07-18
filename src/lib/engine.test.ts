import { describe, expect, it } from "vitest";
import { evaluateSize, recommend } from "./engine";
import type { Categories, Product } from "./types";

/** mock/categories.json과 같은 수치의 축소 fixture. */
const CATS = {
  top: {
    label: "상의",
    measurementPoints: [
      { key: "shoulder", label: "어깨너비", unit: "cm", type: "width" },
      { key: "chest", label: "가슴단면", unit: "cm", type: "flat" },
      { key: "length", label: "총장", unit: "cm", type: "length" },
    ],
    bodyAxes: {
      shoulder: { body: "shoulder", compare: "width", weight: 0.35, minEase: -1, maxEase: 8 },
      chest: { body: "chest", compare: "circumference", weight: 0.4, minEase: 4, maxEase: 20 },
      length: { body: "torso", compare: "length", weight: 0.25, minEase: 0, maxEase: 10 },
    },
    fitPreferenceEase: {
      slim: { shoulder: 0, chest: 6 },
      regular: { shoulder: 2.5, chest: 12 },
      overfit: { shoulder: 6, chest: 18 },
    },
  },
  bottom: {
    label: "하의",
    measurementPoints: [
      { key: "waist", label: "허리단면", unit: "cm", type: "flat" },
      { key: "hip", label: "엉덩이단면", unit: "cm", type: "flat" },
      { key: "thigh", label: "허벅지단면", unit: "cm", type: "flat" },
      { key: "rise", label: "밑위", unit: "cm", type: "length" },
      { key: "length", label: "총장", unit: "cm", type: "length" },
    ],
    bodyAxes: {
      waist: { body: "waist", compare: "circumference", weight: 0.4, minEase: 1, maxEase: 6 },
      hip: { body: "hip", compare: "circumference", weight: 0.25, minEase: 3, maxEase: 12 },
      thigh: { body: "thigh", compare: "circumference", weight: 0.2, minEase: 2, maxEase: 14 },
      length: { body: "inseam", compare: "inseam", weight: 0.15, minEase: -2, maxEase: 6 },
    },
    fitPreferenceEase: {
      slim: { waist: 1.5, hip: 4, thigh: 3 },
      regular: { waist: 3, hip: 7, thigh: 7 },
      wide: { waist: 4.5, hip: 10, thigh: 12 },
    },
  },
  _stretchAdjust: { "전혀 없음": 0, "거의 없음": 0.5, "적당함": 1.5, "강함": 3.0, "매우 강함": 4.5 },
} as unknown as Categories;

const topProduct = (stretch: string | null): Product =>
  ({
    productId: 1,
    category: { code: "top" },
    sizes: ["M", "L"],
    stretch: { value: stretch, source: stretch ? "review" : null },
    measurements: {
      M: { shoulder: 47, chest: 54, length: 70 },
      L: { shoulder: 49, chest: 57, length: 73 },
    },
  }) as unknown as Product;

const bottomProduct: Product = {
  productId: 2,
  category: { code: "bottom" },
  sizes: ["S"],
  stretch: { value: "전혀 없음", source: "review" },
  measurements: { S: { waist: 40, hip: 52, thigh: 30, rise: 28, length: 100 } },
} as unknown as Product;

const BODY = { shoulder: 46, chest: 100, waist: 76, hip: 98, thigh: 56 };
const PREF = { top: "regular", bottom: "regular" };

describe("evaluateSize — 축별 여유량", () => {
  it("둘레 축은 단면 ×2로 환산한다", () => {
    const r = evaluateSize(CATS, topProduct("적당함"), BODY, PREF, "M");
    const chest = r.axes.find((a) => a.key === "chest")!;
    expect(chest.ease).toBe(54 * 2 - 100); // +8
  });

  it("실폭(width) 축은 환산하지 않는다", () => {
    const r = evaluateSize(CATS, topProduct("적당함"), BODY, PREF, "M");
    const shoulder = r.axes.find((a) => a.key === "shoulder")!;
    expect(shoulder.ease).toBe(47 - 46); // +1
  });

  it("하의 length는 length−rise로 인심 환산한다", () => {
    const r = evaluateSize(CATS, bottomProduct, { ...BODY, inseam: 74 }, PREF, "S");
    const len = r.axes.find((a) => a.key === "length")!;
    expect(len.ease).toBe(100 - 28 - 74); // −2, minEase −2 경계 → 착용 가능
    expect(len.verdict).not.toBe("small");
  });

  it("신체값 없는 축은 ease null + verdict missing (인심 미입력)", () => {
    const r = evaluateSize(CATS, bottomProduct, BODY, PREF, "S");
    const len = r.axes.find((a) => a.key === "length")!;
    expect(len.ease).toBeNull();
    expect(len.verdict).toBe("missing");
  });

  it("상의 length(총장 vs torso)는 torso가 있어도 v1 엔진에서 비교하지 않는다", () => {
    const r = evaluateSize(CATS, topProduct("적당함"), { ...BODY, torso: 65 }, PREF, "M");
    const len = r.axes.find((a) => a.key === "length")!;
    expect(len.verdict).toBe("missing");
  });
});

describe("evaluateSize — 점수·착용 가능", () => {
  it("누락 축 제외 후 가중치를 재정규화해 점수를 낸다", () => {
    // 사용 축 shoulder(.35)·chest(.40) → 재정규화 0.35/0.75, 0.40/0.75
    // M: |1−2.5|×(0.35/0.75) + |8−12|×(0.40/0.75) = 0.7 + 2.1333…
    const r = evaluateSize(CATS, topProduct("적당함"), BODY, PREF, "M");
    expect(r.score).toBeCloseTo(0.7 + 4 * (0.4 / 0.75), 5);
  });

  it("신축성 보정이 허용 구간 양끝을 넓힌다", () => {
    const stiff = evaluateSize(CATS, topProduct("전혀 없음"), { ...BODY, chest: 105 }, PREF, "M");
    // ease = 108−105 = 3 < minEase 4 → small
    expect(stiff.axes.find((a) => a.key === "chest")!.verdict).toBe("small");
    expect(stiff.wearable).toBe(false);
    const stretchy = evaluateSize(CATS, topProduct("적당함"), { ...BODY, chest: 105 }, PREF, "M");
    // 같은 ease 3이지만 min = 4−1.5 = 2.5 → 착용 가능
    expect(stretchy.wearable).toBe(true);
  });

  it("stretch.value가 null인 상품은 보정치 0으로 계산한다", () => {
    const r = evaluateSize(CATS, topProduct(null), BODY, PREF, "M");
    const chest = r.axes.find((a) => a.key === "chest")!;
    expect(chest.min).toBe(4);
    expect(chest.max).toBe(20);
  });
});

describe("recommend", () => {
  it("착용 가능한 사이즈 중 점수 최소를 추천한다", () => {
    // M 점수 2.8333… / L: |3−2.5|×0.4667 + |14−12|×0.5333 = 1.3 → L
    const r = recommend(CATS, topProduct("적당함"), BODY, PREF);
    expect(r.recommended).toBe("L");
    expect(r.noneWearable).toBe(false);
    expect(r.results).toHaveLength(2);
  });

  it("전 사이즈 착용 불가면 이탈 페널티 최소 + noneWearable 플래그", () => {
    // chest 118: M ease = 108−118 = −10, L ease = 114−118 = −4 → 둘 다 small(min 2.5)
    const r = recommend(CATS, topProduct("적당함"), { ...BODY, chest: 118 }, PREF);
    expect(r.noneWearable).toBe(true);
    expect(r.recommended).toBe("L"); // 이탈량이 작은 쪽
  });

  it("동점이면 총 여유량 작은 쪽(정핏)을 추천한다", () => {
    // 두 사이즈가 목표 대비 대칭으로 어긋나게: shoulder 목표 2.5, M ease 1(+1.5차), L ease 4(+1.5차)…
    // 단일 축으로 강제: chest만 있는 상품
    const oneAxis = {
      ...topProduct("전혀 없음"),
      measurements: { M: { chest: 53 }, L: { chest: 59 } },
    } as unknown as Product;
    // ease M=6, L=18 / 목표 12 → |차| 둘 다 6 → 동점 → 총 여유량 작은 M
    const r = recommend(CATS, oneAxis, BODY, PREF);
    expect(r.recommended).toBe("M");
  });
});
