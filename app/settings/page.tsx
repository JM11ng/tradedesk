"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Field,
  NumberInput,
  Select,
} from "@/components/ui";
import { SCHEMA_VERSION } from "@/lib/constants";
import { demoData } from "@/lib/demo";
import { download, toCSV, toJSON, toMarkdown } from "@/lib/export";
import { money } from "@/lib/format";
import { normalize } from "@/lib/storage";
import { useStore } from "@/lib/store";

export default function SettingsPage() {
  const { ready, settings, trades, updateSettings, replaceAll, exportData } =
    useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  if (!ready) return <div className="text-[13px] text-subtle">加载中…</div>;

  const stamp = new Date().toISOString().slice(0, 10);
  const oneR = (settings.accountEquity * settings.defaultRiskPct) / 100;

  function handleImport(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result));
        if (!Array.isArray(raw?.trades) || !raw?.settings) throw Error("无效备份");
        const data = normalize(raw);
        replaceAll(data);
        setMessage(`导入成功，共 ${data.trades.length} 笔交易。`);
      } catch {
        setMessage("导入失败：文件不是有效的 TradeDesk JSON。");
      }
    };
    reader.readAsText(file);
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[17px] font-semibold">设置</h1>
        <p className="text-[13px] text-subtle mt-0.5">
          数据只存在这台设备的浏览器里，不上传任何服务器。换设备或清缓存前记得导出。
        </p>
      </div>

      {message && <Alert tone="info">{message}</Alert>}

      <Card title="账户与风控">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field
            label="账户净值"
            hint={`单笔风险 ${settings.defaultRiskPct}% ≈ ${money(oneR, settings.currency)}（1R）`}
          >
            <NumberInput
              value={settings.accountEquity}
              onChange={(v) => updateSettings({ accountEquity: v ?? 0 })}
              step="100"
            />
          </Field>
          <Field label="计价货币">
            <Select
              value={settings.currency}
              onChange={(e) => updateSettings({ currency: e.target.value })}
            >
              <option value="USD">USD</option>
              <option value="CNY">CNY</option>
              <option value="HKD">HKD</option>
              <option value="CAD">CAD</option>
            </Select>
          </Field>
          <Field
            label="单笔最大风险 %"
            hint="新手建议 0.5%–1%，超过 2% 一串连亏就伤筋动骨"
          >
            <NumberInput
              value={settings.defaultRiskPct}
              onChange={(v) => updateSettings({ defaultRiskPct: v ?? 0 })}
              step="0.1"
            />
          </Field>
          <Field label="组合总风险上限 %" hint="所有持仓+计划同时打止损的最大损失">
            <NumberInput
              value={settings.maxOpenRiskPct}
              onChange={(v) => updateSettings({ maxOpenRiskPct: v ?? 0 })}
              step="0.5"
            />
          </Field>
          <Field label="单票仓位上限 %" hint="防止风险算得对、但一只票压了半个账户">
            <NumberInput
              value={settings.maxPositionPct}
              onChange={(v) => updateSettings({ maxPositionPct: v ?? 0 })}
              step="1"
            />
          </Field>
        </div>
      </Card>

      <Card title="佣金估算（IBKR 分层参考）">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="每股费率" hint="IBKR Tiered 美股约 0.0035–0.005">
            <NumberInput
              value={settings.commissionPerShare}
              onChange={(v) => updateSettings({ commissionPerShare: v ?? 0 })}
              step="0.0005"
            />
          </Field>
          <Field label="单笔最低佣金">
            <NumberInput
              value={settings.minCommission}
              onChange={(v) => updateSettings({ minCommission: v ?? 0 })}
              step="0.1"
            />
          </Field>
        </div>
        <p className="text-[12px] text-subtle mt-3">
          只是估算，用来判断一笔交易值不值得做。真实账单以券商为准。
        </p>
      </Card>

      <Card title="券商同步">
        <p className="text-[13px] text-ink-2 mb-3 leading-relaxed">
          导入多家券商的 CSV、交易表格或 XLSX，也可使用盈透 Flex 拉取成交。
          注意它只能填「实际成交」这一段 —— 止损、理由、复盘券商都不知道。
        </p>
        <Link
          href="/import"
          className="inline-flex rounded-md border border-hairline-strong bg-panel px-3 py-1.5 text-[13px] hover:bg-panel-2 td-transition"
        >
          打开成交中心 →
        </Link>
      </Card>

      <Card title="导出">
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() =>
              download(`tradedesk-${stamp}.json`, toJSON(exportData()), "application/json")
            }
          >
            JSON 备份
          </Button>
          <Button
            onClick={() => download(`trades-${stamp}.csv`, toCSV(trades), "text/csv")}
          >
            CSV 表格
          </Button>
          <Button
            variant="primary"
            onClick={() =>
              download(`复盘报告-${stamp}.md`, toMarkdown(exportData()), "text/markdown")
            }
          >
            复盘报告 (Markdown)
          </Button>
        </div>
        <p className="text-[12px] text-subtle mt-3">
          JSON 用来换设备恢复；CSV 丢进 Excel 自己拉透视表；Markdown
          那份是给人看的完整复盘，直接发给别人或贴给 AI 分析都行。
        </p>
      </Card>

      <Card title="导入与重置">
        <div className="flex flex-wrap gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImport(f);
              e.target.value = "";
            }}
          />
          <Button onClick={() => fileRef.current?.click()}>导入 JSON 备份</Button>
          <Button
            onClick={() => {
              replaceAll(demoData());
              setMessage("已载入 8 笔示例交易，可以先看看统计长什么样。");
            }}
          >
            载入示例数据
          </Button>
          {confirmClear ? (
            <Button
              variant="danger"
              onClick={() => {
                replaceAll({
                  schemaVersion: SCHEMA_VERSION,
                  settings,
                  trades: [],
                });
                setConfirmClear(false);
                setMessage("已清空全部交易记录。");
              }}
            >
              确认清空 {trades.length} 笔记录
            </Button>
          ) : (
            <Button variant="ghost" onClick={() => setConfirmClear(true)}>
              清空所有交易
            </Button>
          )}
        </div>
        <div className="mt-3">
          <Alert tone="warn">
            清空、导入备份和载入示例都会影响成交中心，并且会<strong>整体覆盖</strong>现有数据。操作前先导出一份 JSON。
          </Alert>
        </div>
      </Card>
    </div>
  );
}
