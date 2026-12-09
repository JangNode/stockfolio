/**
 * [임시 연구 — 병합 금지] 자동 회차 13 데이터 수집(사용자 승인 2026-12-09, PROTOCOL §9-3 한도). 문서: docs/research/r13-data-probe.md.
 * R13_MODE=opinion: KIS 국내주식 종목투자의견(FHKST663300C0) — 증권사별 투자의견·목표주가를 보고일과 함께. 2015~2026 월말 K200P(PIT)에 한 번이라도 든 종목,
 *   2014-07-01~2026-10-26을 반기 창으로 조회하고, 한 번에 최대 100행이라 100행이 오면 창을 반으로 나눠 다시 조회(7일 이하 창은 그대로 두고 잘림으로 센다).
 *   이어받기: 완료 창 목록을 research/r13/opinion_done.json에, 행을 research/r13/opinion.parquet에 저장.
 * R13_MODE=check: 저장본 요약(외부 호출 0).
 * KIS 회차 5만·한 실행 3만 호출·270분 이내, KST 14:00~15:40에는 호출하지 않는다(대기). 연구 DB 쓰기 0(KIS 토큰 행 갱신만), 키 값 출력 없음, 필요한 칸만 저장.
 */
import { kisGetForResearch } from "@/lib/kis";
import { encodeTable, decodeTable, downloadBuf, uploadBuf, storageUsage, MiB, kstTime, type ColDef, type Row } from "@/lib/nBookStore";
import { loadHarness, loadK200P, SNAP_END, storageLine } from "./researchHarness";

const PREFIX = "research/r13";
const F_OP = `${PREFIX}/opinion.parquet`, F_DONE = `${PREFIX}/opinion_done.json`;
const QT = "/uapi/domestic-stock/v1/quotations/invest-opinion";
/** 사전 승인 KIS 회차 5만 · 한 실행 3만 · 270분(PROTOCOL §9-3). */
const ROUND_CAP = 50_000, RUN_CAP = 30_000, RUN_MINUTES = 270;
const FROM = "20140701", TO = "20261026", UNIV_FROM = "2015-01-01";
const MAX_ROWS = 100, MIN_SPLIT_DAYS = 7;
const OP_COLS: ColDef[] = ["code", "dt", "broker", "opn_cd", "opn_nm", "prev_cd", "tp"].map((name) => ({ name, type: "STRING" as const }));
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const blockedNow = (): boolean => { const k = new Date(Date.now() + 9 * 3600_000), m = k.getUTCHours() * 60 + k.getUTCMinutes(); return m >= 14 * 60 && m < 15 * 60 + 40; };
const d8 = (t: number): string => new Date(t).toISOString().slice(0, 10).replace(/-/g, "");
const t8 = (s: string): number => Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8));
const halves = (): [string, string][] => { const out: [string, string][] = []; for (let y = 2014; y <= 2026; y++) for (const [a, b] of [["0101", "0630"], ["0701", "1231"]]) { const s = `${y}${a}`, e = `${y}${b}`; if (e < FROM || s > TO) continue; out.push([s < FROM ? FROM : s, e > TO ? TO : e]); } return out; };
interface Done { windows: string[]; calls: number; truncated: number; runs: number }

