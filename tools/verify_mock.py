#!/usr/bin/env python3
"""mock 데이터 정합성 검증.

합성 체형이 실제 핏평가를 설명하는지, 해부학적으로 말이 되는지 확인한다.
build_mock.py를 고칠 때마다 돌린다.

    python3 tools/verify_mock.py     # 실패 시 exit 1
"""
import json
import os
import sys
from collections import Counter, defaultdict
from statistics import mean

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
M = os.path.join(ROOT, "mock")

load = lambda n: json.load(open(os.path.join(M, f"{n}.json"), encoding="utf-8"))
users = {u["userId"]: u for u in load("users")}
products = {p["productId"]: p for p in load("products")}
reviews, snaps = load("reviews"), load("snaps")

fails = []


def check(name, ok, detail=""):
    print(f"  {'PASS' if ok else 'FAIL'}  {name}{'  ' + detail if detail else ''}")
    if not ok:
        fails.append(name)


print("\n=== 1. 카테고리별 여유 단조성 (조금 작음 < 정사이즈 < 조금 큼) ===")
# 각 축은 그 축을 역산한 카테고리의 리뷰에서만 검증한다.
AXIS = {"bottom": ("waist", "waist"), "top": ("chest", "chest")}
for code, (pkey, bkey) in AXIS.items():
    g = defaultdict(list)
    for r in reviews:
        p = products[r["productId"]]
        if p["category"]["code"] != code or not r["fit"]["size"]:
            continue
        m = p["measurements"].get(r["size"])
        if not m or pkey not in m:
            continue
        u = users[r["userId"]]
        # 이 유저의 해당 축이 이 카테고리에서 역산됐을 때만 (prior-only는 제외)
        if not u["body"]["_axisSource"].get(bkey, "").startswith("derived:"):
            continue
        g[r["fit"]["size"]].append(m[pkey] * 2 - u["body"][bkey])
    order = [v for v in ["조금 작음", "정사이즈", "조금 큼"] if v in g]
    means = [mean(g[v]) for v in order]
    detail = " / ".join(f"{v} {mn:+.2f}cm(n={len(g[v])})" for v, mn in zip(order, means))
    check(f"{code:<7} {bkey} 여유", means == sorted(means) and len(means) >= 2, detail)

print("\n=== 2. 해부학적 현실성 (키·몸무게 사전값 대비 편차 ≤8cm) ===")
def prior_waist(u):
    h, w = u["height"], u["weight"]
    return 80 + (w - 70) * .65 + (h - 175) * .15 if u["sex"] == "M" else 68 + (w - 55) * .6 + (h - 160) * .1

# review-text는 리뷰어가 직접 적은 실측(실데이터)이다 — 합성 현실성 검증 대상이 아니다.
devs = [(u["nickname"], round(u["body"]["waist"] - prior_waist(u), 1)) for u in users.values()
        if u["body"]["_axisSource"].get("waist") != "review-text"]
bad = [d for d in devs if abs(d[1]) > 8]
check("허리 편차", not bad, f"최대 {max(abs(d[1]) for d in devs):.1f}cm, 초과 {len(bad)}건")

ratios = [u["body"]["hip"] / u["body"]["waist"] for u in users.values()]
check("엉덩이/허리 비율", 1.05 < min(ratios) and max(ratios) < 1.55,
      f"{min(ratios):.2f}~{max(ratios):.2f}")

neg = [u["nickname"] for u in users.values() if any(v <= 0 for k, v in u["body"].items() if not k.startswith("_"))]
check("음수/0 치수 없음", not neg, f"{len(neg)}건")

print("\n=== 3. 참조 무결성 ===")
check("리뷰 → 유저", all(r["userId"] in users for r in reviews))
check("리뷰 → 상품", all(r["productId"] in products for r in reviews))
check("스냅 → 유저", all(s["userId"] in users for s in snaps))
check("스냅 이미지 존재", all(s["images"] for s in snaps))
check("사이즈가 상품 실측에 존재",
      all(r["size"] in products[r["productId"]]["measurements"] for r in reviews))

print("\n=== 4. 축 출처 분포 (어디서 역산됐나) ===")
for axis in ["waist", "chest", "shoulder"]:
    c = Counter(u["body"]["_axisSource"].get(axis, "?").split(":")[0] for u in users.values())
    print(f"  {axis:<9}", dict(c))

print("\n=== 5. 색상 변형 라벨링 ===")
cv = [r for r in reviews if r.get("isColorVariant")]
print(f"  색상변형 리뷰 {len(cv)}건 / 전체 {len(reviews)}건")
check("변형 리뷰는 actualGoodsNo가 productId와 다름",
      all(r["actualGoodsNo"] != r["productId"] for r in cv))
check("비변형 리뷰는 actualGoodsNo == productId",
      all(r["actualGoodsNo"] == r["productId"] for r in reviews if not r.get("isColorVariant")))

print("\n=== 6. 상품 커버리지 ===")
print(f"  {'ID':<9}{'브랜드':<9}{'카테고리':<6}{'사이즈체계':<9}{'리뷰':>4}{'핏라벨':>18}")
for p in products.values():
    rc = sum(1 for r in reviews if r["productId"] == p["productId"])
    fl = p["fitLabel"]
    fs = f"{fl['value']}({fl['source']})" if fl["value"] else "없음"
    print(f"  {p['productId']:<9}{p['brand']['name'][:7]:<9}{p['category']['code']:<6}"
          f"{p['sizeSystem']:<9}{rc:>4}{fs:>18}")

print(f"\n{'=' * 58}")
print(f"유저 {len(users)}명 / 리뷰 {len(reviews)}건 / 스냅 {len(snaps)}건 / 상품 {len(products)}개")
if fails:
    print(f"실패 {len(fails)}건: {', '.join(fails)}")
    sys.exit(1)
print("전체 통과")
