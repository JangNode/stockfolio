/**
 * FIP1C 앱 내부 가상 포트폴리오(외부 주문 없음) — 순수 계산. 운영 문서: docs/ops/fip1c-virtual-portfolio.md
 *
 * 규칙(사용자 지정 2026-12-17):
 * - 매월 FIP1C 신호의 체결 예정일 종가(앱 연도별 Parquet 원 종가)로 가상 매도 → 매수.
 * - 수량은 스크리닝 카드와 같다: 줄(코어·FIP1)마다 Math.round(평가액 × 계좌 대비 비중 ÷ 신호일 원 종가), 같은 종목은 더한다.
 *   평가액 = 체결일 종가 기준 매매 전 평가액(현금 + 보유 × 종가).
 * - 비용은 연구와 같은 값: 수수료(편도)·슬리피지(편도, 종가보다 불리한 체결가)·매도 증권거래세(그날 세율).
 * - 현금이 모자라면 "매매 뒤 비중 − 목표 비중"이 가장 큰 종목부터 1주씩 줄인다(카드 반올림으로 합이 100%를 조금 넘는 경우).
 * - 그날 종가가 없는 종목(거래정지 등)은 매매하지 않고 그대로 둔다(평가는 마지막 종가).
 * - 분할·병합(조정 계수 f: 이전 가격에 곱하는 값)은 그날 보유 수량을 ÷ f 한다. 병합으로 생긴 1주 미만은 그날 종가로 현금화.
 * - 상장폐지 등으로 끝난 종목(마지막 종가가 자료 끝보다 graceDays 넘게 앞섬): 연구 소멸 규칙대로 마지막 종가 다음 거래일에
 *   마지막 원 종가로 청산(매도 비용 차감), 단 마지막 windowDays거래일 중 거래정지 haltDays일 이상이거나 마지막 원 종가 minClose 미만이면 전액 손실.
 *   끝났는지는 자료 끝을 알아야 하므로 매 실행 처음부터 다시 계산하는 구조에서만 맞다.
 * fractional = true면 같은 규칙을 소수 주로 계산한다(반올림 효과를 떼어 보는 비교용, 현금 부족은 매수를 같은 비율로 줄임).
 */

export interface VirtualTargetRow {
  code: string;
  name: string;
  /** 계좌 대비 목표 비중(0~1) */
  weight: number;
  /** 신호일 원 종가(없으면 0주) */
  close: number | null;
}

export interface VirtualSignal {
  signalDate: string;
  execDate: string;
  rows: VirtualTargetRow[];
}

export interface VirtualCosts {
  /** 수수료(편도, 거래대금 대비) */
  fee: number;
  /** 종목별 슬리피지(편도) */
  slipOf: (code: string, signal: VirtualSignal) => number;
  /** 매도 증권거래세(그날) */
  taxRate: (date: string) => number;
}

export interface VirtualEvent {
  date: string;
  /** 그날 이전 가격에 곱하는 계수(2:1 분할이면 0.5) */
  factor: number;
}

export interface VirtualInput {
  /** 거래일(오름차순). 첫 날부터 기록한다. */
  dates: readonly string[];
  /** 체결일 오름차순 */
  signals: readonly VirtualSignal[];
  /** 그날 원 종가(행이 없으면 null) */
  closeOn: (code: string, date: string) => number | null;
  events: ReadonlyMap<string, readonly VirtualEvent[]>;
  capital: number;
  costs: VirtualCosts;
  fractional?: boolean;
  /** 소멸 규칙(lib/fip1cConfig.ts FIP1C_ENDED_GRACE_DAYS·FIP1C_VANISH_*) */
  vanish: { graceDays: number; windowDays: number; haltDays: number; minClose: number };
}

export interface VirtualTrade {
  date: string;
  signalDate: string;
  side: "buy" | "sell";
  code: string;
  name: string;
  qty: number;
  /** 현금 부족으로 줄이기 전 수량 */
  plannedQty: number;
  close: number;
  /** 슬리피지 반영 체결가 */
  price: number;
  /** 체결가 × 수량 */
  amount: number;
  fee: number;
  tax: number;
  /** |체결가 − 종가| × 수량 */
  slipCost: number;
}

