import type {
  Direction,
  Settings,
  Trade,
  TradeMetrics,
} from "./types";

/** 做多为 1，做空为 -1，用来统一价差方向 */
export function sign(direction: Direction): number {
  return direction === "long" ? 1 : -1;
}

export function isFiniteNumber(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n);
}

/** IBKR 分层佣金的粗略估算：每股费率，但不低于单笔最低 */
export function estimateCommission(shares: number, settings: Settings): number {
  if (!shares || shares <= 0) return 0;
  return Math.max(settings.minCommission, shares * settings.commissionPerShare);
}

export interface PositionInput {
  direction: Direction;
  entry: number;
  stop: number;
  target: number | null;
  accountEquity: number;
  riskPct: number;
}

export interface PositionResult {
  valid: boolean;
  /** 阻止下单的硬错误 */
  errors: string[];
  /** 可以下单但需要注意的问题 */
  warnings: string[];
  riskPerShare: number;
  shares: number;
  /** 未取整的理论股数，用来说明取整损失了多少 */
  rawShares: number;
  cost: number;
  costPct: number;
  riskAmount: number;
  riskPctActual: number;
  commission: number;
  rr: number | null;
  targetProfit: number | null;
  /** 1R / 2R / 3R 对应的价格 */
  rLevels: { r: number; price: number; profit: number }[];
  /** 触发止损时账户剩余 */
  equityAfterStop: number;
}

/**
 * 仓位计算的唯一入口。
 * 核心公式：股数 = 账户净值 × 单笔风险% ÷ 每股风险
 * 取整一律向下，宁可少买一股也不让风险超标。
 */
export function calcPosition(
  input: PositionInput,
  settings: Settings,
): PositionResult {
  const { direction, entry, stop, target, accountEquity, riskPct } = input;
  const errors: string[] = [];
  const warnings: string[] = [];
  const dir = sign(direction);

  const empty: PositionResult = {
    valid: false,
    errors,
    warnings,
    riskPerShare: 0,
    shares: 0,
    rawShares: 0,
    cost: 0,
    costPct: 0,
    riskAmount: 0,
    riskPctActual: 0,
    commission: 0,
    rr: null,
    targetProfit: null,
    rLevels: [],
    equityAfterStop: accountEquity,
  };

  if (!isFiniteNumber(entry) || entry <= 0) errors.push("入场价需要大于 0");
  if (!isFiniteNumber(stop) || stop <= 0) errors.push("止损价需要大于 0");
  if (!isFiniteNumber(accountEquity) || accountEquity <= 0)
    errors.push("账户净值需要大于 0（去设置里填）");
  if (!isFiniteNumber(riskPct) || riskPct <= 0)
    errors.push("单笔风险比例需要大于 0");
  if (errors.length) return empty;

  // 止损必须在亏损的一侧：做多在下方，做空在上方
  const riskPerShare = (entry - stop) * dir;
  if (riskPerShare <= 0) {
    errors.push(
      direction === "long"
        ? "做多的止损价必须低于入场价"
        : "做空的止损价必须高于入场价",
    );
    return { ...empty, riskPerShare };
  }

  const riskBudget = (accountEquity * riskPct) / 100;
  const rawShares = riskBudget / riskPerShare;
  const shares = Math.floor(rawShares);

  if (shares < 1) {
    errors.push(
      "按当前风险预算算不出 1 股。要么止损太宽，要么账户/风险比例太小。",
    );
    return {
      ...empty,
      riskPerShare,
      rawShares,
      riskAmount: 0,
      equityAfterStop: accountEquity,
    };
  }

  const cost = shares * entry;
  const costPct = (cost / accountEquity) * 100;
  const riskAmount = shares * riskPerShare;
  const riskPctActual = (riskAmount / accountEquity) * 100;
  const commission = estimateCommission(shares, settings);

  const stopDistancePct = (riskPerShare / entry) * 100;
  if (stopDistancePct < 0.5)
    warnings.push(
      `止损距离只有 ${stopDistancePct.toFixed(2)}%，正常波动就可能把你扫出去`,
    );
  if (stopDistancePct > 20)
    warnings.push(
      `止损距离 ${stopDistancePct.toFixed(1)}%，太宽了，等于用很小的仓位赌一个很远的位置`,
    );
  if (costPct > settings.maxPositionPct)
    warnings.push(
      `仓位金额占账户 ${costPct.toFixed(1)}%，超过你设的单票上限 ${settings.maxPositionPct}%`,
    );
  if (costPct > 100)
    warnings.push("仓位金额超过账户净值，需要用到融资杠杆，现金账户下不了这单");
  if (commission > riskAmount * 0.1)
    warnings.push(
      `佣金约 ${commission.toFixed(2)}，占计划风险的 ${((commission / riskAmount) * 100).toFixed(0)}%，这笔交易性价比偏低`,
    );

  const rLevels = [1, 2, 3].map((r) => ({
    r,
    price: entry + dir * riskPerShare * r,
    profit: riskAmount * r,
  }));

  let rr: number | null = null;
  let targetProfit: number | null = null;
  if (isFiniteNumber(target) && target > 0) {
    const reward = (target - entry) * dir;
    if (reward <= 0) {
      warnings.push(
        direction === "long"
          ? "目标价低于入场价，做多方向反了"
          : "目标价高于入场价，做空方向反了",
      );
    } else {
      rr = reward / riskPerShare;
      targetProfit = reward * shares;
      if (rr < 1.5)
        warnings.push(
          `盈亏比只有 ${rr.toFixed(2)}R，长期需要很高的胜率才能打平`,
        );
    }
  }

  return {
    valid: true,
    errors,
    warnings,
    riskPerShare,
    shares,
    rawShares,
    cost,
    costPct,
    riskAmount,
    riskPctActual,
    commission,
    rr,
    targetProfit,
    rLevels,
    equityAfterStop: accountEquity - riskAmount - commission * 2,
  };
}

