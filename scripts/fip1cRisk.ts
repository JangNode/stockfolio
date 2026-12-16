/**
 * [임시 연구 — 병합 금지, 정보용, 시험 번호 없음] FIP1C 위험 분석과 이탈 규칙 초안(2026-12-16 사용자 지시, docs/research/fip1c-risk.md).
 * research-batch5.ts only=frisk(FIP1C 포워드 데이터 표준: correct=k200p17, zero 없음)에서 부른다. 외부 API 0, DB·Storage 쓰기 0.
 *
 * 분석 설정은 결과를 보기 전에 이 파일로 고정한다(아래 X). 특히 부트스트랩의 기본 블록 길이(63거래일)·경로 수·시드와
 * 이탈 규칙 1의 기준 분위(1년 초과 수익 하위 5%), 규칙 2의 기준(백테스트 MDD + 10%p)은 실행 전에 정했다.
 *
 * 1. 스트레스: 삼성전자·SK하이닉스가 함께 −30%·−50% 떨어질 때 계좌 손실.
 *    - 직접 손실 = 두 종목 계좌 비중 × 하락률.
 *    - 나머지 종목 동반 하락 = Σ(나머지 종목 비중 × 그 종목의 "두 종목 평균 수익" 대비 월간 베타) × 하락률.
 *      베타는 최근 36개월(데이터 끝 2026-10-26 기준) 월간 수익으로 추정한다.
 *    - 비중: (a) 운영 카드 2026-11-30 신호(체결 2026-12-01) 32줄, (b) 시뮬레이션 마지막 신호일 목표.
 *    - 069500: 같은 기간 월간 수익을 두 종목 평균 수익에 회귀한 베타 × 하락률(069500 안의 두 종목 비중 변화가 섞인 근사).
 * 2. 과거 최악 1·3·6·12개월(21·63·126·252거래일) 구간: FIP1C 백테스트 일별 순수익(비용 포함)에서 굴린 구간 수익의 최솟값과 그 구간의 069500.
 * 3. 2008년형 하락: 069500(DB 원주가, 2008-01-02~) 2008년 일별 경로에 FIP1C의 069500 대비 일간 베타를 곱한 근사 경로(알파 0).
 *    베타는 2011-02-01~2026-10-26 일별 전체·069500 하락일만·월간 세 가지로 보고, 가장 큰 값을 보수 기준으로 함께 적는다.
 * 4. 기대 범위: 백테스트 일별 (FIP1C, 069500) 수익 쌍을 같은 블록으로 함께 뽑는 이동 블록 부트스트랩.
 *    1·3·5년(252·756·1,260거래일) 뒤 누적 초과 수익(FIP1C − 069500, %p)·연환산 차이(%p)의 중앙값·하위 5%·25%.
 *    기본 블록 63거래일, 민감도 21·126거래일. 참고로 일별 초과의 평균을 뺀 "초과 0" 부트스트랩도 같이 적는다.
 * 5. 이탈 규칙 초안의 숫자: 규칙 1 = 기본 부트스트랩 1년 누적 초과의 하위 5%, 규칙 2 = 백테스트 MDD(포워드 표준 연속) + 10%p.
 */
import { FIP1_P0, FIP1CF_REC_FULL } from "@/lib/fip1cForwardConfig";
import { B5_CORE_W } from "@/lib/batch5Config";
import type { makeDs13Engine, Strat } from "@/lib/ds13Engine";
import { f2, mulberry32, type Harness, type S } from "./researchHarness";

type Engine = ReturnType<typeof makeDs13Engine>;
type FipP = typeof FIP1_P0;
type Windows = Parameters<Engine["fip1cOf"]>[1];

const SS = "005930", HX = "000660";

