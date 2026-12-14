"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Badge,
  Button,
  Card,
  Field,
  NumberInput,
  Segmented,
  Select,
  Stat,
  TableWrap,
  TextArea,
  TextInput,
  Th,
} from "@/components/ui";
import { calcPosition, openRiskPct } from "@/lib/calc";
import {
  CHECKLIST_ITEMS,
  SETUP_PRESETS,
  TIMEFRAME_PRESETS,
} from "@/lib/constants";
import { money, num, pct, price } from "@/lib/format";
import { useStore } from "@/lib/store";
import type { Direction, Trade } from "@/lib/types";

export default function CalculatorPage() {
  const router = useRouter();
  const { ready, settings, trades, createTrade } = useStore();

  const [symbol, setSymbol] = useState("");
  const [direction, setDirection] = useState<Direction>("long");
  const [entry, setEntry] = useState<number | null>(null);
  const [stop, setStop] = useState<number | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const [riskPct, setRiskPct] = useState<number | null>(null);
  const [equityOverride, setEquityOverride] = useState<number | null>(null);

  const [setup, setSetup] = useState(SETUP_PRESETS[0]);
  const [timeframe, setTimeframe] = useState(TIMEFRAME_PRESETS[1]);
  const [thesis, setThesis] = useState("");
  const [invalidation, setInvalidation] = useState("");
  const [confidence, setConfidence] = useState(3);
  const [checklist, setChecklist] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState(false);

  const equity = equityOverride ?? settings.accountEquity;
  const risk = riskPct ?? settings.defaultRiskPct;

  const result = useMemo(
    () =>
      calcPosition(
        {
          direction,
          entry: entry ?? 0,
          stop: stop ?? 0,
          target,
          accountEquity: equity,
          riskPct: risk,
        },
        settings,
      ),
    [direction, entry, stop, target, equity, risk, settings],
  );

  const currentOpenRisk = openRiskPct(trades, equity);
  const projectedRisk =
    currentOpenRisk + (result.valid ? result.riskPctActual : 0);
  const overPortfolioRisk =
    result.valid && projectedRisk > settings.maxOpenRiskPct;

  const uncheckedCount = CHECKLIST_ITEMS.filter((i) => !checklist[i.key]).length;
  const cur = settings.currency;

  function savePlan() {
    if (!result.valid) return;
    const draft: Omit<Trade, "id" | "createdAt" | "updatedAt"> = {
      status: "planned",
      symbol: symbol.trim().toUpperCase() || "未命名",
      direction,
      plan: {
        entry: entry!,
        stop: stop!,
        target: target ?? null,
        shares: result.shares,
        riskAmount: result.riskAmount,
        riskPct: result.riskPctActual,
        accountEquityAtPlan: equity,
        setup,
        timeframe,
        thesis,
        invalidation,
        confidence,
        checklist: { ...checklist },
      },
      execution: null,
      exit: null,
      review: null,
    };
    const trade = createTrade(draft);
    setSaved(true);
    router.push(`/trades/${trade.id}`);
  }

  if (!ready) return <div className="text-[13px] text-subtle">加载中…</div>;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[17px] font-semibold">仓位计算</h1>
        <p className="text-[13px] text-subtle mt-0.5">
          先定止损，再让止损决定买多少 —— 不是反过来。
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-4 items-start">
        <Card title="交易参数">
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <Field label="标的代码">
                <TextInput
                  value={symbol}
                  onChange={setSymbol}
                  placeholder="AAPL"
                  uppercase
                />
              </Field>
              <Field label="方向">
                <Segmented<Direction>
                  value={direction}
                  onChange={setDirection}
                  options={[
                    { value: "long", label: "做多" },
                    { value: "short", label: "做空" },
                  ]}
                />
              </Field>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <Field label="入场价">
                <NumberInput value={entry} onChange={setEntry} placeholder="0.00" />
              </Field>
              <Field label="止损价">
                <NumberInput value={stop} onChange={setStop} placeholder="0.00" />
              </Field>
              <Field label="目标价（选填）">
                <NumberInput
                  value={target}
                  onChange={setTarget}
                  placeholder="0.00"
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field
                label="账户净值"
                hint={
                  equityOverride !== null ? (
                    <button
                      className="text-accent hover:underline"
                      onClick={() => setEquityOverride(null)}
                    >
                      恢复设置里的 {money(settings.accountEquity, cur)}
                    </button>
                  ) : (
                    "来自设置，改这里只影响本次计算"
                  )
                }
              >
                <NumberInput
                  value={equity}
                  onChange={setEquityOverride}
                  step="1"
                />
              </Field>
              <Field label="单笔风险 %" hint={`默认 ${settings.defaultRiskPct}%`}>
                <NumberInput value={risk} onChange={setRiskPct} step="0.1" />
              </Field>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[0.5, 1, 1.5, 2].map((p) => (
                <button
                  key={p}
                  onClick={() => setRiskPct(p)}
                  className={`tabular rounded border px-2.5 py-1 text-[12px] transition-colors ${
                    risk === p
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-hairline-strong bg-panel text-subtle hover:text-ink"
                  }`}
                >
                  {p}%
                </button>
              ))}
            </div>
          </div>
        </Card>

        <Card
          title="计算结果"
          flush
          action={
            result.valid ? (
              <Badge tone={overPortfolioRisk ? "warn" : "accent"}>可下单</Badge>
            ) : (
              <Badge>待输入</Badge>
            )
          }
        >
          {result.errors.length > 0 && (
            <div className="p-4 space-y-2">
              {result.errors.map((e) => (
                <Alert key={e} tone="error">
                  {e}
                </Alert>
              ))}
            </div>
          )}

          {result.valid && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-px bg-hairline border-b border-hairline">
                <Stat
                  label="可买股数"
                  value={result.shares.toLocaleString()}
                  sub={`理论 ${num(result.rawShares)}，向下取整`}
                />
                <Stat
                  label="每股风险"
                  value={price(result.riskPerShare)}
                  sub={`入场价的 ${pct((result.riskPerShare / (entry ?? 1)) * 100, 2)}`}
                />
                <Stat
                  label="风险金额 (1R)"
                  value={money(result.riskAmount, cur)}
                  valueClass="text-neg"
                  sub={`账户 ${pct(result.riskPctActual, 2)}`}
                />
                <Stat
                  label="仓位金额"
                  value={money(result.cost, cur)}
                  sub={`账户 ${pct(result.costPct)}`}
                  valueClass={
                    result.costPct > settings.maxPositionPct ? "text-warn" : ""
                  }
                />
                <Stat
                  label="佣金（双边）"
                  value={money(result.commission * 2, cur)}
                />
                <Stat
                  label="止损后账户"
                  value={money(result.equityAfterStop, cur)}
                />
              </div>

              <TableWrap>
                <table className="w-full text-[13px] min-w-[320px]">
                  <thead className="bg-panel-2">
                    <tr>
                      <Th>价位</Th>
                      <Th align="right">价格</Th>
                      <Th align="right">盈亏</Th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-t border-hairline">
                      <td className="px-3 py-2 text-neg">止损 −1R</td>
                      <td className="px-3 py-2 text-right tabular">
                        {price(stop)}
                      </td>
                      <td className="px-3 py-2 text-right tabular text-neg">
                        {money(-result.riskAmount, cur)}
                      </td>
                    </tr>
                    {result.rLevels.map((l) => (
                      <tr key={l.r} className="border-t border-hairline">
                        <td className="px-3 py-2 text-ink-2">+{l.r}R</td>
                        <td className="px-3 py-2 text-right tabular">
                          {price(l.price)}
                        </td>
                        <td className="px-3 py-2 text-right tabular text-pos">
                          {money(l.profit, cur)}
                        </td>
                      </tr>
                    ))}
                    {result.rr !== null && (
                      <tr className="border-t border-hairline bg-accent-soft/60">
                        <td className="px-3 py-2 text-accent font-medium">
                          目标 {num(result.rr)}R
                        </td>
                        <td className="px-3 py-2 text-right tabular">
                          {price(target)}
                        </td>
                        <td className="px-3 py-2 text-right tabular text-pos">
                          {money(result.targetProfit, cur)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </TableWrap>

              {(result.warnings.length > 0 || overPortfolioRisk) && (
                <div className="p-4 space-y-2 border-t border-hairline">
                  {overPortfolioRisk && (
                    <Alert tone="warn">
                      加上这笔，组合总风险将达到 {pct(projectedRisk)}，超过你设的上限{" "}
                      {settings.maxOpenRiskPct}%（当前已占用 {pct(currentOpenRisk)}）。
                    </Alert>
                  )}
                  {result.warnings.map((w) => (
                    <Alert key={w} tone="warn">
                      {w}
                    </Alert>
                  ))}
                </div>
              )}
            </>
          )}

          {!result.valid && result.errors.length === 0 && (
            <p className="text-[13px] text-subtle py-10 text-center">
              填入场价和止损价开始计算。
            </p>
          )}
        </Card>
      </div>

      <Card
        title="写成交易计划"
        action={
          <span className="text-[11px] text-subtle tabular">
            纪律清单 {CHECKLIST_ITEMS.length - uncheckedCount}/
            {CHECKLIST_ITEMS.length}
          </span>
        }
      >
        <div className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <Field label="形态 / 策略">
              <Select value={setup} onChange={(e) => setSetup(e.target.value)}>
                {SETUP_PRESETS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="预计持有周期">
              <Select
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value)}
              >
                {TIMEFRAME_PRESETS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={`信心度 ${confidence} / 5`}>
              <input
                type="range"
                min={1}
                max={5}
                value={confidence}
                onChange={(e) => setConfidence(Number(e.target.value))}
                className="w-full mt-2"
              />
            </Field>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="为什么进这一单">
              <TextArea
                value={thesis}
                onChange={(e) => setThesis(e.target.value)}
                placeholder="催化剂、结构、位置…写具体点，复盘时才有东西可查"
              />
            </Field>
            <Field label="什么情况说明我错了">
              <TextArea
                value={invalidation}
                onChange={(e) => setInvalidation(e.target.value)}
                placeholder="除了止损价，还有什么会让你直接离场（比如放量跌破均线、催化剂落空）"
              />
            </Field>
          </div>

          <div>
            <div className="label mb-2">下单前逐条确认</div>
            <div className="grid sm:grid-cols-2 gap-x-5">
              {CHECKLIST_ITEMS.map((item) => (
                <label
                  key={item.key}
                  className="flex items-center gap-2.5 py-1.5 cursor-pointer text-[13px] border-b border-hairline last:border-0 sm:[&:nth-last-child(2)]:border-0"
                >
                  <input
                    type="checkbox"
                    checked={!!checklist[item.key]}
                    onChange={(e) =>
                      setChecklist((c) => ({
                        ...c,
                        [item.key]: e.target.checked,
                      }))
                    }
                    className="size-3.5 accent-[var(--accent)]"
                  />
                  <span
                    className={checklist[item.key] ? "text-ink" : "text-subtle"}
                  >
                    {item.label}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {uncheckedCount > 0 && result.valid && (
            <Alert tone="warn">
              还有 {uncheckedCount} 条没勾。可以照样保存，但复盘时这些会记在账上。
            </Alert>
          )}

          <div className="flex items-center gap-3 pt-0.5">
            <Button
              variant="primary"
              onClick={savePlan}
              disabled={!result.valid || saved}
            >
              保存为交易计划
            </Button>
            <span className="text-[12px] text-subtle">
              保存后到「交易」里记录实际成交和平仓。
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
}