/** 从一笔交易的三段数据推导全部指标 */
export function tradeMetrics(trade: Trade): TradeMetrics {
  const dir = sign(trade.direction);
  const { plan, execution, exit } = trade;

  const riskPerShare = (plan.entry - plan.stop) * dir;
  const plannedCost = plan.shares * plan.entry;
  const plannedRiskAmount = plan.riskAmount;

  const plannedRR =
    plan.target && riskPerShare > 0
      ? ((plan.target - plan.entry) * dir) / riskPerShare
      : null;

  let actualRiskPerShare: number | null = null;
  let actualRiskAmount: number | null = null;
  let slippage: number | null = null;
  if (execution) {
    // 不用一笔未实现的利润抵消另一笔的风险。
    actualRiskPerShare = Math.max(0, (execution.entryPrice - (trade.currentStop ?? plan.stop)) * dir);
    actualRiskAmount = actualRiskPerShare * execution.shares;
    slippage = (execution.entryPrice - plan.entry) * dir;
  }

  const totalCommission =
    (execution?.commission ?? 0) + (exit?.commission ?? 0);

  let pnl: number | null = null;
  let pnlPct: number | null = null;
  let rMultiple: number | null = null;
  let isWin: boolean | null = null;

  if (execution && exit) {
    const gross = (exit.exitPrice - execution.entryPrice) * dir * execution.shares;
    pnl = gross - totalCommission;
    const cost = execution.entryPrice * execution.shares;
    pnlPct = cost > 0 ? (pnl / cost) * 100 : null;
    // 分母用计划风险：R 衡量的是"相对于我下单时愿意亏的钱赚了几倍"
    rMultiple = plannedRiskAmount > 0 ? pnl / plannedRiskAmount : null;
    isWin = pnl > 0;
  }

  return {
    riskPerShare,
    plannedCost,
    plannedRiskAmount,
    plannedRiskPct: plan.riskPct,
    plannedRR,
    actualRiskPerShare,
    actualRiskAmount,
    slippage,
    totalCommission,
    pnl,
    pnlPct,
    rMultiple,
    isWin,
  };
}

/** 当前所有持仓 + 待执行计划占用的风险总和（占账户 %） */
export function openRiskPct(trades: Trade[], accountEquity: number): number {
  if (accountEquity <= 0) return 0;
  const total = trades
    .filter((t) => t.status === "open" || t.status === "planned")
    .reduce((sum, t) => {
      const m = tradeMetrics(t);
      return sum + (m.actualRiskAmount ?? m.plannedRiskAmount);
    }, 0);
  return (total / accountEquity) * 100;
}
