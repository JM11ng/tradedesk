"use client";

import { useSyncExternalStore } from "react";
import { STORAGE_KEY } from "./constants";
import { emptyData, loadData, newId, saveData } from "./storage";
import type { AppData, Settings, Trade } from "./types";

/**
 * localStorage 是 React 之外的状态源，所以用 useSyncExternalStore 而不是
 * useEffect + setState —— 后者会在挂载后多跑一轮渲染，而且容易和 SSR 打架。
 */

/** 服务端和 hydration 阶段返回的固定快照，引用稳定才不会触发无限循环 */
const SERVER_SNAPSHOT: AppData = emptyData();

let state: AppData | null = null;
const listeners = new Set<() => void>();

function getSnapshot(): AppData {
  if (state === null) state = loadData();
  return state;
}

function getServerSnapshot(): AppData {
  return SERVER_SNAPSHOT;
}

function emit() {
  for (const l of listeners) l();
}

function onStorage(e: StorageEvent) {
  // 另一个标签页改了数据，同步过来
  if (e.key !== STORAGE_KEY) return;
  state = loadData();
  emit();
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  if (listeners.size === 1) window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

function mutate(updater: (prev: AppData) => AppData) {
  const next = updater(getSnapshot());
  saveData(next);
  state = next;
  emit();
}

export function saveTrade(trade: Trade) {
  mutate((prev) => {
    const next = { ...trade, updatedAt: new Date().toISOString() };
    const exists = prev.trades.some((t) => t.id === trade.id);
    return {
      ...prev,
      trades: exists
        ? prev.trades.map((t) => (t.id === trade.id ? next : t))
        : [next, ...prev.trades],
    };
  });
}

export function createTrade(
  draft: Omit<Trade, "id" | "createdAt" | "updatedAt">,
): Trade {
  const now = new Date().toISOString();
  const trade: Trade = { ...draft, id: newId(), createdAt: now, updatedAt: now };
  mutate((prev) => ({ ...prev, trades: [trade, ...prev.trades] }));
  return trade;
}

export function deleteTrade(id: string) {
  mutate((prev) => ({ ...prev, trades: prev.trades.filter((t) => t.id !== id) }));
}

export function updateSettings(patch: Partial<Settings>) {
  mutate((prev) => ({
    ...prev,
    settings: { ...prev.settings, ...patch, updatedAt: new Date().toISOString() },
  }));
}

export function replaceAll(data: AppData) {
  mutate(() => data);
}

export function useStore() {
  const data = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return {
    // hydration 完成前拿到的是服务端快照，此时不能拿它当"真的没数据"
    ready: data !== SERVER_SNAPSHOT,
    receipts: data.receipts ?? [],
    settings: data.settings,
    trades: data.trades,
    getTrade: (id: string) => data.trades.find((t) => t.id === id),
    exportData: () => data,
    saveTrade,
    createTrade,
    deleteTrade,
    updateSettings,
    replaceAll,
  };
}
