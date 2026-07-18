import productsJson from "../../mock/products.json";
import reviewsJson from "../../mock/reviews.json";
import snapsJson from "../../mock/snaps.json";
import usersJson from "../../mock/users.json";
import categoriesJson from "../../mock/categories.json";
import trendsJson from "../../mock/trends.json";

import type { Categories, Product, Review, Snap, User } from "./types";
import type { Trend } from "./trend";

export const products = productsJson as unknown as Product[];
export const reviews = reviewsJson as unknown as Review[];
export const snaps = snapsJson as unknown as Snap[];
export const users = usersJson as unknown as User[];
export const categories = categoriesJson as unknown as Categories;
export const trends = trendsJson as unknown as Trend[];

/** mock의 thumbnail은 CDN 상대경로다. */
export const CDN = "https://image.msscdn.net";

export function imageUrl(path: string): string {
  return path.startsWith("http") ? path : CDN + path;
}

export function getProduct(productId: number): Product | undefined {
  return products.find((p) => p.productId === productId);
}

export function getUser(userId: string): User | undefined {
  return users.find((u) => u.userId === userId);
}

/**
 * 색상 변형 리뷰는 제외한다 — 리뷰 API가 섞어서 반환하기 때문(657건 중 190건).
 */
export function reviewsFor(productId: number): Review[] {
  return reviews.filter((r) => r.productId === productId && !r.isColorVariant);
}

export function snapsFor(productId: number): Snap[] {
  return snaps.filter((s) => s.productId === productId && !s.isColorVariant);
}

export function formatPrice(won: number): string {
  return won.toLocaleString("ko-KR");
}
