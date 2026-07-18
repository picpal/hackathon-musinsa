import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ProductCard from "@/components/ProductCard";
import TrendNowSection, { type TrendNowItem } from "@/components/home/TrendNowSection";
import { products, trends, imageUrl, formatPrice } from "@/lib/data";
import { matchTrendProducts } from "@/lib/trend";

export default function HomePage() {
  /**
   * PRD §7.1 트렌드 나우 — trends.json(외부 콘텐츠에서 포착한 핏 신호)과 매칭 근거가
   * 있는 상품만 서버에서 직렬화해 넘긴다. LLM 없음 — 순수 매칭(§8.3, trend.ts).
   */
  /** 최신 확정 트렌드 우선 — 주기 수집에서 나중에 합류한 신호(델타)가 맨 앞에 온다. */
  const latestFirst = [...trends].reverse();

  const trendItems: TrendNowItem[] = latestFirst
    .map((t) => {
      const matched = matchTrendProducts(t, products);
      return {
        trendId: t.trend_id,
        name: t.name,
        authors: t.signals.independent_authors,
        contents: t.signals.content_count,
        sources: t.signals.source_count,
        spans: [...new Set(t.evidence.map((e) => e.evidence_span))].slice(0, 2),
        products: matched.slice(0, 5).map(({ product, matchedOn }) => ({
          productId: product.productId,
          name: product.name,
          brand: product.brand.name,
          image: imageUrl(product.thumbnail),
          price: formatPrice(product.price.sale),
          matchedOn,
        })),
      };
    })
    .filter((t) => t.products.length > 0)
    .slice(0, 2);

  /**
   * 오늘의 추천 정렬 — 트렌드 매칭 상품을 앞으로 (PRD §8.3 "설명과 정렬"의 정렬).
   * /trend-collector 실행으로 trends.json이 바뀌면 이 순서가 즉시 바뀐다 — 시연 델타.
   * 판정·추천 사이즈에는 아무 영향 없음. 매칭 근거 없는 상품은 원래 순서 유지.
   */
  const trendRank = new Map<number, number>();
  latestFirst.forEach((t, i) => {
    for (const { product } of matchTrendProducts(t, products)) {
      if (!trendRank.has(product.productId)) trendRank.set(product.productId, i);
    }
  });
  const orderedProducts = [...products].sort((a, b) => {
    const ra = trendRank.get(a.productId) ?? Number.MAX_SAFE_INTEGER;
    const rb = trendRank.get(b.productId) ?? Number.MAX_SAFE_INTEGER;
    return ra - rb;
  });

  return (
    <>
      <SiteHeader variant="full" />

      <main>
        <HeroRow />
        <TrendNowSection items={trendItems} />

        <section className="ms-container pt-14">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-[20px] font-bold leading-tight">오늘의 추천</h2>
              <p className="mt-1 text-[13px] text-ms-gray-500">
                {trendRank.size > 0
                  ? `지금 떠오르는 핏과 맞는 상품을 앞에 배치했어요 · ${products.length}개`
                  : `무신사가 고른 ${products.length}개 상품`}
              </p>
            </div>
            <span className="cursor-pointer text-[12px] text-ms-gray-500 underline">
              더보기
            </span>
          </div>

          <div className="mt-5 grid grid-cols-5 gap-x-4 gap-y-9">
            {orderedProducts.map((product) => (
              <ProductCard key={product.productId} product={product} />
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}

/**
 * 무신사 데스크탑 메인 히어로는 3분할 풀블리드(원본 이미지 1029×900)다.
 * 두 칸은 퍼스널핏 캠페인(줄자 포즈 — PRD §7.1), 한 칸은 실제 무신사 배너.
 */
/**
 * 실제 무신사 메인 히어로 첫 칸에 걸려 있던 배너(캘빈클라인). 문구도 원본과 같다.
 * CDN 직링크가 아니라 받아둔 사본을 쓴다 — 기획전 이미지는 상품 이미지와 달리 자주 갈린다.
 * 데모 중에 404가 나면 히어로 한 칸이 빈칸이 된다.
 * 원본: image.msscdn.net/display/images/2026/07/15/a668ae7b63324af0b89852166e8e3822.jpg
 */
const REAL_MUSINSA_BANNER = "/banner/musinsa-hero-ck.jpg";

function HeroRow() {
  return (
    <div className="grid h-[420px] grid-cols-3">
      <CampaignBanner
        src="/banner/personal-fit-girl.png"
        headline="핏하게 맞춰볼까?"
        sub="다섯 부위만 재면 상품마다 어디가 끼고 어디가 남는지"
        align="left"
      />
      {/* 남자 사진은 좌하단에 "무신사 퍼스널핏" 글자가 박혀 있다 → 문구를 우측으로 피한다. */}
      <CampaignBanner
        src="/banner/personal-fit-man.png"
        headline="내 몸에 맞는 사이즈"
        sub="어깨는 맞는데 허리가 남는 이유, 수치로 알려드려요"
        align="right"
      />
      <RealMusinsaBanner />
    </div>
  );
}

/**
 * PRD §7.1 — 줄자 포즈 + 캠페인 문구 → 측정 가이드.
 * 이미지는 public/banner/ 에서 온다. 없으면 배경만 남고 문구는 그대로 읽힌다.
 */
function CampaignBanner({
  src,
  headline,
  sub,
  align,
}: {
  src: string;
  headline: string;
  sub: string;
  align: "left" | "right";
}) {
  return (
    <Link href="/measure-guide" className="group relative block overflow-hidden bg-[#d6d1c9]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
      <div
        className={`absolute inset-0 flex flex-col justify-end p-8 ${
          align === "right" ? "items-end text-right" : ""
        }`}
      >
        <span className="w-fit rounded-full bg-white/20 px-[10px] py-1 text-[11px] font-semibold text-white backdrop-blur">
          PERSONAL FIT
        </span>
        <h2 className="mt-3 text-[28px] font-extrabold leading-[1.25] text-white drop-shadow">
          {headline}
        </h2>
        <p className="mt-2 text-[13px] leading-[1.6] text-white/80">{sub}</p>
        <span className="mt-4 flex w-fit items-center gap-[6px] rounded-[4px] bg-white px-4 py-[10px] text-[13px] font-bold text-ms-black transition-transform group-hover:translate-x-1">
          내 Fit 정보 만들기
          <ChevronRight />
        </span>
      </div>
    </Link>
  );
}

/** 실제 무신사 메인에서 그대로 가져온 히어로 배너. 캠페인이 아니라 원본 화면을 채우는 자리다. */
function RealMusinsaBanner() {
  return (
    <div className="relative overflow-hidden bg-ms-gray-100">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={REAL_MUSINSA_BANNER}
        alt="무신사 기획전 배너"
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
      <div className="absolute inset-0 flex flex-col justify-end p-8">
        <p className="text-[22px] font-bold leading-[1.3] text-white">
          주말에도 바로 도착
          <br />
          무배당발 쿠폰 추천
        </p>
        <p className="mt-2 text-[12px] text-white/70">탄산 마그네슘, 캘빈클라인 진 외</p>
      </div>
    </div>
  );
}

function ChevronRight() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
      <path d="m9 5 7 7-7 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
