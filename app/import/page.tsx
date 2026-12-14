"use client";
import Link from "next/link";
import { useState, useRef } from "react";
import {
  families,
  examples,
  readFile,
  parseText,
  findHeader,
  fields,
  guess,
  names,
  parseRows,
  currencies,
  candidates,
  type Receipt,
  type Mapping,
} from "@/lib/brokers";
import { useStore } from "@/lib/store";
import { applyAsExecution, applyAsExit } from "@/lib/ibkr";
import { price } from "@/lib/format";
import type { Trade } from "@/lib/types";
type Sheet = { title: string; rows: string[][] };
function Summary({ f }: { f: Receipt }) {
  return (
    <>
      <div>
        <b>{f.symbol}</b>
        <small>
          {f.date} {f.time}
        </small>
      </div>
      <div>
        {f.side === "buy" ? "买入" : "卖出"} {f.quantity} 股
        <small>
          单价 {price(f.price)} {f.currency}
        </small>
      </div>
      <div>
        {(f.price * f.quantity).toLocaleString("en-US", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 4,
        })}{" "}
        {f.currency}
        <small>费用 {f.feeKnown ? f.commission : "待核对"}</small>
      </div>
    </>
  );
}
function ReceiptLine({ f }: { f: Receipt }) {
  const { trades, settings, receipts, saveTrade, replaceAll, exportData } =
    useStore();
  const linked = trades.find(
    (t) => t.execution?.receiptId === f.id || t.exit?.receiptId === f.id,
  );
  const options = candidates(f, trades, settings.currency, receipts);
  const [select, choose] = useState("");
  const [fee, setFee] = useState("");
  const [warn, setWarn] = useState("");
  const [remove, ask] = useState(false);
  const target = options.find((t) => t.id === select);
  function apply(t: Trade) {
    const item = { ...f, commission: f.feeKnown ? f.commission : Number(fee) };
    const next =
      t.status === "planned" ? applyAsExecution(t, item) : applyAsExit(t, item);
    if (t.status === "planned" && next.execution)
      next.execution.receiptId = f.id;
    else if (next.exit) next.exit.receiptId = f.id;
    try {
      if (f.feeKnown) saveTrade(next);
      else
        replaceAll({
          ...exportData(),
          receipts: receipts.map((r) =>
            r.id === f.id ? { ...item, feeKnown: true } : r,
          ),
          trades: trades.map((r) =>
            r.id === t.id
              ? { ...next, updatedAt: new Date().toISOString() }
              : r,
          ),
        });
    } catch {
      setWarn("保存失败，请检查可用存储空间。");
    }
  }
  return (
    <article className="receipt">
      <div className="receiptgrid">
        <Summary f={f} />
        <div>
          {f.source}
          <small>
            {f.alias} {f.deal ? "· " + f.deal : ""}
          </small>
        </div>
      </div>
      <div className="lineBar">
        {linked ? (
          <Link href={"/trades/" + linked.id}>已关联 · 查看日志 ↗</Link>
        ) : (
          <>
            {options.length ? (
              <select
                aria-label="匹配交易"
                value={select}
                onChange={(e) => choose(e.target.value)}
              >
                <option value="">选择交易日志</option>
                {options.map((t) => (
                  <option value={t.id} key={t.id}>
                    {t.status === "planned" ? "开仓" : "平仓"} · {t.symbol} ·{" "}
                    {t.direction === "short" ? "做空" : "做多"} · {t.plan.entry}{" "}
                    · {t.createdAt.slice(0, 10)} · {t.id.slice(-4)}
                  </option>
                ))}
              </select>
            ) : (
              <span>
                {f.currency !== settings.currency
                  ? "异币种 · 仅留档"
                  : "暂没有同代码、方向及股数匹配的计划或持仓"}
              </span>
            )}
            {target && !f.feeKnown && (
              <label>
                实际总费用{" "}
                <input
                  aria-label="实际总费用"
                  type="number"
                  min="0"
                  placeholder="请核实"
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                />
              </label>
            )}
            {target && (
              <button
                className="primary"
                disabled={
                  !f.feeKnown &&
                  (!fee || !Number.isFinite(Number(fee)) || Number(fee) < 0)
                }
                onClick={() => apply(target)}
              >
                确认{target.status === "planned" ? "开仓" : "平仓"}记账
              </button>
            )}
            <button
              className="delete"
              onClick={() => {
                if (!remove) {
                  ask(true);
                  return;
                }
                try {
                  replaceAll({
                    ...exportData(),
                    receipts: receipts.filter((a) => a.id !== f.id),
                  });
                } catch {
                  setWarn("移除失败");
                }
              }}
            >
              {remove ? "确认移除" : "移除"}
            </button>
            {remove && <button onClick={() => ask(false)}>取消</button>}
          </>
        )}
      </div>
      {warn && <p role="alert">{warn}</p>}
    </article>
  );
}
export default function ImportPage() {
  const { ready, receipts, exportData, replaceAll, settings } = useStore();
  const [family, setFamily] = useState(0),
    [source, setSource] = useState(families[0].sources[0]),
    [alias, setAlias] = useState("账户 1"),
    [fallback, setCurrency] = useState("CNY");
  const [sheets, load] = useState<Sheet[]>([]),
    [index, setIndex] = useState(0),
    [header, setHead] = useState(0),
    [mapping, map] = useState<Mapping>(guess([]));
  const [mdy, setMdy] = useState(true),
    [paste, setPaste] = useState(""),
    [msg, say] = useState(""),
    [busy, wait] = useState(false),
    [page, setPage] = useState(0),
    [hist, setHist] = useState(0);
  const [query, filter] = useState(""),
    [archive, view] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const rows = sheets[index]?.rows || [],
    head = rows[header] || [];
  const demo = process.env.NEXT_PUBLIC_TD_DEMO === "1";
  const sampleOnly = !demo && sheets[index]?.title === "模拟成交";
  const keys = fields.filter((k) => mapping[k] >= 0);
  const error = fields.slice(0, 5).some((k) => mapping[k] < 0)
    ? "请在下方指定日期、证券代码、买卖方向、成交数量和成交价格。"
    : new Set(keys.map((k) => mapping[k])).size < keys.length
      ? "同一列不能重复使用，请检查映射。"
      : !alias.trim()
        ? "请填写账户别名。"
        : "";
  const records = error
    ? []
    : parseRows(
        rows.slice(header + 1),
        mapping,
        source,
        alias.trim(),
        fallback,
        mdy,
        receipts,
        header + 2,
      );
  const fresh = records.flatMap((r) => (r.item ? [r.item] : []));
  const history = receipts.filter((f) =>
    [f.source, f.alias, f.symbol, f.currency].some((a) =>
      a.toUpperCase().includes(query.trim().toUpperCase()),
    ),
  );
  function choose(book: Sheet[], i = 0) {
    const r = book[i]?.rows ?? [];
    if (r.length > 5001 || r.some((row) => row.length > 250))
      throw Error("表格过大，请分批导出，每批不超过 5000 笔、250 列。");
    const h = findHeader(r);
    load(book);
    setIndex(i);
    setHead(h);
    map(guess(r[h] ?? [], source));
    setPage(0);
    say(book.length && !r.length ? "工作表为空，请选择其他表。" : "");
  }
  function reset() {
    choose([]);
    setPaste("");
  }
  function group(i: number) {
    reset();
    setSource(families[i].sources[0]);
    setFamily(i);
    setCurrency(families[i].currency);
    setMdy(true);
  }
  function text(s: string, title: string) {
    try {
      choose([{ rows: parseText(s), title }]);
    } catch (e) {
      say(String(e));
    }
  }
  async function upload(f: File) {
    wait(true);
    reset();
    try {
      const book = await readFile(f);
      if (!book.length) throw Error("文件为空");
      choose(book);
    } catch (e) {
      say(
        "读取失败。" +
          (e instanceof Error ? e.message : "请另存为 CSV 后再试。"),
      );
    } finally {
      wait(false);
    }
  }
  function commit() {
    if (sampleOnly) return;
    const before = exportData(),
      ids = new Set((before.receipts ?? []).map((f) => f.id));
    const items = fresh.filter((f) => !ids.has(f.id));
    try {
      replaceAll({
        ...before,
        receipts: [...items, ...(before.receipts ?? [])],
      });
      reset();
      filter("");
      setHist(0);
      view(true);
      say("已加入 " + items.length + " 笔成交。关联日志后才会计入工作台。");
    } catch {
      say("保存失败，原记录未改动。请先备份并检查存储空间。");
    }
  }
  if (!ready) return null;
  const pages = (total: number, n: number, set: (i: number) => void) =>
    total <= 12 ? null : (
      <div className="pager">
        <button disabled={n === 0} onClick={() => set(n - 1)}>
          上一页
        </button>
        {n + 1} / {Math.ceil(total / 12)}
        <button disabled={(n + 1) * 12 >= total} onClick={() => set(n + 1)}>
          下一页
        </button>
      </div>
    );
  return (
    <div className="broker">
      <div className="spread intro">
        <div>
          <h1>成交中心</h1>
          <p className="note">
            {demo
              ? "模拟体验，刷新后重置。"
              : "多券商成交集中留档，按原币种核对。"}
          </p>
        </div>
        <Link className="syncLink" href="/import/ibkr">
          {demo ? "IBKR 同步说明 ↗" : "IBKR Flex 同步 ↗"}
        </Link>
      </div>
      <div className="switcher">
        <button
          aria-pressed={!archive}
          onClick={() => {
            view(false);
            say("");
          }}
        >
          导入成交
        </button>
        <button
          aria-pressed={archive}
          onClick={() => {
            view(true);
            say("");
          }}
        >
          成交档案　{receipts.length}
        </button>
      </div>
      {msg && (
        <p className="notice" role="status">
          {msg}
        </p>
      )}
      {archive ? (
        <section className="paper">
          <div className="spread">
            <h2>成交档案</h2>
            <input
              type="search"
              placeholder="搜索代码、币种或券商"
              value={query}
              onChange={(e) => {
                filter(e.target.value);
                setHist(0);
              }}
            />
          </div>
          <p className="note">
            当前日志以 {settings.currency}{" "}
            计价。请核对账户、费用与交易日期，仅支持整笔对应。归档本身不改变持仓。
          </p>
          {!history.length && (
            <div className="blank">
              没有符合条件的成交。
              <button onClick={() => view(false)}>返回导入 →</button>
            </div>
          )}
          {history.slice(hist * 12, hist * 12 + 12).map((f) => (
            <ReceiptLine key={f.id} f={f} />
          ))}
          {pages(history.length, hist, setHist)}
        </section>
      ) : (
        <>
          <section className="paper ingest">
            <fieldset disabled={busy}>
              <div className="regions">
                {families.map((f, i) => (
                  <button
                    key={i}
                    aria-pressed={i === family}
                    onClick={() => group(i)}
                  >
                    {f.name}
                  </button>
                ))}
              </div>
              <div className="fields">
                <label>
                  券商来源
                  <select
                    value={source}
                    onChange={(e) => {
                      reset();
                      setSource(e.target.value);
                    }}
                  >
                    {families[family].sources.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label>
                  账户别名
                  <input
                    maxLength={30}
                    value={alias}
                    onChange={(e) => setAlias(e.target.value)}
                    placeholder="不要填真实账号"
                  />
                </label>
                <label>
                  文件缺少币种时
                  <select
                    value={fallback}
                    onChange={(e) => setCurrency(e.target.value)}
                  >
                    <option value="">跳过该笔</option>
                    {currencies.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  非年份开头的日期
                  <select
                    value={mdy ? "m" : "d"}
                    onChange={(e) => {
                      setMdy(e.target.value === "m");
                      setPage(0);
                    }}
                  >
                    <option value="m">月 / 日 / 年</option>
                    <option value="d">日 / 月 / 年</option>
                  </select>
                </label>
              </div>
              {!sheets.length ? (
                <>
                  <div
                    className="dropzone"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const f = e.dataTransfer.files[0];
                      if (f && !busy) upload(f);
                    }}
                  >
                    <svg
                      viewBox="0 0 42 42"
                      width="44"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M6 26v7q0 3 3 3h24q3 0 3-3v-7M21 27V5m-9 9 9-9 9 9" />
                    </svg>
                    <h2>{busy ? "正在读取…" : "选择或拖入成交明细"}</h2>
                    <p className="note">
                      CSV、XLSX、TXT、TSV · 单个文件 5 MB 以内
                    </p>
                    <div className="cta">
                      <button
                        className="primary"
                        onClick={() => file.current?.click()}
                      >
                        选择文件
                      </button>
                      <button
                        className="action"
                        onClick={() =>
                          text(
                            examples[source] ?? families[family].example,
                            "模拟成交",
                          )
                        }
                      >
                        试用示例
                      </button>
                    </div>
                    <input
                      hidden
                      ref={file}
                      type="file"
                      accept=".csv,.xlsx,.tsv,.txt"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) upload(f);
                        e.target.value = "";
                      }}
                    />
                  </div>
                  <details>
                    <summary>从 Excel 或交易软件粘贴表格</summary>
                    <textarea
                      aria-label="粘贴成交表"
                      value={paste}
                      onChange={(e) => setPaste(e.target.value)}
                      maxLength={1000000}
                      placeholder="请同时复制表头和成交数据"
                    />
                    <button
                      className="primary"
                      disabled={!paste.trim()}
                      onClick={() => text(paste, "粘贴的表格")}
                    >
                      预览表格
                    </button>
                  </details>
                </>
              ) : (
                <>
                  <div className="spread fileName">
                    <b>{sheets[index].title}</b>
                    <button onClick={reset}>换文件</button>
                  </div>
                  {sheets.length > 1 && (
                    <select
                      aria-label="工作表"
                      value={index}
                      onChange={(e) => {
                        try {
                          choose(sheets, +e.target.value);
                        } catch (e) {
                          say(String(e));
                        }
                      }}
                    >
                      {sheets.map((s, i) => (
                        <option key={i} value={i}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                  )}
                  <details open={!!error}>
                    <summary>列名对应与费用设置</summary>
                    <div className="fields">
                      <label>
                        表头行
                        <select
                          value={header}
                          onChange={(e) => {
                            setHead(+e.target.value);
                            map(guess(rows[+e.target.value], source));
                            setPage(0);
                          }}
                        >
                          {rows.slice(0, 40).map((r, i) => (
                            <option key={i} value={i}>
                              第 {i + 1} 行 · {r.join(" ").slice(0, 28)}
                            </option>
                          ))}
                        </select>
                      </label>
                      {fields.map((k, i) => (
                        <label key={k}>
                          {names[i]}
                          {i < 5 ? " *" : ""}
                          <select
                            value={mapping[k]}
                            onChange={(e) => {
                              map({ ...mapping, [k]: +e.target.value });
                              setPage(0);
                            }}
                          >
                            <option value={-1}>不使用</option>
                            {head.map((c, j) => (
                              <option key={j} value={j}>
                                {j + 1} · {c}
                              </option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </div>
                  </details>
                  {error ? (
                    <p role="alert">{error}</p>
                  ) : (
                    <>
                      <div className="spread batch">
                        <h2>
                          可导入 {fresh.length} 笔　
                          <small>跳过 {records.length - fresh.length} 笔</small>
                        </h2>
                        <button
                          className="primary"
                          onClick={commit}
                          disabled={!fresh.length || sampleOnly}
                        >
                          {sampleOnly
                            ? "示例仅供预览"
                            : `确认导入 ${fresh.length} 笔`}
                        </button>
                      </div>
                      <p className="note">
                        请核对日期与币种。优先使用总费用，否则合计已映射的佣金、税费、过户费和其他费。缺失费用需在关联时补填。
                      </p>
                      {records.slice(page * 12, page * 12 + 12).map((r) => (
                        <div className="receiptgrid sample" key={r.row}>
                          {r.item ? (
                            <>
                              <Summary f={r.item} />
                              <span>
                                第 {r.row} 行
                                <small>{r.warning || "可导入"}</small>
                              </span>
                            </>
                          ) : (
                            <p>
                              第 {r.row} 行已跳过 · {r.reason}
                            </p>
                          )}
                        </div>
                      ))}
                      {pages(records.length, page, setPage)}
                    </>
                  )}
                </>
              )}
            </fieldset>
          </section>
          <aside className="note">
            文件只在浏览器中解析。每次选择一个账户的股票或 ETF
            成交明细，请勿使用委托表、持仓快照或包含登录凭证的文件。券商名称用于标记来源，实际兼容性以预览为准。
          </aside>
        </>
      )}
    </div>
  );
}
