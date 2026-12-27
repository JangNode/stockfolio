/**
 * [임시 연구 — 병합 금지] 2001~2010 위성 신호(FIP1·RM1) 확인 검증 — 사전등록 docs/research/holdout-sig-prereg.md(커밋 2fc6829).
 * research-batch5.ts의 only=hsigpre|hsigrun|hsigmain에서 부른다. 외부 API 호출 0(Storage research/hsig 읽기만), 연구 DB 쓰기 0.
 * hsigpre: 사전 점검(§8, 성과 미계산) / hsigrun: 2001~2010 확인 검증 1회(§6·§7) / hsigmain: 2011~2026 같은 방식(거래대금 상위 200, 정보용 §7).
 */
import { gunzipSync } from "node:zlib";
import { downloadBuf, nBucket } from "@/lib/nBookStore";
import { makeDs13Engine, type K200PInfo } from "@/lib/ds13Engine";
import { SM_HYPS, SM_KEEP_MULT, SM_STOP } from "@/lib/autoRound21Config";
import { rebalSim, type RebalRun } from "@/lib/rebalSim";
import type { Strat } from "@/lib/ds13Engine";
import { computeCumulativeAndMdd, computeCagrPct } from "@/lib/strategyBacktestSummary";
import { computeEffectiveBuyPrice, computeEffectiveSellPrice } from "@/lib/transactionCost";
import { ETF_TRADING_DAYS_PER_YEAR } from "@/lib/etfAllocationConfig";
import { FLOW_TILT_ENDED_GRACE_DAYS } from "@/lib/foreignFlowTiltConfig";
import { SAT_REIT_EXPLICIT_CODES } from "@/lib/satelliteV1Config";
import { FIP1_P0 } from "@/lib/fip1cForwardConfig";
import { B5_RM_P0, B5_RM_NB } from "@/lib/batch5Config";
import { AX2_HYPS } from "@/lib/autoRound2Config";
import type { AxP } from "@/lib/autoRound1Config";
import { AX20_HYPS } from "@/lib/autoRound20Config";
import { fnt1Ranked, fnt1RankedIndep } from "@/lib/fnt1Signal";
import {
  HSIG_PREFIX, HSIG_UNIV_N, HSIG_TV_WINDOW, HSIG_DELIST_MATCH_DAYS, HSIG_SPAC_NAME_RE, HSIG_REIT_NAME_RE, HSIG_SPLICE_LAST_K200, HSIG_W1_TO, HSIG_W2_FROM,
  HSIG_DRAWS, HSIG_SEED, HSIG_PCT_MIN, HSIG_NOT_REIT_CODES, HSIG2_PROBE_CODES, HSIG_SURV_SAMPLE, HSIG_SURV_MIN_OK, HSIG_SURV_MAX_GAP_DAYS, HSIG_RECALC_MONTHS, HSIG_RECALC_TOL, HSIG_UNIV_RECALC_MONTHS,
} from "@/lib/holdoutSigConfig";
import { R22_HYPS, type R22P } from "@/lib/autoRound22Config";
import { greedyLowCorrOrder, pearsonPaired } from "@/lib/autoRound22Sel";
import { loadCaDates, flagGap, applyGap, capSeries, type GapFlag } from "./holdoutSig2";
import { fip1MechChars } from "./fip1Mech";
import { fip1TheoryRun } from "./fip1Theory";
import { f2, avg, mulberry32, zeroSuspects, dayDiff, MS_DAY, type Harness, type S, type Ser, type Win } from "./researchHarness";

