/**
 * [임시 연구 — 병합 금지] DART 정정본 영향 확인(PROTOCOL §9-9 2항, 시험 아님). 문서: docs/research/dart-amendment-impact.md.
 * 1단계(외부 호출 0): 연구에 쓴 DART 수집본의 접수번호를 정기공시 목록(filings.parquet)과 대조해 "저장한 판본 뒤에 같은 기간의 정정 접수가 있는 행"을 센다.
 * 2단계: 고정 시드 표본 200건(자료마다 절반은 위 위험 행, 절반은 무작위)을 실제 접수 이력(list.json)과 대조하고,
 *        저장 판본보다 늦은 접수가 있으면 저장 판본의 원문(fnlttXbrl·document.xml)에 저장 값이 있는지 확인한다.
 * 판정(결과 보기 전 고정): 저장 값이 저장 판본 원문에 없고 더 늦은 접수본 원문에 있으면 "정정값 섞임".
 * DART_API_KEY_3만, 요청 간격 2초, 총 500건 이내, 접속 실패 3회 연속이면 중단. 저장·DB 쓰기 0, 키 값 출력 없음.
 */
import AdmZip from "adm-zip";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { decodeTable, downloadBuf } from "@/lib/nBookStore";
import { selectAll } from "./researchHarness";

const DART = "https://opendart.fss.or.kr/api";
const CAP = 500, GAP_MS = 2000, SEED = 20261222;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
type Raw = Record<string, unknown>;
const str = (v: unknown): string => String(v ?? "").trim();

interface Filing { corp: string; no: string; dt: string; nm: string }
/** 정정 머리말([기재정정] 등)과 공백을 지운 보고서명 = 같은 기간의 원본·정정 짝. */
const periodKey = (nm: string): string => nm.replace(/\[[^\]]*\]/g, "").replace(/\s+/g, "");
const later = (a: Filing, b: Filing): boolean => a.no > b.no;

interface Rec { ds: string; corp: string; code: string; fy: string; no: string; vals: string[]; risk: boolean }

/** 자료 정의: 경로(또는 DB 표)와 원문 대조에 쓸 값 칸. */
const FILES: [string, string, string[]][] = [
  ["fin", "research/r_allcap/fin.parquet", ["assets_c", "liab_c", "eq_c", "rev_c", "rev_a", "oi_c", "oi_a", "ni_c"]],
  ["dividend", "research/dividend/dividend.parquet", ["dps_common_raw", "dps_rows"]],
  ["r9_treasury", "research/r9/treasury.parquet", ["bsis_qy", "change_qy_acqs", "change_qy_dsps", "change_qy_incnr", "trmend_qy"]],
  ["r9_major", "research/r9/major.parquet", ["bsis_posesn_stock_co", "trmend_posesn_stock_co"]],
  ["r9_emp", "research/r9/emp.parquet", ["sm", "rgllbr_co"]],
  ["r10_mrhl", "research/r10/mrhl.parquet", ["shrholdr_co", "hold_stock_co", "stock_tot_co"]],
  ["r10_emp", "research/r10/emp.parquet", ["sm", "fyer_salary_totamt", "jan_salary_am"]],
  ["r10_bond", "research/r10/bond.parquet", ["sm", "remndr_exprtn1", "yy1_below"]],
  ["r11_fs", "research/r11/fs.parquet", ["thstrm_amount", "amount", "value", "gp", "inv", "sga", "assets"]],
  ["r19_acnt", "research/r19/acnt.parquet", ["thstrm_amount"]],
  ["r19_mrhl_early", "research/r19/mrhl_early.parquet", ["shrholdr_co", "hold_stock_co", "stock_tot_co"]],
  ["r19_emp_early", "research/r19/emp_early.parquet", ["sm", "fyer_salary_totamt"]],
];
const TARGET: Record<string, number> = { fin: 40, stock_annual: 10, dart_quarterly: 10, dividend: 30, r9_treasury: 15, r9_major: 15, r9_emp: 10, r10_mrhl: 10, r10_emp: 5, r10_bond: 10, r11_fs: 25, r19_acnt: 10, r19_mrhl_early: 5, r19_emp_early: 5 };

/** 저장 값에서 원문 검색에 쓸 숫자(절댓값 1,000 이상만 — 작은 수는 어디에나 있어 구별이 안 된다). */
function numsOf(col: string, v: unknown): string[] {
  const s = str(v);
  if (!s) return [];
  const toks = col === "dps_rows" ? s.split(";").flatMap((x) => x.split("|").slice(1)) : [s];
  return toks.map((t) => Number(t.replace(/,/g, ""))).filter((x) => Number.isFinite(x) && Math.abs(x) >= 1000).map((x) => String(Math.round(Math.abs(x))));
}

