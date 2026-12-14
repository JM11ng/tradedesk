import { tradeMetrics } from "./calc";
import { EXIT_REASON_LABELS, STATUS_LABELS } from "./constants";
import { money, num, pct, price, rMultiple, shortDate } from "./format";
import { computeStats } from "./stats";
import type { AppData, Trade } from "./types";

export function download(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function toJSON(data: AppData): string {
  return JSON.stringify(data, null, 2);
}

const CSV_HEADERS = [
  "id",
  "状态",
  "标的",
  "方向",
  "形态",
  "周期",
  "计划入场",
  "计划止损",
  "目标",
  "计划股数",
  "计划风险$",
  "计划风险%",
  "计划盈亏比",
  "实际入场日",
  "实际入场价",
  "实际股数",
  "滑点",
  "平仓日",
  "平仓价",
  "离场原因",
  "佣金",
  "盈亏$",
  "盈亏%",
  "R倍数",
  "是否守计划",
  "错误标签",
  "情绪",
  "执行评分",
  "入场理由",
  "复盘",
  "最近记录止损",
];

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCSV(trades: Trade[]): string {
  const rows = trades.map((t) => {
    const m = tradeMetrics(t);
    return [
      t.id,
      STATUS_LABELS[t.status] ?? t.status,
      t.symbol,
      t.direction === "long" ? "多" : "空",
      t.plan.setup,
      t.plan.timeframe,
      t.plan.entry,
      t.plan.stop,
      t.plan.target ?? "",
      t.plan.shares,
      m.plannedRiskAmount.toFixed(2),
      m.plannedRiskPct.toFixed(2),
      m.plannedRR !== null ? m.plannedRR.toFixed(2) : "",
      t.execution?.entryDate ?? "",
      t.execution?.entryPrice ?? "",
      t.execution?.shares ?? "",
      m.slippage !== null ? m.slippage.toFixed(4) : "",
      t.exit?.exitDate ?? "",
      t.exit?.exitPrice ?? "",
      t.exit ? EXIT_REASON_LABELS[t.exit.reason] : "",
      m.totalCommission.toFixed(2),
      m.pnl !== null ? m.pnl.toFixed(2) : "",
      m.pnlPct !== null ? m.pnlPct.toFixed(2) : "",
      m.rMultiple !== null ? m.rMultiple.toFixed(3) : "",
      t.review ? (t.review.followedPlan ? "是" : "否") : "",
      t.review?.mistakes.join(" / ") ?? "",
      t.review?.emotion ?? "",
      t.review?.rating ?? "",
      t.plan.thesis,
      t.review?.lesson ?? "",
      t.currentStop ?? t.plan.stop,
    ].map(csvCell);
  });
  // BOM 让 Excel 正确识别 UTF-8
  return "﻿" + [CSV_HEADERS.join(","), ...rows.map((r) => r.join(","))].join("\n");
}

/** 给人（或给 AI）看的复盘报告 */
export function toMarkdown(data: AppData): string {
  const { settings, trades } = data;
  const s = computeStats(trades);
  const cur = settings.currency;
  const L: string[] = [];

  L.push(`# 交易复盘报告`);
  L.push(`生成时间：${new Date().toLocaleString("zh-CN")}`);
  L.push("");
  L.push(`## 账户与风控设置`);
  L.push(`- 账户净值：${money(settings.accountEquity, cur)}`);
  L.push(`- 单笔风险上限：${settings.defaultRiskPct}%`);
  L.push(`- 组合总风险上限：${settings.maxOpenRiskPct}%`);
  L.push(`- 单票仓位上限：${settings.maxPositionPct}%`);
  L.push("");

  L.push(`## 总体表现（已平仓 ${s.closed} 笔）`);
  if (s.closed === 0) {
    L.push("暂无已平仓交易。");
  } else {
    L.push(`| 指标 | 数值 |`);
    L.push(`| --- | --- |`);
    L.push(`| 胜率 | ${pct(s.winRate)} （${s.wins} 胜 / ${s.losses} 负） |`);
    L.push(`| 净盈亏 | ${money(s.totalPnl, cur)} |`);
    L.push(`| 累计 R | ${rMultiple(s.totalR)} |`);
    L.push(`| 期望值（每笔平均 R） | ${rMultiple(s.expectancyR)} |`);
    L.push(`| 平均盈利 | ${rMultiple(s.avgWinR)} |`);
    L.push(`| 平均亏损 | ${rMultiple(s.avgLossR)} |`);
    L.push(`| 盈亏比（平均盈/平均亏） | ${num(s.payoffRatio)} |`);
    L.push(
      `| 盈利因子（总盈/总亏） | ${Number.isFinite(s.profitFactor) ? num(s.profitFactor) : "∞"} |`,
    );
    L.push(`| 最大连亏 | ${s.maxLossStreak} 笔 |`);
    L.push(`| R 曲线最大回撤 | ${num(s.maxDrawdownR)}R |`);
    L.push(`| 计划执行率 | ${pct(s.followedPlanRate)} |`);
    L.push(`| 平均执行评分 | ${num(s.avgRating, 1)} / 5 |`);
    L.push(`| 平均滑点 | ${num(s.avgSlippage, 4)} |`);
    L.push("");

    if (s.disciplineDelta) {
      L.push(
        `> 守计划的交易平均 ${rMultiple(s.disciplineDelta.followed)}，没守计划的平均 ${rMultiple(s.disciplineDelta.broken)}。`,
      );
      L.push("");
    }

    if (s.bySetup.length) {
      L.push(`### 按形态`);
      L.push(`| 形态 | 笔数 | 胜率 | 累计R | 平均R |`);
      L.push(`| --- | --- | --- | --- | --- |`);
      for (const g of s.bySetup) {
        L.push(
          `| ${g.key} | ${g.count} | ${pct(g.winRate)} | ${rMultiple(g.totalR)} | ${rMultiple(g.avgR)} |`,
        );
      }
      L.push("");
    }

    if (s.byMistake.length) {
      L.push(`### 按错误标签`);
      L.push(`| 错误 | 出现次数 | 累计R | 平均R |`);
      L.push(`| --- | --- | --- | --- |`);
      for (const g of s.byMistake) {
        L.push(
          `| ${g.key} | ${g.count} | ${rMultiple(g.totalR)} | ${rMultiple(g.avgR)} |`,
        );
      }
      L.push("");
    }
  }

  L.push(`## 逐笔明细`);
  const sorted = [...trades].sort((a, b) =>
    (b.exit?.exitDate ?? b.createdAt).localeCompare(a.exit?.exitDate ?? a.createdAt),
  );
  for (const t of sorted) {
    const m = tradeMetrics(t);
    L.push("");
    L.push(
      `### ${t.symbol} · ${t.direction === "long" ? "做多" : "做空"} · ${STATUS_LABELS[t.status]}`,
    );
    L.push(
      `- 计划：入场 ${price(t.plan.entry)} / 止损 ${price(t.plan.stop)} / 目标 ${t.plan.target ? price(t.plan.target) : "未设"} / ${t.plan.shares} 股`,
    );
    L.push(
      `- 计划风险：${money(m.plannedRiskAmount, cur)}（账户 ${pct(m.plannedRiskPct)}）${m.plannedRR !== null ? ` · 盈亏比 ${num(m.plannedRR)}R` : ""}`,
    );
    L.push(`- 形态 / 周期：${t.plan.setup || "—"} / ${t.plan.timeframe || "—"}`);
    if (t.currentStop != null) L.push(`- 最近记录止损：${price(t.currentStop)}`);
    if (t.plan.thesis) L.push(`- 入场理由：${t.plan.thesis}`);
    if (t.plan.invalidation) L.push(`- 什么情况说明我错了：${t.plan.invalidation}`);
    if (t.execution) {
      L.push(
        `- 实际入场：${shortDate(t.execution.entryDate)} @ ${price(t.execution.entryPrice)} × ${t.execution.shares} 股（滑点 ${num(m.slippage, 4)}）`,
      );
    }
    if (t.exit) {
      L.push(
        `- 平仓：${shortDate(t.exit.exitDate)} @ ${price(t.exit.exitPrice)}（${EXIT_REASON_LABELS[t.exit.reason]}）`,
      );
      L.push(
        `- 结果：${money(m.pnl, cur)} · ${rMultiple(m.rMultiple)} · 佣金 ${money(m.totalCommission, cur)}`,
      );
    }
    if (t.review) {
      L.push(`- 是否守计划：${t.review.followedPlan ? "是" : "否"}`);
      if (t.review.mistakes.length)
        L.push(`- 错误：${t.review.mistakes.join("、")}`);
      if (t.review.emotion) L.push(`- 当时情绪：${t.review.emotion}`);
      L.push(`- 执行评分：${t.review.rating}/5`);
      if (t.review.lesson) L.push(`- 复盘：${t.review.lesson}`);
    }
  }

  L.push("");
  L.push("---");
  L.push(
    "请基于以上数据分析：我的策略优势在哪、最该修的错误是什么、仓位和风控是否合理。",
  );
  return L.join("\n");
}
