#!/usr/bin/env python3
"""퍼스널핏 mock 데이터 생성기.

실제 무신사 API를 시드로 받아, 무신사에 없는 축(부위별 신체치수·선호핏)만 합성한다.
합성값은 실제 핏평가와 모순되지 않도록 역산하되, 키·몸무게 사전값과 블렌딩해
해부학적 현실성을 유지한다.

    python3 tools/build_mock.py

출력: mock/products.json, mock/users.json, mock/reviews.json, mock/snaps.json
"""
import hashlib
import json
import os
import re
import sys
import urllib.request
from collections import Counter

REVIEW_API = "https://goods.musinsa.com/api2/review/v1/view/list?goodsNo={no}&page={p}&pageSize=20"
GOODS_API = "https://goods-detail.musinsa.com/api2/goods/{no}"
OPTION_API = "https://goods-detail.musinsa.com/api2/goods/{no}/options"
CDN = "https://image.msscdn.net"
UA = {"User-Agent": "Mozilla/5.0"}
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MOCK_DIR = os.path.join(ROOT, "mock")

MAX_PAGES = 12          # 상품당 최대 240건. 441건짜리는 여기서 잘린다(로그에 남김).

# ── 상품별 실측 ─────────────────────────────────────────────────────────────
# 무신사가 실측을 구조화 제공하지 않아 전부 합성했다. 카테고리 통념 + 상품명/핏속성의
# 핏 성격(오버핏·와이드·컴팩트)을 반영해 작성. 단위 cm, 단면 기준.
def _inch_slacks():
    """26~38인치 슬랙스. 인치가 곧 허리치수이므로 실측을 인치에서 유도한다."""
    out = {}
    for inch in [26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 40, 42]:
        waist_circ = inch * 2.54
        out[str(inch)] = {
            "waist": round(waist_circ / 2, 1),
            "hip": round(waist_circ / 2 + 14.5, 1),      # 엑스트라 와이드
            "thigh": round(waist_circ / 2 * 0.86 + 5.0, 1),
            "rise": round(31.0 + (inch - 30) * 0.3, 1),
            "length": round(101.0 + (inch - 30) * 0.5, 1),
            "hem": round(24.0 + (inch - 30) * 0.35, 1),
        }
    return out


def _inch_denim(hip_off, thigh_coef, thigh_off, rise_base, length_base, hem_base, hem_step):
    """인치 사이즈 데님. 핏(와이드/스트레이트)에 따라 엉덩이·허벅지·밑단 오프셋만 다르다."""
    out = {}
    for inch in [26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 40, 42]:
        waist_flat = inch * 2.54 / 2
        out[str(inch)] = {
            "waist": round(waist_flat, 1),
            "hip": round(waist_flat + hip_off, 1),
            "thigh": round(waist_flat * thigh_coef + thigh_off, 1),
            "rise": round(rise_base + (inch - 30) * 0.3, 1),
            "length": round(length_base + (inch - 30) * 0.5, 1),
            "hem": round(hem_base + (inch - 30) * hem_step, 1),
        }
    return out


