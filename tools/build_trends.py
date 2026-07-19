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
같은 category·fit인 후보는 반드시 하나의 트렌드로 통합한다. 하나의 content_id는 정확히
하나의 트렌드에만 넣는다. 근거 content_id가 2개 미만인 후보는 trends에 넣지 않는다.
새 content_id를 만들지 않는다."""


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
        ids = list(dict.fromkeys([i for i in t.get("content_ids", []) if any(v["content_id"] == i for v in valid)]))
        evidence = []
        for cid in ids:
            src = by_id[cid]
            it = next(v for v in valid if v["content_id"] == cid)
            evidence.append({
                "content_id": cid, "url": src["url"], "published_at": src.get("published_at"),
                "author_id": src.get("author_id"), "source": src.get("source"),
                "original_text": src["original_text"], "evidence_span": it["evidence_span"],
                "synthetic": src.get("synthetic", True),
            })
        authors = {e["author_id"] for e in evidence if e["author_id"]}
        sources_kinds = {e["source"] for e in evidence if e["source"]}
        if t.get("category") not in ("top", "bottom") or t.get("fit") not in FITS + [None] or t.get("length") not in LENGTHS + [None]:
            continue
        # 카테고리별 fit 어휘 정규화 — categories.json fitPreferenceEase 키와 동일한 어휘로 강제.
        # 상의 어휘엔 wide가 없고(넉넉함=overfit 버킷), 하의 어휘엔 overfit이 없다(=wide 버킷).
        # LLM이 어휘 밖 라벨을 내면 같은 의미 버킷으로 접는다 — 새 사실 생성이 아니라 어휘 통일.
        fit = t.get("fit")
        if t["category"] == "top" and fit == "wide":
            fit = "overfit"
        elif t["category"] == "bottom" and fit == "overfit":
            fit = "wide"
        trends.append({
            "trend_id": t["trend_id"], "name": t["name"], "category": t["category"],
            "attributes": {
                "silhouette": {"fit": fit, "length": t.get("length")},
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

    # --- 검증 3: 결정적 병합 (코드) — Synthesizer가 같은 실루엣을 표현 차이로 쪼개거나
    # 같은 content_id를 여러 트렌드에 중복 귀속시키는 경우가 있다. material 속성을 뽑지 않는
    # 현 스코프에서 트렌드 정체성은 category×fit뿐이다. length는 병합 대상이 전원 일치할
    # 때만 유지하고 아니면 null — 근거가 갈리는 값은 주장하지 않는다.
    # 근거 부족(insufficient_evidence) 게이트는 병합 뒤에 적용한다 — 쪼개진 후보가
    # 게이트에서 먼저 탈락해 근거가 유실되는 것을 막는다.
    merged = {}
    for tr in trends:
        k = (tr["category"], tr["attributes"]["silhouette"]["fit"])
        if k in merged:
            kept = merged[k]
            seen = {e["content_id"] for e in kept["evidence"]}
            kept["evidence"] += [e for e in tr["evidence"] if e["content_id"] not in seen]
            if kept["attributes"]["silhouette"]["length"] != tr["attributes"]["silhouette"]["length"]:
                kept["attributes"]["silhouette"]["length"] = None
        else:
            merged[k] = tr
    trends = []
    for tr in merged.values():
        authors = {e["author_id"] for e in tr["evidence"] if e["author_id"]}
        kinds = {e["source"] for e in tr["evidence"] if e["source"]}
        if len(tr["evidence"]) < 2 or len(authors) < 2:
            print(f"SKIP {tr['trend_id']}: 근거 부족 (insufficient_evidence)")
            continue
        tr["signals"] = {
            "content_count": len(tr["evidence"]),
            "independent_authors": len(authors),
            "source_count": len(kinds),
        }
        tr["confidence"] = round(min(1.0, 0.4 + 0.1 * len(authors)), 2)
        trends.append(tr)

    out = os.path.join(ROOT, "mock", "trends.json")
    json.dump(trends, open(out, "w"), ensure_ascii=False, indent=2)
    print(f"trends.json 저장: 트렌드 {len(trends)}개")


if __name__ == "__main__":
    main()
