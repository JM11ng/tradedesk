"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Empty,
  Field,
  TextInput,
} from "@/components/ui";
import { clearCreds, setCreds, useCreds } from "@/lib/creds";
import { money, price, shortDate } from "@/lib/format";
import {
  applyAsExecution,
  applyAsExit,
  matchFills,
  type BrokerFill,
  type FillMatch,
} from "@/lib/ibkr";
import { useStore } from "@/lib/store";

export default function ImportPage() {
  const { ready, trades, settings, saveTrade } = useStore();
  const creds = useCreds();

  const [fills, setFills] = useState<BrokerFill[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; hint?: string } | null>(
    null,
  );
  const [applied, setApplied] = useState<string[]>([]);

  const matches = useMemo(
    () => (fills ? matchFills(fills, trades) : []),
    [fills, trades],
  );

  const cur = settings.currency;

  async function sync() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ibkr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: creds.flexToken,
          queryId: creds.flexQueryId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError({ message: data.error ?? "拉取失败", hint: data.hint });
        setFills(null);
      } else {
        setFills(data.fills as BrokerFill[]);
      }
    } catch {
      setError({ message: "请求没发出去，检查网络" });
    } finally {
      setLoading(false);
    }
  }

  if (!ready) return <div className="text-[13px] text-subtle">加载中…</div>;

  const canSync = creds.flexToken.length > 0 && creds.flexQueryId.length > 0;

  return (
    <div className="space-y-4">
      <div>
        <Link href="/import" className="text-[12px] text-subtle hover:text-ink">
          ← 成交中心
        </Link>
        <h1 className="text-[17px] font-semibold mt-1.5">从盈透同步成交</h1>
        <p className="text-[13px] text-subtle mt-0.5">
          只会填充实际成交价、股数和佣金。计划和复盘券商给不了，还得你自己写。
        </p>
      </div>

      <Card title="Flex 凭证">
        <div className="space-y-3.5">
          <div className="grid sm:grid-cols-[1fr_180px] gap-3">
            <Field label="Flex Token" hint="盈透后台生成的一长串数字">
              <TextInput
                value={creds.flexToken}
                onChange={(v) => setCreds({ flexToken: v.trim() })}
                placeholder="123456789012345678901"
              />
            </Field>
            <Field label="Query ID" hint="Flex Query 的编号">
              <TextInput
                value={creds.flexQueryId}
                onChange={(v) => setCreds({ flexQueryId: v.trim() })}
                placeholder="1234567"
              />
            </Field>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" onClick={sync} disabled={!canSync || loading}>
              {loading ? "拉取中…" : "拉取成交记录"}
            </Button>
            {(creds.flexToken || creds.flexQueryId) && (
              <Button variant="ghost" onClick={clearCreds}>
                清除凭证
              </Button>
            )}
          </div>

          <Alert tone="info">
            凭证只存在这台设备的浏览器里，<strong>不会</strong>
            被写进「导出 JSON 备份」—— 否则备份一转发出去就等于泄露账户读取权限。
            服务端只做转发，不留存。Flex Token 本身是只读的，拿不到下单权限。
          </Alert>

          {error && (
            <Alert tone="error">
              {error.message}
              {error.hint && <div className="mt-1 opacity-80">{error.hint}</div>}
            </Alert>
          )}
        </div>
      </Card>

      {fills !== null && (
        <Card
          title={`拉到 ${fills.length} 条成交`}
          flush
          action={
            applied.length > 0 ? (
              <span className="text-[11px] text-subtle">
                已应用 {applied.length} 条
              </span>
            ) : null
          }
        >
          {fills.length === 0 ? (
            <Empty>
              查询区间内没有成交。检查一下 Flex Query 的日期范围是不是设窄了。
            </Empty>
          ) : (
            <div className="divide-y divide-hairline">
              {matches.map((m) => (
                <FillRow
                  key={m.fill.id}
                  match={m}
                  currency={cur}
                  onApplyOpen={(tradeId) => {
                    const t = trades.find((x) => x.id === tradeId);
                    if (!t) return;
                    saveTrade(applyAsExecution(t, m.fill));
                    setApplied((a) => [...a, m.fill.id]);
                  }}
                  onApplyClose={(tradeId) => {
                    const t = trades.find((x) => x.id === tradeId);
                    if (!t) return;
                    saveTrade(applyAsExit(t, m.fill));
                    setApplied((a) => [...a, m.fill.id]);
                  }}
                />
              ))}
            </div>
          )}
        </Card>
      )}

      <Card title="怎么拿到 Token 和 Query ID">
        <ol className="text-[13px] text-ink-2 space-y-2 leading-relaxed">
          <li>
            <span className="tabular text-subtle mr-1.5">01</span>
            登录盈透 → Performance &amp; Reports → Flex Queries
          </li>
          <li>
            <span className="tabular text-subtle mr-1.5">02</span>
            新建一个 <strong>Activity Flex Query</strong>，Sections 里勾上{" "}
            <strong>Trades</strong>，格式选 XML
          </li>
          <li>
            <span className="tabular text-subtle mr-1.5">03</span>
            保存后列表里那个编号就是 <strong>Query ID</strong>
          </li>
          <li>
            <span className="tabular text-subtle mr-1.5">04</span>
            同一页面的 Flex Web Service 里点 Generate，拿到{" "}
            <strong>Token</strong>（有效期最长一年）
          </li>
        </ol>
        <div className="mt-3">
          <Alert tone="warn">
            盈透的报表是收盘后更新的，不是实时行情。对复盘来说这正合适 ——
            但别指望盘中拉到刚成交的单。
          </Alert>
        </div>
      </Card>
    </div>
  );
}

