# 퍼스널핏 엔진·API·와이어링 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** PRD §11.1의 미완 항목 — 핏 판정 엔진, `/api/fit-recommend`(배지+설명 모드), `/api/similar-users`, 상품 상세의 두 스텁 섹션(PersonalFitSection, SimilarSnaps) 실연결, **+ Trend Fit 수직 흐름 1개**(샘플 콘텐츠 → Scout·Synthesizer → `mock/trends.json` → 홈 트렌드 나우 + 상세 트렌드핏 카드, PRD §8.3 · 2026-07-18 갱신 4차).

**Architecture:** 순수 함수 엔진(`src/lib/engine.ts`)이 규칙 계산 전부를 담당하고, 두 API 라우트는 엔진 호출 + (설명 모드에서만) OpenAI 호출을 감싼다. 클라이언트는 진입 시 배지 모드 1회로 **전 사이즈** rule 결과를 받아 캐시하므로, 사이즈 클릭 시 막대 갱신은 fetch 없이 즉시이고 LLM 문장만 디바운스 fetch한다. Trend Fit은 **준비 단계 1회 실행 스크립트**(`tools/build_trends.py`, OpenAI)가 `mock/trends.json`을 생성하고, 페이지 런타임은 그 파일을 읽기만 한다 — 트렌드는 판정·추천을 절대 덮어쓰지 않으며 문구는 템플릿이다.

**Tech Stack:** Next.js 15 App Router · TypeScript · Tailwind 4 · vitest(엔진 단위테스트만) · OpenAI `gpt-5.4-nano`(기존 `src/lib/llm.ts` 경유, 서버 라우트에서만)

## Global Constraints

- **축·가중치·minEase/maxEase·fitPreferenceEase·_stretchAdjust는 전부 `mock/categories.json`이 단일 진실.** 코드에 상수를 복제하지 않는다 (표시용 문턱값 `FIT_DISPLAY_DELTA` 하나만 예외 — 아래 Task 2 참고).
- **실측은 단면(flat) 기준 → 둘레(circumference) 비교 시 ×2. 어깨는 실폭(width) 그대로.**
- **상품 `length`는 총장** — 하의는 `length − rise`로 인심 환산, 상의 length축은 엔진 비교 제외.
- **상품 핏 라벨(오버핏/루즈)은 엔진 입력이 아니다.** 판정은 오직 수치 비교 (`stretch.value`는 `None`인 상품이 2개 있다 — 보정치 0으로 처리).
- **값 없는 축은 제외 + 남은 가중치 재정규화. UI에는 "측정값 없음" 표시.** 기본값·추정치를 채우지 않는다.
- **LLM 실패 시(타임아웃·429·5xx·키 없음) rule 판정만 표시** — 문장을 지어내지 않는다.
- **OPENAI_API_KEY는 서버 라우트에서만** (`src/lib/llm.ts` 경유). 클라이언트 번들에 키·mock JSON이 들어가면 안 된다 — 클라이언트 컴포넌트에서 `@/lib/data`를 import하지 않는다.
- **디바운싱 300ms + 시퀀스 토큰(최신 응답만 반영).**
- UI 문구에 "체형 측정/분석" 금지 → "OO님의 Fit 정보 / 예상 핏".
- **로그 훅 절대 건드리지 않는다**: `.claude/settings.json`, `.codex/hooks.json`, `tools/save_log.py`.
- `.env.local`은 절대 커밋하지 않는다 (git init 직후 `git check-ignore`로 확인).
- **TDD 범위 결정**: 순수 엔진(`engine.ts`)만 vitest로 TDD한다. API 라우트는 curl 스모크, UI는 브라우저 확인 — 3시간 타임박스에서 위험 밀도가 가장 높은 곳(×2 환산·재정규화·타이브레이크)에만 테스트를 쓴다.
- 커밋 메시지 끝에 `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`.

## 파일 구조

| 파일 | 역할 | 상태 |
|------|------|------|
| `src/lib/engine.ts` | 순수 규칙 계산 (여유량·판정·점수·추천) | **신규** |
| `src/lib/engine.test.ts` | 엔진 단위테스트 (fixture 기반) | **신규** |
| `src/app/api/fit-recommend/route.ts` | 배지 모드 + 설명 모드(LLM) | **신규** |
| `src/app/api/similar-users/route.ts` | 유사 체형 Top5 + 폴백 | **신규** |
| `src/components/product/PersonalFitSection.tsx` | 스텁 → 실제 엔진 연결 | **전면 교체** |
| `src/components/product/SimilarUsersSection.tsx` | 유사 체형 스냅·후기 (클라이언트) | **신규** |
| `src/components/product/SimilarSnaps.tsx` | 구 스텁 | **삭제** |
| `src/app/product/[id]/page.tsx` | 새 props로 두 섹션 연결 | 수정 |
| `src/lib/types.ts` | `CategorySpec.fitPreferenceEase` 추가 | 수정 |
| `vitest.config.ts`, `package.json` | 테스트 셋업 | 수정/신규 |
| `mock/trend_sources.json` | 실제 공개 콘텐츠 목록 (수집 산출물) | **신규 (Task 7)** |
| `tools/build_trends.py` | Scout·Synthesizer·검증 → trends.json | **신규 (Task 7)** |
| `mock/trends.json` | 트렌드 프로필 + evidence | **신규 (Task 7 생성)** |
| `src/lib/trend.ts` | 트렌드 타입 + 상품 매칭 규칙 (순수) | **신규 (Task 8)** |
| `src/components/home/TrendNowSection.tsx` | 홈 트렌드 나우 (클라이언트) | **신규 (Task 8)** |
| `src/components/product/TrendFitCard.tsx` | 상세 트렌드핏 카드 (표시 전용) | **신규 (Task 8)** |
| `src/app/page.tsx` | 트렌드 나우 섹션 삽입 | 수정 (Task 8) |

## 태스크 의존성 — 서브에이전트 병렬 실행용

```
Task 1 (셋업)
 ├─ Lane A: Task 2 (엔진) → Task 3 (fit-recommend) → Task 5 (PersonalFitSection + page.tsx 통합)
 ├─ Lane B: Task 4 (similar-users) → Task 6 (SimilarUsersSection, page.tsx는 안 건드림)
 └─ Lane C: Task 7 (트렌드 데이터 — 엔진과 완전 독립, OpenAI만 필요)
Task 8 (트렌드 UI) ← Task 5(트렌드 슬롯)·Task 7(trends.json) 완료 후
Task 9 (최종 검증) ← 전부 완료 후
```

`src/app/product/[id]/page.tsx`는 Task 5가 통합 편집을 전담하고(Task 6은 컴포넌트 생성만),
Task 8이 그 위에 트렌드 카드를 얹는다. **시간 부족 시 Task 7·8을 통째로 드랍해도
Task 1~6·9는 그대로 성립한다** (PRD §11.1 우선순위 — 엔진+두 API 선행).

---

### Task 1: 셋업 — git init + vitest

**Files:**
- Create: `vitest.config.ts`
- Modify: `package.json` (test 스크립트, vitest devDependency)
- Modify(필요시): `.gitignore`

**Interfaces:**
- Consumes: 없음
- Produces: `npm test` = `vitest run`. 이후 모든 태스크가 커밋 단계를 갖는다.

- [ ] **Step 1: git init + 시크릿 가드**

```bash
cd /Users/picpal/Desktop/workspace/hackathon-musinsa-2nd
git init
git check-ignore .env.local
```

Expected: `git check-ignore`가 `.env.local`을 출력. **출력이 없으면** `.gitignore`에 아래를 추가한 뒤 다시 확인:

```
node_modules/
.next/
.env*.local
```

- [ ] **Step 2: 초기 커밋**

