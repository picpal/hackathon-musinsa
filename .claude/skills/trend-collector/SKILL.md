---
name: trend-collector
description: Trend Fit 수집·분석 파이프라인 1사이클 시연 — Mock Collector가 합성 콘텐츠를 생성하고, 분석 Agent(OpenAI Scout·Synthesizer)가 트렌드 프로필로 가공해 mock/trends.json을 갱신한다
---

# Trend Collector — 파이프라인 시연

운영 설계에서는 Trend Orchestrator가 채널별 Scout를 **주기적으로 자율 실행**해 Trend Store를
갱신하고, 그 결과가 홈 "트렌드 나우" 상품 노출에 쓰인다 (PRD §8.3). 이 스킬은 그 1사이클을
압축 시연한다. **수집은 Mock**(합성 콘텐츠, `mock://` URL) · **분석·통합·검증은 실제 실행**이다.

## 실행 순서 — 델타 시연 (준비 → 라이브)

Mock Collector는 `--scenario`로 "몇 주차까지의 신호가 모였는가"를 흉내낸다. 시나리오가 바뀌면
`mock/trend_sources.json`에 실리는 콘텐츠 건수가 바뀌고, 그 결과 `build_trends.py`가 확정하는
트렌드 개수도 바뀐다 — **이 변화가 홈 노출에 그대로 나타나는 것**이 이 스킬의 핵심 증명이다.

**준비 (시연 전 1회, 심사 전에 미리 해둔다):**

1. `python3 tools/collect_trends_mock.py --scenario base` — 오버핏 상의 클러스터(4건) + 노이즈(2건)만 생성 ("1주차" 상태)
2. `python3 tools/build_trends.py` — Scout · Synthesizer · 검증 → `mock/trends.json`
3. 이 상태에서 홈(`/`)엔 **"오버핏 상의" 트렌드 1개만** 노출된다. 심사 시작 전에 이 화면을 보여준다.

**라이브 (심사 앞에서 실행):**

4. `python3 tools/collect_trends_mock.py --scenario next` (인자 없이 실행해도 기본값) — 와이드 팬츠 클러스터(4건)가 새로 추가되어 전체 10건이 됨 ("2주차": 와이드 팬츠 신호가 여러 독립 채널(유튜브·블로그·뉴스)에서 새로 등장)
5. `python3 tools/build_trends.py` 재실행
6. 결과를 요약해 보여준다:
   - 트렌드가 1개 → 2개로 늘었고, **와이드 팬츠 트렌드가 새로 확정**됐음
   - 서로 다른 표현이 어떻게 하나로 통합됐는지 (예: "통 넓은" · "무조건 넓게" · "통이 넉넉한" → 와이드)
   - **노이즈가 걸러졌는지** (패션 무관 콘텐츠 제외, 부정 맥락 분류)
   - insufficient_evidence로 제외된 후보가 있는지
7. 홈(`/`)을 새로고침하면 **트렌드 나우 섹션에 와이드 팬츠 트렌드가 새로 나타나고, 매칭되는 하의 상품들이 함께 노출**됨을 보여준다 — 주기 수집이 새 신호를 포착해 노출이 바뀌는 순간이다.
   단, 이 반영은 `next dev` 기준이며 `next start`(정적 빌드)에서는 재빌드가 필요하다 — 데모는 dev 서버로 진행한다.

## 경계 (발표에서 지킬 것)

- "실수집했다"고 말하지 않는다 — 수집은 Mock이고, **증명하는 건 분석·통합·번역 메커니즘**이다.
- OPENAI_API_KEY가 없으면 build_trends.py는 기존 trends.json을 건드리지 않고 종료한다 — 데모 생존.
- 추천 사이즈·착용 판정은 기존 수치 엔진 몫 — 트렌드는 절대 덮어쓰지 않는다.
