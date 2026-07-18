import { NextResponse } from "next/server";
import { getProduct, imageUrl, reviewsFor, snapsFor, users } from "@/lib/data";

const AXES = ["shoulder", "chest", "waist", "hip"] as const;
type Axis = (typeof AXES)[number];

/**
 * PRD §8.2 (2026-07-18 확정). LLM 없음 — 순수 코드.
 *  후보 = 해당 상품 리뷰어(색상 변형 제외, 중복 제거)
 *  4축 min-max 정규화(424명 풀 기준) → 유클리드 d → 유사도 1/(1+d)
 *  해당 카테고리 선호핏 같으면 +0.3 (거리 아니라 유사도에 더한다)
 *  스냅 보유 유저를 먼저 채우고 부족분은 리뷰 텍스트 카드로 채우되, 후보 풀이 5명 미만이면 그보다 적게 반환한다.
 */
export async function POST(req: Request) {
  let payload: {
    productId?: number;
    body?: Partial<Record<Axis, number>>;
    preference?: { top: string; bottom: string };
  };
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const product = getProduct(Number(payload.productId));
  if (!product) return NextResponse.json({ error: "unknown productId" }, { status: 404 });
  const { body, preference } = payload;
  if (!body || AXES.some((a) => typeof body[a] !== "number") || !preference) {
    return NextResponse.json({ error: "body(4축)/preference required" }, { status: 400 });
  }

  // 정규화 기준은 424명 전체 풀 — PRD §8.2
  const range = Object.fromEntries(
    AXES.map((a) => {
      const vals = users.map((u) => u.body[a]);
      return [a, { min: Math.min(...vals), max: Math.max(...vals) }];
    }),
  ) as Record<Axis, { min: number; max: number }>;
  const norm = (a: Axis, v: number) => (v - range[a].min) / (range[a].max - range[a].min || 1);
  const myVec = AXES.map((a) => norm(a, body[a] as number));

  const cat = product.category.code;
  const myPref = preference[cat];

  const productSnaps = snapsFor(product.productId);
  const snapByUser = new Map<string, (typeof productSnaps)[number]>();
  for (const s of productSnaps) if (!snapByUser.has(s.userId)) snapByUser.set(s.userId, s);

  const productReviews = reviewsFor(product.productId);
  const reviewByUser = new Map<string, (typeof productReviews)[number]>();
  for (const r of productReviews) if (!reviewByUser.has(r.userId)) reviewByUser.set(r.userId, r);

  const usersById = new Map(users.map((u) => [u.userId, u]));
  const candidateIds = [...new Set(productReviews.map((r) => r.userId))];

  const scored = candidateIds
    .map((id) => {
      const u = usersById.get(id);
      if (!u) return null;
      const d = Math.sqrt(
        AXES.reduce((acc, a, i) => acc + (norm(a, u.body[a]) - myVec[i]) ** 2, 0),
      );
      let score = 1 / (1 + d);
      if (u.fitPreference[cat] === myPref) score += 0.3;
      return { u, score };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.score - a.score);

  // 스냅 보유 유저 우선, 부족분은 리뷰 카드로 — PRD §8.2 Top5 폴백
  const withSnap = scored.filter((x) => snapByUser.has(x.u.userId));
  const withoutSnap = scored.filter((x) => !snapByUser.has(x.u.userId));
  const top = [...withSnap, ...withoutSnap].slice(0, 5);
  top.sort((a, b) => b.score - a.score);

  const items = top.map(({ u, score }) => {
    const snap = snapByUser.get(u.userId);
    const review = reviewByUser.get(u.userId)!; // 후보는 전원 리뷰어라 항상 존재
    return {
      userId: u.userId,
      height: u.height,
      weight: u.weight,
      similarity: Math.round(score * 100) / 100,
      size: snap?.size ?? review.size ?? null,
      card: snap
        ? { type: "snap" as const, image: imageUrl(snap.images[0]), comment: snap.comment }
        : { type: "review" as const, text: review.content },
    };
  });

  return NextResponse.json({ users: items });
}
