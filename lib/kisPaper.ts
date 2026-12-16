import "server-only";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { assertPaperRequest, parseAccountNo, PaperGuardError } from "@/lib/fip1cPaper";
import {
  KIS_ORD_DVSN,
  KIS_PAPER_BASE_URL,
  KIS_PAPER_MAX_PAGES,
  KIS_PAPER_MIN_INTERVAL_MS,
  KIS_PAPER_RATE_RETRIES,
  KIS_PAPER_RATE_RETRY_DELAY_MS,
  KIS_PAPER_TOKEN_EXPIRY_BUFFER_S,
  KIS_PAPER_TOKEN_MIN_LEFT_MS,
  KIS_PAPER_TOKEN_ROW_ID,
  KIS_PAPER_TR,
} from "@/lib/fip1cPaperConfig";

/**
 * KIS 모의투자 전용 클라이언트(FIP1C 모의 매매 검증). 실전 클라이언트(lib/kis.ts)와 코드·토큰·키를 공유하지 않는다.
 * - 주소는 KIS_PAPER_BASE_URL(모의 도메인) 고정, 모든 요청은 assertPaperRequest(모의 도메인·모의 TR ID)를 먼저 통과한다.
 * - fetch는 이 파일의 두 곳뿐이고 둘 다 리다이렉트를 오류로 처리한다(다른 주소로 넘겨받지 않음).
 * - 키: KIS_PAPER_APP_KEY / KIS_PAPER_APP_SECRET / KIS_PAPER_ACCOUNT_NO(GitHub Secrets). 값은 출력하지 않는다.
 */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function creds(): { appKey: string; appSecret: string; cano: string; prdt: string } {
  const appKey = process.env.KIS_PAPER_APP_KEY, appSecret = process.env.KIS_PAPER_APP_SECRET;
  if (!appKey || !appSecret) throw new Error("KIS_PAPER_APP_KEY / KIS_PAPER_APP_SECRET 환경 변수가 없다(모의투자 앱키를 GitHub Secrets에 등록해야 한다)");
  return { appKey, appSecret, ...parseAccountNo(process.env.KIS_PAPER_ACCOUNT_NO) };
}

let lastCall = 0;
async function throttle(): Promise<void> {
  const wait = lastCall + KIS_PAPER_MIN_INTERVAL_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastCall = Date.now();
}

let cachedToken: { token: string; exp: number } | null = null;

async function token(): Promise<string> {
  if (cachedToken && cachedToken.exp - Date.now() > KIS_PAPER_TOKEN_MIN_LEFT_MS) return cachedToken.token;
  const { data, error } = await supabaseAdmin.from("kis_tokens").select("access_token, expires_at").eq("id", KIS_PAPER_TOKEN_ROW_ID).maybeSingle();
  if (error) throw new Error(`모의 토큰 조회 실패: ${error.message}`);
  if (data && new Date(data.expires_at).getTime() - Date.now() > KIS_PAPER_TOKEN_MIN_LEFT_MS) {
    cachedToken = { token: data.access_token as string, exp: new Date(data.expires_at).getTime() };
    return cachedToken.token;
  }
  const { appKey, appSecret } = creds();
  const url = `${KIS_PAPER_BASE_URL}/oauth2/tokenP`;
  assertPaperRequest(url, null);
  await throttle();
  const res = await fetch(url, { method: "POST", redirect: "error", headers: { "content-type": "application/json; charset=utf-8" }, body: JSON.stringify({ grant_type: "client_credentials", appkey: appKey, appsecret: appSecret }) });
  const body = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error_description?: string; msg1?: string };
  if (!res.ok || !body.access_token) throw new Error(`모의 토큰 발급 실패(HTTP ${res.status}): ${body.error_description ?? body.msg1 ?? "응답에 토큰 없음"}`);
  const exp = Date.now() + Math.max(0, Number(body.expires_in ?? 0) - KIS_PAPER_TOKEN_EXPIRY_BUFFER_S) * 1000;
  const { error: we } = await supabaseAdmin.from("kis_tokens").upsert({ id: KIS_PAPER_TOKEN_ROW_ID, access_token: body.access_token, expires_at: new Date(exp).toISOString(), updated_at: new Date().toISOString() });
  if (we) throw new Error(`모의 토큰 저장 실패: ${we.message}`);
  cachedToken = { token: body.access_token, exp };
  return body.access_token;
}