PRODUCTS = {
    5937480: {  # 쿠어 · 백 사이드 블루 틴트 진스 — 세미와이드
        "category": "bottom",
        "sizeSystem": "alpha",
        "measurements": {
            "S":  {"waist": 38.0, "hip": 52.0, "thigh": 30.5, "rise": 30.0, "length": 99.0,  "hem": 21.5},
            "M":  {"waist": 40.0, "hip": 54.0, "thigh": 32.0, "rise": 31.0, "length": 101.5, "hem": 22.5},
            "L":  {"waist": 42.0, "hip": 56.0, "thigh": 33.5, "rise": 32.0, "length": 104.0, "hem": 23.5},
            "XL": {"waist": 44.5, "hip": 58.5, "thigh": 35.0, "rise": 33.0, "length": 106.5, "hem": 24.5},
        },
    },
    3165127: {  # 쿠어 · 파이니스트 실켓 오버핏 티셔츠 — 오버핏
        "category": "top",
        "sizeSystem": "alpha",
        "measurements": {
            "S": {"shoulder": 50.0, "chest": 55.0, "sleeve": 22.0, "length": 68.0},
            "M": {"shoulder": 52.0, "chest": 57.5, "sleeve": 23.0, "length": 70.0},
            "L": {"shoulder": 54.0, "chest": 60.0, "sleeve": 24.0, "length": 72.0},
        },
    },
    6243568: {  # 쿠어 · 컴팩트 샌디 폴로 니트 — 컴팩트(슬림)
        "category": "top",
        "sizeSystem": "alpha",
        "measurements": {
            "S":  {"shoulder": 42.0, "chest": 48.0, "sleeve": 20.0, "length": 64.0},
            "M":  {"shoulder": 43.5, "chest": 50.0, "sleeve": 21.0, "length": 66.0},
            "L":  {"shoulder": 45.0, "chest": 52.0, "sleeve": 22.0, "length": 68.0},
            "XL": {"shoulder": 46.5, "chest": 54.0, "sleeve": 23.0, "length": 70.0},
        },
    },
    5746364: {  # 무신사 스탠다드 · 엑스트라 와이드 투 턱 슬랙스 — 오버사이즈
        "category": "bottom",
        "sizeSystem": "inch",
        "measurements": _inch_slacks(),
    },
    6124022: {  # 무신사 스탠다드 · 노홍철 컬래버 티셔츠 — 레귤러
        "category": "top",
        "sizeSystem": "alpha",
        "measurements": {
            "S":   {"shoulder": 44.0, "chest": 50.0, "sleeve": 20.0, "length": 68.0},
            "M":   {"shoulder": 46.0, "chest": 52.0, "sleeve": 21.0, "length": 70.0},
            "L":   {"shoulder": 48.0, "chest": 54.0, "sleeve": 22.0, "length": 72.0},
            "XL":  {"shoulder": 50.0, "chest": 56.0, "sleeve": 23.0, "length": 74.0},
            "2XL": {"shoulder": 52.0, "chest": 58.0, "sleeve": 24.0, "length": 76.0},
            "3XL": {"shoulder": 54.0, "chest": 60.0, "sleeve": 25.0, "length": 78.0},
        },
    },
    5070979: {  # 러프사이드 · Layer Half Shirt Jacket — 여유로운 실루엣
        "category": "top",
        "sizeSystem": "numeric",
        "measurements": {
            "1": {"shoulder": 48.0, "chest": 58.0, "sleeve": 30.0, "length": 70.0},
            "2": {"shoulder": 50.0, "chest": 60.0, "sleeve": 31.0, "length": 72.0},
            "3": {"shoulder": 52.0, "chest": 62.0, "sleeve": 32.0, "length": 74.0},
        },
    },
    996498: {  # 무신사 스탠다드 · 베이식 크루 넥 티셔츠 — 레귤러
        "category": "top",
        "sizeSystem": "alpha",
        "measurements": {
            "S":    {"shoulder": 44.0, "chest": 49.0, "sleeve": 19.5, "length": 67.0},
            "M":    {"shoulder": 46.0, "chest": 51.0, "sleeve": 20.5, "length": 69.0},
            "L":    {"shoulder": 48.0, "chest": 53.0, "sleeve": 21.5, "length": 71.0},
            "XL":   {"shoulder": 50.0, "chest": 55.0, "sleeve": 22.5, "length": 73.0},
            "2XL":  {"shoulder": 52.0, "chest": 57.0, "sleeve": 23.5, "length": 75.0},
            "3XL":  {"shoulder": 54.0, "chest": 59.0, "sleeve": 24.5, "length": 77.0},
            # 옵션에 표기만 다른 같은 사이즈가 병존한다 (2XL/XXL, 3XL/XXXL)
            "XXL":  {"shoulder": 52.0, "chest": 57.0, "sleeve": 23.5, "length": 75.0},
            "XXXL": {"shoulder": 54.0, "chest": 59.0, "sleeve": 24.5, "length": 77.0},
        },
    },
    2411265: {  # 무신사 스탠다드 · 쿨탠다드 릴렉스 핏 크루 넥 반팔 티셔츠 — 루즈
        "category": "top",
        "sizeSystem": "alpha",
        "measurements": {
            "S":   {"shoulder": 46.0, "chest": 52.0, "sleeve": 21.0, "length": 68.0},
            "M":   {"shoulder": 48.0, "chest": 54.0, "sleeve": 22.0, "length": 70.0},
            "L":   {"shoulder": 50.0, "chest": 56.0, "sleeve": 23.0, "length": 72.0},
            "XL":  {"shoulder": 52.0, "chest": 58.0, "sleeve": 24.0, "length": 74.0},
            "2XL": {"shoulder": 54.0, "chest": 60.0, "sleeve": 25.0, "length": 76.0},
            "3XL": {"shoulder": 56.0, "chest": 62.0, "sleeve": 26.0, "length": 78.0},
        },
    },
    1201036: {  # 무신사 스탠다드 · 릴렉스 핏 실키 셔츠 — 루즈, 긴소매, 신축성 있음
        "category": "top",
        "sizeSystem": "alpha",
        "measurements": {
            "S":   {"shoulder": 47.0, "chest": 54.0, "sleeve": 59.0, "length": 71.0},
            "M":   {"shoulder": 48.5, "chest": 56.0, "sleeve": 60.0, "length": 73.0},
            "L":   {"shoulder": 50.0, "chest": 58.0, "sleeve": 61.0, "length": 75.0},
            "XL":  {"shoulder": 51.5, "chest": 60.0, "sleeve": 62.0, "length": 77.0},
            # 옵션에 XXL·2XL 표기가 병존한다 — 같은 실측
            "XXL": {"shoulder": 53.0, "chest": 62.0, "sleeve": 63.0, "length": 79.0},
            "2XL": {"shoulder": 53.0, "chest": 62.0, "sleeve": 63.0, "length": 79.0},
        },
    },
    1666442: {  # 무신사 스탠다드 · 와이드 데님 팬츠 — 오버사이즈 와이드
        "category": "bottom",
        "sizeSystem": "inch",
        "measurements": _inch_denim(13.0, 0.86, 4.5, 30.5, 100.0, 23.0, 0.3),
    },
    2028327: {  # 무신사 스탠다드 · 스트레이트 데님 팬츠 — 레귤러 스트레이트
        "category": "bottom",
        "sizeSystem": "inch",
        "measurements": _inch_denim(10.5, 0.82, 4.0, 29.5, 100.0, 20.5, 0.25),
    },
    4742101: {  # 러프사이드 · Easy Para Pants — 여유로운 실루엣, 허리 밴딩
        "category": "bottom",
        "sizeSystem": "numeric",
        "measurements": {
            "1": {"waist": 36.0, "hip": 56.0, "thigh": 33.0, "rise": 30.0, "length": 98.0,  "hem": 20.0},
            "2": {"waist": 38.0, "hip": 58.0, "thigh": 34.5, "rise": 31.0, "length": 100.0, "hem": 21.0},
            "3": {"waist": 40.0, "hip": 60.0, "thigh": 36.0, "rise": 32.0, "length": 102.0, "hem": 22.0},
            "4": {"waist": 42.0, "hip": 62.0, "thigh": 37.5, "rise": 33.0, "length": 104.0, "hem": 23.0},
        },
    },
}

