import type { ExitReason, Settings } from "./types";

export const STORAGE_KEY = "tradedesk:v1";
export const SCHEMA_VERSION = 1;

export const DEFAULT_SETTINGS: Settings = {
  accountEquity: 10000,
  defaultRiskPct: 1,
  maxOpenRiskPct: 6,
  maxPositionPct: 25,
  currency: "USD",
  commissionPerShare: 0.005,
  minCommission: 1,
  updatedAt: new Date(0).toISOString(),
};

/** 下单前逐条确认，任何一条不成立就不该进场 */
export const CHECKLIST_ITEMS: { key: string; label: string }[] = [
  { key: "hasStop", label: "止损位是技术位，不是随手画的" },
  { key: "riskWithinLimit", label: "单笔风险没超过设定上限" },
  { key: "noEarnings", label: "持仓期内没有财报 / 重大事件" },
  { key: "marketAligned", label: "方向不与大盘 / 板块明显冲突" },
  { key: "exitDefined", label: "止盈和离场条件已经写清楚" },
  { key: "notEmotional", label: "不是追涨、报复性或 FOMO 交易" },
  { key: "liquidity", label: "流动性足够，滑点可控" },
];

export const MISTAKE_TAGS = [
  "追高进场",
  "没按计划止损",
  "提前止盈",
  "仓位过大",
  "报复性交易",
  "FOMO",
  "逆势做单",
  "财报前持仓",
  "计划外交易",
  "移动止损反而放大亏损",
  "重复同一个错误",
  "盯盘过度、被噪音影响",
];

export const EMOTION_TAGS = [
  "平静",
  "犹豫",
  "兴奋",
  "焦虑",
  "不甘心",
  "自信",
  "无聊",
];

export const SETUP_PRESETS = [
  "突破回踩",
  "均线支撑反弹",
  "区间下沿做多",
  "区间上沿做空",
  "趋势跟随",
  "财报后延续",
  "超跌反弹",
  "其他",
];

export const TIMEFRAME_PRESETS = ["日内", "1-3 天", "1-2 周", "1 个月以上"];

export const EXIT_REASON_LABELS: Record<ExitReason, string> = {
  target: "到达目标价",
  stop: "触发止损",
  trail: "移动止损离场",
  manual: "主观离场",
  time: "时间到期离场",
  partial: "部分了结后清仓",
};

export const STATUS_LABELS: Record<string, string> = {
  planned: "计划中",
  open: "持仓中",
  closed: "已平仓",
  cancelled: "已放弃",
};
