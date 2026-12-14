/**
 * [임시 연구 — 병합 금지] 자동 회차 19 자료 점검·보강 수집(사용자 승인 2026-12-11·12-13, PROTOCOL §9-3 한도). 문서: docs/research/r19-data-probe.md.
 * R19_MODE=fields: 보유 DART 수집본(회차 9 자기주식·직원, 회차 10 소액주주·직원) 칸과 사업연도별 채움(외부 호출 0).
 * R19_MODE=collect(2026-12-14 회차 19 예외 진행 SHB1·LBR1):
 *   ① 사업연도 2013~2014 보강 — 2014-01~2015-12 월말 K200P(PIT)에 든 회사의 소액주주(사업)·직원(사업) 현황 → research/r19/{mrhl,emp}_early.parquet(응답 모든 칸).
 *   ② 별도(OFS) 매출 — 2014-01~2026-10 월말 K200P에 든 회사의 단일회사 주요계정(fnlttSinglAcnt, 사업보고서) 사업연도 2013~2025 → research/r19/acnt.parquet.
 *      직원 현황(급여 총액)은 그 법인 직원만이라 LBR1 분모도 별도 매출로 맞춘다(한 번 호출에 연결·별도 행이 함께 온다).
 *   연구용 키 DART_API_KEY_3 → _2(키당 하루 16,000 = 한도 20,000의 80%), 회차 40,000 이내.
 * R19_MODE=check: 보강본 요약·생존 편향(외부 호출 0). 연구 DB 쓰기 0, 키 값 출력 없음.
 */
import AdmZip from "adm-zip";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { encodeTable, decodeTable, downloadBuf, uploadBuf, storageUsage, MiB, type ColDef, type Row } from "@/lib/nBookStore";
import { loadHarness, loadK200P, selectAll, SNAP_END, storageLine } from "./researchHarness";

const DART = "https://opendart.fss.or.kr/api";
const PREFIX = "research/r19";
const KEYS = ["DART_API_KEY_3", "DART_API_KEY_2"] as const, KEY_CAP = 16_000, ROUND_CAP = 40_000, PRESPENT = 82;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const num = (v: unknown): number => { const x = Number(String(v ?? "").split(",").join("").replace("%", "").trim()); return String(v ?? "").trim() === "" || String(v ?? "").trim() === "-" ? Number.NaN : x; };
const rd = async (p: string): Promise<Record<string, unknown>[]> => { const b = await downloadBuf(p); return b ? ((await decodeTable(b)) as Record<string, unknown>[]) : []; };

async function fields(): Promise<void> {
  for (const [nm, p] of [["자기주식(회차 9)", "research/r9/treasury.parquet"], ["직원(회차 9)", "research/r9/emp.parquet"], ["직원(회차 10)", "research/r10/emp.parquet"], ["소액주주(회차 10)", "research/r10/mrhl.parquet"]] as const) {
    const rows = await rd(p);
    console.log(`\n=== ${nm} ${p}: ${rows.length}행, 칸 ${Object.keys(rows[0] ?? {}).join(",")} ===`);
    const by = new Map<string, Map<string, number>>();
    const cnt = (y: string, k: string): void => { const m = by.get(y) ?? new Map<string, number>(); m.set(k, (m.get(k) ?? 0) + 1); by.set(y, m); };
    for (const r of rows) {
      if (String(r.status) !== "000") continue;
      const y = String(r.bsns_year); cnt(y, "행");
      if (p.includes("treasury")) { if (/총계/.test(String(r.acqs_mth1 ?? "")) && /보통|의결권 있는/.test(String(r.stock_knd ?? ""))) { cnt(y, "총계·보통"); if (num(r.change_qy_incnr) > 0) cnt(y, "소각>0"); if (Number.isFinite(num(r.change_qy_incnr))) cnt(y, "소각 숫자"); } }
      if (p.includes("emp")) { for (const k of ["fyer_salary_totamt", "jan_salary_am", "avrg_cnwk_sdytrn", "sm"]) if (Number.isFinite(num(r[k]))) cnt(y, k); }
      if (p.includes("mrhl")) { for (const k of ["shrholdr_co", "hold_stock_co", "stock_tot_co"]) if (Number.isFinite(num(r[k]))) cnt(y, k); }
    }
    const keys = [...new Set([...by.values()].flatMap((m) => [...m.keys()]))];
    console.log(`| 사업연도 | ${keys.join(" | ")} |\n|---|${keys.map(() => "---").join("|")}|`);
    for (const [y, m] of [...by].sort()) console.log(`| ${y} | ${keys.map((k) => m.get(k) ?? 0).join(" | ")} |`);
    if (p.includes("treasury")) { const ex = rows.filter((r) => num(r.change_qy_incnr) > 0).slice(0, 3); console.log(`  소각 예: ${ex.map((r) => `${r.stock_code} FY${r.bsns_year} ${r.reprt_code} ${r.acqs_mth1}/${r.acqs_mth2}/${r.stock_knd} 소각 ${r.change_qy_incnr}`).join(" · ")}`); }
  }
  console.log(`\n${storageLine()} | 외부 호출 0`);
}

