/**
 * [임시 연구 — 병합 금지] KRX Open API 종료 대응(PROTOCOL §9-17, docs/research/krx-eol.md §3).
 * krxeolstatus: Storage 파일과 KRX 자료를 담은 표의 마지막 날짜만 읽는다(외부 호출 0, 쓰기 0).
 * krxeolarchive: 기존 전략을 다시 계산하는 데 필요한데 Storage에 없는 KRX 자료만 받아 research/krx-eol/에 둔다(DB 쓰기 0, KST 14:00~15:40 호출 금지, 키 값 출력 없음).
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getIndexPriceSeries } from "@/lib/betaPriceHistoryStorage";
import { BENCH_AUX_FILE, BENCH_AUX_SHA256, BENCH_AUX_END, BENCH_AUX_KRX_GAP_MS, BENCH_AUX_BLOCK_FROM_KST_MIN, BENCH_AUX_BLOCK_TO_KST_MIN } from "@/lib/benchmarkAuxConfig";
import { nBucket, encodeTable, uploadBuf, storageUsage, kstDate, kstTime, MiB, type ColDef, type Row } from "@/lib/nBookStore";

const MODE = (process.env.KRXEOL_MODE ?? "").trim(), P = "research/krx-eol", KRX = "https://data-dbg.krx.co.kr/svc/apis";
/** 이 실행의 호출 상한. KRX Open API 하루 한도 10,000의 80%(사용자 지정)보다 훨씬 작게 둔다. */
const CALL_CAP = 300, STORAGE_STOP_MIB = 700;
const MONTH_ENDS = ["2026-09-30", "2026-10-30", "2026-11-30"];
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const ls = async (dir: string): Promise<{ name: string; size: number; at: string; etag: string }[]> => {
  const { data, error } = await nBucket().list(dir, { limit: 1000, sortBy: { column: "name", order: "asc" } });
  if (error) throw new Error(`목록 실패 ${dir}: ${error.message}`);
  return (data ?? []).map((x) => { const m = (x.metadata ?? {}) as { size?: number; eTag?: string }; return { name: x.name + (x.id === null ? "/" : ""), size: Number(m.size ?? 0), at: (x.updated_at ?? "").slice(0, 16), etag: m.eTag ?? "" }; });
};
const edge = async (table: string, col: string, asc: boolean, eq?: [string, string]): Promise<string> => {
  let q = supabaseAdmin.from(table).select(col).order(col, { ascending: asc }).limit(1);
  if (eq) q = q.eq(eq[0], eq[1]);
  const { data, error } = await q;
  return error ? `오류 ${error.message}` : String((data?.[0] as unknown as Record<string, unknown> | undefined)?.[col] ?? "없음");
};

