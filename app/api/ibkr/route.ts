import { NextResponse } from "next/server";
import {
  parseFlexError,
  parseFlexTrades,
  parseSendRequest,
  type BrokerFill,
} from "@/lib/ibkr";

/**
 * 盈透 Flex Web Service 的转发层。
 *
 * 存在的唯一理由是 CORS：浏览器直连 interactivebrokers.com 会被挡。
 * 这个路由不存储任何东西 —— Token 由前端每次带上来，用完即弃。
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SEND_REQUEST_URL =
  "https://ndcdyn.interactivebrokers.com/AccountManagement/FlexWebService/SendRequest";

/** 报表生成需要几秒，轮询等它 */
const MAX_POLLS = 6;
const POLL_DELAY_MS = 2500;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function fail(message: string, status = 400, hint?: string) {
  return NextResponse.json({ error: message, hint }, { status });
}

export async function POST(request: Request) {
  let body: { token?: string; queryId?: string };
  try {
    body = await request.json();
  } catch {
    return fail("请求格式不对");
  }

  const token = body.token?.trim();
  const queryId = body.queryId?.trim();

  if (!token || !queryId) {
    return fail("需要 Flex Token 和 Query ID");
  }
  if (!/^\d+$/.test(queryId)) {
    return fail("Query ID 应该是一串纯数字");
  }

  const params = new URLSearchParams({ t: token, q: queryId, v: "3" });

  let sendXml: string;
  try {
    const res = await fetch(`${SEND_REQUEST_URL}?${params}`, {
      cache: "no-store",
      headers: { "User-Agent": "TradeDesk/1.0" },
    });
    sendXml = await res.text();
  } catch {
    return fail("连不上盈透，检查一下网络", 502);
  }

  const sendError = parseFlexError(sendXml);
  if (sendError && !sendError.retryable) {
    return fail(
      `盈透拒绝了请求：${sendError.message}`,
      400,
      sendError.code === "1012" || /token/i.test(sendError.message)
        ? "Token 可能过期了，去后台重新生成一个"
        : undefined,
    );
  }

  const sent = parseSendRequest(sendXml);
  if (!sent) {
    return fail("盈透的响应看不懂，可能是 Token 或 Query ID 填错了", 502);
  }

  // 拿着 reference code 去取报表，生成中就等一会儿再试
  let statementXml = "";
  for (let attempt = 0; attempt < MAX_POLLS; attempt++) {
    if (attempt > 0) await sleep(POLL_DELAY_MS);

    const getParams = new URLSearchParams({
      q: sent.referenceCode,
      t: token,
      v: "3",
    });

    try {
      const res = await fetch(`${sent.url}?${getParams}`, {
        cache: "no-store",
        headers: { "User-Agent": "TradeDesk/1.0" },
      });
      statementXml = await res.text();
    } catch {
      return fail("取报表时连接中断", 502);
    }

    const err = parseFlexError(statementXml);
    if (!err) break;
    if (!err.retryable) {
      return fail(`盈透返回错误：${err.message}`, 400);
    }
    statementXml = "";
  }

  if (!statementXml) {
    return fail(
      "报表一直在生成中，等了 15 秒还没好。过一会儿再试。",
      504,
    );
  }

  const fills: BrokerFill[] = parseFlexTrades(statementXml);

  return NextResponse.json({
    fills,
    count: fills.length,
    // 报表里一条成交都没有是正常情况（比如查询区间内没交易），不算错误
    empty: fills.length === 0,
  });
}
