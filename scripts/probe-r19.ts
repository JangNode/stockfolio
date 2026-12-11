/**
 * [임시 진단 — 병합 금지, 시험 아님] 자동 회차 19 준비: DART 정기보고서 비재무 항목 점검(사용자 승인 2026-12-11). 문서: docs/research/r19-data-probe.md.
 * A 생존 편향(먼저): 2016~ 월말 K200P(PIT)에 든 종목 중 나중에 소멸한 회사가 corp_code 매핑·기존 수집본(회차 9 최대주주·회차 10 소액주주)에 있는지,
 *   OpenDART 고유번호 파일(corpCode.xml, 1회)로 매핑을 보완할 수 있는지, 소멸 회사 표본 10개의 소액주주·최대주주 응답.
 * B 사업연도 2011~2014 응답 여부(소액주주·최대주주). C 연구개발비: 보유 재무제표(회차 11 fs.parquet) 계정 확인 → 단일회사 전체 재무제표 API 표본.
 * D 임원·주요주주 소유상황보고(elestock) 과거 깊이. E 정정 처리(정기공시 목록의 [기재정정]과 기존 수집본 접수번호 대조).
 * DART 호출 500건 이내(연구용 키 DART_API_KEY_3). 저장 없음(Storage·DB 쓰기 0), 응답 요약만 출력, 키 값 출력 없음. 로그인 필요 경로 쓰지 않음.
 */
import AdmZip from "adm-zip";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { decodeTable, downloadBuf } from "@/lib/nBookStore";
import { loadHarness, loadK200P, selectAll, mulberry32, SNAP_END } from "./researchHarness";

