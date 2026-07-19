"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { loadProfile } from "@/lib/profile";
import type { FitProfile } from "@/lib/types";
import type { AxisResult, SizeResult } from "@/lib/engine";

type BadgeData = {
  mode: "badge";
  recommended: string;
  noneWearable: boolean;
  sizes: SizeResult[];
};

const VERDICT_TEXT: Record<AxisResult["verdict"], string> = {
  small: "작아요",
  slim: "슬림하게",
  fit: "딱 맞아요",
  loose: "여유 있어요",
  big: "커요",
  missing: "측정값 없음",
};

function bodyOf(p: FitProfile) {
  return { shoulder: p.shoulder, chest: p.chest, waist: p.waist, hip: p.hip, thigh: p.thigh };
}

/**
 * PRD §7.4 — 추천 배지 → 부위별 예상 핏 → AI 설명.
 * 배지 모드 1회로 전 사이즈 rule을 캐시한다 → 사이즈 클릭 시 막대는 즉시,
 * LLM 문장만 디바운스 300ms + 시퀀스 토큰(늦게 온 이전 응답은 버린다) — PRD §8.1.
 */
export default function PersonalFitSection({
  productId,
  sizes,
  trendSlot,
}: {
  productId: number;
  sizes: string[];
  /** PRD §7.4 배치 순서 2번 — 추천 배지 바로 아래·부위별 막대 위. 매칭 없으면 undefined. */
  trendSlot?: React.ReactNode;
}) {
  const [profile, setProfile] = useState<FitProfile | null>(null);
  const [ready, setReady] = useState(false);
  const [badge, setBadge] = useState<BadgeData | null>(null);
  const [badgeFailed, setBadgeFailed] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [aiText, setAiText] = useState<string | null>(null);
  const [aiState, setAiState] = useState<"idle" | "loading" | "done" | "failed">("idle");
  const seqRef = useRef(0);

  useEffect(() => {
    setProfile(loadProfile());
    setReady(true);
  }, []);

  // 진입 시 1회 — 배지 모드 (전 사이즈 rule, LLM 없음)
  useEffect(() => {
    if (!profile) return;
    fetch("/api/fit-recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, body: bodyOf(profile), preference: profile.preference }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setBadge)
      .catch(() => setBadgeFailed(true));
  }, [profile, productId]);

  const size = selected ?? badge?.recommended ?? null;

  // 사이즈 확정·변경마다 — 설명 모드 (LLM 문장만 갱신하면 된다. 막대는 배지 캐시로 즉시)
  useEffect(() => {
    if (!profile || !size) return;
    const seq = ++seqRef.current;
    setAiState("loading");
    const timer = setTimeout(() => {
      fetch("/api/fit-recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          size,
          body: bodyOf(profile),
          preference: profile.preference,
        }),
      })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((data) => {
          if (seqRef.current !== seq) return; // 최신 요청의 응답만 반영
          if (data.aiText) {
            setAiText(data.aiText);
            setAiState("done");
          } else {
            setAiState("failed"); // LLM 실패 → rule 판정만. 문장을 지어내지 않는다.
          }
        })
        .catch(() => {
          if (seqRef.current === seq) setAiState("failed");
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [profile, size, productId]);

  if (!ready) return <div className="mt-5 h-[300px] rounded-[4px] bg-ms-gray-100" />;
  if (!profile) return <NoProfile />;
  if (badgeFailed)
    return (
      <section className="mt-5 rounded-[4px] border border-ms-line p-4 text-[13px] text-ms-gray-500">
        핏 정보를 불러오지 못했어요. 새로고침해 주세요.
      </section>
    );
  if (!badge) return <div className="mt-5 h-[300px] animate-pulse rounded-[4px] bg-ms-gray-100" />;

  const current = badge.sizes.find((r) => r.size === size);
  const eased = current?.axes.filter((a) => a.ease !== null) ?? [];

  // 요약행("N곳 중 M곳…")은 선택 사이즈가 아니라 추천 사이즈 기준으로 계산한다 — PRD 정합성 가드
  const recommendedResult = badge.sizes.find((r) => r.size === badge.recommended);
  const recommendedEased = recommendedResult?.axes.filter((a) => a.ease !== null) ?? [];
  const recommendedInRange = recommendedEased.filter(
    (a) => a.verdict !== "small" && a.verdict !== "big",
  ).length;

  return (
    <section className="mt-5 rounded-[4px] border border-ms-line p-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-[6px] text-[14px] font-bold">
          게스트님의 예상 핏
          <span className="rounded-[3px] bg-ms-black px-[5px] py-[2px] text-[9px] font-bold text-white">
            PERSONAL FIT
          </span>
        </h2>
      </div>

      <div className="mt-3 flex items-center gap-2 rounded-lg bg-ms-gray-100 px-3 py-3">
        <span className="text-[11px] text-ms-gray-700">추천 사이즈</span>
        <span className="rounded-[4px] bg-ms-black px-2 py-[3px] text-[13px] font-bold text-white">
          {badge.recommended}
        </span>
        <span className="text-[11px] text-ms-gray-500">
          {badge.noneWearable
            ? "맞는 사이즈가 없을 수 있어요"
            : `${recommendedEased.length}곳 중 ${recommendedInRange}곳이 여유 범위에 들어와요`}
        </span>
      </div>

      {trendSlot}

      <div className="mt-4">
        <p className="text-[12px] font-bold text-ms-gray-700">사이즈를 눌러보세요</p>
        {/* 사이즈 수가 많은 상품(예: 하의 26~38)도 컬럼 안에서 줄바꿈되도록 auto-fit 그리드 */}
        <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(52px,1fr))] gap-2">
          {sizes.map((s) => (
            <button
              key={s}
              onClick={() => setSelected(s)}
              className={`h-[42px] rounded-md border text-[14px] font-bold transition-colors ${
                size === s
                  ? "border-ms-black bg-ms-black text-white"
                  : "border-ms-gray-300 bg-white text-ms-gray-900"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-[14px]">
        {current?.axes.map((axis) => <FitBar key={axis.key} axis={axis} />)}
      </div>

      <div className="mt-5 rounded-lg bg-ms-gray-100 p-3">
        <div className="flex items-center gap-[5px]">
          <span className="rounded-full bg-ms-black px-[6px] py-[2px] text-[9px] font-bold text-white">
            AI
          </span>
          <span className="text-[11px] font-bold text-ms-gray-700">이렇게 입혀져요</span>
        </div>
        <p className="mt-2 text-[13px] leading-[1.6] text-ms-gray-700">
          {aiState === "loading" && "핏 설명을 만드는 중…"}
          {aiState === "done" && aiText}
          {aiState === "failed" && (
            <span className="text-ms-gray-500">
              설명을 불러오지 못했어요. 위 수치 판정을 참고해 주세요.
            </span>
          )}
        </p>
      </div>
    </section>
  );
}

function FitBar({ axis }: { axis: AxisResult }) {
  if (axis.ease === null) {
    // 값 없는 축은 추정치로 채우지 않는다 — "측정값 없음"으로만 표시 (PRD §8.1)
    return (
      <div className="opacity-60">
        <div className="flex items-baseline justify-between">
          <span className="text-[13px] font-bold">{axis.label}</span>
          <span className="text-[12px] text-ms-gray-500">측정값 없음</span>
        </div>
      </div>
    );
  }

  const pos = Math.min(95, Math.max(5, ((axis.ease - axis.min) / (axis.max - axis.min || 1)) * 100));
  const color =
    axis.verdict === "small"
      ? "bg-fit-tight"
      : axis.verdict === "loose" || axis.verdict === "big"
        ? "bg-fit-loose"
        : "bg-fit-good";
  const sign = axis.ease >= 0 ? "+" : "−";

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-[13px] font-bold">{axis.label}</span>
        <span className="flex items-baseline gap-[6px]">
          <span className="text-[11px] text-ms-gray-500">
            {sign}
            {Math.abs(axis.ease).toFixed(1)}cm
          </span>
          <span className="text-[12px] font-bold">{VERDICT_TEXT[axis.verdict]}</span>
        </span>
      </div>
      <div className="relative mt-[6px] h-[5px] rounded-full bg-ms-gray-100">
        <div
          className={`absolute top-1/2 h-[11px] w-[11px] -translate-x-1/2 -translate-y-1/2 rounded-full ${color}`}
          style={{ left: `${pos}%` }}
        />
      </div>
      <div className="mt-[3px] flex justify-between text-[10px] text-ms-gray-300">
        <span>낌</span>
        <span>여유</span>
      </div>
    </div>
  );
}

function NoProfile() {
  return (
    <section className="mt-5 flex flex-col items-center rounded-[4px] bg-ms-gray-100 px-4 py-7">
      <p className="text-[14px] font-bold">이 옷이 나한테 어떻게 맞을까요?</p>
      <p className="mt-1 text-[12px] text-ms-gray-700">
        다섯 부위만 재면 부위별 예상 핏을 알려드려요
      </p>
      <Link
        href="/measure-guide"
        className="mt-3 flex h-[42px] items-center rounded-[4px] bg-ms-black px-5 text-[13px] font-bold text-white"
      >
        내 Fit 정보 만들기
      </Link>
    </section>
  );
}