# 상품명/설명에서 핏을 읽어낼 때 쓰는 사전. 값은 표준 라벨.
FIT_LEXICON = [
    ("엑스트라 와이드", "wide"), ("와이드", "wide"), ("오버핏", "overfit"),
    ("오버사이즈", "overfit"), ("오버 사이즈", "overfit"), ("루즈", "loose"),
    ("여유로운 실루엣", "loose"), ("세미와이드", "semi-wide"), ("릴렉스", "loose"),
    ("컴팩트", "slim"), ("슬림", "slim"), ("스키니", "skinny"),
    ("테이퍼드", "tapered"), ("스트레이트", "straight"), ("레귤러", "regular"),
]

# 리뷰 텍스트 → 선호핏 신호. 대부분의 리뷰는 취향을 말하지 않고 상품을 묘사한다.
WIDE_HINTS = ("와이드", "루즈", "넉넉", "통이", "여유")
SLIM_HINTS = ("슬림", "타이트", "붙는", "핏하게")


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20) as r:
        return json.loads(r.read().decode("utf-8"))


def jitter(seed_key, lo, hi):
    """user별 결정적 난수. 재현 가능하게."""
    h = int(hashlib.md5(seed_key.encode()).hexdigest()[:8], 16)
    return lo + (h % 1000) / 1000.0 * (hi - lo)


