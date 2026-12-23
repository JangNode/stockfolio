/**
 * SM3 소액 8종목(관찰) 계좌 계산 — 순수 함수(DB·Storage·외부 호출 없음). 기준값은 lib/sm3Config.ts.
 *
 * 정의·시뮬레이터: 연구 브랜치 docs/research/queue-small.md SM3, lib/smallAcctSim2.ts(1주 단위·매수 가능 조건 모드)를 그대로 옮겼다.
 * 코어 40%(코스피 시총 상위 2) + FIP1 위성 30%(상위 3종목, 유지 6, −20% 손절) + LV1 위성 30%(3슬롯, 변동성 목표 20%, 유지 6, −20% 손절)를
 * 한 현금 계좌로 일별 시뮬레이션한다. 신호(순위·앙상블·변동성 배율)는 lib/fip1cEngine.ts와 같은 가격 입력(Fip1cData)에서 만든다.
 *
 * 매번 첫 신호일(빈 계좌)부터 다시 따라가는 구조다 — 같은 데이터·같은 순서면 같은 결과라 상태를 따로 저장하지 않는다(lib/fip1cVirtual.ts와 같은 방식).
 * 화면 표시는 "관문 I 미확인, 관찰용, 매매 권유 아님"(lib/sm3Config.ts SM3_BADGE).
 */
import { fipScore, pickKeep, type Fip1cPrepared } from "@/lib/fip1cEngine";
import {
  FIP1C_SLIP_K200,
  FIP1C_SLIP_OTHER,
  FIP1C_UNIVERSE_N,
  FIP1C_VANISH_HALT_DAYS,
  FIP1C_VANISH_MIN_CLOSE,
  FIP1C_VANISH_WINDOW_DAYS,
  FIP1C_CORE_MCAP_LOOKBACK_DAYS,
} from "@/lib/fip1cConfig";
import {
  SM3_BUYABLE_FRAC,
  SM3_CORE_CONFIRM_DAYS,
  SM3_CORE_N,
  SM3_CORE_W,
  SM3_EPS_SHARES,
  SM3_FIP_KEEP_RANK,
  SM3_FIP_N,
  SM3_FIP_W,
  SM3_LV_ANNUAL_DAYS,
  SM3_LV_BAND,
  SM3_LV_COOLDOWN_DAYS,
  SM3_LV_ENTRY_LEG,
  SM3_LV_KEEP_CAP,
  SM3_LV_KEEP_RANK,
  SM3_LV_LEGS,
  SM3_LV_POOL,
  SM3_LV_ROUND_DP,
  SM3_LV_SLIP,
  SM3_LV_SLOTS,
  SM3_LV_TARGET_VOL,
  SM3_LV_VOL_WINDOW,
  SM3_LV_W,
  SM3_RANK_DEPTH,
  SM3_STOP,
} from "@/lib/sm3Config";

// ---------------- LV1 신호 부품(연구 lib/momentumEnsemble.ts·lib/le2VolTarget.ts를 그대로 옮김) ----------------

interface EnsembleItem { code: string; rets: number[] }
interface EnsembleRanking {
  items: { code: string; score: number; rets: number[] }[];
  rank: Map<string, number>;
  scores: number[];
  legSorted: number[][];
  n: number;
}

const lowerCount = (a: number[], x: number): number => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < x) lo = m + 1; else hi = m; } return lo; };
const upperCount = (a: number[], x: number): number => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] <= x) lo = m + 1; else hi = m; } return lo; };

/** 구간별 백분위(0~1) = (모집단에서 더 낮은 수 + 0.5 × 같은 수 [+ 0.5, 풀 밖 종목]) ÷ 모집단 크기 n의 단순 평균. */
export function ensembleScoreOf(rets: number[], legSorted: number[][], n: number, isMember: boolean): number {
  let sum = 0;
  for (let k = 0; k < rets.length; k++) {
    const lo = lowerCount(legSorted[k], rets[k]), eq = upperCount(legSorted[k], rets[k]) - lo;
    sum += (lo + 0.5 * eq + (isMember ? 0 : 0.5)) / n;
  }
  return sum / rets.length;
}

/** 모든 구간 수익률이 유한한 풀 구성원만 받아 앙상블 순위를 만든다(점수 내림차순, 동점이면 입력 순서 = 시총 순위가 앞선 쪽 먼저). */
export function rankEnsemble(items: EnsembleItem[]): EnsembleRanking {
  const n = items.length, legs = items[0]?.rets.length ?? 0;
  const legSorted: number[][] = [];
  for (let k = 0; k < legs; k++) legSorted.push(items.map((x) => x.rets[k]).sort((a, b) => a - b));
  const scored = items.map((x, i) => ({ code: x.code, rets: x.rets, score: ensembleScoreOf(x.rets, legSorted, n, true), i }));
  scored.sort((a, b) => b.score - a.score || a.i - b.i);
  return { items: scored.map(({ code, score, rets }) => ({ code, score, rets })), rank: new Map(scored.map((x, k) => [x.code, k + 1])), scores: scored.map((x) => x.score), legSorted, n };
}

/** 풀 밖 보유 종목의 앙상블 순위 = 1 + 풀에서 점수가 더 높은(엄격) 종목 수. */
export function outsiderEnsembleRank(r: EnsembleRanking, rets: number[]): number {
  const score = ensembleScoreOf(rets, r.legSorted, r.n, false);
  let lo = 0, hi = r.scores.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (r.scores[m] > score) lo = m + 1; else hi = m; }
  return 1 + lo;
}

