/**
 * [임시 연구 — 병합 금지] 자동 회차 12 데이터 수집(사용자 승인 2026-12-09, PROTOCOL §9-3 한도). 문서: docs/research/r12-data-probe.md.
 * R12_MODE=krxidx: KRX Open API 코스피 지수 일별(idx/kospi_dd_trd, 하루 1회 = 그날 전 지수) — 거래일마다 이어받기, Storage research/r12/krx_idx.parquet.
 * R12_MODE=usetf: KIS 해외 ETF 일별(dailyprice, 수정주가) SPDR 업종 ETF + SOXX, KIS 해외지수 SOX — research/r12/us_etf.parquet.
 * R12_MODE=check: 저장본 요약(외부 호출 0).
 * KRX 회차당 5,000호출 이내(실행 상한 R12_KRX_CAP), KST 14:00~15:40에는 KIS·KRX를 호출하지 않는다(대기). 저장은 필요한 칸만, 연구 DB 쓰기 0(KIS 토큰 행 갱신만), 키 값 출력 없음.
 */
import { kisGetForResearch } from "@/lib/kis";
import { encodeTable, decodeTable, downloadBuf, uploadBuf, storageUsage, MiB, kstTime, type ColDef, type Row } from "@/lib/nBookStore";
import { loadHarness, SNAP_END, storageLine } from "./researchHarness";

const PREFIX = "research/r12";
const F_IDX = `${PREFIX}/krx_idx.parquet`, F_US = `${PREFIX}/us_etf.parquet`;
/** KRX 회차 상한(사전 승인 5,000) 중 수집 실행 상한, 점검 호출(진단 7건) 포함 여유를 둔다. */
const R12_KRX_CAP = 4_900;
const US_ETFS: [string, string][] = [["AMS", "XLK"], ["AMS", "XLF"], ["AMS", "XLE"], ["AMS", "XLV"], ["AMS", "XLI"], ["AMS", "XLY"], ["AMS", "XLP"], ["AMS", "XLU"], ["AMS", "XLB"], ["NAS", "SOXX"], ["AMS", "XLRE"], ["AMS", "XLC"]];
const US_FROM = "20100104", US_TO = "20261026";
const KRX_OPEN = "https://data-dbg.krx.co.kr/svc/apis";
const OV = "/uapi/overseas-price/v1/quotations";
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const blockedNow = (): boolean => { const k = new Date(Date.now() + 9 * 3600_000), m = k.getUTCHours() * 60 + k.getUTCMinutes(); return m >= 14 * 60 && m < 15 * 60 + 40; };
const waitIfBlocked = async (): Promise<void> => { while (blockedNow()) { console.log(`  [대기] KST ${kstTime()} 호출 금지 시간대`); await sleep(60_000); } };
const IDX_COLS: ColDef[] = ["bas_dd", "idx_clss", "idx_nm", "clsprc", "mktcap"].map((name) => ({ name, type: "STRING" as const }));
const US_COLS: ColDef[] = ["sym", "xymd", "clos", "src"].map((name) => ({ name, type: "STRING" as const }));

