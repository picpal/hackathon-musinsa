"use client";

import { useEffect, useState } from "react";
import { loadProfile } from "@/lib/profile";

export type FallbackSnap = {
  snapId: number;
  image: string;
  size: string;
  height: number | null;
  weight: number | null;
  comment: string;
};

type MatchItem = {
  userId: string;
  height: number;
  weight: number;
  similarity: number;
  size: string | null;
  card: { type: "snap"; image: string; comment: string } | { type: "review"; text: string };
};

/**
 * PRD §8.2 — 진입 시 1회 호출, 사이즈가 바뀌어도 재호출하지 않는다.
 * 프로필 없으면 매칭 없이 기본 스냅을 보여준다 (무신사 원본 섹션과 동일한 형태).
 * 스냅 이미지·키·몸무게는 실데이터, 매칭에 쓰인 부위치수는 합성이다 — 데이터 경계 주의.
 */
export default function SimilarUsersSection({
  productId,
  fallback,
}: {
  productId: number;
  fallback: FallbackSnap[];
}) {
  const [items, setItems] = useState<MatchItem[] | null>(null);
  const [hasProfile, setHasProfile] = useState<boolean | null>(null);

  useEffect(() => {
    const p = loadProfile();
    if (!p) {
      setHasProfile(false);
      return;
    }
    setHasProfile(true);
    fetch("/api/similar-users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId,
        body: { shoulder: p.shoulder, chest: p.chest, waist: p.waist, hip: p.hip },
        preference: p.preference,
      }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => setItems(d.users ?? []))
      .catch(() => setItems(null));
  }, [productId]);

  if (hasProfile === null) return null;

  // 프로필 없음 / 매칭 실패 → 기본 스냅 (매칭이라고 말하지 않는다)
  if (!hasProfile || items === null) {
    if (fallback.length === 0) return null;
    return (
      <section className="mt-14 border-t border-ms-line pt-10">
        <h2 className="text-[18px] font-bold">
          이 상품의 스냅<span className="ml-1 text-ms-gray-500">({fallback.length})</span>
        </h2>
        {!hasProfile && (
          <p className="mt-1 text-[12px] text-ms-gray-500">
            Fit 정보를 입력하면 나와 비슷한 체형 순으로 보여드려요
          </p>
        )}
        <div className="mt-4 grid grid-cols-5 gap-3">
          {fallback.map((s) => (
            <figure key={s.snapId}>
              <SnapImage image={s.image} size={s.size} />
              <figcaption className="mt-[6px]">
                {s.height && (
                  <p className="text-[11px] font-bold">
                    {s.height}cm · {s.weight}kg
                  </p>
                )}
                <p className="mt-[2px] line-clamp-2 text-[11px] leading-[1.4] text-ms-gray-500">
                  {s.comment}
                </p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    );
  }

  if (items.length === 0) return null;

  return (
    <section className="mt-14 border-t border-ms-line pt-10">
      <h2 className="text-[18px] font-bold">
        나와 비슷한 체형의 스냅·후기
        <span className="ml-1 text-ms-gray-500">({items.length})</span>
      </h2>
      <p className="mt-1 text-[12px] text-ms-gray-500">
        이 상품을 실제 구매한 사람 중 체형이 가까운 순이에요
      </p>

      <div className="mt-4 grid grid-cols-5 gap-3">
        {items.map((it, rank) => (
          <figure key={it.userId}>
            {it.card.type === "snap" ? (
              <SnapImage image={it.card.image} size={it.size} />
            ) : (
              <div className="flex aspect-[3/4] flex-col justify-between overflow-hidden rounded-md bg-ms-gray-100 p-3">
                <p className="line-clamp-[8] text-[11px] leading-[1.5] text-ms-gray-900">
                  {it.card.text}
                </p>
                {it.size && (
                  <span className="self-start rounded-[3px] bg-black/60 px-[5px] py-[2px] text-[10px] font-bold text-white">
                    {it.size}
                  </span>
                )}
              </div>
            )}
            <figcaption className="mt-[6px]">
              <p className="text-[11px] font-bold">
                {rank + 1}위 · {it.height}cm · {it.weight}kg
              </p>
              {it.card.type === "snap" && (
                <p className="mt-[2px] line-clamp-2 text-[11px] leading-[1.4] text-ms-gray-500">
                  {it.card.comment}
                </p>
              )}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

function SnapImage({ image, size }: { image: string; size: string | null }) {
  return (
    <div className="relative aspect-[3/4] overflow-hidden rounded-md bg-ms-gray-100">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} alt="" className="h-full w-full object-cover" loading="lazy" />
      {size && (
        <span className="absolute bottom-1 left-1 rounded-[3px] bg-black/60 px-[5px] py-[2px] text-[10px] font-bold text-white">
          {size}
        </span>
      )}
    </div>
  );
}