interface Item { code: string; name: string; src: string[]; kindDate?: string; kindName?: string; kisName?: string; kisLstg?: string; kisAbol?: string }
const iso = (d: string): string => (/^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}` : d);

/** 60거래일 평균 거래대금(행 없는 날 0) — 달력 기준. tvOf(s, i) = 그 행의 거래대금. */
function setAvgTv(h: Harness, tvOf: (s: S, i: number) => number): void {
  for (const s of h.stocks) {
    const byCal = new Float64Array(h.nCal);
    s.dates.forEach((d, i) => { const c = h.calIdx.get(d); if (c !== undefined) byCal[c] = tvOf(s, i); });
    const P = new Float64Array(h.nCal + 1); for (let c = 0; c < h.nCal; c++) P[c + 1] = P[c] + byCal[c];
    const a = new Float64Array(s.dates.length);
    s.dates.forEach((d, i) => { const c = h.calIdx.get(d) as number; a[i] = c >= HSIG_TV_WINDOW - 1 ? (P[c + 1] - P[c + 1 - HSIG_TV_WINDOW]) / HSIG_TV_WINDOW : Number.NaN; });
    s.mcapRow = a; s.avgTvRow = a; // 엔진 rank200 순위 값 = 60거래일 평균 거래대금(사전등록 §3)
  }
}

/** 수집 자료로 2000~2010 하네스·유니버스 정보를 만든다(사전등록 §1~§3). */
export async function loadHoldout(): Promise<{ h: Harness; k: K200PInfo; items: Item[]; k200: Ser; volZero: number; lastRaw: Map<string, string>; rawDates: Map<string, string[]> }> {
  const lb = await downloadBuf(`${HSIG_PREFIX}/list.json`), ib = await downloadBuf(`${HSIG_PREFIX}/idx.json`);
  if (!lb || !ib) throw new Error("list.json·idx.json 없음");
  const items = (JSON.parse(Buffer.from(lb).toString("utf8")) as { items: Item[] }).items;
  const idx = JSON.parse(Buffer.from(ib).toString("utf8")) as { k200: [string, number][]; etf: [string, number, number][] };
  const { data: files } = await nBucket().list(HSIG_PREFIX, { limit: 1000 });
  const pxNames = (files ?? []).map((f) => f.name).filter((n) => /^px_\d+\.json\.gz$/.test(n)).sort();
  const px: Record<string, (string | number)[][]> = {};
  for (const n of pxNames) { const b = await downloadBuf(`${HSIG_PREFIX}/${n}`); if (b) Object.assign(px, JSON.parse(gunzipSync(Buffer.from(b)).toString("utf8"))); }
  const nChunks = Math.ceil(items.length / 100);
  if (pxNames.length < nChunks) throw new Error(`시세 묶음 ${pxNames.length}/${nChunks} — 수집 미완료`);
  const CAL = idx.k200.map((r) => iso(String(r[0]))), calIdx = new Map(CAL.map((d, i) => [d, i])), nCal = CAL.length, dataEnd = CAL[nCal - 1];
  const monthEnds: string[] = []; for (let k = 0; k + 1 < nCal; k++) if (CAL[k].slice(0, 7) !== CAL[k + 1].slice(0, 7)) monthEnds.push(CAL[k]);
  let volZero = 0; const lastRaw = new Map<string, string>(), rawDates = new Map<string, string[]>();
  const stocks: S[] = [];
  for (const it of items) {
    const rows = (px[it.code] ?? []).map((r) => ({ d: iso(String(r[0])), c: Number(r[1]), v: Number(r[2]) })).filter((r) => calIdx.has(r.d) && r.c > 0);
    if (rows.length) { lastRaw.set(it.code, rows[rows.length - 1].d); rawDates.set(it.code, rows.map((r) => r.d)); }
    const kept = rows.filter((r) => { if (r.v > 0) return true; volZero++; return false; });
    if (!kept.length) continue;
    const close = Float64Array.from(kept.map((r) => r.c)), vol = Float64Array.from(kept.map((r) => r.v)), dates = kept.map((r) => r.d);
    stocks.push({ code: it.code, dates, idx: new Map(dates.map((d, i) => [d, i])), close, raw: Float64Array.from(close), mcapRow: new Float64Array(dates.length), avgTvRow: new Float64Array(dates.length), vol, last: dates[dates.length - 1], open: Float64Array.from(close), high: Float64Array.from(close), low: Float64Array.from(close), tv: Float64Array.from(kept.map((r) => r.c * r.v)) });
  }
  stocks.sort((a, b) => (a.code < b.code ? -1 : 1));
  const byCode = new Map(stocks.map((s) => [s.code, s]));
  // 벤치마크·RM1 시장 요인(§4): 2002-10-14까지 코스피200, 2002-10-15부터 069500 원주가
  const k200 = new Map(idx.k200.map((r) => [iso(String(r[0])), Number(r[1])])), etf = new Map(idx.etf.map((r) => [iso(String(r[0])), Number(r[1])]));
  const bd: string[] = [], br: number[] = [], kd: string[] = [], kr: number[] = [];
  for (let c = 1; c < nCal; c++) {
    const d = CAL[c], p = CAL[c - 1];
    const k0 = k200.get(p), k1 = k200.get(d); if (k0 && k1) { kd.push(d); kr.push((k1 / k0 - 1) * 100); }
    if (d <= HSIG_SPLICE_LAST_K200) { if (k0 && k1) { bd.push(d); br.push((k1 / k0 - 1) * 100); } }
    else { const e0 = etf.get(p), e1 = etf.get(d); if (e0 && e1) { bd.push(d); br.push((e1 / e0 - 1) * 100); } }
  }
  const bhP: Ser = { dates: bd, ret: br }, bhRet = new Map(bd.map((d, i) => [d, br[i] / 100]));
  const h = makeHarnessObj(CAL, calIdx, monthEnds, stocks, byCode, bhP, bhRet);
  // 유니버스 정보(§3): 코스피 상장 구간, 이름 기반 제외
  const firstRow = (code: string): string => (byCode.get(code)?.dates[0] ?? "9999-12-31");
  const intervals = new Map<string, [string, string][]>();
  for (const it of items) {
    const lst = iso(it.kisLstg ?? ""), abol = iso(it.kisAbol ?? ""), kd2 = it.kindDate ?? "", ivs: [string, string][] = [];
    const inKrx = it.src.some((x) => x.startsWith("krx"));
    if (kd2) {
      const match = /^\d{4}-/.test(abol) && Math.abs(Date.parse(abol) - Date.parse(kd2)) / MS_DAY <= HSIG_DELIST_MATCH_DAYS;
      if (match) ivs.push([/^\d{4}-/.test(lst) ? lst : "1900-01-01", kd2]);
      else { ivs.push([firstRow(it.code), kd2]); if (inKrx && /^\d{4}-/.test(lst)) ivs.push([lst, /^\d{4}-/.test(abol) ? abol : "9999-12-31"]); }
    } else ivs.push([/^\d{4}-/.test(lst) ? lst : firstRow(it.code), /^\d{4}-/.test(abol) ? abol : "9999-12-31"]);
    intervals.set(it.code, ivs);
  }
  const memb = new Map<string, Map<string, string>>();
  for (const m of monthEnds) { const mp = new Map<string, string>(); for (const [code, ivs] of intervals) if (ivs.some(([a, b]) => a <= m && m < b)) mp.set(code, "KOSPI"); memb.set(m, mp); }
  const mmDates = [...monthEnds];
  const mmFor = (d: string): string | undefined => { let lo = 0, hi = mmDates.length - 1, kk = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (mmDates[m] <= d) { kk = m; lo = m + 1; } else hi = m - 1; } return kk >= 0 ? mmDates[kk] : undefined; };
  const nameOf = new Map<string, string>(), excluded = new Set<string>();
  for (const it of items) {
    const names = [it.name, it.kindName, it.kisName].filter(Boolean) as string[];
    nameOf.set(it.code, names[0] ?? it.code);
    const reitName = !(HSIG_NOT_REIT_CODES as readonly string[]).includes(it.code) && names.some((n) => HSIG_REIT_NAME_RE.test(n));
    if (!it.code.endsWith("0") || names.some((n) => HSIG_SPAC_NAME_RE.test(n)) || reitName || (SAT_REIT_EXPLICIT_CODES as readonly string[]).includes(it.code)) excluded.add(it.code);
  }
  const k: K200PInfo = { kAt: () => [], nameOf, indOf: new Map(), excluded, membAt: (d) => { const md = mmFor(d); return md !== undefined ? memb.get(md) : undefined; }, mmDates };
  setAvgTv(h, (s, i) => s.close[i] * s.vol[i]);
  return { h, k, items, k200: { dates: kd, ret: kr }, volZero, lastRaw, rawDates };
}

/** researchHarness.loadHarness와 같은 통계 함수(그대로 옮김). */
function makeHarnessObj(CAL: string[], calIdx: Map<string, number>, monthEnds: string[], stocks: S[], byCode: Map<string, S>, bhP: Ser, bhRet: Map<string, number>): Harness {
  const nCal = CAL.length, dataEnd = CAL[nCal - 1];
  const endedBefore = new Date(Date.parse(dataEnd) - FLOW_TILT_ENDED_GRACE_DAYS * MS_DAY).toISOString().slice(0, 10);
  function st(o: { dates: string[]; ret: number[]; costFrac?: number[]; turn?: { d: string; v: number }[]; nPos?: number[]; inv?: number[] }, win: Win) {
    const to = win.to > dataEnd ? dataEnd : win.to;
    const ix: number[] = [];
    for (let i = 0; i < o.dates.length; i++) if (o.dates[i] >= win.from && o.dates[i] <= win.to) ix.push(i);
    const r = ix.map((i) => o.ret[i]);
    const { totalReturnPct, mddPct } = computeCumulativeAndMdd(r);
    const m = r.reduce((a, x) => a + x, 0) / Math.max(r.length, 1);
    const sd = Math.sqrt(r.reduce((a, x) => a + (x - m) ** 2, 0) / Math.max(r.length - 1, 1));
    const yrs = Math.max(dayDiff(win.from, to) / 365.25, 1e-9);
    return {
      cagr: computeCagrPct(totalReturnPct, win.from, to), mdd: mddPct, sharpe: sd > 0 ? (m * ETF_TRADING_DAYS_PER_YEAR) / (sd * Math.sqrt(ETF_TRADING_DAYS_PER_YEAR)) : NaN, vol: sd * Math.sqrt(ETF_TRADING_DAYS_PER_YEAR),
      turnover: o.turn ? (o.turn.filter((x) => x.d >= win.from && x.d <= win.to).reduce((a, x) => a + x.v, 0) / yrs) * 100 : NaN,
      cost: o.costFrac ? ix.reduce((a, i) => a + o.costFrac![i], 0) * 100 : NaN,
      avgN: o.nPos ? ix.reduce((a, i) => a + o.nPos![i], 0) / Math.max(ix.length, 1) : NaN,
      avgInv: o.inv ? (ix.reduce((a, i) => a + o.inv![i], 0) / Math.max(ix.length, 1)) * 100 : NaN,
    };
  }
  const yearRet = (o: Ser, y: number): number => computeCumulativeAndMdd(o.ret.filter((_, i) => o.dates[i].startsWith(`${y}-`))).totalReturnPct;
  const worst12 = (): number => Number.NaN;
  const periodStat = (o: Ser, from: string, to: string): string => { const x = computeCumulativeAndMdd(o.ret.filter((_, i) => o.dates[i] >= from && o.dates[i] <= to)); return `${f2(x.totalReturnPct)} / ${f2(x.mddPct)}`; };
  return { CAL, nCal, calIdx, dataEnd, monthEnds, stocks, byCode, codes: stocks.map((s) => s.code), adjustments: new Map(), endedBefore, bhP, bhPDb: bhP, bhRet, stockBuyMult: computeEffectiveBuyPrice(1), sellRate: (d: string) => 1 - computeEffectiveSellPrice(1, d, "KR"), st, yearRet, worst12, periodStat } as unknown as Harness;
}

export async function hsigRun(mode: string, hMain: Harness, kMain: K200PInfo): Promise<void> {
  const holdout = mode !== "hsigmain";
  let h: Harness, k: K200PInfo, extra: Awaited<ReturnType<typeof loadHoldout>> | null = null;
  if (holdout) { extra = await loadHoldout(); h = extra.h; k = extra.k; }
  else { h = hMain; k = kMain; setAvgTv(h, (s, i) => s.raw[i] * s.vol[i]); }
  let nZero = 0;
  if (mode === "hsig2tab" || mode === "hsig2run" || mode === "hsigchar" || mode === "hsigtheory" || mode === "hsigfnt" || mode === "hsigsm" || mode === "hsiglcf") {
    // 검증 2차(holdout-sig2-prereg.md): 기존 의심 종목-일 0% 처리 대신, 정지 뒤 재개일까지 포함한 정정 규칙(기업 행위 기록 없을 때만 0%)
    const ca = await loadCaDates(), flags = flagGap(h, k.excluded, ca.by);
    if (mode === "hsig2tab") { await tab2(h, k, flags, ca.n, (extra as NonNullable<typeof extra>).k200); return; }
    nZero = applyGap(h, flags, true);
    const nb = capSeries(h.bhP.ret, h.bhP.dates); h.bhP.dates.forEach((d, i) => h.bhRet.set(d, h.bhP.ret[i] / 100));
    const nk = capSeries((extra as NonNullable<typeof extra>).k200.ret, (extra as NonNullable<typeof extra>).k200.dates);
    console.log(`검증 2차 정정(기업 행위 기록과 무관하게 전부): 걸린 종목-일 ${flags.length} → 0% 처리 ${nZero}(기록 있던 것 ${flags.filter((x) => x.ca).length} 포함, 정지 뒤 재개일 ${flags.filter((x) => x.gap >= 2).length}) | 벤치마크 0% 처리: 시장 요인(코스피200→069500) ${nb} · 코스피200 지수 ${nk}`);
  } else nZero = holdout || process.env.ZERO_SUSPECT === "1" ? zeroSuspects(h, k.excluded) : 0;
  const { CAL } = h;
  const runStart = holdout ? (CAL.find((d) => d >= "2001-01-01") as string) : undefined;
  const E = makeDs13Engine(h, k, holdout ? { runStart, windows: [["구간 1", CAL[CAL.indexOf(runStart as string) + 1], HSIG_W1_TO], ["구간 2", HSIG_W2_FROM, "9999-12-31"]] } : {});
  if (mode === "hsigchar") {
    // FIP1 원리 분석(정보용, 2026-12-16): 2001~2010 같은 특성 비교, 검증 2차 정정 기준(hsig2run과 같은 0% 처리). scripts/fip1Mech.ts.
    fip1MechChars({ h, k, E, label: "2001~2010(검증 2차 정정 기준, 유니버스 = 60일 평균 거래대금 상위 200)", windows: [["2001~2005", "2001-01-01", HSIG_W1_TO], ["2006~2010", HSIG_W2_FROM, "2010-12-31"]], mcapOk: false });
    console.log(`\n외부 요청 0 | 시험 번호 없음(정보용)`);
    return;
  }
  if (mode === "hsigtheory") {
    // FIP1 원리 검증(정보용, 2026-12-21 사용자 지시 1부): 2001~2010 같은 분석, 검증 2차 정정 기준. scripts/fip1Theory.ts.
    const cS = E.startOf(E.FIP1, false), ex = extra as NonNullable<typeof extra>;
    const sat = E.slFromRun(E.runS(E.FIP1, FIP1_P0, cS, null, { lag: 1, detail: true })), rm = E.slFromRun(E.runS(E.RM1, B5_RM_P0, cS, null, { lag: 1, detail: true }));
    const mkt = new Map(ex.k200.dates.map((d, i) => [d, ex.k200.ret[i] / 100]));
    fip1TheoryRun({
      h, E, cS, mcapOk: false, mkt, mktName: "코스피200 지수",
      label: "2001~2010(검증 2차 정정 기준, 유니버스 = 60일 평균 거래대금 상위 200)",
      accounts: [{ name: "FIP1 위성 단독", dates: sat.dates, ret: sat.ret }, { name: "RM1 위성 단독", dates: rm.dates, ret: rm.ret }],
    });
    console.log(`\n외부 요청 0 | 시험 번호 없음(정보용)`);
    return;
  }
  // 관문 I(PROTOCOL §4, 2026-12-21): FNT1 위성 신호를 같은 2001~2010 확인 방식으로. 정의는 lib/fnt1Signal.ts(시험과 같은 모듈), 사전 점검에서 독립 구현과 대조한다.
  const fntHy = AX20_HYPS.FNT1, fntMemo = new Map<string, string[]>();
  const fntList = (c: number, P: AxP): string[] => {
    const key = `${c}|${P.a}|${P.minA}`; let l = fntMemo.get(key);
    if (!l) { const rk = E.rank200(c); l = fnt1Ranked(CAL, rk.list, rk.rank, c, { a: P.a, minA: P.minA }).map((z) => z.code); fntMemo.set(key, l); }
    return l;
  };
  const FNT1: Strat<AxP> = {
    id: "FNT1", P0: fntHy.P0, nbs: fntHy.nbs, signalDays: E.monthEndIdx, isSwap: () => true,
    targets: (c, held, P, m) => E.equalW(E.pickKeep(fntList(c, P), held, P.n, P.keepRank), 1 / P.n, m),
    pool: (c, P) => fntList(c, P),
    slip: E.FIP1.slip, vanish: E.FIP1.vanish, vanishLoss: E.FIP1.vanishLoss, wOf: (P) => 1 / P.n,
  };
  if (mode === "hsigfnt") {
    // 사전 점검(성과 미계산): 독립 구현과 순위표 대조(기본 + 이웃 4개 × 월말 24개 이상), 첫 신호일, 비중 합
    const cS0 = E.startOf(FNT1, false), mes = E.monthEndIdx.filter((c) => c >= cS0), step = Math.max(1, Math.floor(mes.length / 24));
    let chk = 0, bad = 0, short = 0; const shortNb: string[] = [];
    const psets: AxP[] = [fntHy.P0, ...fntHy.nbs.map(([, ch]) => ({ ...fntHy.P0, ...ch }))];
    for (const P of psets) for (let j = 0; j < mes.length; j += step) {
      const c = mes[j], rk = E.rank200(c), got = fnt1Ranked(CAL, rk.list, rk.rank, c, { a: P.a, minA: P.minA }), exp = fnt1RankedIndep(CAL, rk.list, c, { a: P.a, minA: P.minA }, rk.rank);
      chk++; if (got.length !== exp.length || !got.every((z, k) => z.code === exp[k].code && Math.abs(z.x - exp[k].x) <= 1e-9)) bad++;
      if (got.length < P.n) { if (P === fntHy.P0) short++; else shortNb.push(`${CAL[c]}(창 ${P.a}·종목 ${P.n}: 순위표 ${got.length})`); }
    }
    let wBad = 0; for (const c of mes) { const t = FNT1.targets(c, new Set(), fntHy.P0, 1, true), w = [...t.values()].reduce((a, x) => a + x, 0); if (Math.abs(w - 1) > 1e-9 || t.size !== fntHy.P0.n) wBad++; }
    console.log(`[점검 FNT1] 첫 신호일 ${CAL[cS0]}(첫 체결 ${CAL[cS0 + 1]}) | 독립 구현 대조 ${chk}건 불일치 ${bad} | 기본 순위표가 종목 수 미만인 경우 ${short}(이웃은 정보용: ${shortNb.length}건${shortNb.length ? " " + shortNb.slice(0, 6).join(", ") : ""}) | 비중 합 ≠ 1 또는 목표 종목 수 ≠ ${fntHy.P0.n}인 월말 ${wBad}`);
    if (bad || wBad || short) throw new Error("FNT1 사전 점검 실패 — 중단");
  }
  // 회차 21 관문 I(SM3 위성): FIP 슬리브(상위 3, 유지 순위 6, −20% 손절·다음 월말까지 재진입 없음)만 2001~2010에서 확인한다. LV 슬리브는 시가총액 순위(megaAt)가 필요한데 2001~2010 자료에 시가총액이 없어(mcapOk false) 확인할 수 없다 — 사전등록 queue-small.md §4에 못 박지 못한 한계로 결과 보고에 명시한다.
  const smFip = (() => {
    const sm = SM_HYPS.SM3, base = { n: sm.fip.n, keepRank: sm.fip.keepRank, a: sm.fip.a, minA: sm.fip.minA }, P0 = { ...base, keepMult: SM_KEEP_MULT, stop: SM_STOP };
    const def = E.makeStopper().mk<typeof P0>("SM3F", E.FIP1 as unknown as Strat<typeof P0>, (c, P) => E.fipList(c, P).map((x) => x.code), P0, [], { firstC: E.cFirstME });
    return { id: "SM3-FIP슬리브", def: def as Strat<any>, P0, nbs: [] as [string, Record<string, number>][], startDef: E.FIP1 as Strat<any> }; // eslint-disable-line @typescript-eslint/no-explicit-any
  })();
  // LCF1 참고 확인(2026-12-22 사용자 지시, 시험 번호 없음·탈락 판정 유지): 사전등록 queue-20261221b.md §2의 위성 선택 규칙 그대로(FIP 순위표 → 상위 20 안 저상관 탐욕 순서 → 6종목·유지 12). 파라미터 불변, 이웃값은 계산하지 않는다(변형 금지).
  const lcfHy = R22_HYPS.LCF1, lcfRets = new Map<string, Float64Array>(), lcfMemo = new Map<string, number>();
  const lcfRet = (code: string): Float64Array => {
    let a = lcfRets.get(code);
    if (!a) { const s = h.byCode.get(code) as S; a = new Float64Array(CAL.length).fill(Number.NaN); for (let t = 1; t < CAL.length; t++) { const i = s.idx.get(CAL[t]), j = s.idx.get(CAL[t - 1]); if (i !== undefined && j !== undefined && s.close[i] > 0 && s.close[j] > 0) a[t] = s.close[i] / s.close[j] - 1; } lcfRets.set(code, a); }
    return a;
  };
  const lcfCorr = (a: string, b: string, c: number, W: number, M: number): number => {
    if (c - W + 1 < 1) return Number.NaN;
    const key = a < b ? `${a}|${b}|${c}|${W}|${M}` : `${b}|${a}|${c}|${W}|${M}`;
    let v = lcfMemo.get(key);
    if (v === undefined) { v = pearsonPaired(lcfRet(a).subarray(c - W + 1, c + 1), lcfRet(b).subarray(c - W + 1, c + 1), M); lcfMemo.set(key, v); }
    return v;
  };
  const lcfOrder = (c: number, P: R22P): string[] => greedyLowCorrOrder(E.fipList(c, P).map((x) => x.code), P.pool, (a, b) => lcfCorr(a, b, c, P.cw, P.cm));
  const LCF1: Strat<R22P> = {
    id: "LCF1", P0: lcfHy.P0, nbs: [], signalDays: E.FIP1.signalDays, isSwap: () => true,
    targets: (c, held, P, m) => E.equalW(E.pickKeep(lcfOrder(c, P), held, P.n, P.keepRank), 1 / P.n, m),
    pool: (c, P) => E.fipList(c, P).map((x) => x.code),
    slip: E.FIP1.slip, vanish: E.FIP1.vanish, vanishLoss: E.FIP1.vanishLoss, wOf: (P) => 1 / P.n,
  };
  if (mode === "hsiglcf") {
    // 배선 점검(성과 미계산): 상관·탐욕 순서를 날짜 문자열 기반으로 다시 계산해 월말 24개 이상에서 대조.
    const cS0 = E.startOf(LCF1, false), mes = E.monthEndIdx.filter((c) => c >= cS0), step = Math.max(1, Math.floor(mes.length / 24)), P = lcfHy.P0;
    const corr2 = (a: string, b: string, c: number): number => { const A = h.byCode.get(a) as S, B = h.byCode.get(b) as S, xs: number[] = [], ys: number[] = []; for (let t = c - P.cw + 1; t <= c; t++) { const d = CAL[t], p = CAL[t - 1], i = A.idx.get(d), j = A.idx.get(p), u = B.idx.get(d), v = B.idx.get(p); if (i === undefined || j === undefined || u === undefined || v === undefined || !(A.close[i] > 0 && A.close[j] > 0 && B.close[u] > 0 && B.close[v] > 0)) continue; xs.push(A.close[i] / A.close[j] - 1); ys.push(B.close[u] / B.close[v] - 1); } const n = xs.length; if (n < P.cm) return Number.NaN; const mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; } return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : Number.NaN; };
    let chk = 0, bad = 0, short = 0;
    for (let j = 0; j < mes.length; j += step) {
      const c = mes[j], L = E.fipList(c, P).map((x) => x.code), rest = L.slice(0, P.pool), exp = rest.length ? [rest.shift() as string] : [];
      while (rest.length) { let best = "", bv = Infinity; for (const x of rest) { let s0 = 0; for (const y of exp) { const v = corr2(y, x, c); s0 += Number.isFinite(v) ? v : 1; } if (s0 < bv - 1e-12) { bv = s0; best = x; } } exp.push(best); rest.splice(rest.indexOf(best), 1); }
      const got = lcfOrder(c, P).slice(0, exp.length); chk++; if (got.join() !== exp.join()) bad++; if (L.length < P.pool) short++;
    }
    console.log(`[점검 LCF1] 첫 신호일 ${CAL[cS0]}(첫 체결 ${CAL[cS0 + 1]}) | 선택 순서 독립 재계산 ${chk}건 불일치 ${bad} | FIP 순위표가 풀 ${P.pool} 미만 ${short}건`);
    if (bad) throw new Error("LCF1 배선 점검 실패 — 중단");
  }
  const sigs: { id: string; def: Strat<any>; P0: any; nbs: [string, Record<string, number>][]; startDef?: Strat<any> }[] = mode === "hsigsm" ? [smFip] : mode === "hsiglcf" ? [{ id: "LCF1", def: LCF1 as Strat<any>, P0: lcfHy.P0, nbs: [] }] : mode === "hsigfnt" ? [ // eslint-disable-line @typescript-eslint/no-explicit-any
    { id: "FNT1", def: FNT1, P0: fntHy.P0, nbs: fntHy.nbs as [string, Record<string, number>][] },
  ] : [
    { id: "FIP1", def: E.FIP1, P0: FIP1_P0, nbs: AX2_HYPS.FIP1.nbs as [string, Record<string, number>][] },
    { id: "RM1", def: E.RM1, P0: B5_RM_P0, nbs: B5_RM_NB as [string, Record<string, number>][] },
  ];
  console.log(`\n=== [HSIG] ${holdout ? "2001~2010 위성 신호 확인 검증" : "2011~2026 같은 방식(거래대금 상위 200, 정보용)"} — ${mode} | 거래일 ${h.nCal}일 ${CAL[0]}~${h.dataEnd} | 종목 ${h.stocks.length}개 | 의심 종목-일 0% 처리 ${nZero}건 ===`);

  if (mode === "hsigpre") {
    const x = extra as NonNullable<typeof extra>;
    // §8-1 생존 편향
    const del = x.items.filter((it) => it.kindDate);
    // 사전등록 §1: "KIS 마지막 시세 행" = 수집 직후 원 응답 행(거래량 0 행 포함, §2 처리 전). 거래량 > 0 행 기준도 함께 보인다(정보용).
    const gapOf = (it: Item, raw = true): { last: string; gap: number } => { const kd = it.kindDate as string; const ds = raw ? (x.rawDates.get(it.code) ?? []).filter((d) => d <= kd) : (h.byCode.get(it.code)?.dates ?? []).filter((d) => d <= kd); const last = ds[ds.length - 1] ?? ""; const gap = last ? CAL.filter((d) => d > last && d < kd).length : Number.POSITIVE_INFINITY; return { last, gap }; };
    const byY = new Map<string, Item[]>(); for (const it of [...del].sort((a, b) => (a.code < b.code ? -1 : 1))) { const y = (it.kindDate as string).slice(0, 4); (byY.get(y) ?? byY.set(y, []).get(y) as Item[]).push(it); }
    const sample: Item[] = []; for (let r = 0; sample.length < HSIG_SURV_SAMPLE && r < 10; r++) for (const y of [...byY.keys()].sort()) { const a = byY.get(y) as Item[]; if (a[r] && sample.length < HSIG_SURV_SAMPLE) sample.push(a[r]); }
    console.log(`\n[§8-1] 생존 편향 점검 — 표본 ${sample.length}개(폐지 연도별 고르게, 코드 순; 기준 = 원 응답 마지막 행, 괄호는 거래량 > 0 마지막 행)\n| 코드 | 이름 | KIND 폐지일 | 마지막 시세 행(원 응답) | 그 사이 거래일 | 판정(≤ ${HSIG_SURV_MAX_GAP_DAYS}) | 거래량 > 0 마지막 행(사이 거래일) |\n|---|---|---|---|---|---|---|`);
    let ok = 0, okV = 0; for (const it of sample) { const g = gapOf(it), gv = gapOf(it, false); const pass = g.gap <= HSIG_SURV_MAX_GAP_DAYS; if (pass) ok++; if (gv.gap <= HSIG_SURV_MAX_GAP_DAYS) okV++; console.log(`| ${it.code} | ${it.kindName ?? it.name} | ${it.kindDate} | ${g.last || "-"} | ${Number.isFinite(g.gap) ? g.gap : "-"} | ${pass ? "O" : "X"} | ${gv.last || "-"}(${Number.isFinite(gv.gap) ? gv.gap : "-"}) |`); }
    console.log(`(정보용) 거래량 > 0 행 기준 표본 통과 ${okV}/${sample.length}`);
    const allG = del.map((it) => gapOf(it)), withPx = allG.filter((g) => g.last).length, near = allG.filter((g) => g.gap <= HSIG_SURV_MAX_GAP_DAYS).length;
    console.log(`표본 통과 ${ok}/${sample.length}(기준 ≥ ${HSIG_SURV_MIN_OK}) → ${ok >= HSIG_SURV_MIN_OK ? "통과" : "실패 — 멈춤"} | 전체 폐지 보통주 ${del.length}개 중 시세 있음 ${withPx}(${f2((withPx / del.length) * 100)}%), 폐지 전 ${HSIG_SURV_MAX_GAP_DAYS}거래일 안까지 있음 ${near}(${f2((near / del.length) * 100)}%)`);
    // §8-2 자료 집계
    console.log(`\n[§8-2] 자료: 목록 ${x.items.length}종목 중 시세 있음 ${h.stocks.length}, 폐지 종목 중 시세 있음 ${withPx}, 거래량 0 행(버림) ${x.volZero}, 0% 처리 ${nZero}, 제외(스팩·리츠·명시) ${k.excluded.size}: ${[...k.excluded].map((c) => { const it = x.items.find((z) => z.code === c); return `${c} ${[it?.name, it?.kindName, it?.kisName].filter(Boolean).join("/")}`; }).join(", ")}`);
    // §8-3 유니버스
    const sigMes = E.monthEndIdx.filter((c) => c >= 253);
    const sizes = sigMes.map((c) => E.rank200(c).list.length), delSet = new Set(del.map((it) => it.code));
    let delMonths = 0; for (const c of sigMes) for (const s of E.rank200(c).list) if (delSet.has(s.code) && s.last < h.dataEnd) delMonths++;
    console.log(`\n[§8-3] 유니버스 U(t): 신호 월말 ${sigMes.length}개 크기 최소 ${Math.min(...sizes)} · 최대 ${Math.max(...sizes)} (200 아닌 달 ${sizes.filter((z) => z !== HSIG_UNIV_N).length}) | 기간 중 폐지된 종목이 U에 든 종목·월 ${delMonths} | 시장 요인 이음: ${HSIG_SPLICE_LAST_K200} ${f2((h.bhRet.get(HSIG_SPLICE_LAST_K200) ?? NaN) * 100)}%(코스피200) · 다음 거래일 ${CAL[CAL.indexOf(HSIG_SPLICE_LAST_K200) + 1]} ${f2((h.bhRet.get(CAL[CAL.indexOf(HSIG_SPLICE_LAST_K200) + 1]) ?? NaN) * 100)}%(069500) | 시장 요인 결측 거래일 ${CAL.filter((d, i) => i > 0 && !h.bhRet.has(d)).length}`);
    console.log(`  예: ${[sigMes[0], sigMes[Math.floor(sigMes.length / 2)], sigMes[sigMes.length - 1]].map((c) => `${CAL[c]} 1~3위 ${E.rank200(c).list.slice(0, 3).map((s) => k.nameOf.get(s.code)).join("·")} · 200위 60일 평균 거래대금 ${f2((E.rank200(c).list[199]?.mcapRow[E.rank200(c).list[199].idx.get(CAL[c]) as number] ?? NaN) / 1e8)}억`).join(" | ")}`);
    // §8-4 시작일
    for (const sg of sigs) { const c0 = E.startOf(sg.def, false); console.log(`[§8-4] ${sg.id} 첫 신호일 ${CAL[c0]} · 첫 체결 ${CAL[c0 + 1]}`); }
    // §8-5 신호 독립 재계산(날짜 문자열 기반)
    const meList = sigMes.filter((_, i) => i % Math.max(1, Math.floor(sigMes.length / HSIG_RECALC_MONTHS)) === 0).slice(0, HSIG_RECALC_MONTHS + 2);
    let chk = 0, bad = 0, selBad = 0;
    const indepFip = (s: S, d: string): number => { const e = CAL.indexOf(d), days = CAL.slice(e - FIP1_P0.a + 1, e + 1); let n = 0, pos = 0, neg = 0; for (const dd of days) { const pd = CAL[CAL.indexOf(dd) - 1]; const i = s.idx.get(dd), j = s.idx.get(pd); if (i === undefined || j === undefined) continue; const r = s.close[i] / s.close[j] - 1; n++; if (r > 0) pos++; else if (r < 0) neg++; } return n >= FIP1_P0.minA ? (pos - neg) / n : NaN; };
    const indepRm = (s: S, d: string): number => { const e = CAL.indexOf(d), xs: number[] = [], ys: number[] = []; let lastC = NaN; const cl = new Map<string, number>(); for (let t = 0; t <= e; t++) { const i = s.idx.get(CAL[t]); if (i !== undefined) lastC = s.close[i]; cl.set(CAL[t], lastC); } for (let t = e - B5_RM_P0.start; t <= e - B5_RM_P0.skip; t++) { const dd = CAL[t], pd = CAL[t - 1]; const x0 = h.bhRet.get(dd); if (x0 === undefined || !s.idx.has(dd) || !s.idx.has(pd)) continue; xs.push(x0); ys.push((cl.get(dd) as number) / (cl.get(pd) as number) - 1); } const n = xs.length; if (n < B5_RM_P0.minValid) return NaN; const mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0; for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; } const beta = sxy / sxx, alpha = my - beta * mx; let sse = 0; for (let i = 0; i < n; i++) sse += (ys[i] - alpha - beta * xs[i]) ** 2; const sd = Math.sqrt(sse / (n - 1)); return sd > 0 ? (Math.sqrt(n) * alpha) / sd : NaN; };
    for (const c of meList) {
      const U = E.rank200(c).list, d = CAL[c];
      const ef = E.fipList(c, FIP1_P0), mf = new Map(ef.map((z) => [z.code, z.x])), er = E.rmSorted(c, B5_RM_P0), mr = new Map(er.map((z) => [z.code, z.sc]));
      const fipI: { code: string; x: number }[] = [], rmI: { code: string; x: number }[] = [];
      for (const s of U) {
        const a = indepFip(s, d), b = mf.get(s.code) ?? NaN; chk++; if (!(Number.isNaN(a) && Number.isNaN(b)) && !(Math.abs(a - b) <= HSIG_RECALC_TOL)) bad++; if (Number.isFinite(a)) fipI.push({ code: s.code, x: a });
        const a2 = indepRm(s, d), b2 = mr.get(s.code) ?? NaN; chk++; if (!(Number.isNaN(a2) && Number.isNaN(b2)) && !(Math.abs(a2 - b2) <= HSIG_RECALC_TOL * Math.max(1, Math.abs(a2)))) bad++; if (Number.isFinite(a2)) rmI.push({ code: s.code, x: a2 });
      }
      const rk = new Map(U.map((s, i) => [s.code, i]));
      const top = (a: { code: string; x: number }[], n: number): string => [...a].sort((p, q) => q.x - p.x || (rk.get(p.code) as number) - (rk.get(q.code) as number)).slice(0, n).map((z) => z.code).sort().join();
      if (top(fipI, FIP1_P0.n) !== ef.slice(0, FIP1_P0.n).map((z) => z.code).sort().join()) selBad++;
      if (top(rmI, B5_RM_P0.n) !== er.slice(0, B5_RM_P0.n).map((z) => z.code).sort().join()) selBad++;
    }
    console.log(`[§8-5] 신호 독립 재계산: 월말 ${meList.length}개 × U 종목 × 2신호 = ${chk}값, 불일치 ${bad} | 상위 선정(FIP1 30·RM1 20) 불일치 ${selBad} → ${bad === 0 && selBad === 0 ? "통과" : "실패"}`);
    // §8-6 유니버스 독립 재계산
    let ub = 0; const umes = sigMes.filter((_, i) => i % Math.max(1, Math.floor(sigMes.length / HSIG_UNIV_RECALC_MONTHS)) === 0).slice(0, HSIG_UNIV_RECALC_MONTHS);
    for (const c of umes) {
      const d = CAL[c], e = c, days = CAL.slice(e - HSIG_TV_WINDOW + 1, e + 1), m = k.membAt(d);
      // 0% 처리는 수정 종가를 바꾸므로 거래대금은 처리 전 값(tv = 받은 수정 종가 × 수정 거래량)으로 계산 — 엔진 순위 값과 같은 기준
      const cand2 = h.stocks.filter((s) => s.idx.has(d) && m?.get(s.code) === "KOSPI" && !k.excluded.has(s.code)).map((s) => ({ code: s.code, v: days.reduce((a, dd) => { const i = s.idx.get(dd); return a + (i === undefined ? 0 : s.tv[i]); }, 0) / HSIG_TV_WINDOW })).sort((p, q) => q.v - p.v || (p.code < q.code ? -1 : 1));
      const A = new Set(cand2.slice(0, HSIG_UNIV_N).map((z) => z.code)), B = E.rank200(c).list.map((s) => s.code);
      if (B.length !== A.size || B.some((x2) => !A.has(x2))) ub++;
    }
    console.log(`[§8-6] 유니버스 독립 재계산: 월말 ${umes.length}개 중 불일치 ${ub} → ${ub === 0 ? "통과" : "실패"}`);
    console.log(`\n외부 요청 0 | 성과 미계산 | 시험 번호 없음`);
    return;
  }

  if (mode === "hsiginfo") {
    // 정보용 진단(판정·정의 변경 없음, 검증 재실행 아님): 2001~2010 무작위 중앙값이 유니버스 동일 비중보다 크게 높은 이유 점검.
    const cS = E.startOf(E.FIP1, false), from = CAL[cS + 1], FULL: Win = { from, to: "9999-12-31" };
    const sig = new Set(E.monthEndIdx.filter((c) => c >= cS));
    // (1) 동일 비중 변형: 행 없는 날을 건너뛴 움직임(정지 뒤 재개 등)을 마지막 종가부터 이어 반영, (2) 그중 FIP1 후보군(점수 있는 종목)만
    const ewVar = (poolOnly: boolean): Ser => { const dates: string[] = [], ret: number[] = []; let mem: S[] = []; const lastPx = new Map<string, number>();
      for (let c = cS + 1; c < h.nCal; c++) { let s0 = 0, n = 0; for (const st2 of mem) { const i = st2.idx.get(CAL[c]); const lp = lastPx.get(st2.code); n++; if (i !== undefined && lp !== undefined) { s0 += st2.close[i] / lp - 1; lastPx.set(st2.code, st2.close[i]); } } dates.push(CAL[c]); ret.push(n ? (s0 / n) * 100 : 0);
        if (sig.has(c - 1)) { const L = E.rank200(c - 1).list, pool = poolOnly ? new Set(E.fipList(c - 1, FIP1_P0).map((z) => z.code)) : null; mem = L.filter((st2) => !pool || pool.has(st2.code)); lastPx.clear(); for (const st2 of mem) { const i = st2.idx.get(CAL[c]); if (i !== undefined) lastPx.set(st2.code, st2.close[i]); else { const j = [...st2.dates].reverse().find((d) => d <= CAL[c]); if (j) lastPx.set(st2.code, st2.close[st2.idx.get(j) as number]); } } } }
      return { dates, ret }; };
    const a = h.st(ewVar(false), FULL), b = h.st(ewVar(true), FULL);
    console.log(`[정보] 유니버스 동일 비중 변형(연속 ${from}~): 정지 건너뛴 움직임 반영 ${f2(a.cagr)} / ${f2(a.mdd)} · 그중 FIP1 후보군만 ${f2(b.cagr)} / ${f2(b.mdd)} (검증 표의 동일 비중은 연속 거래일 수익만 셈)`);
    // (3) 유니버스 종목의 정지(2거래일 이상 행 없음) 뒤 재개 움직임
    const jumps: { code: string; d0: string; d1: string; r: number }[] = [];
    const inU = new Set<string>(); for (const c of sig) for (const st2 of E.rank200(c).list) inU.add(st2.code);
    for (const st2 of h.stocks) { if (!inU.has(st2.code)) continue; for (let i = 1; i < st2.dates.length; i++) { const g = (h.calIdx.get(st2.dates[i]) as number) - (h.calIdx.get(st2.dates[i - 1]) as number); if (g >= 2 && st2.dates[i] > from) { const r = st2.close[i] / st2.close[i - 1] - 1; if (Math.abs(r) > 0.5) jumps.push({ code: st2.code, d0: st2.dates[i - 1], d1: st2.dates[i], r }); } } }
    jumps.sort((x, y) => Math.abs(y.r) - Math.abs(x.r));
    console.log(`[정보] 유니버스에 든 적 있는 종목의 정지 뒤 재개 움직임 |수익률| > 50%: ${jumps.length}건(상승 ${jumps.filter((j) => j.r > 0).length} · 하락 ${jumps.filter((j) => j.r < 0).length}) | 큰 순: ${jumps.slice(0, 12).map((j) => `${k.nameOf.get(j.code)}(${j.code}) ${j.d0}→${j.d1} ${f2(j.r * 100)}%`).join(", ")}`);
    // (4) 신호·무작위 1회의 손익 상위 거래
    for (const [nm, def, P0] of [["FIP1", E.FIP1, FIP1_P0], ["RM1", E.RM1, B5_RM_P0]] as const) {
      const r = E.runS(def as Strat<any>, P0, cS, null, { lag: 1, detail: true }); // eslint-disable-line @typescript-eslint/no-explicit-any
      const tr = [...r.trades, ...r.open].map((t) => ({ t, ret: t.proceeds / t.spend - 1 })).sort((x, y) => y.ret - x.ret);
      console.log(`[정보] ${nm} 거래 수익률 상위 8: ${tr.slice(0, 8).map((x) => `${k.nameOf.get(x.t.code)} ${CAL[x.t.entryC]}→${CAL[x.t.exitC]} ${f2(x.ret * 100)}%`).join(", ")} | 하위 5: ${tr.slice(-5).map((x) => `${k.nameOf.get(x.t.code)} ${f2(x.ret * 100)}%`).join(", ")}`);
    }
    console.log(`\n외부 요청 0 | 정보용 진단(판정 변경 없음)`);
    return;
  }
  // ---- 검증 실행(hsigrun) / 2011~2026 같은 방식(hsigmain) ----
  const holdSamplesOf = (def: Strat<any>, cS: number, run: RebalRun): number[] => { const days = E.sigDays(def, false).filter((c) => c >= cS); const out: number[] = []; for (const t of [...run.trades, ...run.open]) out.push(Math.max(1, days.filter((d) => d > t.entryC - 1 && d <= t.exitC - 1).length)); return out; }; // eslint-disable-line @typescript-eslint/no-explicit-any
  const randomS = (def: Strat<any>, P: any, cS: number, rng: () => number, ordersByDay: Map<number, number>, hold: number[]): RebalRun => { // eslint-disable-line @typescript-eslint/no-explicit-any
    const days = E.sigDays(def, false).filter((c) => c >= cS), jOf = new Map(days.map((c, j) => [c, j])), exp = new Map<string, number>();
    return rebalSim(E.env(cS), { slipOf: (code, c) => def.slip(code, c, 1), vanish: def.vanish, vanishLoss: def.vanishLoss }, {
      isSignal: (c) => jOf.has(c),
      targetsAt: (c) => {
        const j = jOf.get(c) as number;
        for (const [code, e] of [...exp]) if (e <= j) exp.delete(code);
        const kk = ordersByDay.get(c) ?? 0;
        if (kk > 0) { const pl = def.pool(c, P).filter((code) => !exp.has(code)); for (let a = 0; a < Math.min(kk, pl.length); a++) { const m = a + Math.floor(rng() * (pl.length - a)); [pl[a], pl[m]] = [pl[m], pl[a]]; exp.set(pl[a], j + hold[Math.floor(rng() * hold.length)]); } }
        return new Map([...exp.keys()].map((code) => [code, def.wOf(P)] as [string, number]));
      },
      stockOf: (code) => h.byCode.get(code),
    }, { lag: 1 });
  };
  const ewOf = (cS: number): Ser => { // 유니버스 동일 비중(월말 U(t), 비용 없음, 정보용)
    const sig = E.monthEndIdx.filter((c) => c >= cS), dates: string[] = [], ret: number[] = [];
    let mem: S[] = [];
    for (let c = cS + 1; c < h.nCal; c++) { // 신호일 다음 거래일 종가에 바꿔 담고 그다음 날부터 수익(신호 체결과 같은 시점)
      let s0 = 0, n = 0; for (const s of mem) { const i = s.idx.get(CAL[c]); const j = s.idx.get(CAL[c - 1]); n++; if (i !== undefined && j !== undefined) s0 += s.close[i] / s.close[j] - 1; }
      dates.push(CAL[c]); ret.push(n ? (s0 / n) * 100 : 0);
      if (sig.includes(c - 1)) mem = E.rank200(c - 1).list;
    }
    return { dates, ret };
  };
  const wins = (from: string): [string, Win][] => holdout ? [["연속", { from, to: "9999-12-31" }], ["구간 1", { from, to: HSIG_W1_TO }], ["구간 2", { from: HSIG_W2_FROM, to: "9999-12-31" }]] : [["연속", { from, to: "9999-12-31" }], ["2011-02~2016", { from, to: "2016-12-31" }], ["2017~2021", { from: "2017-01-01", to: "2021-12-31" }], ["2022~", { from: "2022-01-01", to: "9999-12-31" }]];
  const verdict: string[] = [];
  for (const sg of sigs) {
    const cS = E.startOf(sg.startDef ?? sg.def, false), from = CAL[cS + 1], W = wins(from);
    const base = E.runS(sg.def, sg.P0, cS, null, { lag: 1, detail: true }), lag2 = E.runS(sg.def, sg.P0, cS, null, { lag: 2 });
    const hold = holdSamplesOf(sg.def, cS, base), ob = new Map<number, number>(); for (const c of base.entryCs) ob.set(c - 1, (ob.get(c - 1) ?? 0) + 1);
    const rng = mulberry32(HSIG_SEED), draws: number[][] = [];
    for (let i = 0; i < HSIG_DRAWS; i++) { const r = randomS(sg.def, sg.P0, cS, rng, ob, hold); draws.push(W.map(([, w]) => h.st(r, w).cagr)); }
    const med = (j: number): number => { const a = draws.map((x) => x[j]).sort((p, q) => p - q); return a[Math.floor(a.length / 2)]; };
    const q95 = (j: number): number => { const a = draws.map((x) => x[j]).sort((p, q) => p - q); return a[Math.floor(a.length * 0.95)]; };
    const sts = W.map(([, w]) => h.st(base, w)), pct = (draws.filter((x) => x[0] < sts[0].cagr).length / draws.length) * 100;
    const ew = ewOf(cS), bench = holdout ? (extra as NonNullable<typeof extra>).k200 : h.bhP;
    console.log(`\n##### ${sg.id} — ${holdout ? "2001~2010" : "2011~2026"} 거래대금 상위 200 유니버스 | 첫 신호 ${CAL[cS]} · 첫 체결 ${from} | 진입 ${base.entryCs.filter((c) => CAL[c] >= from).length}건 #####`);
    console.log(`| 구간 | ${sg.id} CAGR / MDD | 무작위 중앙값 · 95분위 | 하루 지연 CAGR / MDD | 유니버스 동일 비중 CAGR / MDD | 초과 CAGR(대 동일 비중) | ${holdout ? "코스피200 지수" : "069500"} CAGR / MDD |\n|---|---|---|---|---|---|---|`);
    W.forEach(([nm, w], j) => { const l2 = h.st(lag2, w), e2 = h.st(ew, w), b2 = h.st(bench, w); console.log(`| ${nm} ${w.from}~${w.to > h.dataEnd ? h.dataEnd : w.to} | ${f2(sts[j].cagr)} / ${f2(sts[j].mdd)} | ${f2(med(j))} · ${f2(q95(j))} | ${f2(l2.cagr)} / ${f2(l2.mdd)} | ${f2(e2.cagr)} / ${f2(e2.mdd)} | ${f2(sts[j].cagr - e2.cagr)} | ${f2(b2.cagr)} / ${f2(b2.mdd)} |`); });
    const p1 = pct >= HSIG_PCT_MIN, p2 = W.slice(1).every((_, j) => sts[j + 1].cagr > med(j + 1));
    console.log(`무작위 대조(F 방식 ${HSIG_DRAWS}회, 시드 ${HSIG_SEED}): 연속 백분위 **${f2(pct)}**(기준 ≥ ${HSIG_PCT_MIN}) · 최소 ${f2(Math.min(...draws.map((x) => x[0])))} · 최대 ${f2(Math.max(...draws.map((x) => x[0])))} | 구간별 신호 − 무작위 중앙값: ${W.slice(1).map(([nm], j) => `${nm} ${f2(sts[j + 1].cagr - med(j + 1))}%p`).join(" · ")}`);
    if (holdout) { const v = p1 && p2 ? "확인" : "미확인"; verdict.push(`${sg.id}: P1 ${p1 ? "O" : "X"}(백분위 ${f2(pct)}) · P2 ${p2 ? "O" : "X"} → **${v}**`); console.log(`주 판정(사전등록 §6): P1 ${p1 ? "O" : "X"} · P2 ${p2 ? "O" : "X"} → **${v}**`); }
    console.log(`이웃값(정보용, 연속 CAGR / MDD): ${sg.nbs.map(([lb, ch]) => { const r = E.runS(sg.def, { ...sg.P0, ...ch }, cS, null, { lag: 1 }); const x = h.st(r, W[0][1]); return `${lb} ${f2(x.cagr)} / ${f2(x.mdd)}`; }).join(" | ")}`);
    console.log(`연 회전율 ${f2(sts[0].turnover)}% · 비용 합계 ${f2(sts[0].cost)}% · 평균 보유 ${f2(sts[0].avgN)}종목 | 연도별 수익(신호 − 동일 비중 %p): ${[...new Set(base.dates.filter((d) => d >= from).map((d) => d.slice(0, 4)))].map((y) => `${y} ${f2(h.yearRet(base, Number(y)))}(${f2(h.yearRet(base, Number(y)) - h.yearRet(ew, Number(y)))})`).join(" · ")}`);
  }
  if (holdout) console.log(`\n=== [HSIG] 주 판정 요약 ===\n${verdict.join("\n")}`);
  else console.log(`\n(기존 K200P 판본 참고: FIP1 9.22 / 53.85 · RM1 7.82 / 68.57 — 시험 365·294 재생성 값, 다중 검정 보정 연구)`);
  console.log(`\n외부 요청 0 | 시험 번호 없음(확인 검증, 누적 536에 더하지 않음)`);
}