/** 분석 설정(결과를 보기 전에 고정). */
const X = {
  shocks: [-0.3, -0.5],
  betaMonths: 36,
  worstDays: [21, 63, 126, 252],
  y2008: { from: "2008-01-02", to: "2008-12-30" },
  boot: { block: 63, sens: [21, 126], paths: 10_000, seed: 20261216, horizons: [252, 756, 1260] },
  /** 규칙 2: 백테스트 MDD에 더하는 폭(%p, 사용자 지정) */
  mddAddPp: 10,
  /** 운영 카드 2026-11-30 신호(체결 2026-12-01) 계좌 대비 목표 비중 — 같은 종목의 코어·FIP1 줄을 더한 값(app /api/strategies/fip1c 응답). */
  ops1130: [
    [SS, 0.2437], [HX, 0.1963], ["402340", 0.02], ["034730", 0.02], ["009150", 0.02], ["086790", 0.02], ["000500", 0.02], ["180640", 0.02],
    ["008930", 0.02], ["033780", 0.02], ["271560", 0.02], ["281820", 0.02], ["018260", 0.02], ["021240", 0.02], ["012750", 0.02], ["032830", 0.02],
    ["111770", 0.02], ["000240", 0.02], ["047040", 0.02], ["000990", 0.02], ["000810", 0.02], ["028050", 0.02], ["030200", 0.02], ["001120", 0.02],
    ["009970", 0.02], ["014680", 0.02], ["278470", 0.02], ["085620", 0.02], ["003690", 0.02], ["000270", 0.02],
  ] as [string, number][],
};

export interface RiskCtx { h: Harness; E: Engine; cS: number; W: Windows; nameOf: Map<string, string>; kAt: (d: string) => S[] }

const pct = (x: number): string => f2(x * 100);
const pctl = (a: Float64Array | number[], q: number): number => { const b = Float64Array.from(a).sort(); return b.length ? b[Math.min(b.length - 1, Math.floor(q * (b.length - 1) + 0.5))] : Number.NaN; };
const mean = (a: number[]): number => a.reduce((x, z) => x + z, 0) / Math.max(a.length, 1);
const beta = (y: number[], x: number[]): number => { const mx = mean(x), my = mean(y); let c = 0, v = 0; for (let i = 0; i < x.length; i++) { c += (x[i] - mx) * (y[i] - my); v += (x[i] - mx) ** 2; } return v > 0 ? c / v : Number.NaN; };
const compound = (r: number[]): number => r.reduce((a, x) => a * (1 + x), 1) - 1;
const mddOf = (r: number[]): { mdd: number; peak: number; trough: number } => {
  let v = 1, pk = 1, pki = -1, m = 0, p = -1, t = -1;
  for (let i = 0; i < r.length; i++) { v *= 1 + r[i]; if (v > pk) { pk = v; pki = i; } const dd = 1 - v / pk; if (dd > m) { m = dd; p = pki; t = i; } }
  return { mdd: m, peak: p, trough: t };
};

