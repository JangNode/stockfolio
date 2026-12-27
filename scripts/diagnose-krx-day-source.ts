/**
 * [임시 점검 — 병합 금지] 전환 코드(lib/krxDailySource.ts)가 실제 자료에서 두 경로 모두 같은 값을 주는지 본다. 읽기만 한다.
 */
import { fetchKrxDay, type KrxDayRow } from "@/lib/krxDailySource";
import type { KrxDayKind } from "@/lib/krxDailySourceConfig";

const FIELDS: Record<KrxDayKind, { key: string; cols: string[] }> = {
  stk_bydd_trd: { key: "ISU_CD", cols: ["TDD_CLSPRC", "TDD_OPNPRC", "TDD_HGPRC", "TDD_LWPRC", "ACC_TRDVOL", "ACC_TRDVAL", "MKTCAP", "LIST_SHRS"] },
  ksq_bydd_trd: { key: "ISU_CD", cols: ["TDD_CLSPRC", "TDD_OPNPRC", "TDD_HGPRC", "TDD_LWPRC", "ACC_TRDVOL", "ACC_TRDVAL", "MKTCAP", "LIST_SHRS"] },
  etf_bydd_trd: { key: "ISU_CD", cols: ["TDD_CLSPRC", "TDD_OPNPRC", "TDD_HGPRC", "TDD_LWPRC", "ACC_TRDVOL", "ACC_TRDVAL"] },
  kospi_dd_trd: { key: "IDX_NM", cols: ["CLSPRC_IDX"] },
  kosdaq_dd_trd: { key: "IDX_NM", cols: ["CLSPRC_IDX"] },
};
// 최근 거래일 2일, 자료 첫날, 상장폐지 종목이 많은 과거 하루, 휴장일(공휴일), 주말
const DATES = ["2026-12-23", "2026-12-22", "2020-01-02", "2022-03-15", "2026-10-09", "2026-12-20"];

async function via(which: "fsc" | "krx", kind: KrxDayKind, date: string): Promise<KrxDayRow[]> {
  const keep = { f: process.env.DATA_GO_KR_KEY, k: process.env.KRX_API_KEY };
  if (which === "fsc") delete process.env.KRX_API_KEY; else delete process.env.DATA_GO_KR_KEY;
  try { return await fetchKrxDay(kind, date); } finally { process.env.DATA_GO_KR_KEY = keep.f; process.env.KRX_API_KEY = keep.k; }
}

async function main(): Promise<void> {
  let bad = 0;
  for (const date of DATES) for (const kind of Object.keys(FIELDS) as KrxDayKind[]) {
    const a = await via("fsc", kind, date), b = await via("krx", kind, date), { key, cols } = FIELDS[kind];
    const names = kind === "kospi_dd_trd" ? ["코스피"] : kind === "kosdaq_dd_trd" ? ["코스닥"] : null; // 지수는 쓰는 이름만
    const bb = names ? b.filter((r) => names.includes(r[key])) : b, B = new Map(bb.map((r) => [r[key], r])), A = new Map(a.map((r) => [r[key], r]));
    const onlyA = a.filter((r) => !B.has(r[key])).length, onlyB = bb.filter((r) => !A.has(r[key])).length;
    const diffs: string[] = [];
    let n = 0;
    for (const [k, x] of A) { const y = B.get(k); if (!y) continue; for (const c of cols) { n++; if (Number(x[c]) !== Number(String(y[c]).replaceAll(",", ""))) diffs.push(`${k} ${c} ${x[c]}≠${y[c]}`); } }
    const ok = onlyA === 0 && onlyB === 0 && diffs.length === 0;
    if (!ok) bad++;
    console.log(`ADAPTER ${date} ${kind}: 새 경로 ${a.length}행, KRX ${bb.length}행 | 한쪽에만 ${onlyA}·${onlyB} | 값 비교 ${n}개 중 다름 ${diffs.length} → ${ok ? "같음" : "다름"}${diffs.length ? ` 예: ${diffs.slice(0, 5).join(", ")}` : ""}`);
  }
  console.log(`ADAPTER 요약: 다른 항목 ${bad}개`);
}
main().catch((e) => { console.error("점검 중 오류:", e instanceof Error ? e.message : String(e)); process.exit(1); });
