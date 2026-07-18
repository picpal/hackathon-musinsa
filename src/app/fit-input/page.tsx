"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { loadProfile, saveProfile } from "@/lib/profile";
import type { BottomFitPreference, TopFitPreference } from "@/lib/types";

/**
 * 필수 5부위 — PRD §7.3 (2026-07-18 확정).
 * 하의 핏 축에 thigh가 있어서(categories.json, weight 0.2) 안 받으면 엔진이 쓸 값이 없다.
 */
const PARTS = [
  { key: "shoulder", label: "어깨너비", hint: "어깨뼈 끝 → 끝" },
  { key: "chest", label: "가슴둘레", hint: "가슴 가장 넓은 곳 한 바퀴" },
  { key: "waist", label: "허리둘레", hint: "가장 잘록한 곳 한 바퀴" },
  { key: "hip", label: "엉덩이둘레", hint: "가장 튀어나온 곳 한 바퀴" },
  { key: "thigh", label: "허벅지둘레", hint: "가장 굵은 곳 한 바퀴" },
] as const;

type PartKey = (typeof PARTS)[number]["key"];

/**
 * 선호핏은 상·하의가 다른 값 체계다 — PRD §7.3.
 * 값은 categories.json fitPreferenceEase 키와 1:1이라 엔진에 그대로 들어간다.
 */
const TOP_PREFS: { value: TopFitPreference; label: string; desc: string }[] = [
  { value: "slim", label: "슬림", desc: "몸에 붙게" },
  { value: "regular", label: "정핏", desc: "적당하게" },
  { value: "overfit", label: "오버핏", desc: "넉넉하게" },
];

const BOTTOM_PREFS: { value: BottomFitPreference; label: string; desc: string }[] = [
  { value: "slim", label: "슬림", desc: "다리에 붙게" },
  { value: "regular", label: "정핏", desc: "적당하게" },
  { value: "wide", label: "와이드", desc: "통 넓게" },
];

/**
 * 이상값 범위. ⚠️ 근거 없는 임시값이다 — 실제 기준은 확정 전.
 * PRD §7.3의 "키·몸무게 대비 비정상 값 재측정 요구"를 UI로만 자리잡아 둔 것.
 */
const PLAUSIBLE: Record<PartKey, [number, number]> = {
  shoulder: [33, 60],
  chest: [65, 140],
  waist: [50, 130],
  hip: [70, 140],
  thigh: [35, 85],
};

