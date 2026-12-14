"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  DateInput,
  Field,
  NumberInput,
  Segmented,
  Select,
  Stat,
  StatGrid,
  TagPicker,
  TextArea,
} from "@/components/ui";
import { estimateCommission, sign, tradeMetrics } from "@/lib/calc";
import {
  CHECKLIST_ITEMS,
  EMOTION_TAGS,
  EXIT_REASON_LABELS,
  MISTAKE_TAGS,
  STATUS_LABELS,
} from "@/lib/constants";
import {
  money,
  num,
  pct,
  pnlClass,
  price,
  rMultiple,
  shortDate,
  today,
} from "@/lib/format";
import { useStore } from "@/lib/store";
import type { ExitReason, Trade } from "@/lib/types";

export default function TradeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { ready, getTrade, saveTrade, deleteTrade, settings } = useStore();
  const trade = getTrade(id);

  if (!ready) return <div className="text-[13px] text-subtle">加载中…</div>;
  if (!trade) {
    return (
      <Card>
        <p className="text-[13px] text-subtle">
          找不到这条记录。
          <Link href="/trades" className="text-accent hover:underline ml-1">
            回列表
          </Link>
        </p>
      </Card>
    );
  }

  return (
    <TradeDetail
      key={trade.id}
      trade={trade}
      currency={settings.currency}
      commissionFor={(shares) => estimateCommission(shares, settings)}
      onSave={saveTrade}
      onDelete={() => {
        deleteTrade(trade.id);
        router.push("/trades");
      }}
    />
  );
}

