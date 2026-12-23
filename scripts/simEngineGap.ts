/**
 * [임시 연구 — 병합 금지] 소액 시뮬레이터 ↔ 엔진 CAGR 차이 분해(docs/research/sim-engine-gap.md §2, 순서·항목은 실행 전에 고정).
 * 차이(%p)만 출력하고 CAGR·MDD 값은 출력하지 않는다. I/O 없음, 외부 호출 0.
 */
import { makeDs13Engine, type Strat } from "@/lib/ds13Engine";
import type { Harness } from "@/scripts/researchHarness";
import type { SimEnv, SimRun } from "@/lib/slotSim";
import { rebalSim } from "@/lib/rebalSim";
import { simSmallAcct2, type Sa2Ctx, type Sa2Opts } from "@/lib/smallAcctSim2";
import { SA_REQUIRED_ACCOUNT, SA_MAX_STOCKS } from "@/lib/smallAcctConfig";
import { B5_CORE_W } from "@/lib/batch5Config";
import { CS_MOVE_COST } from "@/lib/coreSatelliteConfig";

type Eng = ReturnType<typeof makeDs13Engine>;
interface Ser { dates: string[]; ret: number[] }
interface Cost { stockBuyMult: number; sellRate: (d: string) => number; baseSlip: number; slip: boolean }

