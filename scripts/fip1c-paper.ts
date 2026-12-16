/**
 * FIP1C KIS 모의투자 매매 검증 배치(사용자 승인 2026-12-16). 운영 문서: docs/ops/fip1c-paper-trading.md
 *
 * 모의투자 계좌·모의투자 도메인만 쓴다(lib/kisPaper.ts, 모든 요청은 lib/fip1cPaper.ts assertPaperRequest 통과). 실전 클라이언트(lib/kis.ts)는 import하지 않는다.
 *
 * FIP1C_PAPER_MODE
 * - trade: 체결일(그달 첫 거래일, pg_cron 'trigger-fip1c-paper-trade'가 15:05 KST에 시작). 스크리닝 카드와 같은 신호·수량 규칙으로
 *   15:20 종가 동시호가에 매도(시장가) 먼저·매수(지정가 = 현재가 × 1.01 호가 올림) 나중 → 15:31 체결 확인 → 미체결·현금 부족분은
 *   15:40 장후 시간외 종가로 1회 재시도 → 그래도 남으면 기록만 → 16:01 일별 기록.
 * - daily: 장 마감 뒤 계좌 평가액·그날 체결(체결가와 종가 차이, 수수료·세금 추정)을 저장하고, 끝난 달은 포워드 장부와 월별 비교.
 * - test: 정규장 시간에 1종목 1주 시장가 매수 → 체결 확인 → 1주 시장가 매도(경로 확인용).
 */
import { assertPaperRequest, allocateBuys, annualizedGapPp, decomposeMonth, fillVsClosePct, forwardReturn, krxTickUp, parseForwardLog, planRebalance, targetShares, type PlanLine } from "@/lib/fip1cPaper";
import { paperBalance, paperDailyFills, paperOrder, paperOrderableCash, paperPrice, type PaperBalance } from "@/lib/kisPaper";
import {
  getSignalByExecDate, hasPaperDaily, hasTradeOrdersBy, insertPaperMonthly, insertPaperOrder, listPaperDaily, listPaperMonthly, listPaperOrders, normOdno, recordPaperAttempt, updatePaperOrder, upsertPaperDaily, type PaperDailySummary, type PaperOrderRow,
} from "@/lib/fip1cPaperStorage";
import { assertDbGuard, getDbBytes, getPrevOpenDay, isOpenDay } from "@/lib/fip1cStorage";
import { getSecuritiesTaxRate } from "@/lib/transactionCost";
import { FEE_PCT_PER_SIDE, SLIPPAGE_PCT_PER_SIDE } from "@/lib/transactionCostConfig";
import {
  FIP1C_FORWARD_LOG_URL, FIP1C_PAPER_BUY_LIMIT_PREMIUM, FIP1C_PAPER_GAP_ALERT_PP, FIP1C_PAPER_REFERENCE_CAPITAL, FIP1C_PAPER_REFERENCE_WARN_FRAC, FIP1C_PAPER_TEST, FIP1C_PAPER_TIMES,
  FIP1C_PAPER_WAIT_POLL_MAX_MS, FIP1C_PAPER_WAIT_POLL_MIN_MS, KIS_ORD_DVSN,
} from "@/lib/fip1cPaperConfig";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const kst = (): { date: string; time: string } => {
  const d = new Date();
  return { date: d.toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" }), time: d.toLocaleTimeString("en-GB", { timeZone: "Asia/Seoul", hour12: false }) };
};
async function waitUntil(hms: string): Promise<void> {
  for (;;) {
    const { time } = kst();
    if (time >= hms) return;
    const [h, m, s] = hms.split(":").map(Number), [h2, m2, s2] = time.split(":").map(Number);
    await sleep(Math.min(FIP1C_PAPER_WAIT_POLL_MAX_MS, Math.max(FIP1C_PAPER_WAIT_POLL_MIN_MS, ((h - h2) * 3600 + (m - m2) * 60 + (s - s2)) * 1000)));
  }
}
const won = (x: number): string => `${Math.round(x).toLocaleString("en-US")}원`;
const offReference = (v: number): boolean => Math.abs(v - FIP1C_PAPER_REFERENCE_CAPITAL) / FIP1C_PAPER_REFERENCE_CAPITAL > FIP1C_PAPER_REFERENCE_WARN_FRAC;
const FEE = FEE_PCT_PER_SIDE;

/** 실행 시작 때 가드가 실제로 실전 주소를 막는지 확인(막지 못하면 중단). */
function selfCheckGuard(): void {
  try {
    assertPaperRequest("https://openapi.koreainvestment.com:9443/uapi/domestic-stock/v1/trading/order-cash", "VTTC0802U");
  } catch {
    return;
  }
  throw new Error("모의투자 가드가 실전 도메인을 막지 못했다 — 중단");
}

async function priceMap(codes: Iterable<string>, fallback: Map<string, number>): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  for (const c of codes) {
    const p = await paperPrice(c);
    const v = p?.price ?? fallback.get(c);
    if (v && v > 0) out.set(c, v);
  }
  return out;
}