/** 달력에 맞춘 종가 배열: 그날 행이 없으면 직전 행 종가를 이어 쓰고(거래정지·결측), 첫 행 이전은 NaN. */
export function alignCloses(cal: readonly string[], idx: Map<string, number>, close: ArrayLike<number>): Float64Array {
  const out = new Float64Array(cal.length).fill(Number.NaN);
  let last = Number.NaN;
  for (let t = 0; t < cal.length; t++) {
    const i = idx.get(cal[t]);
    if (i !== undefined) last = close[i];
    out[t] = last;
  }
  return out;
}

/** 판단일 c까지 직전 window개 거래일 동안 종목들을 동일 비중(매일 재조정)으로 담았다고 가정한 일수익률의 표본표준편차(n−1) × √annualDays. 쓸 종목이 없거나 c < window이면 NaN. */
export function equalWeightSigma(aligned: Float64Array[], c: number, window: number, annualDays: number): number {
  if (c < window || window < 2) return Number.NaN;
  const use = aligned.filter((a) => { for (let t = c - window; t <= c; t++) if (!(a[t] > 0)) return false; return true; });
  if (!use.length) return Number.NaN;
  const r: number[] = [];
  for (let t = c - window + 1; t <= c; t++) { let s = 0; for (const a of use) s += a[t] / a[t - 1] - 1; r.push(s / use.length); }
  const m = r.reduce((x, y) => x + y, 0) / r.length;
  const v = r.reduce((x, y) => x + (y - m) ** 2, 0) / (r.length - 1);
  return Math.sqrt(v) * Math.sqrt(annualDays);
}

/** 목표 배율 = min(1, σ_target ÷ σ)를 소수 dp자리로 반올림. σ를 구할 수 없거나 0이면 1(제한 없음). */
export function volMultiplier(sigma: number, target: number, dp: number): number {
  if (!Number.isFinite(sigma) || !(sigma > 0)) return 1;
  const f = 10 ** dp;
  return Math.round(Math.min(1, target / sigma) * f) / f;
}

// ---------------- 신호 도구(Fip1cData에서) ----------------

interface Sx {
  code: string;
  dates: string[];
  idx: Map<string, number>;
  close: Float64Array;
  raw: Float64Array;
  mcapEok: Float64Array;
  vol: Float64Array;
  /** 마지막 가격 행 날짜 */
  last: string;
}

export interface Sm3Kit {
  cal: string[];
  nCal: number;
  calIdx: Map<string, number>;
  stockOf: (code: string) => Sx | undefined;
  monthEndIdx: number[];
  megaTop: (c: number) => Sx[];
  fipRanked: (c: number) => { code: string; x: number; r: number }[];
  mcapNear: (s: Sx, c: number) => number;
  slipOf: (code: string, c: number) => number;
  vanishLoss: (code: string) => boolean;
  lv: {
    items: (c: number) => { code: string; leg: number }[];
    rankOf: (code: string, c: number, i: number) => number | null;
    capRank: (code: string, c: number) => number;
    mult: (c: number, codes: string[]) => number;
  };
  endedBefore: string;
}

const MS_DAY = 86_400_000;

