/**
 * [임시 연구 — 병합 금지] 관문 J(실전 소액 계좌) 사전 점검·측정 모드(research-batch5 `axsmallpre`·`axsmall`). 사전등록 docs/research/small-fip1c-prereg.md §3~§5.
 * 시뮬레이터는 lib/smallAcctSim.ts, 기준값은 lib/smallAcctConfig.ts. 이 파일은 엔진 신호를 시뮬레이터에 연결하고 점검·보고 출력을 만든다(I/O 없음, 외부 호출 0).
 */
import type { makeDs13Engine } from "@/lib/ds13Engine";
import type { Harness, S, Win } from "@/scripts/researchHarness";
import type { SimEnv, SimRun } from "@/lib/slotSim";
import { simSmallAcct, type SaCtx, type SaRun } from "@/lib/smallAcctSim";
import { SA_ACCOUNTS, SA_REQUIRED_ACCOUNT, SA_BUYABLE_FRAC, SA_MAX_STOCKS, SA_CORE_N, SA_SAT_N, SA_SAT_KEEP, SA_J_MAX_AVG_ERR_PP, SA_J_MAX_ZERO_PER_MONTH, SA_J_MAX_CAGR_GAP_PP } from "@/lib/smallAcctConfig";
import { FIP1_P0 } from "@/lib/fip1cForwardConfig";
import { CS_SWAP_CONFIRM_DAYS, CS_RANK_DEPTH } from "@/lib/coreSatelliteConfig";
import { B5_CORE_W } from "@/lib/batch5Config";

type Eng = ReturnType<typeof makeDs13Engine>;
const f2 = (x: number): string => (Number.isFinite(x) ? x.toFixed(2) : "NaN");
export interface DR { dates: string[]; ret: number[] }

export function mkSaCtx(h: Harness, E: Eng, cS: number, coreW: number): SaCtx {
  const me = new Set(E.monthEndIdx.filter((c) => c >= cS));
  const fipP = { ...FIP1_P0, n: SA_SAT_N, keepRank: SA_SAT_KEEP };
  return {
    CAL: h.CAL, nCal: h.CAL.length, cS, env: E.env(cS) as unknown as SimEnv,
    stockOf: (code) => h.byCode.get(code) as S | undefined,
    isMonthEnd: (c) => me.has(c),
    satRanked: (c) => E.fipList(c, fipP).map((x) => x.code),
    megaTop: (c) => E.megaAt(c, CS_RANK_DEPTH).list,
    mcapNear: (s, c) => E.mcapNear(s, c),
    pickKeep: (sorted, held, n, keepRank) => E.pickKeep(sorted, held, n, keepRank),
    slipOf: (code, c) => E.FIP1.slip(code, c, 1),
    vanishLoss: (code) => (E.FIP1.vanishLoss as (code: string) => boolean)(code),
    coreW, nCore: coreW > 0 ? SA_CORE_N : 0, nSat: SA_SAT_N, keepRank: SA_SAT_KEEP, confirmDays: CS_SWAP_CONFIRM_DAYS,
  };
}

const yearly = (r: DR, win: Win): Map<string, number> => {
  const m = new Map<string, number>();
  r.dates.forEach((d, i) => { if (d < win.from || d > win.to) return; const y = d.slice(0, 4); m.set(y, ((m.get(y) ?? 1) * (1 + r.ret[i] / 100))); });
  return new Map([...m].map(([y, v]) => [y, (v - 1) * 100]));
};
const corr = (a: DR, b: DR, win: Win): number => {
  const mb = new Map(b.dates.map((d, i) => [d, b.ret[i]])), xs: number[] = [], ys: number[] = [];
  a.dates.forEach((d, i) => { const v = mb.get(d); if (v !== undefined && d >= win.from && d <= win.to) { xs.push(a.ret[i]); ys.push(v); } });
  const n = xs.length, mx = xs.reduce((s, v) => s + v, 0) / n, my = ys.reduce((s, v) => s + v, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  return sxy / Math.sqrt(sxx * syy);
};
const rng = (seed: number): (() => number) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** 날짜 문자열 기준 마지막 행(≤ d)의 값. 독립 구현(점검용): s.idx를 쓰지 않고 이진 탐색. */
const asOf = (s: S, arr: Float64Array, d: string): number => {
  let lo = 0, hi = s.dates.length - 1, r = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (s.dates[m] <= d) { r = m; lo = m + 1; } else hi = m - 1; }
  return r < 0 ? Number.NaN : arr[r];
};
const rowOn = (s: S, d: string): number => { let lo = 0, hi = s.dates.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (s.dates[m] === d) return m; if (s.dates[m] < d) lo = m + 1; else hi = m - 1; } return -1; };

