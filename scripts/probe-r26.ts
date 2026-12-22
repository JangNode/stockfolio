/**
 * [임시 연구 — 병합 금지] 자율 회차 1: DART 타법인 출자 현황(otrCprInvstmntSttus) 표본 점검(PROTOCOL §9-8, 판정 기준 docs/research/dart-stake-probe.md, 결과 보기 전 고정).
 * 호출: DART_API_KEY_3 500건 이내, KRX Open API 종목명 4건. 저장 없음, DB 쓰기 0, 키 값 출력 없음.
 */
import AdmZip from "adm-zip";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { MM_KRX_BASE_URL, MM_ENDPOINTS } from "@/lib/marketMembershipConfig";
import { normStakeName } from "@/lib/stakeNames";
import { loadHarness, loadK200P, selectAll, SNAP_END } from "./researchHarness";

const DART = "https://opendart.fss.or.kr/api";
const CAP = 500;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
let calls = 0, krxCalls = 0;

async function page(url: string): Promise<void> {
  try {
    const r = await fetch(url, { headers: { "User-Agent": "research-probe" }, signal: AbortSignal.timeout(30_000) });
    const t = (await r.text()).replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
    console.log(`=== ${url} → HTTP ${r.status}, 본문 ${t.length}자 ===`);
    if (url.endsWith("terms.do")) { const i = t.indexOf("제1조"); console.log(t.slice(Math.max(0, i), Math.max(0, i) + 8500)); return; }
    const hits = [...t.matchAll(/(자동|수집|크롤|스크래|Open ?API|오픈 ?API|제공받은|재배포|2만|20,000|일일)/g)].map((m) => m.index ?? 0);
    let last = -500, shown = 0;
    for (const i of hits) { if (i - last < 300 || shown >= 8) continue; console.log(`  …${t.slice(Math.max(0, i - 120), i + 220)}…`); last = i; shown++; }
    if (!hits.length) console.log(`  ${t.slice(0, 600)}`);
  } catch (e) { console.log(`=== ${url} → 실패: ${(e as Error).message}`); }
}

interface Row { [k: string]: string }
async function dart(corp: string, fy: number, rc: string): Promise<{ status: string; list: Row[] }> {
  for (let a = 1; ; a++) {
    if (calls >= CAP) throw new Error("표본 호출 상한");
    calls++;
    try {
      const r = await fetch(`${DART}/otrCprInvstmntSttus.json?crtfc_key=${process.env.DART_API_KEY_3}&corp_code=${corp}&bsns_year=${fy}&reprt_code=${rc}`, { signal: AbortSignal.timeout(30_000) });
      const j = (await r.json()) as { status?: string; list?: Row[] };
      await sleep(150);
      return { status: j.status ?? "?", list: j.list ?? [] };
    } catch (e) {
      console.log(`  (요청 실패 ${corp} ${fy} ${rc} ${a}회: ${(e as Error).name})`);
      if (a >= 3) throw new Error(`DART 요청 3회 실패: ${(e as Error).name}`);
      await sleep(2000);
    }
  }
}
const isItem = (r: Row): boolean => { const n = String(r.inv_prm ?? "").trim(); return n !== "" && n !== "-" && !/^(합\s*계|소\s*계|계)$/.test(n); };
const isNum = (v: unknown): boolean => { const s = String(v ?? "").replace(/[,%\s]/g, ""); return s !== "" && s !== "-" && Number.isFinite(Number(s)); };

