/**
 * [임시 연구 — 병합 금지] 회차 21 관문 J 점검·측정(research-batch5 `sm21pre`·`sm21j`). 사전등록 docs/research/queue-small.md §3·§5.
 * 시뮬레이터는 lib/smallAcctSim2.ts, 기준값은 lib/smallAcctConfig.ts·lib/autoRound21Config.ts. 엔진 신호를 시뮬레이터에 연결하고 점검·보고 출력을 만든다(I/O 없음, 외부 호출 0).
 */
import type { makeDs13Engine } from "@/lib/ds13Engine";
import type { Harness, S, Win } from "@/scripts/researchHarness";
import type { SimEnv } from "@/lib/slotSim";
import { simSmallAcct2, type Sa2Ctx, type Sa2Opts, type Sa2Run } from "@/lib/smallAcctSim2";
import { SA_ACCOUNTS, SA_REQUIRED_ACCOUNT, SA_BUYABLE_FRAC, SA_MAX_STOCKS, SA_CORE_N, SA_J_MAX_AVG_ERR_PP, SA_J_MAX_ZERO_PER_MONTH, SA_J_MAX_CAGR_GAP_PP } from "@/lib/smallAcctConfig";
import { SM_REPRO_MIN_CORR, SM_REPRO_MAX_CAGR_PP, SM_REPRO_MAX_MDD_PP, type SmHyp } from "@/lib/autoRound21Config";
import { CS_SWAP_CONFIRM_DAYS, CS_RANK_DEPTH } from "@/lib/coreSatelliteConfig";
import { B5_CORE_W } from "@/lib/batch5Config";
import { LE_CANDS } from "@/lib/momentumEnsembleConfig";
import { LV_BAND } from "@/lib/le2VolTargetConfig";
import { L_SLIPPAGE } from "@/lib/megacapTrendConfig";
import { LS_COOLDOWN_DAYS } from "@/lib/megacapTrailingConfig";
import { OPN_MAX_GAP } from "@/lib/autoRound17Config";

type Eng = ReturnType<typeof makeDs13Engine>;
export interface DR { dates: string[]; ret: number[] }
const f2 = (x: number): string => (Number.isFinite(x) ? x.toFixed(2) : "NaN");
const ACC_LABEL = (a: number): string => `${a / 10000}만`;

