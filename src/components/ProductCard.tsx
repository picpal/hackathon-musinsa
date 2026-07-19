import Link from "next/link";
import { formatPrice, imageUrl } from "@/lib/data";
import type { Product } from "@/lib/types";

/** 무신사 데스크탑 상품 카드: 이미지(하트 오버레이) → 브랜드 → 상품명 2줄 → 할인율+가격. */
export default function ProductCard({
  product,
  badge,
}: {
  product: Product;
  /** 이미지 좌상단 칩. 내취향 섹션의 "내 사이즈 M" 같은 개인화 라벨용. */
  badge?: string;
}) {
  const { price } = product;
  const discounted = price.sale < price.normal;

  return (
    <Link href={`/product/${product.productId}`} className="group block">
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-ms-gray-100">
        {badge && (
          <span className="absolute left-2 top-2 z-10 rounded-[3px] bg-ms-black/85 px-[7px] py-[3px] text-[11px] font-bold text-white">
            {badge}
          </span>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl(product.thumbnail)}
          alt={product.name}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          loading="lazy"
        />
        <span className="absolute bottom-2 right-2 text-white/90 drop-shadow">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 20s-7-4.35-7-9a4 4 0 0 1 7-2.65A4 4 0 0 1 19 11c0 4.65-7 9-7 9Z"
              stroke="#fff"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </div>

      <div className="pt-[10px]">
        <p className="text-[12px] font-bold text-ms-black">{product.brand.name}</p>
        <p className="mt-[3px] line-clamp-2 text-[12px] leading-[1.4] text-ms-gray-900">
          {product.name}
        </p>
        <p className="mt-[6px] flex items-baseline gap-[5px]">
          {discounted && (
            <span className="text-[14px] font-bold text-ms-red">
              {Math.round(price.discountRate)}%
            </span>
          )}
          <span className="text-[14px] font-bold text-ms-black">
            {formatPrice(price.sale)}원
          </span>
        </p>
        <p className="mt-[5px] flex items-center gap-[3px] text-[11px] text-ms-gray-500">
          <StarIcon />
          {product.reviewScore.toFixed(1)}
          <span>({product.reviewCount})</span>
        </p>
      </div>
    </Link>
  );
}

function StarIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="#999">
      <path d="m12 3 2.7 5.9 6.3.7-4.7 4.3 1.3 6.3L12 17l-5.6 3.2 1.3-6.3L3 9.6l6.3-.7L12 3Z" />
    </svg>
  );
}
