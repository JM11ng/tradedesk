"use client";

import { useMemo } from "react";
import { RBars, RCurve } from "@/components/curve";
import { Card, Empty, Stat, StatGrid, TableWrap, Th } from "@/components/ui";
import { money, num, pct, pnlClass, rMultiple } from "@/lib/format";
import { computeStats, type GroupStat } from "@/lib/stats";
import { useStore } from "@/lib/store";

export default function StatsPage() {
  const { ready, trades, settings } = useStore();
  const stats = useMemo(() => computeStats(trades), [trades]);
  const cur = settings.currency;

  if (!ready) return <div className="text-[13px] text-subtle">加载中…</div>;

  if (stats.closed === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-[17px] font-semibold">统计</h1>
        <Card>
          <Empty>还没有已平仓的交易，统计从第一笔平仓开始算。</Empty>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[17px] font-semibold">统计</h1>
        <p className="text-[13px] text-subtle mt-0.5">
          基于 {stats.closed} 笔已平仓交易。样本小于 30 笔时，所有结论都只能当参考。
        </p>
      </div>

      <StatGrid>
        <Stat
          label="期望值 / 笔"
          value={rMultiple(stats.expectancyR)}
          valueClass={pnlClass(stats.expectancyR)}
          sub="正数才值得继续做"
        />
        <Stat
          label="净盈亏"
          value={money(stats.totalPnl, cur)}
          valueClass={pnlClass(stats.totalPnl)}
          sub={`累计 ${rMultiple(stats.totalR)}`}
        />
        <Stat
          label="胜率"
          value={pct(stats.winRate)}
          sub={`${stats.wins} 胜 / ${stats.losses} 负`}
        />
        <Stat
          label="盈亏比"
          value={num(stats.payoffRatio)}
          sub={`${rMultiple(stats.avgWinR)} vs ${rMultiple(stats.avgLossR)}`}
        />
        <Stat
          label="盈利因子"
          value={Number.isFinite(stats.profitFactor) ? num(stats.profitFactor) : "∞"}
          sub="大于 1.5 才算稳"
        />
        <Stat
          label="最大回撤"
          value={`${num(stats.maxDrawdownR)}R`}
          sub={`最大连亏 ${stats.maxLossStreak} 笔`}
        />
        <Stat
          label="计划执行率"
          value={pct(stats.followedPlanRate)}
          sub={`执行评分 ${num(stats.avgRating, 1)}/5`}
        />
        <Stat
          label="平均滑点"
          value={num(stats.avgSlippage, 4)}
          sub="正数 = 平均比计划买贵"
        />
      </StatGrid>

      <Card title="累计 R 曲线">
        <RCurve points={stats.curve} height={210} />
      </Card>

      <Card title="逐笔 R 分布">
        <RBars points={stats.curve} />
        <p className="text-[12px] text-subtle mt-3">
          健康的曲线长这样：亏损柱普遍不超过 1R 且高度接近，盈利柱里有几根明显更高。
        </p>
      </Card>

      <div className="grid lg:grid-cols-2 gap-4 items-start">
        <Card title="按形态" flush>
          <GroupTable rows={stats.bySetup} currency={cur} />
        </Card>
        <Card title="按方向" flush>
          <GroupTable rows={stats.byDirection} currency={cur} />
        </Card>
      </div>

      <Card title="按错误标签" flush>
        {stats.byMistake.length ? (
          <>
            <GroupTable rows={stats.byMistake} currency={cur} countLabel="出现" />
            <p className="text-[12px] text-subtle p-4 border-t border-hairline">
              这张表是整个 App 里最值钱的一张 —— 它告诉你钱具体是从哪个习惯漏出去的。
            </p>
          </>
        ) : (
          <Empty>还没有标注过错误。平仓后记得去复盘打标签。</Empty>
        )}
      </Card>

      {stats.disciplineDelta && (
        <StatGrid className="grid-cols-2">
          <Stat
            label="守计划的交易"
            value={rMultiple(stats.disciplineDelta.followed)}
            valueClass={pnlClass(stats.disciplineDelta.followed)}
            sub="平均每笔"
          />
          <Stat
            label="中途走样的交易"
            value={rMultiple(stats.disciplineDelta.broken)}
            valueClass={pnlClass(stats.disciplineDelta.broken)}
            sub="平均每笔"
          />
        </StatGrid>
      )}
    </div>
  );
}

function GroupTable({
  rows,
  currency,
  countLabel = "笔数",
}: {
  rows: GroupStat[];
  currency: string;
  countLabel?: string;
}) {
  if (!rows.length) return <Empty>暂无数据</Empty>;
  return (
    <TableWrap>
      <table className="w-full text-[13px] min-w-[420px]">
        <thead className="bg-panel-2">
          <tr>
            <Th>分组</Th>
            <Th align="right">{countLabel}</Th>
            <Th align="right">胜率</Th>
            <Th align="right">平均R</Th>
            <Th align="right">累计</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((g) => (
            <tr key={g.key} className="border-t border-hairline">
              <td className="px-3 py-2 text-ink-2">{g.key}</td>
              <td className="px-3 py-2 text-right tabular text-subtle">
                {g.count}
              </td>
              <td className="px-3 py-2 text-right tabular text-subtle">
                {pct(g.winRate, 0)}
              </td>
              <td className={`px-3 py-2 text-right tabular ${pnlClass(g.avgR)}`}>
                {rMultiple(g.avgR)}
              </td>
              <td
                className={`px-3 py-2 text-right tabular ${pnlClass(g.totalPnl)}`}
              >
                {money(g.totalPnl, currency)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}