async function opinion(): Promise<void> {
  const t0 = Date.now();
  const h = await loadHarness(), { kAt } = await loadK200P(h);
  const codes = new Set<string>();
  for (const d of h.monthEnds) if (d >= UNIV_FROM) for (const s of kAt(d)) codes.add(s.code);
  const univ = [...codes].sort();
  const db = await downloadBuf(F_DONE), done: Done = db ? (JSON.parse(Buffer.from(db).toString("utf-8")) as Done) : { windows: [], calls: 0, truncated: 0, runs: 0 };
  const doneSet = new Set(done.windows);
  const b = await downloadBuf(F_OP), rows: Row[] = b ? await decodeTable(b) : [];
  const seen = new Set(rows.map((r) => `${r.code}|${r.dt}|${r.broker}|${r.opn_cd}|${r.tp}`));
  const before = await storageUsage();
  done.runs++;
  console.log(`종목 ${univ.length}개(${UNIV_FROM}~ 월말 K200P), 창 ${halves().length}개/종목, 완료 창 ${doneSet.size}, 누적 호출 ${done.calls} | 회차 상한 ${ROUND_CAP}, 실행 상한 ${RUN_CAP}·${RUN_MINUTES}분 | Storage ${(before.total / MiB).toFixed(2)} MiB`);
  let n = 0, empty = 0, fail = 0, stop = "전체 처리 완료";
  const flush = async (): Promise<void> => { done.windows = [...doneSet]; await uploadBuf(F_OP, encodeTable(OP_COLS, rows)); await uploadBuf(F_DONE, Buffer.from(JSON.stringify(done))); console.log(`  저장: ${rows.length}행, 이번 호출 ${n}, 누적 ${done.calls}, 완료 창 ${doneSet.size}, KST ${kstTime()}`); };
  outer: for (const code of univ) {
    for (const [s0, e0] of halves()) {
      if (doneSet.has(`${code}|${s0}|${e0}`)) continue;
      const stack: [string, string][] = [[s0, e0]];
      while (stack.length) {
        if (n >= RUN_CAP) { stop = `실행 상한 ${RUN_CAP}호출`; break outer; }
        if (done.calls >= ROUND_CAP) { stop = `회차 상한 ${ROUND_CAP}호출`; break outer; }
        if ((Date.now() - t0) / 60_000 > RUN_MINUTES) { stop = `실행 시간 ${RUN_MINUTES}분`; break outer; }
        while (blockedNow()) { console.log(`  [대기] KST ${kstTime()} 호출 금지 시간대`); await sleep(60_000); }
        const [s, e] = stack.pop() as [string, string];
        let out: Record<string, string>[] | null = null;
        for (let a = 0; a < 3 && out === null; a++) {
          try { const j = await kisGetForResearch(QT, "FHKST663300C0", { FID_COND_MRKT_DIV_CODE: "J", FID_COND_SCR_DIV_CODE: "16633", FID_INPUT_ISCD: code, FID_INPUT_DATE_1: s, FID_INPUT_DATE_2: e }); out = (j.output as Record<string, string>[] | undefined) ?? []; }
          catch { await sleep(2000 * (a + 1)); }
          n++; done.calls++;
        }
        if (out === null) { fail++; if (fail >= 20) { stop = "실패 20회"; break outer; } continue; }
        const span = (t8(e) - t8(s)) / 86_400_000;
        if (out.length >= MAX_ROWS && span > MIN_SPLIT_DAYS) { const mid = d8(t8(s) + Math.floor(span / 2) * 86_400_000); stack.push([s, mid], [d8(t8(mid) + 86_400_000), e]); continue; }
        if (out.length >= MAX_ROWS) done.truncated++;
        if (!out.length) empty++;
        for (const r of out) {
          const row = { code, dt: r.stck_bsop_date ?? "", broker: (r.mbcr_name ?? "").trim(), opn_cd: r.invt_opnn_cls_code ?? "", opn_nm: (r.invt_opnn ?? "").trim(), prev_cd: r.rgbf_invt_opnn_cls_code ?? "", tp: r.hts_goal_prc ?? "" };
          const k = `${row.code}|${row.dt}|${row.broker}|${row.opn_cd}|${row.tp}`;
          if (!/^\d{8}$/.test(row.dt) || seen.has(k)) continue;
          seen.add(k); rows.push(row);
        }
        if (n % 500 === 0) await flush();
      }
      doneSet.add(`${code}|${s0}|${e0}`);
    }
  }
  await flush();
  const after = await storageUsage();
  console.log(`\n=== 종목투자의견 수집 결과 ===\n| 항목 | 값 |\n|---|---|\n| 이번 실행 KIS 호출 | ${n} |\n| 누적 호출(회차) | ${done.calls} |\n| 빈 창 | ${empty} |\n| 실패 | ${fail} |\n| 잘린 창(7일 이하에 100행) 누적 | ${done.truncated} |\n| 정지 사유 | ${stop} |\n| 완료 창 | ${doneSet.size} / ${univ.length * halves().length} |\n| 행 | ${rows.length} |\n| Storage 전→후 | ${(before.total / MiB).toFixed(2)} → ${(after.total / MiB).toFixed(2)} MiB |\n${storageLine()} | 연구 DB 쓰기 0(KIS 토큰 행 갱신만) | 키 값 출력 없음`);
}