const DART = "https://opendart.fss.or.kr/api";
const CAP = 500;
let calls = 0;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const trunc = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n)}…` : s);
const key = (): string => { const k = process.env.DART_API_KEY_3 ?? ""; if (!k) throw new Error("DART_API_KEY_3 없음"); return k; };
async function dart(path: string): Promise<{ status: string; message: string; list: Record<string, unknown>[] } | null> {
  if (calls >= CAP) throw new Error(`점검 호출 상한 ${CAP} 도달`);
  calls++;
  try { const r = await fetch(`${DART}/${path}${path.includes("?") ? "&" : "?"}crtfc_key=${key()}`); const j = (await r.json()) as { status?: string; message?: string; list?: Record<string, unknown>[] }; await sleep(250); return { status: j.status ?? "?", message: j.message ?? "", list: j.list ?? [] }; }
  catch (e) { console.log(`  오류 ${trunc((e as Error).message.split(key()).join("***"), 200)}`); return null; }
}
const rcDate = (r: Record<string, unknown>): string => String(r.rcept_no ?? "").slice(0, 8);

async function followUp(): Promise<void> {
  const corpRows = await selectAll<Record<string, unknown>>("dart_corp_codes", (f, t) => supabaseAdmin.from("dart_corp_codes").select("stock_code, corp_code").range(f, t));
  const corpOf = new Map(corpRows.map((r) => [String(r.stock_code), String(r.corp_code)]));
  console.log(`\n=== D2. elestock 접수일(접수번호 앞 8자리) ===`);
  for (const code of ["005930", "000660", "051910"]) { const j = await dart(`elestock.json?corp_code=${corpOf.get(code)}`); const ds = (j?.list ?? []).map(rcDate).filter((x) => /^\d{8}$/.test(x)).sort(); console.log(`  ${code}: ${j?.status} ${j?.list.length ?? 0}건, 접수 ${ds[0] ?? "-"}~${ds[ds.length - 1] ?? "-"} | 칸 ${Object.keys(j?.list[0] ?? {}).join(",")}`); }
  console.log(`\n=== B2. 사업연도 2013 ===`);
  for (const code of ["005930", "051910"]) for (const api of ["mrhlSttus", "hyslrSttus"]) { const j = await dart(`${api}.json?corp_code=${corpOf.get(code)}&bsns_year=2013&reprt_code=11011`); console.log(`  ${code} FY2013 ${api}: ${j?.status} ${j?.list.length ?? 0}행${j?.list.length ? ` 접수 ${rcDate(j.list[0])}` : ""}`); }
  console.log(`\n=== G. 보유 소액주주 수집본(회차 10) 사업연도별 칸 채움 ===`);
  const b = await downloadBuf("research/r10/mrhl.parquet"), rows = b ? ((await decodeTable(b)) as Record<string, unknown>[]) : [];
  const num = (v: unknown): boolean => Number.isFinite(Number(String(v ?? "").split(",").join("").replace("%", ""))) && String(v ?? "").trim() !== "" && String(v ?? "").trim() !== "-";
  const by = new Map<string, number[]>();
  for (const r of rows) { if (String(r.status) !== "000") continue; const y = String(r.bsns_year), e = by.get(y) ?? [0, 0, 0, 0]; e[0]++; if (num(r.shrholdr_co)) e[1]++; if (num(r.shrholdr_tot_co)) e[2]++; if (num(r.hold_stock_rate)) e[3]++; by.set(y, e); }
  console.log(`  | 사업연도 | 행 | 소액주주 수 숫자 | 총 주주 수 숫자 | 소액 지분율 숫자 |`);
  for (const [y, e] of [...by].sort()) console.log(`  | ${y} | ${e[0]} | ${e[1]} | ${e[2]} | ${e[3]} |`);
  console.log(`\nDART 호출 ${calls}건 | 저장 없음, 키 값 출력 없음`);
}
async function main(): Promise<void> {
  if (process.env.R19_ONLY === "F2") { await followUp(); return; }
  if (!SNAP_END || process.env.PARQUET_CACHE_FROZEN !== "1") throw new Error("고정 스냅샷 모드가 아니면 실행하지 않는다");
  const h = await loadHarness(), { kAt } = await loadK200P(h);
  const univ = new Set<string>(); for (const d of h.monthEnds) if (d >= "2016-01-01") for (const s of kAt(d)) univ.add(s.code);
  const gone = [...univ].filter((c) => (h.byCode.get(c)?.last ?? "") < h.dataEnd).sort();
  const corpRows = await selectAll<Record<string, unknown>>("dart_corp_codes", (f, t) => supabaseAdmin.from("dart_corp_codes").select("stock_code, corp_code, corp_name").range(f, t));
  const corpOf = new Map(corpRows.map((r) => [String(r.stock_code), String(r.corp_code)]));
  console.log(`\n=== A. 생존 편향 === 2016-01~ 월말 K200P 종목 ${univ.size}개, 그중 가격 자료가 ${h.dataEnd} 전에 끝난(소멸) 종목 ${gone.length}개`);
  console.log(`  dart_corp_codes 매핑: 생존 ${[...univ].filter((c) => !gone.includes(c) && corpOf.has(c)).length}/${univ.size - gone.length} · 소멸 ${gone.filter((c) => corpOf.has(c)).length}/${gone.length}`);
  const rd = async (p: string): Promise<Record<string, unknown>[]> => { const b = await downloadBuf(p); return b ? ((await decodeTable(b)) as Record<string, unknown>[]) : []; };
  const major = await rd("research/r9/major.parquet"), mrhl = await rd("research/r10/mrhl.parquet");
  const has = (rows: Record<string, unknown>[]): Set<string> => new Set(rows.filter((r) => String(r.status) === "000").map((r) => String(r.stock_code)));
  const hm = has(major), hr = has(mrhl);
  console.log(`  기존 수집본(status 000 행 있는 종목): 최대주주 ${hm.size}(소멸 ${gone.filter((c) => hm.has(c)).length}/${gone.length}) · 소액주주 ${hr.size}(소멸 ${gone.filter((c) => hr.has(c)).length}/${gone.length})`);
  // 고유번호 파일(1회)로 소멸 회사 매핑 보완
  calls++;
  const zr = await fetch(`${DART}/corpCode.xml?crtfc_key=${key()}`), zb = Buffer.from(await zr.arrayBuffer());
  let xml = ""; try { const z = new AdmZip(zb); for (const e of z.getEntries()) xml += e.getData().toString("utf-8"); } catch { console.log(`  corpCode.xml zip 아님: ${trunc(zb.toString("utf-8"), 200)}`); }
  const xmap = new Map<string, { corp: string; name: string; mod: string }>(), blank: { corp: string; name: string }[] = [];
  for (const m of xml.matchAll(/<list>\s*<corp_code>(\d+)<\/corp_code>\s*<corp_name>([^<]*)<\/corp_name>\s*(?:<corp_eng_name>[^<]*<\/corp_eng_name>\s*)?<stock_code>([^<]*)<\/stock_code>\s*<modify_date>(\d*)<\/modify_date>/g)) { const sc = m[3].trim(); if (sc) xmap.set(sc, { corp: m[1], name: m[2], mod: m[4] }); else blank.push({ corp: m[1], name: m[2] }); }
  const goneX = gone.filter((c) => xmap.has(c));
  console.log(`  corpCode.xml: 종목코드 있는 회사 ${xmap.size} · 종목코드 빈 회사 ${blank.length} | 소멸 ${gone.length}개 중 종목코드로 찾음 ${goneX.length} (예: ${goneX.slice(0, 6).map((c) => `${c}→${xmap.get(c)?.corp} ${xmap.get(c)?.name}`).join(", ")}) | 못 찾음 ${gone.length - goneX.length} (예: ${gone.filter((c) => !xmap.has(c)).slice(0, 8).join(",")})`);
  // 소멸 표본 10개: 고유번호 확보된 것 중 무작위
  const rng = mulberry32(20261211), cand = gone.filter((c) => corpOf.has(c) || xmap.has(c)), smp: string[] = [];
  while (smp.length < Math.min(10, cand.length)) { const c = cand[Math.floor(rng() * cand.length)]; if (!smp.includes(c)) smp.push(c); }
  console.log(`  소멸 표본 10개(고유번호 확보 ${cand.length}개 중 무작위, 시드 20261211):`);
  for (const code of smp) {
    const corp = corpOf.get(code) ?? xmap.get(code)?.corp as string, last = h.byCode.get(code)?.last ?? "", fy = Number(last.slice(0, 4)) - 1;
    const out: string[] = [];
    for (const [api, rc] of [["mrhlSttus", "11011"], ["hyslrSttus", "11011"], ["hyslrSttus", "11012"]] as const) {
      const fyx = api === "hyslrSttus" && rc === "11012" ? fy + 1 : fy;
      const j = await dart(`${api}.json?corp_code=${corp}&bsns_year=${fyx}&reprt_code=${rc}`);
      out.push(`${api === "mrhlSttus" ? "소액" : "최대"}${rc === "11012" ? "(반기)" : ""} FY${fyx} ${j?.status ?? "오류"} ${j?.list.length ?? 0}행${j?.list.length ? ` 접수 ${rcDate(j.list[0])}` : ""}`);
    }
    console.log(`    ${code}(가격 끝 ${last}, 매핑 ${corpOf.has(code) ? "DB" : "xml"}, 기존 수집본 최대 ${hm.has(code) ? "O" : "X"}·소액 ${hr.has(code) ? "O" : "X"}): ${out.join(" | ")}`);
  }
  console.log(`\n=== B. 사업연도 2011~2014 ===`);
  for (const corp of [corpOf.get("005930"), corpOf.get("051910")]) for (const fy of [2012, 2014]) for (const api of ["mrhlSttus", "hyslrSttus"]) { const j = await dart(`${api}.json?corp_code=${corp}&bsns_year=${fy}&reprt_code=11011`); console.log(`  ${corp} FY${fy} ${api}: ${j?.status} ${j?.message} ${j?.list.length ?? 0}행`); }
  { const j = await dart(`mrhlSttus.json?corp_code=${corpOf.get("005930")}&bsns_year=2020&reprt_code=11011`); console.log(`  소액주주 칸(005930 FY2020): ${trunc(JSON.stringify(j?.list[0] ?? {}), 600)}`); }
  console.log(`\n=== C. 연구개발비 ===`);
  const fs = await rd("research/r11/fs.parquet");
  const rnd = fs.filter((r) => /연구|개발/.test(String(r.account_nm ?? "")));
  console.log(`  보유 재무제표(회차 11 fs.parquet ${fs.length}행, 필요 계정만 저장): 연구·개발 이름 계정 ${rnd.length}행 | 보유 R 재무(fin.parquet)는 매출·영업이익·순이익·자산·자본만 — 연구개발비 없음`);
  const fixed = ["005930", "000660", "207940", "035420", "005380", "051910", "068270", "000270"], rest = [...univ].filter((c) => !gone.includes(c) && !fixed.includes(c) && corpOf.has(c));
  const sm = [...fixed]; while (sm.length < 12) { const c = rest[Math.floor(rng() * rest.length)]; if (!sm.includes(c)) sm.push(c); }
  let withR = 0, tot = 0;
  for (const code of sm) for (const fy of [2016, 2023]) {
    let j = await dart(`fnlttSinglAcntAll.json?corp_code=${corpOf.get(code)}&bsns_year=${fy}&reprt_code=11011&fs_div=CFS`);
    if (j && j.status === "013") j = await dart(`fnlttSinglAcntAll.json?corp_code=${corpOf.get(code)}&bsns_year=${fy}&reprt_code=11011&fs_div=OFS`);
    if (!j || j.status !== "000") { console.log(`  ${code} FY${fy}: ${j?.status ?? "오류"}`); continue; }
    tot++;
    const hit = j.list.filter((r) => /연구|개발/.test(String(r.account_nm ?? "")));
    if (hit.length) withR++;
    console.log(`  ${code} FY${fy}: ${j.list.length}행, 연구·개발 계정 ${hit.length}개 ${hit.slice(0, 3).map((r) => `[${r.sj_div}] ${r.account_nm}=${r.thstrm_amount}`).join(" · ")}`);
  }
  console.log(`  표본 보고서 ${tot}개 중 연구·개발 계정 있는 보고서 ${withR}개`);
  console.log(`\n=== D. 임원·주요주주 소유상황보고(elestock) 과거 깊이 ===`);
  for (const code of ["005930", "000660", "035420", "051910", ...smp.slice(0, 2)]) {
    const corp = corpOf.get(code) ?? xmap.get(code)?.corp; if (!corp) continue;
    const j = await dart(`elestock.json?corp_code=${corp}`);
    const ds = (j?.list ?? []).map((r) => String(r.rcept_dt ?? "")).filter((x) => /^\d{8}$/.test(x)).sort();
    console.log(`  ${code}: ${j?.status} ${j?.list.length ?? 0}건, 접수일 ${ds[0] ?? "-"}~${ds[ds.length - 1] ?? "-"}`);
  }
  console.log(`\n=== E. 정정 처리 ===`);
  for (const code of ["005930", "035420", "051910"]) {
    const corp = corpOf.get(code) as string;
    const j = await dart(`list.json?corp_code=${corp}&bgn_de=20160101&end_de=20261031&pblntf_ty=A&page_count=100`);
    const lst = j?.list ?? [], cor = lst.filter((r) => /정정/.test(String(r.report_nm ?? "")));
    const mine = new Set([...major, ...mrhl].filter((r) => String(r.stock_code) === code).map((r) => String(r.rcept_no ?? "")));
    const corHit = cor.filter((r) => mine.has(String(r.rcept_no)));
    console.log(`  ${code}: 정기공시 ${lst.length}건(쪽 1) 중 정정 ${cor.length}건(예: ${cor.slice(0, 3).map((r) => `${r.rcept_dt} ${trunc(String(r.report_nm), 40)}`).join(" · ")}) | 기존 수집본 접수번호 ${mine.size}개 중 정정 보고서 번호 ${corHit.length}개`);
  }
  console.log(`\n=== F. 본 수집 호출 수 추정 ===`);
  console.log(`  대상(2016~ K200P) ${univ.size}개사, 사업연도 2015~2025(11년). 기존 수집본(386개사)에 없는 회사 ${[...univ].filter((c) => !hm.has(c)).length}개.`);
  console.log(`  소액주주(사업 1) + 최대주주(반기·사업 2) 추가 수집 ≈ (없는 회사 수) × 11 × 3 · 연구개발비 ≈ 대상 × 11(사업보고서 1) · elestock ≈ 대상 × 1. 키 하루 16,000(한도 20,000의 80%)`);
  console.log(`\nDART 호출 ${calls}건(상한 ${CAP}) | 저장 없음, 연구 DB 쓰기 0, 키 값 출력 없음`);
}
main().catch((e) => { console.error(String((e as Error).message ?? e).split(process.env.DART_API_KEY_3 ?? "@@").join("***")); process.exit(1); });