async function status(): Promise<void> {
  const u = await storageUsage();
  console.log(`Storage 합계 ${(u.total / MiB).toFixed(2)} MiB | ${u.perBucket.map((b) => `${b.bucket} ${(b.bytes / MiB).toFixed(2)}(${b.files}개)`).join(" · ")}`);
  console.log("\n| 연도별 가격 파일 | MiB | 갱신(UTC) | 고정 스냅샷과 같은 파일 |\n|---|---|---|---|");
  for (const f of (await ls("")).filter((x) => /^\d{4}\.parquet$/.test(x.name))) {
    let same = "-";
    try { const m = JSON.parse(readFileSync(`${process.env.PARQUET_CACHE_DIR}/${f.name}.meta.json`, "utf8")) as { fingerprint: string; size: number }; same = m.size === f.size && m.fingerprint.includes(f.etag.replaceAll('"', "")) ? "같음" : "다름"; } catch { same = "비교 못 함"; }
    console.log(`| ${f.name} | ${(f.size / MiB).toFixed(2)} | ${f.at} | ${same} |`);
  }
  for (const d of ["research", "research/market_membership", "research/r12", "research/vkospi", "research/hsig", "research/corrections", "research/krx-eol"]) console.log(`${d}: ${(await ls(d)).map((x) => `${x.name}${x.size ? ` ${(x.size / 1024).toFixed(0)}KiB` : ""}`).join(", ") || "없음"}`);
  console.log("\n| 표 | 첫 날짜 | 마지막 날짜 |\n|---|---|---|");
  const T: [string, string, [string, string]?][] = [["beta_price_history", "trade_date", ["market", "KOSPI"]], ["beta_price_history", "trade_date", ["market", "KOSDAQ"]], ["etf_daily_prices", "trade_date", ["code", "069500"]], ["etf_krx_daily", "bas_dd", ["isu_cd", "069500"]],
    ["fip1c_kospi_month_end", "trade_date"], ["stock_daily_prices_recent", "trade_date"], ["market_regime_daily", "trade_date"], ["fip1c_signals", "signal_date"], ["kodex_sector_signals", "signal_date"], ["kodex_sector_track", "trade_date"]];
  for (const [t, c, eq] of T) console.log(`| ${t}${eq ? `(${eq[1]})` : ""} | ${await edge(t, c, true, eq)} | ${await edge(t, c, false, eq)} |`);
  const { data: sig } = await supabaseAdmin.from("kodex_sector_signals").select("signal_date, trade_date, computed_at").order("signal_date", { ascending: false }).limit(4);
  console.log(`KODEX 업종 신호 최근: ${JSON.stringify(sig)}`);
  const { data: st } = await supabaseAdmin.from("schedule_scrape_status").select("source, last_attempt_at, last_success_at, last_error").order("source");
  for (const r of (st ?? []) as { source: string; last_attempt_at: string | null; last_success_at: string | null; last_error: string | null }[]) console.log(`상태 ${r.source}: 시도 ${r.last_attempt_at?.slice(0, 16)} 성공 ${r.last_success_at?.slice(0, 16)} 오류 ${(r.last_error ?? "없음").slice(0, 160)}`);
}

let calls = 0;
async function krx(path: string, d: string): Promise<Record<string, string>[]> {
  const k = new Date(Date.now() + 9 * 3600e3), m = k.getUTCHours() * 60 + k.getUTCMinutes();
  if (m >= BENCH_AUX_BLOCK_FROM_KST_MIN && m < BENCH_AUX_BLOCK_TO_KST_MIN) throw new Error("KST 14:00~15:40에는 KRX를 부르지 않는다");
  if (++calls > CALL_CAP) throw new Error(`호출 상한 ${CALL_CAP}`);
  await sleep(BENCH_AUX_KRX_GAP_MS);
  const r = await fetch(`${KRX}/${path}?basDd=${d.replaceAll("-", "")}`, { headers: { AUTH_KEY: process.env.KRX_API_KEY ?? "" }, signal: AbortSignal.timeout(60_000) });
  if (r.status !== 200) throw new Error(`${path} ${d} HTTP ${r.status}`);
  const rows = ((await r.json()) as { OutBlock_1?: Record<string, string>[] }).OutBlock_1 ?? [];
  if (!rows.length) throw new Error(`${path} ${d} 빈 응답`);
  return rows;
}
const cols = (names: string[]): ColDef[] => names.map((name) => ({ name, type: "STRING" as const }));
const pick = (d: string, r: Record<string, string>, names: string[], extra: Row = {}): Row => ({ bas_dd: d, ...extra, ...Object.fromEntries(names.map((n) => [n, r[n] ?? ""])) });