async function main(): Promise<void> {
  if (!SNAP_END) throw new Error("고정 스냅샷 모드 필요");
  if (!process.env.DART_API_KEY_3) throw new Error("DART_API_KEY_3 없음");
  console.log(`타법인 출자 표본 점검 ${new Date().toISOString()}`);
  const pairsOnly = process.env.R26_PART === "pairs";
  for (const u of pairsOnly ? [] : ["https://opendart.fss.or.kr/intro/terms.do", "https://opendart.fss.or.kr/robots.txt", "https://opendart.fss.or.kr/intro/main.do", "https://opendart.fss.or.kr/guide/detail.do?apiGrpCd=DS002&apiId=2019015"]) await page(u);

  const h = await loadHarness(), { kAt } = await loadK200P(h);
  const univ = new Set<string>(); for (const d of h.monthEnds) if (d >= "2015-01-01") for (const s of kAt(d)) univ.add(s.code);
  const corpRows = await selectAll<Record<string, unknown>>("dart_corp_codes", (f, t) => supabaseAdmin.from("dart_corp_codes").select("stock_code, corp_code").range(f, t));
  const corpOf = new Map(corpRows.map((r) => [String(r.stock_code), String(r.corp_code)]));
  // 고유번호 파일(1건): 상장 코드가 있는 회사의 회사명
  calls++;
  const zr = await fetch(`${DART}/corpCode.xml?crtfc_key=${process.env.DART_API_KEY_3}`);
  const z = new AdmZip(Buffer.from(await zr.arrayBuffer())); let xml = ""; for (const e of z.getEntries()) xml += e.getData().toString("utf-8");
  const nameOfCorp = new Map<string, string>(); // stock_code → corp_name
  for (const m of xml.matchAll(/<corp_code>(\d+)<\/corp_code>\s*<corp_name>([^<]*)<\/corp_name>\s*(?:<corp_eng_name>[^<]*<\/corp_eng_name>\s*)?<stock_code>([^<]*)<\/stock_code>/g)) { const c = m[3].trim(); if (c) { nameOfCorp.set(c, m[2]); if (!corpOf.has(c)) corpOf.set(c, m[1]); } }
  console.log(`\n고유번호 파일: 상장 코드 ${nameOfCorp.size}개 | K200P(2015~) ${univ.size}개사, 고유번호 없음 ${[...univ].filter((c) => !corpOf.has(c)).length}`);

  // KRX 월말 종목명 4건
  const krx = new Map<string, Map<string, string>>(); // month → code → name
  for (const d of ["20161229", "20201230"]) {
    const m = new Map<string, string>();
    for (const [mk, ep] of MM_ENDPOINTS) {
      krxCalls++;
      const r = await fetch(`${MM_KRX_BASE_URL}/${ep}?basDd=${d}`, { headers: { AUTH_KEY: process.env.KRX_API_KEY ?? "" } });
      const j = (await r.json()) as { OutBlock_1?: Record<string, string>[] };
      console.log(`KRX ${mk} ${d}: ${j.OutBlock_1?.length ?? 0}행, 칸 ${Object.keys(j.OutBlock_1?.[0] ?? {}).join(",")}`);
      for (const x of j.OutBlock_1 ?? []) { const code = String(x.ISU_SRT_CD ?? x.ISU_CD ?? ""); if (code.length === 6) m.set(code, String(x.ISU_NM ?? "")); }
      await sleep(300);
    }
    krx.set(d.slice(0, 4), m);
  }
  const priceCodes = (c: string): boolean => h.byCode.has(c) && c.endsWith("0");
  const index = (names: Map<string, string>): Map<string, Set<string>> => { const ix = new Map<string, Set<string>>(); for (const [c, n] of names) { if (!priceCodes(c)) continue; const k = normStakeName(n); if (!k) continue; (ix.get(k) ?? ix.set(k, new Set()).get(k)!).add(c); } return ix; };
  const corpIx = index(nameOfCorp), krxIx = new Map([...krx].map(([y, m]) => [y, index(m)]));
  const match = (name: string, fy: number): string | null => {
    const k = normStakeName(name), set = new Set<string>();
    for (const c of krxIx.get(fy <= 2017 ? "2016" : "2020")?.get(k) ?? []) set.add(c);
    for (const c of corpIx.get(k) ?? []) set.add(c);
    return set.size === 1 ? [...set][0] : null;
  };

  let allRows = 0, rcept = 0, pitOk = 0, quality = 0, matched = 0, ambiguous = 0;
  const tally = (list: Row[], fy: number): void => {
    for (const r of list.filter(isItem)) {
      allRows++;
      const no = String(r.rcept_no ?? ""), d = no.slice(0, 8), stl = String(r.stlm_dt ?? "").replace(/\D/g, "");
      if (/^\d{14}$/.test(no)) rcept++;
      if (/^\d{8}$/.test(d) && d >= (stl.length === 8 ? stl : `${fy}1231`)) pitOk++;
      if (isNum(r.trmend_blce_qota_rt) || isNum(r.trmend_blce_acntbk_amount)) quality++;
      if (match(String(r.inv_prm), fy)) matched++;
      else { const k = normStakeName(String(r.inv_prm)); if ((corpIx.get(k)?.size ?? 0) > 1) ambiguous++; }
    }
  };

  // 원자료 확인: 항목 0으로 보인 칸의 실제 행
  console.log(`\n=== 원자료 확인(항목 0으로 보인 칸) ===`);
  for (const [code, fy] of pairsOnly ? [] : [["005930", 2016], ["005930", 2021], ["005380", 2018], ["000030", 2016], ["003550", 2015], ["000660", 2016]] as [string, number][]) {
    const j = await dart(corpOf.get(code)!, fy, "11011");
    console.log(`  ${code} ${fy}: status ${j.status}, 행 ${j.list.length}, 항목 ${j.list.filter(isItem).length}`);
    for (const r of j.list.slice(0, 3)) console.log(`    ${JSON.stringify(r).slice(0, 600)}`);
  }

  // ① 사라진 K200P 표본 20개
  const gone = [...univ].filter((c) => { const last = h.byCode.get(c)?.last ?? ""; return last < h.dataEnd && last >= "2016-04-01" && corpOf.has(c); }).sort();
  const sample = Array.from({ length: Math.min(20, gone.length) }, (_, i) => gone[Math.floor((i * gone.length) / Math.min(20, gone.length))]);
  console.log(`\n=== ① 사라진 K200P(마지막 거래 ≥ 2016-04) ${gone.length}개 중 표본 ${sample.length} ===`);
  let c1 = 0;
  for (const code of pairsOnly ? [] : sample) {
    const last = h.byCode.get(code)!.last as string, corp = corpOf.get(code)!;
    const years = [2015, 2016, 2018, 2020, 2022].filter((fy) => `${fy + 1}-04-01` <= last);
    const res: string[] = []; let has = false;
    for (const fy of years) { const j = await dart(corp, fy, "11011"); const n = j.list.filter(isItem).length; if (n > 0) has = true; res.push(`${fy}:${j.status}/${n}`); tally(j.list, fy); }
    if (has) c1++;
    console.log(`  ${code} ${nameOfCorp.get(code) ?? "?"} 마지막 ${last} | ${res.join(" ")} → ${has ? "있음" : "없음"}`);
  }
  console.log(`C1: 상장 기간 사업연도에 행이 있는 회사 ${c1}/${sample.length} = ${((100 * c1) / sample.length).toFixed(1)}%`);

  // ② 대형 모회사 10곳 연도 범위
  console.log(`\n=== ② 대형 모회사 연도 범위 ===`);
  const parents = ["005930", "000660", "005380", "003550", "034730", "000880", "078930", "001040", "028260", "012330"];
  const perCorp: number[] = [];
  for (const code of pairsOnly ? [] : parents) {
    const res: string[] = [];
    for (let fy = 2012; fy <= 2025; fy++) { const j = await dart(corpOf.get(code)!, fy, "11011"); const n = j.list.filter(isItem).length; res.push(`${fy}:${j.status === "000" ? n : j.status}`); tally(j.list, fy); if (n) perCorp.push(n); }
    for (const fy of [2016, 2020]) { const j = await dart(corpOf.get(code)!, fy, "11012"); res.push(`${fy}H:${j.status === "000" ? j.list.filter(isItem).length : j.status}`); tally(j.list, fy); }
    console.log(`  ${code} ${nameOfCorp.get(code)} | ${res.join(" ")}`);
  }

  // ③ 알려진 모자 관계 쌍(재현율)
  console.log(`\n=== ③ 알려진 모자 쌍 재현율(사업연도 2016~2024, 사업보고서) ===`);
  const pairs: [string, string[]][] = [["003550", ["051910", "066570"]], ["034730", ["096770", "017670"]], ["028260", ["207940"]], ["012330", ["005380"]], ["078930", ["007070"]], ["000880", ["009830"]], ["001040", ["097950"]], ["000150", ["034020"]], ["006260", ["010120"]], ["002790", ["090430"]]];
  let want = 0, got = 0, emptyMiss = 0;
  for (const [p, kids] of pairs) {
    console.log(`  … ${p} 진행(호출 ${calls})`);
    for (let fy = 2016; fy <= 2024; fy++) {
      const j = await dart(corpOf.get(p)!, fy, "11011"); const items = j.list.filter(isItem); tally(j.list, fy);
      const found = new Set(items.map((r) => match(String(r.inv_prm), fy)).filter(Boolean) as string[]);
      const no = String(j.list[0]?.rcept_no ?? "");
      const cells: string[] = [];
      for (const k of kids) {
        // 분모: 그 해 말에 자회사가 상장 상태인 모든 사업연도(모회사 표가 비어 있어도 분모에 넣는다)
        const exists = h.byCode.has(k) && (h.byCode.get(k)!.last ?? "") >= `${fy}-12-01`;
        if (!exists) { cells.push(`${k}:상장 아님`); continue; }
        want++;
        if (found.has(k)) { got++; cells.push(`${k}:○`); } else if (!items.length) { emptyMiss++; cells.push(`${k}:빈 표`); } else cells.push(`${k}:×`);
      }
      console.log(`  ${p} FY${fy} status ${j.status} 항목 ${items.length} 접수 ${no.slice(0, 8) || "-"} | ${cells.join(" ")}`);
    }
  }
  console.log(`C5 재현율 ${got}/${want} = ${((100 * got) / want).toFixed(1)}% (빈 표로 놓친 ${emptyMiss})`);

  console.log(`\n=== 요약 ===`);
  console.log(`항목 행 ${allRows} | C3 접수번호 ${rcept}(${((100 * rcept) / allRows).toFixed(1)}%) · 접수일≥결산일 ${pitOk}(${((100 * pitOk) / allRows).toFixed(1)}%) | C4 지분율·장부가 숫자 ${((100 * quality) / allRows).toFixed(1)}% | 이름 매칭 상장 ${matched}(${((100 * matched) / allRows).toFixed(1)}%) · 동명 모호 ${ambiguous}`);
  console.log(`모회사(대형) 사업보고서 항목 행 수 평균 ${(perCorp.reduce((a, b) => a + b, 0) / perCorp.length).toFixed(0)}`);
  console.log(`DART 호출 ${calls} · KRX 호출 ${krxCalls} | 저장 0 | 키 비출력`);
}
main().catch((e) => { let m = String((e as Error).message ?? e); const k = process.env.DART_API_KEY_3; if (k) m = m.split(k).join("***"); console.error(m); process.exit(1); });
