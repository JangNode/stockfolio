/**
 * [임시 연구 — 병합 금지] 자동 시험 묶음 29 DART 과거 데이터 가능성 점검·수집(PROTOCOL §9-3). 문서: docs/research/r10-data-collection.md.
 * R29_MODE=probe(표본 약 50개사, 저장 없음) | collect(386개사 이어받기, Storage research/r29/) | check(저장본 값 분포, 외부 호출 0).
 * DART는 adtServcCnclsSttus만. 연구용 키 3 → 2(키당 하루 16,000건), 회차 40,000건 이내. 연구 DB 쓰기 0, 키 값 출력 없음.
 */
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { encodeTable, decodeTable, downloadBuf, uploadBuf, storageUsage, MiB, kstDate, type ColDef, type Row } from "@/lib/nBookStore";
import * as C from "@/lib/autoRound29DartConfig";
import { payOf, hoursOf } from "@/lib/autoRound29Sig";
import { type PoolKey } from "./dartKeyPool";
import { loadHarness, loadK200P, verifySnapshotManifest, selectAll, mulberry32, SNAP_END, storageLine } from "./researchHarness";

const DART = "https://opendart.fss.or.kr/api";
const T0 = Date.now();
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const isoOf = (d: string): string => (/^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : d.slice(0, 10));
const statusOf = (buf: Buffer): string | undefined => /"status"\s*:\s*"(\d+)"/.exec(buf.toString("utf-8", 0, 400))?.[1];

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
const slot = async (): Promise<void> => { const now = Date.now(), s = Math.max(now, nextSlot); nextSlot = s + C.R29_GAP_MS; if (s > now) await sleep(s - now); };
const stats = { calls: 0, retries: 0, timeouts: 0, http5xx: 0 };
interface Out { status: string; items: Record<string, unknown>[] }
async function dartJson(path: string): Promise<Out | null> {
  for (let attempt = 0; attempt <= C.R29_MAX_RETRIES; attempt++) {
    const k = pool.reserve();
    if (!k) return null;
    await slot();
    try {
      const ac = new AbortController(), to = setTimeout(() => ac.abort(), C.R29_FETCH_TIMEOUT_MS);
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
    } catch (e) { if ((e as Error).name === "AbortError") stats.timeouts++; if (attempt < C.R29_MAX_RETRIES) { stats.retries++; await sleep(C.R29_RETRY_BASE_MS * 2 ** attempt); } }
  }
  return null;
}

type Ep = (typeof C.R29_EPS)[number];
const get = (ep: Ep, corp: string, fy: number, rc: string): Promise<Out | null> => dartJson(`${ep.api}.json?corp_code=${corp}&bsns_year=${fy}&reprt_code=${rc}`);
const toRow = (meta: Record<string, string>, it: Record<string, unknown>): Row => {
  const r: Row = { ...meta };
  for (const [k, v] of Object.entries(it)) if (!(C.R29_DROP_FIELDS as readonly string[]).includes(k)) r[k in meta ? `it_${k}` : k] = v === null || v === undefined ? "" : String(v);
  const rn = String(it.rcept_no ?? "");
  r.rcept_date = /^\d{8}/.test(rn) ? isoOf(rn.slice(0, 8)) : "";
  return r;
};
const colsOfRows = (rows: Row[]): ColDef[] => { const s = new Set<string>(); for (const r of rows) for (const k of Object.keys(r)) s.add(k); return [...s].map((name) => ({ name, type: "STRING" as const })); };

interface Cand { code: string; corp: string }
interface Progress { version: 1; done: string[]; daily: Record<string, Record<string, number>>; runs: { at: string; mode: string; corps: number; calls: number; stop: string }[] }
async function loadProg(): Promise<Progress> { const pb = await downloadBuf(C.R29_PROGRESS); return pb ? JSON.parse(Buffer.from(pb).toString("utf8")) : { version: 1, done: [], daily: structuredClone(C.R29_PRESPENT), runs: [] }; }
async function saveProg(p: Progress): Promise<void> { await uploadBuf(C.R29_PROGRESS, new TextEncoder().encode(JSON.stringify(p))); }