async function archive(): Promise<void> {
  if (!process.env.KRX_API_KEY) throw new Error("KRX_API_KEY 없음");
  const before = await storageUsage();
  if (before.total / MiB > STORAGE_STOP_MIB - 20) throw new Error(`Storage ${(before.total / MiB).toFixed(1)} MiB — 여유 20 MiB 미만이라 저장하지 않음`);
  const aux = readFileSync(BENCH_AUX_FILE), sha = createHash("sha256").update(aux).digest("hex");
  if (sha !== BENCH_AUX_SHA256) throw new Error(`069500 보조 파일 SHA-256 불일치 ${sha}`);
  const days = (await getIndexPriceSeries("KOSPI", BENCH_AUX_END, kstDate())).map((p) => p.tradeDate).filter((d) => d > BENCH_AUX_END);
  console.log(`${BENCH_AUX_END} 뒤 KOSPI 거래일 ${days.length}일 ${days[0]}~${days[days.length - 1]} | 보조 파일 SHA-256 일치`);
  const E = ["ISU_CD", "ISU_NM", "TDD_CLSPRC", "CMPPREVDD_PRC", "FLUC_RT", "NAV", "ACC_TRDVOL", "ACC_TRDVAL", "MKTCAP", "LIST_SHRS"], I = ["IDX_CLSS", "IDX_NM", "CLSPRC_IDX", "FLUC_RT", "ACC_TRDVOL", "ACC_TRDVAL", "MKTCAP"];
  const S = ["ISU_CD", "ISU_NM", "MKT_NM", "TDD_CLSPRC", "CMPPREVDD_PRC", "FLUC_RT", "ACC_TRDVOL", "ACC_TRDVAL", "MKTCAP", "LIST_SHRS"];
  const etf: Row[] = [], idx: Row[] = [], me: Row[] = [];
  for (const d of days) {
    const b = (await krx("etp/etf_bydd_trd", d)).find((x) => x.ISU_CD === "069500");
    if (!b) throw new Error(`${d} 069500 없음`);
    etf.push(pick(d, b, E));
    for (const r of await krx("idx/kospi_dd_trd", d)) idx.push(pick(d, r, I));
  }
  for (const d of MONTH_ENDS) for (const [m, ep] of [["KOSPI", "sto/stk_bydd_trd"], ["KOSDAQ", "sto/ksq_bydd_trd"]] as const) {
    const rows = await krx(ep, d);
    for (const r of rows) me.push(pick(d, r, S, { market: m }));
    console.log(`  ${d} ${m} ${rows.length}종목(거래량 0 ${rows.filter((r) => Number(r.ACC_TRDVOL) === 0).length})`);
  }
  // 이미 기록된 069500 종가(연구 포워드 로그)와 대조
  const log = new Map(readFileSync("docs/research/ds6-forward-log.csv", "utf8").split(/\r?\n/).slice(1).filter(Boolean).map((l) => { const c = l.split(","); return [c[0], Number(c[8])]; }));
  const cmp = etf.filter((r) => log.has(String(r.bas_dd))), diff = cmp.filter((r) => log.get(String(r.bas_dd)) !== Number(r.TDD_CLSPRC));
  console.log(`069500 종가: 포워드 로그와 겹치는 ${cmp.length}일 중 다른 날 ${diff.length}일 ${diff.map((r) => r.bas_dd).join(",")}`);
  const out: [string, ArrayBuffer | Uint8Array][] = [
    ["benchmark-069500-raw-close-20261026.json", new Uint8Array(aux)], ["etf_069500_ext.parquet", encodeTable(cols(["bas_dd", ...E]), etf)],
    ["krx_idx_ext.parquet", encodeTable(cols(["bas_dd", ...I]), idx)], ["month_end_ext.parquet", encodeTable(cols(["bas_dd", "market", ...S]), me)],
  ];
  for (const [n, b] of out) { await uploadBuf(`${P}/${n}`, b); console.log(`Storage 저장 ${P}/${n} ${(b.byteLength / 1024).toFixed(0)} KiB`); }
  const after = await storageUsage();
  console.log(`KRX 호출 ${calls}건 | 행 069500 ${etf.length} · 지수 ${idx.length} · 월말 ${me.length} | Storage ${(before.total / MiB).toFixed(2)} → ${(after.total / MiB).toFixed(2)} MiB | DB 쓰기 0 | KST ${kstDate()} ${kstTime()}`);
}

const f = MODE === "krxeolstatus" ? status : MODE === "krxeolarchive" ? archive : null;
if (!f) throw new Error("KRXEOL_MODE=krxeolstatus|krxeolarchive 필요");
f().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
