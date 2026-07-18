import { imageUrl } from "@/lib/data";
import type { Review, User } from "@/lib/types";

/** 리뷰 텍스트·착용샷·사이즈 평가·리뷰어 키·몸무게는 전부 실데이터다. */
export default function ReviewList({
  reviews,
  usersById,
  total,
}: {
  reviews: Review[];
  usersById: Record<string, User>;
  total: number;
}) {
  return (
    <section className="mt-14 border-t border-ms-line pt-10">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[18px] font-bold">
          후기<span className="ml-1 text-ms-gray-500">({total})</span>
        </h2>
        <span className="text-[12px] text-ms-gray-700 underline">전체보기</span>
      </div>

      <div className="mt-4 flex flex-col divide-y divide-ms-line">
        {reviews.map((review) => {
          const user = usersById[review.userId];
          return (
            <article key={review.reviewId} className="py-4 first:pt-0">
              <div className="flex items-center gap-[6px]">
                <Stars grade={review.grade} />
                {user && (
                  <span className="text-[11px] text-ms-gray-500">
                    {user.height}cm · {user.weight}kg
                  </span>
                )}
                <span className="text-[11px] text-ms-gray-500">· {review.size} 구매</span>
              </div>

              <div className="mt-2 flex flex-wrap gap-1">
                <Chip label="사이즈" value={review.fit.size} />
                <Chip label="신축성" value={review.fit.stretch} />
                <Chip label="퀄리티" value={review.fit.quality} />
              </div>

              <p className="mt-2 line-clamp-3 whitespace-pre-line text-[13px] leading-[1.55] text-ms-gray-900">
                {review.content}
              </p>

              {review.images.length > 0 && (
                <div className="mt-2 flex gap-[6px]">
                  {review.images.slice(0, 3).map((src) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={src}
                      src={imageUrl(src)}
                      alt=""
                      className="h-[72px] w-[72px] rounded-md object-cover"
                      loading="lazy"
                    />
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function Chip({ label, value }: { label: string; value: string }) {
  return (
    <span className="rounded-[3px] bg-ms-gray-100 px-[6px] py-[3px] text-[10px] text-ms-gray-700">
      {label} <b className="text-ms-gray-900">{value}</b>
    </span>
  );
}

function Stars({ grade }: { grade: number }) {
  return (
    <span className="flex gap-[1px]">
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} width="11" height="11" viewBox="0 0 24 24" fill={n <= grade ? "#000" : "#ddd"}>
          <path d="m12 3 2.7 5.9 6.3.7-4.7 4.3 1.3 6.3L12 17l-5.6 3.2 1.3-6.3L3 9.6l6.3-.7L12 3Z" />
        </svg>
      ))}
    </span>
  );
}