export interface VirtualHolding {
  code: string;
  name: string;
  qty: number;
  close: number;
  eval: number;
}

export interface VirtualDay {
  date: string;
  cash: number;
  stockEval: number;
  total: number;
  buyAmt: number;
  sellAmt: number;
  /** 수수료 + 세금 + 슬리피지 */
  costAmt: number;
  holdings: VirtualHolding[];
}

export interface VirtualResult {
  days: VirtualDay[];
  trades: VirtualTrade[];
  /** 체결일에 종가가 없어 매매하지 못한 종목 */
  skipped: { date: string; code: string }[];
  /** 소멸 처리한 종목(loss = 전액 손실) */
  vanished: { date: string; code: string; loss: boolean }[];
}

interface Pos { name: string; qty: number; px: number; last: string; raw: number }

const EPS = 1e-9;

/** 신호 줄 → 종목별 목표 수량(카드 규칙). */
export function virtualTargetQty(rows: readonly VirtualTargetRow[], value: number, fractional = false): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of rows) {
    const q = !(value > 0) || !(r.weight > 0) || r.close === null || !(r.close > 0) ? 0 : (value * r.weight) / r.close;
    out.set(r.code, (out.get(r.code) ?? 0) + (fractional ? q : Math.round(q)));
  }
  return out;
}

