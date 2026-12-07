/**
 * [임시 연구 — 병합 금지] 자동 회차 9 DART 과거 데이터 가능성 점검·수집(PROTOCOL §9-3 사전 승인 범위). 문서: docs/research/r9-data-collection.md.
 * R9_MODE=probe: 표본 12개사로 elestock(임원·주요주주 소유보고)·tesstkAcqsDspsSttus(자기주식 취득·처분 현황)·empSttus(직원 현황) 응답의 status·필드·날짜 범위를 확인하고 본 수집 호출 수를 추정한다(저장 없음).
 * R9_MODE=collect: 대상 종목 전체를 Storage research/r9/ 세 파일(parquet)에 이어받기로 쌓는다(회사 단위 완료 기록).
 * DART는 위 세 API만 호출. 연구용 키 DART_API_KEY_3 → _2(키당 하루 16,000건 = 한도 20,000의 80%), 회차 전체 40,000건 이내. 연구 DB 쓰기 0, 키 값 출력 없음, 원문은 저장하지 않는다(필드 값만).
 */
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { encodeTable, decodeTable, downloadBuf, uploadBuf, storageUsage, MiB, kstDate, type ColDef, type Row } from "@/lib/nBookStore";
import * as C from "@/lib/autoRound9DartConfig";
import { type PoolKey } from "./dartKeyPool";
import { loadHarness, loadK200P, verifySnapshotManifest, selectAll, mulberry32, SNAP_END, storageLine } from "./researchHarness";

const DART = "https://opendart.fss.or.kr/api";
const T0 = Date.now();
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const isoOf = (d: string): string => (/^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : d.slice(0, 10));
const statusOf = (buf: Buffer): string | undefined => /"status"\s*:\s*"(\d+)"/.exec(buf.toString("utf-8", 0, 400))?.[1];
type Ep = "insider" | "major" | "treasury" | "emp";

class DailyKeyPool {
  used = new Map<string, number>(); got020 = new Map<string, number>(); total = 0; stopReason: string | null = null;
  private disabled = new Set<string>();
  constructor(private keys: PoolKey[], private totalCap: number) { for (const k of keys) { this.used.set(k.name, 0); this.got020.set(k.name, 0); } }
  private open(k: PoolKey): boolean { return !this.disabled.has(k.name) && (k.cap === undefined || (this.used.get(k.name) ?? 0) < k.cap); }
  reserve(): PoolKey | null {
    if (this.stopReason) return null;
    if (this.total >= this.totalCap) { this.stopReason = `전체 요청 상한 ${this.totalCap}건 도달`; return null; }
    const k = this.keys.find((x) => this.open(x));
    if (!k) { this.stopReason = "모든 키가 오늘 한도(또는 status 020)에 도달"; return null; }
    this.total++; this.used.set(k.name, (this.used.get(k.name) ?? 0) + 1);
    return k;
  }
  on020(name: string): boolean { this.got020.set(name, (this.got020.get(name) ?? 0) + 1); this.disabled.add(name); const more = this.keys.some((x) => this.open(x)); if (!more) this.stopReason = `${name} status 020 수신, 전환할 키 없음`; return more; }
}
let pool: DailyKeyPool;
let nextSlot = 0;
const slot = async (): Promise<void> => { const now = Date.now(), s = Math.max(now, nextSlot); nextSlot = s + C.R9_GAP_MS; if (s > now) await sleep(s - now); };
const stats = { calls: 0, retries: 0, timeouts: 0, http5xx: 0 };
interface Out { status: string; items: Record<string, unknown>[] }
async function dartJson(path: string): Promise<Out | null> {
  for (let attempt = 0; attempt <= C.R9_MAX_RETRIES; attempt++) {
    const k = pool.reserve();
    if (!k) return null;
    await slot();
    try {
      const ac = new AbortController(), to = setTimeout(() => ac.abort(), C.R9_FETCH_TIMEOUT_MS);
      let res: Response;
      try { res = await fetch(`${DART}/${path}&crtfc_key=${k.value}`, { signal: ac.signal }); } finally { clearTimeout(to); }
      const buf = Buffer.from(await res.arrayBuffer());
      stats.calls++;
      if (res.status === 429 || res.status >= 500) { stats.http5xx++; throw new Error(`HTTP ${res.status}`); }
      const st = statusOf(buf);
      if (st === "020") { if (pool.on020(k.name)) { attempt--; continue; } return null; }
      if (st === "800") throw new Error("status 800");
      const j = JSON.parse(buf.toString("utf-8")) as { status?: string; list?: Record<string, unknown>[] };
      return { status: j.status ?? "?", items: j.list ?? [] };
    } catch (e) { if ((e as Error).name === "AbortError") stats.timeouts++; if (attempt < C.R9_MAX_RETRIES) { stats.retries++; await sleep(C.R9_RETRY_BASE_MS * 2 ** attempt); } }
  }
  return null;
}
const getInsider = (corp: string): Promise<Out | null> => dartJson(`elestock.json?corp_code=${corp}`);
const getTreasury = (corp: string, fy: number, rc: string): Promise<Out | null> => dartJson(`tesstkAcqsDspsSttus.json?corp_code=${corp}&bsns_year=${fy}&reprt_code=${rc}`);
const getMajor = (corp: string, fy: number, rc: string): Promise<Out | null> => dartJson(`hyslrSttus.json?corp_code=${corp}&bsns_year=${fy}&reprt_code=${rc}`);
const getEmp = (corp: string, fy: number): Promise<Out | null> => dartJson(`empSttus.json?corp_code=${corp}&bsns_year=${fy}&reprt_code=${C.R9_REPRT_ANNUAL}`);

