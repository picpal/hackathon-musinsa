#!/usr/bin/env python3
"""무신사 리뷰 · 체형 데이터 조회.

    python3 fetch_reviews.py 5937480             # 요약 표
    python3 fetch_reviews.py 5937480 --json      # 구조화 JSON
    python3 fetch_reviews.py 5937480 --pages 3   # 페이지 제한 (기본 전체)
    python3 fetch_reviews.py 5937480 --snaps     # 착용샷만
    python3 fetch_reviews.py 5937480 --stats     # 평가 분포 + 모순 분석

무신사에서 사람의 신체 정보(키·몸무게)가 노출되는 유일한 엔드포인트다. 인증 불필요.
주의: 같은 스타일의 색상 변형 리뷰가 섞여서 온다. 자세한 건 SKILL.md 참조.
"""
import argparse
import json
import re
import sys
import urllib.error
import urllib.request
from collections import Counter, defaultdict

API = "https://goods.musinsa.com/api2/review/v1/view/list?goodsNo={no}&page={p}&pageSize={ps}"
CDN = "https://image.msscdn.net"
UA = {"User-Agent": "Mozilla/5.0"}
PAGE_SIZE = 20          # API 상한. 초과하면 data:null + REVIEW-000-0400

# 무신사 사이즈 설문의 5단계. 작은 쪽부터. None(미응답)은 여기 없다 — 구분해서 다뤄야 한다.
VERDICTS = ["매우 작음", "조금 작음", "정사이즈", "조금 큼", "많이 큼"]


def goods_no(token):
    m = re.search(r"(\d{5,})", str(token))
    if not m:
        raise ValueError(f"goodsNo를 찾을 수 없음: {token!r}")
    return int(m.group(1))


def get(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20) as r:
            return json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        raise SystemExit(f"HTTP {e.code} — {url}")


def survey(r):
    """설문 응답 추출. 통째로 없는 리뷰가 흔하다(상품별 0~90%) — 그때는 빈 dict."""
    s = r.get("reviewSurveySatisfaction")
    if not s:
        return {}
    return {q["attribute"]: q["answers"][0]["answerShortText"]
            for q in s.get("questions", []) if q.get("answers")}


def fetch(no, max_pages=None):
    """리뷰 수집. data가 null로 오는 경우(pageSize 초과 등)를 방어한다."""
    out, page, total = [], 0, None
    while True:
        d = get(API.format(no=no, p=page, ps=PAGE_SIZE))
        data = d.get("data")
        if not data:
            meta = d.get("meta", {})
            raise SystemExit(f"API 실패: {meta.get('errorCode')} {meta.get('message')}")
        if not data.get("list"):
            break
        total = data.get("total")
        out += data["list"]
        if page >= data["page"]["totalPages"] - 1:
            break
        page += 1
        if max_pages and page >= max_pages:
            break
    return out, total


def normalize(r, requested_no):
    """리뷰 1건을 평평하게. 실제 대상 goodsNo를 반드시 기록한다 — 색상 변형이 섞여 온다."""
    p = r["userProfileInfo"]
    sv = survey(r)
    actual = r["goods"]["goodsNo"]
    return {
        "reviewId": r["no"],
        "type": r["type"],                       # general | style (착용샷은 주로 style)
        "requestedGoodsNo": requested_no,
        "actualGoodsNo": actual,                 # 요청한 것과 다를 수 있다
        "isColorVariant": actual != requested_no,
        "colorVariantName": r["goods"]["goodsName"] if actual != requested_no else None,
        "userId": r["encryptedUserId"],          # userId는 항상 null이다
        "orderNo": r["orderOptionNo"],
        "nickname": p["userNickName"],
        "sex": p.get("reviewSex"),
        "height": p.get("userHeight"),
        "weight": p.get("userWeight"),
        "size": r["goodsOption"],
        "grade": int(r["grade"]),
        "content": r["content"],
        "fit": {"size": sv.get("사이즈"),        # None = 미응답. 정사이즈로 오해 말 것
                "color": sv.get("화면 대비 색감"),
                "quality": sv.get("퀄리티"),
                "stretch": sv.get("신축성")},
        "images": [CDN + i["imageUrl"] for i in (r.get("images") or [])],
        "likeCount": r["likeCount"],
        "createDate": r["createDate"],
    }


