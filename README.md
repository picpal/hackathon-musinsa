# 퍼스널핏 (PersonalFit) — 무신사 해커톤 2026 본선

체형 실측 + 선호 핏으로 **부위별 예상 핏**과 **유사 체형의 스냅·후기**를 보여주고,
외부 콘텐츠에서 떠오르는 핏 신호를 **내 몸에 맞는 상품·사이즈로 번역**하는 **Trend Fit** 계층을 얹은 기능 프로토타입.

- 랭킹(많이 구매한 순)은 후행 신호 — 홈은 **트렌드 × 내 Fit** 노출로 역할을 분리한다.
- 트렌드는 판정·추천 사이즈를 절대 덮어쓰지 않는다. Body Fit을 통과한 상품·사이즈 안에서 **설명·정렬만** 한다.

상세 명세는 [`docs/PRD.md`](docs/PRD.md), 트렌드 계층 논의는 [`docs/TREND-FIT-DISCUSSION.md`](docs/TREND-FIT-DISCUSSION.md) 참고.

## 실행

```bash
npm install
cp .env.example .env.local   # OPENAI_API_KEY 입력 (사이즈 선택 시 자연어 2문장 + 트렌드 빌드에만 사용)
npm run dev                  # http://localhost:3000
```

mock 데이터 재생성·검증:

```bash
python3 tools/build_mock.py
python3 tools/verify_mock.py
```

## 페이지

| 경로 | 진입 | 역할 |
|------|------|------|
| `/` | 직접 | 트렌드 나우(트렌드 카드 + 매칭 상품) + 상품 목록 |
| `/measure-guide` | QR | 부위별 측정법 안내 · 같은 부위 2회 측정 유도 |
| `/fit-input` | 가이드 → | 어깨·가슴·허리·엉덩이·허벅지 5부위 + 키·몸무게 + 선호핏 입력 (localStorage 저장, 백엔드·로그인 없음) |
| `/product/[id]` | 메인 → | **핵심 데모** — 사이즈 버튼 선택마다 부위별 예상 핏 실시간 갱신 |
| `/profile` | 네비 → | Fit 정보 확인·수정 |

## 구조

```
사이즈 판정 엔진 (순수 수치 비교)
  mock/categories.json이 단일 진실 — 카테고리별 비교 축·가중치·허용 여유폭(minEase/maxEase)·신축성 보정
  착용 가능(minEase−s ≤ ease ≤ maxEase+s) 중 Σ가중치×|ease−선호핏 목표여유량| 최소인 사이즈 추천
  값 없는 축은 제외 + 가중치 재정규화 · 상품 핏 라벨(오버핏 등)은 엔진 입력이 아님(표시용)

API 2개 (Next.js 서버 라우트)
  /api/similar-users   상품 진입 즉시 1회 — 해당 상품 리뷰어 중 체형 4축 유사 상위 5명 (LLM 없음)
  /api/fit-recommend   size 생략 = 전 사이즈 rule 계산(추천 배지) · size 지정 = 판정 + GPT 자연어 2문장

Trend Fit 파이프라인 (준비 단계 1회 실행, 런타임은 trends.json 읽기만)
  tools/collect_trends_mock.py  Mock Collector — 합성 콘텐츠 생성 (전부 mock:// URL·synthetic 표기)
  tools/build_trends.py         Scout(의미 추출) → Synthesizer(표현 통합) → 코드 검증
                                (evidence 원문 역추적 · 결정적 병합 · 근거 부족 게이트 · signals는 코드가 센다)
  시연: /trend-collector 스킬 — base(트렌드 1개) → next(와이드 팬츠 신규 확정, 홈 노출 변화)
```

제품 런타임 LLM은 OpenAI(`gpt-5.4-nano`)이며 서버 라우트에서만 호출한다. Claude Code는 개발 도구로만 사용 — 제품 코드가 부르지 않는다.

## 데이터 경계 ★

| 실제 (무신사 API) | 합성 (우리가 생성) |
|---|---|
| 상품명·브랜드·가격·카테고리·썸네일·사이즈옵션 | 사이즈별 실측 |
| 리뷰어 키·몸무게·성별 | 체형 부위치수 (핏평가 역산 + 키·몸무게 사전값) |
| 구매 사이즈·사이즈 평가·신축성 평가 | 선호핏 (리뷰 텍스트 추론) |
| 리뷰 텍스트·착용샷·핏 라벨·상품 신축성 | |

트렌드 데이터는 **근거 콘텐츠까지 전부 합성**이다 (Mock Collector 산출물, `mock://`·`synthetic: true`).
실제로 동작하는 것은 **분석 계층**(Scout 의미 추출 · Synthesizer 표현 통합 · evidence 역추적 검증)이다.

```
mock/categories.json     상의/하의 측정축·체형축 매핑·신축성 보정 (엔진 규칙의 원본)
mock/products.json       상품 12
mock/users.json          유저 1221 (키·몸무게 실제 / 부위치수 합성 — 축별 출처는 _axisSource에 기록)
mock/reviews.json        리뷰 1859
mock/snaps.json          스냅 722
mock/trend_sources.json  합성 콘텐츠 (Mock Collector 산출물)
mock/trends.json         트렌드 프로필 + evidence
```

## 알려진 한계

- 실측은 전부 합성 — 이 mock은 **정확도를 증명하지 않는다**. 메커니즘과 UX를 시연한다.
- 1221명 중 234명은 체형 근거가 전혀 없다(설문 미응답 → 사전값만). 유사 체형 매칭이 키·몸무게 baseline을 이 mock에서 이긴다고 주장할 수 없다.
- 트렌드 데모는 예측 정확도를 증명하지 않는다 — 표현 통합·상품 번역 메커니즘의 시연이다. 수집 자동화·주기 실행은 확장 구조로만 설계했다.

## 제출물

- `docs/SUBMISSION.md` — 제출 요약
- `logs/` — 개발 대화 로그 전체 (Claude Code·Codex, 훅으로 자동 저장)
