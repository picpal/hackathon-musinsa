"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { loadProfile } from "@/lib/profile";
import type { FitProfile } from "@/lib/types";

const PREF_LABEL: Record<string, string> = {
  slim: "슬림",
  regular: "정핏",
  overfit: "오버핏",
  wide: "와이드",
};

const PARTS: { key: keyof FitProfile; label: string }[] = [
  { key: "shoulder", label: "어깨너비" },
  { key: "chest", label: "가슴둘레" },
  { key: "waist", label: "허리둘레" },
  { key: "hip", label: "엉덩이둘레" },
  { key: "thigh", label: "허벅지둘레" },
];

export default function ProfilePage() {
  const [profile, setProfile] = useState<FitProfile | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setProfile(loadProfile());
    setReady(true);
  }, []);

  return (
    <>
      <SiteHeader />

      <main className="ms-container pt-12">
        <div className="mx-auto max-w-[860px] pb-10">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-ms-gray-100 text-[24px]">
              🙂
            </div>
            <div>
              {/* CLAUDE.md §4 — "체형 측정/분석"이 아니라 "OO님의 Fit 정보" */}
              <p className="text-[20px] font-bold">게스트님</p>
              <p className="mt-[2px] text-[13px] text-ms-gray-500">
                {profile ? "Fit 정보가 저장돼 있어요" : "아직 Fit 정보가 없어요"}
              </p>
            </div>
          </div>

          <section className="mt-10 border-t border-ms-line pt-8">
            <div className="flex items-baseline justify-between">
              <h1 className="text-[18px] font-bold">게스트님의 Fit 정보</h1>
              {profile && (
                <Link
                  href="/fit-input"
                  className="text-[13px] text-ms-gray-700 underline hover:text-ms-black"
                >
                  수정
                </Link>
              )}
            </div>

            {!ready ? null : profile ? (
              <>
                <div className="mt-5 grid grid-cols-5 gap-3">
                  {PARTS.map(({ key, label }) => (
                    <Stat
                      key={key}
                      label={label}
                      value={profile[key] ? String(profile[key]) : "—"}
                      unit="cm"
                    />
                  ))}
                </div>

                <div className="mt-3 grid grid-cols-4 gap-3">
                  <Stat label="키" value={String(profile.height)} unit="cm" />
                  <Stat label="몸무게" value={String(profile.weight)} unit="kg" />
                  <div className="col-span-2 flex items-center justify-between rounded-[4px] bg-ms-gray-100 px-4 py-4">
                    <p className="text-[12px] text-ms-gray-500">선호하는 핏</p>
                    <p className="text-[16px] font-bold">
                      상의 {PREF_LABEL[profile.preference.top] ?? profile.preference.top}
                      <span className="mx-2 font-normal text-ms-gray-300">·</span>
                      하의 {PREF_LABEL[profile.preference.bottom] ?? profile.preference.bottom}
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-[12px] text-ms-gray-500">
                  이 정보는 이 브라우저에만 저장됩니다. 로그인·서버 전송 없음.
                </p>
              </>
            ) : (
              <EmptyState />
            )}
          </section>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="rounded-[4px] bg-ms-gray-100 px-4 py-4">
      <p className="text-[12px] text-ms-gray-500">{label}</p>
      <p className="mt-1 text-[22px] font-bold">
        {value}
        <span className="ml-[2px] text-[13px] font-normal text-ms-gray-500">{unit}</span>
      </p>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="mt-5 flex flex-col items-center rounded-[6px] bg-ms-gray-100 px-4 py-14">
      <p className="text-[15px] text-ms-gray-700">
        다섯 부위만 재면 상품마다 예상 핏을 알려드려요
      </p>
      <Link
        href="/measure-guide"
        className="mt-4 flex h-[46px] items-center rounded-[4px] bg-ms-black px-6 text-[14px] font-bold text-white"
      >
        Fit 정보 만들기
      </Link>
    </div>
  );
}
