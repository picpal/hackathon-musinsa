#!/usr/bin/env python3
"""무신사 상품 데이터 조회.

    python3 fetch_product.py 5937480
    python3 fetch_product.py https://www.musinsa.com/products/5937480
    python3 fetch_product.py 5937480 3165127 --json    # 구조화 JSON으로 출력
    python3 fetch_product.py 5937480 --raw             # 원본 응답 전체

무신사 공개 API는 없다. 아래는 웹 프론트가 쓰는 비공식 엔드포인트다(인증 불필요).
실패하면 DevTools → Network → XHR로 현재 경로를 확인할 것.
"""
import argparse
import json
import re
import sys
import urllib.error
import urllib.request

GOODS_API = "https://goods-detail.musinsa.com/api2/goods/{no}"
OPTION_API = "https://goods-detail.musinsa.com/api2/goods/{no}/options"
CDN = "https://image.msscdn.net"
UA = {"User-Agent": "Mozilla/5.0"}

# 상품명/설명에서 핏을 읽어낼 때 쓰는 사전. 긴 것부터 매칭한다.
FIT_LEXICON = [
    ("엑스트라 와이드", "wide"), ("여유로운 실루엣", "loose"), ("세미와이드", "semi-wide"),
    ("오버사이즈", "overfit"), ("오버 사이즈", "overfit"), ("오버핏", "overfit"),
    ("와이드", "wide"), ("루즈", "loose"), ("릴렉스", "loose"), ("컴팩트", "slim"),
    ("스키니", "skinny"), ("슬림", "slim"), ("테이퍼드", "tapered"),
    ("스트레이트", "straight"), ("레귤러", "regular"),
]


def goods_no(token):
    """URL이든 숫자든 goodsNo를 뽑는다."""
    m = re.search(r"(\d{5,})", str(token))
    if not m:
        raise ValueError(f"goodsNo를 찾을 수 없음: {token!r}")
    return int(m.group(1))


def get(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20) as r:
            body = json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        raise SystemExit(f"HTTP {e.code} — {url}\n엔드포인트가 바뀌었을 수 있다. DevTools로 확인할 것.")
    if body.get("meta", {}).get("result") not in ("SUCCESS", None):
        raise SystemExit(f"API 실패: {body.get('meta')}")
    return body


def strip_html(html):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html or "")).strip()


def fit_label(g):
    """핏 라벨을 찾는다. 세 군데에 흩어져 있고 어디에도 없을 수 있다.

    1. goodsMaterial의 '핏' 속성 — 무신사 스탠다드만 채운다
    2. goodsContents 설명 텍스트 — 러프사이드만 있다 (나머지는 이미지뿐)
    3. 상품명 — "오버핏 티셔츠", "엑스트라 와이드 슬랙스"
    출처를 함께 반환한다. 못 찾으면 None — 지어내지 않는다.
    """
    for m in (g.get("goodsMaterial") or {}).get("materials", []):
        if m.get("name") == "핏":
            sel = [i["name"].replace("|", " ") for i in m["items"] if i.get("isSelected")]
            if sel:
                for kw, label in FIT_LEXICON:
                    if kw in sel[0]:
                        return {"value": label, "raw": sel[0], "source": "attribute"}
                return {"value": None, "raw": sel[0], "source": "attribute"}
    for text, src in [(strip_html(g.get("goodsContents")), "description"),
                      (g.get("goodsNm", ""), "name")]:
        for kw, label in FIT_LEXICON:
            if kw in text:
                return {"value": label, "raw": kw, "source": src}
    return {"value": None, "raw": None, "source": None}


def attributes(g):
    """goodsMaterial의 선택된 속성만 뽑는다. 이름과 달리 소재가 아니라 핏/촉감/신축성이다."""
    out = {}
    for m in (g.get("goodsMaterial") or {}).get("materials", []):
        sel = [i["name"].replace("|", " ") for i in m["items"] if i.get("isSelected")]
        if sel:
            out[m["name"]] = sel[0]
    return out


def size_system(sizes):
    if all(re.fullmatch(r"\d{2}", s) for s in sizes):
        return "inch"
    if all(re.fullmatch(r"\d", s) for s in sizes):
        return "numeric"
    return "alpha"


def fetch(no):
    g = get(GOODS_API.format(no=no))["data"]
    o = get(OPTION_API.format(no=no))["data"]
    sizes = [v["name"] for v in o["basic"][0]["optionValues"]]
    contents = strip_html(g.get("goodsContents"))
    return {
        "goodsNo": g["goodsNo"],
        "name": g["goodsNm"],
        "styleNo": g["styleNo"],
        "brand": {"id": g["brand"], "name": g["brandInfo"]["brandName"],
                  "nameEng": g["brandInfo"]["brandEnglishName"]},
        "category": g["baseCategoryFullPath"],
        "sex": g.get("sex"),
        "price": {"normal": g["goodsPrice"]["normalPrice"],
                  "sale": g["goodsPrice"]["salePrice"],
                  "discountRate": g["goodsPrice"]["discountRate"]},
        "thumbnail": g["thumbnailImageUrl"],
        "sizes": sizes,
        "sizeSystem": size_system(sizes),
        "review": {"count": g["goodsReview"]["totalCount"],
                   "score": g["goodsReview"]["satisfactionScore"]},
        "fitLabel": fit_label(g),
        "attributes": attributes(g),
        "hasStructuredSpec": bool((g.get("specDesc") or "").strip()),
        "descriptionText": contents or None,   # 이미지뿐이면 None
        "url": f"https://www.musinsa.com/products/{g['goodsNo']}",
    }


def render(p):
    print(f"\n[{p['goodsNo']}] {p['brand']['name']} | {p['name']}")
    print(f"  카테고리   {p['category']}")
    print(f"  가격       {p['price']['normal']:,} → {p['price']['sale']:,} ({p['price']['discountRate']}%)")
    print(f"  사이즈     {'/'.join(p['sizes'])}  [{p['sizeSystem']}]")
    print(f"  리뷰       {p['review']['count']}건 (평점 {p['review']['score']})")
    fl = p["fitLabel"]
    fit_s = "없음 (어디에도 기재 안 됨)"
    if fl["value"]:
        fit_s = "{}  ← {}: {!r}".format(fl["value"], fl["source"], fl["raw"])
    print(f"  핏 라벨    {fit_s}")
    print(f"  속성       {p['attributes'] or '없음 (입점 브랜드는 대부분 비어 있음)'}")
    print(f"  실측       {'specDesc 있음' if p['hasStructuredSpec'] else '없음 — 브랜드가 이미지로 대체'}")
    if p["descriptionText"]:
        print(f"  설명       {p['descriptionText'][:90]}")
    thumb = p["thumbnail"]
    print(f"  썸네일     {CDN + thumb if thumb.startswith('/') else thumb}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("goods", nargs="+", help="goodsNo 또는 상품 URL")
    ap.add_argument("--json", action="store_true", help="구조화 JSON 출력")
    ap.add_argument("--raw", action="store_true", help="원본 API 응답 전체")
    a = ap.parse_args()

    nos = [goods_no(t) for t in a.goods]
    if a.raw:
        for no in nos:
            print(json.dumps(get(GOODS_API.format(no=no))["data"], ensure_ascii=False, indent=2))
        return 0

    out = [fetch(no) for no in nos]
    if a.json:
        print(json.dumps(out, ensure_ascii=False, indent=2))
    else:
        for p in out:
            render(p)
        print()
    return 0


if __name__ == "__main__":
    sys.exit(main())