function TradeDetail({
  trade,
  currency,
  commissionFor,
  onSave,
  onDelete,
}: {
  trade: Trade;
  currency: string;
  commissionFor: (shares: number) => number;
  onSave: (t: Trade) => void;
  onDelete: () => void;
}) {
  const m = tradeMetrics(trade);
  const dir = sign(trade.direction);
  const isLong = trade.direction === "long";
  const [confirmDelete, setConfirmDelete] = useState(false);

  // 成交表单
  const [entryDate, setEntryDate] = useState(
    trade.execution?.entryDate ?? today(),
  );
  const [entryPrice, setEntryPrice] = useState<number | null>(
    trade.execution?.entryPrice ?? trade.plan.entry,
  );
  const [shares, setShares] = useState<number | null>(
    trade.execution?.shares ?? trade.plan.shares,
  );
  const [entryCommission, setEntryCommission] = useState<number | null>(
    trade.execution?.commission ?? null,
  );
  const [entryNote, setEntryNote] = useState(trade.execution?.note ?? "");

  // 平仓表单
  const [exitDate, setExitDate] = useState(trade.exit?.exitDate ?? today());
  const [exitPrice, setExitPrice] = useState<number | null>(
    trade.exit?.exitPrice ?? null,
  );
  const [exitCommission, setExitCommission] = useState<number | null>(
    trade.exit?.commission ?? null,
  );
  const [exitReason, setExitReason] = useState<ExitReason>(
    trade.exit?.reason ?? "manual",
  );

  // 复盘表单
  const [followedPlan, setFollowedPlan] = useState(
    trade.review?.followedPlan ?? true,
  );
  const [mistakes, setMistakes] = useState<string[]>(
    trade.review?.mistakes ?? [],
  );
  const [emotion, setEmotion] = useState(trade.review?.emotion ?? "");
  const [lesson, setLesson] = useState(trade.review?.lesson ?? "");
  const [rating, setRating] = useState(trade.review?.rating ?? 3);

  // 止损调整
  const [newStop, setNewStop] = useState<number | null>(trade.currentStop ?? trade.plan.stop);

  function recordEntry() {
    if (!entryPrice || !shares || shares <= 0) return;
    onSave({
      ...trade,
      status: "open",
      execution: {
        entryDate,
        entryPrice,
        shares,
        commission: entryCommission ?? commissionFor(shares),
        note: entryNote,
      },
    });
  }

  function recordExit() {
    if (!exitPrice || !trade.execution) return;
    onSave({
      ...trade,
      status: "closed",
      exit: {
        exitDate,
        exitPrice,
        commission: exitCommission ?? commissionFor(trade.execution.shares),
        reason: exitReason,
      },
    });
  }

  function saveReview() {
    onSave({
      ...trade,
      review: { followedPlan, mistakes, emotion, lesson, rating },
    });
  }

  function moveStop() {
    if (!newStop || !Number.isFinite(newStop) || newStop <= 0) return;
    onSave({ ...trade, currentStop: newStop });
  }

  function cancelPlan() {
    onSave({ ...trade, status: "cancelled" });
  }

  const toggleMistake = (tag: string) =>
    setMistakes((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );

  // 比较止损价与入场价
  const stopLocked =
    trade.status === "open" &&
    trade.execution !== null &&
    ((trade.currentStop ?? trade.plan.stop) - trade.execution.entryPrice) * dir >= 0;

  const checkedCount = CHECKLIST_ITEMS.filter(
    (i) => trade.plan.checklist[i.key],
  ).length;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link
            href="/trades"
            className="text-[12px] text-subtle hover:text-ink"
          >
            ← 交易记录
          </Link>
          <div className="flex items-center gap-2.5 mt-1.5 flex-wrap">
            <h1 className="text-[19px] font-semibold tabular">{trade.symbol}</h1>
            <span className="text-[13px] text-ink-2">
              {isLong ? "做多" : "做空"}
            </span>
            <Badge
              tone={
                trade.status === "open"
                  ? "accent"
                  : trade.status === "planned"
                    ? "warn"
                    : "neutral"
              }
            >
              {STATUS_LABELS[trade.status]}
            </Badge>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {trade.status === "planned" && (
            <Button onClick={cancelPlan}>放弃这个计划</Button>
          )}
          {confirmDelete ? (
            <Button variant="danger" onClick={onDelete}>
              确认删除
            </Button>
          ) : (
            <Button variant="ghost" onClick={() => setConfirmDelete(true)}>
              删除
            </Button>
          )}
        </div>
      </div>

      {trade.status === "closed" && (
        <>
          <StatGrid>
            <Stat
              label="净盈亏"
              value={money(m.pnl, currency)}
              valueClass={pnlClass(m.pnl)}
              sub={`本金 ${num(m.pnlPct, 2)}%`}
            />
            <Stat
              label="R 倍数"
              value={rMultiple(m.rMultiple)}
              valueClass={pnlClass(m.rMultiple)}
              sub={`1R = ${money(m.plannedRiskAmount, currency)}`}
            />
            <Stat
              label="入场滑点"
              value={num(m.slippage, 4)}
              valueClass={m.slippage && m.slippage > 0 ? "text-warn" : ""}
              sub={
                m.slippage === null
                  ? undefined
                  : m.slippage > 0
                    ? "比计划贵"
                    : m.slippage < 0
                      ? "比计划便宜"
                      : "无滑点"
              }
            />
            <Stat label="总佣金" value={money(m.totalCommission, currency)} />
          </StatGrid>
          {m.rMultiple !== null && m.rMultiple < -1.1 && (
            <Alert tone="error">
              实际亏损 {rMultiple(m.rMultiple)}，超过了计划的 −1R。说明止损没执行到位，
              或者跳空/滑点吃掉了额外的钱 —— 这条要写进复盘。
            </Alert>
          )}
        </>
      )}

      <Card
        title="交易计划"
        flush
        action={
          <span className="text-[11px] text-subtle">
            建立于 {shortDate(trade.createdAt)}
          </span>
        }
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-hairline border-b border-hairline">
          <Stat label="计划入场" value={price(trade.plan.entry)} />
          <Stat
            label="计划止损"
            value={price(trade.plan.stop)}
            valueClass="text-neg"
          />
          <Stat
            label="目标"
            value={trade.plan.target ? price(trade.plan.target) : "未设"}
            valueClass={trade.plan.target ? "" : "text-subtle"}
            sub={m.plannedRR !== null ? `${num(m.plannedRR)}R` : undefined}
          />
          <Stat label="股数" value={trade.plan.shares.toLocaleString()} />
          <Stat
            label="计划风险 (1R)"
            value={money(m.plannedRiskAmount, currency)}
            sub={`账户 ${pct(m.plannedRiskPct, 2)}`}
          />
          <Stat label="每股风险" value={price(m.riskPerShare)} />
          <Stat
            label="形态"
            value={<span className="text-[14px]">{trade.plan.setup || "—"}</span>}
          />
          <Stat
            label="周期 / 信心"
            value={
              <span className="text-[14px]">
                {trade.plan.timeframe || "—"} · {trade.plan.confidence}/5
              </span>
            }
          />
        </div>

        <div className="p-4 space-y-3.5 text-[13px]">
          {trade.plan.thesis && (
            <div>
              <div className="label mb-1">为什么进这一单</div>
              <p className="whitespace-pre-wrap leading-relaxed text-ink-2">
                {trade.plan.thesis}
              </p>
            </div>
          )}
          {trade.plan.invalidation && (
            <div>
              <div className="label mb-1">什么情况说明我错了</div>
              <p className="whitespace-pre-wrap leading-relaxed text-ink-2">
                {trade.plan.invalidation}
              </p>
            </div>
          )}
          <div>
            <div className="label mb-1.5">
              下单前纪律清单 {checkedCount}/{CHECKLIST_ITEMS.length}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CHECKLIST_ITEMS.map((i) => (
                <span
                  key={i.key}
                  className={`rounded border px-2 py-0.5 text-[11.5px] ${
                    trade.plan.checklist[i.key]
                      ? "border-hairline-strong text-ink-2"
                      : "border-hairline text-subtle/70 line-through"
                  }`}
                >
                  {i.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {trade.status === "planned" && (
        <Card title="记录实际成交">
          <div className="space-y-4">
            <div className="grid sm:grid-cols-4 gap-3">
              <Field label="成交日期">
                <DateInput value={entryDate} onChange={setEntryDate} />
              </Field>
              <Field
                label="实际入场价"
                hint={
                  entryPrice && entryPrice !== trade.plan.entry
                    ? `滑点 ${num((entryPrice - trade.plan.entry) * dir, 4)}`
                    : undefined
                }
              >
                <NumberInput value={entryPrice} onChange={setEntryPrice} />
              </Field>
              <Field
                label="实际股数"
                hint={
                  shares && shares !== trade.plan.shares
                    ? `计划是 ${trade.plan.shares} 股`
                    : undefined
                }
              >
                <NumberInput value={shares} onChange={setShares} step="1" />
              </Field>
              <Field label="佣金（留空自动估算）">
                <NumberInput
                  value={entryCommission}
                  onChange={setEntryCommission}
                  placeholder={shares ? commissionFor(shares).toFixed(2) : "自动"}
                />
              </Field>
            </div>
            <Field label="备注">
              <TextArea
                value={entryNote}
                onChange={(e) => setEntryNote(e.target.value)}
                placeholder="挂单还是市价？等了多久？盘口什么情况？"
                className="min-h-16"
              />
            </Field>
            {entryPrice && shares ? (
              <RiskDrift
                trade={trade}
                entryPrice={entryPrice}
                shares={shares}
                currency={currency}
              />
            ) : null}
            <Button
              variant="primary"
              onClick={recordEntry}
              disabled={!entryPrice || !shares}
            >
              确认已成交
            </Button>
          </div>
        </Card>
      )}

      {trade.execution && (
        <Card title="实际成交" flush>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-hairline">
            <Stat
              label="成交日"
              value={
                <span className="text-[14px]">
                  {shortDate(trade.execution.entryDate)}
                </span>
              }
            />
            <Stat label="成交价" value={price(trade.execution.entryPrice)} />
            <Stat label="股数" value={trade.execution.shares.toLocaleString()} />
            <Stat
              label="止损风险估算"
              value={money(m.actualRiskAmount, currency)}
              valueClass={
                m.actualRiskAmount &&
                m.actualRiskAmount > m.plannedRiskAmount * 1.05
                  ? "text-warn"
                  : ""
              }
              sub={`止损 ${price(trade.currentStop ?? trade.plan.stop)}`}
            />
          </div>
          {trade.execution.note && (
            <p className="text-[13px] text-ink-2 p-4 border-t border-hairline whitespace-pre-wrap">
              {trade.execution.note}
            </p>
          )}
        </Card>
      )}

      {trade.status === "open" && (
        <>
          <Card title="调整止损记录 · 不会提交委托">
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-36">
                <Field label="新的止损价">
                  <NumberInput value={newStop} onChange={setNewStop} />
                </Field>
              </div>
              <Button onClick={moveStop} disabled={newStop === (trade.currentStop ?? trade.plan.stop)}>
                保存记录
              </Button>
              <p className="text-[12px] text-subtle flex-1 min-w-48">
                R 的分母永远是下单时锁定的 {money(m.plannedRiskAmount, currency)}，
                移动止损不会改写它。
              </p>
            </div>
            {stopLocked && (
              <div className="mt-3">
                <Alert tone="info">止损已到达或越过入场价。成交仍可能受跳空、滑点和费用影响。</Alert>
              </div>
            )}
          </Card>

          <Card title="平仓">
            <div className="space-y-4">
              <div className="grid sm:grid-cols-4 gap-3">
                <Field label="平仓日期">
                  <DateInput value={exitDate} onChange={setExitDate} />
                </Field>
                <Field label="平仓价">
                  <NumberInput value={exitPrice} onChange={setExitPrice} />
                </Field>
                <Field label="离场原因">
                  <Select
                    value={exitReason}
                    onChange={(e) => setExitReason(e.target.value as ExitReason)}
                  >
                    {Object.entries(EXIT_REASON_LABELS).map(([v, label]) => (
                      <option key={v} value={v}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="佣金（留空自动估算）">
                  <NumberInput
                    value={exitCommission}
                    onChange={setExitCommission}
                    placeholder={commissionFor(
                      trade.execution?.shares ?? 0,
                    ).toFixed(2)}
                  />
                </Field>
              </div>
              {exitPrice && trade.execution && (
                <ExitPreview
                  trade={trade}
                  exitPrice={exitPrice}
                  commission={
                    (trade.execution.commission ?? 0) +
                    (exitCommission ?? commissionFor(trade.execution.shares))
                  }
                  currency={currency}
                />
              )}
              <Button variant="primary" onClick={recordExit} disabled={!exitPrice}>
                确认平仓
              </Button>
            </div>
          </Card>
        </>
      )}

      {trade.exit && (
        <Card title="平仓明细" flush>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-hairline">
            <Stat
              label="平仓日"
              value={
                <span className="text-[14px]">{shortDate(trade.exit.exitDate)}</span>
              }
            />
            <Stat label="平仓价" value={price(trade.exit.exitPrice)} />
            <Stat
              label="离场原因"
              value={
                <span className="text-[14px]">
                  {EXIT_REASON_LABELS[trade.exit.reason]}
                </span>
              }
            />
            <Stat
              label="持有天数"
              value={
                trade.execution
                  ? Math.max(
                      0,
                      Math.round(
                        (new Date(trade.exit.exitDate).getTime() -
                          new Date(trade.execution.entryDate).getTime()) /
                          86400000,
                      ),
                    )
                  : "—"
              }
            />
          </div>
        </Card>
      )}

      {trade.status === "closed" && (
        <Card
          title="复盘"
          action={
            trade.review ? (
              <Badge tone="pos">已复盘</Badge>
            ) : (
              <Badge tone="warn">待复盘</Badge>
            )
          }
        >
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="这一单是不是按计划执行的">
                <Segmented<"yes" | "no">
                  value={followedPlan ? "yes" : "no"}
                  onChange={(v) => setFollowedPlan(v === "yes")}
                  options={[
                    { value: "yes", label: "按计划走了" },
                    { value: "no", label: "中途走样了" },
                  ]}
                />
              </Field>
              <Field label={`执行质量 ${rating} / 5（只评过程，不看盈亏）`}>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="w-full mt-2"
                />
              </Field>
            </div>

            <div>
              <div className="label mb-2">犯了哪些错（没有就都不选）</div>
              <TagPicker
                options={MISTAKE_TAGS}
                selected={mistakes}
                onToggle={toggleMistake}
              />
            </div>

            <div>
              <div className="label mb-2">当时的情绪</div>
              <div className="flex flex-wrap gap-1.5">
                {EMOTION_TAGS.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => setEmotion(emotion === e ? "" : e)}
                    className={`rounded border px-2 py-1 text-[12px] td-transition ${
                      emotion === e
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-hairline-strong bg-panel text-subtle hover:text-ink"
                    }`}
                  >
                    {e}
                  </button>
                ))}
              </div>
            </div>

            <Field label="下次怎么做得更好">
              <TextArea
                value={lesson}
                onChange={(e) => setLesson(e.target.value)}
                placeholder="具体到动作：下次这种情况我应该…（写“要有耐心”这种没用）"
              />
            </Field>

            <Button variant="primary" onClick={saveReview}>
              保存复盘
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}

/** 成交价偏离计划时，提示真实风险变成了多少 */
function RiskDrift({
  trade,
  entryPrice,
  shares,
  currency,
}: {
  trade: Trade;
  entryPrice: number;
  shares: number;
  currency: string;
}) {
  const dir = sign(trade.direction);
  const actualRisk = (entryPrice - trade.plan.stop) * dir * shares;
  const planned = trade.plan.riskAmount;
  if (planned <= 0) return null;
  const drift = (actualRisk / planned - 1) * 100;
  if (Math.abs(drift) < 5) return null;
  return (
    <Alert tone={drift > 0 ? "warn" : "info"}>
      按这个成交价，实际风险是 {money(actualRisk, currency)}，比计划
      {drift > 0 ? "多" : "少"} {Math.abs(drift).toFixed(0)}%
      {drift > 0
        ? "。要么减股数，要么承认这单风险变大了。"
        : "。风险变小了，问题不大。"}
    </Alert>
  );
}

/** 平仓前先看清这一单会是几 R */
function ExitPreview({
  trade,
  exitPrice,
  commission,
  currency,
}: {
  trade: Trade;
  exitPrice: number;
  commission: number;
  currency: string;
}) {
  if (!trade.execution) return null;
  const dir = sign(trade.direction);
  const gross =
    (exitPrice - trade.execution.entryPrice) * dir * trade.execution.shares;
  const pnl = gross - commission;
  const r = trade.plan.riskAmount > 0 ? pnl / trade.plan.riskAmount : null;
  return (
    <div className="rounded-md border border-hairline bg-panel-2 px-3 py-2 flex items-center justify-between">
      <span className="text-[12px] text-subtle">按这个价格平仓</span>
      <span className={`tabular text-[14px] ${pnlClass(pnl)}`}>
        {money(pnl, currency)} · {rMultiple(r)}
      </span>
    </div>
  );
}