interface KisResp { rt_cd?: string; msg_cd?: string; msg1?: string; output?: unknown; output1?: unknown; output2?: unknown; ctx_area_fk100?: string; ctx_area_nk100?: string }

async function call(method: "GET" | "POST", path: string, trId: string, data: Record<string, string>, trCont = ""): Promise<{ body: KisResp; trCont: string }> {
  const { appKey, appSecret } = creds();
  const url = method === "GET" ? `${KIS_PAPER_BASE_URL}${path}?${new URLSearchParams(data).toString()}` : `${KIS_PAPER_BASE_URL}${path}`;
  assertPaperRequest(url, trId);
  for (let attempt = 0; ; attempt++) {
    await throttle();
    const res = await fetch(url, {
      method,
      redirect: "error",
      headers: { "content-type": "application/json; charset=utf-8", authorization: `Bearer ${await token()}`, appkey: appKey, appsecret: appSecret, tr_id: trId, custtype: "P", tr_cont: trCont },
      body: method === "POST" ? JSON.stringify(data) : undefined,
    });
    const body = (await res.json().catch(() => ({}))) as KisResp;
    if (body.msg_cd === "EGW00201" && attempt < KIS_PAPER_RATE_RETRIES) { await sleep(KIS_PAPER_RATE_RETRY_DELAY_MS); continue; }
    if (!res.ok && body.rt_cd === undefined) throw new Error(`모의투자 ${trId} HTTP ${res.status}`);
    return { body, trCont: res.headers.get("tr_cont") ?? "" };
  }
}

/** 조회(실패면 throw) — 페이지가 이어지면(tr_cont F/M) 다음 페이지를 붙인다. */
async function inquire(path: string, trId: string, params: Record<string, string>): Promise<{ rows: Record<string, string>[]; output2: Record<string, string>[] }> {
  const rows: Record<string, string>[] = [];
  let output2: Record<string, string>[] = [];
  let fk = "", nk = "", cont = "";
  for (let page = 0; page < KIS_PAPER_MAX_PAGES; page++) {
    const { body, trCont } = await call("GET", path, trId, { ...params, CTX_AREA_FK100: fk, CTX_AREA_NK100: nk }, cont);
    if (body.rt_cd !== "0") throw new Error(`모의투자 ${trId} 실패: ${body.msg_cd ?? ""} ${body.msg1 ?? ""}`.trim());
    rows.push(...((body.output1 as Record<string, string>[] | undefined) ?? []));
    const o2 = body.output2;
    output2 = Array.isArray(o2) ? (o2 as Record<string, string>[]) : o2 ? [o2 as Record<string, string>] : output2;
    if (trCont !== "F" && trCont !== "M") break;
    fk = body.ctx_area_fk100 ?? ""; nk = body.ctx_area_nk100 ?? ""; cont = "N";
  }
  return { rows, output2 };
}

const num = (v: string | undefined): number => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

export interface PaperHolding { code: string; name: string; qty: number; avgPrice: number; price: number; evalAmt: number }
export interface PaperBalance { holdings: PaperHolding[]; totalEval: number; cash: number; d2Cash: number; stockEval: number; dayBuy: number; daySell: number; dayCost: number }

export async function paperBalance(): Promise<PaperBalance> {
  const { cano, prdt } = creds();
  const { rows, output2 } = await inquire("/uapi/domestic-stock/v1/trading/inquire-balance", KIS_PAPER_TR.balance, {
    CANO: cano, ACNT_PRDT_CD: prdt, AFHR_FLPR_YN: "N", OFL_YN: "", INQR_DVSN: "02", UNPR_DVSN: "01", FUND_STTL_ICLD_YN: "N", FNCG_AMT_AUTO_RDPT_YN: "N", PRCS_DVSN: "00",
  });
  const s = output2[0] ?? {};
  return {
    holdings: rows.filter((r) => num(r.hldg_qty) > 0).map((r) => ({ code: r.pdno, name: r.prdt_name, qty: num(r.hldg_qty), avgPrice: num(r.pchs_avg_pric), price: num(r.prpr), evalAmt: num(r.evlu_amt) })),
    totalEval: num(s.tot_evlu_amt), cash: num(s.dnca_tot_amt), d2Cash: num(s.prvs_rcdl_excc_amt), stockEval: num(s.scts_evlu_amt),
    dayBuy: num(s.thdt_buy_amt), daySell: num(s.thdt_sll_amt), dayCost: num(s.thdt_tlex_amt),
  };
}