export default function FitInputPage() {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>({});
  const [topPref, setTopPref] = useState<TopFitPreference>("regular");
  const [bottomPref, setBottomPref] = useState<BottomFitPreference>("regular");
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    const saved = loadProfile();
    if (!saved) return;
    setValues({
      shoulder: String(saved.shoulder),
      chest: String(saved.chest),
      waist: String(saved.waist),
      hip: String(saved.hip),
      // 허벅지가 없던 시절 프로필이면 빈 칸으로 두고 다시 받는다. 0으로 채우지 않는다.
      thigh: saved.thigh ? String(saved.thigh) : "",
      height: String(saved.height),
      weight: String(saved.weight),
    });
    setTopPref(saved.preference.top);
    setBottomPref(saved.preference.bottom);
  }, []);

  const set = (key: string, v: string) => setValues((prev) => ({ ...prev, [key]: v }));

  const outliers = PARTS.filter(({ key }) => {
    const n = Number(values[key]);
    if (!values[key] || Number.isNaN(n)) return false;
    const [lo, hi] = PLAUSIBLE[key];
    return n < lo || n > hi;
  });

  const filled =
    PARTS.every(({ key }) => Number(values[key]) > 0) &&
    Number(values.height) > 0 &&
    Number(values.weight) > 0;

  const canSubmit = filled && outliers.length === 0;

  const submit = () => {
    setTouched(true);
    if (!canSubmit) return;
    saveProfile({
      shoulder: Number(values.shoulder),
      chest: Number(values.chest),
      waist: Number(values.waist),
      hip: Number(values.hip),
      thigh: Number(values.thigh),
      height: Number(values.height),
      weight: Number(values.weight),
      preference: { top: topPref, bottom: bottomPref },
      updatedAt: new Date().toISOString(),
    });
    router.push("/profile");
  };

  return (
    <>
      <SiteHeader />

      <main className="ms-container pt-12">
        <div className="mx-auto max-w-[560px] pb-20">
          <h1 className="text-[28px] font-extrabold leading-[1.35]">
            다섯 부위만 알려주세요
          </h1>
          <p className="mt-2 text-[14px] text-ms-gray-700">
            언제든 마이에서 고칠 수 있어요.
          </p>

          <section className="mt-8 grid grid-cols-2 gap-4">
          {PARTS.map(({ key, label, hint }) => {
            const bad = outliers.some((o) => o.key === key);
            return (
              <Field
                key={key}
                label={label}
                hint={hint}
                unit="cm"
                value={values[key] ?? ""}
                onChange={(v) => set(key, v)}
                error={bad ? "다시 한번 재주세요. 값이 범위를 벗어났어요." : undefined}
              />
            );
          })}
        </section>

          <section className="mt-5 grid grid-cols-2 gap-4 border-t border-ms-line pt-6">
            <Field
              label="키"
              unit="cm"
              value={values.height ?? ""}
              onChange={(v) => set("height", v)}
            />
            <Field
              label="몸무게"
              unit="kg"
              value={values.weight ?? ""}
              onChange={(v) => set("weight", v)}
            />
          </section>

          <section className="mt-6 border-t border-ms-line pt-6">
            <h2 className="text-[15px] font-bold">어떤 핏을 좋아하세요?</h2>
            <PrefPicker
              group="상의"
              options={TOP_PREFS}
              selected={topPref}
              onSelect={setTopPref}
            />
            <PrefPicker
              group="하의"
              options={BOTTOM_PREFS}
              selected={bottomPref}
              onSelect={setBottomPref}
            />
          </section>

          {touched && !filled && (
            <p className="mt-4 text-[12px] text-ms-red">모든 칸을 채워주세요.</p>
          )}

          <button
            onClick={submit}
            className={`mt-8 flex h-[52px] w-full items-center justify-center rounded-[4px] text-[15px] font-bold ${
              canSubmit ? "bg-ms-black text-white" : "bg-ms-gray-300 text-white"
            }`}
          >
            저장하기
          </button>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}

function PrefPicker<T extends string>({
  group,
  options,
  selected,
  onSelect,
}: {
  group: string;
  options: { value: T; label: string; desc: string }[];
  selected: T;
  onSelect: (v: T) => void;
}) {
  return (
    <div className="mt-3">
      <p className="text-[12px] font-bold text-ms-gray-500">{group}</p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {options.map((p) => (
          <button
            key={p.value}
            onClick={() => onSelect(p.value)}
            className={`flex flex-col items-center gap-[2px] rounded-[4px] border py-4 ${
              selected === p.value
                ? "border-ms-black bg-ms-black text-white"
                : "border-ms-gray-300 bg-white text-ms-gray-900 hover:border-ms-gray-500"
            }`}
          >
            <span className="text-[14px] font-bold">{p.label}</span>
            <span
              className={`text-[11px] ${
                selected === p.value ? "text-white/60" : "text-ms-gray-500"
              }`}
            >
              {p.desc}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Field({
  label,
  hint,
  unit,
  value,
  onChange,
  error,
}: {
  label: string;
  hint?: string;
  unit: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
}) {
  return (
    <div>
      <div className="flex items-baseline gap-2">
        <label className="text-[14px] font-bold">{label}</label>
        {hint && <span className="text-[11px] text-ms-gray-500">{hint}</span>}
      </div>
      <div
        className={`mt-[6px] flex h-[46px] items-center rounded-[4px] border px-3 focus-within:border-ms-black ${
          error ? "border-ms-red" : "border-ms-gray-300"
        }`}
      >
        <input
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="0"
          className="w-full bg-transparent text-[15px] outline-none placeholder:text-ms-gray-300"
        />
        <span className="text-[13px] text-ms-gray-500">{unit}</span>
      </div>
      {error && <p className="mt-1 text-[11px] text-ms-red">{error}</p>}
    </div>
  );
}
