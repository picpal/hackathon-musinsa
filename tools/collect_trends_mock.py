#!/usr/bin/env python3
"""Mock Collector — 채널별 Scout가 '수집했다고 가정'하는 합성 콘텐츠를 생성한다.

⚠️ 전부 합성이다 (PRD §9.2). URL은 mock:// 로 시작해 실데이터로 오인될 수 없게 한다.
실서비스에서는 이 파일이 YouTube/Instagram/Naver Scout의 주기 자율 실행 산출물로 대체된다.
"""
import argparse
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# (source, author_id, original_text) — 클러스터별로 표현을 다르게, 작성자·채널을 독립적으로.
# 인덱스(=content_id)는 시나리오에 상관없이 고정 — 같은 아이템은 항상 같은 content_id를 갖는다.
ITEMS = [
    # 오버핏 상의 클러스터 (base 시나리오부터 존재 — "1주차")
    ("youtube", "ch_fitlog", "요즘 티셔츠는 크게 입는 게 대세, 오버핏 실루엣 정리"),
    ("youtube", "ch_dailymode", "아빠 옷장에서 꺼낸 듯한 박시한 반팔 코디"),
    ("blog", "blog_ootd_kim", "어깨가 뚝 떨어지는 루즈한 티가 다시 보이기 시작했다"),
    ("news", "press_fashionbiz", "박시 실루엣 상의, 올여름 스트리트 키워드로"),
    # 와이드 하의 클러스터 (next 시나리오에서 새로 등장 — "2주차")
    ("youtube", "ch_denimlab", "통 넓은 와이드 팬츠 하나로 하체 고민 끝"),
    ("blog", "blog_hyeon", "바지는 무조건 넓게, 와이드 데님 입는 법"),
    ("blog", "blog_ootd_kim", "슬림한 바지 대신 통이 넉넉한 팬츠로 바꿨다"),
    ("news", "press_styleweek", "폭 넓은 팬츠 실루엣, 검색어 상위권 진입"),
    # 노이즈 — Scout가 제외/부정 분류하는 걸 시연하는 장치 (base부터 존재)
    ("youtube", "ch_foodtour", "성수동 베이글 맛집 웨이팅 후기"),
    ("blog", "blog_hyeon", "스키니진 유행은 이제 끝났다는 생각이 든다"),
]

# ITEMS의 0-based 인덱스 (content_id는 1-based mock_01..mock_10과 대응)
_OVERFIT_TOP = [0, 1, 2, 3]
_WIDE_BOTTOM = [4, 5, 6, 7]
_NOISE = [8, 9]

SCENARIOS = {
    "base": sorted(_OVERFIT_TOP + _NOISE),
    "next": sorted(_OVERFIT_TOP + _WIDE_BOTTOM + _NOISE),
}


def main():
    parser = argparse.ArgumentParser(description="Mock Collector — 합성 트렌드 콘텐츠 생성")
    parser.add_argument(
        "--scenario", choices=sorted(SCENARIOS.keys()), default="next",
        help="base=오버핏 상의+노이즈(1주차) · next=오버핏+와이드 하의+노이즈 전체(2주차, 기본값)",
    )
    args = parser.parse_args()

    indices = SCENARIOS[args.scenario]
    sources = []
    for idx in indices:
        source, author, text = ITEMS[idx]
        cid = f"mock_{idx + 1:02d}"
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
    print(f"[scenario={args.scenario}] 합성 콘텐츠 {len(sources)}건 생성 → mock/trend_sources.json (전부 mock:// — 실데이터 아님)")


if __name__ == "__main__":
    main()
