import Link from "next/link";

/**
 * 무신사 데스크탑 GNB. 스크린샷 레퍼런스로 재현했다 (실제 CSS를 가져온 게 아니다).
 * 실측: 상단 바 56px, 배경 #1A1B1F.
 */
const STORES = [
  "MUSINSA",
  "BEAUTY",
  "SPORTS",
  "OUTLET",
  "BOUTIQUE",
  "KICKS",
  "KIDS",
  "USED",
];

const TABS = [
  { label: "콘텐츠" },
  { label: "추천", active: true },
  { label: "랭킹" },
  { label: "세일" },
  { label: "발매" },
  { label: "SPA 위크", accent: "text-[#6a4dff]" },
  { label: "유즈드 매일 신상", accent: "text-ms-red" },
  { label: "오프라인 스토어", accent: "text-[#0080ff]" },
];

/**
 * `variant`
 *  - "full": 메인. GNB + 로고행 + 검색바 + 카테고리 탭.
 *  - "compact": 그 외. 실제 무신사 PDP엔 검색바·탭이 없고 GNB 56px만 있다.
 *    데모상으로도 중요하다 — 헤더가 184px을 먹으면 우측 레일의 구매 버튼이 화면 밖으로 밀린다.
 */
export default function SiteHeader({
  variant = "compact",
}: {
  variant?: "full" | "compact";
}) {
  return (
    <header className="sticky top-0 z-40 bg-ms-gnb">
      <div className="ms-container flex h-[56px] items-center">
        <button aria-label="전체 카테고리" className="mr-4 text-white">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M4 6h16M4 12h16M4 18h16" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
        <span className="mr-4 h-[14px] w-px bg-white/25" />

        <nav className="flex items-center gap-5">
          {STORES.map((store) => (
            <Link
              key={store}
              href="/"
              className={`text-[15px] font-bold tracking-tight ${
                store === "MUSINSA" ? "text-white" : "text-white/60 hover:text-white"
              }`}
            >
              {store}
            </Link>
          ))}
          <span className="h-[14px] w-px bg-white/25" />
          <span className="text-[15px] font-bold text-white/60">SNAP</span>
        </nav>

        <div className="ml-auto flex items-center gap-4 text-[13px] text-white/80">
          <span className="hover:text-white">오프라인 스토어</span>
          <span className="h-[12px] w-px bg-white/25" />
          <span className="flex items-center gap-1 hover:text-white">
            <SearchIcon /> 검색
          </span>
          <span className="flex items-center gap-1 hover:text-white">
            <HeartIcon /> 좋아요
          </span>
          {/* 모바일 하단 네비가 없으니 프로필 진입은 여기다. */}
          <Link href="/profile" className="flex items-center gap-1 hover:text-white">
            <UserIcon /> 마이
          </Link>
          <span className="flex items-center gap-1 hover:text-white">
            <BagIcon /> 장바구니
          </span>
          <span className="rounded-[3px] border border-white/40 px-2 py-[3px] text-[12px] text-white">
            로그인 / 회원가입
          </span>
        </div>
      </div>

      {variant === "full" && (
        <>
          <div className="ms-container flex h-[52px] items-center">
            <Link href="/" className="text-[22px] font-extrabold tracking-tight text-white">
              MUSINSA
            </Link>
          </div>

          <div className="ms-container pb-2">
            <div className="flex h-[38px] items-center justify-between rounded-[4px] bg-white/10 px-3">
              <span className="text-[13px] text-white/50">
                스윔웨어에도 툭, 서머 피케 티셔츠
              </span>
              <SearchIcon light />
            </div>
          </div>

          <nav className="ms-container flex items-end gap-5">
            {TABS.map((tab) => (
              <span
                key={tab.label}
                className={`cursor-pointer whitespace-nowrap pb-2 text-[14px] ${
                  tab.active
                    ? "border-b-2 border-white font-bold text-white"
                    : `${tab.accent ?? "text-white/70"} font-medium hover:text-white`
                }`}
              >
                {tab.label}
              </span>
            ))}
          </nav>
        </>
      )}
    </header>
  );
}

function SearchIcon({ light }: { light?: boolean }) {
  const c = light ? "rgba(255,255,255,.5)" : "currentColor";
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
      <circle cx="11" cy="11" r="6.5" stroke={c} strokeWidth="1.8" />
      <path d="m16 16 4 4" stroke={c} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
      <path
        d="M12 20s-7-4.35-7-9a4 4 0 0 1 7-2.65A4 4 0 0 1 19 11c0 4.65-7 9-7 9Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="8.5" r="3.5" stroke="currentColor" strokeWidth="1.7" />
      <path d="M5 20a7 7 0 0 1 14 0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function BagIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
      <path d="M5 7h14l-1 13H6L5 7Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M9 9V6a3 3 0 0 1 6 0v3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}
