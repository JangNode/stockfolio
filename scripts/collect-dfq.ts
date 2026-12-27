/**
 * [임시 연구 — 병합 금지] 자율 회차 9: DART 거래소공시 목록 점검·수집. 규칙과 기준: docs/research/dfq-probe.md(자료를 받기 전 커밋).
 * DFQ_MODE=probe(표본 40곳, 누적 800건 이내, 이어받기) | collect(K200P 이력 종목 전부, 이어받기) | check(C1·C2·C4, 외부 호출 0).
 * list.json(pblntf_ty=I)과 corpCode.xml만. 연구용 키 3 → 2, 요청 간격 2초. 연구 DB 쓰기 0, 저장은 비공개 Storage research/dfq/뿐.
 * 제출인 이름은 저장하지 않는다. 키 값·요청 주소 출력 없음, 수익률 계산 없음.
 */
import AdmZip from "adm-zip";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { encodeTable, decodeTable, downloadBuf, uploadBuf, readTable, storageUsage, MiB, kstDate, kstTime, type ColDef, type Row } from "@/lib/nBookStore";
import * as C from "@/lib/dfqConfig";
import { AGM_STORE } from "@/lib/agmConfig";
import { R28_FIRST_SIGNAL, R28_VIEWS_PATH, R28_WIN } from "@/lib/autoRound28Config";
import { buildRp4, rst1At } from "@/lib/autoRound4Fin";
import { AX8_FIN_START } from "@/lib/autoRound8Config";
import { VEQ_AR_DATA_FILE, VEQ_DATA_FILE } from "@/lib/valueEquityConfig";
import { loadHarness, loadK200P, mulberry32, selectAll, SNAP_END, storageLine, verifySnapshotManifest } from "./researchHarness";

const T0 = Date.now(), DAY = 86_400_000;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const str = (v: unknown): string => String(v ?? "").trim();
const isoOf = (d: string): string => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
const plus = (d: string, n: number): string => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
const pct = (a: number, b: number): string => `${a}/${b} = ${b ? ((a / b) * 100).toFixed(1) : "-"}%`;

/** got: 받은 행 수, n: 접수번호가 다른 행 수. */
interface Done { got: number; n: number; total: number; pages: number; blank: number }
interface Progress { version: 1; daily: Record<string, Record<string, number>>; total: number; done: Record<string, Done>; /** 종목코드 → 고유번호(K200P 이력 종목). */ map?: Record<string, string>; runs: { at: string; mode: string; calls: number; stop: string }[] }
interface Raw { report_nm?: string; rcept_no?: string; rcept_dt?: string; flr_nm?: string; rm?: string }
interface Page { status: string; total_count?: number; total_page?: number; list?: Raw[] }
/** 한 공시. by: K 거래소가 냄, C 회사가 냄, ? 제출인 빈칸. */
interface F { corp: string; no: string; dt: string; name: string; by: string; rm: string }

let prog: Progress;
const pool: { keys: { name: string; value: string }[]; off: Set<string>; run: number; cap: number; stop: string | null } = { keys: [], off: new Set(), run: 0, cap: 0, stop: null };
const stats = { retries: 0, netFail: 0, netFailRow: 0 };
let nextSlot = 0;