/** 같은 가격 입력(prepareFip1c 결과)에서 SM3 신호 도구를 만든다. 데이터 마지막 날까지만 있는 것으로 본다. */
export function makeSm3Kit(p: Fip1cPrepared, endedGraceDays: number): Sm3Kit {
  const { cal, calIdx, data } = p;
  const nCal = cal.length;
  const endDate = cal[nCal - 1];
  const endedBefore = new Date(Date.parse(endDate) - endedGraceDays * MS_DAY).toISOString().slice(0, 10);
  const stocks: Sx[] = p.stocks.map((s) => ({ ...s, last: s.dates[s.dates.length - 1] }));
  const byCode = new Map(stocks.map((s) => [s.code, s]));
  const monthEndIdx: number[] = [];
  for (let k = 0; k + 1 < nCal; k++) if (cal[k].slice(0, 7) !== cal[k + 1].slice(0, 7)) monthEndIdx.push(k);

  const snaps = data.kospiSnapshots;
  const kospiAt = (d: string): ReadonlySet<string> | undefined => {
    let lo = 0, hi = snaps.length - 1, k = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (snaps[m].date <= d) { k = m; lo = m + 1; } else hi = m - 1; }
    return k >= 0 ? snaps[k].codes : undefined;
  };
  // lib/fip1cEngine.ts의 rank와 같은 정렬(시총 내림차순, 같으면 코드 오름차순)의 앞 200
  const rankCache = new Map<number, { list: Sx[]; rank: Map<string, number> }>();
  const rank = (c: number): { list: Sx[]; rank: Map<string, number> } => {
    let v = rankCache.get(c);
    if (!v) {
      const d = cal[c], m = kospiAt(d), e: { s: Sx; mc: number }[] = [];
      if (m) for (const s of stocks) {
        const i = s.idx.get(d);
        if (i === undefined || data.excluded.has(s.code) || !m.has(s.code)) continue;
        e.push({ s, mc: s.mcapEok[i] });
      }
      e.sort((a, b) => b.mc - a.mc || (a.s.code < b.s.code ? -1 : 1));
      const list = e.slice(0, FIP1C_UNIVERSE_N).map((x) => x.s);
      v = { list, rank: new Map(list.map((s, k) => [s.code, k + 1] as [string, number])) };
      rankCache.set(c, v);
    }
    return v;
  };
  const megaTop = (c: number): Sx[] => rank(c).list.slice(0, SM3_RANK_DEPTH);
  const fipMemo = new Map<number, { code: string; x: number; r: number }[]>();
  const fipRanked = (c: number): { code: string; x: number; r: number }[] => {
    let v = fipMemo.get(c);
    if (!v) {
      const rk = rank(c), e: { code: string; x: number; r: number }[] = [];
      for (const s of rk.list) { const x = fipScore(cal, s, c); if (Number.isFinite(x)) e.push({ code: s.code, x, r: rk.rank.get(s.code) as number }); }
      e.sort((a, b) => b.x - a.x || a.r - b.r);
      v = e;
      fipMemo.set(c, v);
    }
    return v;
  };
  const mcapNear = (s: Sx, c: number): number => {
    for (let k = c; k >= Math.max(c - FIP1C_CORE_MCAP_LOOKBACK_DAYS, 0); k--) { const i = s.idx.get(cal[k]); if (i !== undefined && s.mcapEok[i] > 0) return s.mcapEok[i]; }
    return Number.NaN;
  };
  const slipOf = (code: string, c: number): number => (rank(Math.max(c - 1, 0)).rank.has(code) ? FIP1C_SLIP_K200 : FIP1C_SLIP_OTHER);
  const vanishMemo = new Map<string, boolean>();
  const vanishLoss = (code: string): boolean => {
    let v = vanishMemo.get(code);
    if (v === undefined) {
      const s = byCode.get(code) as Sx, li = calIdx.get(s.last) as number;
      let halt = 0;
      for (let k = Math.max(li - FIP1C_VANISH_WINDOW_DAYS + 1, 0); k <= li; k++) if (!s.idx.has(cal[k])) halt++;
      v = halt >= FIP1C_VANISH_HALT_DAYS || s.raw[s.raw.length - 1] < FIP1C_VANISH_MIN_CLOSE;
      vanishMemo.set(code, v);
    }
    return v;
  };

  // ---- LV1 ----
  const legRets = (s: Sx, i: number): number[] => SM3_LV_LEGS.map((lg) => {
    if (i < lg.lookback) return Number.NaN;
    const a = s.close[i - lg.skip], b = s.close[i - lg.lookback];
    return a > 0 && b > 0 ? a / b - 1 : Number.NaN;
  });
  const ensCache = new Map<number, EnsembleRanking>();
  const ensAt = (c: number): EnsembleRanking => {
    let v = ensCache.get(c);
    if (!v) {
      const d = cal[c], items: EnsembleItem[] = [];
      for (const s of megaTop(c).slice(0, SM3_LV_POOL)) {
        const rets = legRets(s, s.idx.get(d) as number);
        if (rets.every(Number.isFinite)) items.push({ code: s.code, rets });
      }
      v = rankEnsemble(items);
      ensCache.set(c, v);
    }
    return v;
  };
  const alignedCache = new Map<string, Float64Array>();
  const alignedOf = (code: string): Float64Array => {
    let a = alignedCache.get(code);
    if (!a) { const s = byCode.get(code) as Sx; a = alignCloses(cal, s.idx, s.close); alignedCache.set(code, a); }
    return a;
  };
  const lv: Sm3Kit["lv"] = {
    items: (c) => ensAt(c).items.map((it) => ({ code: it.code, leg: it.rets[SM3_LV_ENTRY_LEG] })),
    rankOf: (code, c, i) => {
      const rets = legRets(byCode.get(code) as Sx, i);
      if (!rets.every(Number.isFinite)) return null;
      const en = ensAt(c);
      return en.rank.get(code) ?? outsiderEnsembleRank(en, rets);
    },
    capRank: (code, c) => { const r = rank(c).rank.get(code); return r !== undefined && r <= SM3_RANK_DEPTH ? r : Number.POSITIVE_INFINITY; },
    mult: (c, codes) => volMultiplier(equalWeightSigma(codes.map((code) => alignedOf(code)), c, SM3_LV_VOL_WINDOW, SM3_LV_ANNUAL_DAYS), SM3_LV_TARGET_VOL, SM3_LV_ROUND_DP),
  };
  return { cal, nCal, calIdx, stockOf: (code) => byCode.get(code), monthEndIdx, megaTop, fipRanked, mcapNear, slipOf, vanishLoss, lv, endedBefore };
}

// ---------------- 계좌 시뮬레이터(연구 lib/smallAcctSim2.ts 1주 단위·매수 가능 조건 모드) ----------------

export interface Sm3Env {
  /** computeEffectiveBuyPrice(1): 수수료와 기본 슬리피지를 포함한 매수 배수 */
  buyMult: number;
  /** 1 − computeEffectiveSellPrice(1, d, "KR"): 수수료·거래세·기본 슬리피지를 포함한 매도 비용률 */
  sellRate: (d: string) => number;
  baseSlip: number;
  /** 거래 원장 분해용: 수수료율(편도)·그날 매도세율 */
  feeRate: number;
  taxRate: (d: string) => number;
}

export type Sm3Role = "core" | "fip" | "lv";

export interface Sm3Trade {
  date: string;
  /** 신호일(체결일 직전 거래일; 순연된 주문은 순연 전 신호일이 아니라 직전 거래일로 적힌다) */
  signalDate: string;
  role: Sm3Role;
  side: "buy" | "sell";
  code: string;
  /** 정수 주 */
  qty: number;
  /** 체결일 원 종가 */
  close: number;
  /** 슬리피지 반영 체결가 */
  price: number;
  /** 체결가 × 수량 */
  amount: number;
  fee: number;
  tax: number;
  slipCost: number;
  /** 매도일 때: 순회수금(수수료·세금 차감) − 보유 원가 중 팔린 몫 */
  realizedPnl: number;
  reason: string;
}

export interface Sm3Holding {
  role: Sm3Role;
  code: string;
  qty: number;
  /** 평가 종가(원) */
  close: number;
  /** 보유 원가(수수료 포함 매수 대금 중 남은 몫) */
  cost: number;
  openedAt: string;
  /** 진입 후 최고 수정 종가 대비 현재 수정 종가 비율 − 1(손절선 −0.2) */
  fromPeak: number;
}

