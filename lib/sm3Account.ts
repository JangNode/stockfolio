/**
 * SM3 관찰 계좌의 저장·화면용 변환 — 순수 함수(DB·Storage 없음). 시뮬레이션은 lib/sm3Engine.ts, 기준값은 lib/sm3Config.ts.
 * 정식 후보가 아니다(관문 I 미확인), 관찰용, 매매 권유 아님(SM3_BADGE).
 */
import type { Sm3Day, Sm3Role, Sm3Run, Sm3Trade } from "@/lib/sm3Engine";

export const SM3_ROLE_LABEL: Record<Sm3Role, string> = { core: "코어", fip: "FIP1", lv: "LV1" };

export interface Sm3LedgerRow {
  date: string;
  signalDate: string;
  code: string;
  name: string;
  side: "buy" | "sell";
  qty: number;
  /** 수량 가중 평균 체결가 */
  price: number;
  amount: number;
  realizedPnl: number | null;
  rationale: string;
}

/** 같은 날 같은 종목·같은 방향(역할이 달라 나뉜 주문)을 한 줄로 합친다(paper_trades 키 = 체결일·종목·구분). */
export function toLedgerRows(trades: readonly Sm3Trade[], nameOf: (code: string) => string): Sm3LedgerRow[] {
  const by = new Map<string, Sm3Trade[]>();
  for (const t of trades) {
    const k = `${t.date}|${t.code}|${t.side}`;
    const l = by.get(k);
    if (l) l.push(t); else by.set(k, [t]);
  }
  return [...by.values()].map((l) => {
    const qty = l.reduce((a, t) => a + t.qty, 0), amount = l.reduce((a, t) => a + t.amount, 0), t0 = l[0];
    const reasons = [...new Set(l.map((t) => `${SM3_ROLE_LABEL[t.role]} ${t.reason}`))].join(" / ");
    return {
      date: t0.date, signalDate: t0.signalDate, code: t0.code, name: nameOf(t0.code), side: t0.side, qty, price: qty > 0 ? amount / qty : 0, amount,
      realizedPnl: t0.side === "sell" ? l.reduce((a, t) => a + t.realizedPnl, 0) : null,
      rationale: `SM3(관찰) ${reasons} · 체결일 종가 ${t0.close.toLocaleString("en-US")}원`,
    };
  });
}

export interface Sm3PositionRow {
  code: string;
  name: string;
  qty: number;
  /** 평단가(수수료 포함 매수 대금 ÷ 수량) */
  avgPrice: number;
  close: number;
  openedAt: string;
  roles: Sm3Role[];
}

/** 마지막 날 보유를 종목별로 합친다(같은 종목이 코어·FIP 두 역할로 있어도 한 줄). */
export function toPositionRows(day: Sm3Day | undefined, nameOf: (code: string) => string): Sm3PositionRow[] {
  if (!day) return [];
  const by = new Map<string, Sm3PositionRow & { cost: number }>();
  for (const h of day.holdings) {
    const x = by.get(h.code);
    if (x) { x.qty += h.qty; x.cost += h.cost; if (h.openedAt < x.openedAt) x.openedAt = h.openedAt; x.roles.push(h.role); }
    else by.set(h.code, { code: h.code, name: nameOf(h.code), qty: h.qty, avgPrice: 0, close: h.close, openedAt: h.openedAt, roles: [h.role], cost: h.cost });
  }
  return [...by.values()].map(({ cost, ...r }) => ({ ...r, avgPrice: r.qty > 0 ? cost / r.qty : 0 }));
}

// ---------------- 화면용 상태(sm3_state.state) ----------------

export interface Sm3StateTarget {
  role: Sm3Role;
  code: string;
  name: string;
  /** 계좌 대비 목표 비중(0~1). LV는 슬롯 몫 × 변동성 배율. */
  weight: number;
  /** 마지막 데이터일 원 종가(수량 계산 기준) */
  close: number | null;
}

export interface Sm3StatePending {
  role: Sm3Role;
  code: string;
  name: string;
  side: "buy" | "sell";
  reason: string;
}

export interface Sm3StateHolding {
  role: Sm3Role;
  code: string;
  name: string;
  qty: number;
  close: number;
  /** 진입 후 최고 종가 대비 − 1(손절선 −0.2) */
  from_peak: number;
}

export interface Sm3State {
  /** 첫 신호일·첫 체결일 */
  first_signal: string;
  start: string;
  /** 마지막 월말 신호일과 그날 FIP1 선정 */
  last_month_end: { date: string; fip: string[] } | null;
  /** 다음 거래일(캘린더에서 확인한 값, 모르면 null) — 아래 주문의 체결 예정일(그날 종가) */
  next_exec_date: string | null;
  lv_mult: number;
  equity: number;
  cash: number;
  stops: { fip: number; lv: number };
  targets: Sm3StateTarget[];
  pending: Sm3StatePending[];
  holdings: Sm3StateHolding[];
}

export function buildSm3State(
  run: Sm3Run,
  o: { firstSignal: string; start: string; nextExecDate: string | null; nameOf: (code: string) => string; closeOf: (code: string) => number | null },
): Sm3State {
  const last = run.days[run.days.length - 1];
  const pending = run.pending.map((p) => ({ role: p.role, code: p.code, name: o.nameOf(p.code), side: p.side, reason: p.reason }));
  return {
    first_signal: o.firstSignal, start: o.start, last_month_end: run.lastMonthEnd, next_exec_date: o.nextExecDate, lv_mult: run.lvMult,
    equity: last?.total ?? 0, cash: last?.cash ?? 0, stops: { fip: run.stopsFip, lv: run.stopsLv },
    targets: run.targets.map((t) => ({ role: t.role, code: t.code, name: o.nameOf(t.code), weight: t.weight, close: o.closeOf(t.code) })),
    pending,
    holdings: (last?.holdings ?? []).map((h) => ({ role: h.role, code: h.code, name: o.nameOf(h.code), qty: h.qty, close: h.close, from_peak: h.fromPeak })),
  };
}

/**
 * 지금 가격 파일에 들어 있어야 하는 마지막 거래일. 파일은 다음 거래일 오전에 갱신되므로, 오늘이 거래일이고 갱신 시각이 지났으면 직전 거래일,
 * 아니면(휴장일·갱신 전) 그 앞 거래일이다. openDays는 오늘까지의 개장일(오름차순), nowKst는 "YYYY-MM-DD HH:MM". 알 수 없으면 null.
 */
export function expectedPriceEnd(openDays: readonly string[], nowKst: string, readyHm: string): string | null {
  const today = nowKst.slice(0, 10), past = openDays.filter((d) => d < today);
  const refreshed = openDays.includes(today) && nowKst.slice(11, 16) >= readyHm;
  return past[past.length - (refreshed ? 1 : 2)] ?? null;
}