def survey(review):
    s = review.get("reviewSurveySatisfaction")
    if not s:
        return {}
    return {q["attribute"]: q["answers"][0]["answerShortText"]
            for q in s.get("questions", []) if q.get("answers")}


def strip_html(html):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html or "")).strip()


def resolve_fit_label(goods):
    """상품의 핏 라벨을 찾는다. 세 군데에 흩어져 있고 어디에도 없을 수 있다.

    무신사는 핏 정보를 일관된 자리에 두지 않는다:
      1. materials의 '핏' 속성  — 무신사 스탠다드만 채운다
      2. goodsContents 설명 텍스트 — 러프사이드만 있다 (나머지는 이미지뿐)
      3. 상품명                  — "오버핏 티셔츠", "엑스트라 와이드 슬랙스"
    출처를 함께 반환해 어디서 왔는지 추적 가능하게 한다. 못 찾으면 None —
    지어내지 않고, 핏 판정은 실측 수치 비교로만 한다.
    """
    for m in goods.get("goodsMaterial", {}).get("materials", []):
        if m.get("name") == "핏":
            sel = [i["name"].replace("|", " ") for i in m["items"] if i.get("isSelected")]
            if sel:
                raw = sel[0]
                for kw, label in FIT_LEXICON:
                    if kw in raw:
                        return {"value": label, "raw": raw, "source": "attribute"}
                return {"value": None, "raw": raw, "source": "attribute"}

    for field, src in [(strip_html(goods.get("goodsContents")), "description"),
                       (goods.get("goodsNm", ""), "name")]:
        for kw, label in FIT_LEXICON:
            if kw in field:
                return {"value": label, "raw": kw, "source": src}

    return {"value": None, "raw": None, "source": None}


BANDED = re.compile(r"밴딩|밴드|이지\s*웨이스트|스트링|조절 가능한 허리")


def waist_signal_weight(goods):
    """이 상품의 사이즈 평가가 허리둘레를 얼마나 제약하는가.

    고무줄/밴딩 허리는 실제 허리보다 훨씬 큰 사이즈도 "정사이즈"로 입는다.
    (엑스트라 와이드 히든 밴딩 슬랙스: 161cm/46kg이 36인치를 정사이즈라 답한다.)
    이런 상품에서 허리를 역산하면 체형이 왜곡되므로 사전값에 기댄다.
    """
    hay = (goods.get("goodsNm", "") or "") + " " + strip_html(goods.get("goodsContents"))
    return 0.20 if BANDED.search(hay) else 0.55


