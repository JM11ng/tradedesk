"use client";

import type { CurvePoint } from "@/lib/stats";

/**
 * 累计 R 曲线。颜色走 CSS 变量，深浅色主题自动跟随。
 */
export function RCurve({
  points,
  height = 170,
}: {
  points: CurvePoint[];
  height?: number;
}) {
  if (points.length < 2) {
    return (
      <div
        className="flex items-center justify-center text-[12px] text-subtle"
        style={{ height }}
      >
        至少 2 笔已平仓交易才画得出曲线
      </div>
    );
  }

  const W = 640;
  const H = height;
  const pad = { top: 14, right: 46, bottom: 14, left: 6 };

  const values = points.map((p) => p.cumR);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const span = max - min || 1;

  const x = (i: number) =>
    pad.left + (i / (points.length - 1)) * (W - pad.left - pad.right);
  const y = (v: number) =>
    pad.top + (1 - (v - min) / span) * (H - pad.top - pad.bottom);

  const line = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(p.cumR)}`)
    .join(" ");
  const area = `${line} L${x(points.length - 1)},${y(min)} L${x(0)},${y(min)} Z`;
  const last = values[values.length - 1];
  const color = last >= 0 ? "var(--pos)" : "var(--neg)";

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full"
      style={{ height }}
      role="img"
      aria-label={`累计 R 曲线，当前 ${last.toFixed(2)}R`}
    >
      <defs>
        <linearGradient id="rcurve-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.16" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>

      <line
        x1={pad.left}
        x2={W - pad.right}
        y1={y(0)}
        y2={y(0)}
        stroke="var(--hairline-strong)"
        strokeWidth="1"
        strokeDasharray="4 4"
      />
      <text
        x={W - pad.right + 6}
        y={y(0) + 3}
        fontSize="10"
        fill="var(--subtle)"
        fontFamily="var(--font-mono)"
      >
        0R
      </text>

      <path d={area} fill="url(#rcurve-fill)" />
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth="1.75"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {points.map((p, i) => (
        <circle
          key={p.index}
          cx={x(i)}
          cy={y(p.cumR)}
          r="2.2"
          fill="var(--panel)"
          stroke={p.r >= 0 ? "var(--pos)" : "var(--neg)"}
          strokeWidth="1.4"
        >
          <title>{`#${p.index} ${p.symbol} ${p.r >= 0 ? "+" : ""}${p.r.toFixed(2)}R → 累计 ${p.cumR.toFixed(2)}R`}</title>
        </circle>
      ))}

      <text
        x={W - pad.right + 6}
        y={y(last) + 3}
        fontSize="11"
        fill={color}
        fontFamily="var(--font-mono)"
      >
        {`${last > 0 ? "+" : ""}${last.toFixed(1)}R`}
      </text>
    </svg>
  );
}

/** 每笔 R 的柱状分布，零轴居中 */
export function RBars({ points }: { points: CurvePoint[] }) {
  if (!points.length)
    return <div className="text-[12px] text-subtle py-6 text-center">暂无数据</div>;

  const maxAbs = Math.max(...points.map((p) => Math.abs(p.r)), 1);

  return (
    <div className="flex items-stretch gap-[2px] h-28">
      {points.map((p) => {
        const h = (Math.abs(p.r) / maxAbs) * 100;
        const up = p.r >= 0;
        return (
          <div
            key={p.index}
            className="flex-1 min-w-[3px] flex flex-col"
            title={`#${p.index} ${p.symbol} ${p.r >= 0 ? "+" : ""}${p.r.toFixed(2)}R`}
          >
            <div className="flex-1 flex items-end">
              {up && (
                <div
                  className="w-full bg-pos/80 rounded-t-[2px]"
                  style={{ height: `${h}%` }}
                />
              )}
            </div>
            <div className="h-px bg-hairline-strong" />
            <div className="flex-1 flex items-start">
              {!up && (
                <div
                  className="w-full bg-neg/80 rounded-b-[2px]"
                  style={{ height: `${h}%` }}
                />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
