/**
 * FIP1C KIS 모의투자 매매 검증의 순수 로직(네트워크·DB 없음, 테스트 대상). 운영 문서: docs/ops/fip1c-paper-trading.md
 * - assertPaperRequest: 모의투자 도메인·모의 TR ID가 아니면 즉시 실패하는 가드(lib/kisPaper.ts가 모든 요청 전에 부른다)
 * - 목표 수량: 스크리닝 카드와 같은 줄 단위 반올림(fip1cShares)을 종목별로 더한다
 * - 주문 계획: 매도 먼저·매수 나중, 돈이 모자라면 "실제 비중 − 목표 비중"이 가장 큰 종목부터 1주씩 줄인다(docs/research/fip1c-execution.md §6 초안)
 * - 월별 비교: 모의계좌 수익 vs 포워드 장부 FIP1C·069500, 차이 분해(체결가·비용·수량 오차)
 */
import { fip1cShares } from "@/lib/fip1cEngine";
import { KIS_PAPER_HOST, KIS_PAPER_PORT, KIS_PAPER_TR } from "@/lib/fip1cPaperConfig";

const ALLOWED_TR = new Set<string>(Object.values(KIS_PAPER_TR));

/** 모의투자 가드 위반. 주문 함수가 다른 오류처럼 "거부"로 기록하지 않고 그대로 던지도록 구분한다. */
export class PaperGuardError extends Error {}

/** 모의투자 도메인(https, 호스트·포트 정확히 일치)과 허용 TR ID만 통과. 아니면 throw. trId가 null이면 토큰 발급처럼 TR ID 없는 요청. */
export function assertPaperRequest(url: string, trId: string | null): void {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw new PaperGuardError(`모의투자 가드: 주소를 해석할 수 없다(${url.slice(0, 80)})`);
  }
  if (u.protocol !== "https:" || u.hostname !== KIS_PAPER_HOST || u.port !== KIS_PAPER_PORT || u.username || u.password) {
    throw new PaperGuardError(`모의투자 가드: 모의투자 도메인이 아닌 주소로 요청하려 했다(${u.protocol}//${u.host}) — 중단`);
  }
  if (trId !== null && !ALLOWED_TR.has(trId)) throw new PaperGuardError(`모의투자 가드: 허용되지 않은 TR ID(${trId}) — 중단`);
}

/** 계좌번호 시크릿("12345678-01" 또는 10자리)을 CANO·ACNT_PRDT_CD로. 값은 어디에도 출력하지 않는다. */
export function parseAccountNo(raw: string | undefined): { cano: string; prdt: string } {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length !== 10) throw new Error("KIS_PAPER_ACCOUNT_NO 형식이 맞지 않는다(숫자 10자리: 계좌 8자리 + 상품코드 2자리)");
  return { cano: digits.slice(0, 8), prdt: digits.slice(8) };
}

/** KRX 호가 단위(2023-01-25 개편, 유가증권·코스닥 공통)로 올림. */
export function krxTickUp(price: number): number {
  const tick = price < 2_000 ? 1 : price < 5_000 ? 5 : price < 20_000 ? 10 : price < 50_000 ? 50 : price < 200_000 ? 100 : price < 500_000 ? 500 : 1_000;
  return Math.ceil(price / tick - 1e-9) * tick;
}

export interface PaperTargetRow { code: string; name: string; weight: number; close: number | null }
export interface CodeTarget { name: string; qty: number; weight: number }

/** 카드와 같은 줄 단위 반올림 후 종목별 합(같은 종목이 코어 줄·FIP1 줄에 같이 있으면 두 수량을 더한다). */
export function targetShares(rows: readonly PaperTargetRow[], accountWon: number): Map<string, CodeTarget> {
  const out = new Map<string, CodeTarget>();
  for (const r of rows) {
    const t = out.get(r.code) ?? { name: r.name, qty: 0, weight: 0 };
    t.qty += fip1cShares(accountWon, r.weight, r.close);
    t.weight += r.weight;
    out.set(r.code, t);
  }
  return out;
}