export interface Sm3Day {
  date: string;
  cash: number;
  stockEval: number;
  total: number;
  holdings: Sm3Holding[];
}

export interface Sm3PendingOrder {
  role: Sm3Role;
  code: string;
  side: "sell" | "buy";
  reason: string;
}

export interface Sm3Run {
  days: Sm3Day[];
  trades: Sm3Trade[];
  stopsFip: number;
  stopsLv: number;
  maxHold: number;
  /** 마지막 데이터일 종가 판단으로 정해져 다음 거래일 종가에 체결될 주문 */
  pending: Sm3PendingOrder[];
  /** 마지막 데이터일 종가 판단 기준 목표(코어 비중은 시총 비율, FIP·LV는 슬롯 목표) */
  targets: { role: Sm3Role; code: string; weight: number }[];
  /** 마지막 데이터일 기준 LV 변동성 배율 */
  lvMult: number;
  /** 마지막 월말 신호일과 그날의 FIP 선정 */
  lastMonthEnd: { date: string; fip: string[] } | null;
  vanished: { date: string; code: string; loss: boolean }[];
}

export interface Sm3Opts {
  /** 첫 신호일의 달력 인덱스(그날 종가 판단, 다음 거래일 종가에 첫 체결) */
  startIdx: number;
  capital: number;
  /** 마지막 데이터일이 그 달의 마지막 거래일인지(데이터 밖 다음 거래일을 캘린더로 확인한 값). 기본 false. */
  finalIsMonthEnd?: boolean;
}

interface Pos { role: Sm3Role; code: string; s: Sx; units: number; lastAdj: number; peak: number; sched: boolean; cost: number; openedAt: string }

