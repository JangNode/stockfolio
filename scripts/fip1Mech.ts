/**
 * [임시 연구 — 병합 금지, 정보용, 시험 번호 없음] FIP1 원리 분석(2026-12-16 사용자 지시, docs/research/fip1-mechanism.md).
 * research-batch5.ts only=fmech(2011~2026, 시험과 같은 데이터 표준: correct=k200p17·zero=1)와 holdoutSig.ts only=hsigchar(2001~2010, 검증 2차 정정 기준)에서 부른다.
 * 외부 API 호출 0, 연구 DB 쓰기 0, Storage 쓰기 0(읽기만: 다중 검정 계열·공매도·신용잔고·자본 자료). 판정 없음.
 *
 * 1) 특성 비교: 월말마다 FIP1이 실제로 고른 30종목(시뮬레이션 목표표) vs 나머지 K200P. 변동성(252일)·MAX(21일 최대 일간 상승)·왜도(252일)·회전율(60일)·
 *    시총·PBR·직전 12개월 수익률·공매도 거래대금 비중(20일)·신용 융자 잔고율(20일). 월별 중앙값 차이와 K200P 안 백분위 평균.
 * 2) 수익 분해: 월간 FIP1 초과수익(069500 대비)을 RM1·LV1·MX1(MAX)·VB1(저PBR) 초과수익과 시총 요인(K200P 하위 100 − 상위 100 동일 비중)에 회귀.
 * 3) 투기성 종목 회피 가설: 투기성 지표(MAX·변동성·회전율) K200P 상위 20%를 FIP1 후보에서 뺀 경우 vs 뺀 종목만, K200P 전체에서도 같은 비교.
 */
import { gunzipSync } from "node:zlib";
import { downloadBuf, nBucket } from "@/lib/nBookStore";
import { windowMean, type R18Series } from "@/lib/autoRound18Sig";
import { FIP1_P0 } from "@/lib/fip1cForwardConfig";
import type { makeDs13Engine, K200PInfo, Strat } from "@/lib/ds13Engine";
import { f2, avg, median, type Harness, type S, type Ser, type Win } from "./researchHarness";

type Engine = ReturnType<typeof makeDs13Engine>;
type FipP = typeof FIP1_P0;

/** 정보용 분석 상수(이 문서 전용). */
const M = {
  volDays: 252, maxDays: 21, turnDays: 60, retDays: 252, shortDays: 20, shortMin: 10, creditDays: 20, creditMin: 15,
  specTopFrac: 0.2, sizeSplit: 100, mtPrefix: "research/mt/v1",
  mtIds: { FIP1: 365, RM1: 294, LV1: 223, MX1: 353, VB1: 311 } as Record<string, number>,
  shortBan: [["2020-03-16", "2021-05-02"], ["2023-11-06", "2025-03-30"]] as [string, string][],
};

export interface MechCtx {
  h: Harness; k: K200PInfo; E: Engine; label: string;
  windows: [string, string, string][];
  /** 2011~2026에서만: 원 시총(억원)이 있음 — 회전율·시총·PBR 계산. 2001~2010은 시총이 없어 거래대금으로 대신한다. */
  mcapOk: boolean;
  pbrAt?: (c: number, s: S) => number;
  short?: Map<string, { sv: Float64Array; tv: Float64Array }>;
  credit?: Map<string, R18Series>;
}

const rets = (h: Harness, s: S, c: number, n: number): number[] => {
  const out: number[] = [];
  for (let k = Math.max(c - n + 1, 1); k <= c; k++) {
    const i = s.idx.get(h.CAL[k]), j = s.idx.get(h.CAL[k - 1]);
    if (i === undefined || j === undefined || !(s.close[i] > 0) || !(s.close[j] > 0)) continue;
    out.push(s.close[i] / s.close[j] - 1);
  }
  return out;
};
const sd = (a: number[]): number => { const m = avg(a); return Math.sqrt(a.reduce((x, z) => x + (z - m) ** 2, 0) / Math.max(a.length - 1, 1)); };
const skew = (a: number[]): number => { const m = avg(a), s = sd(a); if (!(s > 0) || a.length < 3) return Number.NaN; return a.reduce((x, z) => x + ((z - m) / s) ** 3, 0) / a.length; };
const rowLe = (h: Harness, s: S, c: number): number | undefined => { for (let k = c; k >= Math.max(c - 10, 0); k--) { const i = s.idx.get(h.CAL[k]); if (i !== undefined) return i; } return undefined; };

