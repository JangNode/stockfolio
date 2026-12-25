/**
 * [임시 점검 — 병합 금지] KRX Open API 대체 경로(공공데이터포털 금융위원회 시세)를 KRX와 대조한다.
 * 기준은 연구 브랜치 docs/research/krx-eol.md §3-2(자료를 보기 전에 고정). DB·Storage 쓰기 0.
 *
 * FSC_MODE
 * - probe  : 항목·시작 연도·시장별 종목 수·상장폐지 종목(옛 날짜 7개). 호출 약 20건
 * - rows   : 가격 파일에 있는 FSC_ROWS_FROM 이후 모든 거래일의 전 종목을 받아 .fsc-cache에 둔다(이미 있는 날은 건너뜀)
 * - compare: 최근 60거래일 종가·시가총액·상장주식수·거래량(거래량 0 종목 포함), 069500·지수 종가, 월말 코스피 목록
 * - mkcache: .fsc-cache로 가격 파일(2025·2026)을 만들어 .parquet-cache-fsc에 둔다(신호 계산을 새 자료로 돌리기 위해)
 * - selftest: 새 자료 대신 가격 파일의 행을 넣어 도구 자체를 시험한다(외부 호출 없음)
 * - time   : FSC_TARGET(기준일) 자료가 올라오는 시각을 잰다(5분 간격, FSC_UNTIL까지)
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { parquetWriteBuffer } from "hyparquet-writer";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { buildFingerprint } from "@/lib/parquetDiskCache";
import { downloadYearPrices, type StockDailyPriceRow } from "@/lib/stockDailyPricesStorage";
import { getIndexPriceSeries } from "@/lib/betaPriceHistoryStorage";
import { fetchFscAll, fetchFscEtfCloses, fetchFscIndexCloses, fetchFscPage, fetchFscStockDay, fscCallCount, scrubFscKey, toStockRow, type FscStockRow } from "@/lib/fscMarketData";
import type { FscOp } from "@/lib/fscConfig";

const BUCKET = "stock-daily-prices";
const ROWS_DIR = ".fsc-cache", KRX_DIR = ".parquet-cache", OUT_DIR = ".parquet-cache-fsc";
const ROWS_FROM = "2025-01-02", COMPARE_DAYS = 60, KRX_GAP_MS = 400;
const OLD_DATES = ["2020-01-02", "2020-07-01", "2021-07-01", "2022-07-01", "2023-07-03", "2024-07-01", "2025-07-01"];
const MONTH_ENDS = ["2026-09-30", "2026-10-30", "2026-11-30"];
const KRX = "https://data-dbg.krx.co.kr/svc/apis";
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const kst = (): string => new Date().toLocaleString("sv-SE", { timeZone: "Asia/Seoul" });
const n = (x: number): string => x.toLocaleString("en-US");
const listed = (r: FscStockRow): boolean => r.market === "KOSPI" || r.market === "KOSDAQ";

let krxCalls = 0;
async function krx(ep: string, d: string): Promise<Record<string, string>[]> {
  const hm = kst().slice(11, 16);
  if (hm >= "14:00" && hm < "15:40") throw new Error("14:00~15:40에는 KRX를 부르지 않는다");
  for (let a = 0; ; a++) {
    await sleep(KRX_GAP_MS);
    krxCalls++;
    try {
      const r = await fetch(`${KRX}/${ep}?basDd=${d.replaceAll("-", "")}`, { headers: { AUTH_KEY: process.env.KRX_API_KEY ?? "" }, signal: AbortSignal.timeout(60_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return ((await r.json()) as { OutBlock_1?: Record<string, string>[] }).OutBlock_1 ?? [];
    } catch (e) {
      if (a >= 2) throw new Error(`KRX ${ep} ${d}: ${(e as Error).message}`);
      await sleep(5000 * (a + 1));
    }
  }
}

const rowsFile = (d: string): string => path.join(ROWS_DIR, `${d}.json.gz`);
const FIELDS = ["code", "name", "market", "close", "open", "high", "low", "volume", "tradingValue", "marketCapWon", "listedShares"] as const;
async function saveDay(d: string, rows: FscStockRow[]): Promise<void> {
  await fs.mkdir(ROWS_DIR, { recursive: true });
  await fs.writeFile(rowsFile(d), gzipSync(JSON.stringify(rows.map((r) => FIELDS.map((f) => r[f])))));
}
async function loadDay(d: string): Promise<FscStockRow[] | null> {
  try {
    const a = JSON.parse(gunzipSync(await fs.readFile(rowsFile(d))).toString("utf8")) as (string | number | null)[][];
    return a.map((v) => ({ date: d, ...Object.fromEntries(FIELDS.map((f, i) => [f, v[i] === null ? Number.NaN : v[i]])) }) as unknown as FscStockRow);
  } catch {
    return null;
  }
}
/** .fsc-cache에 있으면 그것을, 없으면 받아서 남긴다(같은 날을 두 번 요청하지 않기 위해). */
async function dayOf(d: string): Promise<FscStockRow[]> {
  const cached = await loadDay(d);
  if (cached) return cached;
  const rows = await fetchFscStockDay(d);
  if (rows.length) await saveDay(d, rows);
  return rows;
}
async function parquetDays(from: string): Promise<{ days: string[]; by: Map<string, StockDailyPriceRow[]> }> {
  const by = new Map<string, StockDailyPriceRow[]>();
  for (let y = Number(from.slice(0, 4)); y <= new Date().getUTCFullYear(); y++) for (const r of await downloadYearPrices(y)) {
    if (r.tradeDate < from) continue;
    const a = by.get(r.tradeDate);
    if (a) a.push(r); else by.set(r.tradeDate, [r]);
  }
  return { days: [...by.keys()].sort(), by };
}

