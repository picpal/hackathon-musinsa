import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [{ protocol: "https", hostname: "image.msscdn.net" }],
  },
  // 같은 프로젝트를 두 세션(dev 서버 2개)이 동시에 쓰면 .next를 서로 덮어써
  // 라우트 manifest가 깨진다(ENOENT/404 — 2026-07-18 3회 재현). 인스턴스별로
  // NEXT_DIST_DIR을 다르게 주면 빌드 산출물이 격리된다.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
};

export default nextConfig;
