"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { loadProfile } from "@/lib/profile";
import type { FitProfile } from "@/lib/types";

export type FitAxis = { key: string; label: string };

/**
 * PRD §7.4 — 추천 배지 → 부위별 예상 핏 → AI 설명.
 *
 * ⚠️ 지금은 껍데기다. 핏 수치·추천 사이즈·AI 설명 전부 하드코딩된 가짜값이고
 * 사이즈를 바꿔도 갱신되지 않는다. 엔진(`/api/fit-recommend`)은 아직 없다.
 *
 * 붙일 때의 계약 — CLAUDE.md §API 계약:
 *   - 진입 시 전 사이즈를 규칙 계산으로 스캔해 추천 배지 1개 선정 (LLM 없음)
 *   - 사이즈 클릭마다 선택된 사이즈만 재계산 + Claude 설명, 디바운스 300ms
 */
export default function PersonalFitSection({
  sizes,
  axes,
}: {
  sizes: string[];
  axes: FitAxis[];
}) {
  const [profile, setProfile] = useState<FitProfile | null>(null);
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    setProfile(loadProfile());
    setReady(true);
  }, []);

  // 가짜 추천 사이즈: 가운데 사이즈를 집는다. 엔진 붙으면 전 사이즈 스캔 결과로 대체.
  const recommended = sizes[Math.floor(sizes.length / 2)];
  const size = selected ?? recommended;

  // 아래 막대에 실제로 그려지는 가짜값들. 배지 문구가 막대와 어긋나지 않게 여기서 센다.
  const shown = axes.map((_, i) => STUB_FITS[i % STUB_FITS.length]);
  const inRange = shown.filter((s) => s.tone !== "tight").length;

  if (!ready) return <div className="mt-5 h-[300px] rounded-[4px] bg-ms-gray-100" />;
  if (!profile) return <NoProfile />;

  return (
    <section className="mt-5 rounded-[4px] border border-ms-line p-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-[6px] text-[14px] font-bold">
          게스트님의 예상 핏
          <span className="rounded-[3px] bg-ms-black px-[5px] py-[2px] text-[9px] font-bold text-white">
            PERSONAL FIT
          </span>
        </h2>
        <StubBadge />
      </div>

      <div className="mt-3 flex items-center gap-2 rounded-lg bg-ms-gray-100 px-3 py-3">
        <span className="text-[11px] text-ms-gray-700">추천 사이즈</span>
        <span className="rounded-[4px] bg-ms-black px-2 py-[3px] text-[13px] font-bold text-white">
          {recommended}
        </span>
        <span className="text-[11px] text-ms-gray-500">
          {axes.length}곳 중 {inRange}곳이 여유 범위에 들어와요
        </span>
      </div>

      <div className="mt-4">
        <p className="text-[12px] font-bold text-ms-gray-700">사이즈를 눌러보세요</p>
        <div className="mt-2 flex gap-2">
          {sizes.map((s) => (
            <button
              key={s}
              onClick={() => setSelected(s)}
              className={`h-[42px] min-w-[52px] flex-1 rounded-md border text-[14px] font-bold transition-colors ${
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
        {axes.map((axis, i) => (
          <FitBar key={axis.key} label={axis.label} stub={shown[i]} />
        ))}
      </div>

      <div className="mt-5 rounded-lg bg-ms-gray-100 p-3">
        <div className="flex items-center gap-[5px]">
          <span className="rounded-full bg-ms-black px-[6px] py-[2px] text-[9px] font-bold text-white">
            AI
          </span>
          <span className="text-[11px] font-bold text-ms-gray-700">이렇게 입혀져요</span>
        </div>
        <p className="mt-2 text-[13px] leading-[1.6] text-ms-gray-500">
          Claude 자연어 설명이 들어갈 자리입니다. 아직 연결되지 않았습니다.
        </p>
      </div>
    </section>
  );
}

/** 가짜 핏 값. 엔진 붙으면 (상품 실측 환산 − 내 치수)로 대체된다. */
const STUB_FITS = [
  { verdict: "약간 여유", tone: "loose" as const, ease: "+3.2cm", pos: 68 },
  { verdict: "잘 맞음", tone: "good" as const, ease: "+1.1cm", pos: 50 },
  { verdict: "여유", tone: "loose" as const, ease: "+5.4cm", pos: 78 },
  { verdict: "약간 낌", tone: "tight" as const, ease: "−0.8cm", pos: 26 },
];

function FitBar({
  label,
  stub,
}: {
  label: string;
  stub: (typeof STUB_FITS)[number];
}) {
  const color =
    stub.tone === "tight"
      ? "bg-fit-tight"
      : stub.tone === "good"
        ? "bg-fit-good"
        : "bg-fit-loose";

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-[13px] font-bold">{label}</span>
        <span className="flex items-baseline gap-[6px]">
          <span className="text-[11px] text-ms-gray-500">{stub.ease}</span>
          <span className="text-[12px] font-bold">{stub.verdict}</span>
        </span>
      </div>
      <div className="relative mt-[6px] h-[5px] rounded-full bg-ms-gray-100">
        <div
          className={`absolute top-1/2 h-[11px] w-[11px] -translate-x-1/2 -translate-y-1/2 rounded-full ${color}`}
          style={{ left: `${stub.pos}%` }}
        />
      </div>
      <div className="mt-[3px] flex justify-between text-[10px] text-ms-gray-300">
        <span>낌</span>
        <span>여유</span>
      </div>
    </div>
  );
}

/** 이 섹션이 아직 가짜라는 걸 화면에서 숨기지 않는다. */
function StubBadge() {
  return (
    <span className="rounded-[3px] border border-dashed border-ms-gray-300 px-[5px] py-[2px] text-[9px] font-bold text-ms-gray-500">
      UI 전용 · 엔진 미연결
    </span>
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