async function probe(): Promise<void> {
  const sample: Record<FscOp, Record<string, string>> = { stock: { srtnCd: "005930" }, index: { idxNm: "코스피" }, etf: { srtnCd: "069500" } };
  for (const op of ["stock", "index", "etf"] as const) {
    const p = await fetchFscPage(op, sample[op], 1, 1);
    console.log(`\n[${op}] ${JSON.stringify(sample[op])} 전체 ${n(p.total)}행 | 첫 행 ${JSON.stringify(p.rows[0] ?? {})}`);
    for (const d of ["20191230", "20200102"]) console.log(`  ${d} 전체 행 수 ${n((await fetchFscPage(op, { basDt: d }, 1, 1)).total)}`);
  }
  const latest = (await fetchFscPage("stock", sample.stock, 1, 1)).rows[0]?.basDt;
  const latestIso = `${latest.slice(0, 4)}-${latest.slice(4, 6)}-${latest.slice(6, 8)}`;
  const now = await fetchFscStockDay(latestIso);
  const cnt = (f: (r: FscStockRow) => boolean): number => now.filter(f).length;
  console.log(`\n최신 기준일 ${latestIso}: ${now.length}종목 | 코스피 ${cnt((r) => r.market === "KOSPI")} 코스닥 ${cnt((r) => r.market === "KOSDAQ")} 코넥스 ${cnt((r) => r.market === "KONEX")} | 거래량 0 ${cnt((r) => listed(r) && r.volume === 0)}`);
  for (const f of ["close", "open", "high", "low", "volume", "tradingValue", "marketCapWon", "listedShares"] as const) {
    const bad = now.filter((r) => listed(r) && !Number.isFinite(r[f]));
    if (bad.length) console.log(`  빈 값 ${f}: ${bad.length}종목 ${bad.slice(0, 5).map((r) => r.code).join(",")}`);
  }
  console.log(`  코드가 6자리가 아닌 종목 ${cnt((r) => r.code.length !== 6)} | 시장 구분 빈 값 ${cnt((r) => !r.market)}`);
  const alive = new Set(now.map((r) => r.code));
  console.log("\n| 날짜 | KRX 거래 종목 | 새 자료(코스피·코스닥) | KRX에만 | 그중 | 지금은 상장폐지된 종목(새 자료에 있음) |\n|---|---|---|---|---|---|");
  for (const d of OLD_DATES) {
    const krxCodes = new Set((await downloadYearPrices(Number(d.slice(0, 4)))).filter((r) => r.tradeDate === d).map((r) => r.stockCode));
    const f = (await fetchFscStockDay(d)).filter(listed), codes = new Set(f.map((r) => r.code));
    const miss = [...krxCodes].filter((c) => !codes.has(c));
    console.log(`| ${d} | ${n(krxCodes.size)} | ${n(codes.size)} | ${miss.length} | ${miss.slice(0, 12).join(" ")} | ${n([...codes].filter((c) => !alive.has(c)).length)} |`);
  }
}