def fetch_reviews(goods_no):
    """리뷰 수집.

    주의: 리뷰 API는 요청한 goodsNo뿐 아니라 **같은 스타일의 색상 변형 리뷰까지**
    함께 반환한다. (5746364 미디엄그레이를 요청하면 블랙·브라운 리뷰도 섞여 온다.)
    실측은 색상과 무관하므로 핏 근거로는 유효하다. 버리지 않고 쓰되, 각 리뷰가
    실제로 어느 goodsNo를 대상으로 했는지 기록해 라벨을 속이지 않는다.
    """
    out, page, total = [], 0, None
    while page < MAX_PAGES:
        d = get(REVIEW_API.format(no=goods_no, p=page))
        data = d.get("data")
        if not data or not data.get("list"):
            break
        total = data.get("total")
        out += data["list"]
        if page >= data["page"]["totalPages"] - 1:
            break
        page += 1
    variants = {r["goods"]["goodsNo"] for r in out} - {goods_no}
    # 멀티팩 색상 변형의 옵션은 "01.블랙/화이트 · L" 꼴이다 — 마지막 세그먼트가 사이즈.
    for r in out:
        opt = r.get("goodsOption") or ""
        if " · " in opt:
            r["goodsOption"] = opt.rsplit(" · ", 1)[1].strip()
    return out, total, variants


def build_product(goods_no, spec, reviews, variants=()):
    g = get(GOODS_API.format(no=goods_no))["data"]
    o = get(OPTION_API.format(no=goods_no))["data"]
    sizes = [v["name"] for v in o["basic"][0]["optionValues"]]
    # 실측은 옵션 ∪ 리뷰에 등장한 사이즈를 덮어야 한다. 색상 변형은 이 상품이
    # 안 파는 사이즈를 팔기도 한다 (미디엄그레이는 26~38, 블랙은 40·42까지).
    seen = {r["goodsOption"] for r in reviews}
    covered = list(dict.fromkeys(list(sizes) + sorted(seen - set(sizes))))
    meas = {s: spec["measurements"][s] for s in covered if s in spec["measurements"]}
    missing = sorted(seen - set(meas))
    if missing:
        print(f"   ! {goods_no}: 실측 없는 사이즈 {missing} — PRODUCTS에 추가 필요", file=sys.stderr)

    # 상품 신축성: 리뷰 설문 Q996의 최빈값. 상품 속성이 비어도 이건 실데이터다.
    stretch = [survey(r).get("신축성") for r in reviews]
    stretch = [s for s in stretch if s]
    stretch_mode = Counter(stretch).most_common(1)[0][0] if stretch else None

    return {
        "productId": g["goodsNo"],
        "name": g["goodsNm"],
        "styleNo": g["styleNo"],
        "brand": {"id": g["brand"], "name": g["brandInfo"]["brandName"],
                  "nameEng": g["brandInfo"]["brandEnglishName"]},
        "category": {"code": spec["category"], "label": g["baseCategoryFullPath"].split(">")[-1].strip(),
                     "full": g["baseCategoryFullPath"]},
        "sizeSystem": spec["sizeSystem"],
        "price": {"normal": g["goodsPrice"]["normalPrice"],
                  "sale": g["goodsPrice"]["salePrice"],
                  "discountRate": g["goodsPrice"]["discountRate"]},
        "thumbnail": g["thumbnailImageUrl"],
        "sizes": sizes,
        "reviewCount": g["goodsReview"]["totalCount"],
        "reviewScore": g["goodsReview"]["satisfactionScore"],
        "colorVariants": sorted(variants),
        "fitLabel": resolve_fit_label(g),
        "waistSignalWeight": waist_signal_weight(g),
        "stretch": {"value": stretch_mode, "source": "review-survey-mode" if stretch_mode else None},
        "measurementUnit": "cm",
        "measurements": meas,
        "_source": {"basic": "musinsa-api", "fitLabel": "musinsa-api", "stretch": "musinsa-api",
                    "measurements": "synthetic"},
    }


def _mentioned(text, hints):
    """힌트가 긍정문으로 등장하는지. 부정문("와이드하지 않고")은 신호로 치지 않는다."""
    for k in hints:
        for hit in re.finditer(re.escape(k), text):
            tail = text[hit.end():hit.end() + 6]
            if not re.match(r"\s*(?:하지\s*않|지\s*않)", tail):
                return True
    return False


