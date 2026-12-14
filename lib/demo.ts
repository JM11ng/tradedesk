import { estimateCommission, sign } from "./calc";
import { DEFAULT_SETTINGS, SCHEMA_VERSION } from "./constants";
import { newId } from "./storage";
import type { AppData, Direction, ExitReason, Trade } from "./types";

interface Seed {
  symbol: string;
  direction: Direction;
  entry: number;
  stop: number;
  target: number;
  setup: string;
  timeframe: string;
  thesis: string;
  invalidation: string;
  confidence: number;
  daysAgo: number;
  hold: number;
  slippage: number;
  exitPrice: number;
  reason: ExitReason;
  followedPlan: boolean;
  mistakes: string[];
  emotion: string;
  lesson: string;
  rating: number;
}

const SEEDS: Seed[] = [
  {
    symbol: "NVDA", direction: "long", entry: 118.4, stop: 113.2, target: 132,
    setup: "突破回踩", timeframe: "1-2 周",
    thesis: "放量突破前高后缩量回踩 20 日线，量能结构完整",
    invalidation: "放量跌破 20 日线",
    confidence: 4, daysAgo: 62, hold: 9, slippage: 0.12, exitPrice: 131.6,
    reason: "target", followedPlan: true, mistakes: [], emotion: "平静",
    lesson: "按计划持有到目标位，中途震荡没被洗出去，这次做得对", rating: 5,
  },
  {
    symbol: "TSLA", direction: "long", entry: 246.5, stop: 238, target: 268,
    setup: "均线支撑反弹", timeframe: "1-3 天",
    thesis: "回踩 50 日线缩量企稳",
    invalidation: "收盘跌破 50 日线",
    confidence: 3, daysAgo: 55, hold: 2, slippage: 0.9, exitPrice: 237.1,
    reason: "stop", followedPlan: true, mistakes: [], emotion: "犹豫",
    lesson: "止损执行到位，亏损控制在 1R 以内，是一笔合格的亏损单", rating: 4,
  },
  {
    symbol: "AMD", direction: "long", entry: 162, stop: 156.5, target: 178,
    setup: "突破回踩", timeframe: "1-2 周",
    thesis: "跟随板块走强，突破颈线",
    invalidation: "回落到颈线之下",
    confidence: 3, daysAgo: 48, hold: 6, slippage: 1.8, exitPrice: 154.2,
    reason: "stop", followedPlan: false, mistakes: ["追高进场", "没按计划止损"],
    emotion: "兴奋",
    lesson: "开盘直接市价追进去，比计划价高了 1.8，止损位当天就被打穿还多扛了半天", rating: 2,
  },
  {
    symbol: "SPY", direction: "short", entry: 578, stop: 584, target: 562,
    setup: "区间上沿做空", timeframe: "1-3 天",
    thesis: "触及区间上沿且量能背离",
    invalidation: "放量站上区间上沿",
    confidence: 3, daysAgo: 40, hold: 3, slippage: -0.3, exitPrice: 566.4,
    reason: "manual", followedPlan: true, mistakes: ["提前止盈"], emotion: "焦虑",
    lesson: "到 1.9R 就慌着平了，第二天真跌到目标位。以后到目标价再走，或者用移动止损", rating: 3,
  },
  {
    symbol: "AAPL", direction: "long", entry: 228.3, stop: 222.5, target: 242,
    setup: "财报后延续", timeframe: "1-2 周",
    thesis: "财报超预期后回踩缺口不补",
    invalidation: "缺口被完全回补",
    confidence: 4, daysAgo: 33, hold: 11, slippage: 0.05, exitPrice: 241.2,
    reason: "target", followedPlan: true, mistakes: [], emotion: "平静",
    lesson: "耐心拿满，形态和预期完全兑现", rating: 5,
  },
  {
    symbol: "COIN", direction: "long", entry: 305, stop: 288, target: 350,
    setup: "超跌反弹", timeframe: "1-3 天",
    thesis: "币价企稳，超跌后抢反弹",
    invalidation: "币价再创新低",
    confidence: 2, daysAgo: 26, hold: 1, slippage: 2.5, exitPrice: 286,
    reason: "stop", followedPlan: false, mistakes: ["FOMO", "仓位过大", "计划外交易"],
    emotion: "不甘心",
    lesson: "AMD 亏完当天就想扳回来，仓位还开大了。这是典型的报复性交易", rating: 1,
  },
  {
    symbol: "MSFT", direction: "long", entry: 424, stop: 415, target: 448,
    setup: "趋势跟随", timeframe: "1 个月以上",
    thesis: "长期上升通道下沿，基本面无瑕疵",
    invalidation: "跌破上升通道",
    confidence: 4, daysAgo: 18, hold: 12, slippage: -0.2, exitPrice: 446.5,
    reason: "trail", followedPlan: true, mistakes: [], emotion: "自信",
    lesson: "移动止损跟到 2.4R 才被打掉，比死等目标价更舒服", rating: 5,
  },
  {
    symbol: "META", direction: "short", entry: 604, stop: 616, target: 572,
    setup: "区间上沿做空", timeframe: "1-3 天",
    thesis: "冲高滞涨，日线出现长上影",
    invalidation: "放量新高",
    confidence: 3, daysAgo: 9, hold: 4, slippage: 0.4, exitPrice: 617.8,
    reason: "stop", followedPlan: false, mistakes: ["逆势做单", "没按计划止损"],
    emotion: "不甘心",
    lesson: "大盘明显走强的时候去做空强势股，硬扛了 1.3R 才认输", rating: 2,
  },
];

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

