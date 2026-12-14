"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { TradeRow } from "@/components/trade-row";
import { Card, Empty, Segmented, TextInput } from "@/components/ui";
import { useStore } from "@/lib/store";
import type { TradeStatus } from "@/lib/types";

type Filter = "all" | TradeStatus;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "全部" },
  { value: "planned", label: "计划中" },
  { value: "open", label: "持仓中" },
  { value: "closed", label: "已平仓" },
];

const STATUS_RANK: Record<TradeStatus, number> = {
  open: 0,
  planned: 1,
  closed: 2,
  cancelled: 3,
};

export default function TradesPage() {
  const { ready, trades, settings } = useStore();
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");

  const list = useMemo(() => {
    const kw = q.trim().toUpperCase();
    return trades
      .filter((t) => (filter === "all" ? true : t.status === filter))
      .filter((t) =>
        kw
          ? t.symbol.includes(kw) ||
            t.plan.setup.toUpperCase().includes(kw) ||
            t.plan.thesis.toUpperCase().includes(kw)
          : true,
      )
      .sort((a, b) => {
        if (STATUS_RANK[a.status] !== STATUS_RANK[b.status])
          return STATUS_RANK[a.status] - STATUS_RANK[b.status];
        return (b.exit?.exitDate ?? b.createdAt).localeCompare(
          a.exit?.exitDate ?? a.createdAt,
        );
      });
  }, [trades, filter, q]);

  if (!ready) return <div className="text-[13px] text-subtle">加载中…</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[17px] font-semibold">交易记录</h1>
        <Link
          href="/calculator"
          className="rounded-md border border-accent bg-accent px-3 py-1.5 text-[13px] font-medium text-accent-ink hover:bg-accent-hover transition-colors"
        >
          新建计划
        </Link>
      </div>

      <div className="grid sm:grid-cols-[1fr_auto] gap-2.5">
        <Segmented<Filter> value={filter} onChange={setFilter} options={FILTERS} />
        <div className="sm:w-60">
          <TextInput value={q} onChange={setQ} placeholder="搜代码 / 形态 / 理由" />
        </div>
      </div>

      <Card flush>
        <div className="divide-y divide-hairline">
          {list.length === 0 ? (
            <Empty>
              这里还是空的。
              <Link href="/calculator" className="text-accent hover:underline ml-1">
                去算一单
              </Link>
            </Empty>
          ) : (
            list.map((t) => (
              <TradeRow key={t.id} trade={t} currency={settings.currency} />
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
