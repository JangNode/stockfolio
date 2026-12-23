/**
 * [임시 연구 — 병합 금지] 정기주총 자료 S5 확인: 한 기준일이 20행을 꽉 채워 뒤가 잘렸을 수 있는 종목을 KIS 연속 조회(tr_cont: N)로 끝까지 받는다(기준 docs/research/agm-probe.md). 2초 간격, 수익률 계산 없음.
 */
import { kisGetForResearch } from "@/lib/kis";
import { downloadBuf, uploadBuf } from "@/lib/nBookStore";
import { AGM_API_PATH, AGM_TR, AGM_STORE, AGM_GAP_MS, AGM_PAGE_ROWS } from "@/lib/agmConfig";

type Row = Record<string, string>;
/** 다시 셀 기준일의 최소 고유 행 수(이보다 적은 날이 20행이 되려면 같은 행이 7번 이상 겹쳐야 한다). */
const MIN_UNIQUE = 3;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function main(): Promise<void> {
  const k = new Date(Date.now() + 9 * 3_600_000), hm = k.getUTCHours() * 60 + k.getUTCMinutes();
  if (hm >= 14 * 60 && hm < 15 * 60 + 40) throw new Error("KIS 호출 금지 시간 — 중단");
  const raw = await downloadBuf(AGM_STORE);
  if (!raw) throw new Error(`${AGM_STORE} 없음`);
  const store = JSON.parse(Buffer.from(raw).toString("utf-8")) as { data: Record<string, Row[]>; sameDay: string[] };
  const full: { code: string; day: string; rows: Row[] }[] = [];
  // 응답에는 내용이 똑같은 행이 섞여 있어 저장분(중복 제거)의 행 수로는 꽉 찬 날을 알 수 없다 → 표시된 종목의 기준일마다 응답 행 수를 다시 센다.
  for (const code of store.sameDay) {
    const by = new Map<string, Row[]>();
    for (const r of store.data[code]) by.set(r.record_date, [...(by.get(r.record_date) ?? []), r]);
    for (const [day, rs] of by) if (rs.length >= MIN_UNIQUE) full.push({ code, day, rows: rs });
  }
  console.log(`한 기준일이 응답 ${AGM_PAGE_ROWS}행을 채웠던 종목 ${store.sameDay.length}, 다시 셀 종목-기준일 ${full.length}건(서로 다른 행 ${MIN_UNIQUE}개 이상)`);
  const stocks = new Set<string>();
  let calls = 0, nFull = 0, unresolved = 0, newRows = 0, newDates = 0;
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
    if (sizes[0] < AGM_PAGE_ROWS) continue;
    nFull++; stocks.add(x.code);
    if (!status) { status = "12쪽 초과"; unresolved++; }
    const nd = [...dates].filter((d) => !before.includes(d)); newDates += nd.length;
    console.log(`  ${x.code} ${x.day}: 쪽별 행 ${sizes.join("·")} | ${status} | 총회 ${before.join(", ")}${nd.length ? ` | 새로 나온 총회 ${nd.join(", ")}` : ""}`);
  }
  if (newRows > 0) await uploadBuf(AGM_STORE, Buffer.from(JSON.stringify(store)));
  console.log(`호출 ${calls} | 꽉 찬 종목-기준일 ${nFull}(종목 ${stocks.size}, 표시된 ${store.sameDay.length}종목 중) | 새 행 ${newRows} · 새 총회(날짜·구분) ${newDates} | 이어 받지 못한 건 ${unresolved}`);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