async function main(): Promise<void> {
  const MODE = (process.env.R29_MODE ?? "").trim();
  if (!["probe", "collect", "check"].includes(MODE)) throw new Error("R29_MODE=probe|collect|check 필요");
  if (!SNAP_END || process.env.PARQUET_CACHE_FROZEN !== "1") throw new Error("고정 스냅샷 모드가 아니면 실행하지 않는다");
  console.log(`시험 묶음 29 DART ${MODE} 시작: ${new Date().toISOString()} | ${C.R29_EPS.map((e) => e.api).join("·")}만, 키 비출력, DB 쓰기 0, 키당 하루 ${C.R29_KEY_DAILY_CAP}건, 회차 ${C.R29_ROUND_CALL_CAP}건 이내`);
  if (MODE === "check") { await check(); return; }
  console.log(await verifySnapshotManifest());
  const keys: PoolKey[] = [];
  for (const e of C.R29_KEY_ENVS) { const v = process.env[e]; if (v) keys.push({ name: e, value: v }); }
  if (!keys.length) throw new Error("연구용 DART 키가 없다");
  const h = await loadHarness();
  const { kAt } = await loadK200P(h);
  const corpRows = await selectAll<Record<string, unknown>>("dart_corp_codes", (f, t) => supabaseAdmin.from("dart_corp_codes").select("stock_code, corp_code").range(f, t));
  const corpOf = new Map(corpRows.map((r) => [String(r.stock_code), String(r.corp_code)]));
  const seen = new Map<string, Cand>();
  for (const d of h.monthEnds) { if (d < C.R29_SIGNAL_FROM || d > C.R29_SIGNAL_TO) continue; for (const s of kAt(d)) if (!seen.has(s.code)) seen.set(s.code, { code: s.code, corp: corpOf.get(s.code) ?? "" }); }
  const all = [...seen.values()].sort((a, b) => (a.code < b.code ? -1 : 1)), targets = all.filter((c) => c.corp);
  console.log(`월말 K200P 종목 ${all.length}개, corp_code 매핑 ${targets.length}개`);
  const prog = await loadProg(), today = kstDate(), used = { ...(prog.daily[today] ?? {}) };
  const roundUsed = prog.runs.reduce((a, r) => a + r.calls, 0);
  const capped: PoolKey[] = keys.map((k) => ({ ...k, cap: Math.max(C.R29_KEY_DAILY_CAP - (used[k.name] ?? 0), 0) }));
  pool = new DailyKeyPool(capped.filter((k) => (k.cap ?? 0) > 0), Math.min(MODE === "probe" ? C.R29_PROBE_CALL_CAP : Infinity, Math.max(C.R29_ROUND_CALL_CAP - roundUsed, 0)));
  console.log(`회차 누적 ${roundUsed}/${C.R29_ROUND_CALL_CAP} | 오늘(${today}) 키별 남은 ${capped.map((k) => `${k.name} ${k.cap}`).join(", ")}`);
  const finish = async (corps: number, stop: string): Promise<void> => { const dn = prog.daily[today] ?? {}; for (const [k, v] of pool.used) dn[k] = (used[k] ?? 0) + v; prog.daily[today] = dn; prog.runs.push({ at: new Date().toISOString(), mode: MODE, corps, calls: pool.total, stop }); await saveProg(prog); };
  if (MODE === "probe") {
    const rnd = mulberry32(C.R29_PROBE_SEED), span = (c: Cand): [string, string] => { const s = h.byCode.get(c.code); return s ? [s.dates[0], s.dates[s.dates.length - 1]] : ["9999", "0000"]; };
    const dead = targets.filter((c) => span(c)[1] < h.dataEnd), rest = targets.filter((c) => !dead.includes(c)), live: Cand[] = [];
    while (live.length < C.R29_PROBE_RANDOM && rest.length) live.push(rest.splice(Math.floor(rnd() * rest.length), 1)[0]);
    const pick = [...dead, ...live], pc = (a: number, b: number): string => `${a}/${b} = ${b ? ((a / b) * 100).toFixed(1) : "-"}%`;
    console.log(`점검 표본: 소멸 ${dead.length}(매핑 전체 ${all.filter((c) => { const s = h.byCode.get(c.code); return s && s.dates[s.dates.length - 1] < h.dataEnd; }).length}) + 생존 ${live.length}`);
    for (const ep of C.R29_EPS) {
      const st = new Map<string, number>(), fields = new Set<string>(), ex: string[] = [], bad: string[] = [], deadApp = new Set<string>(), deadOk = new Set<string>();
      let app = 0, val = 0, app15 = 0, val15 = 0, n000 = 0, rc = 0, late = 0, avgN = 0, avgOk = 0, inRange = 0;
      for (const c of pick) for (const fy of C.R29_PROBE_FYS) {
        const [a, z] = span(c); if (!(a <= `${fy}-12-31` && z >= `${fy + 1}-04-01`)) continue;
        app++; if (fy === 2015) app15++; if (dead.includes(c)) deadApp.add(c.code);
        const o = await get(ep, c.corp, fy, "11011"), s0 = o?.status ?? "실패"; st.set(s0, (st.get(s0) ?? 0) + 1);
        const rows = (o?.items ?? []).map((it) => toRow({ corp_code: c.corp, stock_code: c.code, bsns_year: String(fy), reprt_code: "11011", status: s0 }, it));
        for (const r of rows) Object.keys(r).forEach((k) => fields.add(k));
        const show = (): string => `${c.code} FY${fy} ${rows.map((r) => Object.entries(r).filter(([k]) => !["corp_code", "stock_code", "bsns_year", "reprt_code", "status", "rcept_no", "cn"].includes(k)).map(([k, v]) => `${k}=${String(v).replace(/\s+/g, " ").slice(0, 40)}`).join(" ")).join(" // ")}`;
        if (s0 === "000") { n000++; const d = String(rows[0]?.rcept_date ?? ""); if (d > `${fy}-12-31`) rc++; if (d > `${fy + 1}-06-30`) late++; }
        const p = (ep.key as string) === "pay" ? payOf(rows) : null, v = (ep.key as string) === "pay" ? p?.total ?? null : hoursOf(rows);
        if (v !== null && v > 0) {
          val++; if (fy === 2015) val15++; if (dead.includes(c)) deadOk.add(c.code);
          const [lo, hi] = (ep.key as string) === "pay" ? C.R29_PAY_RANGE : C.R29_AUD_RANGE; if (v >= lo && v <= hi) inRange++; else bad.push(`범위 밖 ${show()}`);
          if (p && p.avg !== null && p.n !== null && p.n > 0) { avgN++; if (Math.abs(p.total / p.n / p.avg - 1) <= C.R29_CRIT.avgTol) avgOk++; }
          if (ex.length < 6) ex.push(show());
        } else bad.push(`값 없음(${s0}) ${show()}`);
      }
      const K = C.R29_CRIT, ck: [string, boolean, string][] = [
        ["D1 상장폐지", deadOk.size / deadApp.size >= K.dead, pc(deadOk.size, deadApp.size)], ["D2 2015", val15 / app15 >= K.fy2015, pc(val15, app15)],
        ["D3 접수번호", rc / n000 >= K.rcept, pc(rc, n000)], ["D4 값", val / app >= K.value, pc(val, app)], ["D5 늦은 접수", late / n000 <= K.late, pc(late, n000)],
        ["D6 범위", inRange / val >= K.range, pc(inRange, val)], ...((ep.key as string) === "pay" ? [["D6 평균 일치", avgOk / avgN >= K.avgOk, pc(avgOk, avgN)] as [string, boolean, string]] : [])];
      console.log(`\n=== ${ep.api} === status ${[...st].map(([k, v]) => `${k} ${v}`).join(" · ")} | 필드 ${[...fields].join(", ")}`);
      for (const [n, ok, v] of ck) console.log(`  ${n}: ${v} → ${ok ? "통과" : "미달"}`);
      for (const e of ex) console.log(`  예: ${e.slice(0, 600)}`);
      for (const e of bad.slice(0, 30)) console.log(`  문제: ${e.slice(0, 400)}`);
    }
    const est = targets.length * C.R29_EPS.length * (C.R29_FY_TO - C.R29_FY_FROM + 1);
    console.log(`\nD7 본 수집 추정 ${targets.length}개사 → ${est}건(상한 ${C.R29_ROUND_CALL_CAP})`);
    await finish(0, "점검");
    console.log(`DART 호출 ${pool.total}건 | ${storageLine()} | 저장 없음 | 연구 DB 쓰기 0`);
    return;
  }
  const data = new Map<string, Row[]>();
  for (const ep of C.R29_EPS) { const b = await downloadBuf(C.R29_FILE(ep.key)); data.set(ep.key, b ? await decodeTable(b) : []); }
  const before = await storageUsage(), done = new Set(prog.done), todo = targets.filter((c) => !done.has(c.corp));
  let cursor = 0, doneNow = 0, fail = 0, stop = "전체 처리 완료";
  const deadline = T0 + C.R29_SOFT_DEADLINE_MINUTES * 60_000, newDone: string[] = [];
  const flush = async (): Promise<void> => {
    let tot = 0;
    for (const ep of C.R29_EPS) { const rows = data.get(ep.key) as Row[]; const buf = encodeTable(colsOfRows(rows), rows); tot += buf.byteLength; if (buf.byteLength > C.R29_NEW_FILE_MIB * MiB) throw new Error(`${ep.key} 파일 ${C.R29_NEW_FILE_MIB} MiB 초과 — 중단`); await uploadBuf(C.R29_FILE(ep.key), buf); }
    for (const c of newDone) done.add(c); newDone.length = 0; prog.done = [...done];
    const dn = prog.daily[today] ?? {}; for (const [k, v] of pool.used) dn[k] = (used[k] ?? 0) + v; prog.daily[today] = dn; await saveProg(prog);
    console.log(`  저장: 완료 ${done.size}/${targets.length}, 파일 ${(tot / MiB).toFixed(2)} MiB, DART ${pool.total}건, ${((Date.now() - T0) / 60_000).toFixed(1)}분`);
  };
  const worker = async (): Promise<void> => {
    for (;;) {
      if (Date.now() > deadline) { stop = `소프트 마감 ${C.R29_SOFT_DEADLINE_MINUTES}분`; return; }
      const c = todo[cursor++]; if (!c) return;
      const out = new Map<string, Row[]>(C.R29_EPS.map((e) => [e.key, []])); let bad = false;
      for (const ep of C.R29_EPS) { for (let fy = C.R29_FY_FROM; fy <= C.R29_FY_TO && !bad; fy++) for (const rc of ep.reprts) {
        const o = await get(ep, c.corp, fy, rc); if (!o) { bad = true; break; }
        const meta = { corp_code: c.corp, stock_code: c.code, bsns_year: String(fy), reprt_code: rc, status: o.status };
        if (!o.items.length) out.get(ep.key)?.push({ ...meta, rcept_date: "" });
        for (const it of o.items) out.get(ep.key)?.push(toRow(meta, it));
      } if (bad) break; }
      if (bad) { fail++; if (pool.stopReason) { stop = pool.stopReason; return; } continue; }
      for (const ep of C.R29_EPS) data.get(ep.key)?.push(...(out.get(ep.key) as Row[]));
      newDone.push(c.corp); doneNow++;
      if (doneNow % C.R29_FLUSH_EVERY_CORPS === 0) await flush();
    }
  };
  await Promise.all(Array.from({ length: C.R29_CONCURRENCY }, worker));
  if (pool.stopReason && stop === "전체 처리 완료") stop = pool.stopReason;
  await flush(); await finish(doneNow, stop);
  const after = await storageUsage();
  console.log(`\n=== 수집 결과(이번 실행) ===\n| 항목 | 값 |\n|---|---|\n| 처리 | ${doneNow}개사(누적 ${done.size}/${targets.length}), 남은 ${targets.length - done.size} |\n| 정지 사유 | ${stop} |\n| 실패(재시도 후) | ${fail}개사 |\n| DART 호출 | ${pool.total}건(키별 ${[...pool.used].map(([k, v]) => `${k} ${v}`).join(", ")}; status 020 ${[...pool.got020].reduce((a, [, v]) => a + v, 0)}회) |\n| 회차 누적 호출 | ${roundUsed + pool.total}/${C.R29_ROUND_CALL_CAP} |\n| 행 | ${C.R29_EPS.map((e) => `${e.key} ${data.get(e.key)?.length}`).join(" · ")} |\n| Storage 전→후 | ${(before.total / MiB).toFixed(2)} → ${(after.total / MiB).toFixed(2)} MiB |\n재시도 ${stats.retries} · 시간 초과 ${stats.timeouts} · 5xx ${stats.http5xx} | ${((Date.now() - T0) / 60_000).toFixed(1)}분 | ${storageLine()} | 연구 DB 쓰기 0 | 키 값 출력 없음`);
}