async function collectRows(): Promise<void> {
  const { days } = await parquetDays(ROWS_FROM);
  let got = 0, skipped = 0;
  const empty: string[] = [];
  for (const d of days) {
    if (await loadDay(d)) { skipped++; continue; }
    const rows = await fetchFscStockDay(d);
    if (!rows.length) { empty.push(d); continue; }
    await saveDay(d, rows);
    if (++got % 50 === 0) console.log(`  ${d}까지 ${got}일 받음(호출 ${fscCallCount()}) ${kst().slice(11)}`);
  }
  console.log(`거래일 ${days.length}일(${days[0]}~${days[days.length - 1]}): 새로 ${got}일 · 이미 있음 ${skipped}일 · 새 자료에 없는 날 ${empty.length}일 ${empty.join(",")}`);
}

async function compare(): Promise<void> {
  const { days, by } = await parquetDays("2026-01-01");
  const target = days.slice(-COMPARE_DAYS);
  const fields = [["종가", "TDD_CLSPRC", "close"], ["시가총액", "MKTCAP", "marketCapWon"], ["상장주식수", "LIST_SHRS", "listedShares"], ["거래량", "ACC_TRDVOL", "volume"], ["시가", "TDD_OPNPRC", "open"], ["고가", "TDD_HGPRC", "high"], ["저가", "TDD_LWPRC", "low"], ["거래대금", "ACC_TRDVAL", "tradingValue"]] as const;
  const diff = new Map<string, string[]>(fields.map(([k]) => [k, []]));
  const onlyKrx: string[] = [], onlyFsc: string[] = [], marketDiff: string[] = [], pq: string[] = [];
  let rows = 0, zero = 0, used = 0;
  for (const d of target) {
    const fsc = await dayOf(d);
    if (!fsc.length) { console.log(`  ${d}: 새 자료 없음`); continue; }
    used++;
    const f = new Map(fsc.filter(listed).map((r) => [r.code, r]));
    const ref = new Map<string, Record<string, string>>();
    for (const [ep, m] of [["sto/stk_bydd_trd", "KOSPI"], ["sto/ksq_bydd_trd", "KOSDAQ"]] as const) for (const r of await krx(ep, d)) ref.set(r.ISU_CD, { ...r, M: m });
    const stored = new Map((by.get(d) ?? []).map((r) => [r.stockCode, r]));
    for (const [c, r] of ref) {
      const x = f.get(c);
      if (!x) { onlyKrx.push(`${d} ${c} ${r.ISU_NM}(거래량 ${r.ACC_TRDVOL})`); continue; }
      rows++;
      if (Number(r.ACC_TRDVOL) === 0) zero++;
      if (r.M !== x.market) marketDiff.push(`${d} ${c} KRX ${r.M} 새 ${x.market}`);
      for (const [k, a, b] of fields) if (Number(r[a]) !== x[b]) diff.get(k)!.push(`${d} ${c} ${r.ISU_NM} KRX ${r[a]} 새 ${x[b]}`);
      const s = stored.get(c);
      if (Number(r.ACC_TRDVOL) > 0 && (!s || s.closePrice !== Number(r.TDD_CLSPRC) || s.listedShares !== Number(r.LIST_SHRS))) pq.push(`${d} ${c}`);
    }
    for (const c of f.keys()) if (!ref.has(c)) onlyFsc.push(`${d} ${c} ${f.get(c)!.name}(${f.get(c)!.market}, 거래량 ${f.get(c)!.volume})`);
  }
  console.log(`\n=== 최근 ${used}거래일(${target[0]}~${target[target.length - 1]}) 전 종목 대조 ===`);
  console.log(`비교한 행 ${n(rows)}(거래량 0 ${n(zero)}) | KRX에만 ${onlyKrx.length} | 새 자료에만 ${onlyFsc.length} | 시장 구분 다름 ${marketDiff.length} | (참고) 저장된 가격 파일과 KRX 재조회가 다른 행 ${pq.length}`);
  console.log("| 항목 | 다른 행 | 보기 |\n|---|---|---|");
  for (const [k, v] of diff) console.log(`| ${k} | ${n(v.length)} | ${v.slice(0, 6).join(" · ")} |`);
  for (const [k, v] of [["KRX에만", onlyKrx], ["새 자료에만", onlyFsc], ["시장 구분", marketDiff], ["가격 파일", pq]] as const) if (v.length) console.log(`${k}: ${v.slice(0, 25).join(" · ")}`);

  console.log("\n=== 월말 코스피 목록 ===");
  for (const d of MONTH_ENDS) {
    const a = new Set((await krx("sto/stk_bydd_trd", d)).map((r) => r.ISU_CD));
    const b = new Set((await dayOf(d)).filter((r) => r.market === "KOSPI").map((r) => r.code));
    console.log(`${d}: KRX ${a.size} 새 ${b.size} | KRX에만 ${[...a].filter((c) => !b.has(c)).join(",") || "없음"} | 새 자료에만 ${[...b].filter((c) => !a.has(c)).join(",") || "없음"}`);
  }

  console.log("\n=== 069500 종가 ===");
  const etf = new Map((await fetchFscEtfCloses("069500", "2020-01-01")).map((r) => [r.date, r.close]));
  const bad: string[] = [];
  for (const d of target) {
    const k = Number((await krx("etp/etf_bydd_trd", d)).find((r) => r.ISU_CD === "069500")?.TDD_CLSPRC);
    if (etf.get(d) !== k) bad.push(`${d} KRX ${k} 새 ${etf.get(d) ?? "없음"}`);
  }
  console.log(`최근 ${target.length}거래일 중 다른 날 ${bad.length} ${bad.slice(0, 10).join(" · ")}`);
  const old: { bas_dd: string; tdd_clsprc: number }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabaseAdmin.from("etf_krx_daily").select("bas_dd, tdd_clsprc").eq("isu_cd", "069500").gte("bas_dd", "2020-01-01").order("bas_dd").range(from, from + 999);
    if (error) throw new Error(error.message);
    old.push(...(data ?? []));
    if ((data?.length ?? 0) < 1000) break;
  }
  const oldBad = old.filter((r) => etf.get(r.bas_dd) !== Number(r.tdd_clsprc));
  console.log(`2020년부터 저장된 KRX 종가 ${n(old.length)}일 중 다른 날 ${oldBad.length} ${oldBad.slice(0, 10).map((r) => `${r.bas_dd} KRX ${r.tdd_clsprc} 새 ${etf.get(r.bas_dd) ?? "없음"}`).join(" · ")} | 새 자료 ${n(etf.size)}일, 첫날 ${[...etf.keys()][0]}`);

  console.log("\n=== 지수 종가(2020년부터 저장된 KRX 값과) ===");
  for (const [nm, m] of [["코스피", "KOSPI"], ["코스닥", "KOSDAQ"]] as const) {
    const a = await getIndexPriceSeries(m, "2020-01-01", "2099-12-31");
    const raw = await fetchFscIndexCloses(nm, "2020-01-01"), b = new Map(raw.map((r) => [r.date, r.close]));
    const x = a.filter((r) => b.get(r.tradeDate) !== r.closePrice);
    console.log(`${nm}: 저장 ${n(a.length)}일 새 ${n(b.size)}일(행 ${n(raw.length)}) | 다른 날 ${x.length} ${x.slice(0, 10).map((r) => `${r.tradeDate} KRX ${r.closePrice} 새 ${b.get(r.tradeDate) ?? "없음"}`).join(" · ")}`);
  }
}

