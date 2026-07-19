"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import ProductCard from "@/components/ProductCard";
import { categories, products } from "@/lib/data";
import { recommend } from "@/lib/engine";
import { loadProfile } from "@/lib/profile";
import type { FitProfile, Product } from "@/lib/types";

const COUNT = 8;

type Pick = { product: Product; badge?: string };

/**
 * "내취향 맞춤 추천 아이템" — Fit 프로필(localStorage)로 전 상품을 엔진에 돌려
 * 선호핏과의 거리(score)순으로 정렬한다. fit-recommend 배지 모드와 같은 규칙,
 * 같은 순수 함수 — LLM 없음. 프로필이 없으면 평점순 + Fit 만들기 유도.
 */
export default function PersonalPicks() {
  const [profile, setProfile] = useState<FitProfile | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setProfile(loadProfile());
    setReady(true);
  }, []);

  const fallback: Pick[] = [...products]
    .sort((a, b) => b.reviewScore - a.reviewScore || b.reviewCount - a.reviewCount)
    .slice(0, COUNT)
    .map((product) => ({ product }));

  let picks = fallback;
  if (profile) {
    const body = {
      shoulder: profile.shoulder,
      chest: profile.chest,
      waist: profile.waist,
      hip: profile.hip,
      thigh: profile.thigh,
    };
    picks = products
      .map((product) => {
        const r = recommend(categories, product, body, profile.preference);
        const best = r.results.find((s) => s.size === r.recommended);
        return { product, r, score: best ? best.score : Number.POSITIVE_INFINITY };
      })
      .sort(
        (a, b) =>
          Number(a.r.noneWearable) - Number(b.r.noneWearable) || a.score - b.score,
      )
      .slice(0, COUNT)
      .map(({ product, r }) => ({
        product,
        badge: r.noneWearable ? undefined : `내 사이즈 ${r.recommended}`,
      }));
  }

  return (
    <section className="ms-container pt-14">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-[20px] font-bold leading-tight">내취향 맞춤 추천 아이템</h2>
          <p className="mt-1 text-[13px] text-ms-gray-500">
            {ready && profile
              ? "내 Fit 정보와 선호핏에 가까운 순서로 보여드려요"
              : "Fit 정보를 만들면 내 몸에 맞는 순서로 바뀌어요"}
          </p>
        </div>
        {ready && !profile && (
          <Link
            href="/fit-input"
            className="rounded-[4px] bg-ms-black px-4 py-[9px] text-[12px] font-bold text-white"
          >
            내 Fit 정보 만들기
          </Link>
        )}
      </div>

      <div className="mt-5 grid grid-cols-4 gap-x-4 gap-y-9">
        {picks.map(({ product, badge }) => (
          <ProductCard key={product.productId} product={product} badge={badge} />
        ))}
      </div>
    </section>
  );
}