def render_table(rows, total):
    print(f"\n수집 {len(rows)}건 / API total {total}건")
    cv = sum(1 for r in rows if r["isColorVariant"])
    if cv:
        names = {r["colorVariantName"] for r in rows if r["isColorVariant"]}
        print(f"⚠ 색상 변형 리뷰 {cv}건 섞여 있음 ({len(names)}종) — actualGoodsNo 확인 필요")
    print("-" * 92)
    print(f"{'닉네임':<14}{'성별':<5}{'키':>4}{'몸무게':>6}{'사이즈':>7}  {'사이즈평가':<11}{'신축성':<10}{'샷':>3}")
    print("-" * 92)
    for r in rows:
        mark = "*" if r["isColorVariant"] else " "
        print(f"{(r['nickname'] or '')[:12]:<14}{(r['sex'] or '-'):<5}"
              f"{r['height'] or 0:>4}{r['weight'] or 0:>6}{r['size']:>6}{mark}  "
              f"{(r['fit']['size'] or '미응답'):<11}{(r['fit']['stretch'] or '-'):<10}"
              f"{len(r['images']):>3}")
    print("\n* = 색상 변형 리뷰")


def render_stats(rows):
    n = len(rows)
    print(f"\n=== 사이즈 평가 분포 (n={n}) ===")
    c = Counter(r["fit"]["size"] for r in rows)
    for v in VERDICTS + [None]:
        if v in c:
            label = v or "미응답"
            print(f"  {label:<10}{c[v]:>4}건  ({c[v]/n*100:>4.1f}%)")
    none_n = c.get(None, 0)
    if none_n:
        print(f"\n  ⚠ 미응답 {none_n}건({none_n/n*100:.0f}%) — '정사이즈'로 기본값 처리하면 근거를 지어내는 것")

    print("\n=== 신축성 분포 (상품 신축성 추정에 사용) ===")
    st = Counter(r["fit"]["stretch"] for r in rows if r["fit"]["stretch"])
    for k, v in st.most_common():
        print(f"  {k:<10}{v:>4}건")
    if st:
        print(f"  → 최빈값: {st.most_common(1)[0][0]}")

    print("\n=== 중복 리뷰 (같은 사람이 general+style 중복 작성) ===")
    people = {r["userId"] for r in rows}
    orders = {(r["userId"], r["orderNo"]) for r in rows}
    print(f"  리뷰 {n}건 / 유니크 주문 {len(orders)}건 / 유니크 인물 {len(people)}명")

    print("\n=== 모순: 같은 사이즈·같은 키/몸무게인데 평가가 갈림 ===")
    g = defaultdict(list)
    for r in rows:
        if r["fit"]["size"] and r["height"]:
            g[(r["actualGoodsNo"], r["size"], r["height"], r["weight"])].append(
                (r["nickname"], r["fit"]["size"]))
    found = 0
    for (gno, sz, h, w), v in sorted(g.items()):
        if len({x[1] for x in v}) > 1:
            print(f"  {h}cm/{w}kg · {sz}:  " + "  |  ".join(f"{a}={b}" for a, b in dict.fromkeys(v)))
            found += 1
    print(f"  → {found}개 그룹. 키·몸무게로는 핏을 구분할 수 없다는 실증." if found
          else "  → 없음 (표본이 작으면 안 나온다)")

    print("\n=== 같은 사람이 자기 자신과 모순 ===")
    sg = defaultdict(list)
    for r in rows:
        if r["fit"]["size"]:
            sg[(r["userId"], r["actualGoodsNo"], r["size"])].append(r["fit"]["size"])
    self_c = [(k, v) for k, v in sg.items() if len(set(v)) > 1]
    for (uid, gno, sz), v in self_c:
        nick = next(r["nickname"] for r in rows if r["userId"] == uid)
        print(f"  {nick[:12]:<13} {sz}: {v}")
    print(f"  → {len(self_c)}건. 설문을 단일 진실로 믿으면 안 되는 이유." if self_c else "  → 없음")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("goods", help="goodsNo 또는 상품 URL")
    ap.add_argument("--pages", type=int, default=None, help=f"최대 페이지 (1페이지 = {PAGE_SIZE}건)")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--snaps", action="store_true", help="착용샷 있는 리뷰만")
    ap.add_argument("--stats", action="store_true", help="평가 분포 + 모순 분석")
    a = ap.parse_args()

    no = goods_no(a.goods)
    raw, total = fetch(no, a.pages)
    rows = [normalize(r, no) for r in raw]
    if a.snaps:
        rows = [r for r in rows if r["images"]]

    if a.json:
        print(json.dumps(rows, ensure_ascii=False, indent=2))
    elif a.stats:
        render_stats(rows)
    else:
        render_table(rows, total)
    return 0


if __name__ == "__main__":
    sys.exit(main())