const META: Record<Ep, string[]> = { insider: ["corp_code", "stock_code"], major: ["corp_code", "stock_code", "bsns_year", "reprt_code", "status"], treasury: ["corp_code", "stock_code", "bsns_year", "reprt_code", "status"], emp: ["corp_code", "stock_code", "bsns_year", "status"] };
const colsOf = (ep: Ep): ColDef[] => [...META[ep], ...C.R9_FIELDS[ep], "rcept_date"].filter((v, i, a) => a.indexOf(v) === i).map((name) => ({ name, type: "STRING" as const }));
const toRow = (ep: Ep, meta: Record<string, string>, it: Record<string, unknown>): Row => {
  const r: Row = { ...meta };
  for (const f of C.R9_FIELDS[ep]) r[f] = it[f] === undefined || it[f] === null ? "" : String(it[f]);
  const rn = String(it.rcept_no ?? "");
  r.rcept_date = /^\d{8}/.test(rn) ? isoOf(rn.slice(0, 8)) : "";
  return r;
};

interface Cand { code: string; corp: string }
async function main(): Promise<void> {
  const MODE = (process.env.R9_MODE ?? "").trim();
  if (MODE !== "probe" && MODE !== "collect" && MODE !== "check") throw new Error("R9_MODE=probe|collect|check 필요");
  if (MODE === "check") { await check(); return; }
  if (!SNAP_END || process.env.PARQUET_CACHE_FROZEN !== "1") throw new Error("고정 스냅샷 모드가 아니면 실행하지 않는다");
  console.log(`회차 9 DART ${MODE} 시작: ${new Date().toISOString()} | elestock·tesstkAcqsDspsSttus·empSttus만, 키 비출력, DB 쓰기 0, 키당 하루 ${C.R9_KEY_DAILY_CAP}건(한도 ${C.R9_KEY_DAILY_LIMIT}의 80%), 회차 ${C.R9_ROUND_CALL_CAP}건 이내`);
  console.log(await verifySnapshotManifest());
  const keys: PoolKey[] = [];
  for (const e of C.R9_KEY_ENVS) { const v = process.env[e]; if (v) keys.push({ name: e, value: v }); }
  if (!keys.length) throw new Error("연구용 DART 키(DART_API_KEY_3 또는 _2)가 없다");
  const h = await loadHarness();
  const { kAt } = await loadK200P(h);
  const corpRows = await selectAll<Record<string, unknown>>("dart_corp_codes", (f, t) => supabaseAdmin.from("dart_corp_codes").select("stock_code, corp_code").range(f, t));
  const corpOf = new Map(corpRows.map((r) => [String(r.stock_code), String(r.corp_code)]));
  const seen = new Map<string, Cand>();
  for (const d of h.monthEnds) {
    if (d < C.R9_SIGNAL_FROM || d > C.R9_SIGNAL_TO) continue;
    for (const s of kAt(d)) if (!seen.has(s.code)) seen.set(s.code, { code: s.code, corp: corpOf.get(s.code) ?? "" });
  }
  const all = [...seen.values()].sort((a, b) => (a.code < b.code ? -1 : 1));
  const noCorp = all.filter((c) => !c.corp);
  console.log(`${C.R9_SIGNAL_FROM}~${C.R9_SIGNAL_TO} 월말 K200P 종목 ${all.length}개, corp_code 매핑 ${all.length - noCorp.length}개(없는 종목 ${noCorp.length}: ${noCorp.slice(0, 20).map((c) => c.code).join(",")})`);
  const targets = all.filter((c) => c.corp);
  if (MODE === "probe") await probe(targets, keys); else await collect(targets, keys);
}

