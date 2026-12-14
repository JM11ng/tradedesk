import { tradeMetrics } from "./calc";
import type { Trade } from "./types";

export interface ClosedTrade {
  trade: Trade;
  pnl: number;
  rMultiple: number;
  date: string;
}

export interface CurvePoint {
  index: number;
  date: string;
  symbol: string;
  r: number;
  cumR: number;
  cumPnl: number;
}

export interface GroupStat {
  key: string;
  count: number;
  wins: number;
  winRate: number;
  totalR: number;
  avgR: number;
  totalPnl: number;
}

export interface Stats {
  total: number;
  closed: number;
  open: number;
  planned: number;
  wins: number;
  losses: number;
  winRate: number;
  totalPnl: number;
  totalR: number;
  /** 每笔交易的平均 R，这就是期望值 */
  expectancyR: number;
  avgWinR: number;
  avgLossR: number;
  /** 平均盈利 / 平均亏损 */
  payoffRatio: number;
  /** 总盈利 / 总亏损 */
  profitFactor: number;
  maxWinStreak: number;
  maxLossStreak: number;
  /** R 曲线上的最大回撤 */
  maxDrawdownR: number;
  curve: CurvePoint[];
  bySetup: GroupStat[];
  byMistake: GroupStat[];
  byDirection: GroupStat[];
  followedPlanRate: number;
  avgRating: number;
  avgSlippage: number;
  /** 打破计划的交易 vs 遵守计划的交易，平均 R 对比 */
  disciplineDelta: { followed: number; broken: number } | null;
}

export function closedTrades(trades: Trade[]): ClosedTrade[] {
  return trades
    .filter((t) => t.status === "closed" && t.execution && t.exit)
    .map((trade) => {
      const m = tradeMetrics(trade);
      return {
        trade,
        pnl: m.pnl ?? 0,
        rMultiple: m.rMultiple ?? 0,
        date: trade.exit!.exitDate,
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

function groupBy(
  items: ClosedTrade[],
  keyFn: (c: ClosedTrade) => string[],
): GroupStat[] {
  const map = new Map<string, ClosedTrade[]>();
  for (const item of items) {
    for (const key of keyFn(item)) {
      if (!key) continue;
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
  }
  return [...map.entries()]
    .map(([key, list]) => {
      const wins = list.filter((c) => c.pnl > 0).length;
      const totalR = list.reduce((s, c) => s + c.rMultiple, 0);
      return {
        key,
        count: list.length,
        wins,
        winRate: (wins / list.length) * 100,
        totalR,
        avgR: totalR / list.length,
        totalPnl: list.reduce((s, c) => s + c.pnl, 0),
      };
    })
    .sort((a, b) => b.count - a.count);
}

export function computeStats(trades: Trade[]): Stats {
  const closed = closedTrades(trades);
  const wins = closed.filter((c) => c.pnl > 0);
  const losses = closed.filter((c) => c.pnl <= 0);

  let cumR = 0;
  let cumPnl = 0;
  const curve: CurvePoint[] = closed.map((c, i) => {
    cumR += c.rMultiple;
    cumPnl += c.pnl;
    return {
      index: i + 1,
      date: c.date,
      symbol: c.trade.symbol,
      r: c.rMultiple,
      cumR,
      cumPnl,
    };
  });

  let peak = 0;
  let maxDrawdownR = 0;
  for (const p of curve) {
    peak = Math.max(peak, p.cumR);
    maxDrawdownR = Math.max(maxDrawdownR, peak - p.cumR);
  }

  let winStreak = 0;
  let lossStreak = 0;
  let maxWinStreak = 0;
  let maxLossStreak = 0;
  for (const c of closed) {
    if (c.pnl > 0) {
      winStreak += 1;
      lossStreak = 0;
    } else {
      lossStreak += 1;
      winStreak = 0;
    }
    maxWinStreak = Math.max(maxWinStreak, winStreak);
    maxLossStreak = Math.max(maxLossStreak, lossStreak);
  }

  const grossWin = wins.reduce((s, c) => s + c.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((s, c) => s + c.pnl, 0));
  const avgWinR = wins.length
    ? wins.reduce((s, c) => s + c.rMultiple, 0) / wins.length
    : 0;
  const avgLossR = losses.length
    ? losses.reduce((s, c) => s + c.rMultiple, 0) / losses.length
    : 0;
  const totalR = closed.reduce((s, c) => s + c.rMultiple, 0);

  const reviewed = closed.filter((c) => c.trade.review);
  const followed = reviewed.filter((c) => c.trade.review!.followedPlan);
  const broken = reviewed.filter((c) => !c.trade.review!.followedPlan);
  const avgR = (list: ClosedTrade[]) =>
    list.length ? list.reduce((s, c) => s + c.rMultiple, 0) / list.length : 0;

  const withSlippage = closed.filter((c) => c.trade.execution);

  return {
    total: trades.length,
    closed: closed.length,
    open: trades.filter((t) => t.status === "open").length,
    planned: trades.filter((t) => t.status === "planned").length,
    wins: wins.length,
    losses: losses.length,
    winRate: closed.length ? (wins.length / closed.length) * 100 : 0,
    totalPnl: closed.reduce((s, c) => s + c.pnl, 0),
    totalR,
    expectancyR: closed.length ? totalR / closed.length : 0,
    avgWinR,
    avgLossR,
    payoffRatio: avgLossR !== 0 ? Math.abs(avgWinR / avgLossR) : 0,
    profitFactor: grossLoss !== 0 ? grossWin / grossLoss : grossWin > 0 ? Infinity : 0,
    maxWinStreak,
    maxLossStreak,
    maxDrawdownR,
    curve,
    bySetup: groupBy(closed, (c) => [c.trade.plan.setup || "未分类"]),
    byMistake: groupBy(closed, (c) => c.trade.review?.mistakes ?? []),
    byDirection: groupBy(closed, (c) => [
      c.trade.direction === "long" ? "做多" : "做空",
    ]),
    followedPlanRate: reviewed.length
      ? (followed.length / reviewed.length) * 100
      : 0,
    avgRating: reviewed.length
      ? reviewed.reduce((s, c) => s + c.trade.review!.rating, 0) / reviewed.length
      : 0,
    avgSlippage: withSlippage.length
      ? withSlippage.reduce(
          (s, c) => s + (tradeMetrics(c.trade).slippage ?? 0),
          0,
        ) / withSlippage.length
      : 0,
    disciplineDelta:
      followed.length && broken.length
        ? { followed: avgR(followed), broken: avgR(broken) }
        : null,
  };
}
