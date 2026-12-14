import {validReceipt} from "./brokers";
import { DEFAULT_SETTINGS, SCHEMA_VERSION, STORAGE_KEY } from "./constants";
import type { AppData, Settings, Trade } from "./types";

export function emptyData(): AppData {
  return {
    schemaVersion: SCHEMA_VERSION,
    settings: { ...DEFAULT_SETTINGS },
    trades: [],
  };
}

/** 宽松解析：字段缺失就补默认值，坏数据不应该让整个 App 白屏 */
export function normalize(raw: unknown): AppData {
  const base = emptyData();
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Partial<AppData>;

  const settings: Settings = {
    ...base.settings,
    ...(typeof obj.settings === "object" && obj.settings ? obj.settings : {}),
  };

  const trades = Array.isArray(obj.trades)
    ? obj.trades.filter(
        (t): t is Trade =>
          !!t && typeof t === "object" && typeof t.id === "string" && !!t.plan,
      )
    : [];

  return { schemaVersion: SCHEMA_VERSION, settings, trades, receipts: Array.isArray(obj.receipts) ? obj.receipts.filter(validReceipt) : [] };
}

export function loadData(): AppData {
  if (typeof window === "undefined") return emptyData();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyData();
    return normalize(JSON.parse(raw));
  } catch {
    return emptyData();
  }
}

export function saveData(data: AppData): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