type Feat = "vol" | "max" | "skew" | "turn" | "mcap" | "pbr" | "ret12" | "short" | "credit";
const FEAT_LABEL: Record<Feat, string> = {
  vol: "변동성(252일, 연 %)", max: "MAX(21일 최대 일간 상승 %)", skew: "왜도(252일)", turn: "회전율(60일 평균 거래대금 ÷ 시총, 일 %)", mcap: "시총(조원)",
  pbr: "PBR", ret12: "직전 12개월 수익률 %", short: "공매도 거래대금 비중(20일 %)", credit: "신용 융자 잔고율(20일 %)",
};

function featOf(x: MechCtx, s: S, c: number, f: Feat): number {
  const { h } = x;
  const i = s.idx.get(h.CAL[c]);
  if (i === undefined) return Number.NaN;
  switch (f) {
    case "vol": { const r = rets(h, s, c, M.volDays); return r.length >= 200 ? sd(r) * Math.sqrt(252) * 100 : Number.NaN; }
    case "skew": { const r = rets(h, s, c, M.volDays); return r.length >= 200 ? skew(r) : Number.NaN; }
    case "max": { const r = rets(h, s, c, M.maxDays); return r.length >= 15 ? Math.max(...r) * 100 : Number.NaN; }
    case "ret12": { const j = rowLe(h, s, c - M.retDays); return j !== undefined && s.close[j] > 0 ? (s.close[i] / s.close[j] - 1) * 100 : Number.NaN; }
    case "turn": {
      let n = 0, sum = 0;
      for (let k = Math.max(c - M.turnDays + 1, 0); k <= c; k++) { const t = s.idx.get(h.CAL[k]); n++; if (t !== undefined) sum += s.tv[t] > 0 ? s.tv[t] : s.raw[t] * s.vol[t]; } // 2015~2022 기존 행은 trading_value가 0 — lib/pitUniverse.ts tradingValueWon과 같이 원주가×거래량으로 대체
      const tv = sum / Math.max(n, 1);
      return x.mcapOk ? (s.mcapRow[i] > 0 ? (tv / (s.mcapRow[i] * 1e8)) * 100 : Number.NaN) : tv / 1e8; // 2001~2010: 60일 평균 거래대금(억원)
    }
    case "mcap": return x.mcapOk && s.mcapRow[i] > 0 ? s.mcapRow[i] / 1e4 : Number.NaN;
    case "pbr": return x.pbrAt ? x.pbrAt(c, s) : Number.NaN;
    case "short": {
      const d = h.CAL[c];
      if (!x.short || M.shortBan.some(([a, b]) => d >= a && d <= b)) return Number.NaN;
      const z = x.short.get(s.code); if (!z) return Number.NaN;
      let n = 0, sv = 0, tv = 0;
      for (let k = Math.max(c - M.shortDays + 1, 0); k <= c; k++) if (Number.isFinite(z.sv[k]) && z.tv[k] > 0) { n++; sv += z.sv[k]; tv += z.tv[k]; }
      return n >= M.shortMin ? (sv / tv) * 100 : Number.NaN;
    }
    case "credit": return x.credit ? windowMean(x.credit.get(s.code), h.CAL[Math.max(c - M.creditDays, 0)], h.CAL[c], M.creditMin) : Number.NaN;
  }
}

/** 시뮬레이션이 실제로 쓴 FIP1 목표표(월말 → 종목). */
function fip1Targets(x: MechCtx): Map<number, string[]> {
  const { E } = x, tg = new Map<number, string[]>();
  const wrapped: Strat<FipP> = { ...E.FIP1, targets: (c, held, P, m, sw) => { const t = E.FIP1.targets(c, held, P, m, sw); tg.set(c, [...t.keys()]); return t; } };
  const cS = E.startOf(E.FIP1, false);
  E.runS(wrapped, FIP1_P0, cS, null, { lag: 1 });
  return tg;
}