const ACC_LABEL = (a: number): string => `${a / 10000}만`;

/** 사전 점검(성과 미계산): prereg §7-2 ①~⑥. 실패 사유 목록을 돌려준다. */
export function smallAcctPre(reproMode: string, h: Harness, E: Eng, cS: number, engineSat: SimRun): string[] {
  const fails: string[] = [], CAL = h.CAL;
  const hi = SA_REQUIRED_ACCOUNT, lo = SA_ACCOUNTS[0];
  const rnd = rng(20261221), days: number[] = [];
  for (let k = 0; k < 20; k++) days.push(cS + 1 + Math.floor(rnd() * (CAL.length - cS - 2)));
  const snapDays = new Set(days);
  const runs: { nm: string; acc: number; lot: boolean; buyable: boolean; coreW: number; r: SaRun }[] = [];
  for (const [nm, coreW] of [["단독", 0], ["코어", B5_CORE_W]] as const) {
    for (const acc of [lo, hi]) runs.push({ nm, acc, lot: true, buyable: true, coreW, r: simSmallAcct(mkSaCtx(h, E, cS, coreW), { reproMode, account: acc, lot: true, buyable: true, snapDays, holdLimit: SA_MAX_STOCKS }) });
    runs.push({ nm, acc: hi, lot: false, buyable: false, coreW, r: simSmallAcct(mkSaCtx(h, E, cS, coreW), { reproMode, account: hi, lot: false, buyable: false, snapDays, holdLimit: SA_MAX_STOCKS }) });
  }
  // ① 현금 ≥ 0, 보유 종목 수 한도
  for (const x of runs) {
    const tol = -1e-6 * x.acc;
    console.log(`[소액 점검 ①] ${x.nm}·${ACC_LABEL(x.acc)}·${x.lot ? "1주 단위" : "정확 비중"}${x.buyable ? "·매수 가능 적용" : ""}: 현금 최솟값 ≥ 0 ${x.r.minCash >= tol ? "O" : "X"} | 보유 종목 수 최댓값 ${x.r.maxHold}(한도 ${SA_MAX_STOCKS} + 거래정지 순연 청산), 한도 초과 일수 ${x.r.overDays} | 코어 교체 체결 ${x.r.coreEvents}회, 거래정지 순연 ${x.r.haltDefer}회`);
    if (x.r.minCash < tol) fails.push(`${x.nm} ${ACC_LABEL(x.acc)} 현금 음수 ${x.r.minCash}`);
    if (x.r.overDays > 0) fails.push(`${x.nm} ${ACC_LABEL(x.acc)} 종목 수 한도 초과 ${x.r.overDays}일`);
  }
  // ② 매수 가능 조건(독립 재계산: 날짜 문자열로 원 종가·평가액 다시 찾음)
  for (const x of runs.filter((q) => q.buyable)) {
    let bad = 0;
    for (const b of x.r.buyLog) {
      const s = h.byCode.get(b.code) as S, i = rowOn(s, CAL[b.sigC]), kd = x.r.dates.indexOf(CAL[b.sigC]), v = kd >= 0 ? x.r.equity[kd] : x.acc;
      if (i < 0 || !(s.raw[i] <= SA_BUYABLE_FRAC * v + 1e-6)) bad++;
    }
    console.log(`[소액 점검 ②] ${x.nm}·${ACC_LABEL(x.acc)}: 신규 매수 ${x.r.buyLog.length}건 중 신호일 원 종가 > ${SA_BUYABLE_FRAC * 100}% × 신호일 평가액 위반 ${bad}건`);
    if (bad > 0) fails.push(`${x.nm} ${ACC_LABEL(x.acc)} 매수 가능 조건 위반 ${bad}건`);
  }
  // ③ 계좌 평가액 독립 재계산
  for (const x of runs) {
    let mxRel = 0;
    for (const sn of x.r.snaps) {
      const d = CAL[sn.c];
      let v = sn.cash;
      for (const q of sn.hold) { const s = h.byCode.get(q.code) as S; v += q.units * asOf(s, s.close, d); }
      mxRel = Math.max(mxRel, Math.abs(v / sn.equity - 1));
    }
    console.log(`[소액 점검 ③] ${x.nm}·${ACC_LABEL(x.acc)}·${x.lot ? "1주" : "정확"}: 보유 스냅샷 ${x.r.snaps.length}일 평가액 독립 재계산 최대 상대 오차 ${mxRel.toExponential(2)}`);
    if (!(mxRel <= 1e-9)) fails.push(`${x.nm} ${ACC_LABEL(x.acc)} 평가액 재계산 오차 ${mxRel}`);
  }
  // ④ 재현: 단독 U(정확·무제약)가 엔진 FIPS1 위성 단독과 같은 일수익을 내는지
  {
    const FULL: Win = { from: CAL[cS + 1], to: "9999-12-31" };
    const u = runs.find((x) => x.nm === "단독" && !x.lot) as (typeof runs)[number];
    const su = (h.st as (o: DR, w: Win) => { cagr: number; mdd: number })({ dates: u.r.dates, ret: u.r.ret }, FULL), se = (h.st as (o: DR, w: Win) => { cagr: number; mdd: number })(engineSat, FULL);
    const dC = Math.abs(su.cagr - se.cagr), dM = Math.abs(su.mdd - se.mdd);
    console.log(`[소액 점검 ④] 재현(성과 수준은 출력하지 않음): 단독 정확·무제약 ↔ 엔진 위성 단독 CAGR 차이 ${dC.toFixed(3)}%p(허용 0.10) · MDD 차이 ${dM.toFixed(3)}%p(허용 0.30) | 일수익 상관 ${corr({ dates: u.r.dates, ret: u.r.ret }, engineSat, FULL).toFixed(4)}`);
    if (dC > 0.10 || dM > 0.30) fails.push(`재현 실패: CAGR 차이 ${dC.toFixed(3)} · MDD 차이 ${dM.toFixed(3)}`);
  }
  // ⑤ 코어 구성(U, 코어 버전)이 엔진 코어 이벤트 구성과 월 체결일 기준 일치하는 비율
  {
    const u = runs.find((x) => x.nm === "코어" && !x.lot) as (typeof runs)[number];
    const ev = E.coreOf(SA_CORE_N, undefined, 1, {}).run.events;
    let same = 0, n = 0;
    for (const [k, set] of u.r.coreAtMonth) {
      let cur: string[] = []; for (const e of ev) { if (e.c <= k) cur = e.set; else break; }
      n++; if ([...cur].sort().join(",") === set) same++;
    }
    console.log(`[소액 점검 ⑤] 코어 구성 U ↔ 엔진 코어 이벤트: 월 체결일 ${n}개 중 일치 ${same}개 (${((same / n) * 100).toFixed(1)}%, 기준 ≥ 95%)`);
    if (same / n < 0.95) fails.push(`코어 구성 일치 ${((same / n) * 100).toFixed(1)}% < 95%`);
  }
  return fails;
}

