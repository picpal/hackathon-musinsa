import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";

/**
 * PRD §7.2 — 부위별 측정법 + 같은 부위 2회 측정 유도.
 *
 * PRD §7.3은 "필수 입력 네 부위"였지만 허벅지를 더해 다섯으로 간다.
 * 근거: categories.json의 bottom bodyAxes에 thigh가 있고(weight 0.2) 상품 상세가
 * 이미 허벅지단면을 핏 축으로 보여준다. 안 받으면 엔진이 쓸 값이 없다.
 */
const PARTS = [
  {
    key: "shoulder",
    label: "어깨",
    image: "/measurement/shoulder_measurement.png",
    how: "어깨뼈 끝에서 반대쪽 끝까지, 등 뒤로 일직선으로 잽니다.",
    tip: "줄자가 목 쪽으로 말려 올라가지 않게 하세요.",
  },
  {
    key: "chest",
    label: "가슴",
    image: "/measurement/chest_measurement.png",
    how: "겨드랑이 바로 아래를 지나 가슴의 가장 넓은 지점을 한 바퀴 둘러 잽니다.",
    tip: "숨을 편하게 내쉰 상태로 재세요.",
  },
  {
    key: "waist",
    label: "허리",
    image: "/measurement/waist_measurement.png",
    how: "배꼽 위, 몸통에서 가장 잘록한 지점을 한 바퀴 둘러 잽니다.",
    tip: "배에 힘을 주지 마세요. 줄자는 바닥과 평행하게.",
  },
  {
    key: "hip",
    label: "엉덩이",
    image: "/measurement/hip_measurement.png",
    how: "엉덩이의 가장 튀어나온 지점을 한 바퀴 둘러 잽니다.",
    tip: "옆에서 봤을 때 줄자가 처지지 않게 하세요.",
  },
  {
    key: "thigh",
    label: "허벅지",
    image: "/measurement/thigh_measurement.png",
    how: "허벅지에서 가장 굵은 지점, 사타구니 바로 아래를 한 바퀴 둘러 잽니다.",
    tip: "한쪽 다리에 체중을 싣지 말고 양발을 나란히 두세요.",
  },
];

export default function MeasureGuidePage() {
  return (
    <>
      <SiteHeader />

      <main className="ms-container pt-12">
        <div className="mx-auto max-w-[860px]">
          <p className="text-[12px] font-bold tracking-wide text-ms-gray-500">
            STEP 1 — 다섯 부위만
          </p>
          <h1 className="mt-3 text-[34px] font-extrabold leading-[1.25]">
            줄자 하나면 2분이면 끝나요
          </h1>
          <p className="mt-3 text-[15px] leading-[1.6] text-ms-gray-700">
            어깨·가슴·허리·엉덩이·허벅지. 이 다섯 개면 상품마다 어디가 끼고 어디가 남는지
            계산할 수 있어요.
          </p>

          <div className="mt-8 grid grid-cols-2 gap-4">
            {/* PRD §7.2 — 오차 최소화 장치 */}
            <div className="flex gap-3 rounded-[6px] bg-ms-gray-100 p-5">
              <span className="text-[18px]">🔁</span>
              <p className="text-[13px] leading-[1.6] text-ms-gray-900">
                <b>같은 부위를 두 번 재주세요.</b>
                <br />
                <span className="text-ms-gray-700">
                  두 값이 크게 차이 나면 다시 재라고 알려드려요. 측정 오차가 곧 추천 오차가
                  됩니다.
                </span>
              </p>
            </div>

            {/* QR은 폰을 향한다 — 지금 보고 있는 PC가 아니라. */}
            <div className="flex gap-3 rounded-[6px] bg-ms-gray-100 p-5">
              <QrArt />
              <p className="text-[13px] leading-[1.6] text-ms-gray-900">
                <b>폰으로 보면서 재면 편해요.</b>
                <br />
                <span className="text-ms-gray-700">
                  QR을 찍으면 이 가이드가 폰에서 열려요. 매장 QR도 같은 화면입니다.
                </span>
              </p>
            </div>
          </div>

          <p className="mt-14 text-[12px] font-bold tracking-wide text-ms-gray-500">
            STEP 2 — 부위별 측정법
          </p>

          <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-10">
            {PARTS.map((part, i) => (
              <article key={part.key}>
                <div className="flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ms-black text-[11px] font-bold text-white">
                    {i + 1}
                  </span>
                  <h2 className="text-[16px] font-bold">{part.label}</h2>
                </div>
                <MeasureImage src={part.image} label={part.label} />
                <p className="mt-3 text-[13px] leading-[1.6] text-ms-gray-900">{part.how}</p>
                <p className="mt-1 text-[12px] leading-[1.5] text-ms-gray-500">
                  Tip. {part.tip}
                </p>
              </article>
            ))}
          </div>

          <div className="mt-14 flex justify-center">
            <Link
              href="/fit-input"
              className="flex h-[52px] items-center rounded-[4px] bg-ms-black px-10 text-[15px] font-bold text-white"
            >
              다 쟀어요, 입력하러 가기
            </Link>
          </div>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}

/** 측정 가이드 이미지 (public/measurement/). 원본이 1024 정사각이라 비율을 그대로 쓴다. */
function MeasureImage({ src, label }: { src: string; label: string }) {
  return (
    <div className="mt-3 aspect-square w-full overflow-hidden rounded-[6px] bg-ms-gray-100">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={`${label} 측정법`}
        className="h-full w-full object-cover"
        loading="lazy"
      />
    </div>
  );
}

function QrArt() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="shrink-0">
      <path d="M4 4h6v6H4V4Zm0 10h6v6H4v-6ZM14 4h6v6h-6V4Z" stroke="#1a1a1a" strokeWidth="1.6" />
      <path d="M14 14h2v2h-2v-2Zm4 4h2v2h-2v-2Zm-4 0h2v2h-2v-2Zm4-4h2v2h-2v-2Z" fill="#1a1a1a" />
    </svg>
  );
}