async function placeAndRecord(base: Omit<PaperOrderRow, "ok" | "odno" | "msg" | "ordered_at">): Promise<{ id: number; ok: boolean; odno: string | null }> {
  const r = await paperOrder(base.side, base.code, base.qty, base.ord_dvsn, base.limit_price ?? 0);
  const id = await insertPaperOrder({ ...base, ok: r.ok, odno: r.odno, msg: r.msg, ordered_at: r.at });
  console.log(`${base.phase} ${base.side === "buy" ? "매수" : "매도"} ${base.name}(${base.code}) ${base.qty}주 ${base.ord_dvsn === KIS_ORD_DVSN.limit ? `지정가 ${won(base.limit_price ?? 0)}` : base.ord_dvsn === KIS_ORD_DVSN.market ? "시장가" : `구분 ${base.ord_dvsn}`} → ${r.ok ? "접수" : "거부"} ${r.msg}`);
  return { id, ok: r.ok, odno: normOdno(r.odno) };
}

/** 그날 주문 행에 체결 수량·평균가를 채운다. 이 배치가 내지 않은 주문은 mode로 기록. 반환: 주문번호 → 체결 수량. */
async function syncFills(dateIso: string, mode: PaperOrderRow["mode"]): Promise<Map<string, number>> {
  const fills = await paperDailyFills(dateIso);
  const rows = await listPaperOrders(dateIso, dateIso);
  const byOdno = new Map(rows.filter((r) => r.odno).map((r) => [r.odno as string, r]));
  const out = new Map<string, number>();
  for (const f of fills) {
    const k = normOdno(f.odno) as string;
    out.set(k, f.filledQty);
    const row = byOdno.get(k);
    if (row?.id !== undefined) await updatePaperOrder(row.id, { filled_qty: f.filledQty, avg_price: f.avgPrice > 0 ? f.avgPrice : null });
    else await insertPaperOrder({ trade_date: dateIso, mode, phase: "external", side: f.side, code: f.code, name: f.name, qty: f.ordQty, planned_qty: null, ord_dvsn: "", limit_price: null, ok: true, odno: f.odno, msg: "이 배치가 내지 않은 주문(계좌 체결 내역에서 발견)", ordered_at: new Date().toISOString(), signal_date: null, filled_qty: f.filledQty, avg_price: f.avgPrice > 0 ? f.avgPrice : null });
  }
  return out;
}