async function probe(targets: Cand[], keys: PoolKey[]): Promise<void> {
  pool = new DailyKeyPool(keys.map((k) => ({ ...k, cap: C.R9_KEY_DAILY_CAP })), C.R9_PROBE_CALL_CAP);
  const rnd = mulberry32(C.R9_PROBE_SEED), fixed = targets.filter((c) => (C.R9_PROBE_FIXED as readonly string[]).includes(c.code));
  const rest = targets.filter((c) => !fixed.includes(c)), pick: Cand[] = [...fixed];
  while (pick.length < fixed.length + C.R9_PROBE_RANDOM && rest.length) pick.push(rest.splice(Math.floor(rnd() * rest.length), 1)[0]);
  console.log(`\n점검 표본 ${pick.length}개사: ${pick.map((c) => c.code).join(", ")}`);
  const fieldSeen: Record<Ep, Map<string, number>> = { insider: new Map(), major: new Map(), treasury: new Map(), emp: new Map() };
  const stCount: Record<Ep, Map<string, number>> = { insider: new Map(), major: new Map(), treasury: new Map(), emp: new Map() };
  const items: Record<Ep, number> = { insider: 0, major: 0, treasury: 0, emp: 0 };
  const sample: Record<Ep, string[]> = { insider: [], major: [], treasury: [], emp: [] };
  const insDates: string[] = [];
  const note = (ep: Ep, o: Out | null, tag: string): void => {
    const st = o?.status ?? "실패"; stCount[ep].set(st, (stCount[ep].get(st) ?? 0) + 1);
    if (!o) return;
    items[ep] += o.items.length;
    for (const it of o.items) for (const k of Object.keys(it)) fieldSeen[ep].set(k, (fieldSeen[ep].get(k) ?? 0) + 1);
    if (sample[ep].length < 4) for (const it of o.items.slice(0, 2)) sample[ep].push(`${tag} ${C.R9_FIELDS[ep].map((f) => `${f}=${String(it[f] ?? "∅")}`).join(" ")}`);
  };
  for (const c of pick) {
    const PROBE2 = process.env.R9_PROBE2 === "1";
    if (!PROBE2) {
      const ins = await getInsider(c.corp); note("insider", ins, c.code);
      for (const it of ins?.items ?? []) { const d = String(it.rcept_dt ?? ""); if (d) insDates.push(d); }
      console.log(`  ${c.code} elestock: status ${ins?.status ?? "실패"}, ${ins?.items.length ?? 0}건`);
    }
    for (const fy of C.R9_PROBE_FYS) {
      if (PROBE2) { for (const rc of C.R9_REPRT_MAJOR) note("major", await getMajor(c.corp, fy, rc), `${c.code} FY${fy} ${rc}`); continue; }
      for (const rc of C.R9_REPRT_ALL) note("treasury", await getTreasury(c.corp, fy, rc), `${c.code} FY${fy} ${rc}`);
      note("emp", await getEmp(c.corp, fy), `${c.code} FY${fy}`);
    }
  }
  insDates.sort();
  for (const ep of ["insider", "major", "treasury", "emp"] as Ep[]) {
    if (!stCount[ep].size) continue;
    const miss = C.R9_FIELDS[ep].filter((f) => !fieldSeen[ep].has(f));
    console.log(`\n=== ${ep} === status: ${[...stCount[ep]].map(([k, v]) => `${k} ${v}`).join(" · ")} | 항목 ${items[ep]}건 | 응답 필드: ${[...fieldSeen[ep].keys()].join(", ")} | 저장 예정 필드 중 없는 것: ${miss.length ? miss.join(", ") : "없음"}`);
    for (const s of sample[ep]) console.log(`  예: ${s.slice(0, 400)}`);
  }
  console.log(`\nelestock 접수일 범위(표본): ${insDates[0] ?? "-"} ~ ${insDates[insDates.length - 1] ?? "-"}, 연도별 건수: ${[...insDates.reduce((m, d) => m.set(d.slice(0, 4), (m.get(d.slice(0, 4)) ?? 0) + 1), new Map<string, number>())].sort().map(([y, n]) => `${y} ${n}`).join(" · ")}`);
  const nT = targets.length, years = C.R9_FY_TO - C.R9_FY_FROM + 1, empYears = C.R9_EMP_FY_TO - C.R9_FY_FROM + 1;
  const est = nT * (years * C.R9_REPRT_MAJOR.length + years * C.R9_REPRT_ALL.length + empYears);
  console.log(`\n본 수집 추정: 대상 ${nT}개사 × (최대주주 ${years}년×${C.R9_REPRT_MAJOR.length} + 자기주식 ${years}년×${C.R9_REPRT_ALL.length} + 직원 ${empYears}년) = 약 ${est}건 | 회차 상한 ${C.R9_ROUND_CALL_CAP} ${est <= C.R9_ROUND_CALL_CAP ? "이내" : "초과"} | 하루 가능 ${C.R9_KEY_DAILY_CAP * keys.length}건(키 ${keys.length}개)`);
  console.log(`DART 호출 ${pool.total}건(키별 ${[...pool.used].map(([k, v]) => `${k} ${v}`).join(", ")}) | 재시도 ${stats.retries} · 시간 초과 ${stats.timeouts} · 5xx ${stats.http5xx} | 소요 ${((Date.now() - T0) / 60_000).toFixed(1)}분 | ${storageLine()} | 저장 없음 | 연구 DB 쓰기 0`);
}