/** 저장본 값 분포(외부 호출 0). */
async function check(): Promise<void> {
  const top = (rows: Row[], f: string, n = 25): string => { const m = new Map<string, number>(); for (const r of rows) { const v = String(r[f] ?? ""); m.set(v, (m.get(v) ?? 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k || "∅"}(${v})`).join(" · "); };
  for (const ep of C.R29_EPS) {
    const b = await downloadBuf(C.R29_FILE(ep.key)); if (!b) { console.log(`${ep.key}: 파일 없음`); continue; }
    const rows = await decodeTable(b), cols = Object.keys(rows[0] ?? {});
    console.log(`\n=== ${ep.key}: ${rows.length}행, 종목 ${new Set(rows.map((r) => r.stock_code)).size}개, 파일 ${(b.byteLength / MiB).toFixed(2)} MiB | 열 ${cols.join(",")} ===`);
    for (const f of ["status", ...cols.filter((c) => /^(se|it_bsns_year)$/.test(c))]) console.log(`${f}: ${top(rows, f)}`);
    const by = new Map<string, number>(); for (const r of rows) if (r.status === "000") by.set(String(r.bsns_year), (by.get(String(r.bsns_year)) ?? 0) + 1);
    console.log(`사업연도별 000 행: ${[...by].sort().map(([y, n]) => `${y} ${n}`).join(" · ")}`);
    for (const code of ["005930", "051910"]) { const ex = rows.filter((r) => r.stock_code === code && r.bsns_year === "2020" && r.reprt_code === "11011"); console.log(`예 ${code} FY2020 (${ex.length}행):`); for (const r of ex.slice(0, 10)) console.log(`  ${cols.filter((c) => !["corp_code", "stock_code", "bsns_year", "reprt_code", "status", "rcept_no"].includes(c)).map((c) => `${c}=${String(r[c] ?? "")}`).join(" ")}`); }
  }
  console.log(`\n${storageLine()} | 외부 호출 0 | 연구 DB 쓰기 0`);
}

main().catch((e) => { console.error(e instanceof Error ? e.stack : e); process.exit(1); });