export function fip1MechChars(x: MechCtx): Map<number, string[]> {
  const { h, E } = x;
  const tg = fip1Targets(x);
  const months = [...tg.keys()].sort((a, b) => a - b);
  const feats: Feat[] = x.mcapOk ? ["vol", "max", "skew", "turn", "mcap", "pbr", "ret12", "short", "credit"] : ["vol", "max", "skew", "turn", "ret12"];
  console.log(`\n=== [FMECH-1] ${x.label}: FIP1 선정 30종목 vs 나머지 K200P 특성 (월말 ${months.length}개 ${h.CAL[months[0]]}~${h.CAL[months[months.length - 1]]}) ===`);
  console.log("값 = 월별 중앙값의 평균. 백분위 = 선정 종목의 K200P 안 백분위(0 = 가장 낮음, 100 = 가장 높음) 평균. '선정 > 나머지' = 선정 중앙값이 더 큰 달의 비율.");
  if (!x.mcapOk) console.log("2001~2010: 시총이 없어 회전율 자리에 60일 평균 거래대금(억원)을 쓰고, 시총·PBR·공매도·신용은 계산하지 않는다(유니버스 = 60일 평균 거래대금 상위 200).");
  const wins: [string, string, string][] = [["전체", "0000-00-00", "9999-12-31"], ...x.windows];
  for (const [wn, a, b] of wins) {
    const ms = months.filter((c) => h.CAL[c] >= a && h.CAL[c] <= b);
    if (!ms.length) continue;
    console.log(`\n[${wn}] 월말 ${ms.length}개\n| 특성 | 월 수 | 선정 | 나머지 | 차이 | 선정 백분위 | 선정 > 나머지 |\n|---|---|---|---|---|---|---|`);
    for (const f of feats) {
      const selM: number[] = [], restM: number[] = [], pct: number[] = [];
      let gt = 0;
      for (const c of ms) {
        const sel = new Set(tg.get(c) as string[]);
        const all = E.rank200(c).list.map((s) => ({ code: s.code, v: featOf(x, s, c, f) })).filter((z) => Number.isFinite(z.v));
        const sv = all.filter((z) => sel.has(z.code)).map((z) => z.v), rv = all.filter((z) => !sel.has(z.code)).map((z) => z.v);
        if (sv.length < 10 || rv.length < 30) continue;
        const ms1 = median(sv), mr = median(rv);
        selM.push(ms1); restM.push(mr); if (ms1 > mr) gt++;
        const sorted = all.map((z) => z.v).sort((p, q) => p - q);
        for (const v of sv) { let lo = 0, hi = sorted.length; while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] < v) lo = m + 1; else hi = m; } pct.push((lo / Math.max(sorted.length - 1, 1)) * 100); }
      }
      if (!selM.length) { console.log(`| ${FEAT_LABEL[f]} | 0 | - | - | - | - | - |`); continue; }
      const d = f === "mcap" || f === "pbr" ? 3 : 2, fx = (v: number): string => (Number.isFinite(v) ? v.toFixed(d) : "-");
      console.log(`| ${f === "turn" && !x.mcapOk ? "60일 평균 거래대금(억원)" : FEAT_LABEL[f]} | ${selM.length} | ${fx(avg(selM))} | ${fx(avg(restM))} | ${fx(avg(selM) - avg(restM))} | ${f2(avg(pct))} | ${f2((gt / selM.length) * 100)}% |`);
    }
  }
  return tg;
}

// ---------------- 2) 수익 분해 ----------------
interface MtLine { id: string; trial: number; dates: string[]; ret: number[] }
async function loadMt(): Promise<Map<string, Ser>> {
  const { data: files, error } = await nBucket().list(M.mtPrefix, { limit: 1000 });
  if (error) throw new Error(`다중 검정 계열 목록 실패: ${error.message}`);
  const want = new Map(Object.entries(M.mtIds).map(([id, t]) => [`${t}|${id}`, id]));
  const out = new Map<string, Ser>();
  let bytes = 0;
  for (const nm of (files ?? []).map((f) => f.name).filter((n) => n.endsWith(".jsonl.gz")).sort()) {
    const b = await downloadBuf(`${M.mtPrefix}/${nm}`);
    if (!b) continue;
    bytes += b.byteLength;
    for (const l of gunzipSync(Buffer.from(b)).toString("utf8").split("\n").filter(Boolean)) {
      const o = JSON.parse(l) as MtLine, key = `${o.trial}|${o.id}`;
      if (o.id === "069500" && !out.has("069500")) out.set("069500", { dates: o.dates, ret: o.ret });
      const id = want.get(key);
      if (id && !out.has(id)) out.set(id, { dates: o.dates, ret: o.ret });
    }
  }
  console.log(`다중 검정 계열 읽기: ${(bytes / 1048576).toFixed(2)} MiB, 찾은 계열 ${[...out.keys()].join("·")}`);
  for (const id of ["069500", ...Object.keys(M.mtIds)]) if (!out.has(id)) throw new Error(`계열 ${id} 없음`);
  return out;
}
const monthly = (s: Ser): Map<string, number> => { const m = new Map<string, number>(); s.dates.forEach((d, i) => { const k = d.slice(0, 7); m.set(k, (1 + (m.get(k) ?? 0)) * (1 + s.ret[i] / 100) - 1); }); return m; };

