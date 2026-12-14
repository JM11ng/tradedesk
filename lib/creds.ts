"use client";

import { useSyncExternalStore } from "react";

/**
 * 券商凭证单独存一个 key，故意不放进 Settings。
 * 原因：设置是会被「导出 JSON 备份」带走的，备份可能被邮件发来发去，
 * Token 混在里面就等于到处散播账户读取权限。
 */

const KEY = "tradedesk:broker";

export interface BrokerCreds {
  flexToken: string;
  flexQueryId: string;
}

const EMPTY: BrokerCreds = { flexToken: "", flexQueryId: "" };

let current: BrokerCreds | null = null;
const listeners = new Set<() => void>();

function read(): BrokerCreds {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<BrokerCreds>;
    return {
      flexToken: String(parsed.flexToken ?? ""),
      flexQueryId: String(parsed.flexQueryId ?? ""),
    };
  } catch {
    return EMPTY;
  }
}

function getSnapshot(): BrokerCreds {
  if (current === null) current = read();
  return current;
}

function getServerSnapshot(): BrokerCreds {
  return EMPTY;
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function setCreds(patch: Partial<BrokerCreds>) {
  current = { ...getSnapshot(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* 存不上就只在本次会话生效 */
  }
  for (const l of listeners) l();
}

export function clearCreds() {
  current = EMPTY;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* 忽略 */
  }
  for (const l of listeners) l();
}

export function useCreds(): BrokerCreds {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
