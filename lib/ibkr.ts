import { XMLParser } from "fast-xml-parser";
import type { Direction, Trade } from "./types";

/**
 * 盈透 Flex Web Service 的解析与匹配。
 *
 * 为什么是 Flex 而不是 TWS API / Client Portal Gateway：
 * 后两者都必须在本地跑一个桌面进程并定期重新登录，部署在 Vercel 上的
 * 无服务器应用根本调不到。Flex 是纯 HTTPS 拉报表，而且设计上只读 ——
 * 这个 Token 拿不到下单权限。
 */

export type FillSide = "buy" | "sell";

/** 从券商报表里归一化出来的一条成交 */
export interface BrokerFill {
  /** 券商侧的成交 ID，用来去重 */
  id: string;
  symbol: string;
  /** YYYY-MM-DD */
  date: string;
  side: FillSide;
  quantity: number;
  price: number;
  /** 一律取正数，IBKR 报表里佣金是负的 */
  commission: number;
  currency: string;
  assetCategory: string;
  description: string;
}

export function openingSide(direction: Direction): FillSide {
  return direction === "long" ? "buy" : "sell";
}

export function closingSide(direction: Direction): FillSide {
  return direction === "long" ? "sell" : "buy";
}

function toArray<T>(v: T | T[] | undefined | null): T[] {
  if (v === undefined || v === null) return [];
  return Array.isArray(v) ? v : [v];
}

function num(v: unknown): number {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
  return Number.isFinite(n) ? n : 0;
}

/** IBKR 的日期有 20260715 和 2026-07-15 两种写法，还可能带时间 */
function normalizeDate(raw: unknown): string {
  const s = String(raw ?? "").trim();
  if (!s) return "";
  const compact = s.match(/^(\d{4})(\d{2})(\d{2})/);
  if (compact) return `${compact[1]}-${compact[2]}-${compact[3]}`;
  const dashed = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (dashed) return dashed[0];
  return s.slice(0, 10);
}

/** buySell 可能是 "BUY"、"SELL"、"BUY (Ca.)" 之类 */
function normalizeSide(raw: unknown, quantity: number): FillSide | null {
  const s = String(raw ?? "").trim().toUpperCase();
  if (s.startsWith("BUY")) return "buy";
  if (s.startsWith("SELL")) return "sell";
  // 有些报表不给 buySell，只靠数量正负
  if (quantity > 0) return "buy";
  if (quantity < 0) return "sell";
  return null;
}

interface RawTrade {
  [key: string]: unknown;
}

/** Flex 报表里可能报错，这些是要区分对待的状态 */
export interface FlexError {
  code: string;
  message: string;
  /** 报表还在生成，稍后重试即可 */
  retryable: boolean;
}

export function parseFlexError(xml: string): FlexError | null {
  if (!/<Status>\s*(Warn|Fail)\s*<\/Status>/i.test(xml)) return null;
  const code = xml.match(/<ErrorCode>\s*(.*?)\s*<\/ErrorCode>/i)?.[1] ?? "";
  // 用 [\s\S] 而不是 . 加 s 标志，后者需要 ES2018 以上的编译目标
  const message =
    xml.match(/<ErrorMessage>\s*([\s\S]*?)\s*<\/ErrorMessage>/i)?.[1] ??
    "盈透返回了未知错误";
  // 1019 = 报表生成中
  return { code, message, retryable: code === "1019" };
}

export function parseSendRequest(xml: string): {
  referenceCode: string;
  url: string;
} | null {
  const referenceCode = xml.match(
    /<ReferenceCode>\s*(.*?)\s*<\/ReferenceCode>/i,
  )?.[1];
  if (!referenceCode) return null;
  const url =
    xml.match(/<Url>\s*(.*?)\s*<\/Url>/i)?.[1] ??
    "https://ndcdyn.interactivebrokers.com/AccountManagement/FlexWebService/GetStatement";
  return { referenceCode, url };
}

/**
 * 从 Flex 报表 XML 里抽出成交列表。
 * 兼容 Trades/Trade 和 TradeConfirms/TradeConfirm 两种查询类型，
 * 以及 FlexStatement 是单个还是数组。
 */