interface Progress { version: 1; done: string[]; daily: Record<string, Record<string, number>>; runs: { at: string; corps: number; calls: number; stop: string }[] }
async function collect(targets: Cand[], keys: PoolKey[]): Promise<void> {
  const today = kstDate();
  const pb = await downloadBuf(C.R9_FILES.progress);
  const prog: Progress = pb ? JSON.parse(Buffer.from(pb).toString("utf8")) : { version: 1, done: [], daily: structuredClone(C.R9_PRESPENT), runs: [] };
  const roundUsed = C.R9_PRESPENT_TOTAL + prog.runs.reduce((a, r) => a + r.calls, 0);
  const data: Record<Ep, Row[]> = { insider: [], major: [], treasury: [], emp: [] };
  for (const ep of C.R9_COLLECT_EPS as readonly Ep[]) { const b = await downloadBuf(C.R9_FILES[ep]); if (b) data[ep] = await decodeTable(b); }
  const done = new Set(prog.done);
  const used = { ...(prog.daily[today] ?? {}) };
  const capped: PoolKey[] = keys.map((k) => ({ ...k, cap: Math.max(C.R9_KEY_DAILY_CAP - (used[k.name] ?? 0), 0) }));
  pool = new DailyKeyPool(capped.filter((k) => (k.cap ?? 0) > 0), Math.max(C.R9_ROUND_CALL_CAP - roundUsed, 0));
  const before = await storageUsage();
  console.log(`대상 ${targets.length}개사, 완료 ${done.size}, 저장 행 major ${data.major.length} · treasury ${data.treasury.length} · emp ${data.emp.length} | 회차 누적 호출 ${roundUsed}/${C.R9_ROUND_CALL_CAP} | 오늘(${today}) 키별 남은 한도 ${capped.map((k) => `${k.name} ${k.cap}`).join(", ")} | Storage 시작 ${(before.total / MiB).toFixed(2)} MiB`);
  const todo = targets.filter((c) => !done.has(c.corp));
  let cursor = 0, doneNow = 0, fail = 0, stop = "전체 처리 완료";
  const deadline = T0 + C.R9_SOFT_DEADLINE_MINUTES * 60_000, newDone: string[] = [];
  const flush = async (): Promise<void> => {
    let tot = 0;
    for (const ep of C.R9_COLLECT_EPS as readonly Ep[]) {
      const buf = encodeTable(colsOf(ep), data[ep]); tot += buf.byteLength;
      if (buf.byteLength > C.R9_NEW_FILE_MIB * MiB) throw new Error(`${ep} 파일이 ${C.R9_NEW_FILE_MIB} MiB를 넘는다 — 중단`);
      await uploadBuf(C.R9_FILES[ep], buf);
    }
    for (const c of newDone) done.add(c);
    newDone.length = 0; prog.done = [...done];
    const dn = prog.daily[today] ?? {}; for (const [k, v] of pool.used) dn[k] = (used[k] ?? 0) + v; prog.daily[today] = dn;
    await uploadBuf(C.R9_FILES.progress, new TextEncoder().encode(JSON.stringify(prog)));
    console.log(`  저장: 완료 ${done.size}/${targets.length}개사, 세 파일 ${(tot / MiB).toFixed(2)} MiB, DART ${pool.total}건, ${((Date.now() - T0) / 60_000).toFixed(1)}분`);
  };
  const worker = async (): Promise<void> => {
    for (;;) {
      if (Date.now() > deadline) { stop = `소프트 마감 ${C.R9_SOFT_DEADLINE_MINUTES}분 도달`; return; }
      const c = todo[cursor++];
      if (!c) return;
      const out: Record<Ep, Row[]> = { insider: [], major: [], treasury: [], emp: [] };
      let bad = false;
      for (let fy = C.R9_FY_FROM; fy <= C.R9_FY_TO && !bad; fy++) {
        for (const rc of C.R9_REPRT_MAJOR) {
          const m = await getMajor(c.corp, fy, rc);
          if (!m) { bad = true; break; }
          if (!m.items.length) out.major.push({ corp_code: c.corp, stock_code: c.code, bsns_year: String(fy), reprt_code: rc, status: m.status, rcept_date: "" });
          for (const it of m.items) out.major.push(toRow("major", { corp_code: c.corp, stock_code: c.code, bsns_year: String(fy), reprt_code: rc, status: m.status }, it));
        }
        if (bad) break;
        for (const rc of C.R9_REPRT_ALL) {
          const t = await getTreasury(c.corp, fy, rc);
          if (!t) { bad = true; break; }
          if (!t.items.length) out.treasury.push({ corp_code: c.corp, stock_code: c.code, bsns_year: String(fy), reprt_code: rc, status: t.status, rcept_date: "" });
          for (const it of t.items) out.treasury.push(toRow("treasury", { corp_code: c.corp, stock_code: c.code, bsns_year: String(fy), reprt_code: rc, status: t.status }, it));
        }
        if (fy <= C.R9_EMP_FY_TO && !bad) {
          const e = await getEmp(c.corp, fy);
          if (!e) { bad = true; break; }
          if (!e.items.length) out.emp.push({ corp_code: c.corp, stock_code: c.code, bsns_year: String(fy), status: e.status, rcept_date: "" });
          for (const it of e.items) out.emp.push(toRow("emp", { corp_code: c.corp, stock_code: c.code, bsns_year: String(fy), status: e.status }, it));
        }
      }
      if (bad) { fail++; if (pool.stopReason) { stop = pool.stopReason; return; } continue; }
      for (const ep of C.R9_COLLECT_EPS as readonly Ep[]) data[ep].push(...out[ep]);
      newDone.push(c.corp); doneNow++;
      if (doneNow % C.R9_FLUSH_EVERY_CORPS === 0) await flush();
    }
  };
  await Promise.all(Array.from({ length: C.R9_CONCURRENCY }, worker));
  if (pool.stopReason && stop === "전체 처리 완료") stop = pool.stopReason;
  await flush();
  prog.runs.push({ at: new Date().toISOString(), corps: doneNow, calls: pool.total, stop });
  await uploadBuf(C.R9_FILES.progress, new TextEncoder().encode(JSON.stringify(prog)));
  const after = await storageUsage();
  console.log(`\n=== 수집 결과(이번 실행) ===\n| 항목 | 값 |\n|---|---|\n| 처리 | ${doneNow}개사(누적 ${done.size}/${targets.length}), 남은 ${targets.length - done.size} |\n| 정지 사유 | ${stop} |\n| 실패(재시도 후) | ${fail}개사 |\n| DART 호출 | ${pool.total}건(키별 ${[...pool.used].map(([k, v]) => `${k} ${v}`).join(", ")}; status 020 ${[...pool.got020].reduce((a, [, v]) => a + v, 0)}회) |\n| 회차 누적 호출 | ${roundUsed + pool.total}/${C.R9_ROUND_CALL_CAP} |\n| 행 | major ${data.major.length} · treasury ${data.treasury.length} · emp ${data.emp.length} |\n| Storage 전→후 | ${(before.total / MiB).toFixed(2)} → ${(after.total / MiB).toFixed(2)} MiB |\n재시도 ${stats.retries} · 시간 초과 ${stats.timeouts} · 5xx ${stats.http5xx} | 소요 ${((Date.now() - T0) / 60_000).toFixed(1)}분 | ${storageLine()} | 연구 DB 쓰기 0 | 키 값 출력 없음`);
}