/** 生成一份能把所有统计功能跑起来的示例数据 */
export function demoData(): AppData {
  const settings = { ...DEFAULT_SETTINGS, accountEquity: 25000, defaultRiskPct: 1 };
  const trades: Trade[] = SEEDS.map((s) => {
    const dir = sign(s.direction);
    const riskPerShare = (s.entry - s.stop) * dir;
    const shares = Math.floor((settings.accountEquity * settings.defaultRiskPct) / 100 / riskPerShare);
    const riskAmount = shares * riskPerShare;
    const entryDate = isoDaysAgo(s.daysAgo);
    const exitDate = isoDaysAgo(Math.max(0, s.daysAgo - s.hold));
    const createdAt = new Date(`${entryDate}T13:30:00Z`).toISOString();

    return {
      id: newId(),
      createdAt,
      updatedAt: createdAt,
      status: "closed",
      symbol: s.symbol,
      direction: s.direction,
      plan: {
        entry: s.entry,
        stop: s.stop,
        target: s.target,
        shares,
        riskAmount,
        riskPct: (riskAmount / settings.accountEquity) * 100,
        accountEquityAtPlan: settings.accountEquity,
        setup: s.setup,
        timeframe: s.timeframe,
        thesis: s.thesis,
        invalidation: s.invalidation,
        confidence: s.confidence,
        checklist: {
          hasStop: true,
          riskWithinLimit: true,
          exitDefined: true,
          notEmotional: s.followedPlan,
          marketAligned: s.followedPlan,
          noEarnings: true,
          liquidity: true,
        },
      },
      execution: {
        entryDate,
        entryPrice: Number((s.entry + s.slippage * dir).toFixed(2)),
        shares,
        commission: estimateCommission(shares, settings),
        note: "",
      },
      exit: {
        exitDate,
        exitPrice: s.exitPrice,
        commission: estimateCommission(shares, settings),
        reason: s.reason,
      },
      review: {
        followedPlan: s.followedPlan,
        mistakes: s.mistakes,
        emotion: s.emotion,
        lesson: s.lesson,
        rating: s.rating,
      },
    } satisfies Trade;
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return { schemaVersion: SCHEMA_VERSION, settings, trades };
}