```bash
git add -A
git status --short | grep -c "env.local" || true   # 0이어야 한다
git commit -m "chore: 본선 시작 시점 스냅샷 (mock·페이지 셸·PRD)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

- [ ] **Step 3: vitest 설치**

```bash
npm i -D vitest
```

- [ ] **Step 4: vitest.config.ts 작성**

```ts
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: { environment: "node" },
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
});
```

- [ ] **Step 5: package.json scripts에 추가**

`"scripts"`에 `"test": "vitest run"` 한 줄 추가.

- [ ] **Step 6: 빈 상태로 테스트 러너 동작 확인**

```bash
npm test
```

Expected: "No test files found" 류 메시지와 함께 종료 (실패 아님 — 파일이 아직 없다).
주: vitest 기본값은 no-test 시 exit 1이다. 다음 태스크에서 테스트 파일이 생기므로 이 단계는 러너가 뜨는지만 본다.

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json vitest.config.ts .gitignore
git commit -m "chore: vitest 셋업 (엔진 단위테스트용)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 2: 핏 엔진 (`src/lib/engine.ts`) — TDD

PRD §8.1 "사이즈 판정·추천 규칙 ★"의 구현. 순수 함수 — I/O·fetch·JSON import 없음. 데이터는 전부 파라미터로 받는다 (테스트가 fixture를 주입할 수 있고, 클라이언트에서 타입만 import해도 mock JSON이 번들에 안 들어간다).

**Files:**
- Modify: `src/lib/types.ts` (CategorySpec에 `fitPreferenceEase` 추가 — categories.json에 실재하는 필드인데 타입에 빠져 있다)
- Create: `src/lib/engine.ts`
- Test: `src/lib/engine.test.ts`

**Interfaces:**
- Consumes: `Categories`, `Product` 타입 (`@/lib/types`)
- Produces (이후 태스크 전부가 이 시그니처를 쓴다):
  - `type BodyInput = { shoulder?: number; chest?: number; waist?: number; hip?: number; thigh?: number; inseam?: number; torso?: number }`
  - `type Preference = { top: string; bottom: string }`
  - `type AxisResult = { key: string; label: string; ease: number | null; target: number | null; min: number; max: number; verdict: "small" | "slim" | "fit" | "loose" | "big" | "missing" }`
  - `type SizeResult = { size: string; axes: AxisResult[]; score: number; penalty: number; wearable: boolean; totalEase: number }`
  - `evaluateSize(cats: Categories, product: Product, body: BodyInput, preference: Preference, size: string): SizeResult`
  - `recommend(cats: Categories, product: Product, body: BodyInput, preference: Preference): { recommended: string; noneWearable: boolean; results: SizeResult[] }`

- [ ] **Step 1: types.ts에 fitPreferenceEase 추가**

`CategorySpec`에 한 줄:

```ts
export interface CategorySpec {
  label: string;
  measurementPoints: MeasurementPoint[];
  bodyAxes: Record<string, BodyAxis>;
  /** 선호핏 키(slim/regular/overfit|wide) → 축별 목표 여유량. categories.json에 실재. */
  fitPreferenceEase: Record<string, Record<string, number>>;
}
```

- [ ] **Step 2: 실패하는 테스트 작성 (`src/lib/engine.test.ts`)**

fixture는 `mock/categories.json`의 실제 수치를 그대로 옮긴 축소본이다 (규칙의 원본은 여전히 JSON — 테스트는 그 형태를 검증 대상 입력으로 쓸 뿐이다).

```ts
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
```

- [ ] **Step 3: 테스트가 실패하는지 확인**

```bash
npm test
```

Expected: FAIL — `Cannot find module './engine'` 또는 export 미존재.

- [ ] **Step 4: engine.ts 구현**

```ts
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
```

- [ ] **Step 5: 테스트 통과 확인**

```bash
npm test && npx tsc --noEmit
```

Expected: 전부 PASS, tsc EXIT 0.

- [ ] **Step 6: Commit**

```bash
git add src/lib/engine.ts src/lib/engine.test.ts src/lib/types.ts
git commit -m "feat: 핏 판정 엔진 — PRD §8.1 규칙 구현 (여유량·신축성·재정규화·추천)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 3: `/api/fit-recommend` — 배지 모드 + 설명 모드

**Files:**
- Create: `src/app/api/fit-recommend/route.ts`

**Interfaces:**
- Consumes: `recommend`, `evaluateSize`, `BodyInput` (`@/lib/engine`) · `categories`, `getProduct` (`@/lib/data`) · `askLLM`, `LlmError` (`@/lib/llm`)
- Produces (Task 5의 클라이언트가 이 형태를 파싱한다):
  - 배지 모드 응답: `{ mode: "badge", recommended: string, noneWearable: boolean, sizes: SizeResult[] }`
  - 설명 모드 응답: `{ mode: "explain", size: string, result: SizeResult, noneWearable: boolean, aiText: string | null, aiError: string | null }`

- [ ] **Step 1: 라우트 작성**

```ts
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
```

- [ ] **Step 2: 타입체크 + dev 서버 기동**

```bash
npx tsc --noEmit && (npm run dev -- -p 3799 &) && sleep 4
```

Expected: tsc EXIT 0, 서버 기동.

- [ ] **Step 3: curl 검증 — 배지 모드 (상의 3165127)**

```bash
curl -s -X POST localhost:3799/api/fit-recommend \
  -H 'Content-Type: application/json' \
  -d '{"productId":3165127,"body":{"shoulder":44,"chest":96,"waist":78,"hip":96,"thigh":56},"preference":{"top":"regular","bottom":"regular"}}' \
  | python3 -m json.tool
```

Expected: `mode: "badge"`, `recommended`가 `["S","M","L"]` 중 하나, `sizes` 3개, 각 축에 `ease`/`verdict`, 상의 `length` 축은 `ease: null` + `verdict: "missing"`.

- [ ] **Step 4: curl 검증 — 하의(5937480) 배지 모드 + 설명 모드**

```bash
curl -s -X POST localhost:3799/api/fit-recommend \
  -H 'Content-Type: application/json' \
  -d '{"productId":5937480,"body":{"shoulder":44,"chest":96,"waist":78,"hip":96,"thigh":56},"preference":{"top":"regular","bottom":"regular"}}' \
  | python3 -c "import json,sys; d=json.load(sys.stdin); print(d['recommended'], [(s['size'], round(s['score'],3), s['wearable']) for s in d['sizes']])"

curl -s -X POST localhost:3799/api/fit-recommend \
  -H 'Content-Type: application/json' \
  -d '{"productId":5937480,"size":"M","body":{"shoulder":44,"chest":96,"waist":78,"hip":96,"thigh":56},"preference":{"top":"regular","bottom":"regular"}}' \
  | python3 -c "import json,sys; d=json.load(sys.stdin); print('aiText:', d['aiText']); print('aiError:', d['aiError'])"
```

Expected: 배지 — 추천 1개 + 사이즈별 점수(허리 축이 length 제외 후 재정규화돼 있음). 설명 — `.env.local`에 실키가 있으면 `aiText` 한국어 2문장 / 키가 없으면 `aiText: null` + `aiError: "no_key"` (rule 데이터는 그대로 온다 — **키 없이도 데모가 죽지 않는지 확인하는 단계다**).

- [ ] **Step 5: 에러 케이스**

```bash
curl -s -o /dev/null -w "%{http_code}\n" -X POST localhost:3799/api/fit-recommend -H 'Content-Type: application/json' -d '{"productId":999}'
curl -s -o /dev/null -w "%{http_code}\n" -X POST localhost:3799/api/fit-recommend -H 'Content-Type: application/json' -d '{"productId":3165127,"size":"XXL","body":{"chest":96},"preference":{"top":"regular","bottom":"regular"}}'
```

Expected: `404`, `400`.

- [ ] **Step 6: Commit**

```bash
git add src/app/api/fit-recommend/route.ts
git commit -m "feat: /api/fit-recommend — 배지 모드(전 사이즈 rule) + 설명 모드(rule + GPT 2문장)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 4: `/api/similar-users` — 유사 체형 Top5 + 폴백

**Files:**
- Create: `src/app/api/similar-users/route.ts`

**Interfaces:**
- Consumes: `getProduct`, `reviewsFor`, `snapsFor`, `users`, `imageUrl` (`@/lib/data`)
- Produces (Task 6의 클라이언트가 파싱):
  - `{ users: Array<{ userId: string; height: number; weight: number; similarity: number; size: string | null; card: { type: "snap"; image: string; comment: string } | { type: "review"; text: string } }> }`
  - `card.image`는 **CDN 절대 URL** (클라이언트가 `@/lib/data`를 import하지 않도록 서버에서 `imageUrl` 적용)

- [ ] **Step 1: 라우트 작성**

```ts
import { NextResponse } from "next/server";
import { getProduct, imageUrl, reviewsFor, snapsFor, users } from "@/lib/data";

const AXES = ["shoulder", "chest", "waist", "hip"] as const;
type Axis = (typeof AXES)[number];

/**
 * PRD §8.2 (2026-07-18 확정). LLM 없음 — 순수 코드.
 *  후보 = 해당 상품 리뷰어(색상 변형 제외, 중복 제거)
 *  4축 min-max 정규화(424명 풀 기준) → 유클리드 d → 유사도 1/(1+d)
 *  해당 카테고리 선호핏 같으면 +0.3 (거리 아니라 유사도에 더한다)
 *  스냅 보유 유저를 먼저 채우고 부족분은 리뷰 텍스트 카드 — Top5는 항상 성립.
 */
