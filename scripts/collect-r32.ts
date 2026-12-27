/**
 * [임시 연구 — 병합 금지] 시험 묶음 32 DART 정기보고서 본문이 전년과 비슷한 정도: 재점검·수집(자율 회차 11). 문서: docs/research/dart-text-probe.md "재점검 규칙".
 * R32_MODE=list(2013년 접수 목록, 시장 전체) | probe2(새 표본 50개 회사-해, 500건 이내) | collect(K200P 구성 기간에 필요한 보고서만, 회사 단위 이어받기) | check(수집 뒤 점검, 외부 호출 0).
 * DART list.json(2013년분만)과 document.xml만(2014년 이후 목록은 보유한 filings.parquet). 연구용 키 2 → 3(키당 하루 16,000건), 간격 0.15초·동시 16건(PROTOCOL §9-18).
 * 원문은 저장하지 않고 유사도·글자 수만 비공개 Storage research/r32/에 둔다. 연구 DB 쓰기 0, 키 값·요청 주소 출력 없음, 수익률 계산 없음.
 */
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { encodeTable, decodeTable, downloadBuf, uploadBuf, storageUsage, MiB, kstDate, kstTime, type ColDef, type Row } from "@/lib/nBookStore";
import * as C from "@/lib/autoRound32Config";
import { r32Filings, r32Key, r32Latest, r32Scores, type R32Doc, type R32Filing } from "@/lib/autoRound32Sig";
import { cosine, jaccard, mainXml, termFreq } from "@/lib/reportText";
import { loadHarness, loadK200P, mulberry32, selectAll, SNAP_END, storageLine, verifySnapshotManifest } from "./researchHarness";

const T0 = Date.now();
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const str = (v: unknown): string => String(v ?? "").trim();
const pct = (a: number, b: number): string => `${a}/${b} = ${b ? ((a / b) * 100).toFixed(1) : "-"}%`;
type TF = Map<string, number>;
interface Progress { version: 1; daily: Record<string, Record<string, number>>; total: number; corps: string[]; runs: { at: string; mode: string; calls: number; stop: string }[] }