export interface PlanInput {
  targets: Map<string, CodeTarget>;
  holdings: Map<string, { name: string; qty: number }>;
  /** 주문 직전 현재가(없으면 그 종목은 주문하지 않음) */
  prices: Map<string, number>;
  /** 매수 대금 계산에 쓸 가격(동시호가 지정가 등). 없으면 prices */
  buyPrices?: Map<string, number>;
  accountWon: number;
  /** 매수에 쓸 수 있는 돈 = 주문가능현금 + 매도 예상 대금(수수료·세금 뺀 값) */
  cashWon: number;
  feeRate: number;
  taxRate: number;
}
export interface PlanLine { code: string; name: string; qty: number }
export interface Plan { sells: PlanLine[]; buys: PlanLine[]; reduced: { code: string; name: string; by: number }[]; noPrice: string[]; finalQty: Map<string, number> }

/** 매도·매수 수량. 매수 대금이 모자라면 (보유 예정 금액 ÷ 계좌 − 목표 비중)이 가장 큰 종목부터 1주씩 줄인다. */
export function planRebalance(x: PlanInput): Plan {
  const codes = new Set<string>([...x.targets.keys(), ...x.holdings.keys()]);
  const noPrice = [...codes].filter((c) => !(Number(x.prices.get(c)) > 0));
  const tq = new Map<string, number>();
  for (const c of codes) tq.set(c, noPrice.includes(c) ? (x.holdings.get(c)?.qty ?? 0) : (x.targets.get(c)?.qty ?? 0));
  const need = (): number => {
    let buy = 0, sell = 0;
    for (const c of codes) {
      if (noPrice.includes(c)) continue;
      const p = x.prices.get(c) as number, d = (tq.get(c) as number) - (x.holdings.get(c)?.qty ?? 0);
      if (d > 0) buy += d * (x.buyPrices?.get(c) ?? p) * (1 + x.feeRate);
      else if (d < 0) sell += -d * p * (1 - x.feeRate - x.taxRate);
    }
    return buy - sell;
  };
  const reducedBy = new Map<string, number>();
  for (let guard = 0; need() > x.cashWon && guard < 100_000; guard++) {
    let best: string | null = null, bestOver = -Infinity;
    for (const c of codes) {
      if (noPrice.includes(c) || (tq.get(c) as number) <= 0) continue;
      const over = ((tq.get(c) as number) * (x.prices.get(c) as number)) / x.accountWon - (x.targets.get(c)?.weight ?? 0);
      if (over > bestOver || (over === bestOver && best !== null && c < best)) { best = c; bestOver = over; }
    }
    if (best === null) break;
    tq.set(best, (tq.get(best) as number) - 1);
    reducedBy.set(best, (reducedBy.get(best) ?? 0) + 1);
  }
  const nameOf = (c: string): string => x.targets.get(c)?.name ?? x.holdings.get(c)?.name ?? c;
  const sells: PlanLine[] = [], buys: PlanLine[] = [];
  for (const c of codes) {
    if (noPrice.includes(c)) continue;
    const d = (tq.get(c) as number) - (x.holdings.get(c)?.qty ?? 0);
    if (d < 0) sells.push({ code: c, name: nameOf(c), qty: -d });
    else if (d > 0) buys.push({ code: c, name: nameOf(c), qty: d });
  }
  // 매수는 목표 비중이 큰 순(코어 먼저) — 현금이 모자라 일부만 동시호가에 들어갈 때 큰 종목부터 채운다.
  buys.sort((a, b) => (x.targets.get(b.code)?.weight ?? 0) - (x.targets.get(a.code)?.weight ?? 0) || (a.code < b.code ? -1 : 1));
  sells.sort((a, b) => (a.code < b.code ? -1 : 1));
  return { sells, buys, reduced: [...reducedBy].map(([code, by]) => ({ code, name: nameOf(code), by })), noPrice, finalQty: tq };
}

/** 주어진 현금 안에서 매수 줄마다 넣을 수 있는 수량(지정가 × 수량 × (1 + 수수료)를 앞에서부터 채움). 나머지는 rest로. */
export function allocateBuys(buys: readonly PlanLine[], limitOf: (code: string) => number, cashWon: number, feeRate: number): { now: PlanLine[]; rest: PlanLine[] } {
  let left = cashWon;
  const now: PlanLine[] = [], rest: PlanLine[] = [];
  for (const b of buys) {
    const unit = limitOf(b.code) * (1 + feeRate);
    const q = unit > 0 ? Math.max(0, Math.min(b.qty, Math.floor(left / unit))) : 0;
    if (q > 0) { now.push({ ...b, qty: q }); left -= q * unit; }
    if (b.qty - q > 0) rest.push({ ...b, qty: b.qty - q });
  }
  return { now, rest };
}

