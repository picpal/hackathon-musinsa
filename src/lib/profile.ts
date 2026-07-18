"use client";

import type { BottomFitPreference, FitProfile, TopFitPreference } from "./types";

/** 백엔드·로그인 없음. Fit 프로필은 localStorage에만 산다 — CLAUDE.md §데이터. */
const KEY = "personalfit.profile";

export function loadProfile(): FitProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? migrate(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/**
 * 구버전 프로필 마이그레이션. 선호핏이 단일 "over"이던 시절 값을
 * 현행 체계(상의 overfit / 하의 wide)로 옮긴다 — 의미가 같은 번역이지 날조가 아니다.
 * 알 수 없는 값은 regular로 둔다 (합성 선호핏의 무신호 기본값과 같은 규약).
 */
function migrate(p: FitProfile): FitProfile {
  const top = (["slim", "regular", "overfit"] as const).includes(p.preference?.top)
    ? p.preference.top
    : ((p.preference?.top as string) === "over" ? "overfit" : "regular") as TopFitPreference;
  const bottom = (["slim", "regular", "wide"] as const).includes(p.preference?.bottom)
    ? p.preference.bottom
    : ((p.preference?.bottom as string) === "over" ? "wide" : "regular") as BottomFitPreference;
  return { ...p, preference: { top, bottom } };
}

export function saveProfile(profile: FitProfile): void {
  window.localStorage.setItem(KEY, JSON.stringify(profile));
}

export function clearProfile(): void {
  window.localStorage.removeItem(KEY);
}
