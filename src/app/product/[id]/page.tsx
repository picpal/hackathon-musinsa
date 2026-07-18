import { notFound } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PersonalFitSection, { type FitAxis } from "@/components/product/PersonalFitSection";
import SizeTable from "@/components/product/SizeTable";
import SimilarUsersSection from "@/components/product/SimilarUsersSection";
import ReviewList from "@/components/product/ReviewList";
import {
  categories,
  formatPrice,
  getProduct,
  imageUrl,
  products,
  reviewsFor,
  snapsFor,
  users,
} from "@/lib/data";

export function generateStaticParams() {
  return products.map((p) => ({ id: String(p.productId) }));
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const product = getProduct(Number(id));
  if (!product) notFound();

  const spec = categories[product.category.code];
  const productReviews = reviewsFor(product.productId);
  const productSnaps = snapsFor(product.productId);
  const usersById = Object.fromEntries(users.map((u) => [u.userId, u]));

  /**
   * 비교 축은 카테고리가 정한다 — 데님에서 어깨·가슴을 비교하지 않는다.
   * 축 목록은 mock/categories.json이 단일 진실. 코드에 상수를 복제하지 않는다.
   *
   * 두 번 거른다:
   *  1. 상품이 선언한 측정 포인트와 겹치는 축만
   *  2. 낌↔여유로 말할 수 있는 축만 — `compare`가 width/circumference인 것.
   *     총장·인심은 길이라 "낌"이라는 말이 성립하지 않는다. 사이즈 표에만 남긴다.
   */
  const declared = new Set(Object.keys(product.measurements[product.sizes[0]] ?? {}));
  const EASE_COMPARES = new Set(["width", "circumference"]);
  const axes: FitAxis[] = Object.entries(spec.bodyAxes)
    .filter(([key, axis]) => declared.has(key) && EASE_COMPARES.has(axis.compare))
    .map(([key]) => ({
      key,
      label: spec.measurementPoints.find((p) => p.key === key)?.label ?? key,
    }));

  const { price } = product;
  const discounted = price.sale < price.normal;

  return (
    <>
      <SiteHeader />

      <main className="ms-container pt-4">
        {/* 실측(1440): 썸네일레일 72 · 메인이미지 596×715(5:6) · 우측 레일 400.
            원본은 이미지와 레일 사이에 빈 공간을 둔다 → justify-between으로 남는 폭을 가운데로 보낸다. */}
        <div className="flex justify-between gap-10">
          <section className="flex min-w-0 flex-1 gap-3">
            <div className="flex w-[72px] shrink-0 flex-col gap-2">
              <div className="aspect-square w-full overflow-hidden border-2 border-ms-black">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl(product.thumbnail)}
                  alt=""
                  className="h-full w-full object-cover"
                />
              </div>
            </div>

            <div className="relative min-w-0 max-w-[596px] flex-1">
              <div className="aspect-[5/6] w-full overflow-hidden bg-ms-gray-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl(product.thumbnail)}
                  alt={product.name}
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </section>

          {/* 우측 레일. 실제 무신사는 여기에 사이즈 드롭다운이 있다 — 그 자리를 퍼스널핏이 가져간다. */}
          <aside className="w-[400px] shrink-0">
            <div className="sticky top-[72px] pb-10">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-[6px]">
                  <span className="text-[13px] font-bold">{product.brand.name}</span>
                  <span className="rounded-[2px] border border-ms-line px-[5px] py-[1px] text-[10px] text-ms-gray-500">
                    단독
                  </span>
                </span>
                <span className="flex items-center gap-1 rounded-full border border-ms-line px-[10px] py-1 text-[11px] text-ms-gray-700">
                  ♡ 18만
                </span>
              </div>

              <p className="mt-3 text-[11px] text-ms-gray-500">
                {product.category.full.replace("Clothing > ", "").replaceAll(" > ", " › ")}
              </p>
              <h1 className="mt-1 text-[20px] font-bold leading-[1.35]">{product.name}</h1>

              <p className="mt-2 flex items-center gap-[6px] text-[12px]">
                <span>★ {product.reviewScore.toFixed(1)}</span>
                <span className="text-ms-gray-700 underline">
                  후기 {product.reviewCount}개
                </span>
              </p>

              <div className="mt-4">
                {discounted && (
                  <p className="text-[13px] text-ms-gray-500 line-through">
                    {formatPrice(price.normal)}원
                  </p>
                )}
                <p className="mt-[2px] flex items-baseline gap-2">
                  {discounted && (
                    <span className="text-[24px] font-extrabold text-ms-red">
                      {Math.round(price.discountRate)}%
                    </span>
                  )}
                  <span className="text-[24px] font-extrabold">
                    {formatPrice(price.sale)}원
                  </span>
                </p>
              </div>

              {/* PRD §7.4 — 사이즈 선택과 핏 피드백이 붙어 있어야 데모가 성립한다. */}
              <PersonalFitSection sizes={product.sizes} axes={axes} />

              <div className="mt-5 flex items-stretch gap-2">
                <button
                  className="flex w-[52px] shrink-0 flex-col items-center justify-center rounded-[4px] border border-ms-gray-300"
                  aria-label="좋아요"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M12 20s-7-4.35-7-9a4 4 0 0 1 7-2.65A4 4 0 0 1 19 11c0 4.65-7 9-7 9Z"
                      stroke="#000"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span className="mt-[2px] text-[10px] text-ms-gray-700">1.3천</span>
                </button>
                <button className="h-[44px] flex-1 rounded-[4px] border border-ms-gray-300 text-[14px] font-bold">
                  장바구니
                </button>
                <button className="h-[44px] flex-1 rounded-[4px] bg-ms-black text-[14px] font-bold text-white">
                  구매하기
                </button>
              </div>

              <div className="mt-5 border-t border-ms-line pt-4 text-[12px] leading-[1.7] text-ms-gray-700">
                <p className="font-bold text-ms-black">무신사 회원은 전 품목 무료배송</p>
                <p className="text-ms-gray-500">(일부 상품 및 도서 산간 지역 제외)</p>
              </div>
            </div>
          </aside>
        </div>

        <div className="mt-16 max-w-[900px]">
          <SizeTable product={product} points={spec.measurementPoints} />
          <SimilarUsersSection
            productId={product.productId}
            fallback={productSnaps.slice(0, 5).map((s) => {
              const u = usersById[s.userId];
              return {
                snapId: s.snapId,
                image: imageUrl(s.images[0]),
                size: s.size,
                height: u?.height ?? null,
                weight: u?.weight ?? null,
                comment: s.comment,
              };
            })}
          />
          <ReviewList
            reviews={productReviews.slice(0, 3)}
            usersById={usersById}
            total={product.reviewCount}
          />
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
