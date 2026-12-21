/**
 * [임시 연구 — 병합 금지, 정보용, 시험 번호 없음] FIP1 원리 검증(2026-12-21 사용자 지시 1부, 사전등록 docs/research/fip1-theory-prereg.md, 결과 보기 전 커밋 6d9b12e).
 * research-batch5.ts only=ftheory(2011~2026, 시험 데이터 표준)와 holdoutSig.ts only=hsigtheory(2001~2010, 검증 2차 정정 기준)에서 부른다.
 * 외부 요청 0, 연구 DB·Storage 쓰기 0. 판정 기준은 사전등록과 lib/fip1TheoryConfig.ts에서만 읽는다(결과를 보고 바꾸지 않는다).
 *
 * P1 직전 수익 5분위 × FIP 3분위 스프레드 · P2 강한 추세에서 더 큰가 · P3 FIP1 vs RM1 1~12개월 누적 초과수익 경로 ·
 * P4 관심(회전율) 낮은 쪽에서 FIP 효과 상호작용(Fama-MacBeth) · P5 급반등 달 모멘텀(WML)과 FIP1C 월 초과수익.
 */
import { FIP1_P0 } from "@/lib/fip1cForwardConfig";
import { B5_RM_P0 } from "@/lib/batch5Config";
import {
  FT_FIP_TERCILES, FT_LOW_ATTN_FRAC, FT_NW_LAGS_MONTHLY, FT_NW_LAGS_PATH, FT_P3_KEEP_MIN, FT_P3_N_FIP1, FT_P3_N_RM1, FT_P3_POST1_SHARE_MIN, FT_P3_WRONG_KEEP,
  FT_P5_BEAR_DAYS, FT_P5_MIN_EVENTS, FT_P5_REBOUND_MIN, FT_PATH_MONTHS, FT_PRET_DAYS, FT_PRET_QUINTILES, FT_RECALC_MONTHS, FT_RECALC_TOL, FT_T_CRIT, FT_TURN_DAYS,
} from "@/lib/fip1TheoryConfig";
import type { makeDs13Engine } from "@/lib/ds13Engine";
import { f2, type Harness, type S } from "./researchHarness";

type Engine = ReturnType<typeof makeDs13Engine>;
export type Verdict = "맞음" | "틀림" | "불분명";

export interface TheoryAccount { name: string; dates: string[]; ret: number[] /* 일별 수익, % */ }
export interface TheoryCtx {
  h: Harness; E: Engine; label: string; cS: number;
  /** 2011~2026: 시총이 있어 회전율 = 60일 평균 거래대금 ÷ 시총. 2001~2010: 60일 평균 거래대금(원)으로 대신. */
  mcapOk: boolean;
  /** 시장 지수 일별 수익(분수): A = 069500 원주가, B = 코스피200 지수. */
  mkt: Map<string, number>; mktName: string;
  accounts: TheoryAccount[];
}

