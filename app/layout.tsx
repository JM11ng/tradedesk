import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import { Nav } from "@/components/nav";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

export const metadata: Metadata = {
  title: "TradeDesk · 仓位 / 计划 / 复盘",
  description: "先算清楚风险再下单，然后老实记账、复盘。",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1116" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="h-full" suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        {/* 必须在首屏绘制前跑，否则选了深色的人会先闪一下白 */}
        <Script id="theme-init" strategy="beforeInteractive">
          {THEME_INIT_SCRIPT}
        </Script>
        <Nav />
        {/* min-w-0：flex 子项默认 min-width:auto，宽表格会把整页撑出横向滚动 */}
        <main className="flex-1 min-w-0 w-full max-w-6xl mx-auto px-4 sm:px-5 pt-5 pb-28 sm:pb-10">
          {children}
        </main>
      </body>
    </html>
  );
}