def infer_fit_pref(texts):
    t = " ".join(texts)
    wide, slim = _mentioned(t, WIDE_HINTS), _mentioned(t, SLIM_HINTS)
    if wide and not slim:
        return "wide"
    if slim and not wide:
        return "slim"
    return "regular"


def body_prior(height, weight, sex):
    """키·몸무게로 얻는 체형 사전값. 근사치일 뿐이며, 여기서 벗어나는 편차가 핏을 가른다."""
    if sex == "M":
        waist = 80.0 + (weight - 70) * 0.65 + (height - 175) * 0.15
        shoulder = 44.0 + (height - 175) * 0.13 + (weight - 70) * 0.06
        chest = 94.0 + (weight - 70) * 0.70 + (height - 175) * 0.15
    else:
        waist = 68.0 + (weight - 55) * 0.60 + (height - 160) * 0.10
        shoulder = 38.5 + (height - 160) * 0.11 + (weight - 55) * 0.05
        chest = 84.0 + (weight - 55) * 0.65 + (height - 160) * 0.12
    return {"waist": waist, "shoulder": shoulder, "chest": chest}


# 사이즈 평가 → 기준선에서 얼마나 밀 것인가. 무신사 설문의 5단계를 모두 덮는다.
# None은 여기 없다 — 평가가 없으면 근거가 없는 것이고, 지어내지 않는다.
VERDICT_OFFSET = {
    "매우 작음": 6.0, "조금 작음": 3.0, "정사이즈": -2.5, "조금 큼": -7.0, "많이 큼": -11.0,
}


def derive_axis(uid, axis, prod_circ, verdict, pref, prior_val, weight):
    """구매 사이즈의 실측을 기준선으로, 핏평가에서 사용자 치수를 역산한 뒤 사전값과 블렌딩.

      조금 작음 → 사용자가 상품보다 크다   → 기준선 위
      정사이즈  → 적정 여유 안에 들어온다  → 기준선 근처
      조금 큼   → 사용자가 상품보다 작다   → 기준선 아래
    선호핏이 판정을 왜곡한다: 넉넉한 핏을 좋아하면 여유가 많아도 "정사이즈"라 답한다.

    weight는 그 평가가 축을 얼마나 제약하는지다. 고무줄 허리 상품은 평가가
    허리둘레를 거의 제약하지 않으므로 낮게 주고 사전값에 기댄다.
    """
    base = VERDICT_OFFSET[verdict]
    base += {"slim": 1.5, "regular": 0.0, "wide": -2.5}.get(pref, 0.0)
    derived = prod_circ + base + jitter(uid + axis, -1.2, 1.2)
    # 사전값이 현실성을, 역산이 개인 편차를 담당한다.
    blended = weight * derived + (1 - weight) * prior_val
    # 사전값에서 ±7.5cm 넘게 이탈하면 판정 신호를 신뢰 한계까지만 반영한다.
    # (100kg 리뷰어가 33인치 데님을 "정사이즈"라 답하는 건 체형이 아니라
    #  스타일링·응답 성향 — 그대로 역산하면 해부학적 현실성이 깨진다.)
    blended = max(prior_val - 7.5, min(prior_val + 7.5, blended))
    return round(blended, 1)