export function simulateVirtual(x: VirtualInput): VirtualResult {
  const frac = x.fractional === true;
  const pos = new Map<string, Pos>();
  const sigByDate = new Map(x.signals.map((s) => [s.execDate, s]));
  const days: VirtualDay[] = [], trades: VirtualTrade[] = [], skipped: { date: string; code: string }[] = [], vanished: VirtualResult["vanished"] = [];
  const dateIdx = new Map(x.dates.map((d, i) => [d, i]));
  const dataEnd = x.dates[x.dates.length - 1] ?? "";
  const endMs = Date.parse(`${dataEnd}T00:00:00Z`);
  const endedBefore = Number.isFinite(endMs) ? new Date(endMs - x.vanish.graceDays * 86_400_000).toISOString().slice(0, 10) : "";
  const finalClose = new Map<string, string>();
  const finalCloseOf = (code: string): string => {
    let f = finalClose.get(code);
    if (f === undefined) {
      f = "";
      for (let k = x.dates.length - 1; k >= 0; k--) if (x.closeOn(code, x.dates[k]) !== null) { f = x.dates[k]; break; }
      finalClose.set(code, f);
    }
    return f;
  };
  let cash = x.capital, prev = "", lastSig: VirtualSignal | null = null;
  for (const d of x.dates) {
    let buyAmt = 0, sellAmt = 0, costAmt = 0;
    // 1. 분할·병합, 오늘 종가
    for (const [code, p] of pos) {
      for (const e of x.events.get(code) ?? []) {
        if (!(e.date > prev && e.date <= d) || !(e.factor > 0)) continue;
        const q = p.qty / e.factor;
        p.px *= e.factor;
        if (frac) p.qty = q;
        else {
          p.qty = Math.floor(q + EPS);
          const rest = q - p.qty;
          if (rest > EPS) cash += rest * (x.closeOn(code, d) ?? p.px);
        }
      }
      const c = x.closeOn(code, d);
      if (c !== null && c > 0) { p.px = c; p.raw = c; p.last = d; }
      else if (p.last < d && p.last < endedBefore && finalCloseOf(code) === p.last) {
        // 소멸: 자료 끝까지 다시 거래되지 않고, 자료 끝보다 충분히 앞서 끝났다(긴 정지 뒤 재개한 종목은 그대로 보유)
        const li = dateIdx.get(p.last) ?? 0;
        let halt = 0;
        for (let k = Math.max(li - x.vanish.windowDays + 1, 0); k <= li; k++) if (x.closeOn(code, x.dates[k]) === null) halt++;
        const loss = halt >= x.vanish.haltDays || p.raw < x.vanish.minClose;
        const slip = lastSig ? x.costs.slipOf(code, lastSig) : 0, tax = x.costs.taxRate(d);
        const price = loss ? 0 : p.px * (1 - slip), amount = p.qty * price, fee = amount * x.costs.fee, t = amount * tax, slipCost = loss ? 0 : p.qty * p.px * slip;
        cash += amount - fee - t;
        sellAmt += amount; costAmt += fee + t + slipCost;
        trades.push({ date: d, signalDate: lastSig?.signalDate ?? "", side: "sell", code, name: p.name, qty: p.qty, plannedQty: p.qty, close: p.px, price, amount, fee, tax: t, slipCost });
        vanished.push({ date: d, code, loss });
        p.qty = 0;
      }
    }
    for (const [code, p] of pos) if (!(p.qty > EPS)) pos.delete(code);

    // 2. 체결일이면 매도 → 매수
    const sig = sigByDate.get(d);
    if (sig) {
      lastSig = sig;
      const value = cash + [...pos.values()].reduce((a, p) => a + p.qty * p.px, 0);
      const target = virtualTargetQty(sig.rows, value, frac);
      const nameOf = (code: string): string => sig.rows.find((r) => r.code === code)?.name ?? pos.get(code)?.name ?? code;
      const tradable = (code: string): number | null => { const c = x.closeOn(code, d); return c !== null && c > 0 ? c : null; };
      const codes = [...new Set([...pos.keys(), ...target.keys()])].sort();
      const tax = x.costs.taxRate(d);
      for (const code of codes) {
        const held = pos.get(code)?.qty ?? 0, want = target.get(code) ?? 0;
        if (Math.abs(want - held) <= EPS) continue;
        if (tradable(code) === null) skipped.push({ date: d, code });
      }
      // 매도
      for (const code of codes) {
        const held = pos.get(code)?.qty ?? 0, want = target.get(code) ?? 0, close = tradable(code);
        if (close === null || !(held - want > EPS)) continue;
        const qty = held - want, slip = x.costs.slipOf(code, sig), price = close * (1 - slip), amount = qty * price;
        const fee = amount * x.costs.fee, t = amount * tax, slipCost = qty * close * slip;
        cash += amount - fee - t;
        sellAmt += amount; costAmt += fee + t + slipCost;
        const p = pos.get(code) as Pos;
        p.qty = want;
        if (!(p.qty > EPS)) pos.delete(code);
        trades.push({ date: d, signalDate: sig.signalDate, side: "sell", code, name: nameOf(code), qty, plannedQty: qty, close, price, amount, fee, tax: t, slipCost });
      }
      // 매수(현금 한도)
      const buys: { code: string; close: number; unit: number; slip: number; planned: number; qty: number }[] = [];
      for (const code of codes) {
        const held = pos.get(code)?.qty ?? 0, want = target.get(code) ?? 0, close = tradable(code);
        if (close === null || !(want - held > EPS)) continue;
        const slip = x.costs.slipOf(code, sig);
        buys.push({ code, close, slip, unit: close * (1 + slip) * (1 + x.costs.fee), planned: want - held, qty: want - held });
      }
      const need = (): number => buys.reduce((a, b) => a + b.qty * b.unit, 0);
      if (frac) {
        const n = need();
        if (n > cash) for (const b of buys) b.qty *= Math.max(cash, 0) / n;
      } else {
        const weightOf = new Map<string, number>();
        for (const r of sig.rows) weightOf.set(r.code, (weightOf.get(r.code) ?? 0) + r.weight);
        while (need() > cash + EPS) {
          let best: (typeof buys)[number] | null = null, bestOver = -Infinity;
          for (const b of buys) {
            if (b.qty < 1) continue;
            const over = (((pos.get(b.code)?.qty ?? 0) + b.qty) * b.close) / value - (weightOf.get(b.code) ?? 0);
            if (over > bestOver) { bestOver = over; best = b; }
          }
          if (!best) break;
          best.qty -= 1;
        }
      }
      for (const b of buys) {
        if (!(b.qty > EPS)) continue;
        const price = b.close * (1 + b.slip), amount = b.qty * price, fee = amount * x.costs.fee, slipCost = b.qty * b.close * b.slip;
        cash -= amount + fee;
        buyAmt += amount; costAmt += fee + slipCost;
        const p = pos.get(b.code);
        if (p) { p.qty += b.qty; p.px = b.close; } else pos.set(b.code, { name: nameOf(b.code), qty: b.qty, px: b.close, last: d, raw: b.close });
        trades.push({ date: d, signalDate: sig.signalDate, side: "buy", code: b.code, name: nameOf(b.code), qty: b.qty, plannedQty: b.planned, close: b.close, price, amount, fee, tax: 0, slipCost });
      }
    }

    // 3. 기록
    const holdings: VirtualHolding[] = [...pos].map(([code, p]) => ({ code, name: p.name, qty: p.qty, close: p.px, eval: p.qty * p.px })).sort((a, b) => b.eval - a.eval || (a.code < b.code ? -1 : 1));
    const stockEval = holdings.reduce((a, h) => a + h.eval, 0);
    days.push({ date: d, cash, stockEval, total: cash + stockEval, buyAmt, sellAmt, costAmt, holdings });
    prev = d;
  }
  return { days, trades, skipped, vanished };
}