export function parseFlexTrades(xml: string): BrokerFill[] {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "",
    parseAttributeValue: false,
    trimValues: true,
  });

  let doc: Record<string, unknown>;
  try {
    doc = parser.parse(xml) as Record<string, unknown>;
  } catch {
    return [];
  }

  const response = (doc.FlexQueryResponse ?? doc) as Record<string, unknown>;
  const statementsNode = (response.FlexStatements ??
    response.FlexStatement) as Record<string, unknown> | undefined;
  const statements = toArray(
    (statementsNode?.FlexStatement ?? statementsNode) as
      | Record<string, unknown>
      | Record<string, unknown>[]
      | undefined,
  );

  const raw: RawTrade[] = [];
  for (const st of statements) {
    if (!st || typeof st !== "object") continue;
    const tradesNode = st.Trades as Record<string, unknown> | undefined;
    const confirmsNode = st.TradeConfirms as Record<string, unknown> | undefined;
    raw.push(...toArray(tradesNode?.Trade as RawTrade | RawTrade[]));
    raw.push(
      ...toArray(confirmsNode?.TradeConfirm as RawTrade | RawTrade[]),
    );
  }

  const fills: BrokerFill[] = [];
  for (const t of raw) {
    const quantity = num(t.quantity);
    const side = normalizeSide(t.buySell, quantity);
    const symbol = String(t.symbol ?? t.underlyingSymbol ?? "").trim();
    const price = num(t.tradePrice ?? t.price);
    if (!side || !symbol || price <= 0) continue;

    fills.push({
      id: String(t.tradeID ?? t.transactionID ?? `${symbol}-${t.tradeDate}-${price}`),
      symbol: symbol.toUpperCase(),
      date: normalizeDate(t.tradeDate ?? t.dateTime ?? t.settleDateTarget),
      side,
      quantity: Math.abs(quantity),
      price,
      commission: Math.abs(num(t.ibCommission ?? t.commission)),
      currency: String(t.currency ?? t.ibCommissionCurrency ?? "USD"),
      assetCategory: String(t.assetCategory ?? "STK"),
      description: String(t.description ?? ""),
    });
  }

  // 同一天同一标的可能有多笔，按日期倒序方便人看
  return fills.sort((a, b) => b.date.localeCompare(a.date));
}

export type MatchKind = "open" | "close";

export interface FillMatch {
  fill: BrokerFill;
  /** 这条成交能落到哪些已有记录上 */
  openCandidates: Trade[];
  closeCandidates: Trade[];
  /** 已经导入过（execution/exit 的价格和数量都对得上） */
  alreadyImported: boolean;
}

function sameNumber(a: number, b: number, tolerance = 0.005) {
  return Math.abs(a - b) < tolerance;
}

/**
 * 把成交和已有的交易记录对上。
 * 只做候选推荐，最终落哪一条由人点确认 —— 自动写进日志太容易搞脏数据。
 */
export function matchFills(fills: BrokerFill[], trades: Trade[]): FillMatch[] {
  return fills.map((fill) => {
    const openCandidates = trades.filter(
      (t) =>
        t.status === "planned" &&
        t.symbol.toUpperCase() === fill.symbol &&
        openingSide(t.direction) === fill.side,
    );

    const closeCandidates = trades.filter(
      (t) =>
        t.status === "open" &&
        t.symbol.toUpperCase() === fill.symbol &&
        closingSide(t.direction) === fill.side && t.execution?.shares === fill.quantity && t.execution.entryDate <= fill.date && !t.execution.receiptId,
    );

    const alreadyImported = trades.some(
      (t) =>
        t.symbol.toUpperCase() === fill.symbol &&
        ((t.execution &&
          sameNumber(t.execution.entryPrice, fill.price) &&
          t.execution.shares === fill.quantity &&
          t.execution.entryDate === fill.date) ||
          (t.exit &&
            sameNumber(t.exit.exitPrice, fill.price) &&
            t.exit.exitDate === fill.date)),
    );

    return { fill, openCandidates, closeCandidates, alreadyImported };
  });
}

/** 用成交填充「实际成交」，状态推进到持仓中 */
export function applyAsExecution(trade: Trade, fill: BrokerFill): Trade {
  return {
    ...trade,
    status: "open",
    execution: {
      entryDate: fill.date,
      entryPrice: fill.price,
      shares: fill.quantity,
      commission: fill.commission,
      note: trade.execution?.note ?? "",
    },
  };
}

/** 用成交填充「平仓」，状态推进到已平仓 */
export function applyAsExit(trade: Trade, fill: BrokerFill): Trade {
  return {
    ...trade,
    status: "closed",
    exit: {
      exitDate: fill.date,
      exitPrice: fill.price,
      commission: fill.commission,
      // 离场原因券商不知道，留给人在复盘时改
      reason: trade.exit?.reason ?? "manual",
    },
  };
}