// ---------------- 통계 도구 ----------------
const mean = (a: number[]): number => (a.length ? a.reduce((x, z) => x + z, 0) / a.length : Number.NaN);
const fin = (a: number[]): number[] => a.filter((x) => Number.isFinite(x));
/** 평균과 Newey-West(Bartlett) t. */
function nw(x: number[], L: number): { m: number; t: number; n: number } {
  const n = x.length;
  if (n < 5) return { m: mean(x), t: Number.NaN, n };
  const m = mean(x);
  let v = 0;
  for (let l = 0; l <= Math.min(L, n - 1); l++) {
    let g = 0;
    for (let i = l; i < n; i++) g += (x[i] - m) * (x[i - l] - m);
    g /= n;
    v += l === 0 ? g : 2 * (1 - l / (L + 1)) * g;
  }
  const se = Math.sqrt(Math.max(v, 0) / n);
  return { m, t: se > 0 ? m / se : Number.NaN, n };
}
function welch(a: number[], b: number[]): { diff: number; t: number } {
  if (a.length < 2 || b.length < 2) return { diff: mean(a) - mean(b), t: Number.NaN };
  const va = a.reduce((x, z) => x + (z - mean(a)) ** 2, 0) / (a.length - 1), vb = b.reduce((x, z) => x + (z - mean(b)) ** 2, 0) / (b.length - 1);
  const se = Math.sqrt(va / a.length + vb / b.length);
  return { diff: mean(a) - mean(b), t: se > 0 ? (mean(a) - mean(b)) / se : Number.NaN };
}
/** 정규방정식 OLS(부분 피벗 가우스 소거). 특이하면 null. */
function ols(X: number[][], y: number[]): number[] | null {
  const k = X[0].length, A: number[][] = Array.from({ length: k }, () => new Array(k + 1).fill(0));
  for (let r = 0; r < X.length; r++) for (let i = 0; i < k; i++) { A[i][k] += X[r][i] * y[r]; for (let j = 0; j < k; j++) A[i][j] += X[r][i] * X[r][j]; }
  for (let i = 0; i < k; i++) {
    let p = i;
    for (let r = i + 1; r < k; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    if (Math.abs(A[p][i]) < 1e-12) return null;
    [A[i], A[p]] = [A[p], A[i]];
    for (let r = 0; r < k; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c <= k; c++) A[r][c] -= f * A[i][c]; }
  }
  return A.map((row, i) => row[k] / row[i]);
}
const pct1 = (x: number): string => (Number.isFinite(x) ? x.toFixed(2) : "-");
const tFmt = (x: number): string => (Number.isFinite(x) ? x.toFixed(2) : "-");

// ---------------- 코호트 ----------------
interface Stk { s: S; code: string; px0: number; fwd: Float64Array /* k = 1..K 개월 선행 수익(분수), 없으면 NaN */ }
interface Row { st: Stk; pret: number; fipIdx: number; turn: number; f1: number }
interface Cohort { i: number; c: number; date: string; exitDate: string; full: boolean; stocks: Stk[]; rows: Row[]; mktTrail: number; mktCur: number }

const rowLe = (h: Harness, s: S, c: number): number | undefined => { for (let k = c; k >= Math.max(c - 10, 0); k--) { const i = s.idx.get(h.CAL[k]); if (i !== undefined) return i; } return undefined; };

