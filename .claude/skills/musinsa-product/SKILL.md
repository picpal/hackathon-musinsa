---
name: musinsa-product
description: >-
  Use when fetching product data from Musinsa (무신사) — 상품 정보, 가격, 사이즈 옵션,
  브랜드, 핏 속성. Triggers on requests like '무신사 상품 정보 가져와', '이 상품 데이터 뽑아줘',
  'musinsa.com/products/… 확인', '상품 사이즈 옵션 확인', '핏 정보 있는지 확인', and any
  task starting from a musinsa.com product URL or goodsNo. Covers the undocumented
  internal endpoints that the Musinsa web frontend uses — no auth required.
  For reviews and reviewer body data, use musinsa-review instead.
---

# 무신사 상품 데이터 조회

## 핵심 사실 (먼저 읽을 것)

**무신사는 공개 API를 제공하지 않는다.** `developers.musinsa.com`은 존재하지 않고,
`dev-api.corp.musinsa.com`은 입점 계약이 필요한 파트너 전용이다.

아래는 웹 프론트가 쓰는 **비공식 내부 엔드포인트**다. 인증은 없지만 문서화도 없고
예고 없이 바뀔 수 있다. 실패하면 브라우저 DevTools → Network → XHR로 현재 경로를 확인한다.

**상품 페이지를 WebFetch로 긁지 마라.** Next.js SPA라 실측·사이즈표가 렌더링 이후에
로드되어 잡히지 않는다. 반드시 아래 API를 쓴다.

## 사용법

```bash
python3 .claude/skills/musinsa-product/fetch_product.py 5937480
python3 .claude/skills/musinsa-product/fetch_product.py 5937480 --raw    # 원본 JSON 전체
python3 .claude/skills/musinsa-product/fetch_product.py 5937480 3165127  # 여러 개
```

URL(`https://www.musinsa.com/products/5937480`)을 그대로 넘겨도 goodsNo를 뽑아낸다.

## 엔드포인트

| 용도 | 엔드포인트 |
|------|-----------|
| 상품 상세 | `GET https://goods-detail.musinsa.com/api2/goods/{goodsNo}` |
| 사이즈 옵션 | `GET https://goods-detail.musinsa.com/api2/goods/{goodsNo}/options` |
| 이미지 CDN | `https://image.msscdn.net` + 응답의 상대경로 |

`User-Agent` 헤더를 반드시 넣는다. 응답은 `{meta, data, error}` 형태이며
`meta.result == "SUCCESS"`를 확인한다.

## 반드시 알아야 할 함정

### 1. 실측(사이즈표)은 이 API로 못 가져온다

`specDesc`는 대부분 빈 문자열이고, 사이즈별 실측(어깨너비/가슴단면/허리단면/총장)을
구조화 제공하는 엔드포인트를 찾지 못했다. `/size`, `/sizes`, `/size-table`,
`/goods-size`, `/measure` 전부 400/404다.

브랜드는 실측을 **상세 이미지에 그려 넣는다** — `goodsContents`가 `<img>` 태그뿐인
경우가 흔하다. 실측이 필요하면 직접 입력하거나 DevTools로 경로를 찾아야 한다.

### 2. `goodsMaterial`은 소재가 아니라 핏 속성이다

이름과 달리 **핏·촉감·신축성·비침·두께·계절**의 구조화 속성 세트다:

```json
"goodsMaterial": {"materials": [
  {"name": "핏", "items": [
    {"name": "스키니", "isSelected": false},
    {"name": "오버|사이즈", "isSelected": true}   ← 이게 값이다
  ]},
  {"name": "신축성", "items": [...]}
]}
```

`isSelected: true`인 항목만 유효하다. 값에 `|`가 섞여 있으니(`"오버|사이즈"`) 제거한다.

**자사 브랜드(무신사 스탠다드)만 채운다.** 입점 브랜드(쿠어·러프사이드)는 `materials: []`다.

### 3. 핏 정보는 세 군데에 흩어져 있고, 없기도 하다

| 위치 | 채우는 곳 | 예시 |
|------|-----------|------|
| `goodsMaterial`의 `핏` 속성 | 무신사 스탠다드 | `오버 사이즈` |
| `goodsContents` 설명 텍스트 | 러프사이드 | `"여유로운 실루엣"` |
| `goodsNm` (상품명) | 쿠어, 무신사 스탠다드 | `"오버핏 티셔츠"` |
| 없음 | 쿠어 데님 | — |

스크립트가 이 순서로 찾고 **출처를 함께 반환**한다. 못 찾으면 `None`이다 —
지어내지 말 것.

### 4. 사이즈 체계가 최소 3종이다

| 체계 | 예시 |
|------|------|
| `alpha` | S/M/L/XL, S~3XL |
| `inch` | 26~42 (허리 인치) |
| `numeric` | 1/2/3, 1/2/3/4 |

브랜드 간 사이즈 비교는 **원리적으로 불가능**하다. 정규화하려면 실측이 필요하다.

### 5. `goodsReview.totalCount`는 리뷰 API의 total과 다를 수 있다

리뷰 API가 색상 변형(sibling) 리뷰까지 반환하기 때문이다. 자세한 건 `musinsa-review`.

## 주요 응답 필드

```
goodsNo, goodsNm, styleNo, sex, brand, brandInfo{brandName, brandEnglishName}
baseCategoryFullPath          카테고리 전체 경로
goodsPrice{normalPrice, salePrice, discountRate, finalPrice}
thumbnailImageUrl             CDN 붙여서 사용
goodsImages[]                 상세 이미지
goodsMaterial{materials[]}    ← 핏 속성 (위 참조)
goodsContents                 HTML. 이미지뿐인 경우 많음
goodsReview{totalCount, satisfactionScore}
sizeType, isUseSize, specDesc 실측 관련이나 대부분 비어 있음
goodsLogisticsInfoV2          배송/반품
```

옵션 API: `data.basic[0].optionValues[].name` 에 사이즈 목록.
