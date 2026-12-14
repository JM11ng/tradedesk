"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { openRiskPct, tradeMetrics } from "@/lib/calc";
import {
  money,
  price,
  pct,
  rMultiple,
  signedMoney,
  pnlClass,
} from "@/lib/format";
import { closedTrades } from "@/lib/stats";
import type { Trade } from "@/lib/types";

function Trend() {
  const { trades, settings } = useStore();
  const [count, setCount] = useState(0),
    [hover, focus] = useState(0);
  const rows = closedTrades(trades).slice(-count);
  const points = [0];
  let pnl = 0;
  for (const r of rows) {
    points.push(points[points.length - 1] + r.rMultiple);
    pnl += r.pnl;
  }
  const n = rows.length,
    j = Math.min(hover || n, n);
  const hi = Math.ceil(Math.max(...points, 1)),
    lo = Math.floor(Math.min(...points));
  const x = (i: number) => 10 + (578 * i) / (n || 1),
    y = (r: number) => 12 + (124 * (hi - r)) / (hi - lo);
  const d = points.map((r, i) => (i ? "L" : "M") + x(i) + " " + y(r)).join(" ");
  return (
    <section className="paper trend">
      <div className="spread">
        <h2>累计表现</h2>
        <div className="segment">
          {[0, 10, 5].map((c) => (
            <button
              key={c}
              aria-pressed={c === count}
              onClick={() => {
                setCount(c);
                focus(0);
              }}
            >
              {c ? "近 " + c + " 笔" : "全部"}
            </button>
          ))}
        </div>
      </div>
      <div className="big">
        <strong>{n ? rMultiple(points[n]) : "—"}</strong>
        <b className={pnlClass(pnl)}>
          {n ? signedMoney(pnl, settings.currency) : "等待平仓"}
        </b>
      </div>
      {n ? (
        <>
          <div
            className="plot"
            onPointerMove={(e) => {
              const b = e.currentTarget.getBoundingClientRect();
              focus(
                Math.min(
                  n,
                  Math.max(
                    1,
                    Math.round(
                      ((((e.clientX - b.left) / b.width) * 600 - 10) / 578) * n,
                    ),
                  ),
                ),
              );
            }}
            onPointerLeave={() => focus(0)}
          >
            <svg
              viewBox="0 0 600 150"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="ink" x1="0" x2="0" y1="0" y2="1">
                  <stop stopColor="var(--accent)" stopOpacity=".2" />
                  <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[hi, (hi + lo) / 2, lo, 0].map((r, i) => (
                <path
                  key={i}
                  d={"M0 " + y(r) + "h600"}
                  stroke="var(--hairline)"
                  strokeDasharray={r === 0 ? "0" : "4 4"}
                />
              ))}
              <path d={d + " V146 H10Z"} fill="url(#ink)" />
              <path
                d={d}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="3"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d={"M" + x(j) + " 6 V144"}
                stroke="var(--accent)"
                strokeDasharray="3 4"
                opacity=".48"
              />
            </svg>
            <i
              style={{ left: x(j) / 6 + "%", top: y(points[j]) / 1.5 + "%" }}
            />
            {hover > 0 && (
              <span
                style={{
                  left: Math.min(66, x(j) / 6) + "%",
                  top: y(points[j]) / 1.5 + "%",
                }}
              >
                {rows[j - 1].trade.symbol} · {rMultiple(points[j])}
              </span>
            )}
          </div>
          <div className="spread note">
            <span>{rows[0].date.slice(5)}</span>
            <span>
              {n} 笔平仓 · 胜率{" "}
              {pct((100 * rows.filter((r) => r.pnl > 0).length) / n, 0)}
            </span>
            <span>{rows[n - 1].date.slice(5)}</span>
          </div>
        </>
      ) : (
        <p className="note py-12">
          记录第一笔平仓后，这里会显示以计划风险为单位的表现。
        </p>
      )}
    </section>
  );
}
function Budget() {
  const { trades, settings: s } = useStore();
  const eq = s.accountEquity,
    cap = s.maxOpenRiskPct,
    used = openRiskPct(trades, eq),
    held = openRiskPct(
      trades.filter((t) => t.status === "open"),
      eq,
    );
  return (
    <section className="paper budget">
      <div className="spread">
        <h2>风险预算</h2>
        <Link href="/settings">设置 ↗</Link>
      </div>
      <div className="big">
        <strong>{eq > 0 ? pct(used, 2) : "—"}</strong>
        <span>/ {pct(cap, 2)}</span>
      </div>
      <div className="meter">
        {Array.from({ length: 46 }, (_, i) => (
          <i
            key={i}
            style={{
              background: used > cap ? "#ff927f" : undefined,
              opacity: (i + 0.5) * cap > used * 46 ? 0.18 : 1,
            }}
          />
        ))}
      </div>
      {["持仓占用", "计划预留", used > cap ? "已超预算" : "剩余预算"].map(
        (label, i) => (
          <div className="spread" key={label}>
            <span>{label}</span>
            <b>
              {eq > 0
                ? money(
                    ([held, used - held, Math.abs(cap - used)][i] * eq) / 100,
                    s.currency,
                  )
                : "—"}
            </b>
          </div>
        ),
      )}
    </section>
  );
}
function Adjust({ t }: { t: Trade }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { trades, settings: s, saveTrade } = useStore();
  const now = t.currentStop ?? t.plan.stop;
  const [value, setValue] = useState(String(now)),
    [done, saved] = useState(false);
  if (!t.execution) return <Link href={"/trades/" + t.id}>查看记录</Link>;
  const stop = Number(value),
    valid = Number.isFinite(stop) && stop > 0,
    next = { ...t, currentStop: valid ? stop : now };
  const risk = tradeMetrics(next).actualRiskAmount;
  const used = openRiskPct(
    trades.map((a) => (a.id === t.id ? next : a)),
    s.accountEquity,
  );
  const entry = t.execution.entryPrice,
    delta = Math.max(Math.abs(entry - t.plan.stop), entry * 0.01);
  const l = +Math.max(0.0001, Math.min(now, entry - delta * 1.5)).toFixed(4),
    h = +Math.max(now, entry + delta * 1.5).toFixed(4);
  function change(v: string) {
    setValue(v);
    saved(false);
  }
  return (
    <>
      <button
        className="action"
        onClick={() => {
          change(String(now));
          ref.current?.showModal();
        }}
      >
        调整止损
      </button>
      <dialog ref={ref} aria-label={t.symbol + " 止损记录"}>
        <div className="spread">
          <h2>
            {t.symbol} <span> / 止损试算</span>
          </h2>
          <button
            aria-label="关闭"
            className="cross"
            onClick={() => ref.current?.close()}
          >
            ×
          </button>
        </div>
        <p className="note">
          {t.direction === "long" ? "做多" : "做空"} {t.execution.shares}{" "}
          股　·　成交价 {price(entry)}　·　计划止损 {price(t.plan.stop)}
        </p>
        <div className="compare" aria-live="polite">
          <div>
            <span>预计风险</span>
            <strong>{valid ? money(risk, s.currency) : "—"}</strong>
          </div>
          <div>
            <span>
              初始 1R　<small>固定</small>
            </span>
            <strong>{money(t.plan.riskAmount, s.currency)}</strong>
          </div>
        </div>
        <label className="spread">
          止损价
          <input
            type="number"
            step="any"
            value={value}
            onChange={(e) => change(e.target.value)}
          />
        </label>
        <input
          type="range"
          aria-label="试算止损价"
          min={l}
          max={h}
          step={entry < 1 ? 0.0001 : 0.01}
          value={valid ? stop : now}
          onChange={(e) => change(e.target.value)}
        />
        <div className="spread note">
          <span>{price(l)}</span>
          <span>{price(h)}</span>
        </div>
        <div className="spread summary">
          <span>调整后总风险占用</span>
          <b className={used > s.maxOpenRiskPct ? "text-neg" : ""}>
            {valid ? pct(used, 2) : "请输入正数"}{" "}
            {valid && used > s.maxOpenRiskPct && "· 超出预算"}
          </b>
        </div>
        <p className="note">
          按止损价成交估算，未计费用、跳空和滑点。仅记录到日志，不会发出委托。
        </p>
        <div className="spread foot">
          <button onClick={() => ref.current?.close()}>
            {done ? "完成" : "取消"}
          </button>
          <button
            className="primary"
            disabled={!valid || now === stop}
            onClick={() => {
              saveTrade(next);
              saved(true);
            }}
          >
            {done ? "已更新记录 ✓" : "保存到日志"}
          </button>
        </div>
      </dialog>
    </>
  );
}
export default function Home() {
  const { ready, settings: s, trades } = useStore();
  const [tab, setTab] = useState(0);
  if (!ready) return null;
  const groups = [
    trades.filter((t) => t.status === "open"),
    trades.filter((t) => t.status === "planned"),
    trades.filter((t) => t.status === "closed" && !t.review),
  ];
  return (
    <div className="desk">
      <div className="spread intro">
        <div>
          <h1>交易工作台</h1>
          <p className="note">
            账户净值{" "}
            <b>
              {money(s.accountEquity, s.currency)} {s.currency}
            </b>
          </p>
        </div>
        <div className="links">
          <Link href="/import">导入成交</Link>
          <Link className="primary" href="/calculator">
            ＋ 新建计划
          </Link>
        </div>
      </div>
      <div className="overview">
        <Trend />
        <Budget />
      </div>
      <section className="paper queue">
        <div className="spread">
          <div className="filters">
            {["持仓", "计划", "待复盘"].map((label, i) => (
              <button
                key={i}
                onClick={() => setTab(i)}
                aria-pressed={tab === i}
              >
                {label} <em>{groups[i].length}</em>
              </button>
            ))}
          </div>
          <Link className="note" href="/trades">
            全部记录 ↗
          </Link>
        </div>
        {groups[tab].length ? (
          <>
            <div className="row names">
              <span>标的</span>
              <span>方向 / 股数</span>
              <span>{tab === 1 ? "计划入场" : "成交价"}</span>
              <span>{tab === 2 ? "平仓价" : "止损价"}</span>
              <span>{tab === 2 ? "净盈亏" : "风险估算"}</span>
              <span>操作</span>
            </div>
            {groups[tab].map((t) => {
              const m = tradeMetrics(t);
              return (
                <div key={t.id} className="row trade">
                  <Link href={"/trades/" + t.id}>
                    <b>{t.symbol}</b>
                    <small>{t.plan.setup || "未分类"}</small>
                  </Link>
                  <span>
                    {t.direction === "long" ? "做多" : "做空"} ·{" "}
                    {t.execution?.shares ?? t.plan.shares}
                  </span>
                  <span>{price(t.execution?.entryPrice ?? t.plan.entry)}</span>
                  <span>
                    {price(
                      tab === 2
                        ? t.exit?.exitPrice
                        : (t.currentStop ?? t.plan.stop),
                    )}
                  </span>
                  <b className={tab === 2 ? pnlClass(m.pnl) : ""}>
                    {tab === 2
                      ? signedMoney(m.pnl, s.currency)
                      : money(
                          m.actualRiskAmount ?? m.plannedRiskAmount,
                          s.currency,
                        )}
                  </b>
                  <div>
                    {tab === 0 ? (
                      <Adjust t={t} />
                    ) : (
                      <Link href={"/trades/" + t.id} className="action">
                        {tab === 1 ? "记录成交" : "写复盘"}
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </>
        ) : (
          <div className="blank">
            {["暂无持仓", "暂无待执行计划", "暂无待复盘交易"][tab]}　
            <Link href={tab === 2 ? "/stats" : "/calculator"}>
              {tab === 2 ? "查看统计" : "计算仓位"} →
            </Link>
          </div>
        )}
      </section>
      <div className="spread note tail">
        <span>风险按入场价与止损价估算，未计费用和滑点。</span>
        <Link href="/overview">查看完整指标 ↗</Link>
      </div>
    </div>
  );
}
