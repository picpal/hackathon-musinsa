import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MUSINSA — 퍼스널핏",
  description: "체형 실측 + 선호 핏으로 부위별 예상 핏을 제공하는 데모",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="min-w-[1024px] font-sans">{children}</body>
    </html>
  );
}
