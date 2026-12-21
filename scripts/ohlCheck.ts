/**
 * [임시 연구 — 병합 금지] 시가·고가·저가 정비(시험 아님) — docs/research/ohl-correction.md. research-batch5.ts의 only=ohlrun에서 부른다.
 * 원본 Parquet는 고치지 않고 보정 표(종목, 날짜, 계수, 출처)만 만들어 Storage에 올린 뒤 C1~C5를 점검한다. 외부 API 호출 0, DB 쓰기 0.
 */
import { loadAllStockSeriesFromParquet } from "@/lib/stockDailyPricesStorage";
import { loadPriceOverrides, PRICE_CORRECTION_ON } from "@/lib/priceCorrection";
import { downloadBuf, uploadBuf, storageUsage, MiB } from "@/lib/nBookStore";
import { DQ_LIMIT_CHANGE_DATE, DQ_LIMIT_BEFORE, DQ_LIMIT_AFTER, DQ_LIMIT_TOL, DQ_LISTING_MAX_ROW, DQ_LIQUIDATION_ROWS } from "@/lib/dataQualityConfig";
import type { K200PInfo } from "@/lib/ds13Engine";
import {
  OHL_ADJUST_PATH, OHL_MAX_MIB, OHL_STORAGE_STOP_MIB, OHL_C1_MAX, OHL_C2_MAX, OHL_C3_MAX, OHL_C4_ROW_MIN, OHL_C4_STOCK_MIN,
  OHL_SAMPLE_EACH, OHL_SEED, OHL_REL_TOL, OHL_FROM_MONTH,
} from "@/lib/ohlConfig";
import { zeroSuspects, suspectLog, mulberry32, SNAP_END, ZERO_SUSPECT_ON, type Harness, type S } from "./researchHarness";

type Src = "adj" | "k200p17" | "suspect";
type Row = [string, string, number, Src];
interface Raw { tradeDate: string; openPrice: number; highPrice: number; lowPrice: number; closePrice: number }

const pct = (a: number, b: number): string => (b ? `${((a / b) * 100).toFixed(4)}%` : "-");
const limOf = (d: string): number => (d <= DQ_LIMIT_CHANGE_DATE ? DQ_LIMIT_BEFORE : DQ_LIMIT_AFTER);
/** 그 행 날짜보다 뒤 날짜인 표 행의 계수 곱. */
const factorFn = (list: Row[] | undefined): ((d: string) => number) => (d) => { let f = 1; if (list) for (const r of list) if (r[1] > d) f *= r[2]; return f; };
const byCodeOf = (rows: Row[]): Map<string, Row[]> => { const m = new Map<string, Row[]>(); for (const r of rows) (m.get(r[0]) ?? m.set(r[0], []).get(r[0]) as Row[]).push(r); return m; };
const same = (a: number, b: number): boolean => Math.abs(a - b) <= OHL_REL_TOL * Math.max(Math.abs(a), Math.abs(b), 1e-12);