/** 자체 시험: 가격 파일의 행을 새 자료인 것처럼 넣는다. FSC_PERTURB=1이면 삼성전자 2026-11-30 종가·시총만 절반으로 바꿔 대조가 차이를 잡는지 본다. */
async function selfTest(): Promise<void> {
  const { days, by } = await parquetDays(ROWS_FROM), perturb = process.env.FSC_PERTURB === "1";
  for (const d of days) await saveDay(d, by.get(d)!.map((r) => {
    const k = perturb && r.stockCode === "005930" && d === "2026-11-30" ? 0.5 : 1;
    return { date: d, code: r.stockCode, name: "", market: "KOSPI", close: r.closePrice * k, open: r.openPrice, high: r.highPrice, low: r.lowPrice, volume: r.volume, tradingValue: r.tradingValue, marketCapWon: Math.round(r.marketCapEok * 100_000_000) * k, listedShares: r.listedShares };
  }));
  console.log(`자체 시험 자료 ${days.length}일(${days[0]}~${days[days.length - 1]})${perturb ? ", 삼성전자 2026-11-30만 절반" : ""}`);
}

/** 가격 파일과 같은 규칙(종가·상장주식수 없는 행, 거래량 0 행 제외)으로 새 자료의 연도 파일을 만든다. */
async function makeCache(): Promise<void> {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const { days, by } = await parquetDays(ROWS_FROM);
  const { data: entries, error } = await supabaseAdmin.storage.from(BUCKET).list("", { limit: 1000 });
  if (error) throw new Error(error.message);
  for (const f of await fs.readdir(KRX_DIR)) if (/^\d{4}\.parquet(\.meta\.json)?$/.test(f)) await fs.copyFile(path.join(KRX_DIR, f), path.join(OUT_DIR, f));
  for (const y of [...new Set(days.map((d) => Number(d.slice(0, 4))))]) {
    const rows: StockDailyPriceRow[] = (await downloadYearPrices(y)).filter((r) => r.tradeDate < ROWS_FROM);
    const kept = rows.length;
    const missing: string[] = [];
    let krxRows = 0;
    for (const d of days.filter((x) => x.startsWith(String(y)))) {
      krxRows += by.get(d)!.length;
      const f = await loadDay(d);
      if (!f) { missing.push(d); rows.push(...by.get(d)!); continue; }
      for (const r of f) {
        if (!listed(r) || !(r.volume > 0) || ![r.close, r.open, r.high, r.low, r.tradingValue, r.marketCapWon, r.listedShares].every(Number.isFinite)) continue;
        rows.push({ stockCode: r.code, tradeDate: d, closePrice: r.close, marketCapEok: r.marketCapWon / 100_000_000, listedShares: r.listedShares, openPrice: r.open, volume: r.volume, highPrice: r.high, lowPrice: r.low, tradingValue: r.tradingValue });
      }
    }
    const buffer = Buffer.from(parquetWriteBuffer({
      columnData: ([["stock_code", "stockCode", "STRING"], ["trade_date", "tradeDate", "STRING"], ["close_price", "closePrice", "DOUBLE"], ["market_cap_eok", "marketCapEok", "DOUBLE"], ["listed_shares", "listedShares", "DOUBLE"], ["open_price", "openPrice", "DOUBLE"], ["volume", "volume", "DOUBLE"], ["high_price", "highPrice", "DOUBLE"], ["low_price", "lowPrice", "DOUBLE"], ["trading_value", "tradingValue", "DOUBLE"]] as const).map(([name, key, type]) => ({ name, data: rows.map((r) => r[key]), type })),
    }));
    const fp = buildFingerprint((entries ?? []).find((e) => e.name === `${y}.parquet`)!);
    if (!fp) throw new Error(`${y}.parquet 판별값 없음`);
    await fs.writeFile(path.join(OUT_DIR, `${y}.parquet`), buffer);
    await fs.writeFile(path.join(OUT_DIR, `${y}.parquet.meta.json`), JSON.stringify({ fingerprint: fp.fingerprint, size: buffer.byteLength }));
    console.log(`${y}.parquet: 새 자료 ${n(rows.length - kept)}행, KRX ${n(krxRows)}행, ${ROWS_FROM} 앞 그대로 ${n(kept)}행 | 새 자료가 없어 KRX 행을 쓴 날 ${missing.length} ${missing.join(",")}`);
  }
}