/** 주문가능현금(매수가능조회). code·가격 기준으로 계산되지만 현금 자체는 종목과 무관하다. */
export async function paperOrderableCash(code: string, price: number): Promise<number> {
  const { cano, prdt } = creds();
  const { body } = await call("GET", "/uapi/domestic-stock/v1/trading/inquire-psbl-order", KIS_PAPER_TR.psblOrder, {
    CANO: cano, ACNT_PRDT_CD: prdt, PDNO: code, ORD_UNPR: String(price > 0 ? Math.round(price) : 0), ORD_DVSN: price > 0 ? KIS_ORD_DVSN.limit : KIS_ORD_DVSN.market, CMA_EVLU_AMT_ICLD_YN: "N", OVRS_ICLD_YN: "N",
  });
  if (body.rt_cd !== "0") throw new Error(`모의투자 매수가능조회 실패: ${body.msg_cd ?? ""} ${body.msg1 ?? ""}`.trim());
  return num((body.output as Record<string, string> | undefined)?.ord_psbl_cash);
}

/** 현재가(장 마감 뒤엔 그날 종가). 실패하면 null. */
export async function paperPrice(code: string): Promise<{ price: number; name: string } | null> {
  const { body } = await call("GET", "/uapi/domestic-stock/v1/quotations/inquire-price", KIS_PAPER_TR.price, { FID_COND_MRKT_DIV_CODE: "J", FID_INPUT_ISCD: code });
  const o = body.output as Record<string, string> | undefined;
  if (body.rt_cd !== "0" || !o || !(num(o.stck_prpr) > 0)) return null;
  return { price: num(o.stck_prpr), name: o.hts_kor_isnm ?? code };
}

export interface OrderResult { ok: boolean; odno: string | null; msg: string; at: string }

/** 주문(모의). 거부·오류도 throw하지 않고 결과로 돌려준다(기록용). */
export async function paperOrder(side: "buy" | "sell", code: string, qty: number, ordDvsn: string, price: number): Promise<OrderResult> {
  const { cano, prdt } = creds();
  const at = new Date().toISOString();
  try {
    const { body } = await call("POST", "/uapi/domestic-stock/v1/trading/order-cash", side === "buy" ? KIS_PAPER_TR.buy : KIS_PAPER_TR.sell, {
      CANO: cano, ACNT_PRDT_CD: prdt, PDNO: code, ORD_DVSN: ordDvsn, ORD_QTY: String(Math.trunc(qty)), ORD_UNPR: String(Math.round(price)),
    });
    const o = body.output as Record<string, string> | undefined;
    return { ok: body.rt_cd === "0", odno: o?.ODNO ?? null, msg: `${body.msg_cd ?? ""} ${body.msg1 ?? ""}`.trim(), at };
  } catch (e) {
    if (e instanceof PaperGuardError) throw e;
    return { ok: false, odno: null, msg: e instanceof Error ? e.message : String(e), at };
  }
}

export interface PaperFill { odno: string; side: "buy" | "sell"; code: string; name: string; ordQty: number; filledQty: number; avgPrice: number; rejectedQty: number; remainQty: number; ordTime: string }

/** 그날 주문·체결 내역(주문번호별). */
export async function paperDailyFills(dateIso: string): Promise<PaperFill[]> {
  const { cano, prdt } = creds();
  const ymd = dateIso.replace(/-/g, "");
  const { rows } = await inquire("/uapi/domestic-stock/v1/trading/inquire-daily-ccld", KIS_PAPER_TR.dailyCcld, {
    CANO: cano, ACNT_PRDT_CD: prdt, INQR_STRT_DT: ymd, INQR_END_DT: ymd, SLL_BUY_DVSN_CD: "00", INQR_DVSN: "00", PDNO: "", CCLD_DVSN: "00", ORD_GNO_BRNO: "", ODNO: "", INQR_DVSN_3: "00", INQR_DVSN_1: "",
  });
  return rows.filter((r) => r.odno).map((r) => ({
    odno: r.odno, side: r.sll_buy_dvsn_cd === "01" ? "sell" : "buy", code: r.pdno, name: r.prdt_name,
    ordQty: num(r.ord_qty), filledQty: num(r.tot_ccld_qty), avgPrice: num(r.avg_prvs), rejectedQty: num(r.rjct_qty), remainQty: num(r.rmn_qty), ordTime: r.ord_tmd ?? "",
  }));
}