interface Done { corps: string[]; calls: Record<string, number>; total: number; runs: number }
async function collect(): Promise<void> {
  const t0 = Date.now(), h = await loadHarness(), { kAt } = await loadK200P(h);
  const early = new Set<string>(), univ = new Set<string>();
  for (const d of h.monthEnds) { if (d >= "2014-01-01" && d <= "2015-12-31") for (const s of kAt(d)) early.add(s.code); if (d >= "2014-01-01") for (const s of kAt(d)) univ.add(s.code); }
  const corpRows = await selectAll<Record<string, unknown>>("dart_corp_codes", (f, t) => supabaseAdmin.from("dart_corp_codes").select("stock_code, corp_code").range(f, t));
  const corpOf = new Map(corpRows.map((r) => [String(r.stock_code), String(r.corp_code)]));
  const keyOf = (i: number): string => process.env[KEYS[i]] ?? "";
  const dn = await downloadBuf(`${PREFIX}/_progress.json`), done: Done = dn ? (JSON.parse(Buffer.from(dn).toString("utf-8")) as Done) : { corps: [], calls: {}, total: PRESPENT, runs: 0 };
  done.runs++;
  const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10), used = new Map(KEYS.map((k) => [k, done.calls[`${today}|${k}`] ?? 0]));
  // 매핑 없는 회사는 고유번호 파일(1회)로 보완
  const miss = [...univ].filter((c) => !corpOf.has(c));
  if (miss.length) { const zr = await fetch(`${DART}/corpCode.xml?crtfc_key=${keyOf(0)}`); used.set(KEYS[0], (used.get(KEYS[0]) ?? 0) + 1); done.total++; const z = new AdmZip(Buffer.from(await zr.arrayBuffer())); let xml = ""; for (const e of z.getEntries()) xml += e.getData().toString("utf-8"); for (const m of xml.matchAll(/<corp_code>(\d+)<\/corp_code>\s*<corp_name>[^<]*<\/corp_name>\s*(?:<corp_eng_name>[^<]*<\/corp_eng_name>\s*)?<stock_code>([^<]*)<\/stock_code>/g)) if (m[2].trim() && !corpOf.has(m[2].trim())) corpOf.set(m[2].trim(), m[1]); }
  const list = [...univ].sort(), noCorp = list.filter((c) => !corpOf.has(c));
  const gone = list.filter((c) => (h.byCode.get(c)?.last ?? "") < h.dataEnd);
  console.log(`2014-01~2026-10 월말 K200P ${list.length}개사(소멸 ${gone.length}, 2014~2015 보강 대상 ${early.size}), 고유번호 없음 ${noCorp.length}(${noCorp.join(",")}) | 완료 ${done.corps.length} | 회차 누적 ${done.total}/${ROUND_CAP} | 오늘 키 사용 ${[...used].map(([k, v]) => `${k.slice(-1)}:${v}`).join(" ")}`);
  const out = { mrhl_early: await rd(`${PREFIX}/mrhl_early.parquet`), emp_early: await rd(`${PREFIX}/emp_early.parquet`), acnt: await rd(`${PREFIX}/acnt.parquet`) } as Record<string, Row[]>;
  const doneSet = new Set(done.corps);
  let stop = "전체 처리 완료", n = 0;
  const call = async (path: string): Promise<{ status: string; list: Record<string, unknown>[] } | null> => {
    for (let a = 0; a < 3; a++) {
      const ki = KEYS.findIndex((k) => (used.get(k) ?? 0) < KEY_CAP && keyOf(KEYS.indexOf(k)));
      if (ki < 0) { stop = "두 키 모두 오늘 한도(16,000)"; return null; }
      if (done.total >= ROUND_CAP) { stop = `회차 상한 ${ROUND_CAP}`; return null; }
      used.set(KEYS[ki], (used.get(KEYS[ki]) ?? 0) + 1); done.total++; n++;
      try { const r = await fetch(`${DART}/${path}&crtfc_key=${keyOf(ki)}`); const j = (await r.json()) as { status?: string; list?: Record<string, unknown>[] }; await sleep(150); if (j.status === "020") { used.set(KEYS[ki], KEY_CAP); continue; } return { status: j.status ?? "?", list: j.list ?? [] }; }
      catch { await sleep(1000 * (a + 1)); }
    }
    return null;
  };
  const flush = async (): Promise<void> => {
    for (const k of Object.keys(out)) { const cols: ColDef[] = [...new Set(out[k].flatMap((r) => Object.keys(r)))].map((name) => ({ name, type: "STRING" as const })); if (out[k].length) await uploadBuf(`${PREFIX}/${k}.parquet`, encodeTable(cols, out[k].map((r) => Object.fromEntries(cols.map((c) => [c.name, String(r[c.name] ?? "")]))))); }
    done.corps = [...doneSet]; for (const [k, v] of used) done.calls[`${today}|${k}`] = v;
    await uploadBuf(`${PREFIX}/_progress.json`, Buffer.from(JSON.stringify(done)));
  };
  outer: for (const code of list) {
    if (doneSet.has(code) || !corpOf.has(code)) continue;
    if ((Date.now() - t0) / 60_000 > 240) { stop = "실행 시간 240분"; break; }
    const corp = corpOf.get(code) as string;
    for (let fy = 2013; fy <= 2025; fy++) {
      const jobs: [string, string, string][] = [...(fy <= 2014 && early.has(code) ? [["mrhl_early", "mrhlSttus", "11011"], ["emp_early", "empSttus", "11011"]] as [string, string, string][] : []), ["acnt", "fnlttSinglAcnt", "11011"]];
      for (const [k, api, rc] of jobs) {
        const j = await call(`${api}.json?corp_code=${corp}&bsns_year=${fy}&reprt_code=${rc}`);
        if (!j) break outer;
        const meta = { corp_code: corp, stock_code: code, bsns_year: String(fy), reprt_code: rc, status: j.status };
        if (!j.list.length) out[k].push(meta);
        for (const it of j.list) { const r: Row = { ...meta }; for (const [f, v] of Object.entries(it)) if (!["corp_name", "corp_cls", "corp_code"].includes(f)) r[f] = String(v ?? ""); out[k].push(r); }
      }
    }
    doneSet.add(code);
    if (doneSet.size % 50 === 0) { await flush(); console.log(`  저장: 완료 ${doneSet.size}/${list.length}, 이번 호출 ${n}, 회차 누적 ${done.total}`); }
  }
  const before = await storageUsage();
  await flush();
  const after = await storageUsage();
  console.log(`\n=== 보강 수집 결과 === 이번 호출 ${n} | 회차 누적 ${done.total}/${ROUND_CAP} | 완료 ${doneSet.size}/${list.length - noCorp.length} | 정지 사유 ${stop} | 행 소액(2013~14) ${out.mrhl_early.length}·직원(2013~14) ${out.emp_early.length}·주요계정 ${out.acnt.length} | Storage ${(before.total / MiB).toFixed(2)} → ${(after.total / MiB).toFixed(2)} MiB | ${storageLine()} | 키 비출력`);
}