export function simEngineGap<P>(x: { h: Harness; E: Eng; k200p: Parameters<typeof makeDs13Engine>[1]; cS: number; from: string; sigSet: ReadonlySet<string>; id: string; def: Strat<P>; P: P; ctx: () => Sa2Ctx; engRun: SimRun }): void {
  const { h, E, cS, from, sigSet, id, def, P } = x;
  const env0 = E.env(cS) as unknown as SimEnv, base = env0.baseSlip;
  const cagr = (r: Ser): number => h.st({ dates: r.dates, ret: r.ret }, { from, to: "9999-12-31" }).cagr;
  const full: Cost = { stockBuyMult: h.stockBuyMult, sellRate: h.sellRate, baseSlip: base, slip: true };
  const noFee: Cost = { stockBuyMult: 1 + base, sellRate: () => base, baseSlip: base, slip: true };
  const free: Cost = { stockBuyMult: 1, sellRate: () => 0, baseSlip: 0, slip: false };
  // ---- 엔진 하위 계좌(비용만 바꾼 것) ----
  const parts = (k: Cost): { core: Ser; sat: Ser } => {
    const E2 = k === full ? E : makeDs13Engine({ ...h, stockBuyMult: k.stockBuyMult, sellRate: k.sellRate }, x.k200p);
    const core = E.sliceSl(E2.coreOf(2, undefined, 1, {}).sl, from);
    const sd = new Set(def.signalDays.filter((c) => c >= cS));
    const sat = rebalSim({ ...env0, stockBuyMult: k.stockBuyMult, sellRate: k.sellRate, baseSlip: k.baseSlip }, { slipOf: (code, c) => (k.slip ? def.slip(code, c, 1) : 0), vanish: def.vanish, vanishLoss: def.vanishLoss }, {
      isSignal: (c) => sd.has(c), targetsAt: (c, held) => def.targets(c, held, P, 1, def.isSwap(c)), stockOf: (code) => h.byCode.get(code),
    }, { lag: 1, detail: true });
    return { core, sat };
  };
  /** combineN과 같은 합성. sameDay = 옮길 금액을 체결일 종가로 정함, day1Zero = 코어 첫날 수익률 0. */
  const combine = (p: { core: Ser; sat: Ser }, rate: number, o: { sameDay?: boolean; day1Zero?: boolean } = {}): Ser => {
    if (p.core.dates.length !== p.sat.dates.length || p.core.dates.some((d, i) => d !== p.sat.dates[i])) throw new Error("날짜 축이 다르다");
    const w = [B5_CORE_W, 1 - B5_CORE_W], s = [...w], ret: number[] = [];
    let pend: number[] | null = null;
    for (let i = 0; i < p.core.dates.length; i++) {
      const V0 = s[0] + s[1];
      s[0] *= 1 + (i === 0 && o.day1Zero ? 0 : p.core.ret[i]) / 100;
      s[1] *= 1 + p.sat.ret[i] / 100;
      if (pend) {
        const V1 = s[0] + s[1], mv = o.sameDay ? [w[0] * V1 - s[0], w[1] * V1 - s[1]] : pend;
        for (let j = 0; j < 2; j++) { s[j] += mv[j]; if (mv[j] > 0) s[j] -= rate * mv[j]; }
      }
      const V = s[0] + s[1];
      ret.push((V / V0 - 1) * 100);
      pend = sigSet.has(p.core.dates[i]) ? [w[0] * V - s[0], w[1] * V - s[1]] : null;
    }
    return { dates: p.core.dates, ret };
  };
  // ---- 시뮬레이터(정확 비중·매수 가능 조건 미적용) ----
  const sim = (k: Cost, coreMcap: Sa2Opts["coreMcap"], only?: "core" | "sat"): Ser => {
    const c0 = x.ctx(), fip = c0.fip as NonNullable<Sa2Ctx["fip"]>;
    const ctx: Sa2Ctx = {
      ...c0, env: { ...c0.env, stockBuyMult: k.stockBuyMult, sellRate: k.sellRate, baseSlip: k.baseSlip },
      slipOf: k.slip ? c0.slipOf : () => 0, coreW: only === "core" ? 1 : only === "sat" ? 0 : c0.coreW,
      // 코어만 돌릴 때도 월 체결(첫 매수 포함)이 있어야 하므로 위성 몫을 0으로 두고 월 신호는 유지한다.
      fip: { ...fip, slipOf: k.slip ? fip.slipOf : () => 0, w: only === "core" ? 0 : only === "sat" ? 1 : fip.w },
    };
    const r = simSmallAcct2(ctx, { account: SA_REQUIRED_ACCOUNT, lot: false, buyable: false, holdLimit: SA_MAX_STOCKS, coreMcap, coreSeats: "held" });
    return { dates: r.dates, ret: r.ret };
  };
  const maxDev = (a: number[], b: number[]): number => (a.length === b.length ? Math.max(...a.map((v, i) => Math.abs(v - b[i]))) : Number.POSITIVE_INFINITY);

  const pFull = parts(full), pNoFee = parts(noFee), pFree = parts(free);
  const eFull = combine(pFull, CS_MOVE_COST);
  const satSl = (r: Ser) => ({ dates: r.dates, ret: r.ret, costFrac: r.ret.map(() => 0), nPos: r.ret.map(() => 0), inv: r.ret.map(() => 0), turn: r.ret.map(() => 0), wMax: r.ret.map(() => Number.NaN) });
  const ref = E.combineN([satSl(pFull.core), satSl(pFull.sat)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run;
  const d1 = maxDev(eFull.ret, ref.ret), d2 = maxDev(eFull.ret, x.engRun.ret);
  const D: { nm: string; d: number }[] = [
    { nm: "시작", d: cagr(sim(full, "event")) - cagr(eFull) },
    { nm: "1 수수료·세금", d: cagr(sim(noFee, "event")) - cagr(combine(pNoFee, CS_MOVE_COST)) },
    { nm: "2 슬리피지", d: cagr(sim(free, "event")) - cagr(combine(pFree, CS_MOVE_COST)) },
    { nm: "3 이동 비용 근사(엔진 0.25%)", d: cagr(sim(free, "event")) - cagr(combine(pFree, 0)) },
    { nm: "4a 리밸런스: 코어 안 비중 기준 시점", d: cagr(sim(free, "signal")) - cagr(combine(pFree, 0)) },
    { nm: "4b 리밸런스: 월 체결 때 코어 안 조정", d: cagr(sim(free, "drift")) - cagr(combine(pFree, 0)) },
    { nm: "5a 체결일: 옮길 금액을 정하는 날", d: cagr(sim(free, "drift")) - cagr(combine(pFree, 0, { sameDay: true })) },
    { nm: "5b 체결일: 첫날 코어", d: cagr(sim(free, "drift")) - cagr(combine(pFree, 0, { sameDay: true, day1Zero: true })) },
  ];
  const sep = combine({ core: sim(free, "drift", "core"), sat: sim(free, "drift", "sat") }, 0, { sameDay: true });
  D.push({ nm: "6 현금 처리(한 계좌 → 분리)", d: cagr(sep) - cagr(combine(pFree, 0, { sameDay: true, day1Zero: true })) });
  console.log(`\n=== ${id}: CAGR 차이(시뮬레이터 − 엔진) 분해, %p ===\n| 항목 | 크기(바꾸기 전 − 뒤) | 바꾼 뒤 남은 차이 |\n|---|---|---|\n| 전체 차이 | ${D[0].d.toFixed(3)} | |`);
  let sum = 0;
  for (let i = 1; i < D.length; i++) { const v = D[i - 1].d - D[i].d; sum += v; console.log(`| ${D[i].nm} | ${v.toFixed(3)} | ${D[i].d.toFixed(3)} |`); }
  const rest = D[D.length - 1].d;
  console.log(`| 7 설명 안 된 나머지 | ${rest.toFixed(3)} | |\n확인: 항목 합 + 나머지 − 전체 = ${(sum + rest - D[0].d).toExponential(2)} | 합성 함수 ↔ combineN 일간 최대 차이 ${d1.toExponential(2)} | 엔진 재구성 ↔ 시험 경로 일간 최대 차이 ${d2.toExponential(2)}`);
  if (!(d1 <= 1e-12) || !(d2 <= 1e-10)) throw new Error(`${id} 분해 확인 실패(합성 ${d1}, 시험 경로 ${d2}) — 분해를 쓰지 않는다`);
}