async function trade(): Promise<void> {
  const { date: today } = kst();
  if ((await isOpenDay(today)) === false) { console.log(`${today}는 휴장일 — 주문 없음`); return; }
  const sig = await getSignalByExecDate(today);
  if (!sig) throw new Error(`체결일이 ${today}인 FIP1C 신호 행이 없다(11:10 신호 배치 실패 여부 확인) — 주문하지 않음`);
  assertDbGuard(await getDbBytes());
  if (kst().time > FIP1C_PAPER_TIMES.auctionLatest) throw new Error(`시작 시각 ${kst().time}가 동시호가 주문 마감(${FIP1C_PAPER_TIMES.auctionLatest}) 뒤 — 주문하지 않음`);
  console.log(`신호일 ${sig.signal_date} · 체결일 ${today} · 목표 ${sig.targets.length}줄`);

  await waitUntil(FIP1C_PAPER_TIMES.quote);
  const bal = await paperBalance();
  const account = bal.totalEval;
  console.log(`계좌 평가액 ${won(account)}(예수금 ${won(bal.cash)}, 주식 ${won(bal.stockEval)}, 보유 ${bal.holdings.length}종목)${offReference(account) ? ` — 기준 금액 ${won(FIP1C_PAPER_REFERENCE_CAPITAL)}과 다름, 실제 잔고 기준으로 계산` : ""}`);
  const targets = targetShares(sig.targets.map((t) => ({ code: t.code, name: t.name, weight: t.weight, close: t.close })), account);
  const holdings = new Map(bal.holdings.map((h) => [h.code, { name: h.name, qty: h.qty }]));
  const prices = await priceMap(new Set([...targets.keys(), ...holdings.keys()]), new Map(bal.holdings.map((h) => [h.code, h.price])));
  const firstCode = [...targets.keys()][0];
  const cash = await paperOrderableCash(firstCode, prices.get(firstCode) ?? 0);
  const taxRate = getSecuritiesTaxRate(today, "KR");
  // 동시호가 매수는 지정가(현재가 × 1.01 호가 올림)로 내므로 현금 부족 판단도 그 가격으로 한다.
  const limitOf = (c: string): number => krxTickUp((prices.get(c) as number) * (1 + FIP1C_PAPER_BUY_LIMIT_PREMIUM));
  const buyPrices = new Map([...prices.keys()].map((c) => [c, limitOf(c)]));
  const plan = planRebalance({ targets, holdings, prices, buyPrices, accountWon: account, cashWon: cash, feeRate: FEE, taxRate });
  console.log(`주문가능현금 ${won(cash)} · 매도 ${plan.sells.length}건 · 매수 ${plan.buys.length}건 · 돈이 모자라 줄인 종목 ${plan.reduced.map((r) => `${r.name} −${r.by}주`).join(", ") || "없음"} · 가격 없음 ${plan.noPrice.join(",") || "없음"}`);

  await waitUntil(FIP1C_PAPER_TIMES.auction);
  if (kst().time > FIP1C_PAPER_TIMES.auctionLatest) throw new Error(`동시호가 주문 마감(${FIP1C_PAPER_TIMES.auctionLatest})을 넘겨 주문하지 않음`);
  const common = { trade_date: today, mode: "trade" as const, signal_date: sig.signal_date };
  for (const s of plan.sells) await placeAndRecord({ ...common, phase: "auction", side: "sell", code: s.code, name: s.name, qty: s.qty, planned_qty: s.qty, ord_dvsn: KIS_ORD_DVSN.market, limit_price: null });
  const { now, rest } = allocateBuys(plan.buys, limitOf, cash, FEE);
  for (const b of now) {
    const full = plan.buys.find((x) => x.code === b.code)?.qty ?? b.qty;
    await placeAndRecord({ ...common, phase: "auction", side: "buy", code: b.code, name: b.name, qty: b.qty, planned_qty: full, ord_dvsn: KIS_ORD_DVSN.limit, limit_price: limitOf(b.code) });
  }
  for (const b of rest) await insertPaperOrder({ ...common, phase: "auction", side: "buy", code: b.code, name: b.name, qty: b.qty, planned_qty: plan.buys.find((x) => x.code === b.code)?.qty ?? b.qty, ord_dvsn: KIS_ORD_DVSN.limit, limit_price: limitOf(b.code), ok: false, odno: null, msg: "동시호가 시점 주문가능현금 부족 — 매도 체결 뒤 시간외 종가로 재시도", ordered_at: new Date().toISOString() });
  console.log(`동시호가 매수 ${now.length}건, 현금 부족으로 미룬 매수 ${rest.length}건`);

  await waitUntil(FIP1C_PAPER_TIMES.auctionCheck);
  await syncFills(today, "trade");
  // 남은 수량은 주문별 체결이 아니라 동시호가 뒤 실제 잔고와 목표 수량의 차이로 정한다(부분 체결·지연 보고·외부 주문에 흔들리지 않게).
  const held = new Map((await paperBalance()).holdings.map((h) => [h.code, h.qty]));
  const nameOf = (c: string): string => targets.get(c)?.name ?? holdings.get(c)?.name ?? c;
  const remSells: PlanLine[] = [], remBuys: PlanLine[] = [];
  for (const [c, q] of plan.finalQty) {
    if (plan.noPrice.includes(c)) continue;
    const d = q - (held.get(c) ?? 0);
    if (d < 0) remSells.push({ code: c, name: nameOf(c), qty: -d });
    else if (d > 0) remBuys.push({ code: c, name: nameOf(c), qty: d });
  }
  remBuys.sort((a, b) => (targets.get(b.code)?.weight ?? 0) - (targets.get(a.code)?.weight ?? 0) || (a.code < b.code ? -1 : 1));
  console.log(`동시호가 뒤 잔고 기준 남은 매도 ${remSells.length}건 · 매수 ${remBuys.length}건`);

  if (remSells.length + remBuys.length > 0) {
    await waitUntil(FIP1C_PAPER_TIMES.afterHours);
    if (kst().time > FIP1C_PAPER_TIMES.afterHoursLatest) console.warn("시간외 종가 마감 직전이라 재시도하지 않고 기록만 남김");
    else {
      for (const s of remSells) await placeAndRecord({ ...common, phase: "after_hours", side: "sell", code: s.code, name: s.name, qty: s.qty, planned_qty: s.qty, ord_dvsn: KIS_ORD_DVSN.afterHoursClose, limit_price: null });
      const closes = await priceMap(remBuys.map((b) => b.code), prices);
      const cash2 = await paperOrderableCash(remBuys[0]?.code ?? firstCode, closes.get(remBuys[0]?.code ?? firstCode) ?? 0);
      const alloc = allocateBuys(remBuys, (c) => closes.get(c) ?? 0, cash2, FEE);
      for (const b of alloc.now) await placeAndRecord({ ...common, phase: "after_hours", side: "buy", code: b.code, name: b.name, qty: b.qty, planned_qty: b.qty, ord_dvsn: KIS_ORD_DVSN.afterHoursClose, limit_price: null });
      for (const b of alloc.rest) await insertPaperOrder({ ...common, phase: "after_hours", side: "buy", code: b.code, name: b.name, qty: b.qty, planned_qty: b.qty, ord_dvsn: KIS_ORD_DVSN.afterHoursClose, limit_price: null, ok: false, odno: null, msg: "시간외 종가 시점에도 주문가능현금 부족 — 기록만", ordered_at: new Date().toISOString() });
    }
  }
  await waitUntil(FIP1C_PAPER_TIMES.finalCheck);
  await daily(today);
}

