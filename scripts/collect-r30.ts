/**
 * [임시 연구 — 병합 금지] 시험 묶음 30 DART 분기 법인세비용 점검·수집(자율 회차 8, 재점검 자율 회차 10). 문서: docs/research/tax-probe.md.
 * R30_MODE=probe2(재점검 표본 40개사, 1,000건 이내, 이어받기) | collect(K200P 구성 기간에 필요한 보고서만, 이어받기) | check(T10·T11, 외부 호출 0).
 * DART fnlttSinglAcntAll만. 연구용 키 3 → 2(키당 하루 16,000건), 회차 40,000건 이내, 요청 간격 0.15초·동시 16건(PROTOCOL §9-18).
 * 연구 DB 쓰기 0, 저장은 비공개 Storage research/r30/뿐, 키 값·요청 주소 출력 없음, 수익률 계산 없음.
 */
import { gunzipSync, gzipSync } from "node:zlib";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { encodeTable, decodeTable, downloadBuf, uploadBuf, storageUsage, MiB, kstDate, kstTime, type ColDef, type Row } from "@/lib/nBookStore";
import * as C from "@/lib/autoRound30Config";
import { r30At, r30FromRow, r30Parse, r30PrevRep, r30Quarter, r30Signed, r30ToRow, R30_NUM_COLS, R30_STR_COLS, type R30Col, type R30Raw, type R30Rep } from "@/lib/autoRound30Sig";
import { buildRp4, doi1At, nig1At, oqm1At } from "@/lib/autoRound4Fin";
import { R11_FILE } from "@/lib/autoRound11DartConfig";
import { VEQ_AR_DATA_FILE, VEQ_DATA_FILE } from "@/lib/valueEquityConfig";
import { loadHarness, loadK200P, mulberry32, selectAll, SNAP_END, storageLine, verifySnapshotManifest } from "./researchHarness";

const T0 = Date.now(), DAY = 86_400_000;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const str = (v: unknown): string => String(v ?? "").trim();
const isoOf = (d: string): string => (/^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : d.slice(0, 10));
const pct = (a: number, b: number): string => `${a}/${b} = ${b ? ((a / b) * 100).toFixed(1) : "-"}%`;
const near = (a: number, b: number): boolean => Math.abs(a - b) <= Math.max(Math.abs(b) * C.R30_SUM_TOL.rel, C.R30_SUM_TOL.abs);

interface Per { fy: number; ord: number; pend: string; orig: string }
interface Cand { code: string; corp: string }
interface Progress { version: 1; daily: Record<string, Record<string, number>>; total: number; runs: { at: string; mode: string; calls: number; stop: string }[] }