async function check(): Promise<void> {
  const h = await loadHarness(), { kAt } = await loadK200P(h);
  const univ = new Set<string>(); for (const d of h.monthEnds) if (d >= "2014-01-01") for (const s of kAt(d)) univ.add(s.code);
  const gone = [...univ].filter((c) => (h.byCode.get(c)?.last ?? "") < h.dataEnd);
  for (const k of ["mrhl_early", "emp_early", "acnt"]) {
    const rows = await rd(`${PREFIX}/${k}.parquet`), ok = new Set(rows.filter((r) => r.status === "000").map((r) => String(r.stock_code)));
    const st = new Map<string, number>(); for (const r of rows) st.set(`${r.bsns_year}:${r.status}`, (st.get(`${r.bsns_year}:${r.status}`) ?? 0) + 1);
    console.log(`${k}_early: ${rows.length}행, status 000 종목 ${ok.size}/${univ.size}(소멸 ${gone.filter((c) => ok.has(c)).length}/${gone.length}) | 사업연도:상태 행 ${[...st].sort().map(([a, b]) => `${a} ${b}`).join(" · ")}`);
    if (k === "acnt") { const f = rows.filter((r) => r.status === "000"); const nm = new Map<string, number>(); for (const r of f) if (String(r.fs_div) === "OFS") nm.set(String(r.account_nm), (nm.get(String(r.account_nm)) ?? 0) + 1); console.log(`  별도(OFS) 계정 이름 상위: ${[...nm].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([a, b]) => `${a} ${b}`).join(" · ")} | 칸 ${Object.keys(f[0] ?? {}).join(",")}`); }
    if (k === "mrhl_early") { const f = rows.filter((r) => r.status === "000"); console.log(`  소액주주 수 숫자 ${f.filter((r) => Number.isFinite(num(r.shrholdr_co))).length}/${f.length}`); }
    if (k === "emp_early") { const f = rows.filter((r) => r.status === "000"); console.log(`  급여 총액 숫자 ${f.filter((r) => Number.isFinite(num(r.fyer_salary_totamt))).length}/${f.length}`); }
  }
  console.log(`\n${storageLine()} | 외부 호출 0`);
}

async function main(): Promise<void> {
  if (!SNAP_END || process.env.PARQUET_CACHE_FROZEN !== "1") throw new Error("고정 스냅샷 모드가 아니면 실행하지 않는다");
  const MODE = (process.env.R19_MODE ?? "").trim();
  console.log(`회차 19 ${MODE} 시작 ${new Date().toISOString()} | 저장 Storage ${PREFIX}, 키 비출력`);
  if (MODE === "fields") await fields(); else if (MODE === "collect") await collect(); else if (MODE === "check") await check(); else throw new Error("R19_MODE=fields|collect|check 필요");
}
main().catch((e) => { let m = String((e as Error).message ?? e); for (const k of KEYS) { const v = process.env[k]; if (v) m = m.split(v).join("***"); } console.error(m); process.exit(1); });