/** 체결가와 그날 종가 차이(%). 매수는 (체결가 − 종가) ÷ 종가, 매도는 (종가 − 체결가) ÷ 종가 — 양수면 종가보다 불리하게 체결. */
export function fillVsClosePct(side: "buy" | "sell", avgPrice: number, close: number): number | null {
  if (!(avgPrice > 0) || !(close > 0)) return null;
  return ((side === "buy" ? avgPrice - close : close - avgPrice) / close) * 100;
}

/** 포워드 장부 CSV(헤더 date,fip1c_ret_pct,...,b069500_ret_pct,...) → 날짜별 일수익(%). */
export function parseForwardLog(csv: string): Map<string, { fip1c: number; b069500: number }> {
  const lines = csv.trim().split(/\r?\n/);
  const head = (lines[0] ?? "").split(",");
  const iD = head.indexOf("date"), iF = head.indexOf("fip1c_ret_pct"), iB = head.indexOf("b069500_ret_pct");
  if (iD < 0 || iF < 0 || iB < 0) throw new Error("포워드 장부 열(date, fip1c_ret_pct, b069500_ret_pct)을 찾지 못했다");
  const out = new Map<string, { fip1c: number; b069500: number }>();
  for (const l of lines.slice(1)) {
    const c = l.split(",");
    const f = Number(c[iF]), b = Number(c[iB]);
    if (c[iD] && Number.isFinite(f) && Number.isFinite(b)) out.set(c[iD], { fip1c: f, b069500: b });
  }
  return out;
}

/** (from, to] 구간 포워드 누적 수익(소수). 구간 끝 날짜가 장부에 없으면 null(아직 기록 전). */
export function forwardReturn(log: Map<string, { fip1c: number; b069500: number }>, from: string, to: string): { fip1c: number; b069500: number } | null {
  if (!log.has(to)) return null;
  let f = 1, b = 1;
  for (const [d, r] of log) if (d > from && d <= to) { f *= 1 + r.fip1c / 100; b *= 1 + r.b069500 / 100; }
  return { fip1c: f - 1, b069500: b - 1 };
}

export interface MonthDecompInput {
  startValue: number;
  paperRet: number;
  fwdRet: number;
  /** 그 달 체결: 체결가·종가·수량 */
  fills: { side: "buy" | "sell"; qty: number; avgPrice: number; close: number }[];
  /** 계좌가 보고한 그 달 제비용 합(수수료 + 세금) */
  actualCost: number;
  feeRate: number;
  taxRate: number;
  slipRate: number;
}

/**
 * 월 차이(모의 − 포워드, %p) 분해:
 * - 체결가: 종가 대비 불리하게 체결된 금액 ÷ 월초 평가액(포워드는 종가 체결 가정)
 * - 비용: 계좌 실제 제비용 − 포워드 방식 비용(같은 체결 금액에 수수료·슬리피지·매도세)
 * - 수량 오차·기타: 나머지(정수 주·남는 현금·미체결·코어 달 중간 교체 시점 차이 등)
 */
export function decomposeMonth(x: MonthDecompInput): { gap_pp: number; fill_pp: number; cost_pp: number; qty_other_pp: number } {
  let fillLoss = 0, traded = 0, sold = 0;
  for (const f of x.fills) {
    if (!(f.qty > 0) || !(f.avgPrice > 0)) continue;
    if (f.close > 0) fillLoss += (f.side === "buy" ? f.avgPrice - f.close : f.close - f.avgPrice) * f.qty;
    traded += f.avgPrice * f.qty;
    if (f.side === "sell") sold += f.avgPrice * f.qty;
  }
  const modeled = traded * (x.feeRate + x.slipRate) + sold * x.taxRate;
  const gap = (x.paperRet - x.fwdRet) * 100;
  const fill = (-fillLoss / x.startValue) * 100;
  const cost = (-(x.actualCost - modeled) / x.startValue) * 100;
  return { gap_pp: gap, fill_pp: fill, cost_pp: cost, qty_other_pp: gap - fill - cost };
}

/** 누적 차이의 연환산(%p): ((1 + 모의 누적) ÷ (1 + 포워드 누적))^(12 ÷ 개월 수) − 1. */
export function annualizedGapPp(paperCum: number, fwdCum: number, months: number): number {
  if (!(months > 0)) return Number.NaN;
  return (((1 + paperCum) / (1 + fwdCum)) ** (12 / months) - 1) * 100;
}