/** rankedOf: 회차 22처럼 선택 규칙이 있는 위성 순위표(ok를 먼저 적용). 없으면 FIP1 순위표 그대로. */
export type RankedOf = (c: number, ok: (code: string) => boolean) => string[];
export function mkSa2Ctx(h: Harness, E: Eng, cS: number, hy: SmHyp, rankedOf?: RankedOf): Sa2Ctx {
  const me = new Set(E.monthEndIdx.filter((c) => c >= cS)), meSorted = [...E.monthEndIdx].sort((a, b) => a - b);
  const fipP = { n: hy.fip.n, keepRank: hy.fip.keepRank, a: hy.fip.a, minA: hy.fip.minA };
  const LE2 = LE_CANDS.LE2;
  return {
    CAL: h.CAL, nCal: h.CAL.length, cS, env: E.env(cS) as unknown as SimEnv,
    stockOf: (code) => h.byCode.get(code) as S | undefined,
    isMonthEnd: (c) => me.has(c),
    megaTop: (c) => E.megaAt(c, CS_RANK_DEPTH).list,
    mcapNear: (s, c) => E.mcapNear(s, c),
    pickKeep: (sorted, held, n, keepRank) => E.pickKeep(sorted, held, n, keepRank),
    slipOf: (code, c) => E.FIP1.slip(code, c, 1),
    vanishLoss: (code) => (E.FIP1.vanishLoss as (code: string) => boolean)(code),
    prevMonthEndRaw: (s, c) => {
      let lo = 0, hi = meSorted.length - 1, r = -1;
      while (lo <= hi) { const m = (lo + hi) >> 1; if (meSorted[m] < c) { r = m; lo = m + 1; } else hi = m - 1; }
      if (r < 0) return Number.NaN;
      const d = h.CAL[meSorted[r]];
      let a = 0, b = s.dates.length - 1, q = -1;
      while (a <= b) { const m = (a + b) >> 1; if (s.dates[m] <= d) { q = m; a = m + 1; } else b = m - 1; }
      return q < 0 ? Number.NaN : s.raw[q];
    },
    coreW: B5_CORE_W, nCore: SA_CORE_N, confirmDays: CS_SWAP_CONFIRM_DAYS,
    fip: { w: hy.wFip, n: hy.fip.n, keepRank: hy.fip.keepRank, stop: hy.fip.stop, ranked: (c, ok) => (rankedOf && ok ? rankedOf(c, ok) : E.fipList(c, fipP).map((x) => x.code)), slipOf: (code, c) => E.FIP1.slip(code, c, 1) },
    lv: hy.lv ? { w: hy.wLv, slots: hy.lv.slots, keepRank: hy.lv.keepRank, keepCap: LE2.keepCap, cooldown: LS_COOLDOWN_DAYS, band: LV_BAND, stop: hy.lv.stop, slip: L_SLIPPAGE, items: E.lvKit.items, rankOf: E.lvKit.rankOf, capRank: E.lvKit.capRank, mult: E.lvKit.mult } : undefined,
    openMaxGap: OPN_MAX_GAP,
  };
}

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
const rowLE = (s: S, d: string): number => { let lo = 0, hi = s.dates.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (s.dates[m] <= d) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
const rowOn = (s: S, d: string): number => { const r = rowLE(s, d); return r >= 0 && s.dates[r] === d ? r : -1; };

type StFn = (o: DR, w: Win) => { cagr: number; mdd: number };

/** 사전 점검(성과 수준은 출력하지 않는다): queue-small.md §5-7. 실패 사유 목록을 돌려준다. */
export function smallAcct2Pre(h: Harness, E: Eng, cS: number, hy: SmHyp, engRun: DR, rankedOf?: RankedOf, so: Pick<Sa2Opts, "coreMcap" | "coreSeats"> = {}): string[] {
  const fails: string[] = [], CAL = h.CAL, st = h.st as StFn;
  const hi = SA_REQUIRED_ACCOUNT, lo = SA_ACCOUNTS[0];
  const FULL: Win = { from: CAL[cS + 1], to: "9999-12-31" };
  const rnd = rng(20261221), days: number[] = [];
  for (let k = 0; k < 20; k++) days.push(cS + 1 + Math.floor(rnd() * (CAL.length - cS - 2)));
  const snapDays = new Set(days);
  const ctx = (): Sa2Ctx => mkSa2Ctx(h, E, cS, hy, rankedOf);
  const runs: { nm: string; acc: number; lot: boolean; buyable: boolean; frac: boolean; r: Sa2Run }[] = [];
  for (const acc of [lo, hi]) runs.push({ nm: "1주·매수가능", acc, lot: true, buyable: true, frac: false, r: simSmallAcct2(ctx(), { account: acc, lot: true, buyable: true, snapDays, holdLimit: SA_MAX_STOCKS, ...so }) });
  runs.push({ nm: "정확·무제약", acc: hi, lot: false, buyable: false, frac: false, r: simSmallAcct2(ctx(), { account: hi, lot: false, buyable: false, snapDays, holdLimit: SA_MAX_STOCKS, ...so }) });
  for (const acc of [lo, hi]) runs.push({ nm: "코어소수주", acc, lot: true, buyable: true, frac: true, r: simSmallAcct2(ctx(), { account: acc, lot: true, buyable: true, fracCore: true, snapDays, holdLimit: SA_MAX_STOCKS, ...so }) });
  // ① 현금·종목 수
  for (const x of runs) {
    const tol = -1e-6 * x.acc;
    console.log(`[소액2 점검 ①] ${hy.id}·${x.nm}·${ACC_LABEL(x.acc)}: 현금 최솟값 ≥ 0 ${x.r.minCash >= tol ? "O" : "X"} | 보유 종목 수 최댓값 ${x.r.maxHold}(한도 ${SA_MAX_STOCKS} + 거래정지 순연), 한도 초과 일수 ${x.r.overDays} | 코어 교체 체결 ${x.r.coreEvents}회, 체결 ${x.r.orders}건`);
    if (x.r.minCash < tol) fails.push(`${hy.id} ${x.nm} ${ACC_LABEL(x.acc)} 현금 음수`);
    if (x.r.overDays > 0) fails.push(`${hy.id} ${x.nm} ${ACC_LABEL(x.acc)} 종목 수 한도 초과 ${x.r.overDays}일`);
  }
  // ② 매수 가능 조건(독립 재계산; 소수 주 코어는 제외)
  for (const x of runs.filter((q) => q.buyable)) {
    let bad = 0, n = 0;
    for (const b of x.r.buyLog) {
      if (x.frac && b.role === "core") continue;
      n++;
      const s = h.byCode.get(b.code) as S, i = rowOn(s, CAL[b.sigC]);
      if (i < 0 || !(s.raw[i] <= SA_BUYABLE_FRAC * b.vSig + 1e-6)) bad++;
    }
    console.log(`[소액2 점검 ②] ${hy.id}·${x.nm}·${ACC_LABEL(x.acc)}: 신규 매수 ${n}건 중 신호일 원 종가 > ${SA_BUYABLE_FRAC * 100}% × 신호일 평가액 위반 ${bad}건`);
    if (bad > 0) fails.push(`${hy.id} ${x.nm} ${ACC_LABEL(x.acc)} 매수 가능 조건 위반 ${bad}건`);
  }
  // ③ 평가액·주수 독립 재계산
  for (const x of runs) {
    let mxRel = 0, nonInt = 0, nChk = 0;
    for (const sn of x.r.snaps) {
      const d = CAL[sn.c];
      let v = sn.cash;
      for (const q of sn.hold) {
        const s = h.byCode.get(q.code) as S, r = rowLE(s, d);
        v += q.units * s.close[r];
        if (x.lot && !(x.frac && q.role === "core")) { const sh = (q.units * s.close[r]) / s.raw[r]; nChk++; if (Math.abs(sh - Math.round(sh)) > 1e-6 * Math.max(1, sh)) nonInt++; }
      }
      mxRel = Math.max(mxRel, Math.abs(v / sn.equity - 1));
    }
    console.log(`[소액2 점검 ③] ${hy.id}·${x.nm}·${ACC_LABEL(x.acc)}: 스냅샷 ${x.r.snaps.length}일 평가액 독립 재계산 최대 상대 오차 ${mxRel.toExponential(2)}${x.lot ? ` | 1주 단위 보유 ${nChk}건 중 정수 아님 ${nonInt}건` : ""}`);
    if (!(mxRel <= 1e-9)) fails.push(`${hy.id} ${x.nm} ${ACC_LABEL(x.acc)} 평가액 재계산 오차 ${mxRel}`);
    if (nonInt > 0) fails.push(`${hy.id} ${x.nm} ${ACC_LABEL(x.acc)} 비정수 주수 ${nonInt}건`);
  }
  // ④ 엔진 재현(정확·무제약, 허용 오차)
  {
    const u = runs.find((q) => q.nm === "정확·무제약") as (typeof runs)[number];
    const su = st({ dates: u.r.dates, ret: u.r.ret }, FULL), se = st(engRun, FULL), cr = corr({ dates: u.r.dates, ret: u.r.ret }, engRun, FULL);
    const dC = Math.abs(su.cagr - se.cagr), dM = Math.abs(su.mdd - se.mdd);
    console.log(`[소액2 점검 ④] ${hy.id} 재현(성과 수준은 출력하지 않음): 정확·무제약 ↔ 엔진 A~H 합성 CAGR 차이 ${dC.toFixed(3)}%p(허용 ${SM_REPRO_MAX_CAGR_PP}) · MDD 차이 ${dM.toFixed(3)}%p(허용 ${SM_REPRO_MAX_MDD_PP}) | 일수익 상관 ${cr.toFixed(4)}(하한 ${SM_REPRO_MIN_CORR})`);
    if (dC > SM_REPRO_MAX_CAGR_PP || dM > SM_REPRO_MAX_MDD_PP || cr < SM_REPRO_MIN_CORR) fails.push(`${hy.id} 재현 실패: CAGR 차이 ${dC.toFixed(3)} · MDD 차이 ${dM.toFixed(3)} · 상관 ${cr.toFixed(4)}`);
  }
  // ⑤ 코어 구성(정확·무제약) ↔ 엔진 코어 이벤트 구성
  {
    const u = runs.find((q) => q.nm === "정확·무제약") as (typeof runs)[number];
    const ev = E.coreOf(SA_CORE_N, undefined, 1, {}).run.events;
    let same = 0, n = 0;
    for (const [k, set] of u.r.coreAtMonth) {
      let cur: string[] = []; for (const e of ev) { if (e.c <= k) cur = e.set; else break; }
      n++; if ([...cur].sort().join(",") === set) same++;
    }
    console.log(`[소액2 점검 ⑤] ${hy.id} 코어 구성 ↔ 엔진 코어 이벤트: 월 체결일 ${n}개 중 일치 ${same}개 (${((same / n) * 100).toFixed(1)}%, 기준 ≥ 95%)`);
    if (same / n < 0.95) fails.push(`${hy.id} 코어 구성 일치 ${((same / n) * 100).toFixed(1)}% < 95%`);
  }
  // ⑥ 코어 소수 주 체결가 독립 재계산(무작위 10건)
  {
    const x = runs.find((q) => q.frac && q.acc === hi) as (typeof runs)[number];
    const fl = x.r.fracFills, pick = rng(20261222);
    let bad = 0, n = 0, openN = 0;
    for (let k = 0; k < Math.min(10, fl.length); k++) {
      const f = fl[Math.floor(pick() * fl.length)], s = h.byCode.get(f.code) as S, i = rowOn(s, CAL[f.c]);
      if (i < 0) { bad++; continue; }
      const op = (s as S & { open?: Float64Array }).open?.[i], pc = i > 0 ? s.close[i - 1] : Number.NaN;
      const useOpen = op !== undefined && op > 0 && !(pc > 0 && Math.abs(op / pc - 1) > OPN_MAX_GAP);
      const want = useOpen ? op : s.close[i];
      n++; if (useOpen) openN++;
      if (!(Math.abs(f.adjPx / want - 1) < 1e-12)) bad++;
    }
    console.log(`[소액2 점검 ⑥] ${hy.id} 코어 소수 주 체결(1,000만) ${fl.length}건 중 무작위 ${n}건 체결가 독립 재계산: 불일치 ${bad}건(시가 체결 ${openN}건)`);
    if (bad > 0 || fl.length === 0) fails.push(`${hy.id} 코어 소수 주 체결가 불일치 ${bad}건 / 체결 ${fl.length}건`);
  }
  return fails;
}

export interface J2In { h: Harness; E: Eng; cS: number; FULL: Win; NW: readonly (readonly [string, Win])[]; hy: SmHyp; engRun: DR; info: { nm: string; run: DR }[]; bh: DR; engStops: { fip: number; lv: number }; rankedOf?: RankedOf; /** 시뮬레이터 옵션(기본 = 고친 버전 coreMcap "signal"; 회차 21~28 재현만 "event"를 명시) */ simOpts?: Pick<Sa2Opts, "coreMcap" | "coreSeats"> }

/** 관문 J·정보용 측정(queue-small.md §3·§6). 표를 출력하고 1,000만 원 필수(①) 통과 여부를 돌려준다. */
export function smallAcct2J(inp: J2In): { ok1: boolean; ok2: boolean } {
  const so = inp.simOpts ?? {};
  const { h, E, cS, FULL, hy } = inp, st = h.st as StFn, CAL = h.CAL;
  const sf = (r: { dates: string[]; ret: number[] }, w: Win) => st({ dates: r.dates, ret: r.ret }, w);
  const ctx = (): Sa2Ctx => mkSa2Ctx(h, E, cS, hy, inp.rankedOf);
  const yrs = (r: Sa2Run): number => r.dates.length / 252;
  console.log(`\n=== 관문 J — ${hy.id}(${hy.trial}; 소액 시뮬레이터 2판, 시작 ${CAL[cS + 1]}~${h.dataEnd}) ===`);
  const U = simSmallAcct2(ctx(), { account: SA_REQUIRED_ACCOUNT, lot: false, buyable: false, holdLimit: SA_MAX_STOCKS, ...so });
  const su = sf(U, FULL), seng = sf(inp.engRun, FULL);
  console.log(`U(정확 비중·매수 가능 조건 미적용·한 계좌): CAGR ${f2(su.cagr)} / MDD ${f2(su.mdd)} | 엔진 A~H ${f2(seng.cagr)} / ${f2(seng.mdd)}(부계좌 합성, 이동 비용 0.25%) | 평균 보유 ${(U.holdDaySum / U.holdDays).toFixed(2)}종목 · 연 회전율 ${((U.tradedSum / yrs(U)) * 100).toFixed(1)}% · 월 주문 ${(U.orders / (yrs(U) * 12)).toFixed(1)}건 · 손절 FIP ${U.stopsFip}·LV ${U.stopsLv}건`);
  let ok1 = false, ok2 = false;
  const rows: { acc: number; L: Sa2Run; Ea: Sa2Run; F: Sa2Run; X: Sa2Run; Fc: Sa2Run }[] = [];
  const head = `| 계좌 | 오차 %p (≤${SA_J_MAX_AVG_ERR_PP}) | 0주 월평균 (≤${SA_J_MAX_ZERO_PER_MONTH}) | CAGR / MDD | 비교 기준 CAGR / MDD | CAGR 차이 %p (≥ −${SA_J_MAX_CAGR_GAP_PP}) | J | 월 주문 | 연 회전율 % | 손절 FIP / LV | 평균 보유 | 비용 합계 % | 코어 구성이 U와 다른 달 % |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|`;
  for (const acc of SA_ACCOUNTS) rows.push({
    acc,
    L: simSmallAcct2(ctx(), { account: acc, lot: true, buyable: true, holdLimit: SA_MAX_STOCKS, ...so }),
    Ea: simSmallAcct2(ctx(), { account: acc, lot: false, buyable: true, holdLimit: SA_MAX_STOCKS, ...so }),
    F: simSmallAcct2(ctx(), { account: acc, lot: true, buyable: true, fracCore: true, holdLimit: SA_MAX_STOCKS, ...so }),
    X: simSmallAcct2(ctx(), { account: acc, lot: false, buyable: true, coreFree: true, holdLimit: SA_MAX_STOCKS, ...so }),
    Fc: simSmallAcct2(ctx(), { account: acc, lot: true, buyable: true, fracCore: true, fracClose: true, holdLimit: SA_MAX_STOCKS, ...so }),
  });
  const line = (acc: number, r: Sa2Run, ref: Sa2Run, req: boolean): { text: string; pass: boolean } => {
    const sl = sf(r, FULL), se = sf(ref, FULL), err = r.errSum / r.errN, zero = r.zeroSum / r.zeroExecs, gap = sl.cagr - se.cagr;
    const pass = err <= SA_J_MAX_AVG_ERR_PP && zero <= SA_J_MAX_ZERO_PER_MONTH && gap >= -SA_J_MAX_CAGR_GAP_PP;
    let diff = 0, nM = 0; for (const [k, set] of U.coreAtMonth) { nM++; if (r.coreAtMonth.get(k) !== set) diff++; }
    return { pass, text: `| ${ACC_LABEL(acc)} | ${f2(err)} ${err <= SA_J_MAX_AVG_ERR_PP ? "O" : "X"} | ${f2(zero)} ${zero <= SA_J_MAX_ZERO_PER_MONTH ? "O" : "X"} | ${f2(sl.cagr)} / ${f2(sl.mdd)} | ${f2(se.cagr)} / ${f2(se.mdd)} | ${f2(gap)} ${gap >= -SA_J_MAX_CAGR_GAP_PP ? "O" : "X"} | **${pass ? "통과" : "불통과"}**${req ? "(필수)" : "(보고)"} | ${(r.orders / (yrs(r) * 12)).toFixed(1)} | ${((r.tradedSum / yrs(r)) * 100).toFixed(1)} | ${r.stopsFip} / ${r.stopsLv} | ${(r.holdDaySum / r.holdDays).toFixed(2)} | ${(r.costSum * 100).toFixed(2)} | ${((diff / nM) * 100).toFixed(1)} |` };
  };
  console.log(`\n[J ①] 1주 단위(코어·FIP·LV 모두 1주, 매수 가능 조건 적용) vs 정확 비중(같은 금액·같은 매수 가능 조건)\n${head}`);
  for (const r of rows) { const x = line(r.acc, r.L, r.Ea, r.acc === SA_REQUIRED_ACCOUNT); if (r.acc === SA_REQUIRED_ACCOUNT) ok1 = x.pass; console.log(x.text); }
  console.log(`\n[J ②] 코어만 소수 주(체결일 시가 체결·매수 가능 조건 미적용·전월 말 종가 ≥ 1만 원), 위성은 1주 단위 vs 기준 "모든 슬리브 정확 비중·코어 매수 가능 조건 미적용·종가 체결"\n${head}`);
  for (const r of rows) { const x = line(r.acc, r.F, r.X, false); if (r.acc === SA_REQUIRED_ACCOUNT) ok2 = x.pass; console.log(x.text); }
  console.log(`\n[정보] 코어 소수 주 시가 체결 효과만(같은 금액, 시가 체결 − 종가 체결 CAGR / MDD %p)과 정확 비중 기준 간 차이`);
  console.log(`| 계좌 | 시가 체결 − 종가 체결 | 코어 소수 주(종가 체결) − 정확 비중 기준 | 정확 비중 기준(코어 무제약) − 매수 가능 정확 비중 |\n|---|---|---|---|`);
  for (const r of rows) { const a = sf(r.F, FULL), b = sf(r.Fc, FULL), c = sf(r.X, FULL), d = sf(r.Ea, FULL); console.log(`| ${ACC_LABEL(r.acc)} | ${f2(a.cagr - b.cagr)} / ${f2(a.mdd - b.mdd)} | ${f2(b.cagr - c.cagr)} / ${f2(b.mdd - c.mdd)} | ${f2(c.cagr - d.cagr)} / ${f2(c.mdd - d.mdd)} |`); }
  console.log(`\n구간별 CAGR / MDD(1주 단위 ① · 코어 소수 주 ②; 069500 원주가 ${inp.NW.map(([n, w]) => `${n} ${f2(sf(inp.bh, w).cagr)}/${f2(sf(inp.bh, w).mdd)}`).join(" · ")})`);
  console.log(`| 계좌 | 방식 | ${inp.NW.map(([n]) => n).join(" | ")} | 연속 |\n|---|---|${inp.NW.map(() => "---").join("|")}|---|`);
  for (const r of rows) for (const [nm, run] of [["①", r.L], ["②", r.F]] as const) console.log(`| ${ACC_LABEL(r.acc)} | ${nm} | ${inp.NW.map(([, w]) => { const s = sf(run, w); return `${f2(s.cagr)} / ${f2(s.mdd)}`; }).join(" | ")} | ${(() => { const s = sf(run, FULL); return `${f2(s.cagr)} / ${f2(s.mdd)}`; })()} |`);
  console.log(`\n[정보] 엔진 값 비교(같은 시작일 ${CAL[cS + 1]}~, 엔진 A~H 합성; 연속 CAGR / MDD, 연 회전율 % = 엔진 turn 합 ÷ 연수)`);
  console.log(`| 전략 | CAGR / MDD | 연 회전율 % | ${hy.id}와 일간 상관 |\n|---|---|---|---|`);
  const turnOf = (r: DR & { turn?: { d: string; v: number }[] }): string => { if (!r.turn) return "-"; const v = r.turn.filter((t) => t.d >= FULL.from && t.d <= h.dataEnd).reduce((a, t) => a + t.v, 0); return ((v / (r.dates.filter((d) => d >= FULL.from).length / 252)) * 100).toFixed(1); };
  for (const x of [{ nm: hy.id, run: inp.engRun }, ...inp.info]) { const s = sf(x.run, FULL); console.log(`| ${x.nm} | ${f2(s.cagr)} / ${f2(s.mdd)} | ${turnOf(x.run as DR & { turn?: { d: string; v: number }[] })} | ${x.nm === hy.id ? "1" : corr(x.run, inp.engRun, FULL).toFixed(3)} |`); }
  console.log(`손절 발동 횟수: 엔진 A~H FIP 슬리브 ${inp.engStops.fip}건 · LV 슬리브 ${inp.engStops.lv}건(2011-02-01~${h.dataEnd}) | 시뮬레이터 1,000만 원 1주 단위 FIP ${rows[3].L.stopsFip}건 · LV ${rows[3].L.stopsLv}건`);
  // 체결가 괴리(소수점 매매 참고): 삼성전자·SK하이닉스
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
  return { ok1, ok2 };
}
