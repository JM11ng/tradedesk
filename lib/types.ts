export type Direction = "long" | "short";

export type TradeStatus = "planned" | "open" | "closed" | "cancelled";

export type ExitReason =
  | "target"
  | "stop"
  | "trail"
  | "manual"
  | "time"
  | "partial";

/** 账户级设置，仓位计算的分母来源 */
export interface Settings {
  accountEquity: number;
  /** 单笔最大风险占账户比例，% */
  defaultRiskPct: number;
  /** 同时持仓的总风险上限，% */
  maxOpenRiskPct: number;
  /** 单个标的仓位金额上限占账户比例，%（防止单票过度集中） */
  maxPositionPct: number;
  currency: string;
  /** IBKR 分层佣金估算：每股费率与单笔最低 */
  commissionPerShare: number;
  minCommission: number;
  updatedAt: string;
}

/** 下单前必须成立的纪律条件 */
export interface PlanChecklist {
  [key: string]: boolean;
}

export interface TradePlan {
  entry: number;
  stop: number;
  target: number | null;
  shares: number;
  /** 计划风险金额（下单时锁定，之后所有 R 的分母） */
  riskAmount: number;
  riskPct: number;
  /** 建立计划时的账户净值，用于回溯当时的仓位比例 */
  accountEquityAtPlan: number;
  setup: string;
  timeframe: string;
  thesis: string;
  invalidation: string;
  confidence: number;
  checklist: PlanChecklist;
}

export interface TradeExecution {
  receiptId?: string;
  entryDate: string;
  entryPrice: number;
  shares: number;
  commission: number;
  note: string;
}

export interface TradeExit {
  receiptId?: string;
  exitDate: string;
  exitPrice: number;
  commission: number;
  reason: ExitReason;
}

export interface TradeReview {
  followedPlan: boolean;
  mistakes: string[];
  emotion: string;
  lesson: string;
  /** 执行质量打分 1-5，只评过程不评盈亏 */
  rating: number;
}

export interface Trade {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: TradeStatus;
  symbol: string;
  direction: Direction;
  plan: TradePlan;
  currentStop?: number;
  execution: TradeExecution | null;
  exit: TradeExit | null;
  review: TradeReview | null;
}

export interface AppData {
  receipts?: import("./brokers").Receipt[];
  schemaVersion: number;
  settings: Settings;
  trades: Trade[];
}

/** 由 plan/execution/exit 推导出来的指标，不落盘 */
export interface TradeMetrics {
  /** 每股风险 */
  riskPerShare: number;
  /** 计划仓位金额 */
  plannedCost: number;
  plannedRiskAmount: number;
  plannedRiskPct: number;
  plannedRR: number | null;
  /** 实际入场造成的每股风险（真实止损距离） */
  actualRiskPerShare: number | null;
  actualRiskAmount: number | null;
  /** 实际入场价 - 计划入场价，做多为正代表买贵了 */
  slippage: number | null;
  totalCommission: number;
  /** 已平仓的净盈亏（含佣金） */
  pnl: number | null;
  pnlPct: number | null;
  /** R 倍数，分母固定用计划风险金额 */
  rMultiple: number | null;
  isWin: boolean | null;
}
