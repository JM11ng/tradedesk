"use client";

import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";

const KEY = "tradedesk:theme";

let current: Theme | null = null;
const listeners = new Set<() => void>();

function readTheme(): Theme {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    /* 隐私模式下读不到就跟随系统 */
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getSnapshot(): Theme {
  if (current === null) current = readTheme();
  return current;
}

/** SSR 阶段统一按浅色渲染，hydration 之后 React 会自己换成真实值 */
function getServerSnapshot(): Theme {
  return "light";
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function setTheme(theme: Theme) {
  current = theme;
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* 存不上就只在本次会话生效 */
  }
  for (const l of listeners) l();
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** 首屏渲染前同步执行，避免深色用户先闪一下白 */
export const THEME_INIT_SCRIPT = `try{var t=localStorage.getItem("${KEY}");if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.dataset.theme=t}catch(e){}`;
