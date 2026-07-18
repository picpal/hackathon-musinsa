/**
 * mock/*.json 의 형태를 그대로 옮긴 타입.
 * 필드 출처(실데이터/합성)는 각 레코드의 `_source`에 기록돼 있다 — CLAUDE.md §데이터 경계.
 */

export type CategoryCode = "top" | "bottom";

export interface Product {
  productId: number;
  name: string;
  styleNo: string;
  brand: { id: string; name: string; nameEng: string };
  category: { code: CategoryCode; label: string; full: string };
  sizeSystem: string;
  price: { normal: number; sale: number; discountRate: number };
  thumbnail: string;
  sizes: string[];
  reviewCount: number;
  reviewScore: number;
  colorVariants: unknown[];
  fitLabel: { value: string | null; raw: string | null; source: string | null };
  stretch: { value: string | null; source: string | null };
  measurementUnit: string;
  /** 사이즈 → 측정포인트 → cm. 단면(flat) 기준. */
  measurements: Record<string, Record<string, number>>;
  _source: Record<string, string>;
}

export interface Review {
  reviewId: number;
  userId: string;
  productId: number;
  actualGoodsNo: number;
  /** true면 색상 변형 상품의 리뷰다. 657건 중 190건. */
  isColorVariant: boolean;
  colorVariantName?: string | null;
  type: string;
  size: string;
  grade: number;
  content: string;
  fit: { size: string; color: string; quality: string; stretch: string };
  images: string[];
  likeCount: number;
  createDate: string;
}

export interface Snap {
  snapId: number;
  userId: string;
  productId: number;
  actualGoodsNo: number;
  isColorVariant: boolean;
  size: string;
  images: string[];
  comment: string;
}

export interface User {
  userId: string;
  nickname: string;
  sex: "M" | "F";
  height: number;
  weight: number;
  body: {
    shoulder: number;
    chest: number;
    waist: number;
    hip: number;
    thigh: number;
    inseam: number;
    torso: number;
    _axisSource: Record<string, string>;
  };
  fitPreference: { top: string; bottom: string };
  _source: Record<string, string>;
}

export interface MeasurementPoint {
  key: string;
  label: string;
  unit: string;
  type: "flat" | "width" | "length";
}

export interface BodyAxis {
  body: string;
  compare: string;
  weight: number;
  minEase: number;
  maxEase: number;
}

export interface CategorySpec {
  label: string;
  measurementPoints: MeasurementPoint[];
  bodyAxes: Record<string, BodyAxis>;
  /** 선호핏 키(slim/regular/overfit|wide) → 축별 목표 여유량. categories.json에 실재. */
  fitPreferenceEase: Record<string, Record<string, number>>;
}

export interface Categories {
  top: CategorySpec;
  bottom: CategorySpec;
  _stretchAdjust: Record<string, number>;
}

/**
 * localStorage에 저장되는 Fit 프로필. 백엔드·로그인 없음.
 * thigh는 하의 핏 축(categories.json bottom, weight 0.2)이라 함께 받는다.
 */
export interface FitProfile {
  shoulder: number;
  chest: number;
  waist: number;
  hip: number;
  thigh: number;
  height: number;
  weight: number;
  preference: { top: TopFitPreference; bottom: BottomFitPreference };
  updatedAt: string;
}

/**
 * 선호핏은 상·하의가 다른 값 체계다 — PRD §7.3 (2026-07-18 확정).
 * 값은 categories.json fitPreferenceEase의 키와 1:1이라 매핑 없이 엔진에 그대로 들어간다.
 */
export type TopFitPreference = "slim" | "regular" | "overfit";
export type BottomFitPreference = "slim" | "regular" | "wide";
