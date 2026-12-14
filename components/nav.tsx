"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { setTheme, useTheme } from "@/lib/theme";

const ICONS: Record<string, string> = {
  dashboard: "M3 3h7v7H3zM14 3h7v4h-7zM14 10h7v11h-7zM3 13h7v8H3z",
  calc: "M5 3h14v18H5zM8 7h8M8 11h2M12 11h2M16 11h.01M8 15h2M12 15h2M16 15h.01",
  trades: "M4 6h16M4 12h16M4 18h10",
  stats: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  settings:
    "M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-2.9 1.2v.2a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.6 1.7 1.7 0 00-1.9.4l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00-1.2-2.9H2a2 2 0 110-4h.1A1.7 1.7 0 003.7 8a1.7 1.7 0 00-.4-1.9l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.9.3H8a1.7 1.7 0 001-1.5V2a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.9-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.9V8a1.7 1.7 0 001.5 1H22a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z",
};

const LINKS = [
  { href: "/", label: "总览", icon: "dashboard" },
  { href: "/calculator", label: "仓位计算", icon: "calc" },
  { href: "/trades", label: "交易日志", icon: "trades" },
  { href: "/stats", label: "复盘统计", icon: "stats" },
  { href: "/settings", label: "设置", icon: "settings" },
];

function Icon({ name, className = "" }: { name: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function ThemeToggle() {
  const theme = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={next === "dark" ? "切换到深色" : "切换到浅色"}
      title={next === "dark" ? "切换到深色" : "切换到浅色"}
      className="grid place-items-center size-10 rounded-lg border border-hairline-strong bg-panel text-subtle hover:text-ink"
    >
      {theme === "dark" ? (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          className="size-4"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      ) : (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-4"
        >
          <path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" />
        </svg>
      )}
    </button>
  );
}

function Wordmark() {
  return (
    <Link href="/" className="flex items-center gap-2 shrink-0">
      <svg
        viewBox="0 0 32 28"
        width="31"
        height="29"
        aria-hidden="true"
        fill="currentColor"
        className="text-accent"
      >
        <path d="M1 4h30l-3 6H17L9 26H2l8-16H1zM19 13h7l-6 12h-7z" />
      </svg>
      <span
        style={{
          font: "bold 21px Inter,Arial,sans-serif",
          letterSpacing: "-1px",
        }}
      >
        TradeDesk
      </span>
    </Link>
  );
}

export function Nav() {
  const pathname = usePathname();

  return (
    <>
      {/* 桌面：下划线式标签页，金融/数据类工具的通用做法 */}
      <header className="sticky top-0 z-30 border-b border-hairline bg-panel">
        <div className="max-w-6xl mx-auto px-4 sm:px-5 h-12 sm:h-16 flex items-center sm:gap-5 md:gap-10">
          <Wordmark />
          <nav className="hidden sm:flex items-center gap-4 md:gap-7 h-full">
            {LINKS.map((l) => {
              const active = isActive(pathname, l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`relative h-full flex items-center text-[13px] ${
                    active
                      ? "text-ink font-medium"
                      : "text-subtle hover:text-ink"
                  }`}
                >
                  {l.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-px h-0.5 bg-accent" />
                  )}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>
      </header>

      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 border-t border-hairline bg-panel pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5">
          {LINKS.map((l) => {
            const active = isActive(pathname, l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`flex flex-col items-center gap-1 py-2 text-[10px] ${
                  active ? "text-accent" : "text-subtle"
                }`}
              >
                <Icon name={l.icon} className="size-[18px]" />
                {l.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