export function simSm3(kit: Sm3Kit, env: Sm3Env, o: Sm3Opts): Sm3Run {
  const { cal, nCal } = kit;
  const cS = o.startIdx;
  const me = new Set(kit.monthEndIdx.filter((c) => c >= cS));
  if (o.finalIsMonthEnd) me.add(nCal - 1);
  const pos = new Map<string, Pos>(); // 키 = 역할|종목
  const kOf = (role: Sm3Role, code: string): string => `${role}|${code}`;
  let cash = o.capital, prevV = o.capital;
  const out: Sm3Run = { days: [], trades: [], stopsFip: 0, stopsLv: 0, maxHold: 0, pending: [], targets: [], lvMult: 1, lastMonthEnd: null, vanished: [] };
  const buyMultOf = (slip: number): number => (env.buyMult * (1 + slip)) / (1 + env.baseSlip);
  const sellRateOf = (d: string, slip: number): number => 1 - ((1 - env.sellRate(d)) * (1 - slip)) / (1 - env.baseSlip);
  const val = (p: Pos): number => p.units * p.lastAdj;
  const live = (s: Sx, d: string): number | undefined => { const i = s.idx.get(d); return i !== undefined && s.vol[i] > 0 ? i : undefined; };
  const slipFor = (role: Sm3Role, code: string, c: number): number => (role === "lv" ? SM3_LV_SLIP : kit.slipOf(code, c));

  const pendCore = { cur: null as { c: number; sells: string[]; buys: string[]; mc: Map<string, number> } | null };
  const pendM = new Map<number, { codes: string[]; sigC: number }>();
  const pendFipStop = new Map<number, Set<string>>();
  const fipStopped = new Set<string>(); // 손절 신호가 났고 아직 팔리지 않은 FIP 종목
  const pendLvExit = new Map<number, Map<string, string>>();
  const pendLvEnt = new Map<number, { codes: string[]; free: number; m: number }[]>();
  const pendLvResize = new Map<number, number>();
  const lvLastExit = new Map<string, number>();
  let lvReserved = 0;
  const deferred = new Set<string>();
  const outCnt = new Map<string, number>();
  // coreMc = 마지막 코어 교체 신호일 시총. coreMcUsed = 마지막 체결(교체 또는 월 체결)에서 실제로 비중에 쓴 시총(화면 목표용).
  // coreSet = 코어 자리를 차지한 종목. 목표가 0주로 반올림돼 보유가 없어도 자리를 차지한다(연구 sm3-forward-freeze.md §7).
  let coreSet: string[] = [], coreMc = new Map<string, number>(), coreMcUsed = coreMc;
  /** 월 신호일 c의 코어 시총(그날까지의 값만). 한 종목이라도 값이 없으면 마지막 교체 때 시총을 쓴다(연구 smallAcctSim2 coreMcap "signal"과 같은 처리). */
  const coreMcAt = (codes: readonly string[], c: number, fallback: Map<string, number>): Map<string, number> => {
    const mc = new Map(codes.map((code) => [code, kit.mcapNear(kit.stockOf(code) as Sx, c)] as [string, number]));
    return [...mc.values()].every((v) => Number.isFinite(v) && v > 0) ? mc : fallback;
  };

  // 코어 매수 가능 여부(1주 ≤ 평가액의 15%)는 월 신호일에 정해 다음 월 신호일까지 고정한다. 첫 신호일이 첫 월 신호일이다.
  let coreRef = { c: cS, V: o.capital };
  const buyableAt = (s: Sx, c: number, V: number): boolean => { const i = s.idx.get(cal[c]); return i !== undefined && s.raw[i] > 0 && s.raw[i] <= SM3_BUYABLE_FRAC * V; };
  const coreBuyable = (s: Sx): boolean => buyableAt(s, coreRef.c, coreRef.V);
  /** 파는 보유가 없는 교체(나가는 종목이 모두 0주이거나 빈 자리 편입): 자리만 바꾸고 주문은 없다. 사는 것은 다음 월 체결이다. */
  const seatOnly = (sells: readonly string[]): boolean => !sells.some((code) => pos.has(kOf("core", code)));

  const pushTrade = (t: Omit<Sm3Trade, "fee" | "tax" | "slipCost" | "amount" | "price" | "realizedPnl"> & { slip: number; realized: number }): void => {
    const buy = t.side === "buy", price = t.close * (buy ? 1 + t.slip : 1 - t.slip), amount = price * t.qty;
    out.trades.push({
      date: t.date, signalDate: t.signalDate, role: t.role, side: t.side, code: t.code, qty: t.qty, close: t.close, price, amount,
      fee: amount * env.feeRate, tax: buy ? 0 : amount * env.taxRate(t.date), slipCost: Math.abs(price - t.close) * t.qty, realizedPnl: t.realized, reason: t.reason,
    });
  };

  /** 한 키를 목표 금액(0이면 전량)으로 줄인다. 반환: 거래 대금. */
  const sellTo = (k: string, wantAmt: number, d: string, c: number, reason: string): { traded: number; cost: number } => {
    const p = pos.get(k);
    if (!p) return { traded: 0, cost: 0 };
    const i = live(p.s, d);
    const full = wantAmt <= 1e-9, cur = val(p);
    if (i === undefined) { if (full) deferred.add(k); return { traded: 0, cost: 0 }; }
    const adj = p.s.close[i], raw = p.s.raw[i];
    let amt = 0;
    if (full) amt = cur;
    else { const tn = Math.round(wantAmt / raw), cn = (p.units * adj) / raw; if (cn > tn + SM3_EPS_SHARES) amt = (cn - tn) * raw; }
    if (!(amt > 1e-9)) { if (full) { pos.delete(k); deferred.delete(k); } return { traded: 0, cost: 0 }; }
    const sr = sellRateOf(d, slipFor(p.role, p.code, c)), net = amt * (1 - sr);
    cash += net;
    const soldUnits = full ? p.units : amt / adj, share = p.units > 0 ? soldUnits / p.units : 1, basis = p.cost * share;
    pushTrade({ date: d, signalDate: cal[Math.max(c - 1, 0)], role: p.role, side: "sell", code: p.code, qty: Math.round((soldUnits * adj) / raw), close: raw, slip: slipFor(p.role, p.code, c), realized: net - basis, reason });
    p.cost -= basis;
    p.units = full ? 0 : p.units - soldUnits;
    if (full || p.units * adj < 1e-6) { pos.delete(k); deferred.delete(k); if (p.role === "core" && !coreSet.includes(p.code)) outCnt.delete(p.code); if (p.role === "lv") lvLastExit.set(p.code, c); }
    return { traded: amt, cost: amt * sr };
  };
  /** 한 키를 목표 금액까지 늘린다(1주 단위, 현금 한도 내). */
  const buyTo = (role: Sm3Role, code: string, wantAmt: number, d: string, c: number, reason: string): { traded: number; cost: number } => {
    const k = kOf(role, code), s = kit.stockOf(code);
    if (!s) return { traded: 0, cost: 0 };
    const i = live(s, d);
    if (i === undefined) return { traded: 0, cost: 0 };
    const adj = s.close[i], raw = s.raw[i], p0 = pos.get(k), bm = buyMultOf(slipFor(role, code, c));
    const tn = Math.round(wantAmt / raw), cn = p0 ? (p0.units * adj) / raw : 0, wantN = Math.floor(tn - cn + SM3_EPS_SHARES), affordable = Math.floor(cash / (raw * bm) + SM3_EPS_SHARES), n = Math.min(wantN, affordable);
    if (!(n >= 1)) return { traded: 0, cost: 0 };
    const outlay = n * raw * bm, buyUnits = (n * raw) / adj;
    cash -= outlay;
    pushTrade({ date: d, signalDate: cal[Math.max(c - 1, 0)], role, side: "buy", code, qty: n, close: raw, slip: slipFor(role, code, c), realized: 0, reason });
    if (p0) { p0.units += buyUnits; p0.cost += outlay; }
    else pos.set(k, { role, code, s, units: buyUnits, lastAdj: adj, peak: adj, sched: false, cost: outlay, openedAt: d });
    return { traded: outlay, cost: outlay - buyUnits * adj };
  };
  const stockValue = (): number => { let V = cash; for (const p of pos.values()) V += val(p); return V; };

  for (let c = cS; c < nCal; c++) {
    const d = cal[c];
    let costF = 0, traded = 0;
    // 1. 평가·상장폐지 처리
    for (const p of [...pos.values()]) {
      const i = p.s.idx.get(d);
      if (i !== undefined) p.lastAdj = p.s.close[i];
      else if (p.s.last < d && p.s.last < kit.endedBefore) {
        const v = val(p), k = kOf(p.role, p.code), loss = kit.vanishLoss(p.code);
        if (!loss) { const sr = sellRateOf(d, slipFor(p.role, p.code, c)); cash += v * (1 - sr); costF += (v * sr) / prevV; traded += v; }
        out.vanished.push({ date: d, code: p.code, loss });
        pos.delete(k); deferred.delete(k);
        if (p.role === "core") { coreSet = coreSet.filter((q) => q !== p.code); outCnt.delete(p.code); }
        if (p.role === "lv") lvLastExit.set(p.code, c);
        if (p.role === "fip") fipStopped.delete(p.code);
      }
    }
    // 0주로 자리만 차지한 코어 종목의 상장폐지: 자리를 비운다
    for (const code of coreSet.filter((q) => !pos.has(kOf("core", q)))) {
      const s = kit.stockOf(code);
      if (!s || (s.last < d && s.last < kit.endedBefore)) { coreSet = coreSet.filter((q) => q !== code); outCnt.delete(code); }
    }
    // 2-a. 손절·LV 매도 체결(전량, 종가)
    const fs = pendFipStop.get(c);
    if (fs) {
      pendFipStop.delete(c);
      for (const code of fs) {
        const k = kOf("fip", code);
        if (!pos.has(k)) { fipStopped.delete(code); continue; }
        const r = sellTo(k, 0, d, c, "손절(최고가 대비 −20%)");
        if (r.traded > 0) { traded += r.traded; costF += r.cost / prevV; }
        if (!pos.has(k)) fipStopped.delete(code); else { const nx = pendFipStop.get(c + 1) ?? new Set<string>(); nx.add(code); pendFipStop.set(c + 1, nx); }
      }
    }
    const lx = pendLvExit.get(c);
    if (lx) {
      pendLvExit.delete(c);
      for (const [code, why] of lx) {
        const k = kOf("lv", code);
        if (!pos.has(k)) continue;
        const r = sellTo(k, 0, d, c, `LV ${why}`);
        if (r.traded > 0) { traded += r.traded; costF += r.cost / prevV; }
        else if (pos.has(k)) { const nx = pendLvExit.get(c + 1) ?? new Map<string, string>(); nx.set(code, why); pendLvExit.set(c + 1, nx); }
      }
    }
    // 2-b. 코어 이벤트·월 신호 체결
    const ce = pendCore.cur && pendCore.cur.c === c ? pendCore.cur : null, mx = pendM.get(c);
    if (ce || mx || deferred.size) {
      const V = stockValue();
      const want = new Map<string, number>();
      const why = new Map<string, string>();
      if (ce) {
        const final = [...coreSet.filter((q) => !ce.sells.includes(q)), ...ce.buys];
        const involved = [...new Set([...ce.sells, ...final])];
        const noOrder = seatOnly(ce.sells);
        const halted = !noOrder && involved.some((code) => { const s = kit.stockOf(code); return !s || live(s, d) === undefined; });
        if (halted) ce.c = c + 1;
        else {
          pendCore.cur = null;
          let B = 0; for (const p of pos.values()) if (p.role === "core") B += val(p);
          coreSet = final; coreMc = ce.mc; coreMcUsed = ce.mc;
          for (const q of ce.sells) outCnt.delete(q);
          const sumMc = final.reduce((a, code) => a + (ce.mc.get(code) as number), 0);
          if (!mx && !noOrder) {
            for (const code of final) { want.set(kOf("core", code), (B * (ce.mc.get(code) as number)) / sumMc); why.set(kOf("core", code), "코어 교체(시총 비율)"); }
            for (const code of ce.sells) { want.set(kOf("core", code), 0); why.set(kOf("core", code), "코어 교체(5거래일 연속 상위 2위 밖)"); }
          }
        }
      }
      if (mx) {
        pendM.delete(c);
        if (SM3_CORE_W > 0) {
          // 코어 종목이 그대로여도 비중은 매달 그 신호일 시총 비율로 새로 정한다(정의: 연구 sm3-forward-freeze.md §1·§6).
          const mcM = coreMcAt(coreSet, mx.sigC, coreMc);
          coreMcUsed = mcM;
          const sumMc = coreSet.reduce((a, code) => a + (mcM.get(code) ?? 0), 0);
          for (const code of coreSet) { want.set(kOf("core", code), (SM3_CORE_W * V * (mcM.get(code) ?? 0)) / sumMc); why.set(kOf("core", code), "월말 코어 비중 맞춤"); }
        }
        for (const code of mx.codes) { want.set(kOf("fip", code), (SM3_FIP_W * V) / SM3_FIP_N); why.set(kOf("fip", code), pos.has(kOf("fip", code)) ? "월말 FIP1 비중 맞춤" : "월말 FIP1 편입"); }
        for (const [k, p] of pos) if (p.role !== "lv" && !want.has(k)) { want.set(k, 0); why.set(k, p.role === "core" ? "월말 코어 편출" : "월말 FIP1 편출"); }
      }
      for (const k of deferred) { want.set(k, 0); why.set(k, "순연된 전량 매도"); }
      // 매도 → 매수(코어 먼저, FIP는 순위 순; want 삽입 순서 = 코어 → FIP)
      for (const [k, wantAmt] of want) { const r = sellTo(k, wantAmt, d, c, why.get(k) as string); traded += r.traded; costF += r.cost / prevV; }
      for (const [k, wantAmt] of want) {
        if (!(wantAmt > 1e-9)) continue;
        const role = (k.startsWith("core|") ? "core" : "fip") as Sm3Role, code = k.slice(role.length + 1);
        // 보유가 없는 코어 종목을 새로 살 때는 월 신호일에 정한 매수 가능 조건을 만족해야 한다
        if (role === "core" && !pos.has(k) && !coreBuyable(kit.stockOf(code) as Sx)) continue;
        const r = buyTo(role, code, wantAmt, d, c, why.get(k) as string);
        traded += r.traded; costF += r.cost / prevV;
      }
    }
    // 2-c. LV 비중 조정(밴드 이탈) → 신규 편입
    const rs = pendLvResize.get(c);
    if (rs !== undefined) {
      pendLvResize.delete(c);
      const V0 = stockValue(), target = (1 / SM3_LV_SLOTS) * rs * SM3_LV_W * V0;
      const lps = [...pos.values()].filter((p) => p.role === "lv" && !p.sched && live(p.s, d) !== undefined);
      for (const p of lps) { const r = sellTo(kOf("lv", p.code), target, d, c, "LV 변동성 배율 조정(축소)"); traded += r.traded; costF += r.cost / prevV; }
      for (const p of lps) { if (!pos.has(kOf("lv", p.code))) continue; const r = buyTo("lv", p.code, target, d, c, "LV 변동성 배율 조정(확대)"); traded += r.traded; costF += r.cost / prevV; }
    }
    const en = pendLvEnt.get(c);
    if (en) {
      pendLvEnt.delete(c);
      const V0 = stockValue();
      for (const { codes, free, m } of en) {
        lvReserved -= free;
        let filled = 0;
        for (const code of codes) {
          if (filled >= free) break;
          if (pos.has(kOf("lv", code))) continue;
          const s = kit.stockOf(code);
          if (!s || live(s, d) === undefined) continue;
          const amt = Math.min((1 / SM3_LV_SLOTS) * m * SM3_LV_W * V0, cash);
          if (!(amt > 0)) continue;
          const r = buyTo("lv", code, amt, d, c, "LV 편입");
          traded += r.traded; costF += r.cost / prevV;
          if (pos.has(kOf("lv", code))) filled++;
        }
      }
    }
    // 3. 기록(모든 보유를 종가로 다시 평가)
    for (const p of pos.values()) { const i = p.s.idx.get(d); if (i !== undefined) { p.lastAdj = p.s.close[i]; p.peak = Math.max(p.peak, p.lastAdj); } }
    const V = stockValue();
    if (c > cS) {
      out.days.push({
        date: d, cash, stockEval: V - cash, total: V,
        holdings: [...pos.values()].map((p) => {
          const i = p.s.idx.get(d), raw = i !== undefined ? p.s.raw[i] : Number.NaN;
          return { role: p.role, code: p.code, qty: Math.round((p.units * p.lastAdj) / (raw > 0 ? raw : p.lastAdj)), close: raw, cost: p.cost, openedAt: p.openedAt, fromPeak: p.lastAdj / p.peak - 1 };
        }),
      });
    }
    const nHold = new Set([...pos.values()].map((p) => p.code)).size;
    out.maxHold = Math.max(out.maxHold, nHold);
    void costF; void traded;
    // 4. 신호(마지막 데이터일의 신호는 체결 없이 다음 거래일 주문으로만 남는다)
    const okBuy = (s: Sx): boolean => buyableAt(s, c, V);
    if (me.has(c)) coreRef = { c, V };
    {
      const top = kit.megaTop(c).filter(coreBuyable).slice(0, SM3_CORE_N), topSet = new Set(top.map((s) => s.code));
      for (const code of coreSet) outCnt.set(code, topSet.has(code) ? 0 : (outCnt.get(code) ?? 0) + 1);
      if (!pendCore.cur) {
        const sells = coreSet.filter((code) => (outCnt.get(code) ?? 0) >= SM3_CORE_CONFIRM_DAYS), need = SM3_CORE_N - (coreSet.length - sells.length);
        if (sells.length > 0 || need > 0) {
          const buys = top.filter((s) => !coreSet.includes(s.code)).slice(0, Math.max(need, 0)).map((s) => s.code), mc = new Map<string, number>();
          for (const code of coreSet.filter((q) => !sells.includes(q)).concat(buys)) mc.set(code, kit.mcapNear(kit.stockOf(code) as Sx, c));
          if ([...mc.values()].every((v) => Number.isFinite(v) && v > 0) && (sells.length > 0 || buys.length > 0)) pendCore.cur = { c: c + 1, sells, buys, mc };
        }
      }
    }
    for (const p of pos.values()) {
      if (p.role !== "fip" || fipStopped.has(p.code)) continue;
      const i = p.s.idx.get(d);
      if (i === undefined) continue;
      if (p.s.close[i] <= p.peak * (1 - SM3_STOP)) { fipStopped.add(p.code); out.stopsFip++; const nx = pendFipStop.get(c + 1) ?? new Set<string>(); nx.add(p.code); pendFipStop.set(c + 1, nx); }
    }
    if (me.has(c)) {
      const ranked = kit.fipRanked(c).map((x) => x.code).filter((code) => { const s = kit.stockOf(code); return !!s && okBuy(s) && !fipStopped.has(code); });
      const heldFip = new Set([...pos.values()].filter((p) => p.role === "fip" && !fipStopped.has(p.code)).map((p) => p.code));
      const codes = pickKeep(ranked, heldFip, SM3_FIP_N, SM3_FIP_KEEP_RANK);
      pendM.set(c + 1, { codes, sigC: c });
      out.lastMonthEnd = { date: d, fip: codes };
    }
    const items = kit.lv.items(c);
    for (const p of [...pos.values()].filter((q) => q.role === "lv")) {
      if (p.sched) continue;
      const i = p.s.idx.get(d);
      if (i === undefined) continue;
      let reason: string | null = null;
      if (p.s.close[i] <= p.peak * (1 - SM3_STOP)) reason = "손절";
      else if (kit.lv.capRank(p.code, c) > SM3_LV_KEEP_CAP) reason = "시총 순위 밖";
      else if (!okBuy(p.s)) reason = "매수 불가";
      else {
        const r = kit.lv.rankOf(p.code, c, i);
        if (r !== null) {
          let ahead = 0;
          for (let q = 0; q < items.length && q + 1 < r; q++) { const sq = kit.stockOf(items[q].code); if (!sq || !okBuy(sq)) ahead++; }
          if (r - ahead > SM3_LV_KEEP_RANK) reason = "앙상블 순위 밖";
        }
      }
      if (reason) {
        p.sched = true;
        if (reason === "손절") out.stopsLv++;
        const m1 = pendLvExit.get(c + 1) ?? new Map<string, string>();
        m1.set(p.code, reason); pendLvExit.set(c + 1, m1);
      }
    }
    const free = SM3_LV_SLOTS - [...pos.values()].filter((p) => p.role === "lv").length - lvReserved;
    let list: string[] = [];
    if (free > 0) {
      let eff = 0;
      const topL: string[] = [];
      for (const it of items) {
        const sI = kit.stockOf(it.code);
        if (!sI) continue;
        if (!okBuy(sI)) continue;
        eff++;
        if (eff > SM3_LV_SLOTS) break;
        if (it.leg > 0) topL.push(it.code);
      }
      list = topL.filter((code) => !pos.has(kOf("lv", code)) && !(lvLastExit.get(code) !== undefined && c - (lvLastExit.get(code) as number) < SM3_LV_COOLDOWN_DAYS));
    }
    let m = 1;
    const kept = [...pos.values()].filter((p) => p.role === "lv" && !p.sched);
    const setCodes = [...kept.map((p) => p.code), ...list.slice(0, Math.max(free, 0))];
    if (setCodes.length) {
      m = kit.lv.mult(c, setCodes);
      out.lvMult = m;
      if (kept.length && V > 0) {
        let w = 0; for (const p of kept) w += val(p);
        const a = w / (SM3_LV_W * V) / (kept.length * (1 / SM3_LV_SLOTS));
        if (Math.abs(m - a) >= SM3_LV_BAND - 1e-12) pendLvResize.set(c + 1, m);
      }
    }
    if (list.length) { const arr = pendLvEnt.get(c + 1) ?? []; arr.push({ codes: list, free, m }); pendLvEnt.set(c + 1, arr); lvReserved += free; }
    prevV = V;
  }

  // ---- 마지막 데이터일 종가 판단: 다음 거래일 종가에 체결될 주문과 목표 ----
  const nx = nCal;
  const nextM = pendM.get(nx);
  for (const code of pendFipStop.get(nx) ?? []) out.pending.push({ role: "fip", code, side: "sell", reason: "손절(최고가 대비 −20%)" });
  for (const [code, why] of pendLvExit.get(nx) ?? []) out.pending.push({ role: "lv", code, side: "sell", reason: `LV ${why}` });
  // 코어 교체 예정: 주문이 실제로 나가는 것만 적는다(0주인 종목은 팔 것이 없고, 자리만 바뀌는 교체는 월 체결 전까지 사지 않는다)
  if (pendCore.cur && pendCore.cur.c >= nx) {
    for (const code of pendCore.cur.sells) if (pos.has(kOf("core", code))) out.pending.push({ role: "core", code, side: "sell", reason: "코어 교체(5거래일 연속 상위 2위 밖)" });
    if (nextM || !seatOnly(pendCore.cur.sells)) for (const code of pendCore.cur.buys) out.pending.push({ role: "core", code, side: "buy", reason: "코어 교체(시총 상위 편입)" });
  }
  if (nextM) {
    const heldFip = new Set([...pos.values()].filter((p) => p.role === "fip").map((p) => p.code)), want = new Set(nextM.codes);
    for (const code of heldFip) if (!want.has(code) && !out.pending.some((x) => x.role === "fip" && x.code === code)) out.pending.push({ role: "fip", code, side: "sell", reason: "월말 FIP1 편출" });
    for (const code of nextM.codes) if (!heldFip.has(code)) out.pending.push({ role: "fip", code, side: "buy", reason: "월말 FIP1 편입" });
  }
  for (const e of pendLvEnt.get(nx) ?? []) for (const code of e.codes.slice(0, e.free)) out.pending.push({ role: "lv", code, side: "buy", reason: "LV 편입" });
  // 목표: 코어(시총 비율 × 코어 몫), FIP(편입 예정 또는 현재 보유 중 손절 아님), LV(보유 중 매도 예정 아님 + 편입 예정, 슬롯 몫 × 배율)
  const coreFinal = pendCore.cur && pendCore.cur.c >= nx ? [...coreSet.filter((q) => !pendCore.cur!.sells.includes(q)), ...pendCore.cur.buys] : coreSet;
  const coreMcEvent = pendCore.cur && pendCore.cur.c >= nx ? pendCore.cur.mc : null;
  const coreMcFinal = nextM ? coreMcAt(coreFinal, nextM.sigC, coreMcEvent ?? coreMc) : coreMcEvent ?? coreMcUsed;
  const sumMc = coreFinal.reduce((a, code) => a + (coreMcFinal.get(code) ?? 0), 0);
  for (const code of coreFinal) out.targets.push({ role: "core", code, weight: sumMc > 0 ? (SM3_CORE_W * (coreMcFinal.get(code) ?? 0)) / sumMc : 0 });
  const fipTargets = nextM ? nextM.codes : [...pos.values()].filter((p) => p.role === "fip" && !fipStopped.has(p.code)).map((p) => p.code);
  for (const code of fipTargets) out.targets.push({ role: "fip", code, weight: SM3_FIP_W / SM3_FIP_N });
  const exiting = new Set([...(pendLvExit.get(nx)?.keys() ?? [])]);
  const lvTargets = [...[...pos.values()].filter((p) => p.role === "lv" && !exiting.has(p.code)).map((p) => p.code), ...(pendLvEnt.get(nx) ?? []).flatMap((e) => e.codes.slice(0, e.free))];
  for (const code of lvTargets) out.targets.push({ role: "lv", code, weight: (SM3_LV_W / SM3_LV_SLOTS) * out.lvMult });
  return out;
}