let calls = 0, netFail = 0, last = 0;
async function call(path: string, params: string): Promise<Buffer | null> {
  for (let a = 1; a <= 2; a++) {
    if (calls >= CAP) throw new Error(`호출 상한 ${CAP}`);
    const wait = last + GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now(); calls++;
    try {
      const r = await fetch(`${DART}/${path}?crtfc_key=${process.env.DART_API_KEY_3}&${params}`, { signal: AbortSignal.timeout(60_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const b = Buffer.from(await r.arrayBuffer());
      netFail = 0;
      return b;
    } catch (e) {
      console.log(`  (요청 실패 ${path} ${a}회: ${(e as Error).name} ${(e as Error).message.replace(/crtfc_key=[^&\s"]*/g, "***").slice(0, 80)})`);
      if (++netFail >= 3) throw new Error("DART 접속 실패 3회 연속 — 중단");
    }
  }
  return null;
}

const listCache = new Map<string, Filing[] | null>();
async function listOf(corp: string): Promise<Filing[] | null> {
  const hit = listCache.get(corp);
  if (hit !== undefined) return hit;
  const out: Filing[] = [];
  let total = 1, ok = true;
  for (let p = 1; p <= total; p++) {
    const b = await call("list.json", `corp_code=${corp}&bgn_de=20100101&end_de=20261222&pblntf_ty=A&page_no=${p}&page_count=100`);
    if (!b) { ok = false; break; }
    const j = JSON.parse(b.toString("utf-8")) as { status?: string; total_page?: number; list?: Record<string, string>[] };
    if (j.status === "013") break;
    if (j.status !== "000") { console.log(`  [경고] list ${corp} status ${j.status}`); ok = false; break; }
    total = Number(j.total_page ?? 1);
    for (const r of j.list ?? []) out.push({ corp, no: str(r.rcept_no), dt: str(r.rcept_dt), nm: str(r.report_nm) });
  }
  listCache.set(corp, ok ? out : null);
  return ok ? out : null;
}

function decodeText(b: Buffer): string {
  const u = b.toString("utf-8");
  return (u.match(/�/g)?.length ?? 0) > 20 ? new TextDecoder("euc-kr").decode(b) : u;
}
/** 접수본 원문의 숫자 집합. kind=xbrl: 인스턴스 값(원 단위), kind=doc: 문서 안의 콤마 숫자. null = 파일 없음. */
const docCache = new Map<string, Set<string> | null>();
async function numbersIn(kind: "xbrl" | "doc", no: string, reprt: string): Promise<Set<string> | null> {
  const key = `${kind}|${no}`;
  const hit = docCache.get(key);
  if (hit !== undefined) return hit;
  const b = await call(kind === "xbrl" ? "fnlttXbrl.xml" : "document.xml", kind === "xbrl" ? `rcept_no=${no}&reprt_code=${reprt}` : `rcept_no=${no}`);
  let out: Set<string> | null = null;
  if (b && b.subarray(0, 2).toString("latin1") === "PK") {
    out = new Set();
    for (const e of new AdmZip(b).getEntries()) {
      if (kind === "xbrl" && !/\.xbrl$/i.test(e.entryName)) continue;
      const t = decodeText(e.getData());
      if (kind === "xbrl") for (const m of t.matchAll(/>\s*-?(\d{4,})(?:\.\d+)?\s*</g)) out.add(m[1]);
      else for (const m of t.matchAll(/\d{1,3}(?:,\d{3})+|\d{4,}/g)) out.add(m[0].replace(/,/g, ""));
    }
    if (!out.size) out = null;
  } else if (b) console.log(`  (${kind} ${no}: 파일 없음 ${b.toString("utf-8").match(/<status>(\d+)<\/status>/)?.[1] ?? "?"})`);
  docCache.set(key, out);
  return out;
}
/** 값이 원문에 있는가: 원 단위 그대로, 문서는 천원·백만원 단위(반올림·버림)도 본다. */
function has(set: Set<string>, v: string, kind: "xbrl" | "doc"): boolean {
  if (set.has(v)) return true;
  if (kind === "xbrl") return false;
  const x = Number(v);
  return [1e3, 1e6].some((u) => [Math.round(x / u), Math.floor(x / u)].some((y) => y >= 1000 && set.has(String(y))));
}

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function pick<T>(xs: T[], n: number, r: () => number): T[] {
  const a = xs.slice();
  for (let i = 0; i < Math.min(n, a.length); i++) { const j = i + Math.floor(r() * (a.length - i)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}

async function main(): Promise<void> {
  if (!process.env.DART_API_KEY_3) throw new Error("DART_API_KEY_3 없음");
  console.log(`DART 정정본 영향 확인 ${new Date().toISOString()}`);
  const rd = async (p: string): Promise<Raw[] | null> => { const b = await downloadBuf(p); return b ? ((await decodeTable(b)) as Raw[]) : null; };
  const fil = await rd("research/r_allcap/filings.parquet");
  if (!fil) throw new Error("filings.parquet 없음");
  const filings: Filing[] = fil.map((r) => ({ corp: str(r.corp_code), no: str(r.rcept_no), dt: str(r.rcept_dt), nm: str(r.report_nm) }));
  const byNo = new Map(filings.map((f) => [f.no, f]));
  const byPeriod = new Map<string, Filing[]>();
  for (const f of filings) { const k = `${f.corp}|${periodKey(f.nm)}`; (byPeriod.get(k) ?? byPeriod.set(k, []).get(k)!).push(f); }

  const data = new Map<string, Rec[]>();
  const add = (ds: string, rows: Raw[], cols: string[]): void => {
    const m = new Map<string, Rec>();
    for (const r of rows) {
      const no = str(r.rcept_no), corp = str(r.corp_code);
      if (!/^\d{14}$/.test(no) || !corp) continue;
      let x = m.get(no);
      if (!x) { x = { ds, corp, code: str(r.stock_code), fy: str(r.bsns_year ?? r.fiscal_year), no, vals: [], risk: false }; m.set(no, x); }
      for (const c of cols) for (const v of numsOf(c, r[c])) if (x.vals.length < 40 && !x.vals.includes(v)) x.vals.push(v);
    }
    data.set(ds, [...m.values()]);
  };
  for (const [ds, path, cols] of FILES) {
    const rows = await rd(path);
    if (!rows) { console.log(`${ds}: 파일 없음 ${path}`); continue; }
    console.log(`${ds}: ${rows.length}행, 칸 ${Object.keys(rows[0] ?? {}).join(",")}`);
    const use = ds === "r11_fs" ? Object.keys(rows[0] ?? {}).filter((c) => !/corp_code|stock_code|bsns_year|rcept|reprt|status|fs_div|stlm/.test(c)) : cols;
    add(ds, rows, use);
  }
  const ann = await selectAll<Raw>("stock_annual_fundamentals", (f, t) => supabaseAdmin.from("stock_annual_fundamentals").select("corp_code, stock_code, fiscal_year, rcept_no, net_income_parent, equity_parent").order("stock_code").order("fiscal_year").range(f, t));
  const fill = await selectAll<Raw>("stock_annual_fundamentals_fill", (f, t) => supabaseAdmin.from("stock_annual_fundamentals_fill").select("corp_code, stock_code, fiscal_year, rcept_no, net_income_parent, equity_parent").eq("status", "ok").order("stock_code").order("fiscal_year").range(f, t));
  add("stock_annual", [...ann, ...fill], ["net_income_parent", "equity_parent"]);
  const qs = await selectAll<Raw>("dart_quarterly_fundamentals", (f, t) => supabaseAdmin.from("dart_quarterly_fundamentals").select("corp_code, stock_code, fiscal_year, quarter, rcept_no, ni_parent_cum, equity_parent, revenue_q, op_income_q").eq("status", "ok").eq("source", "singl").order("stock_code").order("fiscal_year").order("quarter").range(f, t));
  add("dart_quarterly", qs, ["ni_parent_cum", "equity_parent", "revenue_q", "op_income_q"]);

  console.log("\n=== 1단계: 저장 판본과 정기공시 목록 대조(전수, 외부 호출 0) ===");
  console.log("| 자료 | 접수본 수 | 목록에 있음 | 원본·뒤 접수 없음 | 저장=정정본(마지막) | 저장 뒤에 같은 기간 접수 있음 | 목록에 없음 |\n|---|---|---|---|---|---|---|");
  for (const [ds, recs] of data) {
    let inList = 0, clean = 0, corrLast = 0, risk = 0;
    for (const x of recs) {
      const f = byNo.get(x.no);
      if (!f) continue;
      inList++;
      x.risk = (byPeriod.get(`${f.corp}|${periodKey(f.nm)}`) ?? []).some((g) => later(g, f));
      if (x.risk) risk++; else if (/정정/.test(f.nm)) corrLast++; else clean++;
    }
    console.log(`| ${ds} | ${recs.length} | ${inList} | ${clean} | ${corrLast} | ${risk} | ${recs.length - inList} |`);
  }

  console.log(`\n=== 2단계: 표본(시드 ${SEED}) ===`);
  const rand = rng(SEED);
  const sample: (Rec & { stratum: string })[] = [];
  for (const [ds, recs] of data) {
    const n = TARGET[ds] ?? 0;
    const riskPick = pick(recs.filter((x) => x.risk && x.vals.length), Math.floor(n / 2), rand);
    const chosen = new Set(riskPick.map((x) => x.no));
    const rest = pick(recs.filter((x) => !chosen.has(x.no)), n - riskPick.length, rand);
    sample.push(...riskPick.map((x) => ({ ...x, stratum: "위험" })), ...rest.map((x) => ({ ...x, stratum: "무작위" })));
  }
  console.log(`표본 ${sample.length}건: ${[...data.keys()].map((d) => `${d} ${sample.filter((x) => x.ds === d).length}(위험 ${sample.filter((x) => x.ds === d && x.stratum === "위험").length})`).join(" · ")}`);

  const verdicts: { ds: string; stratum: string; v: string }[] = [];
  const REPRT = (nm: string): string => (/사업보고서/.test(nm) ? "11011" : /반기/.test(nm) ? "11012" : /\.03\)/.test(nm) ? "11013" : "11014");
  for (const x of sample) {
    const rec = (v: string, note = ""): void => { verdicts.push({ ds: x.ds, stratum: x.stratum, v }); if (v !== "마지막 판본" || note) console.log(`  ${x.ds} ${x.stratum} ${x.code} FY${x.fy} ${x.no}: ${v}${note ? ` — ${note}` : ""}`); };
    let list: Filing[] | null;
    try { list = await listOf(x.corp); } catch (e) { console.log(`중단: ${(e as Error).message}`); break; }
    if (!list) { rec("확인 못 함(목록)"); continue; }
    const f = list.find((g) => g.no === x.no);
    if (!f) { rec("확인 못 함(목록에 접수번호 없음)"); continue; }
    const same = list.filter((g) => periodKey(g.nm) === periodKey(f.nm)).sort((a, b) => (a.no < b.no ? -1 : 1));
    const after = same.filter((g) => later(g, f));
    if (!after.length) { rec("마지막 판본", /정정/.test(f.nm) ? `저장 = 정정본 ${f.dt}(원본 ${same[0].dt}) → 정정 접수일부터 사용` : ""); continue; }
    if (!x.vals.length) { rec("뒤 정정 있음·대조할 값 없음"); continue; }
    try {
      const fin = ["fin", "r11_fs", "stock_annual", "dart_quarterly", "r19_acnt"].includes(x.ds);
      let kind: "xbrl" | "doc" = fin ? "xbrl" : "doc";
      let mine = await numbersIn(kind, x.no, REPRT(f.nm));
      if (!mine && kind === "xbrl") { kind = "doc"; mine = await numbersIn(kind, x.no, REPRT(f.nm)); }
      if (!mine) { rec("뒤 정정 있음·원문 없음"); continue; }
      const miss = x.vals.filter((v) => !has(mine!, v, kind));
      if (!miss.length) { rec("뒤 정정 있음·저장 값이 저장 판본 원문에 있음", `${kind} 값 ${x.vals.length}/${x.vals.length}, 뒤 접수 ${after.map((g) => g.dt).join(",")}`); continue; }
      const lastF = after[after.length - 1];
      const other = await numbersIn(kind, lastF.no, REPRT(lastF.nm));
      const inLater = other ? miss.filter((v) => has(other, v, kind)) : [];
      rec(inLater.length ? "정정값 섞임" : "원문 대조 불가(값이 양쪽 원문에 없음)", `${kind} 저장 판본에 없는 값 ${miss.length}/${x.vals.length}(${miss.slice(0, 3).join(",")}), 뒤 접수본에 있는 값 ${inLater.length}(${inLater.slice(0, 3).join(",")}), 저장 접수 ${f.dt} 뒤 접수 ${after.map((g) => g.dt).join(",")}`);
    } catch (e) { console.log(`중단: ${(e as Error).message}`); break; }
  }

  console.log(`\n=== 요약: 확인 ${verdicts.length}/${sample.length}건, DART 호출 ${calls}건 ===`);
  const kinds = [...new Set(verdicts.map((v) => v.v))];
  console.log(`| 자료 | ${kinds.join(" | ")} |\n|---|${kinds.map(() => "---").join("|")}|`);
  for (const d of data.keys()) console.log(`| ${d} | ${kinds.map((k) => verdicts.filter((v) => v.ds === d && v.v === k).length).join(" | ")} |`);
}

main().catch((e) => { console.error((e as Error).message); process.exit(1); });
