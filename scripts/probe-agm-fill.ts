/**
 * [임시 연구 — 병합 금지] 정기주총 자료 S5 확인: 한 기준일이 20행을 꽉 채워 뒤가 잘렸을 수 있는 종목을 KIS 연속 조회(tr_cont: N)로 끝까지 받는다(기준 docs/research/agm-probe.md). 2초 간격, 수익률 계산 없음.
 */
import { kisGetForResearch } from "@/lib/kis";
import { downloadBuf, uploadBuf } from "@/lib/nBookStore";
import { AGM_API_PATH, AGM_TR, AGM_STORE, AGM_GAP_MS, AGM_PAGE_ROWS } from "@/lib/agmConfig";

type Row = Record<string, string>;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function main(): Promise<void> {
  const k = new Date(Date.now() + 9 * 3_600_000), hm = k.getUTCHours() * 60 + k.getUTCMinutes();
  if (hm >= 14 * 60 && hm < 15 * 60 + 40) throw new Error("KIS 호출 금지 시간 — 중단");
  const store = JSON.parse(Buffer.from((await downloadBuf(AGM_STORE)) as Uint8Array).toString("utf-8")) as { data: Record<string, Row[]>; filled?: string[] };
  const full: { code: string; day: string; rows: Row[] }[] = [];
  for (const [code, rows] of Object.entries(store.data)) {
    const by = new Map<string, Row[]>();
    for (const r of rows) by.set(r.record_date, [...(by.get(r.record_date) ?? []), r]);
    for (const [day, rs] of by) if (rs.length >= AGM_PAGE_ROWS) full.push({ code, day, rows: rs });
  }
  console.log(`한 기준일에 ${AGM_PAGE_ROWS}행 이상인 종목-기준일 ${full.length}건, 종목 ${new Set(full.map((x) => x.code)).size}`);
  let calls = 0, unresolved = 0, newRows = 0, newDates = 0;
  for (const x of full) {
    const p = { CTS: "", F_DT: x.day, T_DT: x.day, SHT_CD: x.code };
    const seen = new Set(x.rows.map((r) => JSON.stringify(r))), dates = new Set(x.rows.map((r) => `${r.gen_meet_dt} ${r.gen_meet_type}`)), before = [...dates];
    const sizes: number[] = [];
    let status = "";
    for (let pg = 0; pg < 12; pg++) {
      const j = await kisGetForResearch(AGM_API_PATH, AGM_TR, p, undefined, pg === 0 ? undefined : { tr_cont: "N" });
      calls++; await sleep(AGM_GAP_MS);
      const o = (j.output1 as Row[] | undefined) ?? [];
      sizes.push(o.length);
      const add = o.filter((r) => !seen.has(JSON.stringify(r)));
      for (const r of add) { seen.add(JSON.stringify(r)); dates.add(`${r.gen_meet_dt} ${r.gen_meet_type}`); store.data[x.code].push(r); newRows++; }
      if (o.length < AGM_PAGE_ROWS) { status = "끝까지 받음"; break; }
      if (pg > 0 && add.length === 0) { status = "같은 쪽이 다시 옴 — 이어 받지 못함"; unresolved++; break; }
    }
    if (!status) { status = "12쪽 초과"; unresolved++; }
    const nd = [...dates].filter((d) => !before.includes(d)); newDates += nd.length;
    console.log(`  ${x.code} ${x.day}: 쪽별 행 ${sizes.join("·")} | ${status} | 총회 ${before.join(", ")}${nd.length ? ` | 새로 나온 총회 ${nd.join(", ")}` : ""}`);
  }
  if (newRows > 0) await uploadBuf(AGM_STORE, Buffer.from(JSON.stringify(store)));
  console.log(`호출 ${calls} | 새 행 ${newRows} · 새 총회(날짜·구분) ${newDates} | 이어 받지 못한 건 ${unresolved}`);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