export interface VirtualSummary {
  from: string;
  to: string;
  /** 시작 금액 대비 누적 수익(소수) */
  cum: number;
  /** 최대 낙폭(소수, 양수)과 고점·저점 날짜 */
  mdd: number;
  peakDate: string | null;
  troughDate: string | null;
  /** 같은 기간 069500 가격 수익(첫날 종가 대비, 소수). 종가가 없으면 null */
  benchCum: number | null;
  /** cum − benchCum(소수) */
  excess: number | null;
}

/** 일별 평가액(시작 금액 기준)과 069500 종가로 누적 수익·최대 낙폭·069500 대비 차이를 계산한다. */
export function summarizeVirtual(rows: readonly { date: string; total: number; bench: number | null }[], capital: number): VirtualSummary | null {
  if (rows.length === 0 || !(capital > 0)) return null;
  let peak = capital, peakDate: string | null = null, mdd = 0, mddPeak: string | null = null, trough: string | null = null;
  for (const r of rows) {
    if (r.total > peak) { peak = r.total; peakDate = r.date; }
    const dd = 1 - r.total / peak;
    if (dd > mdd) { mdd = dd; mddPeak = peakDate; trough = r.date; }
  }
  const last = rows[rows.length - 1];
  const b0 = rows[0].bench, b1 = [...rows].reverse().find((r) => r.bench !== null)?.bench ?? null;
  const benchCum = b0 && b0 > 0 && b1 ? b1 / b0 - 1 : null;
  const cum = last.total / capital - 1;
  return { from: rows[0].date, to: last.date, cum, mdd, peakDate: mddPeak, troughDate: trough, benchCum, excess: benchCum === null ? null : cum - benchCum };
}

// ---------------- 연구 포워드 장부와 월별 비교 ----------------

export type ForwardLog = Map<string, { fip1c: number; b069500: number }>;

/** 포워드 장부 CSV(연구 브랜치 docs/research/fip1c-forward-log.csv, 헤더 date,fip1c_ret_pct,…,b069500_ret_pct,…) → 날짜별 일수익(%). */
export function parseForwardLog(csv: string): ForwardLog {
  const lines = csv.trim().split(/\r?\n/);
  const head = (lines[0] ?? "").split(",");
  const iD = head.indexOf("date"), iF = head.indexOf("fip1c_ret_pct"), iB = head.indexOf("b069500_ret_pct");
  if (iD < 0 || iF < 0 || iB < 0) throw new Error("포워드 장부 열(date, fip1c_ret_pct, b069500_ret_pct)을 찾지 못했다");
  const out: ForwardLog = new Map();
  for (const l of lines.slice(1)) {
    const c = l.split(",");
    const f = Number(c[iF]), b = Number(c[iB]);
    if (c[iD] && Number.isFinite(f) && Number.isFinite(b)) out.set(c[iD], { fip1c: f, b069500: b });
  }
  return out;
}

/** (from, to] 구간 누적 수익(소수). to가 장부에 없으면 null. */
export function forwardReturn(log: ForwardLog, from: string, to: string): { fip1c: number; b069500: number } | null {
  if (!log.has(to)) return null;
  let f = 1, b = 1;
  for (const [d, r] of log) if (d > from && d <= to) { f *= 1 + r.fip1c / 100; b *= 1 + r.b069500 / 100; }
  return { fip1c: f - 1, b069500: b - 1 };
}