def synth_body(uid, height, weight, sex, evidence):
    """카테고리별로 다른 축을 역산한다.

    하의 리뷰에서는 허리를, 상의 리뷰에서는 어깨·가슴을 역산한다. 데님 리뷰로
    어깨를 추정하는 건 무의미하다. 근거가 없으면 사전값만 쓴다 — 리뷰의 35%는
    사이즈 설문이 비어 있고, 그걸 "정사이즈"로 취급하면 없는 근거를 지어내는 것이다.
    evidence: [{productId, category, verdict, pref, meas, size, texts, weight}, ...]
    """
    prior = body_prior(height, weight, sex)
    src = {}

    # 평가가 있는 근거만 쓴다. 신뢰도 높은 상품(비밴딩)을 우선한다.
    usable = [e for e in evidence if e["verdict"] in VERDICT_OFFSET]
    usable.sort(key=lambda e: -e["weight"])

    # 허리 — 하의에서. 리뷰에 실제 치수("허리33")가 적혀 있으면 최우선.
    waist = None
    for e in evidence:
        for t in e["texts"]:
            hit = re.search(r"허리\s*(\d{2})\s*(?:인치)?", t)
            if hit and 26 <= int(hit.group(1)) <= 40:
                waist, src["waist"] = round(int(hit.group(1)) * 2.54, 1), "review-text"
                break
        if waist:
            break
    if waist is None:
        bottoms = [e for e in usable if e["category"] == "bottom" and "waist" in e["meas"]]
        if bottoms:
            e = bottoms[0]
            waist = derive_axis(uid, "waist", e["meas"]["waist"] * 2, e["verdict"],
                                e["pref"], prior["waist"], e["weight"])
            src["waist"] = f"derived:{e['productId']}"
        else:
            waist = round(prior["waist"] + jitter(uid + "wp", -2.0, 2.0), 1)
            src["waist"] = "prior-only"

    # 어깨·가슴 — 상의에서.
    tops = [e for e in usable if e["category"] == "top" and "shoulder" in e["meas"]]
    if tops:
        e = tops[0]
        shoulder = derive_axis(uid, "sh", e["meas"]["shoulder"], e["verdict"],
                               e["pref"], prior["shoulder"], e["weight"])
        chest = derive_axis(uid, "ch", e["meas"]["chest"] * 2, e["verdict"],
                            e["pref"], prior["chest"], e["weight"])
        src["shoulder"] = src["chest"] = f"derived:{e['productId']}"
    else:
        shoulder = round(prior["shoulder"] + jitter(uid + "sp", -1.0, 1.0), 1)
        chest = round(prior["chest"] + jitter(uid + "cp", -2.5, 2.5), 1)
        src["shoulder"] = src["chest"] = "prior-only"

    # 파생 축 — 허리에서. 성별 체형비 반영.
    hip = round(waist * (1.18 if sex == "M" else 1.34) + jitter(uid + "h", -2.5, 2.5), 1)
    thigh = round(waist * (0.72 if sex == "M" else 0.78) + jitter(uid + "t", -1.5, 1.5), 1)
    inseam = round(height * 0.45 + jitter(uid + "i", -2.0, 2.0), 1)
    torso = round(height * 0.38 + jitter(uid + "to", -1.5, 1.5), 1)
    alltext = " ".join(t for e in evidence for t in e["texts"])
    if "기장" in alltext and ("길" in alltext or "수선" in alltext):
        inseam -= 2.5
    elif "총장" in alltext and "애매" in alltext:
        inseam += 2.0
    src["hip"] = src["thigh"] = "derived-from-waist"
    src["inseam"] = src["torso"] = "prior-only"

    return {"shoulder": shoulder, "chest": chest, "waist": waist, "hip": hip,
            "thigh": thigh, "inseam": inseam, "torso": torso, "_axisSource": src}