function FillRow({
  match,
  currency,
  onApplyOpen,
  onApplyClose,
}: {
  match: FillMatch;
  currency: string;
  onApplyOpen: (tradeId: string) => void;
  onApplyClose: (tradeId: string) => void;
}) {
  const { fill, openCandidates, closeCandidates, alreadyImported } = match;
  const isBuy = fill.side === "buy";
  if(fill.currency !== currency || !["STK","ETF"].includes(fill.assetCategory) || !fill.quantity){
    return <p className="p-4">{fill.symbol} · {fill.currency} · {fill.assetCategory}　币种、资产类型或数量不匹配，已跳过。</p>
  }
  const noMatch =
    !alreadyImported && !openCandidates.length && !closeCandidates.length;

  return (
    <div className="px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="tabular text-[13px] font-semibold">
              {fill.symbol}
            </span>
            <span className="text-[11px] text-subtle">
              {isBuy ? "买入" : "卖出"}
            </span>
            <span className="text-[11px] text-subtle tabular">
              {shortDate(fill.date)}
            </span>
            {alreadyImported && <Badge tone="pos">已导入</Badge>}
            {noMatch && <Badge tone="warn">未匹配</Badge>}
          </div>
          <div className="text-[11.5px] text-subtle mt-0.5 tabular">
            {fill.quantity} 股 @ {price(fill.price)} · 佣金{" "}
            {money(fill.commission, fill.currency)}
          </div>
        </div>
      </div>

      {noMatch && (
        <p className="text-[12px] text-subtle mt-2 leading-relaxed">
          没有对应的交易计划。券商不知道你的止损设在哪，所以这条没法自动生成完整记录 ——
          要补的话得
          <Link href="/calculator" className="text-accent hover:underline mx-1">
            先建一个计划
          </Link>
          再回来同步。
        </p>
      )}

      {(openCandidates.length > 0 || closeCandidates.length > 0) &&
        !alreadyImported && (
          <div className="flex flex-wrap gap-2 mt-2.5">
            {openCandidates.map((t) => (
              <Button key={`o-${t.id}`} onClick={() => onApplyOpen(t.id)}>
                记为「{t.symbol} {t.direction === "long" ? "多" : "空"} ·{" "}
                {price(t.plan.entry)}」的成交
              </Button>
            ))}
            {closeCandidates.map((t) => (
              <Button key={`c-${t.id}`} onClick={() => onApplyClose(t.id)}>
                记为「{t.symbol} 持仓」的平仓
              </Button>
            ))}
          </div>
        )}
    </div>
  );
}
