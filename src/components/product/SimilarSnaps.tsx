import { imageUrl } from "@/lib/data";
import type { Snap, User } from "@/lib/types";

/**
 * PRD §7.4 4번 — 유사 체형 스냅. 무신사 원본의 "이 상품을 활용한 스냅" 자리를 확장한 것.
 *
 * ⚠️ 지금은 그냥 앞에서부터 5개다. 유사 체형 정렬(`/api/similar-users`)은 아직 없다.
 * 붙일 때: 체형 벡터 [shoulder, chest, waist, hip] 정규화 → 유클리드 거리 상위 5명.
 * 진입 시 1회만 호출하고 사이즈가 바뀌어도 재호출하지 않는다 — CLAUDE.md §API 계약.
 *
 * 스냅 이미지와 리뷰어 키·몸무게는 실데이터, 체형 부위치수는 합성이다.
 */
export default function SimilarSnaps({
  snaps,
  usersById,
}: {
  snaps: Snap[];
  usersById: Record<string, User>;
}) {
  if (snaps.length === 0) return null;

  return (
    <section className="mt-14 border-t border-ms-line pt-10">
      <div className="flex items-center justify-between">
        <h2 className="text-[18px] font-bold">
          나와 비슷한 체형의 스냅
          <span className="ml-1 text-ms-gray-500">({snaps.length})</span>
        </h2>
        <span className="rounded-[3px] border border-dashed border-ms-gray-300 px-[5px] py-[2px] text-[9px] font-bold text-ms-gray-500">
          매칭 미연결
        </span>
      </div>

      <div className="mt-4 grid grid-cols-5 gap-3">
        {snaps.map((snap) => {
          const user = usersById[snap.userId];
          return (
            <figure key={snap.snapId}>
              <div className="relative aspect-[3/4] overflow-hidden rounded-md bg-ms-gray-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl(snap.images[0])}
                  alt=""
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
                <span className="absolute bottom-1 left-1 rounded-[3px] bg-black/60 px-[5px] py-[2px] text-[10px] font-bold text-white">
                  {snap.size}
                </span>
              </div>
              <figcaption className="mt-[6px]">
                {user && (
                  <p className="text-[11px] font-bold">
                    {user.height}cm · {user.weight}kg
                  </p>
                )}
                <p className="mt-[2px] line-clamp-2 text-[11px] leading-[1.4] text-ms-gray-500">
                  {snap.comment}
                </p>
              </figcaption>
            </figure>
          );
        })}
      </div>
    </section>
  );
}