/** 키를 하나 예약하고 센다. 상한이나 연속 실패면 null(pool.stop에 사유). */
function reserve(): { name: string; value: string } | null {
  if (pool.stop) return null;
  if (pool.run >= pool.cap || prog.total >= C.DFQ_ROUND_CALL_CAP) { pool.stop = `요청 상한 도달(이번 실행 ${pool.run}, 회차 ${prog.total})`; return null; }
  const day = (prog.daily[kstDate()] ??= {}), k = pool.keys.find((x) => !pool.off.has(x.name) && (day[x.name] ?? 0) < C.DFQ_KEY_DAILY_CAP);
  if (!k) { pool.stop = "모든 키가 오늘 한도에 도달"; return null; }
  day[k.name] = (day[k.name] ?? 0) + 1; prog.total++; pool.run++;
  return k;
}
/** 요청 한 번(재시도 포함). read가 "020"을 주면 다른 키로 바꾼다. null = 더 보낼 수 없거나 재시도 뒤에도 실패. */
async function dart<T>(what: string, path: string, q: string, read: (r: Response) => Promise<{ status: string; v: T }>): Promise<{ status: string; v: T } | null> {
  for (let a = 0; a <= C.DFQ_MAX_RETRIES; a++) {
    const k = reserve();
    if (!k) return null;
    const now = Date.now(), s = Math.max(now, nextSlot);
    nextSlot = s + C.DFQ_GAP_MS;
    if (s > now) await sleep(s - now);
    try {
      const r = await fetch(`https://opendart.fss.or.kr/api/${path}?${q}&crtfc_key=${k.value}`, { signal: AbortSignal.timeout(C.DFQ_FETCH_TIMEOUT_MS) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const o = await read(r);
      stats.netFailRow = 0;
      if (o.status === "020") { pool.off.add(k.name); a--; continue; }
      if (o.status === "000" || o.status === "013") return o;
      pool.stop = `DART status ${o.status}`;
      return null;
    } catch (e) {
      const m = (e as Error).message;
      stats.netFail++; stats.netFailRow++;
      console.log(`  (요청 실패 ${what}: ${(e as Error).name}${/^HTTP \d+$/.test(m) ? ` ${m}` : ""})`); // 오류 문구에 주소가 섞일 수 있어 이름과 HTTP 코드만 적는다
      if (stats.netFailRow >= C.DFQ_NET_FAIL_STOP) { pool.stop = `접속 실패 ${C.DFQ_NET_FAIL_STOP}회 연속`; return null; }
      if (a < C.DFQ_MAX_RETRIES) { stats.retries++; await sleep(C.DFQ_GAP_MS * 2 ** a); }
    }
  }
  return null;
}
const list = (corp: string, from: string, to: string, page: number, rows: number): Promise<{ status: string; v: Page } | null> =>
  dart(`${corp} ${from.slice(0, 4)} ${page}쪽`, "list.json", `corp_code=${corp}&bgn_de=${from}&end_de=${to}&pblntf_ty=${C.DFQ_TYPE}&last_reprt_at=N&page_count=${rows}&page_no=${page}`, async (r) => { const v = (await r.json()) as Page; return { status: str(v.status), v }; });

/** 한 회사의 목록 전부. null = 끝까지 못 받음. */
async function company(corp: string): Promise<{ rows: F[]; done: Done } | null> {
  const seen = new Map<string, F>();
  let total = 0, pages = 1, blank = 0, got = 0;
  for (let p = 1; p <= pages; p++) {
    const o = await list(corp, C.DFQ_FROM, C.DFQ_TO, p, C.DFQ_PAGE_ROWS);
    if (!o) return null;
    if (o.status === "013") break;
    total = Number(o.v.total_count ?? 0); pages = Number(o.v.total_page ?? 1);
    for (const r of o.v.list ?? []) {
      const flr = str(r.flr_nm), no = str(r.rcept_no);
      if (!flr) blank++;
      got++;
      seen.set(no, { corp, no, dt: isoOf(str(r.rcept_dt)), name: str(r.report_nm).replace(/\s+/g, " "), by: !flr ? "?" : C.DFQ_EXCHANGE_FILER.test(flr) ? "K" : "C", rm: str(r.rm) });
    }
  }
  return { rows: [...seen.values()], done: { got, n: seen.size, total, pages, blank } };
}

const COLS: ColDef[] = ["corp", "no", "dt", "name", "by", "rm"].map((name) => ({ name, type: "STRING" as const }));
async function load(): Promise<F[]> { const b = await downloadBuf(C.DFQ_FILE); return b ? ((await decodeTable(b)) as unknown as F[]) : []; }
async function save(rows: F[]): Promise<number> {
  const b = encodeTable(COLS, rows as unknown as Row[]);
  if (b.byteLength > C.DFQ_CRIT.maxMib * MiB) throw new Error(`저장 파일 ${C.DFQ_CRIT.maxMib} MiB 초과 — 중단`);
  await uploadBuf(C.DFQ_FILE, b);
  await uploadBuf(C.DFQ_PROGRESS, new TextEncoder().encode(JSON.stringify(prog)));
  return b.byteLength;
}
/** 세는 공시인가(§1). */
const counts = (f: F): boolean => f.by !== "K" && !C.DFQ_CORRECTION.test(f.name);

interface Co { code: string; first: string; last: string; dead: boolean; corp: string | undefined; years: number[] }

/** L1~L6·C1 공통 판정. */
async function judge(cos: Co[], rows: F[], label: string): Promise<Record<string, boolean | null>> {
  const K = C.DFQ_CRIT, by = new Map<string, F[]>();
  for (const f of rows) (by.get(f.corp) ?? by.set(f.corp, []).get(f.corp)!).push(f);
  const of = (c: Co): F[] => (c.corp && by.get(c.corp)) || [], corps = [...new Set(cos.flatMap((c) => (c.corp ? [c.corp] : [])))];
  const mine = corps.flatMap((k) => by.get(k) ?? []), used = new Map(cos.map((c) => [c.code, of(c).filter(counts)]));
  console.log(`\n=== ${label}: 회사 ${cos.length}곳(끝까지 ${cos.filter((c) => !c.dead).length}, 끝남 ${cos.filter((c) => c.dead).length}), 공시 ${mine.length}건, 세는 공시 ${mine.filter(counts).length}건 ===`);
  const cell = (dead: boolean): [number, number, string[]] => {
    let ok = 0, n = 0; const miss: string[] = [];
    for (const c of cos.filter((x) => x.dead === dead)) { const ys = new Set((used.get(c.code) ?? []).map((f) => Number(f.dt.slice(0, 4)))); for (const y of c.years) { n++; if (ys.has(y)) ok++; else miss.push(`${c.code} ${y}${c.corp ? "" : "(고유번호 없음)"}`); } }
    return [ok, n, miss];
  };
  const L1 = cell(false), L2 = cell(true);
  const dateOk = mine.filter((f) => /^\d{14}$/.test(f.no) && isoOf(f.no.slice(0, 8)) === f.dt).length;

  const ab = await downloadBuf(AGM_STORE);
  if (!ab) throw new Error(`${AGM_STORE} 없음`);
  const agmRaw = JSON.parse(Buffer.from(ab).toString("utf8")) as Record<string, unknown>, agm = ((agmRaw.data as Record<string, unknown> | undefined) ?? agmRaw) as Record<string, { gen_meet_dt?: string; gen_meet_type?: string }[]>;
  let an = 0, ao = 0; const aMiss: string[] = [];
  for (const c of cos) {
    const res = (used.get(c.code) ?? []).filter((f) => C.DFQ_AGM_NAME.test(f.name.replace(/\s/g, ""))).map((f) => f.dt).sort();
    const hi = plus(isoOf(C.DFQ_TO), -C.DFQ_AGM_WITHIN_DAYS), ds = [...new Set((agm[c.code] ?? []).filter((r) => /정기/.test(r.gen_meet_type ?? "")).map((r) => str(r.gen_meet_dt).replace(/\D/g, "")).filter((d) => d.length === 8).map(isoOf))].filter((d) => d >= c.first && d <= c.last && d <= hi).sort();
    for (const d of ds) {
      an++;
      if (res.some((x) => x >= d && x <= plus(d, C.DFQ_AGM_WITHIN_DAYS))) ao++;
      else aMiss.push(`${c.code} 총회 ${d} ↔ 가까운 결과 공시 ${res.slice().sort((p, q) => Math.abs(Date.parse(p) - Date.parse(d)) - Math.abs(Date.parse(q) - Date.parse(d)))[0] ?? "없음"}`);
    }
  }
  const codes = new Set(cos.filter((c) => c.corp).map((c) => c.code)), nos = new Set(mine.map((f) => f.no));
  const old = (await readTable("dart_supply.parquet")).filter((r) => codes.has(str(r.stock_code)) && str(r.rcept_dt) >= isoOf(C.DFQ_FROM) && str(r.rcept_dt) <= isoOf(C.DFQ_TO)), kept = old.filter((r) => nos.has(str(r.rcept_no)));
  const have = corps.flatMap((k) => (prog.done[k] ? [prog.done[k]] : [])), full = have.filter((d) => d.got === d.total), blank = have.reduce((a, d) => a + d.blank, 0), dup = have.reduce((a, d) => a + d.got - d.n, 0);
  const T: [string, boolean | null, string][] = [
    ["L1 끝까지 있는 회사", L1[0] / L1[1] >= K.live, pct(L1[0], L1[1])],
    ["L2 끝난 회사", L2[0] / L2[1] >= K.dead, pct(L2[0], L2[1])],
    ["L3 접수일", dateOk / mine.length >= K.date, pct(dateOk, mine.length)],
    ["L4 정기주총 결과 공시", an < K.agmMin ? null : ao / an >= K.agm, pct(ao, an)],
    ["L5 사라진 공시", old.length < K.keepMin ? null : kept.length / old.length >= K.keep, pct(kept.length, old.length)],
    ["L6 전체 건수", have.length === corps.length && full.length === have.length && blank / mine.length <= K.blankFiler, `건수 일치 ${full.length}/${corps.length}곳, 접수번호가 겹친 행 ${dup}건, 제출인 빈칸 ${blank}건`],
  ];
  for (const [n, ok, v] of T) console.log(`${n}: ${v} → ${ok === null ? "확인 안 됨(비교 건수 부족)" : ok ? "통과" : "미달"}`);
  const odd = mine.filter((f) => !/^\d{14}$/.test(f.no) || isoOf(f.no.slice(0, 8)) !== f.dt);
  if (odd.length) console.log(`L3 어긋남 ${odd.length}건(최대 20, 접수일 ↔ 접수번호): ${odd.slice(0, 20).map((f) => `${f.dt} ↔ ${f.no}`).join(" · ")}`);
  if (L1[2].length) console.log(`L1 빈 해(최대 30): ${L1[2].slice(0, 30).join(" · ")}`);
  if (L2[2].length) console.log(`L2 빈 해(최대 30): ${L2[2].slice(0, 30).join(" · ")}`);
  if (aMiss.length) console.log(`L4 어긋남 ${aMiss.length}건(최대 25): ${aMiss.slice(0, 25).join(" · ")}`);
  if (kept.length < old.length) console.log(`L5 지금 목록에 없는 접수번호(최대 10): ${old.filter((r) => !nos.has(str(r.rcept_no))).slice(0, 10).map((r) => `${str(r.stock_code)} ${str(r.rcept_no)}`).join(" · ")}`);

  // 참고(판정에 쓰지 않음)
  const top = (xs: F[]): string => { const m = new Map<string, number>(); for (const f of xs) { const n = f.name.replace(/\s/g, ""); m.set(n, (m.get(n) ?? 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([n, v]) => `${n} ${v}`).join(" · "); };
  const ex = mine.filter((f) => f.by === "K"), corr = mine.filter((f) => f.by !== "K" && !counts(f));
  console.log(`참고 | 거래소가 낸 것 ${pct(ex.length, mine.length)} · 정정본 ${pct(corr.length, mine.length)} · 비고에 "정"이 있는 세는 공시 ${mine.filter((f) => counts(f) && f.rm.includes("정")).length}건 · "철" ${mine.filter((f) => counts(f) && f.rm.includes("철")).length}건`);
  console.log(`참고 | 세는 공시 이름 상위: ${top(mine.filter(counts))}`);
  console.log(`참고 | 거래소가 낸 것 이름 상위: ${top(ex)}`);
  const line: string[] = [];
  for (let y = 2009; y <= 2026; y++) {
    const xs = cos.filter((c) => c.corp && c.years.includes(y)).map((c) => (used.get(c.code) ?? []).filter((f) => f.dt.startsWith(String(y))).length).sort((a, b) => a - b);
    if (xs.length) line.push(`${y} ${xs[0]}/${xs[Math.floor(xs.length / 2)]}/${xs[xs.length - 1]}(${xs.length})`);
  }
  console.log(`참고 | 온전히 상장된 해의 회사당 건수 최소/중앙/최대(회사 수): ${line.join(" · ")}`);
  return Object.fromEntries(T.map(([n, ok]) => [n.split(" ")[0], ok]));
}

async function main(): Promise<void> {
  const MODE = str(process.env.DFQ_MODE);
  if (!["probe", "collect", "check"].includes(MODE)) throw new Error("DFQ_MODE=probe|collect|check 필요");
  if (!SNAP_END || process.env.PARQUET_CACHE_FROZEN !== "1") throw new Error("고정 스냅샷 모드가 아니면 실행하지 않는다");
  console.log(`거래소공시 건수 ${MODE} 시작 ${kstDate()} ${kstTime()} KST | list.json(${C.DFQ_TYPE}) ${C.DFQ_FROM}~${C.DFQ_TO}, 간격 ${C.DFQ_GAP_MS / 1000}초, 키 비출력, DB 쓰기 0, 수익률 계산 없음`);
  console.log(await verifySnapshotManifest());
  const h = await loadHarness(), { kAt } = await loadK200P(h);
  const pb = await downloadBuf(C.DFQ_PROGRESS);
  prog = pb ? (JSON.parse(Buffer.from(pb).toString("utf8")) as Progress) : { version: 1, daily: {}, total: 0, done: {}, runs: [] };
  const rows = await load();
  for (const e of C.DFQ_KEY_ENVS) { const v = process.env[e]; if (v) pool.keys.push({ name: e, value: v }); }
  if (!pool.keys.length) throw new Error("연구용 DART 키가 없다");
  pool.cap = MODE === "probe" ? C.DFQ_SAMPLE_CALL_CAP - prog.total : MODE === "collect" ? C.DFQ_ROUND_CALL_CAP : 0;

  const days = h.monthEnds.filter((d) => d >= C.DFQ_SIGNAL_FROM), memb = new Map(days.map((d) => [d, kAt(d).map((s) => s.code)])), all = [...new Set([...memb.values()].flat())].sort();
  const corpRows = await selectAll<Record<string, unknown>>("dart_corp_codes", (f, t) => supabaseAdmin.from("dart_corp_codes").select("stock_code, corp_code").range(f, t));
  const corpOf = new Map([...Object.entries(prog.map ?? {}), ...corpRows.map((r) => [str(r.stock_code), str(r.corp_code)] as [string, string])]), inDb = all.filter((c) => corpOf.has(c)).length;
  if (inDb < all.length && MODE !== "check") {
    const z = await dart("고유번호 파일", "corpCode.xml", "x=1", async (r) => { const b = Buffer.from(await r.arrayBuffer()); return b.subarray(0, 2).toString() === "PK" ? { status: "000", v: b } : { status: /<status>(\d+)<\/status>/.exec(b.toString("utf8"))?.[1] ?? "형식 오류", v: b }; });
    if (!z) throw new Error(`고유번호 파일을 받지 못함: ${pool.stop}`);
    const xml = new AdmZip(z.v).getEntries().map((e) => e.getData().toString("utf8")).join("");
    for (const m of xml.matchAll(/<list>([\s\S]*?)<\/list>/g)) { const s = /<stock_code>\s*(\w{6})\s*<\/stock_code>/.exec(m[1])?.[1], c = /<corp_code>\s*(\d{8})\s*<\/corp_code>/.exec(m[1])?.[1]; if (s && c && !corpOf.has(s)) corpOf.set(s, c); }
  }
  const cal = new Map<number, [string, string]>();
  for (const d of h.CAL) { const y = Number(d.slice(0, 4)), v = cal.get(y); if (v) v[1] = d; else cal.set(y, [d, d]); }
  const co = (code: string): Co => {
    const s = h.byCode.get(code)!, first = s.dates[0], last = s.dates[s.dates.length - 1], years: number[] = [];
    for (let y = C.DFQ_YEARS.from; y <= C.DFQ_YEARS.to; y++) { const [a, b] = cal.get(y) as [string, string]; if (first <= a && last >= b) years.push(y); }
    return { code, first, last, dead: last < h.dataEnd, corp: corpOf.get(code), years };
  };
  const cos = all.map(co), noCorp = cos.filter((c) => !c.corp);
  prog.map = Object.fromEntries(cos.flatMap((c) => (c.corp ? [[c.code, c.corp]] : [])));
  console.log(`K200P 월말 ${days.length}개(${days[0]}~${days[days.length - 1]}), 종목 ${all.length}개(가격 기록이 끝난 곳 ${cos.filter((c) => c.dead).length}) | 고유번호: 저장된 대응 ${inDb}, 파일로 보충 뒤 없음 ${noCorp.length} ${noCorp.map((c) => c.code).join(",")}`);

  const have = (c: Co): boolean => c.corp !== undefined && prog.done[c.corp] !== undefined;
  const fetchAll = async (todo: Co[], deadline: number): Promise<{ n: number; fail: number }> => {
    let cur = 0, n = 0, fail = 0, saving: Promise<unknown> = Promise.resolve();
    await Promise.all(Array.from({ length: C.DFQ_CONCURRENCY }, async () => {
      for (;;) {
        if (pool.stop) return;
        if (Date.now() > deadline) { pool.stop = `시간 상한 ${C.DFQ_SOFT_DEADLINE_MINUTES}분`; return; }
        const c = todo[cur++];
        if (!c) return;
        const o = await company(c.corp as string);
        if (!o) { fail++; continue; }
        if (!prog.done[c.corp as string]) rows.push(...o.rows);
        prog.done[c.corp as string] = o.done;
        if (++n % C.DFQ_FLUSH_EVERY === 0) saving = saving.then(() => save(rows)).then((b) => console.log(`  회사 ${Object.keys(prog.done).length}곳, ${rows.length}행 ${((b as number) / MiB).toFixed(2)} MiB, 이번 실행 ${pool.run}건, ${((Date.now() - T0) / 60_000).toFixed(0)}분`));
      }
    }));
    await saving;
    return { n, fail };
  };
  const finish = async (): Promise<number> => { prog.runs.push({ at: `${kstDate()} ${kstTime()}`, mode: MODE, calls: pool.run, stop: pool.stop ?? "전부 받음" }); return save(rows); };
  const tail = (): string => `DART 이번 실행 ${pool.run}건, 누적 ${prog.total}건(재시도 ${stats.retries}, 접속 실패 ${stats.netFail})${pool.stop ? ` | 정지: ${pool.stop}` : ""}`;

  /** C4와 참고값. 점수만 비교하고 수익률은 쓰지 않는다. */
  const overlap = async (): Promise<void> => {
    const dts = new Map<string, string[]>();
    for (const f of rows) if (counts(f)) (dts.get(f.corp) ?? dts.set(f.corp, []).get(f.corp)!).push(C.dfqKnownDate(f.dt, f.no));
    const byCo = new Map(cos.map((c) => [c.code, c])), scoreOf = (code: string, d: string): number | null => { const c = byCo.get(code) as Co, lo = plus(d, -C.DFQ_WINDOW_DAYS); return c.corp && prog.done[c.corp] && c.first <= plus(d, -C.DFQ_ELIGIBLE_DAYS) ? (dts.get(c.corp) ?? []).filter((x) => x >= lo && x < d).length : null; };
    const vb = await downloadBuf(R28_VIEWS_PATH);
    if (!vb) throw new Error(`${R28_VIEWS_PATH} 없음`);
    const w = JSON.parse(Buffer.from(vb).toString("utf8")) as { map: [string, { title: string }][]; redirects: [string, string[]][]; views: Record<string, [string, number][]> }, rd = new Map(w.redirects), views = new Map<string, Map<string, number>>();
    for (const [code, { title }] of w.map) { const m = new Map<string, number>(); for (const t of new Set([title, ...(rd.get(title) ?? [])])) for (const [ym, n] of w.views[t] ?? []) m.set(ym, (m.get(ym) ?? 0) + n); views.set(code, m); }
    const tbl = async (p: string): Promise<Row[]> => { const b = await downloadBuf(p); if (!b) throw new Error(`${p} 없음`); return decodeTable(b); };
    const { byCode: rp } = buildRp4(await tbl("research/r_allcap/fin.parquet"), await tbl(VEQ_DATA_FILE), await tbl(VEQ_AR_DATA_FILE));
    const spear = (a: number[], b: number[]): number => {
      const rk = (v: number[]): number[] => { const o = v.map((x, i) => [x, i] as const).sort((p, q) => p[0] - q[0]), r = new Array<number>(v.length); for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2; i = j + 1; } return r; };
      const x = rk(a), y = rk(b), mx = x.reduce((p, q) => p + q, 0) / x.length, my = y.reduce((p, q) => p + q, 0) / y.length;
      let sxy = 0, sxx = 0, syy = 0;
      for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
      return sxy / Math.sqrt(sxx * syy);
    };
    const corr: Record<string, number[]> = { WAT2: [], RST1: [], 시가총액: [] }, edge: string[] = [];
    let tie = 0;
    for (const d of days) {
      const xs = (memb.get(d) as string[]).flatMap((code) => { const x = scoreOf(code, d), s = h.byCode.get(code)!, i = s.idx.get(d), cap = i === undefined ? 0 : s.mcapRow[i]; return x === null || !(cap > 0) ? [] : [{ code, x, cap }]; }).sort((a, b) => a.x - b.x || b.cap - a.cap);
      if (xs[5].x === xs[6].x) tie++;
      if (d.slice(5, 7) === "01") edge.push(`${d.slice(0, 4)} ${xs[0].x}/${xs[5].x}/${xs[11].x}/${xs[Math.floor(xs.length / 2)].x}`);
      const add = (id: string, get: (z: (typeof xs)[number]) => number | null): void => { const a: number[] = [], b: number[] = []; for (const z of xs) { const v = get(z); if (v !== null) { a.push(z.x); b.push(v); } } if (a.length >= 30) corr[id].push(spear(a, b)); };
      add("시가총액", (z) => z.cap);
      if (d >= AX8_FIN_START.RST1) add("RST1", (z) => rst1At(rp.get(z.code) ?? [], d, 400));
      if (d >= R28_FIRST_SIGNAL) {
        const y = Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1, ym = (k: number): string => `${Math.floor((y - k) / 12)}-${String(((y - k) % 12) + 1).padStart(2, "0")}`, pts = xs.flatMap((z) => { const v = Array.from({ length: R28_WIN }, (_, k) => views.get(z.code)?.get(ym(k + 1)) ?? 0); return v.every((q) => q > 0) ? [{ code: z.code, lx: Math.log(z.cap), ly: Math.log(v.reduce((a, q) => a + q, 0) / v.length) }] : []; });
        const mx = pts.reduce((a, q) => a + q.lx, 0) / pts.length, my = pts.reduce((a, q) => a + q.ly, 0) / pts.length, k = pts.reduce((a, q) => a + (q.lx - mx) * (q.ly - my), 0) / pts.reduce((a, q) => a + (q.lx - mx) ** 2, 0), res = new Map(pts.map((q) => [q.code, q.ly - my - k * (q.lx - mx)]));
        add("WAT2", (z) => res.get(z.code) ?? null);
      }
    }
    const m = Object.entries(corr).map(([id, v]) => ({ id, n: v.length, v: v.reduce((a, b) => a + b, 0) / v.length })), bad = m.filter((x) => x.id !== "시가총액" && !(Math.abs(x.v) < C.DFQ_CRIT.maxCorr));
    console.log(`C4: 월말 순위상관 평균 ${m.map((x) => `${x.id} ${x.v.toFixed(3)}(${x.n}개월)`).join(" · ")} → ${bad.length ? `미달(${bad.map((x) => x.id).join("·")})` : "통과"}(시가총액은 참고)`);
    console.log(`참고 | 6위와 7위가 동점인 달 ${pct(tie, days.length)} | 1월 말 건수 1위/6위/12위/중앙: ${edge.join(" · ")}`);
  };
  if (MODE === "check") { // C1·C2·C4
    const res = await judge(cos, rows, "C1 전체 회사");
    console.log(`C1: ${["L1", "L2", "L4", "L5"].every((k) => res[k] === true) ? "통과" : "미달"}`);
    const got = new Set(cos.filter(have).map((c) => c.code)), byCo = new Map(cos.map((c) => [c.code, c]));
    const per = days.map((d) => { const l = memb.get(d) as string[]; return { d, k: l.length, n: l.filter((c) => got.has(c) && (byCo.get(c) as Co).first <= plus(d, -C.DFQ_ELIGIBLE_DAYS)).length }; });
    const bad = per.filter((p) => p.n / p.k < C.DFQ_CRIT.coverage || p.n < C.DFQ_CRIT.minStocks);
    console.log(`C2: 신호 월말 ${per.length}개, 점수 있는 종목 최소 ${Math.min(...per.map((p) => p.n))}, 비율 최소 ${Math.min(...per.map((p) => (p.n / p.k) * 100)).toFixed(1)}% → ${bad.length ? `미달(${bad.length}개월: ${bad.slice(0, 12).map((p) => `${p.d} ${p.n}/${p.k}`).join(" · ")})` : "통과"}`);
    await overlap();
    console.log(storageLine());
    return;
  }

  if (MODE === "probe") {
    const rnd = mulberry32(C.DFQ_SAMPLE_SEED), pick = (xs: Co[], n: number): Co[] => { const a = xs.slice(), o: Co[] = []; while (o.length < n && a.length) o.push(a.splice(Math.floor(rnd() * a.length), 1)[0]); return o; };
    const ok = cos.filter((c) => c.years.length > 0), dead = pick(ok.filter((c) => c.dead), C.DFQ_SAMPLE_N), live = pick(ok.filter((c) => !c.dead), C.DFQ_SAMPLE_N), sample = [...dead, ...live];
    console.log(`표본: 끝난 회사 ${dead.length}(대상 ${ok.filter((c) => c.dead).length}) + 끝까지 있는 회사 ${live.length}(대상 ${ok.filter((c) => !c.dead).length}) | 누적 호출 ${prog.total}, 상한 ${C.DFQ_SAMPLE_CALL_CAP}`);
    const r = await fetchAll(sample.filter((c) => c.corp && !have(c)), T0 + C.DFQ_SOFT_DEADLINE_MINUTES * 60_000);
    let bytes = await save(rows);
    if (r.fail || pool.stop) { bytes = await finish(); console.log(`표본을 다 받지 못해 판정하지 않는다(실패 ${r.fail}) | ${tail()}`); return; }
    const res = await judge(sample, rows, "표본");
    const got = sample.filter(have), avgPages = got.reduce((a, c) => a + prog.done[c.corp as string].pages, 0) / got.length, avgRows = got.reduce((a, c) => a + prog.done[c.corp as string].n, 0) / got.length;
    const left = cos.filter((c) => c.corp && !have(c)).length, estCalls = Math.ceil(left * avgPages), estMib = ((bytes / rows.length) * avgRows * cos.filter((c) => c.corp).length) / MiB, L7 = estCalls <= C.DFQ_CRIT.maxCalls && estMib <= C.DFQ_CRIT.maxMib;
    console.log(`L7 예산: 남은 회사 ${left}곳 × 회사당 ${avgPages.toFixed(2)}쪽 = 약 ${estCalls}건(약 ${((estCalls * C.DFQ_GAP_MS) / 3_600_000).toFixed(1)}시간), 저장 약 ${estMib.toFixed(2)} MiB → ${L7 ? "통과" : "미달"}`);
    const all7 = { ...res, L7 }, miss = Object.entries(all7).filter(([, v]) => v === false).map(([k]) => k), unk = Object.entries(all7).filter(([, v]) => v === null).map(([k]) => k);
    console.log(`전체: ${miss.length ? `미달(${miss.join("·")})` : "통과"}${unk.length ? ` | 확인 안 됨(${unk.join("·")})` : ""}`);
    const old: string[] = [];
    for (const c of live.filter((x) => x.corp && x.first === h.CAL[0]).slice(0, C.DFQ_OLD_N)) {
      const v: string[] = [];
      for (let y = C.DFQ_OLD_YEARS.from; y <= C.DFQ_OLD_YEARS.to; y++) { const o = await list(c.corp as string, `${y}0101`, `${y}1231`, 1, 1); v.push(o ? String(o.v.total_count ?? 0) : "?"); }
      old.push(`${c.code} ${v.join("/")}`);
    }
    console.log(`참고 | ${C.DFQ_OLD_YEARS.from}~${C.DFQ_OLD_YEARS.to}년 연도별 전체 건수(거래소가 낸 것·정정본 포함): ${old.join(" · ")}`);
    await finish();
    console.log(`${tail()} | 저장 ${(bytes / MiB).toFixed(2)} MiB | ${storageLine()} | 연구 DB 쓰기 0`);
    return;
  }

  const todo = cos.filter((c) => c.corp && !have(c)), before = await storageUsage();
  console.log(`받을 회사 ${todo.length}곳(이미 받은 곳 ${cos.filter(have).length}) | 누적 호출 ${prog.total}, 오늘 ${JSON.stringify(prog.daily[kstDate()] ?? {})} | Storage ${(before.total / MiB).toFixed(2)} MiB`);
  const r = await fetchAll(todo, T0 + C.DFQ_SOFT_DEADLINE_MINUTES * 60_000), bytes = await finish(), after = await storageUsage();
  console.log(`수집 결과: 회사 ${r.n}곳 받음, 실패 ${r.fail}, 남은 ${cos.filter((c) => c.corp && !have(c)).length} | 파일 ${rows.length}행 ${(bytes / MiB).toFixed(2)} MiB | ${tail()} | Storage ${(after.total / MiB).toFixed(2)} MiB | 연구 DB 쓰기 0`);
}
main().catch((e) => { console.error((e as Error).message); process.exit(1); });
