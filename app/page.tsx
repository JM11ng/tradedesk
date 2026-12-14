"use client";

import Link from "next/link";
import { useMemo } from "react";
import { RCurve } from "@/components/curve";
import { TradeRow } from "@/components/trade-row";
import { Alert, Card, Empty, Stat, StatGrid } from "@/components/ui";
import { openRiskPct, tradeMetrics } from "@/lib/calc";
import { money, pct, pnlClass, rMultiple } from "@/lib/format";
import { computeStats, type Stats } from "@/lib/stats";
import { useStore } from "@/lib/store";

export default function DashboardPage() {
  const { ready, trades, settings } = useStore();
  const stats = useMemo(() => computeStats(trades), [trades]);
  const cur = settings.currency;

  const usedRisk = openRiskPct(trades, settings.accountEquity);
  const riskRatio = settings.maxOpenRiskPct
    ? Math.min(100, (usedRisk / settings.maxOpenRiskPct) * 100)
    : 0;
  const overRisk = usedRisk > settings.maxOpenRiskPct;

  const openTrades = trades.filter((t) => t.status === "open");
  const plannedTrades = trades.filter((t) => t.status === "planned");
  const needsReview = trades.filter((t) => t.status === "closed" && !t.review);

  if (!ready) return <div className="text-[13px] text-subtle">加载中…</div>;

  if (trades.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-[17px] font-semibold">仪表盘</h1>
        <Card>
          <div className="py-8 max-w-md mx-auto text-center space-y-4">
            <p className="text-[13px] text-ink-2">还没有任何记录。按这个顺序开始：</p>
            <ol className="text-[13px] text-subtle space-y-2 text-left">
              <li>
                <span className="tabular text-subtle mr-1.5">01</span>去
                <Link href="/settings" className="text-accent hover:underline mx-1">
                  设置
                </Link>
                填账户净值和单笔风险上限
              </li>
              <li>
                <span className="tabular text-subtle mr-1.5">02</span>在
                <Link href="/calculator" className="text-accent hover:underline mx-1">
                  仓位计算
                </Link>
                算出该买多少股，存成计划
              </li>
              <li>
                <span className="tabular text-subtle mr-1.5">03</span>
                成交后回来记录，平仓后老实复盘
              </li>
            </ol>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-[17px] font-semibold">仪表盘</h1>
        <Link
          href="/calculator"
          className="rounded-md border border-accent bg-accent px-3 py-1.5 text-[13px] font-medium text-accent-ink hover:bg-accent-hover transition-colors"
        >
          算一单
        </Link>
      </div>

      <StatGrid>
        <Stat
          label="账户净值"
          value={money(settings.accountEquity, cur)}
          sub={`1R ≈ ${money(
            (settings.accountEquity * settings.defaultRiskPct) / 100,
            cur,
          )}`}
        />
        <Stat
          label="已实现盈亏"
          value={money(stats.totalPnl, cur)}
          valueClass={pnlClass(stats.totalPnl)}
          sub={`${stats.closed} 笔已平仓`}
        />
        <Stat
          label="累计 R"
          value={rMultiple(stats.totalR)}
          valueClass={pnlClass(stats.totalR)}
          sub={`期望 ${rMultiple(stats.expectancyR)} / 笔`}
        />
        <Stat
          label="胜率"
          value={pct(stats.winRate)}
          sub={`${stats.wins} 胜 ${stats.losses} 负`}
        />
      </StatGrid>

      <Card
        title="当前风险敞口"
        action={
          <span className="text-[11px] text-subtle">
            持仓 {openTrades.length} · 待执行 {plannedTrades.length}
          </span>
        }
      >
        <div className="flex items-baseline gap-2 mb-2.5">
          <span
            className={`tabular text-[22px] leading-none ${
              overRisk ? "text-neg" : "text-ink"
            }`}
          >
            {pct(usedRisk, 2)}
          </span>
          <span className="text-[12px] text-subtle">
            上限 {settings.maxOpenRiskPct}%
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-panel-2 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              overRisk ? "bg-neg" : riskRatio > 70 ? "bg-warn" : "bg-accent"
            }`}
            style={{ width: `${Math.max(1.5, riskRatio)}%` }}
          />
        </div>
        {overRisk && (
          <div className="mt-3">
            <Alert tone="error">
              同时敞口超过上限了。一次系统性下跌会让这些单一起打止损，别再加仓。
            </Alert>
          </div>
        )}
      </Card>

      {needsReview.length > 0 && (
        <Alert tone="warn">
          有 {needsReview.length} 笔已平仓还没复盘 —— 不复盘的记录只是流水账。
          <Link
            href={`/trades/${needsReview[0].id}`}
            className="text-accent underline ml-1"
          >
            去写第一笔
          </Link>
        </Alert>
      )}

      {stats.closed >= 2 && (
        <Card
          title="累计 R 曲线"
          action={
            <span className="text-[11px] text-subtle tabular">
              最大回撤 {stats.maxDrawdownR.toFixed(2)}R
            </span>
          }
        >
          <RCurve points={stats.curve} />
        </Card>
      )}

      {openTrades.length > 0 && (
        <Card title={`持仓中 · ${openTrades.length}`} flush>
          <div className="divide-y divide-hairline">
            {openTrades.map((t) => (
              <TradeRow key={t.id} trade={t} currency={cur} />
            ))}
          </div>
        </Card>
      )}

      {plannedTrades.length > 0 && (
        <Card
          title={`待执行计划 · ${plannedTrades.length}`}
          flush
          action={
            <span className="text-[11px] text-subtle tabular">
              合计风险{" "}
              {money(
                plannedTrades.reduce(
                  (s, t) => s + tradeMetrics(t).plannedRiskAmount,
                  0,
                ),
                cur,
              )}
            </span>
          }
        >
          <div className="divide-y divide-hairline">
            {plannedTrades.map((t) => (
              <TradeRow key={t.id} trade={t} currency={cur} />
            ))}
          </div>
        </Card>
      )}

      {openTrades.length === 0 && plannedTrades.length === 0 && (
        <Card title="当前无持仓">
          <Empty>
            空仓也是一种仓位。
            <Link href="/trades" className="text-accent hover:underline ml-1">
              看历史记录
            </Link>
          </Empty>
        </Card>
      )}

      {stats.closed > 0 && (
        <StatGrid>
          <Stat
            label="平均盈利"
            value={rMultiple(stats.avgWinR)}
            valueClass="text-pos"
          />
          <Stat
            label="平均亏损"
            value={rMultiple(stats.avgLossR)}
            valueClass="text-neg"
          />
          <Stat
            label="盈利因子"
            value={
              Number.isFinite(stats.profitFactor)
                ? stats.profitFactor.toFixed(2)
                : "∞"
            }
            sub="总盈利 / 总亏损"
          />
          <Stat label="最大连亏" value={`${stats.maxLossStreak} 笔`} />
        </StatGrid>
      )}

      {stats.closed >= 5 && (
        <Card title="现在最该注意的">
          <Insights stats={stats} />
        </Card>
      )}
    </div>
  );
}

/** 从统计里挑出真正值得说的几条，而不是把所有指标念一遍 */
function Insights({ stats }: { stats: Stats }) {
  const items: { tone: "warn" | "info" | "error"; text: string }[] = [];

  if (stats.expectancyR < 0) {
    items.push({
      tone: "error",
      text: `每笔平均 ${rMultiple(stats.expectancyR)}，这套打法目前是负期望。先别加仓位，去看是胜率的问题还是盈亏比的问题。`,
    });
  }
  if (stats.payoffRatio > 0 && stats.payoffRatio < 1 && stats.winRate < 50) {
    items.push({
      tone: "error",
      text: `胜率 ${pct(stats.winRate)}，而且平均盈利还小于平均亏损 —— 两头都不占，长期一定亏。`,
    });
  }
  if (stats.avgLossR < -1.2) {
    items.push({
      tone: "warn",
      text: `平均亏损 ${rMultiple(stats.avgLossR)}，超过了 -1R。说明止损经常没守住，这是最贵的习惯。`,
    });
  }
  if (stats.disciplineDelta) {
    const d = stats.disciplineDelta;
    items.push({
      tone: d.followed > d.broken ? "info" : "warn",
      text:
        d.followed > d.broken
          ? `守计划的平均 ${rMultiple(d.followed)}，破坏计划的平均 ${rMultiple(d.broken)}。数据站在纪律这边。`
          : `破坏计划的交易反而更赚（${rMultiple(d.broken)} vs ${rMultiple(d.followed)}）。可能样本太小，也可能是你的计划本身定得太保守 —— 这几单值得单独看看。`,
    });
  }
  const worst = stats.byMistake[0];
  if (worst && worst.count >= 2) {
    items.push({
      tone: "warn",
      text: `「${worst.key}」出现了 ${worst.count} 次，累计 ${rMultiple(worst.totalR)}，是你重复得最多的错误。`,
    });
  }
  const bestSetup = [...stats.bySetup]
    .filter((g) => g.count >= 3)
    .sort((a, b) => b.avgR - a.avgR)[0];
  if (bestSetup && bestSetup.avgR > 0) {
    items.push({
      tone: "info",
      text: `「${bestSetup.key}」平均 ${rMultiple(bestSetup.avgR)}（${bestSetup.count} 笔），目前是你最稳的形态。`,
    });
  }

  if (!items.length) {
    return (
      <p className="text-[13px] text-subtle">
        暂时看不出明显问题。继续按计划做，样本够了再下结论。
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {items.map((i, idx) => (
        <Alert key={idx} tone={i.tone}>
          {i.text}
        </Alert>
      ))}
    </div>
  );
}
