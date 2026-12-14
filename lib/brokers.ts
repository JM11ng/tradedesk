import Papa from "papaparse";
import type { BrokerFill } from "./ibkr";
import type { Trade } from "./types";
export type Receipt = BrokerFill & {
  source: string;
  alias: string;
  time: string;
  feeKnown: boolean;
  deal: string;
};
export const families = [
  {
    name: "A 股交割单",
    sources: [
      "华泰证券",
      "中信证券",
      "国泰海通",
      "招商证券",
      "广发证券",
      "东方财富证券",
      "国信证券",
      "其他 A 股",
    ],
    currency: "CNY",
    example:
      "成交日期,成交时间,证券代码,买卖标志,成交数量,成交价格,佣金,印花税,过户费,成交编号\n20261208,10:01:03,000001,证券买入,100,11.30,5,0,0.01,C01\n20261210,13:10:12,000001,证券卖出,100,11.52,5,0.58,0.01,C02",
  },
  {
    name: "港美股",
    sources: ["富途", "moomoo", "老虎证券", "长桥"],
    currency: "HKD",
    example:
      "成交時間,代碼,方向,成交數量,成交均價,總費用,幣種,成交編號\n2026-12-10 10:32:17,00700,買入,100,405.20,18.25,HKD,H100\n2026-12-10 11:51:02,MSFT,Sell,12,410.00,1,USD,H101",
  },
  {
    name: "美国",
    sources: ["Robinhood", "Schwab", "Fidelity", "Webull", "IBKR 文件"],
    currency: "USD",
    example:
      'Activity Date,Instrument,Trans Code,Quantity,Price,Amount\n12/10/2026,MSFT,Sell,12,$410.00,"$4,920.00"\n12/11/2026,NVDA,Sell,40,$121.50,"$4,860.00"\n12/11/2026,AMD,CDIV,,,2.50',
  },
  {
    name: "加拿大",
    sources: ["Wealthsimple", "Questrade"],
    currency: "CAD",
    example:
      "transaction_date,symbol,sub_type,quantity,unit_price,commission,currency\n2026-12-10,RY,BUY,5,153.70,0,CAD\n2026-12-11,NVDA,SELL,40,121.50,1,USD",
  },
  {
    name: "其他券商",
    sources: ["自定义"],
    currency: "",
    example:
      "Date,Symbol,Side,Quantity,Price,Fees,Currency,Trade ID\n2026-12-10,MSFT,SELL,12,410,1,USD,T100",
  },
];
export const examples: Record<string, string> = {
  Schwab:
    "Date,Action,Symbol,Quantity,Price,Fees & Comm\n12/11/2026,Sell,NVDA,40,$121.50,$1.20",
  Fidelity:
    "Run Date,Action,Symbol,Quantity,Price ($),Commission ($),Fees ($)\n12/11/2026,YOU SOLD NVIDIA CORP (NVDA),NVDA,-40,121.50,0,0.02",
  Questrade:
    "Trade Date,Action,Symbol,Quantity,Price,Commission,Currency\n2026-12-10,Buy,RY,5,153.70,-1,CAD\n2026-12-11,Sell,NVDA,-40,121.50,-1,USD",
  "IBKR 文件":
    "TradeDate,Symbol,Buy/Sell,Quantity,TradePrice,IBCommission,Currency,TradeID\n20261211,NVDA,SELL,-40,121.50,-1,USD,I991",
  Webull:
    "Filled Time,Symbol,Side,Filled Qty,Avg Price,Currency\n12/11/2026 10:30:00,NVDA,Sell,40,121.50,USD",
};
export const columns = {
  date: [
    "成交日期",
    "交易日期",
    "交割日期",
    "成交日期时间",
    "成交日期時間",
    "成交时间",
    "成交時間",
    "发生日期",
    "日期",
    "trade date",
    "transaction date",
    "activity date",
    "filled time",
    "date/time",
    "execution time",
    "run date",
    "date",
  ],
  symbol: [
    "证券代码",
    "证券编码",
    "股东证券代码",
    "股票代号",
    "證券代碼",
    "股票代码",
    "股票代碼",
    "代码",
    "代碼",
    "证券代号",
    "symbol",
    "ticker",
    "instrument",
    "stock code",
    "security code",
  ],
  side: [
    "买卖标志",
    "买卖",
    "买卖性质",
    "交易方式",
    "业务类型",
    "操作方向",
    "买卖方向",
    "买卖类别",
    "交易方向",
    "交易类别",
    "委托类别",
    "操作",
    "业务名称",
    "方向",
    "買賣方向",
    "買賣",
    "side",
    "buy/sell",
    "action",
    "trans code",
    "sub type",
    "transaction type",
    "type",
    "activity type",
  ],
  qty: [
    "成交数量",
    "成交数量(股)",
    "成交股数(股)",
    "发生数量",
    "成交量",
    "成交數量",
    "成交股数",
    "数量",
    "數量",
    "filled qty",
    "filled quantity",
    "filled",
    "quantity",
    "qty",
    "shares",
  ],
  price: [
    "成交价格",
    "成交价格(元)",
    "成交均价(元)",
    "成交单价",
    "成交價格",
    "成交均价",
    "成交均價",
    "成交价",
    "成交價",
    "均价",
    "均價",
    "价格",
    "avg price",
    "avg filled price",
    "average price",
    "filled price",
    "trade price",
    "unit price",
    "price ($)",
    "price",
  ],
  currency: [
    "币种",
    "幣種",
    "货币",
    "貨幣",
    "成交币种",
    "交易币种",
    "currency",
    "trade currency",
    "currency code",
    "transaction currency",
    "security currency",
  ],
  time: ["成交时间", "成交時間", "时间", "time", "trade time"],
  deal: [
    "成交编号",
    "成交編號",
    "成交序号",
    "成交号码",
    "成交号",
    "execution id",
    "trade id",
    "deal id",
    "fill id",
    "transaction id",
  ],
  total: [
    "总费用",
    "總費用",
    "费用合计",
    "费用总计",
    "合计费用",
    "fees & comm",
    "total fees",
    "commission and fees",
    "total commission",
  ],
  commission: [
    "佣金",
    "佣金(元)",
    "交易手续费",
    "手续费",
    "手续费用",
    "傭金",
    "手續費",
    "交易佣金",
    "commission",
    "commission ($)",
    "ibcommission",
  ],
  tax: ["印花税", "印花稅", "stamp duty", "tax"],
  transfer: ["过户费", "過戶費", "transfer fee"],
  other: [
    "其他费",
    "其他费用",
    "平台使用费",
    "平台费",
    "fees",
    "fees ($)",
    "fee",
    "other fees",
    "交易费",
    "交易費",
  ],
  status: ["状态", "狀態", "订单状态", "委托状态", "status", "order status"],
  asset: [
    "资产类别",
    "资产类型",
    "证券类型",
    "asset category",
    "asset class",
    "security type",
    "asset type",
  ],
};
export type Key = keyof typeof columns;
export type Mapping = Record<Key, number>;
export const fields = Object.keys(columns) as Key[];
export const names = [
  "成交日期",
  "证券代码",
  "买卖方向",
  "成交数量",
  "成交价格",
  "币种",
  "成交时间",
  "成交编号",
  "总费用",
  "佣金",
  "印花税",
  "过户费",
  "其他费",
  "成交状态",
  "资产类别",
];
const norm = (s: string) => s.toLowerCase().replace(/[\s_()（）$./&-]/g, "");
// A broker may use several plausible columns. Prefer transaction dates and executed prices.
const profile: Record<string, Partial<Record<Key, string[]>>> = {
  Wealthsimple: {
    date: ["transaction_date"],
    side: ["sub_type", "transaction_type"],
    price: ["unit_price"],
    currency: ["security_currency", "currency"],
  },
  Questrade: { date: ["Trade Date"], side: ["Action"], price: ["Price"] },
  Robinhood: {
    date: ["Activity Date"],
    side: ["Trans Code"],
    symbol: ["Instrument"],
  },
  Fidelity: { date: ["Trade Date", "Run Date"], side: ["Action"] },
  Webull: {
    date: ["Filled Time"],
    price: ["Avg Price"],
    qty: ["Filled Qty", "Filled"],
  },
  Schwab: { date: ["Date"], side: ["Action"], total: ["Fees & Comm"] },
  "IBKR 文件": {
    price: ["TradePrice"],
    date: ["TradeDate"],
    deal: ["TradeID"],
    side: ["Buy/Sell"],
    commission: ["IBCommission"],
  },
};
export function guess(header: string[], source = "") {
  const h = header.map(norm);
  const out = {} as Mapping;
  for (const k of fields)
    out[k] =
      [...(profile[source]?.[k] ?? []), ...columns[k]]
        .map((a) => h.indexOf(norm(a)))
        .find((i) => i >= 0) ?? -1;
  if (out.time === out.date) out.time = -1;
  return out;
}
export function parseText(s: string) {
  const parsed = Papa.parse<string[]>(s.replace(/^\uFEFF/, "").trim(), {
    skipEmptyLines: "greedy",
    delimitersToGuess: [",", "\t", ";", "|"],
  });
  if (parsed.errors.some((e) => e.type === "Quotes"))
    throw Error("引号不完整，请重新导出文件。");
  return parsed.data.map((r) => r.map((c) => c.trim()));
}
export function findHeader(rows: string[][]) {
  let best = 0,
    score = 0;
  rows.slice(0, 40).forEach((row, i) => {
    const m = guess(row);
    const s = fields.slice(0, 5).filter((k) => m[k] >= 0).length;
    if (s > score) {
      best = i;
      score = s;
    }
  });
  return best;
}
export async function readFile(file: File) {
  if (file.size > 5 * 1024 * 1024) throw Error("文件超过 5 MB，请按月导出。");
  if (/\.xlsx$/i.test(file.name)) {
    const { default: read } = await import("read-excel-file/browser");
    const book = await read(file);
    return book.map((s) => ({
      title: s.sheet,
      rows: s.data.map((row) =>
        row.map((c) =>
          c instanceof Date
            ? c.toISOString().slice(0, 19).replace("T", " ")
            : String(c ?? "").trim(),
        ),
      ),
    }));
  }
  if (!/\.(csv|tsv|txt)$/i.test(file.name))
    throw Error("请另存为 CSV 或 XLSX 再导入。");
  const b = await file.arrayBuffer(),
    bytes = new Uint8Array(b);
  let s = "";
  try {
    s = new TextDecoder(
      bytes[0] === 255 && bytes[1] === 254 ? "utf-16le" : "utf-8",
      { fatal: true },
    ).decode(b);
  } catch {
    s = new TextDecoder("gb18030", { fatal: true }).decode(b);
  }
  return [{ title: file.name, rows: parseText(s) }];
}
function number(raw: string) {
  const s = raw
    .replace(/^(?:US\$|CA\$|HK\$|[$¥￥]|USD|CAD|CNY|HKD)\s*/i, "")
    .replace(/^\(([\d.,]+)\)$/, "-$1");
  if (!/^[+-]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d*)?|\.\d+)$/.test(s))
    return NaN;
  return Number(s.replaceAll(",", ""));
}
function day(s: string, mdy: boolean) {
  const a = s.match(/^(\d{4})[-/.年]?(\d{1,2})[-/.月]?(\d{1,2})日?(?:[T ;]|$)/);
  const b = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?:[T ]|$)/);
  if (!a && !b) return "";
  const [y, m, d] = a ? a.slice(1) : [b![3], b![mdy ? 1 : 2], b![mdy ? 2 : 1]];
  const date = [y, m.padStart(2, "0"), d.padStart(2, "0")].join("-");
  const test = new Date(date + "T00:00:00Z");
  return !isNaN(+test) && test.toISOString().startsWith(date) ? date : "";
}
export const currencies = [
  "CNY",
  "HKD",
  "USD",
  "CAD",
  "EUR",
  "GBP",
  "JPY",
  "SGD",
  "AUD",
];
const cn: Record<string, string> = {
  人民币: "CNY",
  人民幣: "CNY",
  RMB: "CNY",
  美元: "USD",
  美金: "USD",
  港币: "HKD",
  港元: "HKD",
  港幣: "HKD",
  加元: "CAD",
  加币: "CAD",
};
export function validReceipt(f: Receipt) {
  return (
    !!f &&
    [
      "source",
      "alias",
      "time",
      "date",
      "symbol",
      "currency",
      "id",
      "deal",
    ].every((k) => typeof f[k as keyof Receipt] === "string") &&
    ["buy", "sell"].includes(f.side) &&
    Number.isFinite(f.quantity) &&
    f.quantity > 0 &&
    Number.isFinite(f.price) &&
    f.price > 0 &&
    Number.isFinite(f.commission) &&
    f.commission >= 0 &&
    currencies.includes(f.currency)
  );
}
export type Result = {
  row: number;
  reason?: string;
  item?: Receipt;
  warning?: string;
};
export function parseRows(
  rows: string[][],
  m: Mapping,
  source: string,
  alias: string,
  fallback: string,
  mdy: boolean,
  saved: Receipt[],
  offset: number,
) {
  const ids = new Map(saved.map((f) => [f.id, f]));
  const records: Result[] = [];
  for (const [i, row] of rows.entries()) {
    const rowNo = i + offset;
    const skip = (reason: string) => records.push({ row: rowNo, reason });
    const get = (k: Key) => row[m[k]]?.trim() || "";
    const action = get("side").toUpperCase();
    const buy =
      /^(BUY|B|BOT|BOUGHT|BUY TO COVER|买入|買入|证券买入|股票买入|证券买进|买进|买|買|买入成交|買入成交)$/.test(
        action,
      ) || action.startsWith("YOU BOUGHT ");
    const sell =
      /^(SELL|S|SLD|SOLD|SELL SHORT|卖出|賣出|证券卖出|股票卖出|卖|賣|卖出成交|賣出成交)$/.test(
        action,
      ) || action.startsWith("YOU SOLD ");
    if (!buy && !sell) {
      skip("非买卖记录或方向不明");
      continue;
    }
    if (
      get("status") &&
      !/^(filled|executed|成交|已成交|全部成交|已全部成交|完全成交|全成|已成|已完成)$/i.test(
        get("status"),
      )
    ) {
      skip("非完整成交");
      continue;
    }
    if (
      get("asset") &&
      !/^(stk|stock|stocks|equity|equities|etf|股票|证券|普通股|基金)$/i.test(
        get("asset"),
      )
    ) {
      skip("非股票或 ETF");
      continue;
    }
    const date = day(get("date"), mdy);
    if (!date) {
      skip("日期无效，请检查月日顺序");
      continue;
    }
    const rawCurrency = get("currency").toUpperCase() || fallback;
    const currency = cn[rawCurrency] ?? rawCurrency;
    if (!currencies.includes(currency)) {
      skip("缺少或无法识别币种");
      continue;
    }
    let symbol = get("symbol")
      .replace(/^['’]/, "")
      .replace(/^="([\w.]+)"$/, "$1")
      .toUpperCase();
    if (/^\d+$/.test(symbol) && ["CNY", "HKD"].includes(currency))
      symbol = symbol.padStart(currency === "CNY" ? 6 : 5, "0");
    if (!/^[A-Z0-9][A-Z0-9.\-:/]{0,25}$/.test(symbol)) {
      skip("证券代码无效");
      continue;
    }
    const quantity = Math.abs(number(get("qty"))),
      price = number(get("price"));
    if (!(quantity > 0 && price > 0 && Number.isFinite(quantity * price))) {
      skip("价格或数量无效");
      continue;
    }
    const pricePrefix = get("price")
      .match(/^(USD|CNY|CAD|HKD|HK\$|US\$|CA\$|¥|￥)/i)?.[0]
      .toUpperCase();
    const prefixes: Record<string, string> = {
      US$: "USD",
      CA$: "CAD",
      HK$: "HKD",
      "¥": "CNY",
      "￥": "CNY",
    };
    if (pricePrefix && (prefixes[pricePrefix] ?? pricePrefix) !== currency) {
      skip("单价货币与币种不符");
      continue;
    }
    const feeFields: Key[] = get("total")
      ? ["total"]
      : ["commission", "tax", "transfer", "other"];
    const values = feeFields.map(get).filter(Boolean);
    const commission = Number(
      values.reduce((a, v) => a + Math.abs(number(v)), 0).toFixed(8),
    );
    if (!Number.isFinite(commission)) {
      skip("费用字段无效");
      continue;
    }
    const feeKnown =
      values.length > 0 &&
      feeFields.filter((k) => m[k] >= 0).every((k) => get(k) !== "");
    const time =
      get("time") || get("date").match(/\d{1,2}:\d\d(?::\d\d)?/)?.[0] || "";
    const deal = get("deal"),
      side = buy ? "buy" : "sell";
    const id = JSON.stringify([
      source,
      alias,
      currency,
      date,
      ...(deal
        ? ["id", deal]
        : [
            "row",
            time === "00:00:00" ? "" : time,
            symbol,
            side,
            quantity,
            price,
          ]),
    ]);
    const item: Receipt = {
      id,
      symbol,
      side,
      date,
      quantity,
      price,
      commission,
      currency,
      assetCategory: "STK",
      description: "",
      source,
      alias,
      time,
      deal,
      feeKnown,
    };
    const prev = ids.get(id);
    if (prev) {
      skip(
        prev.price !== price ||
          prev.quantity !== quantity ||
          prev.symbol !== symbol ||
          prev.side !== side ||
          prev.commission !== commission
          ? "相同编号或指纹，数据有冲突"
          : deal
            ? "重复成交编号"
            : "疑似重复，请核对成交编号",
      );
      continue;
    }
    ids.set(id, item);
    records.push({
      row: rowNo,
      item,
      warning: feeKnown ? undefined : "费用缺失",
    });
  }
  return records;
}
export function candidates(
  f: Receipt,
  trades: Trade[],
  currency: string,
  all: Receipt[],
) {
  if (currency !== f.currency) return [];
  return trades.filter((t) => {
    if (t.symbol.toUpperCase() !== f.symbol) return false;
    const opening = (t.direction === "long") === (f.side === "buy");
    if (opening) return t.status === "planned" && t.plan.shares === f.quantity;
    const e = t.execution,
      linked = all.find((r) => r.id === e?.receiptId);
    return (
      t.status === "open" &&
      e &&
      e.shares === f.quantity &&
      e.entryDate <= f.date &&
      (!linked ||
        (linked.alias === f.alias &&
          linked.source === f.source &&
          linked.currency === f.currency))
    );
  });
}
