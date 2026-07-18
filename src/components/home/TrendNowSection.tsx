"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadProfile } from "@/lib/profile";

export interface TrendNowItem {
  trendId: string;
  name: string;
  authors: number;
  contents: number;
  sources: number;
  spans: string[];
  products: {
    productId: number;
    name: string;
    brand: string;
    image: string; // 서버에서 imageUrl 적용된 절대 URL
    price: string; // 서버에서 formatPrice 적용
    matchedOn: string[];
  }[];
}

/** PRD §7.1 트렌드 나우 — §2.4 홈 지면 문제에 대한 응답. 빈 배열이면 렌더 안 함. */
export default function TrendNowSection({ items }: { items: TrendNowItem[] }) {
  const [badges, setBadges] = useState<Record<number, string>>({});
  const [hasProfile, setHasProfile] = useState(false);

  useEffect(() => {
    const profile = loadProfile();
    if (!profile) return;
    setHasProfile(true);
    const ids = items.flatMap((t) => t.products.map((p) => p.productId));
    ids.forEach(async (id) => {
      try {
        const res = await fetch("/api/fit-recommend", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId: id,
            body: {
              shoulder: profile.shoulder,
              chest: profile.chest,
              waist: profile.waist,
              hip: profile.hip,
              thigh: profile.thigh,
            },
            preference: profile.preference,
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data.recommended && !data.noneWearable) setBadges((b) => ({ ...b, [id]: data.recommended }));
      } catch {
        /* 배지 실패는 조용히 — 카드 자체는 뜬다 */
      }
    });
  }, [items]);

  if (items.length === 0) return null;

  return (
    <section className="ms-container pt-14">
      <h2 className="text-[20px] font-bold leading-tight">트렌드 나우</h2>
      <p className="mt-1 text-[13px] text-ms-gray-500">
        여러 채널에서 확인된 흐름을 {hasProfile ? "내 Fit 정보에 맞춰" : ""} 보여드려요
        {!hasProfile && (
          <>
            {" · "}
            <Link href="/measure-guide" className="underline">
              Fit 정보를 입력하면 내 사이즈로 보여드려요
            </Link>
          </>
        )}
      </p>

      {items.map((t) => (
        <div key={t.trendId} className="mt-5 rounded-[6px] border border-ms-line p-5">
          <p className="text-[15px] font-bold">지금 떠오르는 {t.name}</p>
          <p className="mt-1 text-[12px] text-ms-gray-500">
            독립 작성자 {t.authors}명 · 콘텐츠 {t.contents}건 · 출처 {t.sources}곳 —{" "}
            {t.spans.map((s) => `"${s}"`).join(", ")}
          </p>
          <div className="mt-4 grid grid-cols-5 gap-4">
            {t.products.map((p) => (
              <Link key={p.productId} href={`/product/${p.productId}`} className="group block">
                <div className="relative overflow-hidden rounded-[4px] bg-ms-gray-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.image} alt="" className="aspect-[3/4] w-full object-cover" />
                  {badges[p.productId] && (
                    <span className="absolute left-2 top-2 rounded-[3px] bg-ms-black px-2 py-[3px] text-[11px] font-bold text-white">
                      {badges[p.productId]} 추천
                    </span>
                  )}
                </div>
                <p className="mt-2 text-[12px] font-bold">{p.brand}</p>
                <p className="truncate text-[12px] text-ms-gray-700">{p.name}</p>
                <p className="mt-[2px] text-[13px] font-bold">{p.price}</p>
                <p className="mt-[2px] text-[11px] text-ms-gray-500">{p.matchedOn[0]} 일치</p>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