async function krxidx(): Promise<void> {
  const key = process.env.KRX_API_KEY;
  if (!key) throw new Error("KRX_API_KEY 없음");
  const h = await loadHarness();
  const days = h.CAL.map((d) => d.replace(/-/g, ""));
  const b = await downloadBuf(F_IDX), rows: Row[] = b ? await decodeTable(b) : [];
  const have = new Set(rows.map((r) => String(r.bas_dd)));
  const todo = days.filter((d) => !have.has(d));
  const before = await storageUsage();
  console.log(`거래일 ${days.length}일(${days[0]}~${days[days.length - 1]}), 보유 ${have.size}일, 남은 ${todo.length}일 | 실행 상한 ${R12_KRX_CAP}호출 | Storage ${(before.total / MiB).toFixed(2)} MiB`);
  let n = 0, empty = 0, fail = 0, stop = "전체 처리 완료";
  const flush = async (): Promise<void> => { await uploadBuf(F_IDX, encodeTable(IDX_COLS, rows)); console.log(`  저장: ${rows.length}행, 호출 ${n}, KST ${kstTime()}`); };
  for (const d of todo) {
    if (n >= R12_KRX_CAP) { stop = `실행 상한 ${R12_KRX_CAP}호출`; break; }
    await waitIfBlocked();
    n++;
    let got: Record<string, string>[] | null = null;
    for (let a = 0; a < 3 && got === null; a++) {
      try {
        const res = await fetch(`${KRX_OPEN}/idx/kospi_dd_trd?basDd=${d}`, { headers: { AUTH_KEY: key } });
        const j = (await res.json()) as { OutBlock_1?: Record<string, string>[] };
        got = j.OutBlock_1 ?? [];
      } catch { await sleep(3000 * (a + 1)); }
    }
    if (got === null) { fail++; if (fail >= 5) { stop = "연속 오류 5회"; break; } continue; }
    if (!got.length) empty++;
    for (const r of got) rows.push({ bas_dd: d, idx_clss: r.IDX_CLSS ?? "", idx_nm: r.IDX_NM ?? "", clsprc: r.CLSPRC_IDX ?? "", mktcap: r.MKTCAP ?? "" });
    if (n % 300 === 0) await flush();
    await sleep(250);
  }
  await flush();
  const after = await storageUsage();
  console.log(`\n=== KRX 지수 일별 수집 결과 ===\n| 항목 | 값 |\n|---|---|\n| KRX Open API 호출 | ${n} |\n| 빈 응답 일 | ${empty} |\n| 실패 일 | ${fail} |\n| 정지 사유 | ${stop} |\n| 행 | ${rows.length}(날짜 ${new Set(rows.map((r) => r.bas_dd)).size}) |\n| Storage 전→후 | ${(before.total / MiB).toFixed(2)} → ${(after.total / MiB).toFixed(2)} MiB |\n${storageLine()} | 연구 DB 쓰기 0 | 키 값 출력 없음`);
}

async function usetf(): Promise<void> {
  const rows: Row[] = [];
  let n = 0;
  const before = await storageUsage();
  for (const [ex, sym] of US_ETFS) {
    let bymd = US_TO, pages = 0, last = "";
    const seen = new Set<string>();
    for (;;) {
      await waitIfBlocked();
      n++; pages++;
      const b = await kisGetForResearch(`${OV}/dailyprice`, "HHDFS76240000", { AUTH: "", EXCD: ex, SYMB: sym, GUBN: "0", BYMD: bymd, MODP: "1" });
      const out = ((b.output2 as Record<string, string>[] | undefined) ?? []).filter((r) => r.xymd && !seen.has(r.xymd));
      for (const r of out) { seen.add(r.xymd); rows.push({ sym, xymd: r.xymd, clos: r.clos ?? "", src: "kis_dailyprice_modp1" }); }
      if (!out.length) break;
      const min = out.map((r) => r.xymd).sort()[0];
      if (min <= US_FROM || min === last || pages > 60) break;
      last = min;
      const dt = new Date(Date.UTC(+min.slice(0, 4), +min.slice(4, 6) - 1, +min.slice(6, 8)) - 86_400_000);
      bymd = dt.toISOString().slice(0, 10).replace(/-/g, "");
      await sleep(300);
    }
    const ds = [...seen].sort();
    console.log(`  ${ex}:${sym} ${seen.size}일 ${ds[0] ?? "-"}~${ds[ds.length - 1] ?? "-"}, 호출 ${pages}`);
  }
  // 필라델피아 반도체 지수(SOX): 해외지수 일봉, 기간 지정(호출당 최대 100행으로 보고 100일 단위)
  let to = US_TO, soxN = 0;
  const soxSeen = new Set<string>();
  for (let guard = 0; guard < 70; guard++) {
    await waitIfBlocked();
    const toD = new Date(Date.UTC(+to.slice(0, 4), +to.slice(4, 6) - 1, +to.slice(6, 8)));
    const fromD = new Date(toD.getTime() - 130 * 86_400_000), from = fromD.toISOString().slice(0, 10).replace(/-/g, "");
    n++;
    const b = await kisGetForResearch(`${OV}/inquire-daily-chartprice`, "FHKST03030100", { FID_COND_MRKT_DIV_CODE: "N", FID_INPUT_ISCD: "SOX", FID_INPUT_DATE_1: from, FID_INPUT_DATE_2: to, FID_PERIOD_DIV_CODE: "D" });
    const out = ((b.output2 as Record<string, string>[] | undefined) ?? []).filter((r) => r.stck_bsop_date && !soxSeen.has(r.stck_bsop_date));
    for (const r of out) { soxSeen.add(r.stck_bsop_date); rows.push({ sym: "SOX", xymd: r.stck_bsop_date, clos: r.ovrs_nmix_prpr ?? "", src: "kis_overseas_index" }); soxN++; }
    if (from <= US_FROM) break;
    to = new Date(fromD.getTime() - 86_400_000).toISOString().slice(0, 10).replace(/-/g, "");
    await sleep(300);
  }
  const sd = [...soxSeen].sort();
  console.log(`  N:SOX ${soxN}일 ${sd[0] ?? "-"}~${sd[sd.length - 1] ?? "-"}`);
  await uploadBuf(F_US, encodeTable(US_COLS, rows));
  const after = await storageUsage();
  console.log(`\n=== 미국 업종 일별 수집 결과 ===\nKIS 호출 ${n} | 행 ${rows.length} | Storage ${(before.total / MiB).toFixed(2)} → ${(after.total / MiB).toFixed(2)} MiB | ${storageLine()} | 연구 DB 쓰기 0(KIS 토큰 행 갱신만)`);
}

