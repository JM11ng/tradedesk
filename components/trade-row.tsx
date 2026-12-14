"use client";

import Link from "next/link";
import { Badge } from "@/components/ui";
import { tradeMetrics } from "@/lib/calc";
import { STATUS_LABELS } from "@/lib/constants";
import { money, pct, pnlClass, price, rMultiple, shortDate } from "@/lib/format";
import type { Trade, TradeStatus } from "@/lib/types";

export function statusTone(status: TradeStatus) {
  if (status === "open") return "accent" as const;
  if (status === "planned") return "warn" as const;
  return "neutral" as const;
}

export function TradeRow({
  trade,
  currency,
}: {
  trade: Trade;
  currency: string;
}) {
  const m = tradeMetrics(trade);
  const isLong = trade.direction === "long";

  return (
    <Link
      href={`/trades/${trade.id}`}
      className="flex items-center gap-3 px-4 py-2.5 hover:bg-panel-2 td-transition"
    >
      {/* 方向色条：多头一条中性竖线，空头虚一点，不用绿红免得和盈亏混淆 */}
      <span
        className={`w-[3px] self-stretch rounded-full shrink-0 ${
          isLong ? "bg-hairline-strong" : "bg-hairline-strong/50"
        }`}
      />

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="tabular text-[13px] font-semibold">
            {trade.symbol}
          </span>
          <span className="text-[11px] text-subtle">
            {isLong ? "多" : "空"}
          </span>
          <Badge tone={statusTone(trade.status)}>
            {STATUS_LABELS[trade.status]}
          </Badge>
          {trade.review && !trade.review.followedPlan && (
            <Badge tone="warn">没守计划</Badge>
          )}
          {trade.status === "closed" && !trade.review && (
            <Badge tone="warn">待复盘</Badge>
          )}
        </div>
        <div className="text-[11.5px] text-subtle mt-0.5 tabular">
          {price(trade.plan.entry)} → {price(trade.currentStop ?? trade.plan.stop)}
          {trade.plan.target ? ` → ${price(trade.plan.target)}` : ""} ·{" "}
          {trade.plan.shares} 股
        </div>
        <div className="text-[11px] text-subtle/80 mt-0.5">
          {trade.plan.setup || "未分类"} ·{" "}
          {shortDate(
            trade.exit?.exitDate ?? trade.execution?.entryDate ?? trade.createdAt,
          )}
        </div>
      </div>

      <div className="text-right shrink-0">
        {trade.status === "closed" ? (
          <>
            <div className={`tabular text-[15px] ${pnlClass(m.pnl)}`}>
              {money(m.pnl, currency)}
            </div>
            <div className={`text-[11.5px] tabular ${pnlClass(m.rMultiple)}`}>
              {rMultiple(m.rMultiple)}
            </div>
          </>
        ) : (
          <>
            <div className="tabular text-[13px] text-ink-2">
              {money(m.actualRiskAmount ?? m.plannedRiskAmount, currency)}
            </div>
            <div className="text-[11px] text-subtle tabular">
              计划风险 {pct(m.plannedRiskPct, 2)}
              {m.plannedRR !== null ? ` · ${m.plannedRR.toFixed(1)}R` : ""}
            </div>
          </>
        )}
      </div>
    </Link>
  );
}
