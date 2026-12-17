/**
 * [임시 연구 — 병합 금지, 정보용, 시험 번호 없음] 운영 FIP1C 가상 포트폴리오 계산(운영 lib/fip1cVirtual.ts 사본 ./fip1cVirtualSim)이
 * 연구 FIP1C 백테스트와 같은 기간에 얼마나 다른지, 그 차이가 1주 반올림·비용(슬리피지 근사)·코어 달 중간 교체로 설명되는지 확인한다(2026-12-17 사용자 지시).
 * research-batch5.ts only=fvirt(FIP1C 포워드 데이터 표준: correct=k200p17)에서 부른다. 외부 API 0, DB·Storage 쓰기 0.
 *
 * 입력은 fexec와 같다: 실제 시뮬레이션이 쓴 FIP1 목표표 + 코어 신호일 비중(줄 단위), 신호일 원 종가, 체결 = 다음 거래일 원 종가.
 * 분할·병합은 수정 종가 ÷ 원 종가 비율의 변화로 만든 조정 계수(운영의 applied 조정 + 가격 보정과 같은 역할).
 * 비교 장부 = 연구 FIP1C 일별 순수익(비용 포함)·069500 — 운영이 쓰는 포워드 장부와 같은 열 구조로 만들어 운영 compareMonths를 그대로 쓴다.
 * 슬리피지 두 가지: (a) 운영과 같이 모두 0.1%, (b) 연구와 같이 신호일 K200P 밖 종목 0.2%.
 */
import { B5_CORE_W } from "@/lib/batch5Config";
import { DQ_VANISH_HALT_DAYS, DQ_VANISH_MIN_CLOSE, DQ_VANISH_WINDOW_DAYS } from "@/lib/dataQualityConfig";
import { FLOW_TILT_ENDED_GRACE_DAYS } from "@/lib/foreignFlowTiltConfig";
import { FIP1_P0 } from "@/lib/fip1cForwardConfig";
import { FEE_PCT_PER_SIDE, SECURITIES_TAX_RATE_SCHEDULE } from "@/lib/transactionCostConfig";
import type { makeDs13Engine, Strat } from "@/lib/ds13Engine";
import { f2, type Harness, type S } from "./researchHarness";
import { compareMonths, simulateVirtual, summarizeVirtual, type ForwardLog, type VirtualEvent, type VirtualSignal } from "./fip1cVirtualSim";

type Engine = ReturnType<typeof makeDs13Engine>;
type FipP = typeof FIP1_P0;
type Windows = Parameters<Engine["fip1cOf"]>[1];

export interface VirtCtx { h: Harness; E: Engine; cS: number; W: Windows; nameOf: Map<string, string>; kAt: (d: string) => S[] }

/** 분석 설정(결과를 보기 전에 고정) */
const X = { capital: 100_000_000, slipLow: 0.001, slipHigh: 0.002, alertPp: 1, recentFrom: "2023-11-30", top: 8 };

const taxRate = (d: string): number => { let r = 0; for (const s of SECURITIES_TAX_RATE_SCHEDULE) if (s.effectiveFrom <= d) r = s.ratePct; return r; };