async function check(): Promise<void> {
  const b = await downloadBuf(F_IDX);
  if (b) {
    const rows = await decodeTable(b), ds = [...new Set(rows.map((r) => String(r.bas_dd)))].sort();
    const byNm = new Map<string, { n: number; first: string; last: string; clss: string }>();
    for (const r of rows) { const k = String(r.idx_nm), e = byNm.get(k) ?? { n: 0, first: "99999999", last: "0", clss: String(r.idx_clss) }; e.n++; if (String(r.bas_dd) < e.first) e.first = String(r.bas_dd); if (String(r.bas_dd) > e.last) e.last = String(r.bas_dd); byNm.set(k, e); }
    console.log(`=== KRX 지수 일별: ${rows.length}행, 날짜 ${ds.length}일 ${ds[0]}~${ds[ds.length - 1]}, 지수 ${byNm.size}개 ===`);
    for (const [k, e] of [...byNm].sort((a, b2) => a[1].first.localeCompare(b2[1].first) || a[0].localeCompare(b2[0]))) console.log(`  ${k} [${e.clss}] ${e.n}일 ${e.first}~${e.last}`);
  }
  const u = await downloadBuf(F_US);
  if (u) {
    const rows = await decodeTable(u), by = new Map<string, string[]>();
    for (const r of rows) { const a = by.get(String(r.sym)) ?? []; a.push(String(r.xymd)); by.set(String(r.sym), a); }
    console.log(`\n=== 미국 업종 일별: ${rows.length}행 ===`);
    for (const [k, a] of by) { a.sort(); console.log(`  ${k} ${a.length}일 ${a[0]}~${a[a.length - 1]}`); }
  }
  console.log(`\n${storageLine()} | 외부 호출 0`);
}

async function main(): Promise<void> {
  if (!SNAP_END || process.env.PARQUET_CACHE_FROZEN !== "1") throw new Error("고정 스냅샷 모드가 아니면 실행하지 않는다");
  const MODE = (process.env.R12_MODE ?? "").trim();
  console.log(`회차 12 수집 ${MODE} 시작 ${new Date().toISOString()} | 저장 Storage ${PREFIX}, 키 비출력`);
  if (MODE === "krxidx") await krxidx(); else if (MODE === "usetf") await usetf(); else if (MODE === "check") await check(); else throw new Error("R12_MODE=krxidx|usetf|check 필요");
}
main().catch((e) => { console.error(e instanceof Error ? e.stack : e); process.exit(1); });
