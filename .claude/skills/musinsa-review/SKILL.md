---
name: musinsa-review
description: >-
  Use when fetching Musinsa (무신사) reviews or reviewer body data — 리뷰, 후기,
  리뷰어 키·몸무게, 사이즈 평가, 착용샷/스냅. Triggers on requests like '무신사 리뷰 가져와',
  '이 상품 후기 뽑아줘', '리뷰어 체형 데이터', '착용샷 수집', '사이즈 평가 통계', '스냅 이미지'.
  This is the only Musinsa endpoint that exposes reviewer height/weight, purchased
  size, and fit verdict — with no auth. For product info and fit attributes,
  use musinsa-product instead.
---

# 무신사 리뷰 · 체형 데이터 조회

## 왜 이게 중요한가

**무신사에서 사람의 신체 정보가 노출되는 유일한 곳이다.** 리뷰어의 키·몸무게·
구매 사이즈·핏 평가가 인증 없이 나온다.

## 사용법

```bash
python3 .claude/skills/musinsa-review/fetch_reviews.py 5937480              # 요약 표
python3 .claude/skills/musinsa-review/fetch_reviews.py 5937480 --json       # 구조화 JSON
python3 .claude/skills/musinsa-review/fetch_reviews.py 5937480 --pages 3    # 페이지 제한
python3 .claude/skills/musinsa-review/fetch_reviews.py 5937480 --snaps      # 착용샷만
python3 .claude/skills/musinsa-review/fetch_reviews.py 5937480 --stats      # 평가 분포/모순 분석
```

## 엔드포인트

```
GET https://goods.musinsa.com/api2/review/v1/view/list?goodsNo={no}&page={0부터}&pageSize={≤20}
```

`User-Agent` 필수. 응답: `{data: {list[], total, page{page, totalPages}}, meta}`

## 반드시 알아야 할 함정

### 1. `pageSize`는 20이 상한이다

21 이상이면 `data: null`에 `REVIEW-000-0400 "pageSize는 20 이하로 입력해 주세요"`가 온다.
**`data`가 null이므로 곧장 파싱하면 TypeError로 터진다.** 스크립트가 방어한다.

### 2. 색상 변형(sibling) 리뷰가 섞여 온다 ★

**요청한 goodsNo뿐 아니라 같은 스타일의 다른 색상 리뷰까지 반환한다.**

```
goodsNo=5746364 (미디엄 그레이) 요청
  → 5746364(7건) + 5746361 블랙(6건) + 5820531 브라운(5건) + ...  총 319건
    상품 API의 reviewCount는 61건인데 리뷰 API total은 319건인 이유
```

**각 리뷰의 실제 대상은 `r["goods"]["goodsNo"]`다.** 요청한 goodsNo와 다를 수 있다.
- 색상 무관한 분석(체형·핏)이면 → 그대로 쓰되 실제 goodsNo를 기록
- 색상별 분석이면 → `r["goods"]["goodsNo"] == 요청한 no` 로 필터
- **변형은 사이즈 옵션이 다를 수 있다** (미디엄그레이 26~38, 블랙은 40·42까지)

### 3. 사이즈 평가는 5단계이고, 미응답이 흔하다 ★

```
매우 작음 / 조금 작음 / 정사이즈 / 조금 큼 / 많이 큼
```

3단계(작음/정사이즈/큼)만 처리하면 `매우 작음`·`많이 큼`을 놓친다.

`reviewSurveySatisfaction`이 **통째로 없는 리뷰가 흔하다.** 비율은 상품마다 크게
다르다 — 실측 예: 쿠어 데님(5937480)은 대부분 응답, 쿠어 오버핏 티셔츠(3165127)는
80건 중 72건(90%)이 미응답이었다. **고정 비율을 가정하지 말고 매번 세어라.**

미응답을 "정사이즈"로 기본값 처리하면 **없는 근거를 지어내는 것**이다.
반드시 `None`으로 구분하라. (`--stats`가 미응답 비율을 계산해준다.)

### 4. 같은 사람이 리뷰를 중복으로 쓴다

`type`이 `general`(일반)과 `style`(스타일)로 나뉘고, **한 주문에 둘 다 쓰면 내용이
같은 리뷰가 2건**이 된다. 착용샷은 주로 `style`에 붙는다.

- 사람 단위 분석 → `encryptedUserId`로 dedup
- 주문 단위 → `(encryptedUserId, orderOptionNo)`

`userId`는 항상 `null`이다. `encryptedUserId`를 식별자로 쓴다.

### 5. 설문 응답이 리뷰 본문과 모순되기도 한다

실제 사례:
```
설문: "조금 작음"  /  본문: "42에서 43입는데 44사이즈 라지가 편하게 맞네요"
설문: 같은 36인치에 정사이즈 ×6, 매우 작음 ×1   (동일인)
```

**설문을 단일 진실로 믿지 마라.** 본문과 교차검증하거나 노이즈로 취급한다.

### 6. 리뷰로 체형을 복원할 수 없다 ★

리뷰가 주는 건 `(키, 몸무게, 5단계 평가)`뿐이다. **여기서 허리둘레·어깨너비를
복원하는 건 원리적으로 불가능하다.** 리뷰 N건 = 체형 N개가 아니라 키·몸무게 좌표 N개다.

부위별 실측이 필요하면 사용자가 직접 측정해야 한다. 이 한계를 근거로 착각하지 말 것.

### 7. 이미지 URL은 상대경로다

`images[].imageUrl` 앞에 `https://image.msscdn.net`을 붙인다. (확인: HTTP 200)

## 주요 응답 필드

```
no                        리뷰 ID
type                      general | style   (style에 착용샷이 주로 붙음)
content                   본문
grade                     별점 "1"~"5" (문자열)
goodsOption               구매 사이즈 ("M", "32", "2" …)
goods{goodsNo, goodsName} ← 실제 리뷰 대상. 요청한 no와 다를 수 있다
encryptedUserId           사용자 식별자 (userId는 항상 null)
orderOptionNo             주문 식별자
images[]{imageUrl}        착용샷. CDN 붙일 것
likeCount, createDate

userProfileInfo
  userNickName, userLevel
  reviewSex               "남성" | "여성"
  userHeight, userWeight  ← 신체 정보. null일 수 있음
  userSkinInfo 등         화장품 카테고리용. 의류는 null

reviewSurveySatisfaction  ← 통째로 없을 수 있음 (상품별 편차 큼)
  questions[]
    993 사이즈       매우 작음/조금 작음/정사이즈/조금 큼/많이 큼
    994 화면 대비 색감
    995 퀄리티
    996 신축성       전혀 없음/거의 없음/적당함/강함/매우 강함
```

`reviewProfileTypeEnum: "BODY"`면 체형 기반 리뷰다.

## 활용 메모

- **상품 신축성**은 리뷰 설문 Q996의 최빈값으로 집계할 수 있다. 상품 속성이 비어 있어도
  이건 실데이터다.
- **모순 탐지**: `(goodsNo, size, height, weight)`로 묶어 평가가 갈리는 그룹을 찾으면
  "키·몸무게로는 핏을 못 맞춘다"는 실증 사례가 나온다. `--stats`가 이걸 해준다.