def main():
    products, all_reviews = [], {}

    print("[1/4] 상품 + 리뷰 수집")
    for no, spec in PRODUCTS.items():
        revs, total, variants = fetch_reviews(no)
        all_reviews[no] = revs
        p = build_product(no, spec, revs, variants)
        products.append(p)
        capped = f" (상한 {MAX_PAGES}p로 잘림, 전체 {total})" if total and total > len(revs) else ""
        var = f" +색상변형 {len(variants)}종" if variants else ""
        fl = p["fitLabel"]
        fit_s = f"{fl['value']}({fl['source']})" if fl["value"] else "핏라벨 없음"
        print(f"   {no} {p['brand']['name'][:8]:<9}{p['category']['label'][:8]:<9}"
              f"{len(revs):>4}건{capped}{var}  |  {fit_s}, 신축성={p['stretch']['value']}")

    print("[2/4] 인물 단위로 묶기")
    by_user = {}
    for no, revs in all_reviews.items():
        for r in revs:
            by_user.setdefault(r["encryptedUserId"], []).append((no, r))
    print(f"   전체 리뷰 {sum(len(v) for v in all_reviews.values())}건 → 유니크 인물 {len(by_user)}명")
    multi = sum(1 for v in by_user.values() if len({no for no, _ in v}) > 1)
    print(f"   2개 이상 상품에 리뷰 쓴 사람: {multi}명")

    print("[3/4] 체형 합성 (카테고리별 역산)")
    users, reviews, snaps = [], [], []
    pmap = {p["productId"]: p for p in products}

    for idx, (enc, items) in enumerate(sorted(by_user.items()), 1):
        uid = f"u{idx:03d}"
        p0 = items[0][1]["userProfileInfo"]
        if not p0.get("userHeight") or not p0.get("userWeight"):
            continue
        sex = "M" if p0["reviewSex"] == "남성" else "F"
        texts_all = [r["content"] for _, r in items if r.get("content")]
        pref = infer_fit_pref(texts_all)

        evidence = []
        for no, r in items:
            prod = pmap[no]
            if r["goodsOption"] not in prod["measurements"]:
                continue
            evidence.append({
                "productId": no, "category": prod["category"]["code"],
                "size": r["goodsOption"], "meas": prod["measurements"][r["goodsOption"]],
                "verdict": survey(r).get("사이즈"),          # 없으면 None — 근거로 안 쓴다
                "weight": prod["waistSignalWeight"],
                "pref": pref, "texts": [r["content"]] if r.get("content") else [],
            })

        users.append({
            "userId": uid, "nickname": p0["userNickName"], "sex": sex,
            "height": p0["userHeight"], "weight": p0["userWeight"],
            "body": synth_body(uid, p0["userHeight"], p0["userWeight"], sex, evidence),
            "fitPreference": {"bottom": pref, "top": "regular"},
            "_source": {"height": "real", "weight": "real", "sex": "real",
                        "body": "synthetic", "fitPreference": "synthetic"},
        })

        for no, r in items:
            sv = survey(r)
            actual = r["goods"]["goodsNo"]
            reviews.append({
                "reviewId": r["no"], "userId": uid, "productId": no,
                "actualGoodsNo": actual, "isColorVariant": actual != no,
                "colorVariantName": r["goods"]["goodsName"] if actual != no else None,
                "type": r["type"],
                "size": r["goodsOption"], "grade": int(r["grade"]), "content": r["content"],
                "fit": {"size": sv.get("사이즈"), "color": sv.get("화면 대비 색감"),
                        "quality": sv.get("퀄리티"), "stretch": sv.get("신축성")},
                "images": [CDN + i["imageUrl"] for i in (r.get("images") or [])],
                "likeCount": r["likeCount"], "createDate": r["createDate"],
            })
            if r["type"] == "style" and r.get("images"):
                snaps.append({
                    "snapId": r["no"], "userId": uid, "productId": no,
                    "actualGoodsNo": r["goods"]["goodsNo"],
                    "isColorVariant": r["goods"]["goodsNo"] != no,
                    "size": r["goodsOption"],
                    "images": [CDN + i["imageUrl"] for i in r["images"]],
                    "comment": r["content"],
                })

    print("[4/4] 저장")
    os.makedirs(MOCK_DIR, exist_ok=True)
    for name, payload in [("products", products), ("users", users),
                          ("reviews", reviews), ("snaps", snaps)]:
        path = os.path.join(MOCK_DIR, f"{name}.json")
        with open(path, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)
        size = os.path.getsize(path)
        print(f"   mock/{name}.json  {len(payload):>4}건  {size/1024:>6.1f} KB")


if __name__ == "__main__":
    sys.exit(main())