/** 최소제곱(절편 포함): 계수·t값·R². */
function ols(y: number[], X: number[][]): { b: number[]; t: number[]; r2: number } {
  const n = y.length, p = X[0].length + 1, A = X.map((r) => [1, ...r]);
  const XtX = Array.from({ length: p }, (_, i) => Array.from({ length: p }, (_, j) => A.reduce((s, r) => s + r[i] * r[j], 0)));
  const Xty = Array.from({ length: p }, (_, i) => A.reduce((s, r, k) => s + r[i] * y[k], 0));
  const inv = XtX.map((r, i) => [...r, ...Array.from({ length: p }, (_, j) => (i === j ? 1 : 0))]);
  for (let i = 0; i < p; i++) {
    let piv = i; for (let r = i + 1; r < p; r++) if (Math.abs(inv[r][i]) > Math.abs(inv[piv][i])) piv = r;
    [inv[i], inv[piv]] = [inv[piv], inv[i]];
    const d = inv[i][i]; for (let j = 0; j < 2 * p; j++) inv[i][j] /= d;
    for (let r = 0; r < p; r++) if (r !== i) { const f = inv[r][i]; for (let j = 0; j < 2 * p; j++) inv[r][j] -= f * inv[i][j]; }
  }
  const Inv = inv.map((r) => r.slice(p));
  const b = Inv.map((r) => r.reduce((s, v, j) => s + v * Xty[j], 0));
  const res = A.map((r, k) => y[k] - r.reduce((s, v, j) => s + v * b[j], 0));
  const sse = res.reduce((s, v) => s + v * v, 0), my = avg(y), sst = y.reduce((s, v) => s + (v - my) ** 2, 0);
  const s2 = sse / Math.max(n - p, 1);
  return { b, t: b.map((v, j) => v / Math.sqrt(s2 * Inv[j][j])), r2: 1 - sse / sst };
}

/** 시총 요인: 월말 K200P 하위 100(시총 101~200위) 동일 비중 − 상위 100 동일 비중, 다음 거래일부터 종가 수익(비용 없음). */
function sizeFactor(x: MechCtx): Ser {
  const { h, E } = x, dates: string[] = [], ret: number[] = [];
  const mes = E.monthEndIdx.filter((c) => c >= 253);
  for (let q = 0; q < mes.length; q++) {
    const list = E.rank200(mes[q]).list, big = list.slice(0, M.sizeSplit), small = list.slice(M.sizeSplit);
    const end = q + 1 < mes.length ? mes[q + 1] : h.nCal - 1;
    for (let c = mes[q] + 1; c <= end; c++) {
      const r = (g: S[]): number => { const a: number[] = []; for (const s of g) { const i = s.idx.get(h.CAL[c]), j = s.idx.get(h.CAL[c - 1]); if (i !== undefined && j !== undefined && s.close[j] > 0) a.push(s.close[i] / s.close[j] - 1); } return a.length ? avg(a) : 0; };
      dates.push(h.CAL[c]); ret.push((r(small) - r(big)) * 100);
    }
  }
  return { dates, ret };
}