export interface JIn { /** 실행 모드(1판 재현 제한용) */ mode: string; h: Harness; E: Eng; cS: number; FULL: Win; NW: readonly (readonly [string, Win])[]; engSat: SimRun; engCore: DR; fip1c: DR; fip1: DR; bh: DR }

/** 관문 J·정보용 측정(prereg §3~§5). 판정 문구와 표를 출력하고, 1,000만 원 필수 통과 결과를 돌려준다. */
export function smallAcctJ(inp: JIn): { ok: Record<string, boolean> } {
  const { h, E, cS, FULL, NW } = inp, st = h.st as (o: DR, w: Win) => { cagr: number; mdd: number };
  const ok: Record<string, boolean> = {};
  const eng: Record<string, DR> = { 단독: inp.engSat, 코어: inp.engCore };
  const sf = (r: { dates: string[]; ret: number[] }, w: Win) => st({ dates: r.dates, ret: r.ret }, w);
  for (const [nm, coreW] of [["단독", 0], ["코어", B5_CORE_W]] as const) {
    console.log(`\n=== 관문 J — ${nm} 버전(${nm === "단독" ? "FIPS1 539" : "FIPS1C 540"}; 소액 시뮬레이터, 시작 ${CAL0(h, cS + 1)}~${h.dataEnd}) ===`);
    const U = simSmallAcct(mkSaCtx(h, E, cS, coreW), { reproMode: inp.mode, account: SA_REQUIRED_ACCOUNT, lot: false, buyable: false, holdLimit: SA_MAX_STOCKS });
    const su = sf(U, FULL), seng = sf(eng[nm], FULL);
    console.log(`U(정확 비중·매수 가능 조건 미적용·한 계좌 시뮬레이터): CAGR ${f2(su.cagr)} / MDD ${f2(su.mdd)} | 엔진 A~H 버전(${nm === "단독" ? "월 재조정 위성" : "코어·위성 부계좌 합성, 이동 비용 0.25%"}) ${f2(seng.cagr)} / ${f2(seng.mdd)} | 평균 보유 ${(U.holdDaySum / U.holdDays).toFixed(2)}종목 · 연 회전율 ${(U.tradedSum / (U.dates.length / 252) * 100).toFixed(1)}% · 비용 합계 ${(U.costSum * 100).toFixed(2)}%`);
    console.log(`| 계좌 | 목표 비중 평균 오차 %p (≤${SA_J_MAX_AVG_ERR_PP}) | 0주 종목 월평균 (≤${SA_J_MAX_ZERO_PER_MONTH}) | 1주 단위 CAGR / MDD | 정확 비중(E_A) CAGR / MDD | CAGR 차이 %p (≥ −${SA_J_MAX_CAGR_GAP_PP}) | J | 코어 구성이 U와 다른 달 % | E_A − U CAGR / MDD %p | L_A − U CAGR / MDD %p | 평균 보유 | 연 회전율 % | 비용 합계 % |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|`);
    const rows: { acc: number; L: SaRun; E: SaRun }[] = [];
    for (const acc of SA_ACCOUNTS) {
      const L = simSmallAcct(mkSaCtx(h, E, cS, coreW), { reproMode: inp.mode, account: acc, lot: true, buyable: true, holdLimit: SA_MAX_STOCKS }), Ea = simSmallAcct(mkSaCtx(h, E, cS, coreW), { reproMode: inp.mode, account: acc, lot: false, buyable: true, holdLimit: SA_MAX_STOCKS });
      rows.push({ acc, L, E: Ea });
      const sl = sf(L, FULL), se = sf(Ea, FULL), err = L.errSum / L.errN, zero = L.zeroSum / L.zeroExecs, gap = sl.cagr - se.cagr;
      const pass = err <= SA_J_MAX_AVG_ERR_PP && zero <= SA_J_MAX_ZERO_PER_MONTH && gap >= -SA_J_MAX_CAGR_GAP_PP;
      if (acc === SA_REQUIRED_ACCOUNT) ok[nm] = pass;
      let diff = 0, nM = 0; for (const [k, set] of U.coreAtMonth) { nM++; if (Ea.coreAtMonth.get(k) !== set) diff++; }
      console.log(`| ${ACC_LABEL(acc)} | ${f2(err)} ${err <= SA_J_MAX_AVG_ERR_PP ? "O" : "X"} | ${f2(zero)} ${zero <= SA_J_MAX_ZERO_PER_MONTH ? "O" : "X"} | ${f2(sl.cagr)} / ${f2(sl.mdd)} | ${f2(se.cagr)} / ${f2(se.mdd)} | ${f2(gap)} ${gap >= -SA_J_MAX_CAGR_GAP_PP ? "O" : "X"} | **${pass ? "통과" : "불통과"}**${acc === SA_REQUIRED_ACCOUNT ? "(필수)" : "(보고)"} | ${coreW > 0 ? ((diff / nM) * 100).toFixed(1) : "-"} | ${f2(se.cagr - su.cagr)} / ${f2(se.mdd - su.mdd)} | ${f2(sl.cagr - su.cagr)} / ${f2(sl.mdd - su.mdd)} | ${(L.holdDaySum / L.holdDays).toFixed(2)} | ${(L.tradedSum / (L.dates.length / 252) * 100).toFixed(1)} | ${(L.costSum * 100).toFixed(2)} |`);
    }
    // 구간별 CAGR / MDD (1주 단위)
    console.log(`\n구간별 CAGR / MDD(1주 단위 L_A; 069500 원주가 ${NW.map(([n, w]) => `${n} ${f2(sf(inp.bh, w).cagr)}/${f2(sf(inp.bh, w).mdd)}`).join(" · ")})`);
    console.log(`| 계좌 | ${NW.map(([n]) => n).join(" | ")} | 연속 |\n|---|${NW.map(() => "---").join("|")}|---|`);
    for (const r of rows) console.log(`| ${ACC_LABEL(r.acc)} | ${NW.map(([, w]) => { const s = sf(r.L, w); return `${f2(s.cagr)} / ${f2(s.mdd)}`; }).join(" | ")} | ${(() => { const s = sf(r.L, FULL); return `${f2(s.cagr)} / ${f2(s.mdd)}`; })()} |`);
    // 연도별(FIP1C 32종목·엔진 소액판·금액별 1주 단위)
    const yf = yearly(inp.fip1c, FULL), ye = yearly(eng[nm], FULL), yu = yearly(U, FULL), yL = rows.map((r) => yearly(r.L, FULL)), yb = yearly(inp.bh, FULL);
    console.log(`\n연도별 수익률 %(정보용; 2011은 2011-02-01부터, 2026은 ${h.dataEnd}까지)`);
    console.log(`| 연도 | 069500 | FIP1C(32종목, 엔진) | ${nm === "단독" ? "FIP1(30종목, 엔진)" : "-"} | 소액판 엔진 | 소액판 U | ${SA_ACCOUNTS.map((a) => `1주 ${ACC_LABEL(a)}`).join(" | ")} |\n|---|---|---|---|---|---|${SA_ACCOUNTS.map(() => "---").join("|")}|`);
    const fip1y = yearly(inp.fip1, FULL);
    for (const y of [...yf.keys()].sort()) console.log(`| ${y} | ${f2(yb.get(y) as number)} | ${f2(yf.get(y) as number)} | ${nm === "단독" ? f2(fip1y.get(y) as number) : "-"} | ${f2(ye.get(y) as number)} | ${f2(yu.get(y) as number)} | ${yL.map((m) => f2(m.get(y) as number)).join(" | ")} |`);
    const fs = sf(inp.fip1c, FULL), fe = sf(eng[nm], FULL);
    console.log(`FIP1C(32종목) 연속 ${f2(fs.cagr)} / ${f2(fs.mdd)} 대비 소액판(엔진) ${f2(fe.cagr)} / ${f2(fe.mdd)} (차이 ${f2(fe.cagr - fs.cagr)}%p / ${f2(fe.mdd - fs.mdd)}%p) | 소액판(엔진)↔FIP1C 일간 상관 ${corr(eng[nm], inp.fip1c, FULL).toFixed(3)}, 소액판(엔진)↔FIP1(30종목 위성) 상관 ${corr(eng[nm], inp.fip1, FULL).toFixed(3)}, 소액판 U↔엔진 상관 ${corr(U, eng[nm], FULL).toFixed(4)}`);
  }
  // 체결가 괴리(소수점 매매 참고, fractional-kr.md §3): 삼성전자·SK하이닉스
  for (const code of ["005930", "000660"]) {
    const s = h.byCode.get(code) as S;
    let n = 0, gap = 0, intra = 0;
    for (let k = 1; k < s.dates.length; k++) {
      if (s.dates[k] < FULL.from || s.dates[k] > h.dataEnd) continue;
      const o = s.open[k], c0 = s.close[k - 1], c1 = s.close[k];
      if (!(o > 0 && c0 > 0 && c1 > 0)) continue;
      n++; gap += Math.abs(o / c0 - 1); intra += Math.abs(c1 / o - 1);
    }
    console.log(`체결가 괴리 ${code}: ${n}일 평균 |시가 ÷ 전일 종가 − 1| ${(gap / n * 100).toFixed(2)}% · 평균 |종가 ÷ 시가 − 1| ${(intra / n * 100).toFixed(2)}%`);
  }
  return { ok };
}
const CAL0 = (h: Harness, i: number): string => h.CAL[i];