/** 누적 차이의 연환산(%p): ((1 + 가상 누적) ÷ (1 + 포워드 누적))^(12 ÷ 개월 수) − 1. */
export function annualizedGapPp(cum: number, fwdCum: number, months: number): number {
  if (!(months > 0)) return Number.NaN;
  return (((1 + cum) / (1 + fwdCum)) ** (12 / months) - 1) * 100;
}

export interface MonthCompare {
  month_end: string;
  start_date: string;
  paper_ret_pct: number;
  fwd_fip1c_ret_pct: number;
  fwd_b069500_ret_pct: number;
  paper_cum_pct: number;
  fwd_fip1c_cum_pct: number;
  fwd_b069500_cum_pct: number;
  gap_ann_pp: number;
  alert: boolean;
  /** 그달 값(누적 아님): gap_pp = 가상 − 포워드, rounding_pp = 가상 − 소수 주 가상(1주 반올림·남는 현금), other_pp = 소수 주 가상 − 포워드(코어 달 중간 교체·비용 근사 등), cost_pct = 그달 비용 ÷ 월초 평가액 */
  decomposition: { gap_pp: number; rounding_pp: number; other_pp: number; cost_pct: number; trades: number };
}

const monthIndex = (d: string): number => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));

/**
 * 끝난 달마다 가상 포트폴리오와 포워드 장부(FIP1C·069500)를 나란히 놓는다.
 * 달 끝 = 장부에서 그달 마지막 날짜, 장부에 다음 달 날짜가 있어야 끝난 달. 시작점 = 가상 첫날 종가(매매 뒤) — 장부도 같은 날 종가에서 시작한다.
 */
export function compareMonths(virtual: readonly VirtualDay[], shadow: readonly VirtualDay[], trades: readonly VirtualTrade[], log: ForwardLog, alertPp: number): MonthCompare[] {
  if (virtual.length === 0) return [];
  const lastByMonth = new Map<string, string>();
  for (const d of [...log.keys()].sort()) lastByMonth.set(d.slice(0, 7), d);
  const monthEnds = [...lastByMonth.values()].slice(0, -1);
  const first = virtual[0];
  const at = (rows: readonly VirtualDay[], d: string): VirtualDay | null => { let v: VirtualDay | null = null; for (const r of rows) { if (r.date > d) break; v = r; } return v; };
  const out: MonthCompare[] = [];
  let from = first.date;
  for (const me of monthEnds) {
    if (me <= first.date) continue;
    const start = from;
    from = me;
    const v0 = at(virtual, start) as VirtualDay, v1 = at(virtual, me), s0 = at(shadow, start), s1 = at(shadow, me);
    // 가상·소수 주 기록이 달 끝 날짜까지 와 있어야 비교한다(시세 자료가 장부보다 늦으면 다음 실행에서).
    if (!v1 || v1.date !== me || !s0 || !s1 || s1.date !== me) continue;
    const fwd = forwardReturn(log, start, me), fwdCum = forwardReturn(log, first.date, me);
    if (!fwd || !fwdCum) continue;
    const ret = v1.total / v0.total - 1, cum = v1.total / first.total - 1, sret = s1.total / s0.total - 1;
    const cost = virtual.filter((r) => r.date > start && r.date <= me).reduce((a, r) => a + r.costAmt, 0);
    const gapAnn = annualizedGapPp(cum, fwdCum.fip1c, monthIndex(me) - monthIndex(first.date) + 1);
    out.push({
      month_end: me, start_date: start,
      paper_ret_pct: ret * 100, fwd_fip1c_ret_pct: fwd.fip1c * 100, fwd_b069500_ret_pct: fwd.b069500 * 100,
      paper_cum_pct: cum * 100, fwd_fip1c_cum_pct: fwdCum.fip1c * 100, fwd_b069500_cum_pct: fwdCum.b069500 * 100,
      gap_ann_pp: gapAnn, alert: Math.abs(gapAnn) >= alertPp,
      decomposition: {
        gap_pp: (ret - fwd.fip1c) * 100, rounding_pp: (ret - sret) * 100, other_pp: (sret - fwd.fip1c) * 100,
        cost_pct: (cost / v0.total) * 100, trades: trades.filter((t) => t.date > start && t.date <= me).length,
      },
    });
  }
  return out;
}