export async function ohlRun(h: Harness, k: K200PInfo): Promise<void> {
  if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON || !SNAP_END) throw new Error("correct=k200p17, zero=1, 고정 스냅샷이 필요하다 — 중단");
  zeroSuspects(h, k.excluded);
  const snapEnd: string = SNAP_END, { CAL } = h, dataEnd = h.dataEnd;
  console.log(`\n=== [OHL] 시가·고가·저가 정비 점검(시험 아님) | 데이터 ${CAL[0]}~${dataEnd} | 종목 ${h.stocks.length}개 ===`);

  // 원 Parquet를 다시 읽는다(하네스 값과 따로).
  const rawSeries = await loadAllStockSeriesFromParquet(2010, Number(snapEnd.slice(0, 4)));
  const raw = new Map<string, Raw[]>();
  for (const s of h.stocks) raw.set(s.code, (rawSeries.get(s.code) ?? []).filter((r) => r.tradeDate <= snapEnd).map((r) => ({ tradeDate: r.tradeDate, openPrice: r.openPrice, highPrice: r.highPrice, lowPrice: r.lowPrice, closePrice: r.closePrice })));
  rawSeries.clear();
  for (const s of h.stocks) { const l = raw.get(s.code) as Raw[]; if (l.length !== s.dates.length || l.some((r, i) => r.tradeDate !== s.dates[i])) throw new Error(`원 자료와 하네스 날짜가 다르다: ${s.code}`); }

  // ---- 보정 표(하네스와 따로 만든 계수) ----
  const table: Row[] = [];
  for (const s of h.stocks) for (const e of h.adjustments.get(s.code) ?? []) table.push([s.code, e.eventDate, e.factor, "adj"]);
  const closesOf = (code: string, list: Row[]): number[] => { const f = factorFn(list); return (raw.get(code) as Raw[]).map((r) => r.closePrice * f(r.tradeDate)); };
  for (const o of await loadPriceOverrides()) {
    const l = raw.get(o.code); if (!l) continue;
    const c = closesOf(o.code, table.filter((r) => r[0] === o.code)), i = l.findIndex((r) => r.tradeDate === o.date);
    if (i < 1) throw new Error(`보정 대상 행 없음: ${o.code} ${o.date}`);
    table.push([o.code, o.date, c[i] / (1 + o.ret) / c[i - 1], "k200p17"]);
  }
  const before = byCodeOf(table), sus: Row[] = [];
  for (const s of h.stocks) {
    if (k.excluded.has(s.code)) continue;
    const c = closesOf(s.code, before.get(s.code) ?? []), n = c.length, vanished = s.last < dataEnd, evs = (h.adjustments.get(s.code) ?? []).map((e) => e.eventDate);
    for (let i = DQ_LISTING_MAX_ROW + 1; i < n; i++) {
      if (vanished && i >= n - DQ_LIQUIDATION_ROWS) continue;
      const d = s.dates[i], p = s.dates[i - 1];
      if ((h.calIdx.get(d) as number) - (h.calIdx.get(p) as number) !== 1 || !(c[i] > 0 && c[i - 1] > 0)) continue;
      if (Math.abs(c[i] / c[i - 1] - 1) <= limOf(d) + DQ_LIMIT_TOL || evs.some((x) => x > p && x <= d)) continue;
      sus.push([s.code, d, c[i] / c[i - 1], "suspect"]);
    }
  }
  table.push(...sus);
  const susKey = new Set(sus.map((r) => `${r[0]}|${r[1]}`)), logKey = new Set(suspectLog.map((x) => `${x.code}|${x.date}`));
  const susDiff = [...susKey].filter((x) => !logKey.has(x)).length + [...logKey].filter((x) => !susKey.has(x)).length;
  const count = (src: Src): number => table.filter((r) => r[3] === src).length;
  console.log(`보정 표: ${table.length}행 = adj ${count("adj")} + k200p17 ${count("k200p17")} + suspect ${count("suspect")} | 의심 종목-일 하네스 목록과 차이 ${susDiff}`);

  // ---- 저장(상한 확인) 뒤 다시 읽기 ----
  const body = Buffer.from(JSON.stringify({ version: 1, createdAt: new Date().toISOString(), dataEnd, doc: "docs/research/ohl-correction.md", columns: ["code", "date", "factor", "src"], rows: table }));
  const u0 = await storageUsage();
  if (body.length > OHL_MAX_MIB * MiB || u0.total + body.length >= OHL_STORAGE_STOP_MIB * MiB) throw new Error(`Storage 상한: 보정 표 ${(body.length / MiB).toFixed(2)} MiB, 현재 전체 ${(u0.total / MiB).toFixed(2)} MiB — 올리지 않고 중단`);
  await uploadBuf(OHL_ADJUST_PATH, body);
  const back = await downloadBuf(OHL_ADJUST_PATH);
  if (!back) throw new Error("저장한 보정 표를 다시 읽지 못했다");
  const stored = byCodeOf((JSON.parse(Buffer.from(back).toString("utf8")) as { rows: Row[] }).rows);
  const u1 = await storageUsage();
  console.log(`저장: ${OHL_ADJUST_PATH} ${(body.length / MiB).toFixed(3)} MiB | Storage 전체 ${(u0.total / MiB).toFixed(2)} → ${(u1.total / MiB).toFixed(2)} MiB(정지선 ${OHL_STORAGE_STOP_MIB})`);

  // ---- K200P 사용 행 ----
  const used = new Map<string, Set<number>>();
  const mes = h.monthEnds.filter((d) => d.slice(0, 7) >= OHL_FROM_MONTH);
  mes.forEach((m, j) => {
    const to = mes[j + 1] ?? dataEnd;
    for (const s of k.kAt(m)) {
      let set = used.get(s.code); if (!set) { set = new Set(); used.set(s.code, set); }
      for (let c = (h.calIdx.get(m) as number) + 1; c < h.nCal && CAL[c] <= to; c++) { const i = s.idx.get(CAL[c]); if (i !== undefined) set.add(i); }
    }
  });
  const nm = (c: string): string => k.nameOf.get(c) ?? c;

  // ---- C1·C2·C3 ----
  interface Cnt { rows: number; c1: number; c2: number; c3: number; c3n: number }
  const zero = (): Cnt => ({ rows: 0, c1: 0, c2: 0, c3: 0, c3n: 0 });
  const U = zero(), A = zero(), ex: Record<string, string[]> = { c1: [], c2: [], c3: [] }, byYear = new Map<string, Cnt>();
  for (const s of h.stocks) {
    const set = used.get(s.code), n = s.dates.length, vanished = s.last < dataEnd;
    for (let i = 0; i < n; i++) {
      const o = s.open[i], hi = s.high[i], lo = s.low[i], cl = s.close[i], d = s.dates[i], isU = set?.has(i) ?? false;
      const bad1 = !(lo > 0 && lo <= Math.min(o, cl) * (1 + OHL_REL_TOL) && Math.max(o, cl) <= hi * (1 + OHL_REL_TOL));
      const bad2 = !(o > 0 && hi > 0 && lo > 0);
      let inC3 = false, bad3 = false;
      if (i > DQ_LISTING_MAX_ROW && !(vanished && i >= n - DQ_LIQUIDATION_ROWS) && o > 0 && s.close[i - 1] > 0 && (h.calIdx.get(d) as number) - (h.calIdx.get(s.dates[i - 1]) as number) === 1) {
        inC3 = true; bad3 = Math.abs(o / s.close[i - 1] - 1) > limOf(d) + DQ_LIMIT_TOL;
      }
      const tgt = [A]; if (isU) { tgt.push(U); const y = d.slice(0, 4); let c = byYear.get(y); if (!c) { c = zero(); byYear.set(y, c); } tgt.push(c); }
      for (const c of tgt) { c.rows++; if (bad1) c.c1++; if (bad2) c.c2++; if (inC3) c.c3n++; if (bad3) c.c3++; }
      if (isU) {
        const tag = `${nm(s.code)}(${s.code}) ${d} 시 ${o.toFixed(1)} 고 ${hi.toFixed(1)} 저 ${lo.toFixed(1)} 종 ${cl.toFixed(1)}`;
        if (bad1 && ex.c1.length < 8) ex.c1.push(tag);
        if (bad2 && ex.c2.length < 8) ex.c2.push(tag);
        if (bad3 && ex.c3.length < 8) ex.c3.push(`${tag} (전일 종가 ${s.close[i - 1].toFixed(1)})`);
      }
    }
  }
  console.log(`\n| 대상 | 행 | C1 순서 위반 | C2 결측 | C3 갭 초과(대상 행) |\n|---|---|---|---|---|`);
  for (const [lab, c] of [["K200P 사용 행", U], ["전 종목(정보용)", A], ...[...byYear.entries()].sort().map(([y, c]) => [y, c] as const)] as [string, Cnt][]) console.log(`| ${lab} | ${c.rows} | ${c.c1} (${pct(c.c1, c.rows)}) | ${c.c2} (${pct(c.c2, c.rows)}) | ${c.c3} / ${c.c3n} (${pct(c.c3, c.c3n)}) |`);
  console.log(`예: C1 ${ex.c1.join(" ; ") || "-"}\n예: C2 ${ex.c2.join(" ; ") || "-"}\n예: C3 ${ex.c3.join(" ; ") || "-"}`);

  // ---- C4 ----
  const vanishedAll = h.stocks.filter((s) => s.last < dataEnd), vanishedU = vanishedAll.filter((s) => (used.get(s.code)?.size ?? 0) > 0);
  let c4ok = 0; const c4bad: string[] = [];
  for (const s of vanishedU) {
    const idx = [...(used.get(s.code) as Set<number>)], good = idx.filter((i) => s.open[i] > 0 && s.high[i] > 0 && s.low[i] > 0).length / idx.length;
    if (good >= OHL_C4_ROW_MIN) c4ok++; else if (c4bad.length < 8) c4bad.push(`${nm(s.code)}(${s.code}) ${(good * 100).toFixed(1)}%`);
  }
  console.log(`\nC4 상장폐지(자료 끝 전 소멸): 전 종목 ${vanishedAll.length}개, K200P에 든 적 있는 것 ${vanishedU.length}개 중 OHL 완전 비율 ≥ ${OHL_C4_ROW_MIN * 100}%인 것 ${c4ok}개(${pct(c4ok, vanishedU.length)})${c4bad.length ? ` | 미달 예: ${c4bad.join(", ")}` : ""}`);

  // ---- C5 ----
  const pool: [S, number][] = [];
  for (const s of h.stocks) for (const i of used.get(s.code) ?? []) pool.push([s, i]);
  const tableBy = byCodeOf(table), aff: [S, number][] = [], oth: [S, number][] = [];
  for (const [s, i] of pool) (factorFn(tableBy.get(s.code))(s.dates[i]) !== 1 ? aff : oth).push([s, i]);
  const rng = mulberry32(OHL_SEED);
  const draw = (a: [S, number][]): [S, number][] => { const b = [...a]; const m = Math.min(OHL_SAMPLE_EACH, b.length); for (let t = 0; t < m; t++) { const j = t + Math.floor(rng() * (b.length - t)); [b[t], b[j]] = [b[j], b[t]]; } return b.slice(0, m); };
  const sample = [...draw(aff), ...draw(oth)];
  let c5 = 0; const srcN: Record<Src, number> = { adj: 0, k200p17: 0, suspect: 0 };
  for (const [s, i] of sample) {
    const r = (raw.get(s.code) as Raw[])[i], f = factorFn(tableBy.get(s.code))(s.dates[i]), g = factorFn(stored.get(s.code))(s.dates[i]);
    for (const src of ["adj", "k200p17", "suspect"] as Src[]) if ((tableBy.get(s.code) ?? []).some((x) => x[3] === src && x[1] > s.dates[i])) srcN[src]++;
    const pairs: [number, number][] = [[r.openPrice, s.open[i]], [r.highPrice, s.high[i]], [r.lowPrice, s.low[i]], [r.closePrice, s.close[i]]];
    if (pairs.some(([x, y]) => !same(x * f, y) || !same(x * g, y))) c5++;
  }
  // 정보용: 전 행 대조(표본과 같은 방식, 저장한 표)
  let allBad = 0, allN = 0;
  for (const s of h.stocks) { const f = factorFn(stored.get(s.code)), l = raw.get(s.code) as Raw[]; for (let i = 0; i < l.length; i++) { const g = f(s.dates[i]); allN++; if (!same(l[i].openPrice * g, s.open[i]) || !same(l[i].highPrice * g, s.high[i]) || !same(l[i].lowPrice * g, s.low[i]) || !same(l[i].closePrice * g, s.close[i])) allBad++; } }
  console.log(`C5 독립 재계산: 표본 ${sample.length}건(보정 영향 ${Math.min(OHL_SAMPLE_EACH, aff.length)} + 그 밖 ${Math.min(OHL_SAMPLE_EACH, oth.length)}; 영향 표본의 출처 adj ${srcN.adj}·k200p17 ${srcN.k200p17}·suspect ${srcN.suspect}), 불일치 ${c5} | 모집단 K200P 사용 행 ${pool.length}(보정 영향 ${aff.length}) | 정보용 전 행 대조 ${allN}행 중 불일치 ${allBad}`);

  // ---- 판정 ----
  const r1 = U.c1 / U.rows, r2 = U.c2 / U.rows, r3 = U.c3 / U.c3n, r4 = vanishedU.length ? c4ok / vanishedU.length : 1;
  const v = { C1: r1 <= OHL_C1_MAX, C2: r2 <= OHL_C2_MAX, C3: r3 <= OHL_C3_MAX, C4: r4 >= OHL_C4_STOCK_MIN, C5: c5 === 0 };
  console.log(`\n판정: ${Object.entries(v).map(([n, p]) => `${n} ${p ? "O" : "X"}`).join(" · ")} → **${Object.values(v).every(Boolean) ? "신뢰 가능" : "신뢰 불가"}**`);
  console.log(`2001~2010 확인 자료(research/hsig)에는 시가·고가·저가가 없어 점검 대상 아님 | 외부 요청 0 | 시험 번호 없음 | DB 쓰기 0`);
}