let prog: Progress;
const pool: { keys: { name: string; value: string }[]; off: Set<string>; run: number; cap: number; stop: string | null } = { keys: [], off: new Set(), run: 0, cap: 0, stop: null };
const stats = { retries: 0, netFail: 0, netFailRow: 0 };
let nextSlot = 0;
/** 키를 하나 예약하고 센다. 상한이나 연속 실패면 null(pool.stop에 사유). */
function reserve(): { name: string; value: string } | null {
  if (pool.stop) return null;
  if (pool.run >= pool.cap || prog.total >= C.R30_ROUND_CALL_CAP) { pool.stop = `요청 상한 도달(이번 실행 ${pool.run}, 회차 ${prog.total})`; return null; }
  const day = (prog.daily[kstDate()] ??= {}), k = pool.keys.find((x) => !pool.off.has(x.name) && (day[x.name] ?? 0) < C.R30_KEY_DAILY_CAP);
  if (!k) { pool.stop = "모든 키가 오늘 한도에 도달"; return null; }
  day[k.name] = (day[k.name] ?? 0) + 1; prog.total++; pool.run++;
  return k;
}
/** 전체 재무제표 한 건. null = 더 보낼 수 없거나 재시도 뒤에도 실패. */
async function dart(corp: string, fy: number, ord: number, fs: string): Promise<{ status: string; list: R30Raw[] } | null> {
  for (let a = 0; a <= C.R30_MAX_RETRIES; a++) {
    const k = reserve();
    if (!k) return null;
    const now = Date.now(), s = Math.max(now, nextSlot);
    nextSlot = s + C.R30_GAP_MS;
    if (s > now) await sleep(s - now);
    try {
      const r = await fetch(`https://opendart.fss.or.kr/api/${C.R30_API}.json?corp_code=${corp}&bsns_year=${fy}&reprt_code=${C.R30_REPRT[ord]}&fs_div=${fs}&crtfc_key=${k.value}`, { signal: AbortSignal.timeout(C.R30_FETCH_TIMEOUT_MS) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = (await r.json()) as { status?: string; list?: R30Raw[] };
      const st = str(j.status);
      stats.netFailRow = 0;
      if (st === "020") { pool.off.add(k.name); a--; continue; }
      if (st === "000" || st === "013") return { status: st, list: j.list ?? [] };
      pool.stop = `DART status ${st}`;
      return null;
    } catch (e) {
      const m = (e as Error).message;
      stats.netFail++; stats.netFailRow++;
      console.log(`  (요청 실패 ${corp} FY${fy} ${ord} ${fs}: ${(e as Error).name}${/^HTTP \d+$/.test(m) ? ` ${m}` : ""})`); // 오류 문구에 주소가 섞일 수 있어 이름과 HTTP 코드만 적는다
      if (stats.netFailRow >= C.R30_NET_FAIL_STOP) { pool.stop = `접속 실패 ${C.R30_NET_FAIL_STOP}회 연속`; return null; }
      if (a < C.R30_MAX_RETRIES) { stats.retries++; await sleep(C.R30_RETRY_BASE_MS * 2 ** a); }
    }
  }
  return null;
}
/** 기업개황의 업종 코드만 읽는다(대표자·주소 등 나머지는 버린다). null = 조회 실패. */
async function industryOf(corp: string): Promise<string | null> {
  for (let a = 0; a <= C.R30_MAX_RETRIES; a++) {
    const k = reserve();
    if (!k) return null;
    const now = Date.now(), s = Math.max(now, nextSlot);
    nextSlot = s + C.R30_GAP_MS;
    if (s > now) await sleep(s - now);
    try {
      const r = await fetch(`https://opendart.fss.or.kr/api/company.json?corp_code=${corp}&crtfc_key=${k.value}`, { signal: AbortSignal.timeout(C.R30_FETCH_TIMEOUT_MS) }), j = (await r.json()) as { status?: string; induty_code?: string };
      return str(j.status) === "000" ? str(j.induty_code) : null;
    } catch (e) { console.log(`  (기업개황 요청 실패 ${corp}: ${(e as Error).name})`); await sleep(C.R30_RETRY_BASE_MS * 2 ** a); }
  }
  return null;
}
/** 연결 → 별도. first가 OFS면(보유 자료에 별도만 있음) 순서를 바꾼다. */
async function statement(corp: string, code: string, p: Per, first: string): Promise<{ rep: R30Rep; status: string; raw: R30Raw[] } | null> {
  for (const fs of first === "OFS" ? ["OFS", "CFS"] : ["CFS", "OFS"]) {
    const o = await dart(corp, p.fy, p.ord, fs);
    if (!o) return null;
    if (o.status !== "000") continue;
    const no = str(o.list[0]?.rcept_no);
    return { rep: r30Parse(o.list, { corp, code, fy: p.fy, ord: p.ord, fs, rceptNo: no, rcept: /^\d{14}$/.test(no) ? isoOf(no.slice(0, 8)) : "", pend: p.pend }), status: "000", raw: o.list };
  }
  return { rep: { corp, code, fy: p.fy, ord: p.ord, fs: "", rceptNo: "", rcept: "", pend: p.pend, v: {}, nm: {} }, status: "013", raw: [] };
}

const COLS: ColDef[] = [...R30_STR_COLS.map((name) => ({ name, type: "STRING" as const })), ...R30_NUM_COLS.map((c) => ({ name: c.name, type: "DOUBLE" as const }))];
const keyOf = (corp: string, fy: number | string, ord: number | string): string => `${corp}|${fy}|${ord}`;
async function rowsAt(path: string): Promise<Row[]> { const b = await downloadBuf(path); if (!b) throw new Error(`${path} 없음`); return decodeTable(b); }
async function saveAll(rows: Row[]): Promise<number> {
  const b = encodeTable(COLS, rows);
  if (b.byteLength > C.R30_CRIT.maxMib * MiB) throw new Error(`저장 파일 ${C.R30_CRIT.maxMib} MiB 초과 — 중단`);
  await uploadBuf(C.R30_FILE, b);
  await uploadBuf(C.R30_PROGRESS, new TextEncoder().encode(JSON.stringify(prog)));
  return b.byteLength;
}

/** 정기공시 목록 → 회사별 분기(12월 결산만)와 접수번호별 기간. */
function readFilings(rows: Row[]): { per: Map<string, Per[]>; nonDec: Set<string>; byNo: Map<string, { corp: string; pend: string }>; range: string } {
  const ORD: Record<string, [string, number]> = { "03": ["분기보고서", 1], "06": ["반기보고서", 2], "09": ["분기보고서", 3], "12": ["사업보고서", 4] };
  const per = new Map<string, Map<string, Per>>(), nonDec = new Set<string>(), byNo = new Map<string, { corp: string; pend: string }>(), orig = new Set<string>();
  let lo = "9999", hi = "0000";
  for (const r of rows) {
    const corp = str(r.corp_code), dt = isoOf(str(r.rcept_dt)), m = /(분기보고서|반기보고서|사업보고서)\((\d{4})\.(\d{2})\)/.exec(str(r.report_nm).replace(/\s/g, ""));
    if (dt < lo) lo = dt;
    if (dt > hi) hi = dt;
    if (!m) continue;
    const pend = new Date(Date.UTC(Number(m[2]), Number(m[3]), 0)).toISOString().slice(0, 10);
    byNo.set(str(r.rcept_no), { corp, pend });
    if (m[1] === "사업보고서" && m[3] !== "12") nonDec.add(corp);
    const o = ORD[m[3]];
    if (!o || o[0] !== m[1]) continue;
    const mp = per.get(corp) ?? per.set(corp, new Map()).get(corp)!, k = `${m[2]}|${o[1]}`, isOrig = str(r.correction) === "N", ok = `${corp}|${k}`, x = mp.get(k);
    // 원본 접수일 = 정정 표시가 없는 접수 중 가장 이른 날(원본이 목록에 없으면 가장 이른 정정 접수일).
    if (!x || (isOrig && !orig.has(ok)) || (isOrig === orig.has(ok) && dt < x.orig)) mp.set(k, { fy: Number(m[2]), ord: o[1], pend, orig: dt });
    if (isOrig) orig.add(ok);
  }
  return { per: new Map([...per].map(([c, m]) => [c, [...m.values()]])), nonDec, byNo, range: `${lo}~${hi}` };
}

async function main(): Promise<void> {
  const MODE = str(process.env.R30_MODE);
  if (!["probe2", "collect", "check"].includes(MODE)) throw new Error("R30_MODE=probe2|collect|check 필요");
  if (!SNAP_END || process.env.PARQUET_CACHE_FROZEN !== "1") throw new Error("고정 스냅샷 모드가 아니면 실행하지 않는다");
  console.log(`시험 묶음 30 DART ${MODE} 시작 ${kstDate()} ${kstTime()} KST | ${C.R30_API}만, 간격 ${C.R30_GAP_MS / 1000}초, 키 비출력, DB 쓰기 0, 수익률 계산 없음`);
  console.log(await verifySnapshotManifest());
  const h = await loadHarness(), { kAt, indOf, excluded, membAt } = await loadK200P(h), isFin = (c: string): boolean => C.R30_FIN_CODES.has(c);
  const corpRows = await selectAll<Record<string, unknown>>("dart_corp_codes", (f, t) => supabaseAdmin.from("dart_corp_codes").select("stock_code, corp_code, corp_name").range(f, t));
  const corpOf = new Map(corpRows.map((r) => [str(r.stock_code), str(r.corp_code)]));
  const { per, nonDec, byNo, range } = readFilings(await rowsAt("research/r_allcap/filings.parquet"));
  const fin = await rowsAt("research/r_allcap/fin.parquet");
  const ordOf: Record<string, number> = { "11013": 1, "11012": 2, "11014": 3, "11011": 4 }, fsHave = new Map<string, Set<string>>();
  for (const r of fin) { const k = keyOf(str(r.corp_code), str(r.bsns_year), ordOf[str(r.reprt_code)] ?? 0); (fsHave.get(k) ?? fsHave.set(k, new Set()).get(k)!).add(str(r.fs_div)); }
  const firstFs = (corp: string, p: Per): string => { const s = fsHave.get(keyOf(corp, p.fy, p.ord)); return s && !s.has("CFS") ? "OFS" : "CFS"; };
  const days = h.monthEnds.filter((d) => d >= C.R30_SIGNAL_FROM && d <= C.R30_SIGNAL_TO);
  const memb = new Map(days.map((d) => [d, kAt(d).map((s) => s.code)])), all = [...new Set([...memb.values()].flat())].sort();
  const dec = all.filter((c) => { const k = corpOf.get(c); return k !== undefined && per.has(k) && !nonDec.has(k); });
  const slots = [...memb.values()].reduce((a, l) => a + l.length, 0), decSet = new Set(dec), decSlots = [...memb.values()].reduce((a, l) => a + l.filter((c) => decSet.has(c)).length, 0);
  console.log(`K200P 월말 ${days.length}개(${days[0]}~${days[days.length - 1]}), 종목 ${all.length}개 중 12월 결산·목록 있음 ${dec.length}개(종목-월 ${pct(decSlots, slots)}) | 정기공시 목록 ${range}`);

  // 필요한 보고서: 구성 월말 직전 lookback일 안에 처음 접수된 분기 + 사업보고서와 짝이 되는 3분기. 금융사와 2015 사업연도는 뺀다(tax-probe.md §4).
  const need = new Map<string, { c: Cand; p: Per }>();
  for (const d of days) for (const code of memb.get(d) as string[]) {
    if (!decSet.has(code) || isFin(code)) continue;
    const corp = corpOf.get(code) as string, list = per.get(corp) as Per[], from = new Date(Date.parse(d) - C.R30_NEED_LOOKBACK_DAYS * DAY).toISOString().slice(0, 10);
    for (const p of list) if (p.orig >= from && p.orig < d && p.fy >= C.R30_FIRST_FY) {
      need.set(keyOf(corp, p.fy, p.ord), { c: { code, corp }, p });
      const q3 = p.ord === 4 ? list.find((z) => z.fy === p.fy && z.ord === 3) : undefined;
      if (q3) need.set(keyOf(corp, q3.fy, q3.ord), { c: { code, corp }, p: q3 });
    }
  }
  const pb = await downloadBuf(C.R30_PROGRESS);
  prog = pb ? (JSON.parse(Buffer.from(pb).toString("utf8")) as Progress) : { version: 1, daily: structuredClone(C.R30_PRESPENT), total: 0, runs: [] };
  for (const [d, m] of Object.entries(C.R30_PRESPENT)) prog.daily[d] ??= { ...m };
  const old = await downloadBuf(C.R30_FILE), rows: Row[] = old ? await decodeTable(old) : [];
  if (MODE === "check") { check(rows, days, memb, corpOf, fin, await rowsAt(VEQ_DATA_FILE), await rowsAt(VEQ_AR_DATA_FILE)); return; }

  for (const e of C.R30_KEY_ENVS) { const v = process.env[e]; if (v) pool.keys.push({ name: e, value: v }); }
  if (!pool.keys.length) throw new Error("연구용 DART 키가 없다");
  const done = new Set(rows.map((r) => keyOf(str(r.corp_code), str(r.bsns_year), str(r.ord))));
  const finish = async (stop: string): Promise<number> => { prog.runs.push({ at: `${kstDate()} ${kstTime()}`, mode: MODE, calls: pool.run, stop }); return saveAll(rows); };

  if (MODE === "probe2") { // 재점검 표본(tax-probe.md §4): 1차 표본에 없던 비금융사만
    pool.cap = C.R30_PROBE_CALL_CAP - prog.runs.filter((r) => r.mode === MODE).reduce((a, r) => a + r.calls, 0);
    const b1 = await downloadBuf(C.R30_RAW_SAMPLE);
    if (!b1) throw new Error(`${C.R30_RAW_SAMPLE} 없음 — 1차 표본을 가릴 수 없다`);
    const seen1 = new Set((JSON.parse(gunzipSync(Buffer.from(b1)).toString("utf8")) as { k: string }[]).map((x) => x.k.split("|")[0]));
    const nm = new Map(corpRows.map((r) => [str(r.stock_code), str(r.corp_name)])), rnd = mulberry32(C.R30_PROBE_SEED), last = (c: string): string => { const x = h.byCode.get(c); return x ? x.dates[x.dates.length - 1] : ""; };
    const endList = membAt(h.dataEnd) as Map<string, string>, everK = new Set(all);
    const appOf = (code: string): Per[] => (per.get(corpOf.get(code) ?? "") ?? []).filter((p) => (C.R30_PROBE_FYS as readonly number[]).includes(p.fy)).sort((a, b) => a.fy - b.fy || a.ord - b.ord);
    const fresh = (c: string): boolean => !seen1.has(corpOf.get(c) ?? "") && appOf(c).length > 0, gone = (c: string): boolean => last(c) !== "" && last(c) < h.dataEnd && !endList.has(c);
    const pickN = (xs: string[], n: number): string[] => { const a = xs.slice(), o: string[] = []; while (o.length < n && a.length) o.push(a.splice(Math.floor(rnd() * a.length), 1)[0]); return o; };
    const goneK = dec.filter((c) => !isFin(c) && gone(c)), freshK = goneK.filter(fresh), deadK = freshK.length > C.R30_PROBE_N ? pickN(freshK, C.R30_PROBE_N) : freshK;
    const kospi = new Set<string>();
    for (const d of days) if (d >= C.R30_FILL_FROM) for (const [c, m] of membAt(d) ?? []) if (m === "KOSPI") kospi.add(c);
    // 채울 후보: 업종이 저장돼 있지 않은 회사는 DART 기업개황에서 업종만 조회한다(tax-probe.md §4-1).
    const steps: string[] = [], cut = (label: string, xs: string[], f: (c: string) => boolean): string[] => { const o = xs.filter(f); steps.push(`${label} ${o.length}`); return o; };
    let cand = cut("코스피 월말 목록에 있던 회사", [...kospi].sort(), () => true);
    cand = cut("상장폐지", cand, gone); cand = cut("K200P 아님", cand, (c) => !everK.has(c)); cand = cut("우선주·스팩·리츠 아님", cand, (c) => !excluded.has(c));
    cand = cut("DART 회사 코드 있음", cand, (c) => corpOf.has(c)); cand = cut("정기공시 목록 있음", cand, (c) => per.has(corpOf.get(c) as string)); cand = cut("12월 결산", cand, (c) => !nonDec.has(corpOf.get(c) as string));
    cand = cut("대상 분기 있음·처음 봄", cand, fresh); cand = cut("이름에 금융 낱말 없음", cand, (c) => !C.R30_FIN_NAME.test(nm.get(c) ?? "금융"));
    const ind = new Map<string, string>();
    for (const c of cand) { const v = indOf.get(c) ?? (await industryOf(corpOf.get(c) as string)); if (v) ind.set(c, v); }
    steps.push(`업종 조회 ${pool.run}건`);
    const pool2 = cut("금융업 아님", cand, (c) => /^\d/.test(ind.get(c) ?? "") && !/^(6[456]|681)/.test(ind.get(c) as string));
    console.log(`채울 후보를 고른 순서: ${steps.join(" → ")}`);
    const fill = pickN(pool2, C.R30_PROBE_N - deadK.length), dead = [...deadK, ...fill], live = pickN(dec.filter((c) => !isFin(c) && last(c) === h.dataEnd && fresh(c)), C.R30_PROBE_N);
    const names = (xs: string[]): string => xs.map((c) => `${nm.get(c)}(${c}, ${indOf.get(c) ?? ind.get(c) ?? "업종없음"}, ~${last(c)}, ${appOf(c).length}분기)`).join(" · ");
    console.log(`1차 표본 ${seen1.size}개사는 뺀다 | K200P였던 비금융 상장폐지사 ${goneK.length}개(대상 분기 있음 ${goneK.filter((c) => appOf(c).length > 0).length}, 처음 보는 회사 ${freshK.length}) | 채울 후보(코스피 비금융 상장폐지, K200P 아님) ${pool2.length}개`);
    console.log(`상장폐지 ⓐ K200P였던 회사 ${deadK.length}: ${names(deadK)}\n상장폐지 ⓑ 채운 회사 ${fill.length}: ${names(fill)}\n생존 ${live.length}: ${live.map((c) => `${nm.get(c)}(${c})`).join(" · ")}`);
    if (dead.length < C.R30_PROBE_N || live.length < C.R30_PROBE_N) throw new Error("표본 20 + 20을 채우지 못함 — 요청하지 않고 멈춘다");
    const app: { code: string; p: Per; dead: boolean }[] = [...dead, ...live].flatMap((code) => appOf(code).map((p) => ({ code, p, dead: dead.includes(code) })));
    const appKeys = new Set(app.map((t) => keyOf(corpOf.get(t.code) as string, t.p.fy, t.p.ord))), rb = await downloadBuf(C.R30_RAW_SAMPLE2);
    const got = new Map<string, { rep: R30Rep; status: string }>(), raw: { k: string; rows: R30Raw[] }[] = rb ? JSON.parse(gunzipSync(Buffer.from(rb)).toString("utf8")) : [];
    for (const r of rows) { const k = keyOf(str(r.corp_code), str(r.bsns_year), str(r.ord)); if (appKeys.has(k)) got.set(k, { rep: r30FromRow(r), status: str(r.status) }); }
    console.log(`대상 분기 ${app.length}개, 이미 받은 ${got.size}개는 다시 요청하지 않는다(재점검 남은 호출 ${pool.cap}, 회차 누적 ${prog.total}, 오늘 ${JSON.stringify(prog.daily[kstDate()] ?? {})})`);
    let cur = 0, short = 0;
    await Promise.all(Array.from({ length: C.R30_CONCURRENCY }, async () => {
      for (;;) {
        const t = app[cur++];
        if (!t) return;
        const corp = corpOf.get(t.code) as string, k = keyOf(corp, t.p.fy, t.p.ord);
        if (got.has(k)) continue;
        const o = await statement(corp, t.code, t.p, firstFs(corp, t.p));
        if (!o) { short++; continue; }
        got.set(k, o); raw.push({ k, rows: o.raw.filter((r) => ["IS", "CIS"].includes(str(r.sj_div)) || /_Assets$/.test(str(r.account_id)) || str(r.account_nm) === "자산총계") });
        if (!done.has(k)) { rows.push(r30ToRow(o.rep, o.status)); done.add(k); }
      }
    }));
    await uploadBuf(C.R30_RAW_SAMPLE2, gzipSync(Buffer.from(JSON.stringify(raw))));
    const bytes = await finish(pool.stop ?? "표본 완료");
    console.log(`DART ${pool.run}건(재시도 ${stats.retries}, 접속 실패 ${stats.netFail}) | 못 받은 분기 ${short} | 저장 ${(bytes / MiB).toFixed(2)} MiB${pool.stop ? ` | 정지: ${pool.stop}` : ""}`);
    if (short) { console.log("표본을 다 받지 못해 판정하지 않는다."); return; }
    judge(app, got, corpOf, byNo, need, firstFs, rows.length ? bytes / rows.length : 0, new Set(deadK));
    why(app, got, corpOf, new Map(corpRows.map((r) => [str(r.stock_code), str(r.corp_name)])), days, memb, new Set(dec.filter((c) => !isFin(c))), await rowsAt(R11_FILE("fs")));
    console.log(`${storageLine()} | 연구 DB 쓰기 0`);
    return;
  }

  pool.cap = C.R30_ROUND_CALL_CAP;
  const todo = [...need].filter(([k]) => !done.has(k)).map(([, v]) => v).sort((a, b) => a.p.fy - b.p.fy || a.p.ord - b.p.ord || (a.c.code < b.c.code ? -1 : 1));
  const before = await storageUsage(), deadline = T0 + C.R30_SOFT_DEADLINE_MINUTES * 60_000;
  console.log(`필요 ${need.size}건 중 남은 ${todo.length}건 | 회차 누적 호출 ${prog.total}, 오늘 ${JSON.stringify(prog.daily[kstDate()] ?? {})} | Storage ${(before.total / MiB).toFixed(2)} MiB`);
  let cur = 0, n = 0, fail = 0, stop = "전부 받음", saving: Promise<unknown> = Promise.resolve();
  await Promise.all(Array.from({ length: C.R30_CONCURRENCY }, async () => {
    for (;;) {
      if (pool.stop) { stop = pool.stop; return; }
      if (Date.now() > deadline) { stop = `시간 상한 ${C.R30_SOFT_DEADLINE_MINUTES}분`; return; }
      const t = todo[cur++];
      if (!t) return;
      const o = await statement(t.c.corp, t.c.code, t.p, firstFs(t.c.corp, t.p));
      if (!o) { fail++; continue; }
      rows.push(r30ToRow(o.rep, o.status)); done.add(keyOf(t.c.corp, t.p.fy, t.p.ord));
      if (++n % C.R30_FLUSH_EVERY === 0) { saving = saving.then(() => saveAll(rows)).then((b) => console.log(`  저장 ${rows.length}행 ${((b as number) / MiB).toFixed(2)} MiB, 이번 실행 ${pool.run}건, ${((Date.now() - T0) / 60_000).toFixed(0)}분`)); await saving; }
    }
  }));
  await saving;
  const bytes = await finish(stop), after = await storageUsage(), left = [...need.keys()].filter((k) => !done.has(k)).length;
  console.log(`\n수집 결과: 이번 실행 ${n}건 저장, 실패 ${fail}, 남은 ${left} | 정지 사유: ${stop} | 파일 ${rows.length}행 ${(bytes / MiB).toFixed(2)} MiB | DART 이번 실행 ${pool.run}, 회차 누적 ${prog.total}, 재시도 ${stats.retries} | Storage ${(before.total / MiB).toFixed(2)} → ${(after.total / MiB).toFixed(2)} MiB | ${storageLine()} | 연구 DB 쓰기 0`);
}

/** 표본 판정 T1~T9(tax-probe.md §2 통과선, §4 사업연도). */
function judge(app: { code: string; p: Per; dead: boolean }[], got: Map<string, { rep: R30Rep; status: string }>, corpOf: Map<string, string>, byNo: Map<string, { corp: string; pend: string }>, need: Map<string, { c: Cand; p: Per }>, firstFs: (corp: string, p: Per) => string, perRow: number, deadK: ReadonlySet<string>): void {
  const K = C.R30_CRIT, reps = [...got.values()].filter((g) => g.status === "000").map((g) => g.rep), byCorp = new Map<string, R30Rep[]>();
  for (const r of reps) (byCorp.get(r.corp) ?? byCorp.set(r.corp, []).get(r.corp)!).push(r);
  const res = app.map((a) => {
    const corp = corpOf.get(a.code) as string, g = got.get(keyOf(corp, a.p.fy, a.p.ord)), r = g?.status === "000" ? g.rep : null, q = r ? r30Quarter(r, r30PrevRep(byCorp.get(corp) ?? [], r)) : null;
    return { ...a, corp, r, q, st: g?.status ?? "-" };
  });
  const share = (f: (x: (typeof res)[number]) => boolean): [number, number] => { const xs = res.filter(f); return [xs.filter((x) => x.q !== null).length, xs.length]; };
  const deadAll = new Set(res.filter((x) => x.dead).map((x) => x.code)), deadOk = new Set(res.filter((x) => x.dead && x.q).map((x) => x.code));
  const y16 = share((x) => x.p.fy === 2016), val = share(() => true);
  const withNo = reps.filter((r) => /^\d{14}$/.test(r.rceptNo)), inList = withNo.filter((r) => { const f = byNo.get(r.rceptNo); return f?.corp === r.corp && f.pend === r.pend; }), after = withNo.filter((r) => r.rcept > r.pend);
  const ids: Record<string, number> = { ok: 0, flip: 0, bad: 0, na: 0, diff: 0 }, badEx: string[] = [];
  for (const r of reps) for (const c of (r.ord === 1 || r.ord === 4 ? ["cur", "prev"] : ["cur", "curYtd", "prev", "prevYtd"]) as R30Col[]) {
    const s = r30Signed(r, c); ids[s.id]++;
    if (s.id === "bad" && badEx.length < 15) badEx.push(`${r.code} FY${r.fy}-${r.ord} ${c}: 세금 ${r.v.tax?.[c]} · 세전 ${r.v.pre?.[c]} · 계속 ${r.v.cont?.[c] ?? "-"} · 순이익 ${r.v.ni?.[c] ?? "-"} (${r.nm.tax})`);
  }
  let sumN = 0, sumOk = 0, colN = 0, colOk = 0; const sumEx: string[] = [], colEx: string[] = [], via: Record<string, number> = {};
  for (const x of res) {
    if (x.q) via[x.q.via] = (via[x.q.via] ?? 0) + 1;
    if (!x.r) continue;
    const list = byCorp.get(x.corp) ?? [], p = r30PrevRep(list, x.r);
    if ((x.r.ord === 2 || x.r.ord === 3) && x.q?.via === "3개월" && p) {
      const a = r30Signed(p, "curYtd").x, b = r30Signed(x.r, "cur").x, t = r30Signed(x.r, "curYtd").x;
      if (a !== null && b !== null && t !== null) { sumN++; if (near(a + b, t)) sumOk++; else if (sumEx.length < 12) sumEx.push(`${x.code} FY${x.p.fy}-${x.r.ord}: 앞 누적 ${a} + 3개월 ${b} ≠ 누적 ${t}`); }
    }
    if (x.r.fy === C.R30_PREV_FY && x.q) {
      const o = list.find((z) => z.fy === C.R30_PREV_FY - 1 && z.ord === x.r!.ord && z.fs === x.r!.fs), oq = o ? r30Quarter(o, r30PrevRep(list, o)) : null;
      if (oq) { colN++; if (near(x.q.ago, oq.now)) colOk++; else if (colEx.length < 12) colEx.push(`${x.code} FY${x.r.fy}-${x.r.ord}: 전년 칸 ${x.q.ago} ≠ 앞 해 보고서 ${oq.now}`); }
    }
  }
  const late = res.filter((x) => x.r && x.r.rcept && (Date.parse(x.r.rcept) - Date.parse(x.p.orig)) / DAY > C.R30_LATE_DAYS).length;
  // 한 분기에 드는 요청 수: 첫 요청에 답이 있으면 1, 두 번째 구분까지 물었으면 2.
  const twice = app.filter((a) => { const g = got.get(keyOf(corpOf.get(a.code) as string, a.p.fy, a.p.ord)); return g && (g.status !== "000" || g.rep.fs !== firstFs(g.rep.corp, a.p)); }).length, perRep = 1 + twice / app.length;
  const est = [...need.values()].length, sampleIn = app.filter((a) => need.has(keyOf(corpOf.get(a.code) as string, a.p.fy, a.p.ord))).length, ofs = [...need.values()].filter((v) => firstFs(v.c.corp, v.p) === "OFS").length, mib = (est * perRow) / MiB, known = ids.ok + ids.flip + ids.bad;
  const T: [string, boolean, string][] = [
    ["T1 상장폐지", deadOk.size / deadAll.size >= K.dead, `${pct(deadOk.size, deadAll.size)} (참고: K200P였던 회사 ${pct([...deadOk].filter((c) => deadK.has(c)).length, deadK.size)})`],
    ["T2 2016 사업연도", y16[0] / y16[1] >= K.fy2016, pct(...y16)],
    ["T3 공개일", withNo.length === reps.length && inList.length / withNo.length >= K.inList && after.length === withNo.length, `접수번호 ${pct(withNo.length, reps.length)} · 목록 일치 ${pct(inList.length, withNo.length)} · 분기 말 뒤 ${pct(after.length, withNo.length)}`],
    ["T4 값", val[0] / val[1] >= K.value, pct(...val)],
    ["T5 항등식", known > 0 && (ids.ok + ids.flip) / known >= K.identity, `${pct(ids.ok + ids.flip, known)} (부호 뒤집음 ${ids.flip}, 맞춰 볼 값 없음 ${ids.na}, 세금 줄 없음 ${ids.diff})`],
    ["T6 3개월 칸", sumN > 0 && sumOk / sumN >= K.threeM, pct(sumOk, sumN)],
    ["T7 전년 칸", colN > 0 && colOk / colN >= K.prevCol, pct(colOk, colN)],
    ["T8 늦은 정정본", late / reps.length <= K.late, pct(late, reps.length)],
    ["T9 예산", (est - sampleIn) * perRep <= C.R30_ROUND_CALL_CAP && mib <= K.maxMib, `필요 보고서 ${est}개(표본에서 받은 것 ${sampleIn}, 별도만 있는 것 ${ofs}) × 보고서당 ${perRep.toFixed(2)}회 = 남은 요청 약 ${Math.ceil((est - sampleIn) * perRep)}건 · 저장 추정 ${mib.toFixed(2)} MiB`],
  ];
  console.log(`\n=== 재점검 표본 판정(통과선: tax-probe.md §2, 사업연도·표본: §4) ===`);
  for (const [n, ok, v] of T) console.log(`${n}: ${v} → ${ok ? "통과" : "미달"}`);
  console.log(`전체: ${T.every((t) => t[1]) ? "통과" : `미달(${T.filter((t) => !t[1]).map((t) => t[0].split(" ")[0]).join("·")})`}`);
  const cnt = (f: (r: R30Rep) => string): string => { const m = new Map<string, number>(); for (const r of reps) { const v = f(r); m.set(v, (m.get(v) ?? 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k} ${v}`).join(" · "); };
  console.log(`\n응답: 000 ${reps.length} · 013 ${[...got.values()].filter((g) => g.status === "013").length} | 연결·별도 ${cnt((r) => r.fs)} | 계산 방법 ${JSON.stringify(via)}`);
  const cell = new Map<string, [number, number, number]>();
  for (const a of app) { const g = got.get(keyOf(corpOf.get(a.code) as string, a.p.fy, a.p.ord)), k = `FY${a.p.fy}-${a.p.ord}`, v = cell.get(k) ?? [0, 0, 0]; v[!g || g.status !== "000" ? 2 : g.rep.fs === "CFS" ? 0 : 1]++; cell.set(k, v); }
  console.log(`분기별 응답(연결/별도/없음): ${[...cell].sort().map(([k, v]) => `${k} ${v.join("/")}`).join(" · ")}`);
  console.log(`세금 줄: ${cnt((r) => r.nm.tax ?? "없음")}\n세전 줄: ${cnt((r) => r.nm.pre ?? "없음")}\n계속영업 줄: ${cnt((r) => r.nm.cont ?? "없음")}\n순이익 줄: ${cnt((r) => r.nm.ni ?? "없음")}`);
  console.log(`값 없는 대상 분기:`);
  for (const x of res.filter((z) => !z.q).slice(0, 40)) console.log(`  ${x.code} FY${x.p.fy}-${x.p.ord} ${x.st} ${x.r ? `${x.r.fs} 세금 ${JSON.stringify(x.r.v.tax ?? null)} 세전 ${JSON.stringify(x.r.v.pre ?? null)} 계속 ${JSON.stringify(x.r.v.cont ?? null)} 순이익 ${JSON.stringify(x.r.v.ni ?? null)} 전기말 자산 ${x.r.v.assets?.prev ?? "-"}` : ""}`);
  for (const [n, l] of [["T3 목록 불일치", withNo.filter((r) => !inList.includes(r)).slice(0, 10).map((r) => `${r.code} FY${r.fy}-${r.ord} 접수 ${r.rcept}`)], ["T5 불일치", badEx], ["T6 불일치", sumEx], ["T7 불일치", colEx]] as [string, string[]][]) if (l.length) console.log(`${n}:\n  ${l.join("\n  ")}`);
}

/** 미달 원인 확인(정보용, 판정에 쓰지 않음, 외부 호출 0): 자료가 없는 회사와, 같은 API로 받아 둔 회차 11 사업보고서로 본 K200P 월말 계산 가능 비율. */
function why(app: { code: string; p: Per; dead: boolean }[], got: Map<string, { rep: R30Rep; status: string }>, corpOf: Map<string, string>, nameOf: Map<string, string>, days: string[], memb: Map<string, string[]>, dec: Set<string>, r11: Row[]): void {
  const st = (a: { code: string; p: Per }): string => got.get(keyOf(corpOf.get(a.code) as string, a.p.fy, a.p.ord))?.status ?? "-";
  console.log(`\n=== 원인 확인(정보용) ===`);
  for (const dead of [true, false]) {
    const codes = [...new Set(app.filter((a) => a.dead === dead).map((a) => a.code))], none = codes.filter((c) => app.filter((a) => a.code === c).every((a) => st(a) !== "000"));
    console.log(`${dead ? "소멸" : "생존"} ${codes.length}개: 자료가 전혀 없는 회사 ${none.length} [${none.map((c) => `${nameOf.get(c)}(${c})`).join(" · ")}]`);
  }
  const part = app.filter((a) => st(a) !== "000"), full = new Set(app.map((a) => a.code).filter((c) => app.filter((a) => a.code === c).every((a) => st(a) !== "000")));
  console.log(`일부 분기만 없는 회사: ${[...new Set(part.map((a) => a.code))].filter((c) => !full.has(c)).map((c) => `${nameOf.get(c)}(${c}) ${part.filter((a) => a.code === c).map((a) => `FY${a.p.fy}-${a.p.ord}`).join(",")}`).join(" · ") || "없음"}`);
  const have = new Map<string, Set<number>>();
  // 회차 11 파일에는 "자료 없음"(013) 자리 표시 행도 있어 답이 있던(000) 행만 센다.
  for (const r of r11) if (str(r.status) === "000") { const c = str(r.stock_code); (have.get(c) ?? have.set(c, new Set()).get(c)!).add(Number(r.bsns_year)); }
  const per = days.filter((d) => d >= "2016-05-31").map((d) => {
    const y = Number(d.slice(0, 4)), fy = Number(d.slice(5, 7)) >= 5 ? y : y - 1, l = memb.get(d) as string[];
    return { d, n: l.filter((c) => dec.has(c) && [fy, fy - 1].some((f) => have.get(c)?.has(f))).length, k: l.length };
  });
  const yr = new Map<string, [number, number]>();
  for (const p of per) { const v = yr.get(p.d.slice(0, 4)) ?? [0, 0]; v[0] += p.n; v[1] += p.k; yr.set(p.d.slice(0, 4), v); }
  console.log(`회차 11 사업보고서 기준 추정(2016-05-31부터 ${per.length}개 월말): 최소 ${Math.min(...per.map((p) => p.n))}종목, 연도별 % ${[...yr].map(([y, [a, b]]) => `${y} ${((a / b) * 100).toFixed(1)}`).join(" · ")}`);
  const ever = [...new Set(days.filter((d) => d >= "2016-05-31").flatMap((d) => memb.get(d) as string[]))], none = ever.filter((c) => !have.has(c));
  console.log(`2016-05 이후 K200P였던 ${ever.length}개 중 사업보고서 자료가 한 번도 없는 회사 ${none.length}: ${none.map((c) => nameOf.get(c) ?? c).join(" · ")}`);
}

/** 수집 뒤 점검 T10·T11(외부 호출 0). */
function check(rows: Row[], days: string[], memb: Map<string, string[]>, corpOf: Map<string, string>, fin: Row[], pre: Row[], ar: Row[]): void {
  const K = C.R30_CRIT, byCorp = new Map<string, R30Rep[]>();
  for (const r of rows) if (str(r.status) === "000" && Number(r.bsns_year) >= C.R30_FIRST_FY && !C.R30_FIN_CODES.has(str(r.stock_code))) { const x = r30FromRow(r); (byCorp.get(x.corp) ?? byCorp.set(x.corp, []).get(x.corp)!).push(x); }
  const { byCode } = buildRp4(fin, pre, ar);
  const spear = (a: number[], b: number[]): number => {
    const rk = (v: number[]): number[] => { const o = v.map((x, i) => [x, i] as const).sort((p, q) => p[0] - q[0]), r = new Array<number>(v.length); for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2; i = j + 1; } return r; };
    const x = rk(a), y = rk(b), mx = x.reduce((p, q) => p + q, 0) / x.length, my = y.reduce((p, q) => p + q, 0) / y.length;
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
    return sxy / Math.sqrt(sxx * syy);
  };
  const OLD = [["OQM1", oqm1At], ["NIG1", nig1At], ["DOI1", doi1At]] as const, corr: Record<string, number[]> = { OQM1: [], NIG1: [], DOI1: [] };
  const per: { d: string; n: number; k: number }[] = [], yr = new Map<string, [number, number]>();
  for (const d of days) {
    const codes = memb.get(d) as string[], v = new Map<string, number>();
    for (const c of codes) { const x = r30At(byCorp.get(corpOf.get(c) ?? "") ?? [], d); if (x !== null) v.set(c, x); }
    per.push({ d, n: v.size, k: codes.length });
    const y = yr.get(d.slice(0, 4)) ?? [0, 0]; y[0] += v.size; y[1] += codes.length; yr.set(d.slice(0, 4), y);
    for (const [id, f] of OLD) {
      const a: number[] = [], b: number[] = [];
      for (const [c, x] of v) { const z = f(byCode.get(c) ?? [], d, 400); if (z !== null) { a.push(x); b.push(z); } }
      if (a.length >= 30) corr[id].push(spear(a, b));
    }
  }
  let s = per.length;
  while (s > 0 && per[s - 1].n / per[s - 1].k >= K.coverage) s--;
  const start = per[s]?.d ?? "없음", minN = Math.min(...per.slice(s).map((p) => p.n));
  console.log(`계산 가능 비율(연도별): ${[...yr].map(([y, [a, b]]) => `${y} ${((a / b) * 100).toFixed(1)}`).join(" · ")}`);
  console.log(`월말별: ${per.map((p) => `${p.d.slice(0, 7)} ${p.n}/${p.k}`).join(" · ")}`);
  console.log(`T10: 60% 이상이 이어지는 첫 월말 ${start}(기준 ${K.startBy} 이전), 그 뒤 최소 종목 수 ${minN}(기준 ${K.minStocks}) → ${start !== "없음" && start <= K.startBy && minN >= K.minStocks ? "통과" : "미달"}`);
  // 기록용: 60%에 못 미친 달(첫 통과 월 뒤)과 다른 해 4월에 값이 없는 이유(판정에 쓰지 않는다)
  const ok0 = per.findIndex((p) => p.n / p.k >= K.coverage);
  for (const p of per.slice(ok0)) if (p.n / p.k < K.coverage || p.d.slice(5, 7) === "04") {
    const why = { "금융사(뺀 종목)": 0, "회사 코드나 자료 없음": 0, "사업보고서 접수번호가 신호일 이후(정정본)": 0, "그 밖에 최신 보고서가 200일 넘게 묵음": 0, "값을 만들 수 없음": 0 };
    for (const c of memb.get(p.d) as string[]) {
      const l = byCorp.get(corpOf.get(c) ?? "") ?? [];
      if (r30At(l, p.d) !== null) continue;
      const seen = l.filter((z) => z.rcept < p.d), top = seen.reduce((a, z) => (z.pend > a ? z.pend : a), ""), y = Number(p.d.slice(0, 4)) - 1;
      if (C.R30_FIN_CODES.has(c)) why["금융사(뺀 종목)"]++;
      else if (!l.length) why["회사 코드나 자료 없음"]++;
      else if ((Date.parse(p.d) - Date.parse(top)) / DAY > C.R30_MAX_AGE_DAYS || !top) why[l.some((z) => z.fy === y && z.ord === 4 && z.rcept >= p.d) ? "사업보고서 접수번호가 신호일 이후(정정본)" : "그 밖에 최신 보고서가 200일 넘게 묵음"]++;
      else why["값을 만들 수 없음"]++;
    }
    console.log(`  값 없음 ${p.d} ${p.k - p.n}종목: ${Object.entries(why).map(([k, v]) => `${k} ${v}`).join(" · ")}`);
  }
  const m = OLD.map(([id]) => ({ id, n: corr[id].length, v: corr[id].reduce((a, b) => a + b, 0) / corr[id].length }));
  console.log(`T11: 월말 순위상관 평균 ${m.map((x) => `${x.id} ${x.v.toFixed(3)}(${x.n}개월)`).join(" · ")} → ${m.every((x) => x.v < K.maxCorr) ? "통과" : "미달"}`);
  console.log(`${storageLine()} | 외부 호출 0 | 연구 DB 쓰기 0`);
}

main().catch((e) => { console.error(e instanceof Error ? e.stack : e); process.exit(1); });