export async function POST(req: Request) {
  let payload: {
    productId?: number;
    body?: Partial<Record<Axis, number>>;
    preference?: { top: string; bottom: string };
  };
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const product = getProduct(Number(payload.productId));
  if (!product) return NextResponse.json({ error: "unknown productId" }, { status: 404 });
  const { body, preference } = payload;
  if (!body || AXES.some((a) => typeof body[a] !== "number") || !preference) {
    return NextResponse.json({ error: "body(4축)/preference required" }, { status: 400 });
  }

  // 정규화 기준은 424명 전체 풀 — PRD §8.2
  const range = Object.fromEntries(
    AXES.map((a) => {
      const vals = users.map((u) => u.body[a]);
      return [a, { min: Math.min(...vals), max: Math.max(...vals) }];
    }),
  ) as Record<Axis, { min: number; max: number }>;
  const norm = (a: Axis, v: number) => (v - range[a].min) / (range[a].max - range[a].min || 1);
  const myVec = AXES.map((a) => norm(a, body[a] as number));

  const cat = product.category.code;
  const myPref = preference[cat];

  const productSnaps = snapsFor(product.productId);
  const snapByUser = new Map<string, (typeof productSnaps)[number]>();
  for (const s of productSnaps) if (!snapByUser.has(s.userId)) snapByUser.set(s.userId, s);

  const productReviews = reviewsFor(product.productId);
  const reviewByUser = new Map<string, (typeof productReviews)[number]>();
  for (const r of productReviews) if (!reviewByUser.has(r.userId)) reviewByUser.set(r.userId, r);

  const usersById = new Map(users.map((u) => [u.userId, u]));
  const candidateIds = [...new Set(productReviews.map((r) => r.userId))];

  const scored = candidateIds
    .map((id) => {
      const u = usersById.get(id);
      if (!u) return null;
      const d = Math.sqrt(
        AXES.reduce((acc, a, i) => acc + (norm(a, u.body[a]) - myVec[i]) ** 2, 0),
      );
      let score = 1 / (1 + d);
      if (u.fitPreference[cat] === myPref) score += 0.3;
      return { u, score };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.score - a.score);

  // 스냅 보유 유저 우선, 부족분은 리뷰 카드로 — PRD §8.2 Top5 폴백
  const withSnap = scored.filter((x) => snapByUser.has(x.u.userId));
  const withoutSnap = scored.filter((x) => !snapByUser.has(x.u.userId));
  const top = [...withSnap, ...withoutSnap].slice(0, 5);

  const items = top.map(({ u, score }) => {
    const snap = snapByUser.get(u.userId);
    const review = reviewByUser.get(u.userId)!; // 후보는 전원 리뷰어라 항상 존재
    return {
      userId: u.userId,
      height: u.height,
      weight: u.weight,
      similarity: Math.round(score * 100) / 100,
      size: snap?.size ?? review.size ?? null,
      card: snap
        ? { type: "snap" as const, image: imageUrl(snap.images[0]), comment: snap.comment }
        : { type: "review" as const, text: review.content },
    };
  });

  return NextResponse.json({ users: items });
}
```

- [ ] **Step 2: curl 검증 — 스냅 많은 상품(3165127)과 스냅 1장 상품(4742101)**

```bash
curl -s -X POST localhost:3799/api/similar-users \
  -H 'Content-Type: application/json' \
  -d '{"productId":3165127,"body":{"shoulder":44,"chest":96,"waist":78,"hip":96},"preference":{"top":"regular","bottom":"regular"}}' \
  | python3 -c "import json,sys; d=json.load(sys.stdin); [print(u['userId'], u['similarity'], u['card']['type']) for u in d['users']]"

curl -s -X POST localhost:3799/api/similar-users \
  -H 'Content-Type: application/json' \
  -d '{"productId":4742101,"body":{"shoulder":44,"chest":96,"waist":78,"hip":96},"preference":{"top":"regular","bottom":"regular"}}' \
  | python3 -c "import json,sys; d=json.load(sys.stdin); print([u['card']['type'] for u in d['users']]); print(len(d['users']))"
```

Expected: 3165127 — 5명 전원 `snap` 카드, similarity 내림차순(+0.3 보너스로 1.0 초과 가능 — 정상). 4742101 — 5명 중 `snap` 최대 1개 + 나머지 `review` 카드, 총 5명.

- [ ] **Step 3: Commit**

```bash
git add src/app/api/similar-users/route.ts
git commit -m "feat: /api/similar-users — 4축 정규화 유클리드 Top5 + 스냅→리뷰 폴백

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 5: PersonalFitSection 실연결 — 데모 하이라이트

배지 모드 1회 fetch로 **전 사이즈** rule 결과를 캐시 → 사이즈 클릭 시 막대는 fetch 없이 즉시 갱신, LLM 문장만 300ms 디바운스 + 시퀀스 토큰으로 fetch.

**Files:**
- Modify: `src/components/product/PersonalFitSection.tsx` (전면 교체)
- Modify: `src/app/product/[id]/page.tsx` (props 변경: `axes` 계산 제거, `productId` 전달)

**Interfaces:**
- Consumes: Task 3 응답 형태 · `AxisResult`/`SizeResult` 타입 (`@/lib/engine` — 타입만 import, 순수 모듈이라 클라이언트 번들 안전) · `loadProfile` (`@/lib/profile`)
- Produces: `<PersonalFitSection productId={number} sizes={string[]} />`

- [ ] **Step 1: PersonalFitSection.tsx 전면 교체**

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { loadProfile } from "@/lib/profile";
import type { FitProfile } from "@/lib/types";
import type { AxisResult, SizeResult } from "@/lib/engine";

type BadgeData = {
  mode: "badge";
  recommended: string;
  noneWearable: boolean;
  sizes: SizeResult[];
};

const VERDICT_TEXT: Record<AxisResult["verdict"], string> = {
  small: "작아요",
  slim: "슬림하게",
  fit: "딱 맞아요",
  loose: "여유 있어요",
  big: "커요",
  missing: "측정값 없음",
};

function bodyOf(p: FitProfile) {
  return { shoulder: p.shoulder, chest: p.chest, waist: p.waist, hip: p.hip, thigh: p.thigh };
}

/**
 * PRD §7.4 — 추천 배지 → 부위별 예상 핏 → AI 설명.
 * 배지 모드 1회로 전 사이즈 rule을 캐시한다 → 사이즈 클릭 시 막대는 즉시,
 * LLM 문장만 디바운스 300ms + 시퀀스 토큰(늦게 온 이전 응답은 버린다) — PRD §8.1.
 */
export default function PersonalFitSection({
  productId,
  sizes,
}: {
  productId: number;
  sizes: string[];
}) {
  const [profile, setProfile] = useState<FitProfile | null>(null);
  const [ready, setReady] = useState(false);
  const [badge, setBadge] = useState<BadgeData | null>(null);
  const [badgeFailed, setBadgeFailed] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [aiText, setAiText] = useState<string | null>(null);
  const [aiState, setAiState] = useState<"idle" | "loading" | "done" | "failed">("idle");
  const seqRef = useRef(0);

  useEffect(() => {
    setProfile(loadProfile());
    setReady(true);
  }, []);

  // 진입 시 1회 — 배지 모드 (전 사이즈 rule, LLM 없음)
  useEffect(() => {
    if (!profile) return;
    fetch("/api/fit-recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, body: bodyOf(profile), preference: profile.preference }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setBadge)
      .catch(() => setBadgeFailed(true));
  }, [profile, productId]);

  const size = selected ?? badge?.recommended ?? null;

  // 사이즈 확정·변경마다 — 설명 모드 (LLM 문장만 갱신하면 된다. 막대는 배지 캐시로 즉시)
  useEffect(() => {
    if (!profile || !size) return;
    const seq = ++seqRef.current;
    setAiState("loading");
    const timer = setTimeout(() => {
      fetch("/api/fit-recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          size,
          body: bodyOf(profile),
          preference: profile.preference,
        }),
      })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((data) => {
          if (seqRef.current !== seq) return; // 최신 요청의 응답만 반영
          if (data.aiText) {
            setAiText(data.aiText);
            setAiState("done");
          } else {
            setAiState("failed"); // LLM 실패 → rule 판정만. 문장을 지어내지 않는다.
          }
        })
        .catch(() => {
          if (seqRef.current === seq) setAiState("failed");
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [profile, size, productId]);

  if (!ready) return <div className="mt-5 h-[300px] rounded-[4px] bg-ms-gray-100" />;
  if (!profile) return <NoProfile />;
  if (badgeFailed)
    return (
      <section className="mt-5 rounded-[4px] border border-ms-line p-4 text-[13px] text-ms-gray-500">
        핏 정보를 불러오지 못했어요. 새로고침해 주세요.
      </section>
    );
  if (!badge) return <div className="mt-5 h-[300px] animate-pulse rounded-[4px] bg-ms-gray-100" />;

  const current = badge.sizes.find((r) => r.size === size);
  const eased = current?.axes.filter((a) => a.ease !== null) ?? [];
  const inRange = eased.filter((a) => a.verdict !== "small" && a.verdict !== "big").length;

  return (
    <section className="mt-5 rounded-[4px] border border-ms-line p-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-[6px] text-[14px] font-bold">
          게스트님의 예상 핏
          <span className="rounded-[3px] bg-ms-black px-[5px] py-[2px] text-[9px] font-bold text-white">
            PERSONAL FIT
          </span>
        </h2>
      </div>

      <div className="mt-3 flex items-center gap-2 rounded-lg bg-ms-gray-100 px-3 py-3">
        <span className="text-[11px] text-ms-gray-700">추천 사이즈</span>
        <span className="rounded-[4px] bg-ms-black px-2 py-[3px] text-[13px] font-bold text-white">
          {badge.recommended}
        </span>
        <span className="text-[11px] text-ms-gray-500">
          {badge.noneWearable
            ? "맞는 사이즈가 없을 수 있어요"
            : `${eased.length}곳 중 ${inRange}곳이 여유 범위에 들어와요`}
        </span>
      </div>

      <div className="mt-4">
        <p className="text-[12px] font-bold text-ms-gray-700">사이즈를 눌러보세요</p>
        <div className="mt-2 flex gap-2">
          {sizes.map((s) => (
            <button
              key={s}
              onClick={() => setSelected(s)}
              className={`h-[42px] min-w-[52px] flex-1 rounded-md border text-[14px] font-bold transition-colors ${
                size === s
                  ? "border-ms-black bg-ms-black text-white"
                  : "border-ms-gray-300 bg-white text-ms-gray-900"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-[14px]">
        {current?.axes.map((axis) => <FitBar key={axis.key} axis={axis} />)}
      </div>

      <div className="mt-5 rounded-lg bg-ms-gray-100 p-3">
        <div className="flex items-center gap-[5px]">
          <span className="rounded-full bg-ms-black px-[6px] py-[2px] text-[9px] font-bold text-white">
            AI
          </span>
          <span className="text-[11px] font-bold text-ms-gray-700">이렇게 입혀져요</span>
        </div>
        <p className="mt-2 text-[13px] leading-[1.6] text-ms-gray-700">
          {aiState === "loading" && "핏 설명을 만드는 중…"}
          {aiState === "done" && aiText}
          {aiState === "failed" && (
            <span className="text-ms-gray-500">
              설명을 불러오지 못했어요. 위 수치 판정을 참고해 주세요.
            </span>
          )}
        </p>
      </div>
    </section>
  );
}

function FitBar({ axis }: { axis: AxisResult }) {
  if (axis.ease === null) {
    // 값 없는 축은 추정치로 채우지 않는다 — "측정값 없음"으로만 표시 (PRD §8.1)
    return (
      <div className="opacity-60">
        <div className="flex items-baseline justify-between">
          <span className="text-[13px] font-bold">{axis.label}</span>
          <span className="text-[12px] text-ms-gray-500">측정값 없음</span>
        </div>
      </div>
    );
  }

  const pos = Math.min(95, Math.max(5, ((axis.ease - axis.min) / (axis.max - axis.min || 1)) * 100));
  const color =
    axis.verdict === "small"
      ? "bg-fit-tight"
      : axis.verdict === "loose" || axis.verdict === "big"
        ? "bg-fit-loose"
        : "bg-fit-good";
  const sign = axis.ease >= 0 ? "+" : "−";

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-[13px] font-bold">{axis.label}</span>
        <span className="flex items-baseline gap-[6px]">
          <span className="text-[11px] text-ms-gray-500">
            {sign}
            {Math.abs(axis.ease).toFixed(1)}cm
          </span>
          <span className="text-[12px] font-bold">{VERDICT_TEXT[axis.verdict]}</span>
        </span>
      </div>
      <div className="relative mt-[6px] h-[5px] rounded-full bg-ms-gray-100">
        <div
          className={`absolute top-1/2 h-[11px] w-[11px] -translate-x-1/2 -translate-y-1/2 rounded-full ${color}`}
          style={{ left: `${pos}%` }}
        />
      </div>
      <div className="mt-[3px] flex justify-between text-[10px] text-ms-gray-300">
        <span>낌</span>
        <span>여유</span>
      </div>
    </div>
  );
}

function NoProfile() {
  return (
    <section className="mt-5 flex flex-col items-center rounded-[4px] bg-ms-gray-100 px-4 py-7">
      <p className="text-[14px] font-bold">이 옷이 나한테 어떻게 맞을까요?</p>
      <p className="mt-1 text-[12px] text-ms-gray-700">
        다섯 부위만 재면 부위별 예상 핏을 알려드려요
      </p>
      <Link
        href="/measure-guide"
        className="mt-3 flex h-[42px] items-center rounded-[4px] bg-ms-black px-5 text-[13px] font-bold text-white"
      >
        내 Fit 정보 만들기
      </Link>
    </section>
  );
}
```

- [ ] **Step 2: product/[id]/page.tsx에서 axes 계산 제거 + props 교체**

`page.tsx`에서:
1. import에서 `type FitAxis` 제거 (`import PersonalFitSection from "@/components/product/PersonalFitSection";`).
2. `declared`/`EASE_COMPARES`/`axes` 계산 블록(46–53행 부근) 삭제 — 축 선정은 이제 엔진이 한다.
3. 호출부 교체:

```tsx
<PersonalFitSection productId={product.productId} sizes={product.sizes} />
```

- [ ] **Step 3: 검증 — 타입체크 + 브라우저**

```bash
npx tsc --noEmit && npm test
```

Expected: 둘 다 EXIT 0.

브라우저(`localhost:3799`)에서 확인:
1. `/fit-input`에서 프로필 저장 (예: 어깨 44 / 가슴 96 / 허리 78 / 엉덩이 96 / 허벅지 56, 키 175/몸무게 68, 상·하의 정핏)
2. `/product/3165127` 진입 → 추천 배지가 즉시 뜨고, "UI 전용 · 엔진 미연결" 배지가 **없어야** 한다
3. **사이즈 버튼 클릭 → 막대가 즉시 갱신** (데모 하이라이트), AI 문장은 잠깐 뒤 갱신
4. 사이즈 버튼 빠르게 연타 → 마지막 클릭의 설명만 남는지 (시퀀스 토큰)
5. `/product/5937480` (하의) → 허리·엉덩이·허벅지 막대 + 총장 축 "측정값 없음"
6. localStorage 비운 시크릿 창 → "내 Fit 정보 만들기" CTA

- [ ] **Step 4: Commit**

```bash
git add src/components/product/PersonalFitSection.tsx "src/app/product/[id]/page.tsx"
git commit -m "feat: 사이즈 버튼 → 부위별 핏 실시간 갱신 (배지 캐시 + 디바운스/시퀀스 토큰 LLM)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 6: SimilarUsersSection — 유사 체형 스냅·후기 연결

**Files:**
- Create: `src/components/product/SimilarUsersSection.tsx`
- Delete: `src/components/product/SimilarSnaps.tsx`
- Modify: `src/app/product/[id]/page.tsx`

**Interfaces:**
- Consumes: Task 4 응답 형태 · `loadProfile` (`@/lib/profile`)
- Produces: `<SimilarUsersSection productId={number} fallback={FallbackSnap[]} />` — `FallbackSnap = { snapId: number; image: string; size: string; height: number | null; weight: number | null; comment: string }` (프로필 없을 때 보여줄 기본 스냅, 서버에서 `imageUrl` 적용해 내려준다)

- [ ] **Step 1: SimilarUsersSection.tsx 작성**

```tsx
"use client";

import { useEffect, useState } from "react";
import { loadProfile } from "@/lib/profile";

export type FallbackSnap = {
  snapId: number;
  image: string;
  size: string;
  height: number | null;
  weight: number | null;
  comment: string;
};

type MatchItem = {
  userId: string;
  height: number;
  weight: number;
  similarity: number;
  size: string | null;
  card: { type: "snap"; image: string; comment: string } | { type: "review"; text: string };
};

/**
 * PRD §8.2 — 진입 시 1회 호출, 사이즈가 바뀌어도 재호출하지 않는다.
 * 프로필 없으면 매칭 없이 기본 스냅을 보여준다 (무신사 원본 섹션과 동일한 형태).
 * 스냅 이미지·키·몸무게는 실데이터, 매칭에 쓰인 부위치수는 합성이다 — 데이터 경계 주의.
 */
export default function SimilarUsersSection({
  productId,
  fallback,
}: {
  productId: number;
  fallback: FallbackSnap[];
}) {
  const [items, setItems] = useState<MatchItem[] | null>(null);
  const [hasProfile, setHasProfile] = useState<boolean | null>(null);

  useEffect(() => {
    const p = loadProfile();
    if (!p) {
      setHasProfile(false);
      return;
    }
    setHasProfile(true);
    fetch("/api/similar-users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId,
        body: { shoulder: p.shoulder, chest: p.chest, waist: p.waist, hip: p.hip },
        preference: p.preference,
      }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => setItems(d.users ?? []))
      .catch(() => setItems(null));
  }, [productId]);

  if (hasProfile === null) return null;

  // 프로필 없음 / 매칭 실패 → 기본 스냅 (매칭이라고 말하지 않는다)
  if (!hasProfile || items === null) {
    if (fallback.length === 0) return null;
    return (
      <section className="mt-14 border-t border-ms-line pt-10">
        <h2 className="text-[18px] font-bold">
          이 상품의 스냅<span className="ml-1 text-ms-gray-500">({fallback.length})</span>
        </h2>
        {!hasProfile && (
          <p className="mt-1 text-[12px] text-ms-gray-500">
            Fit 정보를 입력하면 나와 비슷한 체형 순으로 보여드려요
          </p>
        )}
        <div className="mt-4 grid grid-cols-5 gap-3">
          {fallback.map((s) => (
            <figure key={s.snapId}>
              <SnapImage image={s.image} size={s.size} />
              <figcaption className="mt-[6px]">
                {s.height && (
                  <p className="text-[11px] font-bold">
                    {s.height}cm · {s.weight}kg
                  </p>
                )}
                <p className="mt-[2px] line-clamp-2 text-[11px] leading-[1.4] text-ms-gray-500">
                  {s.comment}
                </p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    );
  }

  if (items.length === 0) return null;

  return (
    <section className="mt-14 border-t border-ms-line pt-10">
      <h2 className="text-[18px] font-bold">
        나와 비슷한 체형의 스냅·후기
        <span className="ml-1 text-ms-gray-500">({items.length})</span>
      </h2>
      <p className="mt-1 text-[12px] text-ms-gray-500">
        이 상품을 실제 구매한 사람 중 체형이 가까운 순이에요
      </p>

      <div className="mt-4 grid grid-cols-5 gap-3">
        {items.map((it, rank) => (
          <figure key={it.userId}>
            {it.card.type === "snap" ? (
              <SnapImage image={it.card.image} size={it.size} />
            ) : (
              <div className="flex aspect-[3/4] flex-col justify-between overflow-hidden rounded-md bg-ms-gray-100 p-3">
                <p className="line-clamp-[8] text-[11px] leading-[1.5] text-ms-gray-900">
                  {it.card.text}
                </p>
                {it.size && (
                  <span className="self-start rounded-[3px] bg-black/60 px-[5px] py-[2px] text-[10px] font-bold text-white">
                    {it.size}
                  </span>
                )}
              </div>
            )}
            <figcaption className="mt-[6px]">
              <p className="text-[11px] font-bold">
                {rank + 1}위 · {it.height}cm · {it.weight}kg
              </p>
              {it.card.type === "snap" && (
                <p className="mt-[2px] line-clamp-2 text-[11px] leading-[1.4] text-ms-gray-500">
                  {it.card.comment}
                </p>
              )}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

function SnapImage({ image, size }: { image: string; size: string | null }) {
  return (
    <div className="relative aspect-[3/4] overflow-hidden rounded-md bg-ms-gray-100">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} alt="" className="h-full w-full object-cover" loading="lazy" />
      {size && (
        <span className="absolute bottom-1 left-1 rounded-[3px] bg-black/60 px-[5px] py-[2px] text-[10px] font-bold text-white">
          {size}
        </span>
      )}
    </div>
  );
}
```

- [ ] **Step 2: page.tsx 연결 + 구 컴포넌트 삭제**

`src/app/product/[id]/page.tsx`:
1. `import SimilarSnaps …` → `import SimilarUsersSection from "@/components/product/SimilarUsersSection";`
2. `<SimilarSnaps snaps={…} usersById={…} />` 자리를 다음으로 교체:

```tsx
<SimilarUsersSection
  productId={product.productId}
  fallback={productSnaps.slice(0, 5).map((s) => {
    const u = usersById[s.userId];
    return {
      snapId: s.snapId,
      image: imageUrl(s.images[0]),
      size: s.size,
      height: u?.height ?? null,
      weight: u?.weight ?? null,
      comment: s.comment,
    };
  })}
/>
```

3. 구 파일 삭제:

```bash
rm src/components/product/SimilarSnaps.tsx
```

- [ ] **Step 3: 검증**

```bash
npx tsc --noEmit
```

Expected: EXIT 0.

브라우저 확인:
1. `/product/3165127` (스냅 81장) — 프로필 있는 상태 → "나와 비슷한 체형의 스냅·후기" 5장 전부 이미지, "매칭 미연결" 배지 없음
2. `/product/4742101` (스냅 1장) — 스냅 1 + 리뷰 텍스트 카드 4로 5칸이 채워짐
3. 시크릿 창(프로필 없음) → "이 상품의 스냅" + 안내 문구

- [ ] **Step 4: Commit**

```bash
git add -A src/components/product src/app/product
git commit -m "feat: 유사 체형 스냅·후기 섹션 — Top5 매칭 + 리뷰 카드 폴백 + 무프로필 기본 스냅

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 7: 트렌드 파이프라인 — Mock Collector + 분석 Agent + 시연 스킬

**Files:**
- Create: `tools/collect_trends_mock.py` (Mock Collector — 합성 콘텐츠 생성)
- Create: `mock/trend_sources.json` (Mock Collector 산출물 — 전부 합성)
- Create: `tools/build_trends.py` (분석 Agent — Scout·Synthesizer·검증)
- Create: `mock/trends.json` (분석 산출물 — 먼저 `[]`로 커밋해 빌드 안정화)
- Create: `.claude/skills/trend-collector/SKILL.md` (시연 스킬)

**Interfaces:**
- Consumes: 없음 (엔진·API와 완전 독립 — Lane C)
- Produces: `mock/trends.json` — Task 8의 `Trend` 타입이 이 스키마를 그대로 읽는다:
  `{trend_id, name, category: "top"|"bottom", attributes: {silhouette: {fit, length}, material: {texture[], visual_property[]}}, signals: {content_count, independent_authors, source_count}, evidence: [{content_id, url, published_at, author_id, source, original_text, evidence_span}], confidence}`

**수집 방식 결정 (2026-07-18, 사용자 확정):** 실수집·검증은 시간이 촉박하므로 **수집은
Mock Collector 스크립트가 합성 콘텐츠를 생성**하고, **분석 Agent(Scout·Synthesizer·검증)는
실제로 실행**한다. 합성 콘텐츠는 `mock://` URL + `synthetic: true`로 명시해 실데이터로
오인될 수 없게 한다 — 발표에서 "실수집했다"고 말하지 않는다 (CLAUDE.md §트렌드 데이터의 경계).
운영 비전은 Orchestrator가 채널 Scout를 **주기적으로 자율 실행**해 Trend Store를 상시
갱신하는 구조이고(PRD §8.3), 이 태스크의 스킬은 그 1사이클을 압축 시연한다.

- [ ] **Step 1: 빈 trends.json 커밋 (빌드 안정화 먼저)**

```bash
echo "[]" > mock/trends.json
git add mock/trends.json
git commit -m "chore: trends.json 자리 확보 (빈 배열 — UI는 빈 배열이면 트렌드 섹션 숨김)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

- [ ] **Step 2: Mock Collector — `tools/collect_trends_mock.py` 작성 + 실행**

합성 콘텐츠는 **보유 상품과 매칭 가능한 클러스터**(상의 오버핏, 하의 와이드)로 구성하고,
분석 Agent가 걸러내는 걸 시연하기 위한 **노이즈**(패션 무관·부정 맥락)를 섞는다.
같은 의미를 서로 다른 표현으로 쓰는 것이 핵심이다 — Synthesizer의 통합을 보여주는 재료.

```python
#!/usr/bin/env python3
"""Mock Collector — 채널별 Scout가 '수집했다고 가정'하는 합성 콘텐츠를 생성한다.

⚠️ 전부 합성이다 (PRD §9.2). URL은 mock:// 로 시작해 실데이터로 오인될 수 없게 한다.
실서비스에서는 이 파일이 YouTube/Instagram/Naver Scout의 주기 자율 실행 산출물로 대체된다.
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# (source, author_id, original_text) — 클러스터별로 표현을 다르게, 작성자·채널을 독립적으로.
ITEMS = [
    # 오버핏 상의 클러스터
    ("youtube", "ch_fitlog", "요즘 티셔츠는 크게 입는 게 대세, 오버핏 실루엣 정리"),
    ("youtube", "ch_dailymode", "아빠 옷장에서 꺼낸 듯한 박시한 반팔 코디"),
    ("blog", "blog_ootd_kim", "어깨가 뚝 떨어지는 루즈한 티가 다시 보이기 시작했다"),
    ("news", "press_fashionbiz", "박시 실루엣 상의, 올여름 스트리트 키워드로"),
    # 와이드 하의 클러스터
    ("youtube", "ch_denimlab", "통 넓은 와이드 팬츠 하나로 하체 고민 끝"),
    ("blog", "blog_hyeon", "바지는 무조건 넓게, 와이드 데님 입는 법"),
    ("blog", "blog_ootd_kim", "슬림한 바지 대신 통이 넉넉한 팬츠로 바꿨다"),
    ("news", "press_styleweek", "폭 넓은 팬츠 실루엣, 검색어 상위권 진입"),
    # 노이즈 — Scout가 제외/부정 분류하는 걸 시연하는 장치
    ("youtube", "ch_foodtour", "성수동 베이글 맛집 웨이팅 후기"),
    ("blog", "blog_hyeon", "스키니진 유행은 이제 끝났다는 생각이 든다"),
]


def main():
    sources = []
    for i, (source, author, text) in enumerate(ITEMS, 1):
        cid = f"mock_{i:02d}"
        sources.append({
            "content_id": cid,
            "source": source,
            "url": f"mock://{source}/{cid}",
            "title": text,
            "published_at": None,
            "author_id": author,
            "original_text": text,
            "synthetic": True,
        })
    out = os.path.join(ROOT, "mock", "trend_sources.json")
    json.dump(sources, open(out, "w"), ensure_ascii=False, indent=2)
    print(f"합성 콘텐츠 {len(sources)}건 생성 → mock/trend_sources.json (전부 mock:// — 실데이터 아님)")


if __name__ == "__main__":
    main()
```

```bash
python3 tools/collect_trends_mock.py
```

Expected: `합성 콘텐츠 10건 생성 → mock/trend_sources.json (전부 mock:// — 실데이터 아님)`

- [ ] **Step 3: `tools/build_trends.py` 작성**

```python
#!/usr/bin/env python3
"""Trend Fit 준비 단계 1회 실행: trend_sources.json → (Scout → Synthesizer → 검증) → trends.json

PRD §8.3. 관측(원문·URL)은 이 파일이 보존·검증하고, LLM은 해석(속성 구조화·표현 통합)만 한다.
signals(건수·독립 작성자 수·출처 수)는 LLM이 아니라 **이 코드가 evidence에서 센다**.
"""
import json
import os
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL = os.environ.get("OPENAI_MODEL", "gpt-5.4-nano")

FITS = ["slim", "regular", "overfit", "wide"]
LENGTHS = ["crop", "regular", "long"]

SCOUT_SYSTEM = """너는 한국어 패션 콘텐츠에서 트렌드 신호를 구조화하는 Scout다.
각 item의 original_text에서만 근거를 찾는다. 원문에 없는 사실·수치·브랜드를 만들지 않는다.
출력은 JSON: {"items": [{"content_id": str,
  "evidence_span": "original_text의 부분 문자열 그대로",
  "candidate_trend": str, "category": "top"|"bottom",
  "fit": "slim"|"regular"|"overfit"|"wide"|null,
  "length": "crop"|"regular"|"long"|null,
  "mention_context": "positive"|"negative"|"retrospective"|"ad"|"unclear"}]}
패션 트렌드와 무관한 item은 결과에서 제외한다. 확신이 없는 필드는 null."""

SYNTH_SYSTEM = """너는 Scout 결과에서 유사 표현을 대표 트렌드로 통합하는 Synthesizer다.
같은 의미의 서로 다른 표현(예: 베이비 티 = tiny tee = 딱 붙는 짧은 반팔)을 하나로 묶는다.
출력은 JSON: {"trends": [{"trend_id": "영문_스네이크", "name": "한국어 대표명",
  "category": "top"|"bottom",
  "fit": "slim"|"regular"|"overfit"|"wide"|null,
  "length": "crop"|"regular"|"long"|null,
  "content_ids": [해당 트렌드 근거인 Scout item의 content_id 목록]}]}
근거 content_id가 2개 미만인 후보는 trends에 넣지 않는다. 새 content_id를 만들지 않는다."""


def load_key():
    key = os.environ.get("OPENAI_API_KEY", "").strip()
    if key:
        return key
    env_path = os.path.join(ROOT, ".env.local")
    if os.path.exists(env_path):
        for line in open(env_path):
            if line.startswith("OPENAI_API_KEY="):
                return line.split("=", 1)[1].strip()
    return None


def chat_json(key, system, user_obj):
    body = json.dumps({
        "model": MODEL,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": json.dumps(user_obj, ensure_ascii=False)},
        ],
        "max_completion_tokens": 4000,
        "response_format": {"type": "json_object"},
    }).encode("utf-8")
    req = urllib.request.Request(
        "https://api.openai.com/v1/chat/completions",
        data=body,
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {key}"},
    )
    with urllib.request.urlopen(req, timeout=90) as res:
        payload = json.load(res)
    return json.loads(payload["choices"][0]["message"]["content"])


def main():
    key = load_key()
    if not key:
        print("OPENAI_API_KEY 없음 — trends.json을 갱신하지 않고 종료 (기존 파일 유지)")
        sys.exit(1)

    sources = json.load(open(os.path.join(ROOT, "mock", "trend_sources.json")))
    by_id = {s["content_id"]: s for s in sources}
    print(f"입력 콘텐츠 {len(sources)}건")

    # --- Scout: 해석 (LLM) ---
    scout = chat_json(key, SCOUT_SYSTEM, {"items": [
        {"content_id": s["content_id"], "original_text": s["original_text"]} for s in sources
    ]})

    # --- 검증 1: evidence_span이 원문에 실존 + enum 값 검사 (코드) ---
    valid = []
    for it in scout.get("items", []):
        src = by_id.get(it.get("content_id"))
        if not src:
            continue
        span = it.get("evidence_span") or ""
        if span not in src["original_text"]:
            print(f"DROP {it['content_id']}: evidence_span이 원문에 없음")
            continue
        if it.get("category") not in ("top", "bottom"):
            continue
        if it.get("fit") not in FITS + [None] or it.get("length") not in LENGTHS + [None]:
            continue
        valid.append(it)
    print(f"Scout 유효 {len(valid)}건 / {len(scout.get('items', []))}건")

    # --- Synthesizer: 표현 통합 (LLM) ---
    synth = chat_json(key, SYNTH_SYSTEM, {"items": valid})

    # --- 검증 2 + signals 집계 (코드가 센다 — LLM 수치 신뢰 안 함) ---
    trends = []
    for t in synth.get("trends", []):
        ids = [i for i in t.get("content_ids", []) if any(v["content_id"] == i for v in valid)]
        evidence = []
        for cid in ids:
            src = by_id[cid]
            it = next(v for v in valid if v["content_id"] == cid)
            evidence.append({
                "content_id": cid, "url": src["url"], "published_at": src.get("published_at"),
                "author_id": src.get("author_id"), "source": src.get("source"),
                "original_text": src["original_text"], "evidence_span": it["evidence_span"],
            })
        authors = {e["author_id"] for e in evidence if e["author_id"]}
        sources_kinds = {e["source"] for e in evidence if e["source"]}
        if len(evidence) < 2 or len(authors) < 2:
            print(f"SKIP {t.get('trend_id')}: 근거 부족 (insufficient_evidence)")
            continue
        if t.get("category") not in ("top", "bottom") or t.get("fit") not in FITS + [None]:
            continue
        trends.append({
            "trend_id": t["trend_id"], "name": t["name"], "category": t["category"],
            "attributes": {
                "silhouette": {"fit": t.get("fit"), "length": t.get("length")},
                "material": {"texture": [], "visual_property": []},
            },
            "signals": {
                "content_count": len(evidence),
                "independent_authors": len(authors),
                "source_count": len(sources_kinds),
            },
            "evidence": evidence,
            "confidence": round(min(1.0, 0.4 + 0.1 * len(authors)), 2),
        })

    out = os.path.join(ROOT, "mock", "trends.json")
    json.dump(trends, open(out, "w"), ensure_ascii=False, indent=2)
    print(f"trends.json 저장: 트렌드 {len(trends)}개")


if __name__ == "__main__":
    main()
```

- [ ] **Step 4: 실행 + 산출물 검증**

```bash
python3 tools/build_trends.py
python3 - <<'EOF'
import json
trends = json.load(open("mock/trends.json"))
assert isinstance(trends, list)
for t in trends:
    assert t["category"] in ("top", "bottom")
    assert t["signals"]["independent_authors"] >= 2
    for e in t["evidence"]:
        assert e["evidence_span"] in e["original_text"], "역추적 실패"
        assert e["url"].startswith("mock://"), "합성 콘텐츠는 반드시 mock:// URL"
print(f"OK — 트렌드 {len(trends)}개, 전 evidence 역추적 성공")
EOF
```

Expected: `OK — 트렌드 N개` (N ≥ 1이면 이상적, 0이어도 태스크는 성공 — UI가 숨김 처리).
키가 없으면 스크립트가 exit 1 — trends.json은 `[]` 유지, 데모 생존.

- [ ] **Step 5: 시연 스킬 — `.claude/skills/trend-collector/SKILL.md`**

```markdown
---
name: trend-collector
description: Trend Fit 수집·분석 파이프라인 1사이클 시연 — Mock Collector가 합성 콘텐츠를 생성하고, 분석 Agent(OpenAI Scout·Synthesizer)가 트렌드 프로필로 가공해 mock/trends.json을 갱신한다
---

# Trend Collector — 파이프라인 시연

운영 설계에서는 Trend Orchestrator가 채널별 Scout를 **주기적으로 자율 실행**해 Trend Store를
갱신하고, 그 결과가 홈 "트렌드 나우" 상품 노출에 쓰인다 (PRD §8.3). 이 스킬은 그 1사이클을
압축 시연한다. **수집은 Mock**(합성 콘텐츠, `mock://` URL) · **분석·통합·검증은 실제 실행**이다.

## 실행 순서

1. `python3 tools/collect_trends_mock.py` — Mock Collector가 합성 콘텐츠 생성 (`mock/trend_sources.json`)
2. `python3 tools/build_trends.py` — Scout(의미 추출) · Synthesizer(표현 통합) · 검증(evidence 역추적) → `mock/trends.json`
3. 결과를 요약해 보여준다:
   - 트렌드 몇 개가 확정됐고, **서로 다른 표현이 어떻게 하나로 통합**됐는지 (예: "크게 입는" · "박시한" · "루즈한" → 오버핏)
   - **노이즈가 걸러졌는지** (패션 무관 콘텐츠 제외, 부정 맥락 분류)
   - insufficient_evidence로 제외된 후보가 있는지
4. 홈(`/`)을 새로고침하면 트렌드 나우 섹션에 반영됨을 안내한다.

## 경계 (발표에서 지킬 것)

- "실수집했다"고 말하지 않는다 — 수집은 Mock이고, **증명하는 건 분석·통합·번역 메커니즘**이다.
- OPENAI_API_KEY가 없으면 build_trends.py는 기존 trends.json을 건드리지 않고 종료한다 — 데모 생존.
- 추천 사이즈·착용 판정은 기존 수치 엔진 몫 — 트렌드는 절대 덮어쓰지 않는다.
```

- [ ] **Step 6: 커밋**

```bash
git add tools/collect_trends_mock.py mock/trend_sources.json mock/trends.json tools/build_trends.py .claude/skills/trend-collector/SKILL.md
git commit -m "feat: Trend Fit 파이프라인 — Mock Collector + 분석 Agent + /trend-collector 시연 스킬

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 8: 트렌드 UI — 홈 트렌드 나우 + 상세 트렌드핏 카드

**Files:**
- Create: `src/lib/trend.ts`
- Create: `src/components/home/TrendNowSection.tsx`
- Create: `src/components/product/TrendFitCard.tsx`
- Modify: `src/app/page.tsx` (트렌드 나우 삽입)
- Modify: `src/app/product/[id]/page.tsx` (카드 데이터 전달)
- Modify: `src/components/product/PersonalFitSection.tsx` (`trendSlot?: React.ReactNode` prop 추가 — 배지 아래에 렌더)

**Interfaces:**
- Consumes: `mock/trends.json` (Task 7 스키마), `products`/`imageUrl` (`@/lib/data`), 배지 모드 `/api/fit-recommend` (Task 3 계약: `{mode:"badge", recommended, ...}`), `loadProfile()` (`@/lib/profile`)
- Produces: `matchTrendProducts(trend, products): {product: Product, matchedOn: string[]}[]`

**원칙:** 매칭 규칙은 순수 코드 — LLM 없음. **매칭 근거(matchedOn)가 없으면 카드를 만들지
않는다.** 문구는 템플릿 — "많이 노출된 상품" 금지, "이 트렌드와 잘 맞는 상품"까지만.
매칭이 단순 속성 교집합이라 vitest는 생략한다 (Global Constraints의 TDD 범위 결정과 동일 논리) —
`tsc`와 브라우저로 확인.

- [ ] **Step 1: `src/lib/trend.ts` — 타입 + 매칭 규칙**

```typescript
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
  }[];
  confidence: number;
}

/**
 * 상품 쪽 핏 신호. 핏 라벨은 §8.1 엔진 입력은 아니지만(판정 금지),
 * PRD §8.3이 명시한 트렌드 "표시 계층" 매칭 속성으로는 허용된다.
 * 라벨과 상품명 어디서 왔는지 matchedOn에 기록해 카드에 근거로 보여준다.
 */
const FIT_LABEL_MAP: Record<string, string> = {
  "오버 사이즈": "overfit",
  "오버사이즈": "overfit",
  "오버핏": "overfit",
  "루즈": "overfit",
  "레귤러": "regular",
  "정핏": "regular",
  "슬림": "slim",
  "와이드": "wide",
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
    signals.push({ value: FIT_LABEL_MAP[label], on: `핏 라벨 '${label}'` });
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
```

- [ ] **Step 2: `@/lib/data`에 trends export 추가**

`src/lib/data.ts`의 기존 mock import들 옆에:

```typescript
import trendsJson from "../../mock/trends.json";
import type { Trend } from "./trend";

export const trends = trendsJson as unknown as Trend[];
```

- [ ] **Step 3: `src/components/product/TrendFitCard.tsx` — 표시 전용 (서버 렌더 가능)**

```tsx
import type { Trend } from "@/lib/trend";

/**
 * PRD §7.4 트렌드핏 카드 — 매칭 근거가 있을 때만 page.tsx가 렌더한다.
 * 문구는 전부 템플릿: LLM·과장("급상승"·"많이 노출") 없음.
 */
export default function TrendFitCard({
  trend,
  matchedOn,
}: {
  trend: Trend;
  matchedOn: string[];
}) {
  const spans = [...new Set(trend.evidence.map((e) => e.evidence_span))].slice(0, 2);
  return (
    <div className="mt-3 rounded-[6px] border border-ms-line bg-ms-gray-100 px-4 py-3">
      <p className="text-[12px] font-bold text-ms-gray-700">
        지금 떠오르는 <span className="text-ms-black">{trend.name}</span>
      </p>
      <p className="mt-1 text-[12px] leading-[1.6] text-ms-gray-500">
        독립 작성자 {trend.signals.independent_authors}명 · 콘텐츠{" "}
        {trend.signals.content_count}건 · 출처 {trend.signals.source_count}곳에서{" "}
        {spans.map((s) => `"${s}"`).join(", ")} 같은 표현이 확인됐어요.
      </p>
      <p className="mt-1 text-[12px] text-ms-gray-700">
        이 상품은 {matchedOn.join(" · ")}(이)가 이 흐름과 잘 맞아요.
      </p>
    </div>
  );
}
```

- [ ] **Step 4: `PersonalFitSection`에 `trendSlot` prop 추가**

`src/components/product/PersonalFitSection.tsx`의 props에 `trendSlot?: React.ReactNode`를
추가하고, **추천 배지 블록 바로 아래·부위별 막대 위**에 `{trendSlot}`을 렌더한다 (§7.4 배치 순서 2번).

- [ ] **Step 5: `src/app/product/[id]/page.tsx` — 카드 데이터 전달**

기존 PersonalFitSection 호출부를 다음으로 교체 (서버에서 매칭 계산, 매칭 없으면 slot 없음):

```tsx
import TrendFitCard from "@/components/product/TrendFitCard";
import { matchTrendProducts } from "@/lib/trend";
import { trends } from "@/lib/data";
```

```tsx
const trendMatch = trends
  .flatMap((t) =>
    matchTrendProducts(t, [product]).map((m) => ({ trend: t, matchedOn: m.matchedOn })),
  )
  .at(0);

<PersonalFitSection
  productId={product.productId}
  sizes={product.sizes}
  trendSlot={
    trendMatch ? (
      <TrendFitCard trend={trendMatch.trend} matchedOn={trendMatch.matchedOn} />
    ) : undefined
  }
/>
```

- [ ] **Step 6: `src/components/home/TrendNowSection.tsx` — 홈 트렌드 나우 (클라이언트)**

serializable props만 받는다 (`@/lib/data`를 클라이언트에서 import하지 않는다 — 번들 경계).
Fit 프로필이 있으면 매칭 상품의 배지를 배지 모드로 fetch.

```tsx
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadProfile } from "@/lib/profile";

export interface TrendNowItem {
  trendId: string;
  name: string;
  authors: number;
  contents: number;
  sources: number;
  spans: string[];
  products: {
    productId: number;
    name: string;
    brand: string;
    image: string; // 서버에서 imageUrl 적용된 절대 URL
    price: string; // 서버에서 formatPrice 적용
    matchedOn: string[];
  }[];
}

/** PRD §7.1 트렌드 나우 — §2.4 홈 지면 문제에 대한 응답. 빈 배열이면 렌더 안 함. */
export default function TrendNowSection({ items }: { items: TrendNowItem[] }) {
  const [badges, setBadges] = useState<Record<number, string>>({});
  const [hasProfile, setHasProfile] = useState(false);

  useEffect(() => {
    const profile = loadProfile();
    if (!profile) return;
    setHasProfile(true);
    const ids = items.flatMap((t) => t.products.map((p) => p.productId));
    ids.forEach(async (id) => {
      try {
        const res = await fetch("/api/fit-recommend", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId: id,
            body: {
              shoulder: profile.shoulder,
              chest: profile.chest,
              waist: profile.waist,
              hip: profile.hip,
              thigh: profile.thigh,
            },
            preference: profile.preference,
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data.recommended) setBadges((b) => ({ ...b, [id]: data.recommended }));
      } catch {
        /* 배지 실패는 조용히 — 카드 자체는 뜬다 */
      }
    });
  }, [items]);

  if (items.length === 0) return null;

  return (
    <section className="ms-container pt-14">
      <h2 className="text-[20px] font-bold leading-tight">트렌드 나우</h2>
      <p className="mt-1 text-[13px] text-ms-gray-500">
        여러 채널에서 확인된 흐름을 {hasProfile ? "내 Fit 정보에 맞춰" : ""} 보여드려요
        {!hasProfile && (
          <>
            {" · "}
            <Link href="/measure-guide" className="underline">
              Fit 정보를 입력하면 내 사이즈로 보여드려요
            </Link>
          </>
        )}
      </p>

      {items.map((t) => (
        <div key={t.trendId} className="mt-5 rounded-[6px] border border-ms-line p-5">
          <p className="text-[15px] font-bold">지금 떠오르는 {t.name}</p>
          <p className="mt-1 text-[12px] text-ms-gray-500">
            독립 작성자 {t.authors}명 · 콘텐츠 {t.contents}건 · 출처 {t.sources}곳 —{" "}
            {t.spans.map((s) => `"${s}"`).join(", ")}
          </p>
          <div className="mt-4 grid grid-cols-5 gap-4">
            {t.products.map((p) => (
              <Link key={p.productId} href={`/product/${p.productId}`} className="group block">
                <div className="relative overflow-hidden rounded-[4px] bg-ms-gray-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.image} alt="" className="aspect-[3/4] w-full object-cover" />
                  {badges[p.productId] && (
                    <span className="absolute left-2 top-2 rounded-[3px] bg-ms-black px-2 py-[3px] text-[11px] font-bold text-white">
                      {badges[p.productId]} 추천
                    </span>
                  )}
                </div>
                <p className="mt-2 text-[12px] font-bold">{p.brand}</p>
                <p className="truncate text-[12px] text-ms-gray-700">{p.name}</p>
                <p className="mt-[2px] text-[13px] font-bold">{p.price}</p>
                <p className="mt-[2px] text-[11px] text-ms-gray-500">{p.matchedOn[0]} 일치</p>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
```

- [ ] **Step 7: `src/app/page.tsx` — 섹션 삽입 (서버에서 직렬화)**

import 추가:

```tsx
import TrendNowSection, { type TrendNowItem } from "@/components/home/TrendNowSection";
import { products, trends, imageUrl, formatPrice } from "@/lib/data";
import { matchTrendProducts } from "@/lib/trend";
```

`HomePage` 본문에서 `<HeroRow />` 바로 아래에:

```tsx
const trendItems: TrendNowItem[] = trends
  .map((t) => {
    const matched = matchTrendProducts(t, products);
    return {
      trendId: t.trend_id,
      name: t.name,
      authors: t.signals.independent_authors,
      contents: t.signals.content_count,
      sources: t.signals.source_count,
      spans: [...new Set(t.evidence.map((e) => e.evidence_span))].slice(0, 2),
      products: matched.slice(0, 5).map(({ product, matchedOn }) => ({
        productId: product.productId,
        name: product.name,
        brand: product.brand.name,
        image: imageUrl(product.thumbnail),
        price: formatPrice(product.price.sale),
        matchedOn,
      })),
    };
  })
  .filter((t) => t.products.length > 0)
  .slice(0, 2);
```

```tsx
<TrendNowSection items={trendItems} />
```

(`trendItems` 계산은 컴포넌트 함수 상단에서 — HomePage는 서버 컴포넌트라 mock import 가능.
`imageUrl`/`formatPrice`의 실제 시그니처는 `src/lib/data.ts`에서 확인 후 맞춘다.)

- [ ] **Step 8: 검증 + 커밋**

```bash
npx tsc --noEmit && npm run build
```

브라우저: `/`에 트렌드 나우 섹션 (trends.json이 `[]`면 섹션 자체가 없어야 함),
매칭된 상품 상세에 트렌드핏 카드, 매칭 안 된 상품엔 카드 없음.

```bash
git add src/lib/trend.ts src/lib/data.ts src/components/home/TrendNowSection.tsx src/components/product/TrendFitCard.tsx src/components/product/PersonalFitSection.tsx src/app/page.tsx "src/app/product/[id]/page.tsx"
git commit -m "feat: Trend Fit 표시 계층 — 홈 트렌드 나우 + 상세 트렌드핏 카드 (템플릿 문구, 판정 불변)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 9: 최종 검증 — 전체 파이프라인

**Files:**
- 수정 없음 (검증 전용 — 발견된 문제는 해당 태스크 파일로 돌아가 고친다)

- [ ] **Step 1: 정적 검증 일괄**

```bash
npm test && npx tsc --noEmit && npm run build
```

Expected: 전부 EXIT 0. (build에서 SSG 상품 페이지 7개 생성 확인)

- [ ] **Step 2: LLM 실왕복 1회**

```bash
curl -s localhost:3799/api/llm-health | python3 -m json.tool
```

Expected: 키가 있으면 `ok: true, model: "gpt-5.4-nano", reply: "OK"`. `no_key`면 발표 데모는 rule 판정만으로 진행됨을 인지하고 넘어간다 (죽지 않는 것은 Task 3 Step 4에서 이미 확인).

- [ ] **Step 3: 데모 시나리오 리허설 (브라우저)**

QR → `/measure-guide` → `/fit-input` 저장 → `/` → `/product/3165127` 진입:
- 추천 배지 · 부위별 막대 · AI 문장 · 유사 체형 스냅이 모두 뜬다
- **사이즈 S→M→L 클릭: 막대 즉시 갱신 + 문장 교체** ← 발표에서 보여줄 20초
- `/product/5746364` (스냅 17장, 하의 사이즈 11개)로 하의 데모도 1회
- **트렌드 (Task 7·8을 수행한 경우)**: `/` 트렌드 나우 섹션 + 매칭 상품에 추천 배지,
  매칭된 상품 상세에서 트렌드핏 카드가 배지 아래에 뜬다. 매칭 안 된 상품엔 카드 없음.
  trends.json이 `[]`면 홈 섹션·카드 모두 안 뜨고 나머지 데모는 정상이어야 한다

- [ ] **Step 4: 마무리 커밋**

```bash
git add -A
git status --short   # .env.local이 없어야 한다
git commit -m "chore: 본선 데모 검증 완료 시점 스냅샷

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>" || echo "변경 없음 — OK"
```

---

## Self-Review 결과

- **Spec coverage** (PRD §11.1 대비): 5개 페이지 ✅(기존) · localStorage 프로필 ✅(기존) · `/api/fit-recommend` → Task 3 · `/api/similar-users` → Task 4 · **사이즈 버튼 라이브 갱신** → Task 5 · 스냅/후기 폴백 → Task 6 · **Trend Fit 수직 흐름** → Task 7 · **트렌드 나우 + 트렌드핏 카드** → Task 8. §8.1의 규칙 4단계·length축·누락 축·신축성·동점 규칙 전부 Task 2 테스트에 대응됨. §8.3 원칙(판정 불변·런타임 읽기 전용·템플릿 문구·근거 없으면 카드 없음·evidence 역추적)은 Task 7 검증 코드와 Task 8 매칭 규칙에 반영됨.
- **Placeholder scan**: 코드 블록 전부 완성본. "적절히 처리" 류 표현 없음.
- **Type consistency**: `AxisResult`/`SizeResult`/`BodyInput`은 Task 2가 정의하고 Task 3·5가 동일 이름으로 import. API 응답 필드(`recommended`/`noneWearable`/`sizes`/`result`/`aiText`/`aiError`, `users[].card.type`)는 Task 3↔5, 4↔6에서 일치 확인.
- **의도적 결정 4건** (스펙 공백을 메운 것, 지어낸 목표 수치 아님):
  1. `FIT_DISPLAY_DELTA = 1.5` — 구간 내 슬림/딱맞음/여유 표시 문턱값. PRD 미정, 점수·추천에 영향 없음.
  2. Top5 폴백의 "스냅 보유 유저 먼저"를 **스냅 보유자를 유사도순으로 우선 배치 후 부족분을 리뷰 카드로** 해석 (PRD §8.2 문장 그대로).
  3. 트렌드 확정 최소 요건을 **evidence ≥ 2건 + 독립 작성자 ≥ 2명**으로 설정 (PRD §8.3 "여러 독립 채널·작성자"의 최소 해석 — 미달은 insufficient_evidence로 제외). confidence는 `0.4 + 0.1×작성자수` 상한 1.0 — 표시용 참고치이며 어떤 판정에도 쓰이지 않음.
  4. 트렌드↔상품 매칭에서 핏 라벨 "루즈"를 overfit 버킷으로 정규화 — 표시 계층 한정, §8.1 판정 엔진과 무관.