export function fip1cRiskRun(x: RiskCtx): void {
  const { h, E, cS, W, nameOf, kAt } = x;
  const { CAL } = h;
  const nm = (code: string): string => nameOf.get(code) ?? code;

  // ---- 0. FIP1C 백테스트 일별 순수익(포워드 표준) + 기록값 재현 ----
  const fc = E.fip1cOf(cS, W);
  const run = fc.res.run;
  const chk = h.st(run, { from: W.FULL.from, to: "2026-10-26" });
  if (f2(chk.cagr) !== FIP1CF_REC_FULL.cagr || f2(chk.mdd) !== FIP1CF_REC_FULL.mdd) throw new Error(`FRISK: FIP1C 기록값(${FIP1CF_REC_FULL.cagr}/${FIP1CF_REC_FULL.mdd})과 다르다(${f2(chk.cagr)}/${f2(chk.mdd)}) — 데이터 표준 확인 필요, 중단`);
  console.log(`FIP1C 기록값 재현 ${W.FULL.from}~2026-10-26: ${f2(chk.cagr)} / ${f2(chk.mdd)} (기록 ${FIP1CF_REC_FULL.cagr} / ${FIP1CF_REC_FULL.mdd}) 일치`);
  const D: string[] = [], F: number[] = [], B: number[] = [];
  for (let i = 0; i < run.dates.length; i++) {
    const d = run.dates[i];
    if (d < W.FULL.from || d > "2026-10-26") continue;
    const b = h.bhRet.get(d);
    if (b === undefined) continue;
    D.push(d); F.push(run.ret[i] / 100); B.push(b);
  }
  const nD = D.length;
  const ann = (r: number, n: number): number => (1 + r) ** (252 / n) - 1;
  const fT = compound(F), bT = compound(B);
  console.log(`정렬된 일수 ${nD} (${D[0]}~${D[nD - 1]}), 빠진 069500 일 ${run.dates.filter((d) => d >= W.FULL.from && d <= "2026-10-26").length - nD}`);
  console.log(`전체: FIP1C 누적 ${pct(fT)}% (연 ${pct(ann(fT, nD))}%) · 069500 누적 ${pct(bT)}% (연 ${pct(ann(bT, nD))}%) · 연 차이 ${pct(ann(fT, nD) - ann(bT, nD))}%p`);
  const fM = mddOf(F), bM = mddOf(B);
  const recov = (r: number[], p: number, t: number): string => { let v = 1; const vals = r.map((z) => (v *= 1 + z)); const pk = vals[p]; for (let i = t; i < r.length; i++) if (vals[i] >= pk) return `${D[i]}(${i - t}거래일)`; return "미회복"; };
  console.log(`MDD: FIP1C ${pct(fM.mdd)}% (${D[fM.peak]}→${D[fM.trough]}, 회복 ${recov(F, fM.peak, fM.trough)}) · 069500 ${pct(bM.mdd)}% (${D[bM.peak]}→${D[bM.trough]}, 회복 ${recov(B, bM.peak, bM.trough)})`);

  // ---- 1. 과거 최악 구간 ----
  console.log(`\n== 과거 최악 구간 (굴린 구간 누적, 비용 포함 일별 순수익) ==`);
  console.log(`| 길이 | FIP1C 최악 구간 | FIP1C % | 같은 구간 069500 % | 초과 %p | 069500 최악 구간 | 069500 % | 같은 구간 FIP1C % |`);
  const lf = F.map((r) => Math.log1p(r)), lb = B.map((r) => Math.log1p(r));
  const cf = [0], cb = [0];
  for (let i = 0; i < nD; i++) { cf.push(cf[i] + lf[i]); cb.push(cb[i] + lb[i]); }
  for (const L of X.worstDays) {
    let wf = Infinity, wfi = -1, wb = Infinity, wbi = -1;
    for (let i = 0; i + L <= nD; i++) { const a = cf[i + L] - cf[i], b = cb[i + L] - cb[i]; if (a < wf) { wf = a; wfi = i; } if (b < wb) { wb = b; wbi = i; } }
    const g = (c: number[], i: number): number => Math.expm1(c[i + L] - c[i]);
    console.log(`| ${L}거래일 | ${D[wfi]}~${D[wfi + L - 1]} | ${pct(g(cf, wfi))} | ${pct(g(cb, wfi))} | ${pct(g(cf, wfi) - g(cb, wfi))} | ${D[wbi]}~${D[wbi + L - 1]} | ${pct(g(cb, wbi))} | ${pct(g(cf, wbi))} |`);
  }
  // 구간별 분포(하위 1·5%)
  for (const L of X.worstDays) {
    const a: number[] = [], e: number[] = [];
    for (let i = 0; i + L <= nD; i++) { const fr = Math.expm1(cf[i + L] - cf[i]), br = Math.expm1(cb[i + L] - cb[i]); a.push(fr); e.push(fr - br); }
    console.log(`${L}거래일 굴린 구간 ${a.length}개: FIP1C 하위 1% ${pct(pctl(a, 0.01))} · 5% ${pct(pctl(a, 0.05))} · 중앙 ${pct(pctl(a, 0.5))} | 초과 하위 5% ${pct(pctl(e, 0.05))} · 중앙 ${pct(pctl(e, 0.5))}`);
  }

  // ---- 2. 스트레스: 두 종목 동시 하락 ----
  // 월말 인덱스(데이터 안의 각 달 마지막 거래일)
  const me: number[] = [];
  for (let k = 0; k < h.nCal; k++) if (k + 1 === h.nCal || CAL[k + 1].slice(0, 7) !== CAL[k].slice(0, 7)) me.push(k);
  const meEnd = me.filter((k) => CAL[k] <= "2026-10-26");
  const lastMe = meEnd[meEnd.length - 1] === h.calIdx.get("2026-10-26") ? meEnd.length - 2 : meEnd.length - 1; // 2026-10은 달 중간이라 제외
  const useMe = meEnd.slice(lastMe - X.betaMonths, lastMe + 1);
  const pxAt = (code: string, k: number): number => { const s = h.byCode.get(code); if (!s) return Number.NaN; for (let j = k; j >= Math.max(k - 10, 0); j--) { const i = s.idx.get(CAL[j]); if (i !== undefined) return s.close[i]; } return Number.NaN; };
  const mret = (code: string): number[] => useMe.slice(1).map((k, j) => pxAt(code, k) / pxAt(code, useMe[j]) - 1);
  const comp = mret(SS).map((v, j) => 0.5 * (v + mret(HX)[j]));
  const bm: number[] = useMe.slice(1).map((k, j) => { let v = 1; for (let t = useMe[j] + 1; t <= k; t++) v *= 1 + (h.bhRet.get(CAL[t]) ?? 0); return v - 1; });
  const fm: number[] = useMe.slice(1).map((k, j) => { const a = D.indexOf(CAL[useMe[j]]), b = D.indexOf(CAL[k]); return a >= 0 && b >= 0 ? compound(F.slice(a + 1, b + 1)) : Number.NaN; });
  console.log(`\n== 스트레스: 삼성전자·SK하이닉스 동시 하락 (베타 = 최근 ${X.betaMonths}개월 ${CAL[useMe[0]]}~${CAL[useMe[useMe.length - 1]]} 월간 수익, 두 종목 평균 수익 대비) ==`);
  const bOf = (code: string): number => { const r = mret(code); const ok = r.map((v, j) => Number.isFinite(v) && Number.isFinite(comp[j])); return beta(r.filter((_, j) => ok[j]), comp.filter((_, j) => ok[j])); };
  const b069 = beta(bm, comp), bFip = beta(fm.filter(Number.isFinite), comp.filter((_, j) => Number.isFinite(fm[j])));
  console.log(`월간 베타: 069500 ${f2(b069)} · FIP1C 백테스트 ${f2(bFip)} (두 종목 평균 대비)`);
  // (b) 시뮬레이션 마지막 신호일 목표 비중
  const tg = new Map<number, Map<string, number>>();
  const wrapped: Strat<FipP> = { ...E.FIP1, targets: (c, held, P, m, sw) => { const t = E.FIP1.targets(c, held, P, m, sw); tg.set(c, new Map(t)); return t; } };
  E.runS(wrapped, FIP1_P0, cS, null, { lag: 1, detail: true });
  const lastSig = Math.max(...[...tg.keys()].filter((c) => c + 1 < h.nCal));
  let coreLast: [string, number][] = [];
  E.simCore(2, { lag: 1, onDay: (c, V, held) => { if (c === lastSig) coreLast = held.map(([code, v]) => [code, v / V] as [string, number]); } });
  const simW = new Map<string, number>();
  for (const [code, v] of tg.get(lastSig) as Map<string, number>) simW.set(code, (simW.get(code) ?? 0) + v * (1 - B5_CORE_W));
  for (const [code, v] of coreLast) simW.set(code, (simW.get(code) ?? 0) + v * B5_CORE_W);
  const stress = (label: string, wts: [string, number][]): void => {
    const w2 = wts.filter(([c]) => c === SS || c === HX).reduce((a, [, w]) => a + w, 0);
    const rest = wts.filter(([c]) => c !== SS && c !== HX).map(([c, w]) => ({ c, w, b: bOf(c) }));
    const restB = rest.reduce((a, z) => a + z.w * (Number.isFinite(z.b) ? z.b : 1), 0);
    const restW = rest.reduce((a, z) => a + z.w, 0);
    console.log(`\n[${label}] 두 종목 비중 ${pct(w2)}% (삼성전자 ${pct(wts.find(([c]) => c === SS)?.[1] ?? 0)} · SK하이닉스 ${pct(wts.find(([c]) => c === HX)?.[1] ?? 0)}), 나머지 ${rest.length}종목 ${pct(restW)}%, 나머지 가중 베타 합 ${f2(restB)} (비중 가중 평균 베타 ${f2(restB / Math.max(restW, 1e-9))}), 베타 없는 종목 ${rest.filter((z) => !Number.isFinite(z.b)).map((z) => nm(z.c)).join("·") || "없음"}(1로 둠)`);
    console.log(`나머지 종목 베타(높은 순 8): ${[...rest].sort((a, b) => b.b - a.b).slice(0, 8).map((z) => `${nm(z.c)} ${f2(z.b)}`).join(", ")}`);
    console.log(`| 하락률 | 직접 손실 % | 나머지 동반 % | 합계 % | 1억 원 계좌 손실 | 069500(베타 ${f2(b069)}) % |`);
    for (const s of X.shocks) {
      const dir = w2 * s, sp = restB * s;
      console.log(`| ${pct(s)} | ${pct(dir)} | ${pct(sp)} | ${pct(dir + sp)} | ${Math.round(-(dir + sp) * 1e8).toLocaleString("en-US")}원 | ${pct(b069 * s)} |`);
    }
  };
  stress("운영 카드 2026-11-30 신호", X.ops1130);
  stress(`시뮬레이션 마지막 신호일 ${CAL[lastSig]}`, [...simW]);
  // 069500 안의 두 종목 비중 근사(K200P 시총 비율, 데이터 끝)
  const kEnd = kAt(CAL[useMe[useMe.length - 1]]);
  const capTot = kEnd.reduce((a, s) => { const i = s.idx.get(CAL[useMe[useMe.length - 1]]); return a + (i !== undefined ? s.mcapRow[i] : 0); }, 0);
  const capOf = (code: string): number => { const s = kEnd.find((z) => z.code === code); const i = s?.idx.get(CAL[useMe[useMe.length - 1]]); return s && i !== undefined ? s.mcapRow[i] / capTot : 0; };
  console.log(`참고: K200P 시총 비율(069500 구성 근사, ${CAL[useMe[useMe.length - 1]]}) 삼성전자 ${pct(capOf(SS))}% · SK하이닉스 ${pct(capOf(HX))}% (지수 산식의 유동 비율·상한은 반영하지 않음)`);

  // ---- 3. 2008년형 하락 ----
  const pd = h.bhPDb;
  const p08: number[] = [], d08: string[] = [];
  for (let i = 0; i < pd.dates.length; i++) if (pd.dates[i] >= X.y2008.from && pd.dates[i] <= X.y2008.to) { p08.push(pd.ret[i] / 100); d08.push(pd.dates[i]); }
  const bDaily = beta(F, B);
  const dn = B.map((v) => v < 0);
  const bDown = beta(F.filter((_, i) => dn[i]), B.filter((_, i) => dn[i]));
  const mF: number[] = [], mB: number[] = [];
  { let a = 0; for (let i = 1; i <= nD; i++) if (i === nD || D[i].slice(0, 7) !== D[i - 1].slice(0, 7)) { mF.push(compound(F.slice(a, i))); mB.push(compound(B.slice(a, i))); a = i; } }
  const bMon = beta(mF, mB);
  const res08 = (bt: number): { tot: number; mdd: number; p: string; t: string } => { const r = p08.map((v) => bt * v); const m = mddOf(r); return { tot: compound(r), mdd: m.mdd, p: d08[m.peak] ?? d08[0], t: d08[m.trough] }; };
  const a08 = res08(1);
  console.log(`\n== 2008년형 하락 (069500 DB 원주가 ${d08[0]}~${d08[d08.length - 1]} ${d08.length}일 경로 × FIP1C 베타, 알파 0) ==`);
  console.log(`069500 실제 2008: 연간 ${pct(a08.tot)}% · MDD ${pct(a08.mdd)}% (${a08.p}→${a08.t})`);
  console.log(`| 베타 기준 | 베타 | FIP1C 근사 2008 연간 % | MDD % | 1억 원 계좌 최저 평가액 |`);
  for (const [lab, bt] of [["일별 전체", bDaily], ["069500 하락일만", bDown], ["월간", bMon]] as [string, number][]) {
    const r = res08(bt);
    console.log(`| ${lab} | ${f2(bt)} | ${pct(r.tot)} | ${pct(r.mdd)} | ${Math.round((1 - r.mdd) * 1e8).toLocaleString("en-US")}원 |`);
  }
  const bMax = Math.max(bDaily, bDown, bMon);
  console.log(`보수 기준(세 베타 중 최대 ${f2(bMax)}): 2008 MDD ${pct(res08(bMax).mdd)}%`);

  // ---- 4. 블록 부트스트랩 ----
  const ex = F.map((v, i) => v - B[i]), exMean = mean(ex);
  const bootRun = (block: number, demean: boolean): Map<number, { exc: Float64Array; annD: Float64Array; mdd: Float64Array; fip: Float64Array }> => {
    const rnd = mulberry32(X.boot.seed + block + (demean ? 7 : 0));
    const maxH = Math.max(...X.boot.horizons);
    const out = new Map<number, { exc: Float64Array; annD: Float64Array; mdd: Float64Array; fip: Float64Array }>();
    for (const H of X.boot.horizons) out.set(H, { exc: new Float64Array(X.boot.paths), annD: new Float64Array(X.boot.paths), mdd: new Float64Array(X.boot.paths), fip: new Float64Array(X.boot.paths) });
    for (let p = 0; p < X.boot.paths; p++) {
      let vf = 1, vb = 1, pk = 1, m = 0, t = 0;
      while (t < maxH) {
        const s0 = Math.floor(rnd() * (nD - block + 1));
        for (let j = 0; j < block && t < maxH; j++, t++) {
          const fr = demean ? F[s0 + j] - exMean : F[s0 + j];
          vf *= 1 + fr; vb *= 1 + B[s0 + j];
          if (vf > pk) pk = vf; const dd = 1 - vf / pk; if (dd > m) m = dd;
          const o = out.get(t + 1);
          if (o) { o.exc[p] = (vf - 1) - (vb - 1); o.annD[p] = ann(vf - 1, t + 1) - ann(vb - 1, t + 1); o.mdd[p] = m; o.fip[p] = vf - 1; }
        }
      }
    }
    return out;
  };
  console.log(`\n== 블록 부트스트랩 (일별 FIP1C·069500 쌍, 이동 블록, 경로 ${X.boot.paths.toLocaleString("en-US")}개, 시드 ${X.boot.seed}) ==`);
  console.log(`표본 ${nD}일 일평균 초과 ${f2(exMean * 1e4)}bp`);
  let rule1 = Number.NaN, mdd1y95 = Number.NaN;
  for (const [block, demean] of [[X.boot.block, false], ...X.boot.sens.map((b) => [b, false] as [number, boolean]), [X.boot.block, true]] as [number, boolean][]) {
    const o = bootRun(block, demean);
    console.log(`\n[블록 ${block}거래일${demean ? ", 초과 0(일별 초과 평균 제거)" : ""}${block === X.boot.block && !demean ? " — 기본" : ""}]`);
    console.log(`| 기간 | 누적 초과 중앙 %p | 하위 25% | 하위 5% | 초과<0 확률 % | 연환산 차이 중앙 %p | 하위 25% | 하위 5% | FIP1C 누적 중앙 % | FIP1C 경로 MDD 95분위 % |`);
    for (const H of X.boot.horizons) {
      const z = o.get(H) as { exc: Float64Array; annD: Float64Array; mdd: Float64Array; fip: Float64Array };
      const neg = z.exc.reduce((a, v) => a + (v < 0 ? 1 : 0), 0) / z.exc.length;
      console.log(`| ${H / 252}년 | ${pct(pctl(z.exc, 0.5))} | ${pct(pctl(z.exc, 0.25))} | ${pct(pctl(z.exc, 0.05))} | ${f2(neg * 100)} | ${pct(pctl(z.annD, 0.5))} | ${pct(pctl(z.annD, 0.25))} | ${pct(pctl(z.annD, 0.05))} | ${pct(pctl(z.fip, 0.5))} | ${pct(pctl(z.mdd, 0.95))} |`);
      if (block === X.boot.block && !demean && H === 252) { rule1 = pctl(z.exc, 0.05); mdd1y95 = pctl(z.mdd, 0.95); }
    }
  }
  // 실제 백테스트의 굴린 252일 초과 분포(부트스트랩과 대조)
  { const e: number[] = []; for (let i = 0; i + 252 <= nD; i++) e.push(Math.expm1(cf[i + 252] - cf[i]) - Math.expm1(cb[i + 252] - cb[i])); console.log(`\n대조: 백테스트 굴린 252거래일 누적 초과 ${e.length}개 — 중앙 ${pct(pctl(e, 0.5))} · 하위 25% ${pct(pctl(e, 0.25))} · 하위 5% ${pct(pctl(e, 0.05))} · 최소 ${pct(Math.min(...e))} %p`); }

  // ---- 5. 이탈 규칙 숫자 ----
  console.log(`\n== 이탈 규칙 초안 숫자 ==`);
  console.log(`규칙 1(포워드 12개월 시점 069500 대비 누적 초과 < 부트스트랩 1년 하위 5%): 기준 ${pct(rule1)}%p (기본 블록 ${X.boot.block})`);
  console.log(`규칙 2(포워드 최대 낙폭 > 백테스트 MDD + ${X.mddAddPp}%p): 백테스트 MDD ${f2(chk.mdd)}% → 기준 ${f2(Number(f2(chk.mdd)) + X.mddAddPp)}% (참고: 부트스트랩 1년 경로 MDD 95분위 ${pct(mdd1y95)}%)`);
}