/** 검증 2차 정정 규칙 집계(정정 전, 성과 미계산): 걸리는 종목-일 수·분류·대표 사례. */
async function tab2(h: Harness, k: K200PInfo, flags: GapFlag[], caN: Record<string, number>, k200: Ser): Promise<void> {
  const CAL = h.CAL, runStart = CAL.find((d) => d >= "2001-01-01") as string;
  const E = makeDs13Engine(h, k, { runStart, windows: [["구간 1", CAL[CAL.indexOf(runStart) + 1], HSIG_W1_TO], ["구간 2", HSIG_W2_FROM, "9999-12-31"]] });
  const inU = new Set<string>(); for (const c of E.monthEndIdx.filter((x) => x >= 253)) for (const st of E.rank200(c).list) inU.add(st.code);
  const nm = (c: string): string => k.nameOf.get(c) ?? c;
  console.log(`\n=== [HSIG2-TAB] 검증 2차 정정 규칙 집계(정정 전 수정 종가, 성과 미계산) — 가격제한폭 2000~2010 ±15%(+허용 0.5%p), 예외 = 상장 첫 수익률·소멸 직전 7행·제외 종목 ===`);
  console.log(`예탁원 기업 행위 날짜 기록: ${Object.entries(caN).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([a, n]) => `${a} ${n}`).join(" · ")}`);
  const row = (lab: string, f: GapFlag[]): string => { const z = f.filter((x) => !x.ca), kept = f.filter((x) => x.ca); const b = (a: GapFlag[], lo: number, hi: number): number => a.filter((x) => Math.abs(x.r) > lo && Math.abs(x.r) <= hi).length; return `| ${lab} | ${f.length} | **${z.length}** | ${kept.length} | ${b(z, 0, 0.3)} · ${b(z, 0.3, 1)} · ${b(z, 1, 1e9)} | ${b(kept, 0, 0.3)} · ${b(kept, 0.3, 1)} · ${b(kept, 1, 1e9)} |`; };
  console.log("| 대상 | 걸린 종목-일 | 0% 처리(기록 없음) | 유지(기록 있음) | 0% 처리 |r| 15.5~30% · 30~100% · 100% 초과 | 유지 |r| 같은 구간 |\n|---|---|---|---|---|---|");
  console.log(row("전 종목, 연속 거래일", flags.filter((x) => x.gap < 2)));
  console.log(row("전 종목, 정지 뒤 재개일(2거래일 이상 공백)", flags.filter((x) => x.gap >= 2)));
  console.log(row("유니버스에 든 적 있는 종목 전체", flags.filter((x) => inU.has(x.code))));
  console.log(row("그중 정지 뒤 재개일", flags.filter((x) => inU.has(x.code) && x.gap >= 2)));
  const big = flags.filter((x) => inU.has(x.code) && x.gap >= 2 && Math.abs(x.r) > 0.5);
  console.log(`1차 진단과 같은 범위(유니버스 종목, 정지 뒤 재개, |수익률| > 50%): ${big.length}건 → 0% 처리 ${big.filter((x) => !x.ca).length} · 유지 ${big.filter((x) => x.ca).length}`);
  const top = (a: GapFlag[], n: number): string => [...a].sort((p, q) => Math.abs(q.r) - Math.abs(p.r)).slice(0, n).map((x) => `${nm(x.code)}(${x.code}) ${x.prev}→${x.date} ${(x.r * 100).toFixed(1)}%${x.ca ? ` [${x.ca}]` : ""}`).join(", ");
  console.log(`\n대표 사례 — 0% 처리(기록 없음) 큰 순: ${top(flags.filter((x) => !x.ca && inU.has(x.code)), 12)}`);
  console.log(`대표 사례 — 유지(기록 있음) 큰 순: ${top(flags.filter((x) => x.ca && inU.has(x.code)), 12)}`);
  console.log(`\n1차 진단 상위 12 사례의 처리: ${HSIG2_PROBE_CODES.map((c) => { const f = flags.filter((x) => x.code === c).sort((p, q) => Math.abs(q.r) - Math.abs(p.r))[0]; return f ? `${nm(c)} ${f.date} ${(f.r * 100).toFixed(0)}% → ${f.ca ? `유지[${f.ca}]` : "0%"}` : `${nm(c)} (걸림 없음)`; }).join(" | ")}`);
  const bk = k200.ret.filter((r, i) => Math.abs(r / 100) > 0.155 && k200.dates[i] <= "2015-06-14").length, bm = h.bhP.ret.filter((r) => Math.abs(r / 100) > 0.155).length;
  console.log(`벤치마크: 코스피200 지수 일간 |수익률| > 15.5% ${bk}일 · 시장 요인(코스피200→069500) ${bm}일 | 기존 연속 거래일 규칙(1차) 0% 처리 526건과 비교: 이번 규칙의 연속 거래일 0% 처리 ${flags.filter((x) => x.gap < 2 && !x.ca).length}건`);
  console.log(`\n외부 요청 0 | 정정 후 성과 미계산`);
}