/** 장 마감 뒤 하루 기록 + 끝난 달 월별 비교. */
async function daily(dateIso: string): Promise<void> {
  if (!(await hasTradeOrdersBy(dateIso))) { console.log(`${dateIso}: 모의 매매 시작 전(체결일 주문 기록 없음) — 일별 기록 없음`); return; }
  assertDbGuard(await getDbBytes());
  await syncFills(dateIso, "trade");
  const bal: PaperBalance = await paperBalance();
  const rows = await listPaperOrders(dateIso, dateIso);
  const holdPx = new Map(bal.holdings.map((h) => [h.code, h.price]));
  const closes = await priceMap(new Set(rows.filter((r) => (r.filled_qty ?? 0) > 0).map((r) => r.code)), holdPx);
  const taxRate = getSecuritiesTaxRate(dateIso, "KR");
  for (const r of rows) {
    if (r.id === undefined || !((r.filled_qty ?? 0) > 0) || !(Number(r.avg_price) > 0)) continue;
    const close = closes.get(r.code) ?? null, avg = Number(r.avg_price), amt = avg * (r.filled_qty as number);
    await updatePaperOrder(r.id, { close_price: close, fill_vs_close_pct: close ? fillVsClosePct(r.side, avg, close) : null, fee_est: amt * FEE, tax_est: r.side === "sell" ? amt * taxRate : 0 });
  }
  await upsertPaperDaily({
    trade_date: dateIso, total_eval: bal.totalEval, cash: bal.cash, d2_cash: bal.d2Cash, stock_eval: bal.stockEval, buy_amt: bal.dayBuy, sell_amt: bal.daySell, cost_amt: bal.dayCost,
    holdings: bal.holdings.map((h) => ({ code: h.code, name: h.name, qty: h.qty, avg_price: h.avgPrice, close: h.price, eval: h.evalAmt })),
  });
  const filledRows = rows.filter((r) => (r.filled_qty ?? 0) > 0);
  console.log(`${dateIso} 일별 기록: 평가액 ${won(bal.totalEval)} · 예수금 ${won(bal.cash)} · 주식 ${won(bal.stockEval)} · 보유 ${bal.holdings.length}종목 · 금일 매수 ${won(bal.dayBuy)} · 매도 ${won(bal.daySell)} · 제비용 ${won(bal.dayCost)} · 주문 ${rows.length}건(체결 ${filledRows.length}건)`);
  await monthly();
}

const monthIndex = (d: string): number => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));

/**
 * 끝난 달마다 모의계좌 수익을 포워드 장부(FIP1C·069500)와 나란히 기록한다.
 * 달 끝 = 포워드 장부에서 그달 마지막 날짜이고, 장부에 다음 달 날짜가 있어야 끝난 달로 본다(KRX 달력은 해마다 지워져 쓰지 않음).
 * 시작점은 첫 체결일 종가(포워드 장부 기록 시작과 같음). 모의 평가액은 그 날짜 이하 마지막 일별 기록을 쓰고, 날짜가 다르면 분해에 남긴다.
 */
