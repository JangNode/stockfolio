/**
 * [임시 연구 — 병합 금지] 자율 회차 4: 정기주주총회 개최일 수집·점검(기준 docs/research/agm-probe.md, 자료를 보기 전 고정). 수익률 계산 없음.
 * 호출: KIS 예탁원정보 주주총회일정, 종목별 2초 간격. 저장: Storage research/agm/meetings.json. DB 쓰기 0(KIS 토큰 행 제외).
 */
import { kisGetForResearch } from "@/lib/kis";
import { downloadBuf, uploadBuf, storageUsage } from "@/lib/nBookStore";
import { AGM_API_PATH, AGM_TR, AGM_FROM, AGM_STORE, AGM_GAP_MS, AGM_CALL_CAP, AGM_PAGE_ROWS, AGM_VALID_DAYS, AGM_MIN_COVER, AGM_MIN_COVER_ENDED, AGM_MAX_BYTES, AGM_KNOWN, AGM_KNOWN_MIN_MATCH } from "@/lib/agmConfig";
import { loadHarness, loadK200P, SNAP_END } from "./researchHarness";

type Row = Record<string, string>;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
let calls = 0;
function guard(): void {
  const k = new Date(Date.now() + 9 * 3_600_000), hm = k.getUTCHours() * 60 + k.getUTCMinutes();
  if (hm >= 14 * 60 && hm < 15 * 60 + 40) throw new Error("KIS 호출 금지 시간 — 중단");
  if (calls >= AGM_CALL_CAP) throw new Error("호출 상한 — 중단");
}
/** 연결 실패는 같은 요청을 30초 간격으로 모두 3번까지 보내고, 3번 모두 실패하면 보류(PROTOCOL §9-9). KIS가 준 오류 응답은 다시 보내지 않는다. */
async function get(params: Record<string, string>): Promise<Record<string, unknown>> {
  for (let a = 1; ; a++) {
    guard(); calls++;
    try { return await kisGetForResearch(AGM_API_PATH, AGM_TR, params); }
    catch (e) {
      const m = e as Error & { cause?: { code?: string; message?: string } };
      console.log(`  (실패 ${a}회 ${params.SHT_CD}: ${m.message.slice(0, 200)} ${m.cause?.code ?? ""} ${m.cause?.message?.slice(0, 120) ?? ""})`);
      if (a >= 3 || !/fetch failed/.test(m.message)) throw e;
      await sleep(30_000);
    }
  }
}
const iso = (s: string): string => { const d = (s ?? "").replace(/\D/g, ""); return d.length === 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : ""; };
const pct = (a: number, b: number): string => `${a}/${b} = ${b ? ((100 * a) / b).toFixed(1) : "-"}%`;