async function check(): Promise<void> {
  const b = await downloadBuf(F_OP);
  if (!b) { console.log("저장본 없음"); return; }
  const rows = await decodeTable(b), h = await loadHarness(), { kAt } = await loadK200P(h);
  const byYear = new Map<string, number>(), codes = new Set<string>(), brokers = new Map<string, number>(), cd = new Map<string, number>();
  for (const r of rows) { const y = String(r.dt).slice(0, 4); byYear.set(y, (byYear.get(y) ?? 0) + 1); codes.add(String(r.code)); brokers.set(String(r.broker), (brokers.get(String(r.broker)) ?? 0) + 1); cd.set(`${r.opn_cd}:${r.opn_nm}`, (cd.get(`${r.opn_cd}:${r.opn_nm}`) ?? 0) + 1); }
  const ds = rows.map((r) => String(r.dt)).sort();
  console.log(`=== 종목투자의견 저장본: ${rows.length}행, 종목 ${codes.size}, 보고일 ${ds[0]}~${ds[ds.length - 1]}, 증권사 ${brokers.size} ===`);
  console.log(`연도별 행: ${[...byYear].sort().map(([y, v]) => `${y} ${v}`).join(" · ")}`);
  console.log(`의견 코드(상위 15): ${[...cd].sort((a, b2) => b2[1] - a[1]).slice(0, 15).map(([k, v]) => `${k} ${v}`).join(" · ")}`);
  const nm = new Map<string, number>(); for (const r of rows) nm.set(String(r.opn_nm), (nm.get(String(r.opn_nm)) ?? 0) + 1);
  console.log(`의견 이름 전체(${nm.size}종, 많은 순): ${[...nm].sort((a, b2) => b2[1] - a[1]).map(([k, v]) => `${k || "(빈칸)"} ${v}`).join(" · ")}`);
  const lastOf = new Map(h.codes.map((c) => { const st = h.byCode.get(c); return [c, st && st.dates.length ? st.dates[st.dates.length - 1] : ""] as [string, string]; }));
  const gone = [...codes].filter((c) => (lastOf.get(c) ?? "") !== "" && (lastOf.get(c) as string) < h.dataEnd);
  console.log(`소멸(가격 마지막 날 < ${h.dataEnd}) 종목 중 행 있는 종목 ${gone.length}개, 그 행 ${rows.filter((r) => gone.includes(String(r.code))).length}개 (예: ${gone.slice(0, 8).join(",")})`);
  {
    const univ = new Set<string>(); for (const d of h.monthEnds) if (d >= UNIV_FROM) for (const st of kAt(d)) univ.add(st.code);
    const dead = [...univ].filter((c) => (lastOf.get(c) ?? "") < h.dataEnd), deadNo = dead.filter((c) => !codes.has(c)), liveNo = [...univ].filter((c) => !dead.includes(c) && !codes.has(c));
    console.log(`생존 편향 점검: 수집 대상 ${univ.size}종목 중 소멸 ${dead.length}(행 없음 ${deadNo.length}) · 생존인데 행 없음 ${liveNo.length}`);
    const yr = new Map<string, [number, number, number]>();
    for (const d of h.monthEnds) { if (d < "2016-01-01") continue; const e = yr.get(d.slice(0, 4)) ?? [0, 0, 0]; for (const st of kAt(d)) { e[0]++; if (dead.includes(st.code)) e[1]++; if (deadNo.includes(st.code)) e[2]++; } yr.set(d.slice(0, 4), e); }
    console.log(`월말 K200P 종목-월 중 나중에 소멸하는 종목 비율 / 그중 의견 행 없음 비율(%): ${[...yr].map(([y, e]) => `${y} ${((e[1] / e[0]) * 100).toFixed(1)}/${((e[2] / e[0]) * 100).toFixed(1)}`).join(" · ")}`);
  }
  const tpOk = rows.filter((r) => Number(r.tp) > 0).length;
  console.log(`목표주가 > 0 비율 ${((tpOk / rows.length) * 100).toFixed(2)}%`);
  const byCode = new Map<string, string[]>(); for (const r of rows) { const a = byCode.get(String(r.code)) ?? []; a.push(String(r.dt)); byCode.set(String(r.code), a); }
  console.log(`\n월말 K200P 중 직전 6개월 안 보고 1건 이상 종목 비율(연도 평균 %):`);
  const yr = new Map<string, number[]>();
  for (const d of h.monthEnds) { if (d < "2015-06-30") continue; const dd = d.replace(/-/g, ""), lo = String(Number(dd.slice(0, 4)) - (Number(dd.slice(4, 6)) <= 6 ? 1 : 0)) + String(((Number(dd.slice(4, 6)) + 5) % 12) + 1).padStart(2, "0") + dd.slice(6); const ks = kAt(d); let ok = 0; for (const s of ks) if ((byCode.get(s.code) ?? []).some((x) => x < dd && x >= lo)) ok++; const a = yr.get(d.slice(0, 4)) ?? []; a.push(ks.length ? (ok / ks.length) * 100 : 0); yr.set(d.slice(0, 4), a); }
  console.log([...yr].map(([y, a]) => `${y} ${(a.reduce((u, v) => u + v, 0) / a.length).toFixed(1)}`).join(" · "));
  console.log(`\n${storageLine()} | 외부 호출 0`);
}

async function main(): Promise<void> {
  if (!SNAP_END || process.env.PARQUET_CACHE_FROZEN !== "1") throw new Error("고정 스냅샷 모드가 아니면 실행하지 않는다");
  const MODE = (process.env.R13_MODE ?? "").trim();
  console.log(`회차 13 수집 ${MODE} 시작 ${new Date().toISOString()} | 저장 Storage ${PREFIX}, 키 비출력`);
  if (MODE === "opinion") await opinion(); else if (MODE === "check") await check(); else throw new Error("R13_MODE=opinion|check 필요");
}
main().catch((e) => { console.error(e); process.exit(1); });
