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
   단, 이 반영은 `next dev` 기준이며 `next start`(정적 빌드)에서는 재빌드가 필요하다 — 데모는 dev 서버로 진행한다.

## 경계 (발표에서 지킬 것)

- "실수집했다"고 말하지 않는다 — 수집은 Mock이고, **증명하는 건 분석·통합·번역 메커니즘**이다.
- OPENAI_API_KEY가 없으면 build_trends.py는 기존 trends.json을 건드리지 않고 종료한다 — 데모 생존.
- 추천 사이즈·착용 판정은 기존 수치 엔진 몫 — 트렌드는 절대 덮어쓰지 않는다.