async function main(): Promise<void> {
  if (!SNAP_END) throw new Error("고정 스냅샷 모드 필요");
  const h = await loadHarness(), { kAt } = await loadK200P(h);
  const months = h.monthEnds.filter((d) => d >= "2011-01-01" && d <= h.dataEnd);
  const sm: { d: string; code: string }[] = [];
  for (const d of months) for (const s of kAt(d)) sm.push({ d, code: s.code });
  const codes = [...new Set(sm.map((x) => x.code))].sort();
  const lastOf = new Map(h.stocks.map((s) => [s.code, s.last]));
  const ended = new Set(codes.filter((c) => (Date.parse(h.dataEnd) - Date.parse(lastOf.get(c) ?? h.dataEnd)) / 86_400_000 > 30));
  console.log(`월말 ${months.length}개(${months[0]}~${months[months.length - 1]}), 종목-월 ${sm.length}, 종목 ${codes.length}(기록이 끝난 종목 ${ended.size})`);

  // 1차 저장분(종목별 최근 20행)은 첫 쪽으로 다시 쓰고, 꽉 찬 쪽이면 가장 이른 기준일을 끝 날짜로 삼아 이어서 묻는다.
  const old = await downloadBuf(AGM_STORE);
  if (!old) throw new Error(`${AGM_STORE} 없음`);
  const store = JSON.parse(Buffer.from(old).toString("utf-8")) as { data: Record<string, Row[]>; done?: string[]; sameDay?: string[] };
  const data = store.data, done = new Set(store.done ?? []), sameDay = new Set(store.sameDay ?? []), to = h.dataEnd.replace(/-/g, "");
  const st0 = await storageUsage();
  const save = async (): Promise<number> => {
    const buf = Buffer.from(JSON.stringify({ fetchedAt: new Date().toISOString(), from: AGM_FROM, to, data, done: [...done], sameDay: [...sameDay] }));
    if (buf.length > AGM_MAX_BYTES || st0.total + buf.length > 700 * 1048576) throw new Error(`Storage 한도 — 올리지 않음(${buf.length})`);
    await uploadBuf(AGM_STORE, buf);
    return buf.length;
  };
  const rec = (r: Row): string => r.record_date.replace(/\D/g, "");
  let failed = "";
  for (const code of codes) try {
    if (done.has(code)) continue;
    const seen = new Map((data[code] ?? []).map((r) => [JSON.stringify(r), r]));
    let page = data[code] ?? [], end = to;
    while (page.length >= AGM_PAGE_ROWS) {
      let next = page.map(rec).sort()[0];
      if (!/^\d{8}$/.test(next) || next > end) throw new Error(`기준일 해석 불가 ${next}(끝 ${end})`);
      if (next === end) { sameDay.add(code); next = new Date(Date.parse(iso(end)) - 86_400_000).toISOString().slice(0, 10).replace(/-/g, ""); }
      if (next < AGM_FROM) break;
      const overlap = next === page.map(rec).sort()[0];
      const j = await get({ CTS: "", F_DT: AGM_FROM, T_DT: next, SHT_CD: code });
      await sleep(AGM_GAP_MS);
      page = (j.output1 as Row[] | undefined) ?? [];
      if (page.some((r) => rec(r) > next)) throw new Error(`끝 날짜 ${next} 뒤 기준일이 응답에 있음 — 기간 조건이 기준일이 아님`);
      if (overlap && !page.some((r) => rec(r) === next)) throw new Error(`끝 날짜 ${next}의 행이 다시 나오지 않음 — 기간 조건 해석 오류`);
      for (const r of page) seen.set(JSON.stringify(r), r);
      end = next;
    }
    data[code] = [...seen.values()];
    done.add(code);
    if (done.size % 50 === 0) console.log(`  종목 ${done.size}/${codes.length}, 호출 ${calls}, 저장 ${((await save()) / 1048576).toFixed(2)} MiB`);
  } catch (e) { failed = `${code}: ${(e as Error).message.slice(0, 200)}`; break; } // 받은 만큼은 저장하고 끝낸다
  const size = await save();
  console.log(`호출 ${calls} | 저장 ${(size / 1048576).toFixed(2)} MiB | Storage ${(st0.total / 1048576).toFixed(2)} MiB(실행 전) | 끝까지 받은 종목 ${done.size}/${codes.length} | 한 기준일이 ${AGM_PAGE_ROWS}행을 채운 종목 ${sameDay.size}`);
  if (failed) throw new Error(`수집 중단 ${failed}`);

  const cnt = new Map<string, number>(), types = new Map<string, number>();
  for (const c of codes) { cnt.set(String(data[c].length), (cnt.get(String(data[c].length)) ?? 0) + 1); for (const r of data[c]) types.set(r.gen_meet_type ?? "?", (types.get(r.gen_meet_type ?? "?") ?? 0) + 1); }
  console.log(`종목당 행 수 ${Math.min(...[...cnt.keys()].map(Number))}~${Math.max(...[...cnt.keys()].map(Number))}, 정확히 20행 ${cnt.get("20") ?? 0}종목\n총회 구분 ${[...types].map(([k, v]) => `${k} ${v}`).join(" · ")}`);
  const reg = new Map(codes.map((c) => [c, [...new Set(data[c].filter((r) => /정기/.test(r.gen_meet_type ?? "")).map((r) => iso(r.gen_meet_dt)).filter(Boolean))].sort()]));
  const byY = new Map<string, Set<string>>();
  for (const [c, ds] of reg) for (const d of ds) (byY.get(d.slice(0, 4)) ?? byY.set(d.slice(0, 4), new Set()).get(d.slice(0, 4))!).add(c);
  console.log(`S1 해마다 정기주총일이 있는 종목 수: ${[...byY].sort().map(([y, s]) => `${y} ${s.size}`).join(" · ")}`);
  const ok = (x: { d: string; code: string }): boolean => (reg.get(x.code) ?? []).some((m) => m <= x.d && Date.parse(x.d) - Date.parse(m) <= AGM_VALID_DAYS * 86_400_000);
  const per = months.map((d) => { const a = sm.filter((x) => x.d === d); return { d, r: a.filter(ok).length / a.length }; });
  let start = months[0];
  for (let i = per.length - 1; i >= 0; i--) if (per[i].r < 0.8) { start = per[i + 1]?.d ?? "없음"; break; }
  const judge = (from: string): void => {
    const a = sm.filter((x) => x.d >= from), e = a.filter((x) => ended.has(x.code));
    console.log(`S2 ${from}~: ${pct(a.filter(ok).length, a.length)} (기준 ${AGM_MIN_COVER * 100}%) | S3 끝난 종목 ${pct(e.filter(ok).length, e.length)} (기준 ${AGM_MIN_COVER_ENDED * 100}%)`);
  };
  judge(months[0]);
  console.log(`모든 신호일이 80% 이상인 첫 월말: ${start}`);
  if (start !== months[0] && start !== "없음") judge(start);
  console.log(`월말별 비율(1월만): ${per.filter((x) => x.d.slice(5, 7) === "01").map((x) => `${x.d.slice(0, 4)} ${(100 * x.r).toFixed(0)}`).join(" · ")}`);
  const bad = AGM_KNOWN.filter(([c, d]) => !(reg.get(c) ?? []).includes(d));
  console.log(`S4 아는 개최일 ${AGM_KNOWN.length - bad.length}/${AGM_KNOWN.length} (기준 ${AGM_KNOWN_MIN_MATCH}) | 어긋남 ${bad.map(([c, d]) => `${c} ${d} ↔ 자료 ${(reg.get(c) ?? []).filter((x) => x.startsWith(d.slice(0, 4))).join("/") || "없음"}`).join(" · ") || "없음"}`);
  const miss = codes.filter((c) => (reg.get(c) ?? []).length === 0);
  console.log(`정기주총일이 하나도 없는 종목 ${miss.length}: ${miss.map((c) => `${c}${ended.has(c) ? "(끝남)" : ""}`).join(", ")}`);
  for (const y of ["2012", "2016", "2020", "2025"]) {
    const m = new Map<string, number>();
    for (const ds of reg.values()) for (const d of ds) if (d.startsWith(y)) m.set(d, (m.get(d) ?? 0) + 1);
    console.log(`  ${y} 개최일 ${m.size}가지, 많은 날 ${[...m].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([d, n]) => `${d} ${n}`).join(" · ")}, 하루 1~3곳인 날의 종목 ${[...m.values()].filter((n) => n <= 3).reduce((a, b) => a + b, 0)}`);
  }
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