export function fip1cVirtualCheckRun(x: VirtCtx): void {
  const { h, E, cS, W, nameOf, kAt } = x;
  const { CAL, nCal } = h;
  const fc = E.fip1cOf(cS, W);
  const tg = new Map<number, Map<string, number>>();
  const wrapped: Strat<FipP> = { ...E.FIP1, targets: (c, held, P, m, sw) => { const t = E.FIP1.targets(c, held, P, m, sw); tg.set(c, new Map(t)); return t; } };
  const rec = E.runS(wrapped, FIP1_P0, cS, null, { lag: 1, detail: true });
  if (rec.dates.length !== fc.sat.dates.length || !rec.ret.every((v, i) => v === fc.sat.ret[i])) throw new Error("FVIRT: 기록용 재실행이 FIP1C 계산과 다르다 — 중단");
  const sigC = [...tg.keys()].filter((c) => c + 1 < nCal).sort((a, b) => a - b);
  const sigSet = new Set(sigC);
  const coreAt = new Map<number, [string, number][]>();
  E.simCore(2, { lag: 1, onDay: (c, V, held) => { if (sigSet.has(c)) coreAt.set(c, held.map(([code, v]) => [code, v / V] as [string, number])); } });
  const rawOn = (code: string, d: string): number | null => { const s = h.byCode.get(code); const i = s?.idx.get(d); return s && i !== undefined && s.raw[i] > 0 ? s.raw[i] : null; };
  const rawLe = (code: string, c: number): number | null => { for (let k = c; k >= Math.max(c - 10, 0); k--) { const v = rawOn(code, CAL[k]); if (v !== null) return v; } return null; };
  const signals: VirtualSignal[] = sigC.filter((c) => coreAt.has(c)).map((c) => ({
    signalDate: CAL[c], execDate: CAL[c + 1],
    rows: [
      ...[...(coreAt.get(c) ?? [])].sort((a, b) => b[1] - a[1]).map(([code, v]) => ({ code, name: nameOf.get(code) ?? code, weight: v * B5_CORE_W, close: rawLe(code, c) })),
      ...[...(tg.get(c) as Map<string, number>)].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([code, v]) => ({ code, name: nameOf.get(code) ?? code, weight: v * (1 - B5_CORE_W), close: rawLe(code, c) })),
    ],
  }));
  const run = fc.res.run;
  const first = signals[0].execDate, end = run.dates[run.dates.length - 1];
  const dates = CAL.slice(CAL.indexOf(first), CAL.indexOf(end) + 1);
  const codes = new Set(signals.flatMap((s) => s.rows.map((r) => r.code)));
  const events = new Map<string, VirtualEvent[]>();
  for (const code of codes) {
    const s = h.byCode.get(code);
    if (!s) continue;
    for (let i = 1; i < s.dates.length; i++) {
      if (s.dates[i] <= first || !(s.raw[i] > 0) || !(s.raw[i - 1] > 0)) continue;
      const r0 = s.close[i - 1] / s.raw[i - 1], r1 = s.close[i] / s.raw[i];
      if (Math.abs(r0 / r1 - 1) > 1e-6) events.set(code, [...(events.get(code) ?? []), { date: s.dates[i], factor: r0 / r1 }]);
    }
  }
  const log: ForwardLog = new Map();
  for (let i = 0; i < run.dates.length; i++) if (run.dates[i] >= first) log.set(run.dates[i], { fip1c: run.ret[i], b069500: (h.bhRet.get(run.dates[i]) ?? 0) * 100 });
  const k200 = new Map<string, Set<string>>();
  const inK = (code: string, sig: VirtualSignal): boolean => { let m = k200.get(sig.signalDate); if (!m) { m = new Set(kAt(sig.signalDate).map((s) => s.code)); k200.set(sig.signalDate, m); } return m.has(code); };
  const variants: [string, (code: string, sig: VirtualSignal) => number][] = [
    ["운영과 같음(슬리피지 모두 0.1%)", () => X.slipLow],
    ["연구 슬리피지(K200P 밖 0.2%)", (code, sig) => (inK(code, sig) ? X.slipLow : X.slipHigh)],
  ];
  console.log(`\n=== [FVIRT] 운영 가상 포트폴리오 계산 vs 연구 FIP1C 백테스트(정보용) | ${first}~${end} ${dates.length}거래일 · 체결 ${signals.length}회 · 시작 ${X.capital.toLocaleString("en-US")}원(복리) · 조정 계수 ${[...events.values()].reduce((a, l) => a + l.length, 0)}건 ===`);
  const stat = (from: string, to: string, vals: { date: string; total: number }[]): { cagr: number; mdd: number } => {
    const r = vals.filter((v) => v.date >= from && v.date <= to);
    const yrs = (Date.parse(r[r.length - 1].date) - Date.parse(r[0].date)) / (365.25 * 86_400_000);
    let pk = r[0].total, mdd = 0;
    for (const v of r) { pk = Math.max(pk, v.total); mdd = Math.max(mdd, 1 - v.total / pk); }
    return { cagr: ((r[r.length - 1].total / r[0].total) ** (1 / yrs) - 1) * 100, mdd: mdd * 100 };
  };
  let nav = 1;
  const resNav = dates.map((d) => { if (d !== first) nav *= 1 + (log.get(d)?.fip1c ?? 0) / 100; return { date: d, total: nav }; });
  const vanish = { graceDays: FLOW_TILT_ENDED_GRACE_DAYS, windowDays: DQ_VANISH_WINDOW_DAYS, haltDays: DQ_VANISH_HALT_DAYS, minClose: DQ_VANISH_MIN_CLOSE };
  for (const [label, slipOf] of variants) {
    const costs = { fee: FEE_PCT_PER_SIDE, slipOf, taxRate };
    const v = simulateVirtual({ dates, signals, closeOn: rawOn, events, capital: X.capital, costs, vanish });
    const sh = simulateVirtual({ dates, signals, closeOn: rawOn, events, capital: X.capital, costs, vanish, fractional: true });
    const months = compareMonths(v.days, sh.days, v.trades, log, X.alertPp);
    const sum = summarizeVirtual(v.days.map((d) => ({ date: d.date, total: d.total, bench: null })), X.capital);
    console.log(`\n--- ${label} ---`);
    for (const [nm, from] of [["전체", first], ["최근 3년", X.recentFrom]] as const) {
      const a = stat(from, end, v.days), b = stat(from, end, sh.days), r = stat(from, end, resNav);
      console.log(`${nm} ${from}~${end}: 연수익 가상 ${f2(a.cagr)}% · 소수 주 ${f2(b.cagr)}% · 연구 ${f2(r.cagr)}% | 차이 가상−연구 ${f2(a.cagr - r.cagr)}%p (반올림 ${f2(a.cagr - b.cagr)} + 그 밖 ${f2(b.cagr - r.cagr)}) | MDD 가상 ${f2(a.mdd)}% · 연구 ${f2(r.mdd)}%`);
    }
    const ms = months.filter((m) => m.month_end >= first);
    const sumOf = (f: (m: (typeof ms)[number]) => number, from = first): number => ms.filter((m) => m.month_end > from).reduce((a, m) => a + f(m), 0);
    const absAvg = (f: (m: (typeof ms)[number]) => number): number => ms.reduce((a, m) => a + Math.abs(f(m)), 0) / Math.max(ms.length, 1);
    console.log(`월 ${ms.length}개: 그달 차이 합 ${f2(sumOf((m) => m.decomposition.gap_pp))}%p = 반올림 ${f2(sumOf((m) => m.decomposition.rounding_pp))} + 그 밖 ${f2(sumOf((m) => m.decomposition.other_pp))} | 월 |차이| 평균 ${f2(absAvg((m) => m.decomposition.gap_pp))}%p(반올림 ${f2(absAvg((m) => m.decomposition.rounding_pp))}, 그 밖 ${f2(absAvg((m) => m.decomposition.other_pp))}) | 월 비용 평균 ${f2(ms.reduce((a, m) => a + m.decomposition.cost_pct, 0) / Math.max(ms.length, 1))}%`);
    console.log(`누적 차이 연환산(마지막 달 ${ms[ms.length - 1]?.month_end}): ${f2(ms[ms.length - 1]?.gap_ann_pp ?? NaN)}%p | |연환산| ≥ ${X.alertPp}%p였던 달 ${ms.filter((m) => m.alert).length}개 / ${ms.length} | 가상 누적 ${f2((sum?.cum ?? NaN) * 100)}%, MDD ${f2((sum?.mdd ?? NaN) * 100)}%`);
    const byYear = new Map<string, { g: number; r: number; o: number }>();
    for (const m of ms) { const y = m.month_end.slice(0, 4), e = byYear.get(y) ?? { g: 0, r: 0, o: 0 }; e.g += m.decomposition.gap_pp; e.r += m.decomposition.rounding_pp; e.o += m.decomposition.other_pp; byYear.set(y, e); }
    console.log(`연도별 그달 차이 합(%p, 차이 = 반올림 + 그 밖): ${[...byYear].map(([y, e]) => `${y} ${f2(e.g)}=${f2(e.r)}+${f2(e.o)}`).join(" · ")}`);
    const top = [...ms].sort((a, b) => Math.abs(b.decomposition.other_pp) - Math.abs(a.decomposition.other_pp)).slice(0, X.top);
    console.log(`"그 밖" 큰 달: ${top.map((m) => `${m.month_end} ${f2(m.decomposition.other_pp)}(반올림 ${f2(m.decomposition.rounding_pp)})`).join(" · ")}`);
    console.log(`소멸 처리 ${v.vanished.length}건(전액 손실 ${v.vanished.filter((x) => x.loss).length}) | 체결일 종가 없어 매매 못 한 경우 ${v.skipped.length}건${v.skipped.length ? `: ${v.skipped.slice(0, 6).map((s) => `${s.date} ${s.code}`).join(", ")}` : ""} | 매매 ${v.trades.length}건, 현금 부족으로 줄인 매수 ${v.trades.filter((t) => t.side === "buy" && t.qty < t.plannedQty).length}건 | 마지막 현금 비중 ${f2((v.days[v.days.length - 1].cash / v.days[v.days.length - 1].total) * 100)}%`);
  }
}