export async function fip1MechRegress(x: MechCtx): Promise<void> {
  const mt = await loadMt();
  const size = sizeFactor(x);
  const bm = monthly(mt.get("069500") as Ser), mm = new Map<string, Map<string, number>>();
  for (const id of Object.keys(M.mtIds)) mm.set(id, monthly(mt.get(id) as Ser));
  const sz = monthly(size);
  const run = (label: string, fac: string[], from: string): void => {
    const months = [...(mm.get("FIP1") as Map<string, number>).keys()].filter((k) => k >= from && k <= "2026-09" && bm.has(k) && sz.has(k) && fac.every((f) => f === "SIZE" || (mm.get(f) as Map<string, number>).has(k))).sort();
    const ex = (id: string, k: string): number => (id === "SIZE" ? (sz.get(k) as number) : (mm.get(id) as Map<string, number>).get(k) as number - (bm.get(k) as number));
    const y = months.map((k) => ex("FIP1", k)), X = months.map((k) => fac.map((f) => ex(f, k)));
    const o = ols(y, X);
    const mY = avg(y) * 12 * 100, alpha = o.b[0] * 12 * 100;
    const parts = fac.map((f, j) => `${f} β ${o.b[j + 1].toFixed(2)}(t ${o.t[j + 1].toFixed(1)}, 기여 ${f2(o.b[j + 1] * avg(X.map((r) => r[j])) * 12 * 100)}%p)`);
    console.log(`| ${label} | ${months[0]}~${months[months.length - 1]} (${months.length}개월) | ${f2(mY)} | ${f2(alpha)} (t ${o.t[0].toFixed(2)}) | ${f2(mY - alpha)} | ${f2(o.r2 * 100)}% | ${parts.join("; ")} |`);
  };
  console.log(`\n=== [FMECH-2] FIP1 월간 초과수익(069500 대비) 회귀 — 계열은 다중 검정 재생성 계열(시험과 같은 정의·비용), 시총 요인 SIZE = K200P 시총 101~200위 − 1~100위 동일 비중(비용 없음) ===`);
  console.log("연 % = 월 평균 × 12. 설명된 부분 = 초과수익 평균 − 절편(알파).\n| 모형 | 기간 | FIP1 초과 연 % | 알파 연 % | 설명된 부분 연 %p | R² | 계수 |\n|---|---|---|---|---|---|---|");
  run("RM1·LV1·MX1·SIZE", ["RM1", "LV1", "MX1", "SIZE"], "2011-02");
  run("RM1·LV1·MX1·VB1·SIZE", ["RM1", "LV1", "MX1", "VB1", "SIZE"], "2011-07");
  for (const f of ["RM1", "LV1", "MX1", "VB1", "SIZE"]) run(`${f} 단독`, [f], f === "VB1" ? "2011-07" : "2011-02");
  const corr = (a: number[], b: number[]): number => { const ma = avg(a), mb = avg(b); return a.reduce((s, v, i) => s + (v - ma) * (b[i] - mb), 0) / Math.sqrt(a.reduce((s, v) => s + (v - ma) ** 2, 0) * b.reduce((s, v) => s + (v - mb) ** 2, 0)); };
  const ks = [...(mm.get("FIP1") as Map<string, number>).keys()].filter((k) => k >= "2011-07" && k <= "2026-09" && bm.has(k) && sz.has(k) && (mm.get("VB1") as Map<string, number>).has(k)).sort();
  const exs = (id: string): number[] => ks.map((k) => (id === "SIZE" ? (sz.get(k) as number) : (mm.get(id) as Map<string, number>).get(k) as number - (bm.get(k) as number)));
  console.log(`\n월간 초과수익 상관(2011-07~2026-09): ${["RM1", "LV1", "MX1", "VB1", "SIZE"].map((f) => `FIP1–${f} ${corr(exs("FIP1"), exs(f)).toFixed(2)}`).join(" · ")}`);
}