let prog: Progress = { version: 1, daily: {}, total: 0, corps: [], runs: [] };
const pool: { keys: { name: string; value: string }[]; off: Set<string>; run: number; cap: number; stop: string | null } = { keys: [], off: new Set(), run: 0, cap: 0, stop: null };
const stats = { retries: 0, netFail: 0, row: 0, bytes: 0 };
let nextSlot = 0;
function reserve(): { name: string; value: string } | null {
  if (pool.stop) return null;
  if (pool.run >= pool.cap || prog.total >= C.R32_ROUND_CALL_CAP) { pool.stop = `요청 상한 도달(이번 실행 ${pool.run}, 회차 ${prog.total})`; return null; }
  const day = (prog.daily[kstDate()] ??= {}), k = pool.keys.find((x) => !pool.off.has(x.name) && (day[x.name] ?? 0) < C.R32_KEY_DAILY_CAP);
  if (!k) { pool.stop = "모든 키가 오늘 한도에 도달"; return null; }
  day[k.name] = (day[k.name] ?? 0) + 1; prog.total++; pool.run++;
  return k;
}
/** 시장 전체 정기공시 목록 한 쪽(보유 목록이 없는 해). null = 접속 실패나 상한. */
async function listPage(bgn: string, end: string, page: number): Promise<{ rows: Row[]; pages: number; total: number } | null> {
  for (let a = 0; a <= C.R32_MAX_RETRIES; a++) {
    const k = reserve();
    if (!k) return null;
    const now = Date.now(), s = Math.max(now, nextSlot);
    nextSlot = s + C.R32_GAP_MS;
    if (s > now) await sleep(s - now);
    try {
      const r = await fetch(`https://opendart.fss.or.kr/api/list.json?bgn_de=${bgn}&end_de=${end}&pblntf_ty=A&last_reprt_at=N&page_count=100&page_no=${page}&sort=date&sort_mth=asc&crtfc_key=${k.value}`, { signal: AbortSignal.timeout(C.R32_FETCH_TIMEOUT_MS) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = (await r.json()) as { status?: string; total_page?: number; total_count?: number; list?: { corp_code?: string; report_nm?: string; rcept_no?: string; rcept_dt?: string }[] }, st = str(j.status);
      stats.row = 0;
      if (st === "020") { pool.off.add(k.name); a--; continue; }
      if (st !== "000") { pool.stop = `목록 status ${st}`; return null; }
      return { pages: Number(j.total_page), total: Number(j.total_count), rows: (j.list ?? []).map((x) => ({ corp_code: str(x.corp_code), rcept_no: str(x.rcept_no), rcept_dt: str(x.rcept_dt).replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3"), report_nm: str(x.report_nm) })) };
    } catch (e) {
      stats.netFail++; stats.row++;
      console.log(`  (목록 요청 실패 ${bgn} ${page}쪽: ${(e as Error).name} ${((e as Error).cause as { code?: string } | undefined)?.code ?? ""})`);
      if (stats.row >= C.R32_NET_FAIL_STOP) { pool.stop = `접속 실패 ${C.R32_NET_FAIL_STOP}회 연속`; return null; }
      if (a < C.R32_MAX_RETRIES) { stats.retries++; await sleep(C.R32_RETRY_BASE_MS * 2 ** a); }
    }
  }
  return null;
}
interface Got { status: string; hangul: number; tf: TF | null }
/** 원본 한 건. null = 더 보낼 수 없거나 재시도 뒤에도 접속 실패(자료 없음과 구분한다). */
async function document(f: R32Filing): Promise<Got | null> {
  for (let a = 0; a <= C.R32_MAX_RETRIES; a++) {
    const k = reserve();
    if (!k) return null;
    const now = Date.now(), s = Math.max(now, nextSlot);
    nextSlot = s + C.R32_GAP_MS;
    if (s > now) await sleep(s - now);
    try {
      const r = await fetch(`https://opendart.fss.or.kr/api/document.xml?rcept_no=${f.no}&crtfc_key=${k.value}`, { signal: AbortSignal.timeout(C.R32_FETCH_TIMEOUT_MS) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const b = Buffer.from(await r.arrayBuffer());
      stats.row = 0; stats.bytes += b.length;
      if (b.subarray(0, 2).toString() !== "PK") {
        const st = /<status>\s*(\d+)\s*<\/status>/.exec(b.toString("utf-8"))?.[1] ?? "형식 다름";
        if (st === "020") { pool.off.add(k.name); a--; continue; }
        return { status: `zip 아님(${st})`, hangul: 0, tf: null };
      }
      const xml = mainXml(b, f.no);
      if (!xml) return { status: "본문 파일 없음", hangul: 0, tf: null };
      const { tf, hangul } = termFreq(xml);
      return { status: "ok", hangul, tf };
    } catch (e) {
      const m = (e as Error).message, code = ((e as Error).cause as { code?: string } | undefined)?.code ?? "";
      stats.netFail++; stats.row++;
      console.log(`  (요청 실패 ${f.no}: ${(e as Error).name}${/^HTTP \d+$/.test(m) ? ` ${m}` : ""}${code ? ` ${code}` : ""})`); // 오류 문구에 주소가 섞일 수 있어 이름과 코드만 적는다
      if (stats.row >= C.R32_NET_FAIL_STOP) { pool.stop = `접속 실패 ${C.R32_NET_FAIL_STOP}회 연속`; return null; }
      if (a < C.R32_MAX_RETRIES) { stats.retries++; await sleep(C.R32_RETRY_BASE_MS * 2 ** a); }
    }
  }
  return null;
}

const COLS: ColDef[] = [...["corp_code", "stock_code", "rcept_no", "rcept_dt", "period_end", "status"].map((name) => ({ name, type: "STRING" as const })), ...["fy", "ord", "hangul", "vocab", "cos", "jac"].map((name) => ({ name, type: "DOUBLE" as const }))];
async function rowsAt(path: string): Promise<Row[]> { const b = await downloadBuf(path); if (!b) throw new Error(`${path} 없음`); return decodeTable(b); }
async function saveAll(rows: Row[]): Promise<number> {
  const b = encodeTable(COLS, rows);
  if (b.byteLength > C.R32_CRIT.maxMib * MiB) throw new Error(`저장 파일 ${C.R32_CRIT.maxMib} MiB 초과 — 중단`);
  await uploadBuf(C.R32_FILE, b);
  await uploadBuf(C.R32_PROGRESS, new TextEncoder().encode(JSON.stringify(prog)));
  return b.byteLength;
}
const rowOf = (code: string, f: R32Filing, g: Got, prev: TF | null): Row => ({ corp_code: f.corp, stock_code: code, rcept_no: f.no, rcept_dt: f.dt, period_end: f.pend, status: g.status, fy: f.fy, ord: f.ord, hangul: g.hangul, vocab: g.tf?.size ?? 0, cos: g.tf && prev ? cosine(g.tf, prev) : null, jac: g.tf && prev ? jaccard(g.tf, prev) : null });

async function main(): Promise<void> {
  const MODE = str(process.env.R32_MODE);
  if (!["list", "probe2", "collect", "check"].includes(MODE)) throw new Error("R32_MODE=list|probe2|collect|check 필요");
  if (!SNAP_END || process.env.PARQUET_CACHE_FROZEN !== "1") throw new Error("고정 스냅샷 모드가 아니면 실행하지 않는다");
  console.log(`시험 묶음 32 정기보고서 본문 ${MODE} 시작 ${kstDate()} ${kstTime()} KST | 간격 ${C.R32_GAP_MS / 1000}초, 키 비출력, DB 쓰기 0, 수익률 계산 없음`);
  for (const e of C.R32_KEY_ENVS) { const v = process.env[e]; if (v) pool.keys.push({ name: e, value: v }); }
  const pb = await downloadBuf(C.R32_PROGRESS);
  if (pb) prog = JSON.parse(Buffer.from(pb).toString("utf8")) as Progress;
  for (const [d, m] of Object.entries(C.R32_PRESPENT)) prog.daily[d] ??= { ...m };
  const saveProg = (): Promise<unknown> => uploadBuf(C.R32_PROGRESS, new TextEncoder().encode(JSON.stringify(prog)));
  if (MODE === "list") {
    pool.cap = C.R32_PROBE.callCap;
    const out: Row[] = [];
    for (const [a, b] of C.R32_LIST_EXTRA_WINDOWS) {
      const y = C.R32_LIST_EXTRA_YEAR, p1 = await listPage(`${y}${a}`, `${y}${b}`, 1);
      if (!p1) throw new Error(`목록을 받지 못함: ${pool.stop ?? "접속 실패"}`);
      const rest = await Promise.all(Array.from({ length: p1.pages - 1 }, (_, i) => listPage(`${y}${a}`, `${y}${b}`, i + 2)));
      const got = [p1, ...rest].flatMap((x) => { if (!x) throw new Error(`목록을 받지 못함: ${pool.stop ?? "접속 실패"}`); return x.rows; }), uniq = new Set(got.map((r) => r.rcept_no)).size;
      console.log(`  ${y}-${a}~${b}: ${p1.pages}쪽, 전체 ${p1.total}건, 받은 ${got.length}건(서로 다른 접수번호 ${uniq})`);
      if (uniq !== p1.total) throw new Error("받은 건수가 전체 건수와 다르다 — 저장하지 않는다");
      out.push(...got);
    }
    const keep = out.filter((r) => /사업보고서|반기보고서|분기보고서/.test(str(r.report_nm))), b = encodeTable([...["corp_code", "rcept_no", "rcept_dt", "report_nm"].map((name) => ({ name, type: "STRING" as const }))], keep);
    await uploadBuf(C.R32_LIST_EXTRA_FILE, b); await saveProg();
    console.log(`저장 ${keep.length}행 ${(b.byteLength / MiB).toFixed(2)} MiB | DART ${pool.run}건(재시도 ${stats.retries}) | ${storageLine()} | 연구 DB 쓰기 0`);
    return;
  }
  console.log(await verifySnapshotManifest());
  const h = await loadHarness(), { kAt, excluded, membAt } = await loadK200P(h);
  const corpOf = new Map((await selectAll<Record<string, unknown>>("dart_corp_codes", (f, t) => supabaseAdmin.from("dart_corp_codes").select("stock_code, corp_code").range(f, t))).map((r) => [str(r.stock_code), str(r.corp_code)]));
  const { by, nonDec, oddAnnual } = r32Filings([...await rowsAt(C.R32_LIST_EXTRA_FILE), ...await rowsAt(C.R32_FILINGS)]);
  const listOf = new Map<string, R32Filing[]>();
  for (const f of by.values()) (listOf.get(f.corp) ?? (listOf.set(f.corp, []).get(f.corp) as R32Filing[])).push(f);
  const days = h.monthEnds.filter((d) => d >= C.R32_SIGNAL_FROM && d <= C.R32_SIGNAL_TO), memb = new Map(days.map((d) => [d, kAt(d).map((s) => s.code)])), all = [...new Set([...memb.values()].flat())].sort();
  const usable = (c: string): boolean => { const k = corpOf.get(c); return k !== undefined && !nonDec.has(k) && listOf.has(k); };
  console.log(`K200P 월말 ${days.length}개(${days[0]}~${days[days.length - 1]}), 종목 ${all.length}개 중 12월 결산·목록 있음 ${all.filter(usable).length}개 | 최초 제출본 ${by.size}건`);

  // 필요한 보고서: 월말마다 최신 보고서와 바로 앞 보고서(이웃값 "최근 2개 평균"), 그리고 각각의 전년 같은 보고서
  const need = new Map<string, Map<string, R32Filing>>(), codeOf = new Map<string, string>();
  for (const d of days) for (const code of memb.get(d) as string[]) {
    if (!usable(code)) continue;
    const corp = corpOf.get(code) as string, top = r32Latest(listOf.get(corp) as R32Filing[], d);
    if (!top) continue;
    codeOf.set(corp, code);
    const m = need.get(corp) ?? (need.set(corp, new Map()).get(corp) as Map<string, R32Filing>), before = top.ord === 1 ? { fy: top.fy - 1, ord: 4 } : { fy: top.fy, ord: top.ord - 1 };
    for (const z of [top, before]) for (const fy of [z.fy, z.fy - 1]) { const f = by.get(r32Key(corp, fy, z.ord)); if (f) m.set(r32Key(corp, fy, z.ord), f); }
  }
  const needN = [...need.values()].reduce((a, m) => a + m.size, 0);

  if (MODE === "probe2") { await probe2(); await saveProg(); return; }
  const old = await downloadBuf(C.R32_FILE), rows: Row[] = old ? await decodeTable(old) : [];
  if (MODE === "check") { check(rows); return; }

  if (!pool.keys.length) throw new Error("연구용 DART 키가 없다");
  pool.cap = C.R32_ROUND_CALL_CAP;
  const doneCorps = new Set(prog.corps), todo = [...need].filter(([c]) => !doneCorps.has(c)).sort((a, b) => (a[0] < b[0] ? -1 : 1)), before = await storageUsage(), deadline = T0 + C.R32_SOFT_DEADLINE_MINUTES * 60_000;
  console.log(`필요 ${needN}건(${need.size}개사) 중 남은 회사 ${todo.length}개 | 회차 누적 호출 ${prog.total}, 오늘 ${JSON.stringify(prog.daily[kstDate()] ?? {})} | Storage ${(before.total / MiB).toFixed(2)} MiB`);
  let cur = 0, nDone = 0, stop = "전부 받음", saving: Promise<unknown> = Promise.resolve();
  await Promise.all(Array.from({ length: C.R32_CONCURRENCY }, async () => {
    for (;;) {
      if (pool.stop) { stop = pool.stop; return; }
      if (Date.now() > deadline) { stop = `시간 상한 ${C.R32_SOFT_DEADLINE_MINUTES}분`; return; }
      const t = todo[cur++];
      if (!t) return;
      const [corp, m] = t, out: Row[] = [], prev = new Map<string, TF | null>();
      let whole = true;
      for (const f of [...m.values()].sort((a, b) => a.fy - b.fy || a.ord - b.ord)) {
        const g = await document(f);
        if (!g) { whole = false; break; }
        out.push(rowOf(codeOf.get(corp) as string, f, g, prev.get(`${f.fy - 1}|${f.ord}`) ?? null));
        prev.set(`${f.fy}|${f.ord}`, g.tf); prev.delete(`${f.fy - 1}|${f.ord}`);
      }
      if (!whole) continue; // 다 못 받은 회사는 다음 실행에서 처음부터 다시
      rows.push(...out); prog.corps.push(corp);
      if (++nDone % C.R32_FLUSH_EVERY_CORPS === 0) { saving = saving.then(() => saveAll(rows)).then((b) => console.log(`  저장 ${rows.length}행 ${((b as number) / MiB).toFixed(2)} MiB, 이번 실행 ${pool.run}건, 받은 양 ${(stats.bytes / MiB / 1024).toFixed(2)} GiB, ${((Date.now() - T0) / 60_000).toFixed(0)}분`)); await saving; }
    }
  }));
  await saving;
  prog.runs.push({ at: `${kstDate()} ${kstTime()}`, mode: MODE, calls: pool.run, stop });
  const bytes = await saveAll(rows), after = await storageUsage(), bad = new Map<string, number>();
  for (const r of rows) if (r.status !== "ok") bad.set(str(r.status), (bad.get(str(r.status)) ?? 0) + 1);
  console.log(`\n수집 결과: 이번 실행 회사 ${nDone}개, 남은 회사 ${[...need.keys()].filter((c) => !prog.corps.includes(c)).length}개 | 정지 사유: ${stop} | 파일 ${rows.length}행 ${(bytes / MiB).toFixed(2)} MiB, 못 읽은 원본 ${[...bad].map(([k, v]) => `${k} ${v}`).join(" · ") || "0"} | DART 이번 실행 ${pool.run}, 회차 누적 ${prog.total}, 재시도 ${stats.retries} | Storage ${(before.total / MiB).toFixed(2)} → ${(after.total / MiB).toFixed(2)} MiB | ${storageLine()} | 연구 DB 쓰기 0`);

  async function probe2(): Promise<void> {
    if (!pool.keys.length) throw new Error("연구용 DART 키가 없다");
    const S = C.R32_PROBE;
    pool.cap = S.callCap;
    // 1차 표본(회차 3 scripts/probe-lazy.ts, 시드 20261223)에 뽑힌 60개사를 같은 순서로 다시 뽑아 뺀다
    const yrs = new Map<string, Set<number>>(), last = (c: string): string => { const s = h.byCode.get(c); return s ? s.dates[s.dates.length - 1] : ""; };
    for (const d of h.monthEnds) if (d >= "2011-01-01") for (const s of kAt(d)) (yrs.get(s.code) ?? (yrs.set(s.code, new Set()).get(s.code) as Set<number>)).add(Number(d.slice(0, 4)));
    const all1 = [...yrs.keys()].sort(), r1 = mulberry32(20261223), pickBy = (rnd: () => number) => (l: string[], n: number): string[] => { const p = [...l], o: string[] = []; while (p.length && o.length < n) o.push(p.splice(Math.floor(rnd() * p.length), 1)[0]); return o; };
    const p1 = pickBy(r1), l1 = p1(all1.filter((c) => last(c) >= "2026-10-01"), 20), g1 = p1(all1.filter((c) => last(c) < S.goneBefore), 20), e1 = p1(all1.filter((c) => (yrs.get(c)?.has(2011) || yrs.get(c)?.has(2012)) && !l1.includes(c) && !g1.includes(c)), 20), seen = new Set([...l1, ...g1, ...e1]);
    const rnd = mulberry32(S.seed), pick = pickBy(rnd);
    // 표본 단위 = (회사, 접수연도 Y): 그 해와 그 앞 해에 접수된 정기보고서 4건씩 8건. Y에 K200P였고 Y-1년 1월부터 Y년 12월까지 상장돼 있던 회사만
    const kYears = new Map<string, Set<number>>();
    for (const d of days) for (const c of memb.get(d) as string[]) (kYears.get(c) ?? (kYears.set(c, new Set()).get(c) as Set<number>)).add(Number(d.slice(0, 4)));
    // 그 두 해에 12월이 아닌 사업보고서를 낸 회사(결산월을 바꾼 금융사 등)는 비교할 짝이 원래 없으므로 뽑지 않는다
    const listed = (c: string, y: number): boolean => { const s = h.byCode.get(c); return s !== undefined && s.dates[0] <= `${y - 1}-01-31` && last(c) >= `${y}-12-01` && !(oddAnnual.get(corpOf.get(c) ?? "") ?? []).some((d) => d >= `${y - 1}-01-01` && d <= `${y}-12-31`); };
    const yearsOf = (c: string): number[] => [...(kYears.get(c) ?? [])].filter((y) => y <= 2025 && listed(c, y)).sort();
    const cand = all.filter((c) => corpOf.has(c) && !nonDec.has(corpOf.get(c) as string) && !seen.has(c) && yearsOf(c).length > 0);
    const goneAll = cand.filter((c) => last(c) < S.goneBefore), gone = pick(goneAll, S.gone);
    // K200P였던 상장폐지사가 모자라면 코스피 월말 목록에 있던 상장폐지사로 채운다
    const kospi = new Map<string, Set<number>>();
    if (gone.length < S.gone) for (const d of days) for (const [c, m] of membAt(d) ?? []) if (m === "KOSPI" && !kYears.has(c) && !excluded.has(c)) (kospi.get(c) ?? (kospi.set(c, new Set()).get(c) as Set<number>)).add(Number(d.slice(0, 4)));
    const fillYears = (c: string): number[] => [...(kospi.get(c) ?? [])].filter((y) => y <= 2025 && listed(c, y)).sort(), fillAll = [...kospi.keys()].filter((c) => last(c) < S.goneBefore && usable(c) && fillYears(c).length > 0).sort(), fill = pick(fillAll, S.gone - gone.length);
    const live = pick(cand.filter((c) => last(c) >= "2026-10-01"), S.live), early = pick(cand.filter((c) => yearsOf(c).includes(S.earlyYear) && !live.includes(c) && !gone.includes(c)), S.early);
    const units = [...[...live, ...gone].map((c) => { const ys = yearsOf(c); return { c, y: ys[Math.floor(rnd() * ys.length)], g: live.includes(c) ? "계속" : "소멸" }; }), ...fill.map((c) => { const ys = fillYears(c); return { c, y: ys[Math.floor(rnd() * ys.length)], g: "소멸" }; }), ...early.map((c) => ({ c, y: S.earlyYear, g: "초기" }))];
    console.log(`1차 표본 ${seen.size}개사 제외 | 후보: 계속 ${cand.filter((c) => last(c) >= "2026-10-01").length}, 소멸(K200P) ${goneAll.length}, 채울 소멸사 ${fillAll.length} | 표본: 계속 ${live.length}, 소멸 ${gone.length} + 채움 ${fill.length}, 초기 ${early.length}`);
    if (live.length < S.live || gone.length + fill.length < S.gone || early.length < S.early) throw new Error("표본을 채우지 못함 — 요청하지 않고 멈춘다");
    interface D { c: string; g: string; fy: number; ord: number; recv: number; f: R32Filing | null; got: Got | null }
    const docs: D[] = units.flatMap(({ c, y, g }) => [y - 1, y].flatMap((r) => [{ fy: r - 1, ord: 4 }, { fy: r, ord: 1 }, { fy: r, ord: 2 }, { fy: r, ord: 3 }].map((p) => ({ c, g, ...p, recv: r, f: by.get(r32Key(corpOf.get(c) as string, p.fy, p.ord)) ?? null, got: null }))));
    let i = 0;
    await Promise.all(Array.from({ length: C.R32_CONCURRENCY }, async () => { for (;;) { const d = docs[i++]; if (!d) return; if (d.f) d.got = await document(d.f); } }));
    if (pool.stop || docs.some((d) => d.f && !d.got)) { console.log(`표본을 다 받지 못해 판정하지 않는다(정지: ${pool.stop ?? "접속 실패"}) | DART ${pool.run}건`); return; }
    const K = C.R32_CRIT, ok = (d: D): boolean => d.got?.status === "ok", why = (d: D): string => (d.f ? (d.got as Got).status : "목록에 최초 제출본 없음");
    for (const d of docs.filter((x) => !ok(x))) console.log(`  실패 ${d.g} ${d.c} FY${d.fy} ${["", "1분기", "반기", "3분기", "사업"][d.ord]}: ${why(d)}`);
    const rate = (l: D[], crit: number): string => `${pct(l.filter(ok).length, l.length)}(기준 ${crit * 100}) → ${l.length > 0 && l.filter(ok).length / l.length >= crit ? "통과" : "미달"}`;
    const oldest = docs.filter((d) => d.recv <= C.R32_LIST_EXTRA_YEAR + 1), okd = docs.filter(ok), long = okd.filter((d) => (d.got as Got).hangul >= K.p4Hangul).length;
    console.log(`P1 원본 확보 ${rate(docs, K.p1)}\nP2 상장폐지 ${rate(docs.filter((d) => d.g === "소멸"), K.p2)}\nP3 가장 이른 두 접수연도(${C.R32_LIST_EXTRA_YEAR}·${C.R32_LIST_EXTRA_YEAR + 1}) ${rate(oldest, K.p3)}, 문서 ${oldest.length}건(기준 ${K.p3MinDocs}건 이상)`);
    console.log(`P4 한글 ${K.p4Hangul}자 이상 ${pct(long, okd.length)}(기준 ${K.p4 * 100}) → ${long / okd.length >= K.p4 ? "통과" : "미달"}`);
    let pairs = 0, win = 0; const own: number[] = [], oth: number[] = [], jac: number[] = [], q = (a: number[]): string => { const s = [...a].sort((x, y) => x - y); return [0, 0.25, 0.5, 0.75, 1].map((p) => s[Math.floor(p * (s.length - 1))]?.toFixed(3)).join(" / "); };
    for (const d of okd) {
      const tf = (x: D): TF => (x.got as Got).tf as TF, prev = okd.find((x) => x.c === d.c && x.ord === d.ord && x.fy === d.fy - 1);
      if (!prev) continue;
      const pool5 = okd.filter((x) => x.ord === d.ord && x.fy === d.fy - 1 && x.c !== d.c), others = pick(pool5.map((x) => x.c), S.others).map((c) => pool5.find((x) => x.c === c) as D);
      if (!others.length) continue;
      const s = cosine(tf(d), tf(prev)), o = others.reduce((a, x) => a + cosine(tf(d), tf(x)), 0) / others.length;
      pairs++; if (s > o) win++; own.push(s); oth.push(o); jac.push(jaccard(tf(d), tf(prev)));
    }
    console.log(`P5 같은 회사 전년 > 다른 회사 평균 ${pct(win, pairs)}(기준 ${K.p5 * 100}) → ${pairs > 0 && win / pairs >= K.p5 ? "통과" : "미달"}\n  코사인(최소/25/중앙/75/최대) 같은 회사 ${q(own)} | 다른 회사 ${q(oth)} | 자카드 같은 회사 ${q(jac)}`);
    const mib = encodeTable(COLS, okd.map((d) => rowOf(d.c, d.f as R32Filing, d.got as Got, null))).byteLength / okd.length * needN / MiB;
    console.log(`P6 전체 수집 추정 호출 ${needN}(기준 ${K.maxCalls} 이하), 저장 ${mib.toFixed(2)} MiB(기준 ${K.maxMib} 이하) → ${needN <= K.maxCalls && mib <= K.maxMib ? "통과" : "미달"}`);
    for (const o of [4, 1, 2, 3]) { const l = okd.filter((d) => d.ord === o); console.log(`  ${["", "1분기", "반기", "3분기", "사업"][o]}보고서 ${l.length}건: 한글 글자 수(최소/25/중앙/75/최대) ${[0, 0.25, 0.5, 0.75, 1].map((p) => l.map((d) => (d.got as Got).hangul).sort((a, b) => a - b)[Math.floor(p * (l.length - 1))]).join(" / ")}`); }
    console.log(`DART ${pool.run}건(재시도 ${stats.retries}, 접속 실패 ${stats.netFail}), 받은 양 ${(stats.bytes / MiB).toFixed(0)} MiB, ${((Date.now() - T0) / 60_000).toFixed(1)}분 | 저장 없음 | 연구 DB 쓰기 0`);
  }

  /** 수집 뒤 점검: 월말 계산 가능 비율과 종목 수. 수익률 계산 없음 */
  function check(rs: Row[]): void {
    const docs = new Map<string, R32Doc[]>();
    for (const r of rs) { const c = str(r.stock_code); (docs.get(c) ?? (docs.set(c, []).get(c) as R32Doc[])).push({ corp: str(r.corp_code), fy: Number(r.fy), ord: Number(r.ord), pend: str(r.period_end), no: str(r.rcept_no), dt: str(r.rcept_dt), status: str(r.status), hangul: Number(r.hangul), cos: typeof r.cos === "number" ? r.cos : null, jac: typeof r.jac === "number" ? r.jac : null }); }
    // 기본 정의와 이웃값 모두 60%를 넘는 달부터 시작한다(둘 중 적은 쪽으로 센다)
    const per = days.map((d) => { const codes = memb.get(d) as string[]; return { d, n: Math.min(...[1, 2].flatMap((w) => (["cos", "jac"] as const).map((x) => r32Scores(codes, docs, d, x, w).size))), k: codes.length }; });
    let s = per.length;
    while (s > 0 && per[s - 1].n / per[s - 1].k >= C.R32_CRIT.coverage) s--;
    const start = per[s]?.d ?? "없음", minN = Math.min(...per.slice(s).map((p) => p.n));
    console.log(`월말별 점수 있는 종목: ${per.map((p) => `${p.d.slice(0, 7)} ${p.n}/${p.k}`).join(" · ")}`);
    console.log(`P7: 60% 이상이 이어지는 첫 월말 ${start}(기준 ${C.R32_CRIT.startBy} 이전), 그 뒤 최소 종목 수 ${minN}(기준 ${C.R32_CRIT.minStocks}) → ${start !== "없음" && start <= C.R32_CRIT.startBy && minN >= C.R32_CRIT.minStocks ? "통과" : "미달"}`);
    console.log(`${storageLine()} | 외부 호출 0 | 연구 DB 쓰기 0`);
  }
}
main().catch((e) => { console.error((e as Error).message); process.exit(1); });