async function monthly(): Promise<void> {
  const daily = await listPaperDaily();
  if (daily.length === 0) return;
  const res = await fetch(FIP1C_FORWARD_LOG_URL);
  if (!res.ok) { console.warn(`포워드 장부를 읽지 못함(HTTP ${res.status}) — 월별 비교는 다음 실행에서`); return; }
  const log = parseForwardLog(await res.text());
  const lastByMonth = new Map<string, string>();
  for (const d of [...log.keys()].sort()) lastByMonth.set(d.slice(0, 7), d);
  const monthEnds = [...lastByMonth.values()].slice(0, -1); // 마지막 달은 아직 진행 중일 수 있음
  const done = new Set((await listPaperMonthly()).map((m) => m.month_end));
  const first = daily[0];
  const at = (d: string): PaperDailySummary | null => { let v: PaperDailySummary | null = null; for (const r of daily) if (r.trade_date <= d) v = r; return v; };
  let start = first.trade_date;
  for (const me of monthEnds) {
    if (me <= first.trade_date) continue;
    const from = start;
    start = me;
    if (done.has(me)) continue;
    const p0 = at(from) as PaperDailySummary, p1 = at(me) as PaperDailySummary;
    if (p1.trade_date <= from) { console.warn(`${from}~${me} 사이 모의 일별 기록이 없음 — 이 달은 비교하지 않음`); continue; }
    const fwd = forwardReturn(log, from, me), fwdCum = forwardReturn(log, first.trade_date, me);
    if (!fwd || !fwdCum) continue;
    const paperRet = p1.total_eval / p0.total_eval - 1, paperCum = p1.total_eval / first.total_eval - 1;
    const orders = (await listPaperOrders(from, me)).filter((o) => o.trade_date > from && o.mode === "trade");
    const inMonth = daily.filter((d) => d.trade_date > from && d.trade_date <= me);
    const dec = decomposeMonth({
      startValue: p0.total_eval, paperRet, fwdRet: fwd.fip1c,
      fills: orders.filter((o) => (o.filled_qty ?? 0) > 0).map((o) => ({ side: o.side, qty: o.filled_qty as number, avgPrice: Number(o.avg_price), close: Number(o.close_price) })),
      actualCost: inMonth.reduce((a, d) => a + d.cost_amt, 0), feeRate: FEE, taxRate: getSecuritiesTaxRate(me, "KR"), slipRate: SLIPPAGE_PCT_PER_SIDE,
    });
    const gapAnn = annualizedGapPp(paperCum, fwdCum.fip1c, monthIndex(me) - monthIndex(first.trade_date) + 1);
    const row = {
      month_end: me, start_date: from,
      paper_ret_pct: paperRet * 100, fwd_fip1c_ret_pct: fwd.fip1c * 100, fwd_b069500_ret_pct: fwd.b069500 * 100,
      paper_cum_pct: paperCum * 100, fwd_fip1c_cum_pct: fwdCum.fip1c * 100, fwd_b069500_cum_pct: fwdCum.b069500 * 100,
      gap_ann_pp: gapAnn, alert: Math.abs(gapAnn) >= FIP1C_PAPER_GAP_ALERT_PP,
      decomposition: {
        ...dec,
        avg_cash_pct: inMonth.length ? (inMonth.reduce((a, d) => a + d.d2_cash / Math.max(d.total_eval, 1), 0) / inMonth.length) * 100 : 0,
        unfilled_orders: orders.filter((o) => !o.ok || (o.filled_qty ?? 0) < o.qty).length,
        ...(p0.trade_date !== from ? { paper_start: p0.trade_date } : {}),
        ...(p1.trade_date !== me ? { paper_end: p1.trade_date } : {}),
      },
    };
    await insertPaperMonthly(row);
    console.log(`월별 비교 ${from}~${me}: 모의 ${row.paper_ret_pct.toFixed(2)}% · 포워드 FIP1C ${row.fwd_fip1c_ret_pct.toFixed(2)}% · 069500 ${row.fwd_b069500_ret_pct.toFixed(2)}% · 누적 차이 연환산 ${gapAnn.toFixed(2)}%p${row.alert ? ` — 경고(≥${FIP1C_PAPER_GAP_ALERT_PP}%p): 체결가 ${dec.fill_pp.toFixed(2)} · 비용 ${dec.cost_pp.toFixed(2)} · 수량 오차·기타 ${dec.qty_other_pp.toFixed(2)}(%p, 그달)` : ""}`);
  }
}