async function measureTime(): Promise<void> {
  const target = process.env.FSC_TARGET?.trim() ?? "", until = process.env.FSC_UNTIL?.trim() || "16:00";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(target)) throw new Error("FSC_TARGET(YYYY-MM-DD)이 필요하다");
  const basDt = target.replaceAll("-", ""), last = new Map<FscOp, number>();
  console.log(`기준일 ${target} 자료가 올라오는 시각 — ${kst()}부터 ${until}까지 5분 간격`);
  let stableSince = "";
  while (kst().slice(11, 16) < until) {
    for (const op of ["stock", "index", "etf"] as const) {
      const total = (await fetchFscPage(op, { basDt }, 1, 1)).total;
      if (total !== (last.get(op) ?? -1)) { console.log(`UPLOAD ${target} ${op} ${kst()} 행 ${n(total)}`); last.set(op, total); stableSince = kst(); }
    }
    // 세 자료가 모두 올라온 뒤 30분 동안 행 수가 그대로면 끝낸다.
    if (last.size === 3 && [...last.values()].every((v) => v > 0) && Date.now() - Date.parse(`${stableSince.replace(" ", "T")}+09:00`) > 30 * 60_000) { console.log(`세 자료 모두 30분 동안 행 수 변화 없음 — 끝 ${kst()}`); break; }
    await sleep(5 * 60_000 - 6_000);
  }
  if (last.get("stock")) {
    const rows = (await fetchFscAll("stock", { basDt })).map(toStockRow);
    console.log(`마지막 확인 ${kst()}: 코스피 ${rows.filter((r) => r.market === "KOSPI").length} 코스닥 ${rows.filter((r) => r.market === "KOSDAQ").length} 빈 종가 ${rows.filter((r) => !Number.isFinite(r.close)).length}`);
  }
}

const MODES: Record<string, () => Promise<void>> = { probe, rows: collectRows, compare, mkcache: makeCache, time: measureTime, selftest: selfTest };
const mode = process.env.FSC_MODE?.trim() ?? "";
if (!MODES[mode]) throw new Error(`FSC_MODE=${mode} 없음(${Object.keys(MODES).join("|")})`);
MODES[mode]()
  .then(() => console.log(`\n[${mode}] 끝 ${kst()} | 금융위원회 호출 ${fscCallCount()}건 · KRX ${krxCalls}건 · DB·Storage 쓰기 0`))
  .catch((e) => { console.error(`[${mode}] 실패: ${scrubFscKey(e instanceof Error ? e.message : String(e))} | 금융위원회 호출 ${fscCallCount()}건 · KRX ${krxCalls}건`); process.exit(1); });