/** 저장본 값 분포 점검(외부 호출 0): 합계 행 표기·주식 종류·취득 방법 등 해석 규칙을 시험 전에 정하기 위한 집계. */
async function check(): Promise<void> {
  const top = (rows: Row[], f: string, n = 25): string => { const m = new Map<string, number>(); for (const r of rows) { const v = String(r[f] ?? ""); m.set(v, (m.get(v) ?? 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k || "∅"}(${v})`).join(" · "); };
  for (const ep of C.R9_COLLECT_EPS) {
    const b = await downloadBuf(C.R9_FILES[ep]);
    if (!b) { console.log(`${ep}: 파일 없음`); continue; }
    const rows = await decodeTable(b);
    console.log(`\n=== ${ep}: ${rows.length}행, 종목 ${new Set(rows.map((r) => r.stock_code)).size}개, 파일 ${(b.byteLength / MiB).toFixed(2)} MiB ===`);
    console.log(`status: ${top(rows, "status")}`);
    const fs = ep === "emp" ? ["fo_bbm", "sexdstn"] : ep === "major" ? ["relate", "stock_knd", "nm"] : ["stock_knd", "acqs_mth1", "acqs_mth2", "acqs_mth3"];
    for (const f of fs) console.log(`${f}: ${top(rows, f, f === "nm" ? 15 : 25)}`);
    const byYear = new Map<string, number>(); for (const r of rows) if (r.status === "000") byYear.set(String(r.bsns_year), (byYear.get(String(r.bsns_year)) ?? 0) + 1);
    console.log(`사업연도별 status 000 행: ${[...byYear].sort().map(([y, n]) => `${y} ${n}`).join(" · ")}`);
    for (const code of ["005930", "051910"]) {
      const ex = rows.filter((r) => r.stock_code === code && r.bsns_year === "2020" && (ep === "emp" || r.reprt_code === "11011"));
      console.log(`예 ${code} FY2020${ep === "emp" ? "" : " 11011"} (${ex.length}행):`);
      for (const r of ex.slice(0, 14)) console.log(`  ${C.R9_FIELDS[ep].filter((f) => f !== "rcept_no").map((f) => `${f}=${String(r[f] ?? "")}`).join(" ")}`);
    }
  }
  console.log(`\n${storageLine()} | 외부 호출 0 | 연구 DB 쓰기 0`);
}

main().catch((e) => { console.error(e instanceof Error ? e.stack : e); process.exit(1); });