async function test(): Promise<void> {
  const { date: today, time } = kst();
  if ((await isOpenDay(today)) === false || time < FIP1C_PAPER_TIMES.testFrom || time > FIP1C_PAPER_TIMES.testTo) throw new Error(`시험 주문은 개장일 ${FIP1C_PAPER_TIMES.testFrom}~${FIP1C_PAPER_TIMES.testTo} KST에만 낸다(지금 ${today} ${time})`);
  assertDbGuard(await getDbBytes());
  const b0 = await paperBalance();
  console.log(`모의계좌: 평가액 ${won(b0.totalEval)} · 예수금 ${won(b0.cash)} · 주식 ${won(b0.stockEval)} · 보유 ${b0.holdings.length}종목${offReference(b0.totalEval) ? ` (기준 ${won(FIP1C_PAPER_REFERENCE_CAPITAL)}과 다름)` : ""}`);
  const { code, qty } = FIP1C_PAPER_TEST;
  const px = await paperPrice(code);
  console.log(`현재가 ${px ? `${px.name} ${won(px.price)}` : "조회 실패"}`);
  const cash = await paperOrderableCash(code, px?.price ?? 0);
  console.log(`주문가능현금 ${won(cash)}`);
  const name = px?.name ?? code;
  for (const side of ["buy", "sell"] as const) {
    const r = await placeAndRecord({ trade_date: today, mode: "test", phase: "test", side, code, name, qty, planned_qty: qty, ord_dvsn: KIS_ORD_DVSN.market, limit_price: null, signal_date: null });
    if (!r.ok || !r.odno) throw new Error(`시험 ${side === "buy" ? "매수" : "매도"} 주문이 접수되지 않음`);
    let got = 0;
    for (let i = 0; i < FIP1C_PAPER_TEST.pollMax && got < qty; i++) { await sleep(FIP1C_PAPER_TEST.pollMs); got = (await syncFills(today, "test")).get(r.odno) ?? 0; }
    const row = (await listPaperOrders(today, today)).find((o) => o.id === r.id);
    console.log(`시험 ${side === "buy" ? "매수" : "매도"} 체결 ${got}/${qty}주${row?.avg_price ? ` 평균 ${won(Number(row.avg_price))}` : ""}`);
    if (got < qty) throw new Error(`시험 ${side === "buy" ? "매수" : "매도"} ${FIP1C_PAPER_TEST.pollMax * FIP1C_PAPER_TEST.pollMs / 1000}초 안에 체결되지 않음`);
  }
  const b1 = await paperBalance();
  console.log(`시험 뒤 평가액 ${won(b1.totalEval)} · 예수금 ${won(b1.cash)} · 금일 제비용 ${won(b1.dayCost)} · 보유 ${b1.holdings.length}종목`);
}

async function main(): Promise<void> {
  selfCheckGuard();
  const mode = process.env.FIP1C_PAPER_MODE || "daily";
  if (mode === "trade") await trade();
  else if (mode === "test") await test();
  else if (mode === "daily") {
    const { date, time } = kst();
    if (time < "09:00:00") {
      const prev = await getPrevOpenDay(date);
      if (!prev) throw new Error("직전 개장일을 찾지 못함");
      // 자정이 지나면 계좌의 금일 매수·매도·제비용이 새 날짜로 바뀌므로 이미 있는 기록은 덮어쓰지 않는다.
      if (await hasPaperDaily(prev)) { console.log(`${prev} 일별 기록이 이미 있음 — 덮어쓰지 않음`); return; }
      await daily(prev);
    } else {
      if ((await isOpenDay(date)) === false) { console.log(`${date}는 휴장일 — 기록 없음`); return; }
      if (time < FIP1C_PAPER_TIMES.dailyFrom) throw new Error(`일별 기록은 장 마감 뒤(${FIP1C_PAPER_TIMES.dailyFrom} KST 이후)에만 — 지금 ${time}`);
      await daily(date);
    }
  } else throw new Error(`FIP1C_PAPER_MODE=${mode}는 지원하지 않음(trade|daily|test)`);
  await recordPaperAttempt(null);
}

main().catch(async (error) => {
  const msg = error instanceof Error ? error.message : String(error);
  console.error(`FIP1C 모의 매매 실패: ${msg}`);
  await recordPaperAttempt(msg.slice(0, 500));
  process.exit(1);
});