export function fip1TheoryRun(x: TheoryCtx): void {
  const { h, E } = x, { CAL } = h, K = FT_PATH_MONTHS;
  const sigs = E.monthEndIdx.filter((c) => c >= x.cS && c + 1 < h.nCal);
  const vanishLoss = (code: string): boolean => E.FIP1.vanishLoss?.(code) ?? false;

  /** 만기 종가: 행이 있으면 그 종가, 마지막 행이 만기 이전이면 소멸 규칙, 정지일이면 직전 종가. 못 구하면 NaN. */
  const exitPx = (s: S, xi: number): number => {
    const i = s.idx.get(CAL[xi]);
    if (i !== undefined) return s.close[i];
    if (s.last < CAL[xi]) return vanishLoss(s.code) ? 0 : s.close[s.close.length - 1];
    for (let k = xi - 1; k >= Math.max(xi - 30, 0); k--) { const j = s.idx.get(CAL[k]); if (j !== undefined) return s.close[j]; }
    return Number.NaN;
  };
  // 회전율: fip1Mech.ts와 같은 정의(거래대금 0 행은 원주가 × 거래량)
  const turnover = (s: S, c: number): number => {
    let n = 0, sum = 0;
    for (let k = Math.max(c - FT_TURN_DAYS + 1, 0); k <= c; k++) { const t = s.idx.get(CAL[k]); n++; if (t !== undefined) sum += s.tv[t] > 0 ? s.tv[t] : s.raw[t] * s.vol[t]; }
    const tv = sum / Math.max(n, 1), i = s.idx.get(CAL[c]);
    return x.mcapOk ? (i !== undefined && s.mcapRow[i] > 0 ? tv / (s.mcapRow[i] * 1e8) : Number.NaN) : tv;
  };

  const coh: Cohort[] = [];
  let nAll = 0, nFwd1 = 0;
  for (let i = 0; i + 1 < sigs.length; i++) {
    const c = sigs[i], e = c + 1, x1 = sigs[i + 1] + 1;
    if (x1 >= h.nCal) break;
    const full = i + K < sigs.length && sigs[i + K] + 1 < h.nCal;
    const fl = E.fipList(c, FIP1_P0), fipIdx = new Map(fl.map((z, j) => [z.code, j]));
    const stocks: Stk[] = [], rows: Row[] = [];
    for (const s of E.rank200(c).list) {
      const i0 = s.idx.get(CAL[e]);
      if (i0 === undefined || !(s.close[i0] > 0)) continue;
      const px0 = s.close[i0], fwd = new Float64Array(K).fill(Number.NaN);
      for (let k = 1; k <= K; k++) { if (i + k >= sigs.length) break; const xk = sigs[i + k] + 1; if (xk >= h.nCal) break; const p = exitPx(s, xk); if (Number.isFinite(p)) fwd[k - 1] = p / px0 - 1; }
      const st: Stk = { s, code: s.code, px0, fwd };
      stocks.push(st);
      const fi = fipIdx.get(s.code);
      if (fi === undefined) continue;
      const a = rowLe(h, s, c), b = rowLe(h, s, c - FT_PRET_DAYS);
      if (a === undefined || b === undefined || !(s.close[a] > 0) || !(s.close[b] > 0)) continue;
      nAll++;
      if (!Number.isFinite(fwd[0])) continue;
      nFwd1++;
      rows.push({ st, pret: s.close[a] / s.close[b] - 1, fipIdx: fi, turn: turnover(s, c), f1: fwd[0] });
    }
    // 시장 지수: 신호일까지 직전 252거래일, 보유 달(c+2 ~ 다음 체결일)
    let tr = 1, cu = 1;
    for (let k = c - FT_P5_BEAR_DAYS + 1; k <= c; k++) tr *= 1 + (x.mkt.get(CAL[k]) ?? 0);
    for (let k = e + 1; k <= x1; k++) cu *= 1 + (x.mkt.get(CAL[k]) ?? 0);
    coh.push({ i, c, date: CAL[c], exitDate: CAL[x1], full, stocks, rows, mktTrail: tr - 1, mktCur: cu - 1 });
  }
  const used = coh.filter((q) => q.rows.length >= 60);
  console.log(`\n=== [FTHEORY] ${x.label} ===`);
  console.log(`코호트(월말 신호) ${coh.length}개 ${coh[0]?.date}~${coh[coh.length - 1]?.date} · 표본 60 이상 ${used.length}개 · 월 평균 표본 ${f2(mean(used.map((q) => q.rows.length)))}종목 · 12개월 경로 가능 ${coh.filter((q) => q.full).length}개 · 1개월 선행 계산 가능 비율 ${f2((nFwd1 / Math.max(nAll, 1)) * 100)}% | 시장 지수 ${x.mktName}`);

  // ---- 점검: 신호값·직전 수익 독립 재계산(날짜 문자열 기반) ----
  {
    const step = Math.max(1, Math.floor(sigs.length / FT_RECALC_MONTHS));
    let chk = 0, bad = 0;
    const lastRowOnOrBefore = (s: S, d: string): number | undefined => { for (let j = s.dates.length - 1; j >= 0; j--) if (s.dates[j] <= d) return j; return undefined; };
    for (let m = 0; m < sigs.length; m += step) {
      const c = sigs[m], d = CAL[c], fl = new Map(E.fipList(c, FIP1_P0).map((z) => [z.code, z.x]));
      for (const s of E.rank200(c).list) {
        const days = CAL.slice(c - FIP1_P0.a + 1, c + 1);
        let n = 0, pos = 0, neg = 0;
        for (const dd of days) { const pd = CAL[CAL.indexOf(dd) - 1], i = s.idx.get(dd), j = s.idx.get(pd); if (i === undefined || j === undefined || !(s.close[i] > 0) || !(s.close[j] > 0)) continue; const r = s.close[i] / s.close[j] - 1; n++; if (r > 0) pos++; else if (r < 0) neg++; }
        const a = n >= FIP1_P0.minA ? (pos - neg) / n : Number.NaN, b = fl.get(s.code) ?? Number.NaN;
        chk++; if (!(Number.isNaN(a) && Number.isNaN(b)) && !(Math.abs(a - b) <= FT_RECALC_TOL)) bad++;
        // 직전 수익: 신호일 이전 마지막 행(10거래일 안)과 252거래일 전 이전 마지막 행
        const ia = lastRowOnOrBefore(s, d), ib = lastRowOnOrBefore(s, CAL[c - FT_PRET_DAYS]);
        const okA = ia !== undefined && s.dates[ia] >= CAL[Math.max(c - 10, 0)], okB = ib !== undefined && s.dates[ib] >= CAL[Math.max(c - FT_PRET_DAYS - 10, 0)];
        const mine = okA && okB && s.close[ia as number] > 0 && s.close[ib as number] > 0 ? s.close[ia as number] / s.close[ib as number] - 1 : Number.NaN;
        const ra = rowLe(h, s, c), rb = rowLe(h, s, c - FT_PRET_DAYS);
        const ref = ra !== undefined && rb !== undefined && s.close[ra] > 0 && s.close[rb] > 0 ? s.close[ra] / s.close[rb] - 1 : Number.NaN;
        chk++; if (!(Number.isNaN(mine) && Number.isNaN(ref)) && !(Math.abs(mine - ref) <= FT_RECALC_TOL)) bad++;
      }
    }
    console.log(`[점검] 신호값·직전 수익 독립 재계산 ${chk}건 불일치 ${bad} → ${bad === 0 ? "통과" : "실패 — 멈춤"}`);
    if (bad > 0) throw new Error("FTHEORY: 독립 재계산 불일치 — 중단");
  }

  // ---- 분위 도구 ----
  /** 표본을 직전 수익 오름차순(같으면 코드순)으로 q = 0..4(0 = 최하) 분위에 넣는다. */
  const quint = (rows: Row[]): Row[][] => {
    const srt = [...rows].sort((a, b) => a.pret - b.pret || (a.st.code < b.st.code ? -1 : 1)), out: Row[][] = Array.from({ length: FT_PRET_QUINTILES }, () => []);
    srt.forEach((r, j) => out[Math.min(FT_PRET_QUINTILES - 1, Math.floor((j * FT_PRET_QUINTILES) / srt.length))].push(r));
    return out;
  };
  /** 한 묶음 안에서 FIP 순위(fipIdx 오름차순 = 점수 높은 순)로 3분위: [꾸준(상), 중간, 들쭉날쭉(하)]. */
  const terc = (rows: Row[]): Row[][] => {
    const srt = [...rows].sort((a, b) => a.fipIdx - b.fipIdx), out: Row[][] = Array.from({ length: FT_FIP_TERCILES }, () => []);
    srt.forEach((r, j) => out[Math.min(FT_FIP_TERCILES - 1, Math.floor((j * FT_FIP_TERCILES) / srt.length))].push(r));
    return out;
  };
  const mf1 = (rows: Row[]): number => mean(rows.map((r) => r.f1)) * 100;

  // ---- P1·P2 ----
  const SQ: number[][] = [], dates: string[] = [];
  const topF: number[][] = [], botF: number[][] = [];
  for (const q of used) {
    const qs = quint(q.rows), sp: number[] = [], tp: number[] = [], bt: number[] = [];
    for (const g of qs) { const t3 = terc(g); const top = mf1(t3[0]), bot = mf1(t3[FT_FIP_TERCILES - 1]); sp.push(top - bot); tp.push(top); bt.push(bot); }
    SQ.push(sp); topF.push(tp); botF.push(bt); dates.push(q.date);
  }
  const sBar = SQ.map((sp) => mean(sp)), n1 = sBar.length, half = Math.floor(n1 / 2);
  const p1 = nw(sBar, FT_NW_LAGS_MONTHLY), p1a = mean(sBar.slice(0, half)), p1b = mean(sBar.slice(half));
  const v1: Verdict = p1.m <= 0 ? "틀림" : p1.t >= FT_T_CRIT && p1a > 0 && p1b > 0 ? "맞음" : "불분명";
  console.log(`\n## P1. 같은 직전 수익에서 꾸준한 종목(FIP 상 3분위)이 이후 1개월 수익이 높은가 (월 ${n1}개, %p)`);
  console.log(`| 직전 수익 분위 | 꾸준(상) 평균 | 들쭉날쭉(하) 평균 | 스프레드(상−하) | t(NW${FT_NW_LAGS_MONTHLY}) |\n|---|---|---|---|---|`);
  for (let g = 0; g < FT_PRET_QUINTILES; g++) { const st = nw(SQ.map((r) => r[g]), FT_NW_LAGS_MONTHLY); console.log(`| ${g + 1}${g === 0 ? "(최하)" : g === FT_PRET_QUINTILES - 1 ? "(최상)" : ""} | ${pct1(mean(topF.map((r) => r[g])))} | ${pct1(mean(botF.map((r) => r[g])))} | ${pct1(st.m)} | ${tFmt(st.t)} |`); }
  console.log(`| **다섯 분위 평균 S̄** | | | **${pct1(p1.m)}** | **${tFmt(p1.t)}** |`);
  console.log(`앞 반쪽(${dates[0]}~${dates[half - 1]}) ${pct1(p1a)} · 뒤 반쪽(${dates[half]}~${dates[n1 - 1]}) ${pct1(p1b)} → **P1 판정: ${v1}**`);

  const D = SQ.map((sp) => sp[FT_PRET_QUINTILES - 1] - mean(sp.slice(0, FT_PRET_QUINTILES - 1)));
  const p2 = nw(D, FT_NW_LAGS_MONTHLY), s5 = nw(SQ.map((r) => r[FT_PRET_QUINTILES - 1]), FT_NW_LAGS_MONTHLY);
  const v2: Verdict = p2.m <= 0 || s5.m <= 0 ? "틀림" : p2.t >= FT_T_CRIT ? "맞음" : "불분명";
  console.log(`\n## P2. 그 차이는 강한 추세(직전 수익 최상 분위)에서 더 큰가`);
  console.log(`S_5(최상) ${pct1(s5.m)} (t ${tFmt(s5.t)}) · S_1~S_4 평균 ${pct1(mean(SQ.map((r) => mean(r.slice(0, FT_PRET_QUINTILES - 1)))))} · D = S_5 − 평균(S_1..S_4) = ${pct1(p2.m)} (t ${tFmt(p2.t)}) → **P2 판정: ${v2}**`);

  // ---- P3 ----
  const full = coh.filter((q) => q.full);
  const car = (pick: (q: Cohort) => Stk[]): { path: number[]; ser: number[][] } => {
    const ser: number[][] = Array.from({ length: K }, () => []);
    for (const q of full) {
      const sel = pick(q);
      for (let k = 0; k < K; k++) {
        const u = fin(q.stocks.map((s) => s.fwd[k])), a = fin(sel.map((s) => s.fwd[k]));
        ser[k].push(a.length && u.length ? (mean(a) - mean(u)) * 100 : Number.NaN);
      }
    }
    return { path: ser.map((s) => mean(fin(s))), ser };
  };
  const byCode = (q: Cohort): Map<string, Stk> => new Map(q.stocks.map((s) => [s.code, s]));
  const pickFip = (q: Cohort): Stk[] => { const m = byCode(q); return E.fipList(q.c, FIP1_P0).slice(0, FT_P3_N_FIP1).map((z) => m.get(z.code)).filter((s): s is Stk => !!s); };
  const pickRm = (q: Cohort): Stk[] => { const m = byCode(q); return E.rmSorted(q.c, B5_RM_P0).slice(0, FT_P3_N_RM1).map((z) => m.get(z.code)).filter((s): s is Stk => !!s); };
  const cf = car(pickFip), cr = car(pickRm);
  const c12 = cf.path[K - 1], c1 = cf.path[0], cmax = Math.max(...cf.path), t12 = nw(cf.ser[K - 1], FT_NW_LAGS_PATH);
  const v3: Verdict = c12 <= 0 || c12 - c1 <= 0 || c12 < FT_P3_WRONG_KEEP * cmax ? "틀림" : t12.t >= FT_T_CRIT && c12 - c1 >= FT_P3_POST1_SHARE_MIN * c12 && c12 >= FT_P3_KEEP_MIN * cmax ? "맞음" : "불분명";
  console.log(`\n## P3. 선정 종목 초과수익(대 유니버스 동일 비중)의 1~12개월 누적 경로 (코호트 ${full.length}개, %p)`);
  console.log(`| 개월 | FIP1 상위 ${FT_P3_N_FIP1} CAR | FIP1 t(NW${FT_NW_LAGS_PATH}) | RM1 상위 ${FT_P3_N_RM1} CAR | RM1 t | FIP1 − RM1 |\n|---|---|---|---|---|---|`);
  for (let k = 0; k < K; k++) { const a = nw(cf.ser[k], FT_NW_LAGS_PATH), b = nw(cr.ser[k], FT_NW_LAGS_PATH); console.log(`| ${k + 1} | ${pct1(cf.path[k])} | ${tFmt(a.t)} | ${pct1(cr.path[k])} | ${tFmt(b.t)} | ${pct1(cf.path[k] - cr.path[k])} |`); }
  const cr12 = cr.path[K - 1], cr1 = cr.path[0], crmax = Math.max(...cr.path);
  console.log(`FIP1: CAR(12) ${pct1(c12)} (t ${tFmt(t12.t)}) · 첫 1개월 ${pct1(c1)} · 1개월 이후 몫 ${pct1(((c12 - c1) / c12) * 100)}% (기준 ≥ ${FT_P3_POST1_SHARE_MIN * 100}%) · 경로 최고 ${pct1(cmax)} · 12개월째/최고 ${pct1((c12 / cmax) * 100)}% (기준 ≥ ${FT_P3_KEEP_MIN * 100}%) → **P3 판정: ${v3}**`);
  console.log(`RM1(정보용): CAR(12) ${pct1(cr12)} · 1개월 이후 몫 ${pct1(((cr12 - cr1) / cr12) * 100)}% · 12개월째/최고 ${pct1((cr12 / crmax) * 100)}%`);

  // ---- P4 ----
  const coefNames = ["상수", "PRET 순위", "FIP 순위", "LOW", "FIP 순위 × LOW", "PRET 순위 × LOW"];
  const B: number[][] = coefNames.map(() => []), baseLow: number[] = [];
  for (const q of used) {
    const rows = q.rows.filter((r) => Number.isFinite(r.turn));
    if (rows.length < 60) continue;
    const N = rows.length, pr = new Map<Row, number>(), fr = new Map<Row, number>(), lw = new Map<Row, number>();
    [...rows].sort((a, b) => a.pret - b.pret || (a.st.code < b.st.code ? -1 : 1)).forEach((r, j) => pr.set(r, j / (N - 1)));
    [...rows].sort((a, b) => b.fipIdx - a.fipIdx).forEach((r, j) => fr.set(r, j / (N - 1)));
    [...rows].sort((a, b) => a.turn - b.turn || (a.st.code < b.st.code ? -1 : 1)).forEach((r, j) => lw.set(r, j < Math.floor(N * FT_LOW_ATTN_FRAC) ? 1 : 0));
    const X = rows.map((r) => { const p = pr.get(r) as number, f = fr.get(r) as number, l = lw.get(r) as number; return [1, p, f, l, f * l, p * l]; });
    const beta = ols(X, rows.map((r) => r.f1 * 100));
    if (!beta) continue;
    beta.forEach((b, j) => B[j].push(b));
    baseLow.push(beta[2] + beta[4]);
  }
  const nb = B.map((s) => nw(s, FT_NW_LAGS_MONTHLY)), lowSum = nw(baseLow, FT_NW_LAGS_MONTHLY);
  const v4: Verdict = nb[4].m <= 0 ? "틀림" : nb[4].t >= FT_T_CRIT && lowSum.m > 0 ? "맞음" : "불분명";
  console.log(`\n## P4. 관심이 적은 종목에서 FIP 효과가 더 큰가 — 월별 횡단면 회귀(Fama-MacBeth, 종속 = 1개월 선행 수익 %, 월 ${B[0].length}개)`);
  console.log(`관심 지표 = ${x.mcapOk ? "60일 평균 거래대금 ÷ 시총" : "60일 평균 거래대금(시총 없음 — 대체 지표)"}, LOW = 그 달 하위 ${FT_LOW_ATTN_FRAC * 100}%`);
  console.log(`| 계수 | 평균 | t(NW${FT_NW_LAGS_MONTHLY}) |\n|---|---|---|`);
  coefNames.forEach((nm, j) => console.log(`| ${nm} | ${pct1(nb[j].m)} | ${tFmt(nb[j].t)} |`));
  console.log(`| FIP 순위 + FIP 순위 × LOW (관심 적은 쪽 FIP 효과) | ${pct1(lowSum.m)} | ${tFmt(lowSum.t)} |`);
  console.log(`→ **P4 판정: ${v4}**`);
  console.log(`\n(정보용) 직전 수익 상위 40%(분위 4·5)에서 지표 3분위별 FIP 꾸준(상) − 들쭉날쭉(하) 1개월 선행 스프레드, %p`);
  console.log(`| 관심 3분위 | 스프레드 | t(NW${FT_NW_LAGS_MONTHLY}) | 월 |\n|---|---|---|---|`);
  const aS: number[][] = [[], [], []];
  for (const q of used) {
    const top2 = quint(q.rows.filter((r) => Number.isFinite(r.turn))).slice(-2).flat();
    if (top2.length < 45) continue;
    const srt = [...top2].sort((a, b) => a.turn - b.turn || (a.st.code < b.st.code ? -1 : 1)), grp: Row[][] = [[], [], []];
    srt.forEach((r, j) => grp[Math.min(2, Math.floor((j * 3) / srt.length))].push(r));
    grp.forEach((g, j) => { const t3 = terc(g); aS[j].push(mf1(t3[0]) - mf1(t3[2])); });
  }
  ["낮음(관심 적음)", "중간", "높음"].forEach((nm, j) => { const st = nw(aS[j], FT_NW_LAGS_MONTHLY); console.log(`| ${nm} | ${pct1(st.m)} | ${tFmt(st.t)} | ${st.n} |`); });

  // ---- P5 ----
  const events: { date: string; trail: number; cur: number; wml: number }[] = [];
  const wmlR: number[] = [], wmlO: number[] = [], idxR: number[] = [];
  used.forEach((q, j) => {
    const qs = quint(q.rows), w = mf1(qs[FT_PRET_QUINTILES - 1]) - mf1(qs[0]);
    const reb = q.mktTrail < 0 && q.mktCur >= FT_P5_REBOUND_MIN;
    if (reb) { wmlR.push(w); idxR.push(j); events.push({ date: q.date, trail: q.mktTrail * 100, cur: q.mktCur * 100, wml: w }); } else wmlO.push(w);
  });
  const wt = welch(wmlR, wmlO);
  const v5: Verdict = wmlR.length < FT_P5_MIN_EVENTS ? "불분명" : mean(wmlR) >= mean(wmlO) ? "틀림" : mean(wmlR) < 0 && wt.t <= -FT_T_CRIT ? "맞음" : "불분명";
  console.log(`\n## P5(위험). 시장 급반등 달(신호일까지 직전 ${FT_P5_BEAR_DAYS}거래일 ${x.mktName} < 0 ∧ 보유 달 ≥ +${FT_P5_REBOUND_MIN * 100}%)의 모멘텀 수익 WML(직전 수익 최상 − 최하 분위, 1개월, %p)`);
  console.log(`급반등 달 ${wmlR.length}개(기준 ≥ ${FT_P5_MIN_EVENTS}) · WML 평균 급반등 ${pct1(mean(wmlR))} vs 그 밖 ${pct1(mean(wmlO))}(${wmlO.length}개) · 차이 ${pct1(wt.diff)} (Welch t ${tFmt(wt.t)}) → **P5 판정: ${v5}${wmlR.length < FT_P5_MIN_EVENTS ? "(표본 부족)" : ""}**`);
  console.log(`| 신호일 | 직전 12개월 지수 % | 보유 달 지수 % | WML %p |\n|---|---|---|---|`);
  for (const e of events) console.log(`| ${e.date} | ${pct1(e.trail)} | ${pct1(e.cur)} | ${pct1(e.wml)} |`);

  // 계정별 월 초과수익(정보용): 보유 달 = 체결일 다음 날 ~ 다음 체결일
  console.log(`\n(정보용) 급반등 달·그 밖의 달 월 수익 − ${x.mktName}, %p (비용 포함 일별 수익을 달 안에서 복리, 계정이 시작한 달부터)`);
  console.log(`| 계정 | 구분 | 월 수 | 월 초과 평균 | 최악 월 | 초과 < 0인 달 | 월 수익 평균 | 지수 월 수익 평균 |\n|---|---|---|---|---|---|---|---|`);
  const monthly = (rets: Map<string, number>, q: Cohort): number => { let v = 1, n = 0; for (let k = q.c + 2; k <= sigs[q.i + 1] + 1; k++) { const r = rets.get(CAL[k]); if (r === undefined) return Number.NaN; v *= 1 + r; n++; } return n ? v - 1 : Number.NaN; };
  const rebSet = new Set(used.filter((q) => q.mktTrail < 0 && q.mktCur >= FT_P5_REBOUND_MIN).map((q) => q.i));
  const addRow = (name: string, mret: (q: Cohort) => number): void => {
    for (const [lab, pick] of [["급반등 달", (q: Cohort) => rebSet.has(q.i)], ["그 밖의 달", (q: Cohort) => !rebSet.has(q.i)]] as [string, (q: Cohort) => boolean][]) {
      const ex: number[] = [], rr: number[] = [], mm: number[] = [];
      for (const q of used) { if (!pick(q)) continue; const r = mret(q); if (!Number.isFinite(r)) continue; ex.push((r - q.mktCur) * 100); rr.push(r * 100); mm.push(q.mktCur * 100); }
      console.log(`| ${name} | ${lab} | ${ex.length} | ${pct1(mean(ex))} | ${ex.length ? pct1(Math.min(...ex)) : "-"} | ${ex.filter((z) => z < 0).length} | ${pct1(mean(rr))} | ${pct1(mean(mm))} |`);
    }
  };
  for (const a of x.accounts) { const m = new Map(a.dates.map((d, i) => [d, a.ret[i] / 100])); addRow(a.name, (q) => monthly(m, q)); }
  addRow("PRET 최상 분위 동일 비중(비용 없음)", (q) => { const qs = quint(q.rows); return mean(qs[FT_PRET_QUINTILES - 1].map((r) => r.f1)); });

  console.log(`\n### 판정 요약(${x.label})\n| 예측 | 판정 |\n|---|---|\n| P1 | ${v1} |\n| P2 | ${v2} |\n| P3 | ${v3} |\n| P4 | ${v4} |\n| P5 | ${v5} |`);
}