// ---------------- 3) 투기성 종목 회피 ----------------
export function fip1MechSpec(x: MechCtx, wins: [string, Win][], tg: Map<number, string[]>): void {
  const { h, E } = x;
  const cS = E.startOf(E.FIP1, false);
  const specMemo = new Map<string, Set<string>>();
  const specSet = (c: number, f: Feat | "combo"): Set<string> => {
    const key = `${c}|${f}`, hit = specMemo.get(key);
    if (hit) return hit;
    const list = E.rank200(c).list, n = Math.round(list.length * M.specTopFrac);
    let sc: { code: string; v: number }[];
    if (f === "combo") {
      const pr = (g: Feat): Map<string, number> => { const a = list.map((s) => ({ code: s.code, v: featOf(x, s, c, g) })).filter((z) => Number.isFinite(z.v)).sort((p, q) => p.v - q.v); return new Map(a.map((z, i) => [z.code, i / Math.max(a.length - 1, 1)])); };
      const ps = (["max", "vol", "turn"] as Feat[]).map(pr);
      sc = list.map((s) => ({ code: s.code, v: avg(ps.map((m) => m.get(s.code) ?? Number.NaN).filter(Number.isFinite)) })).filter((z) => Number.isFinite(z.v));
    } else sc = list.map((s) => ({ code: s.code, v: featOf(x, s, c, f) })).filter((z) => Number.isFinite(z.v));
    const out = new Set(sc.sort((p, q) => q.v - p.v || (p.code < q.code ? -1 : 1)).slice(0, n).map((z) => z.code));
    specMemo.set(key, out);
    return out;
  };
  const counts = new Map<string, number[]>();
  const mk = (id: string, pick: (c: number, held: ReadonlySet<string>, P: FipP) => string[]): Strat<FipP> => ({
    ...E.FIP1, id,
    targets: (c, held, P, m) => { const codes = pick(c, held, P); (counts.get(id) ?? counts.set(id, []).get(id) as number[]).push(codes.length); return codes.length ? E.equalW(codes, 1 / codes.length, m) : new Map(); },
  });
  const fipCodes = (c: number, P: FipP): string[] => E.fipList(c, P).map((z) => z.code);
  console.log(`\n=== [FMECH-3] 투기성 종목 회피 가설(정보용, 판정 없음) — 투기성 = K200P 안 지표 상위 ${M.specTopFrac * 100}%, 월말 신호·다음 거래일 종가 체결, FIP1과 같은 비용·슬리피지·소멸 규칙 ===`);
  console.log("A = FIP1 후보(신호값 순, 유지 규칙 그대로)에서 투기성 종목을 뺀 30종목 · B = FIP1 원래 선정 30 중 투기성 종목만(없는 달은 현금) · C = K200P에서 투기성 종목을 뺀 동일 비중 · D = K200P 투기성 종목만 동일 비중");
  const base = E.runS(E.FIP1, FIP1_P0, cS, null, { lag: 1 });
  const head = `| 지표 | 포트폴리오 | 평균 종목 수 | ${wins.map(([n]) => `${n} CAGR/MDD`).join(" | ")} |\n|---|---|---|${wins.map(() => "---").join("|")}|`;
  console.log(head);
  const row = (ind: string, nm: string, run: { dates: string[]; ret: number[] }, n: string): void => console.log(`| ${ind} | ${nm} | ${n} | ${wins.map(([, w]) => { const s = h.st(run, w); return `${f2(s.cagr)} / ${f2(s.mdd)}`; }).join(" | ")} |`);
  row("-", "FIP1(기준)", base, "30");
  const bm = { dates: h.bhP.dates, ret: h.bhP.ret };
  row("-", "069500", bm, "-");
  for (const f of ["max", "vol", "turn", "combo"] as (Feat | "combo")[]) {
    const nm = f === "combo" ? "복합(MAX·변동성·회전율 백분위 평균)" : FEAT_LABEL[f as Feat];
    const A = mk(`A-${f}`, (c, held, P) => { const sp = specSet(c, f); return E.pickKeep(fipCodes(c, P).filter((code) => !sp.has(code)), held, P.n, P.keepRank); });
    const B = mk(`B-${f}`, (c) => { const sp = specSet(c, f); return (tg.get(c) ?? []).filter((code) => sp.has(code)); });
    const C = mk(`C-${f}`, (c) => { const sp = specSet(c, f); return E.rank200(c).list.map((s) => s.code).filter((code) => !sp.has(code)); });
    const D = mk(`D-${f}`, (c) => [...specSet(c, f)]);
    for (const [lbl, def] of [["A 후보 − 투기성", A], ["B 선정 중 투기성만", B], ["C K200P − 투기성", C], ["D K200P 투기성만", D]] as [string, Strat<FipP>][]) {
      const r = E.runS(def, FIP1_P0, cS, null, { lag: 1 });
      const cs = counts.get(def.id) ?? [];
      row(nm, lbl, r, `${f2(avg(cs))}${lbl.startsWith("B") ? ` (0종목 달 ${cs.filter((v) => v === 0).length}/${cs.length})` : ""}`);
    }
  }
}
