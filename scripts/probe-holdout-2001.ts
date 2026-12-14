/**
 * [임시 진단 — 병합 금지, 시험 아님] 과거 구간(2001~2010) 독립 검증 가능성 점검(사용자 결정 2026-12-14). 문서: docs/research/holdout-2001-probe.md.
 * 로그인 없는 경로만 쓴다: KRX Open API(data-dbg.krx.co.kr, 발급 키 헤더 — 포털 로그인 아님)·KIS. data.krx.co.kr JSON은 로그인 필요("LOGOUT")라 쓰지 않는다.
 * A KRX 유가증권 일별매매정보(stk_bydd_trd)의 과거 깊이·필드. B 2000-01~2010-01 매월 첫 거래일 전종목 목록 → 기간 중 사라진 종목(상장폐지 후보) 표본 20개의
 *   기록 유무·마지막 등장 월, 월별 K200P(시총 상위 200, 제외 규칙) 구성 가능성. C 연속 거래일 쌍의 기준가(종가 − 대비)와 전일 종가 대조(권리락 조정 반영 여부).
 * D 코스피200 지수(KRX idx/kospi_dd_trd·KIS 업종 기간별 시세)와 069500(KRX etf_bydd_trd·KIS)의 과거 깊이. E KIS 일별 시세의 과거 깊이·상장폐지 종목 응답(정보용).
 * 호출 500건 이내(KRX·KIS 합), 저장 없음(Storage·DB 쓰기 0, KIS 토큰 행 갱신만), 응답은 요약만 출력, 키 값 출력 없음. KST 14:00~15:40에는 호출하지 않는다.
 */
import { kisGetForResearch } from "@/lib/kis";

const KRX = "https://data-dbg.krx.co.kr/svc/apis";
const QT = "/uapi/domestic-stock/v1/quotations";
const CAP = 500;
const calls = { krx: 0, kis: 0 };
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const trunc = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n)}…` : s);
type Row = Record<string, string>;
const num = (v: string | undefined): number => Number(String(v ?? "").replace(/,/g, ""));

function guard(): void {
  const kst = new Date(Date.now() + 9 * 3600_000), hm = kst.getUTCHours() * 60 + kst.getUTCMinutes();
  if (hm >= 14 * 60 && hm < 15 * 60 + 40) throw new Error("KST 14:00~15:40 — 호출하지 않고 중단");
  if (calls.krx + calls.kis >= CAP) throw new Error(`호출 상한 ${CAP} 도달 — 중단`);
}
const krxCache = new Map<string, Row[]>();
async function krx(svc: string, basDd: string): Promise<{ status: number; rows: Row[]; raw: string }> {
  const k = `${svc}|${basDd}`, hit = krxCache.get(k);
  if (hit) return { status: 200, rows: hit, raw: "" };
  guard(); calls.krx++;
  const key = process.env.KRX_API_KEY ?? "";
  try {
    const r = await fetch(`${KRX}/${svc}?basDd=${basDd}`, { headers: { AUTH_KEY: key } });
    const t = await r.text(); await sleep(350);
    let rows: Row[] = [];
    try { const j = JSON.parse(t) as { OutBlock_1?: Row[] }; rows = j.OutBlock_1 ?? []; } catch { /* 비JSON */ }
    if (r.status === 200) krxCache.set(k, rows);
    return { status: r.status, rows, raw: key ? t.split(key).join("***") : t };
  } catch (e) { return { status: -1, rows: [], raw: (e as Error).message }; }
}
async function kis(path: string, tr: string, params: Record<string, string>): Promise<Record<string, unknown> | null> {
  guard(); calls.kis++;
  try { const j = await kisGetForResearch(`${QT}/${path}`, tr, params); await sleep(700); return j; }
  catch (e) { console.log(`    KIS 오류 ${trunc((e as Error).message, 200)}`); await sleep(700); return null; }
}
const ymd = (d: Date): string => d.toISOString().slice(0, 10).replace(/-/g, "");
/** 그 달 첫 평일부터 최대 6영업일 안에서 행이 있는 첫 날(휴장 건너뜀). */
async function firstTradingDay(svc: string, y: number, m: number): Promise<{ d: string; rows: Row[] } | null> {
  const d = new Date(Date.UTC(y, m - 1, 1));
  for (let tries = 0; tries < 6; ) {
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) { tries++; const r = await krx(svc, ymd(d)); if (r.rows.length) return { d: ymd(d), rows: r.rows }; }
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return null;
}

/** 2차 점검(H01_PART=2): KIND(KRX 기업공시채널, 로그인 없는 공개 페이지)의 robots.txt·상장폐지 현황 목록 → 2000~2010 코스피 상장폐지 표본 20개 → KIS 일별 시세 응답 유무.
 *  KIS 일별 시세 응답 필드에 상장주식수·시가총액이 있는지(점-시점 시총 가능성)도 본다. */
async function part2(): Promise<void> {
  const UA = "Mozilla/5.0 (research probe; stockfolio)";
  console.log("=== F. KIND robots.txt ===");
  let allowed = false;
  try {
    const r = await fetch("https://kind.krx.co.kr/robots.txt", { headers: { "User-Agent": UA } }); const t = await r.text();
    console.log(`  HTTP ${r.status}, ${t.length} B: ${trunc(t.replace(/\s+/g, " "), 400)}`);
    allowed = r.status === 200 && !/Disallow:\s*\/\s*$/m.test(t) && !/Disallow:\s*\/investwarn/i.test(t);
    if (r.status === 404) allowed = true;
  } catch (e) { console.log(`  오류 ${(e as Error).message}`); }
  const sample: { code: string; nm: string; d: string; why: string }[] = [];
  if (!allowed) console.log("  → robots.txt가 막거나 확인 불가: 상장폐지 목록 페이지는 읽지 않음");
  else {
    console.log("\n=== G. KIND 상장폐지 현황(유가증권, 2000-01-01~2010-12-31) ===");
    for (let page = 1; page <= 3; page++) {
      calls.krx++;
      const body = new URLSearchParams({ method: "searchDelCompanySub", currentPageSize: "100", pageIndex: String(page), orderMode: "1", orderStat: "D", searchMode: "", searchCodeType: "", searchCorpName: "", repIsuSrtCd: "", marketType: "1", fromDate: "2000-01-01", toDate: "2010-12-31", forward: "delcompany_down", paxreq: "", outsideCode: "" });
      try {
        const r = await fetch("https://kind.krx.co.kr/investwarn/delcompany.do", { method: "POST", body, headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8", Referer: "https://kind.krx.co.kr/investwarn/delcompany.do?method=searchDelCompanyMain" } });
        const t = await r.text(); await sleep(1500);
        const trs = t.split(/<tr[ >]/i).slice(1).map((x) => x.replace(/<[^>]+>/g, "|").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").split("|").map((y) => y.trim()).filter(Boolean));
        const codeRe = /companysummary_open\('?(\d{5,6})'?\)|isurCd=(\d{5,6})|\b(A?\d{6})\b/;
        const raws = t.split(/<tr[ >]/i).slice(1);
        console.log(`  페이지 ${page}: HTTP ${r.status}, ${t.length} B, 행 ${trs.length}${page === 1 ? `\n    앞부분 ${trunc(t.replace(/\s+/g, " "), 600)}` : ""}`);
        raws.forEach((rw, i) => {
          const cells = trs[i] ?? [], m = codeRe.exec(rw), date = cells.find((c) => /^\d{4}-\d{2}-\d{2}$/.test(c));
          if (m && date && sample.length < 400) sample.push({ code: (m[1] ?? m[2] ?? m[3]).replace(/^A/, "").padStart(6, "0"), nm: cells.find((c) => !/^\d/.test(c) && c.length > 1) ?? "?", d: date, why: cells[cells.length - 1] ?? "" });
        });
        if (trs.length < 50) break;
      } catch (e) { console.log(`  페이지 ${page} 오류 ${(e as Error).message}`); break; }
    }
    console.log(`  파싱한 상장폐지 행 ${sample.length}개(연도별: ${[...new Set(sample.map((x) => x.d.slice(0, 4)))].sort().map((y) => `${y} ${sample.filter((x) => x.d.startsWith(y)).length}`).join(" · ")})`);
  }
  // 표본 20: 연도별 고르게, 사유가 합병이 아닌 것 우선(기록 유무 점검이 목적이라 사유는 그대로 적음)
  const byY = new Map<string, typeof sample>(); for (const x of sample) (byY.get(x.d.slice(0, 4)) ?? byY.set(x.d.slice(0, 4), []).get(x.d.slice(0, 4)) as typeof sample).push(x);
  const pick: typeof sample = [];
  for (let k = 0; pick.length < 20 && k < 10; k++) for (const y of [...byY.keys()].sort()) { const a = byY.get(y) as typeof sample; if (a[k] && pick.length < 20) pick.push(a[k]); }
  console.log("\n=== H. KIS 일별 시세(FHKST03010100) — 2000~2010 상장폐지 표본 20개 ===\n  | 코드 | 이름(KIND) | 폐지일 | 사유 | KIS 행 수(폐지 전 1년) | 첫~마지막 | KIS 이름 |\n  |---|---|---|---|---|---|---|");
  let got = 0;
  for (const x of pick) {
    const e = x.d.replace(/-/g, ""), sY = String(Number(e.slice(0, 4)) - 1) + e.slice(4);
    const j = await kis("inquire-daily-itemchartprice", "FHKST03010100", { FID_COND_MRKT_DIV_CODE: "J", FID_INPUT_ISCD: x.code, FID_INPUT_DATE_1: sY, FID_INPUT_DATE_2: e, FID_PERIOD_DIV_CODE: "D", FID_ORG_ADJ_PRC: "0" });
    const a = ((j?.output2 as Row[] | undefined) ?? []).filter((r) => r.stck_bsop_date), ds = a.map((r) => r.stck_bsop_date).sort();
    if (a.length) got++;
    console.log(`  | ${x.code} | ${x.nm} | ${x.d} | ${trunc(x.why, 30)} | ${a.length} | ${ds.length ? `${ds[0]}~${ds[ds.length - 1]}` : "-"} | ${String((j?.output1 as Row | undefined)?.hts_kor_isnm ?? "-")} |`);
  }
  console.log(`  → KIS가 기록을 돌려준 상장폐지 표본 ${got}/${pick.length}`);
  console.log("\n=== I. KIS 일별 시세 응답 필드(시총·상장주식수 유무) ===");
  const j = await kis("inquire-daily-itemchartprice", "FHKST03010100", { FID_COND_MRKT_DIV_CODE: "J", FID_INPUT_ISCD: "005490", FID_INPUT_DATE_1: "20050101", FID_INPUT_DATE_2: "20050131", FID_PERIOD_DIV_CODE: "D", FID_ORG_ADJ_PRC: "0" });
  const o2 = (j?.output2 as Row[] | undefined) ?? [];
  console.log(`  output1 필드: ${Object.keys((j?.output1 as Row | undefined) ?? {}).join(",")}\n  output2 필드: ${o2[0] ? Object.keys(o2[0]).join(",") : "-"}\n  output2 첫 행: ${trunc(JSON.stringify(o2[0] ?? {}), 300)}`);
  console.log(`\n호출: 웹(KIND) ${calls.krx} · KIS ${calls.kis} (상한 ${CAP}) | 저장 0 | 키 비출력`);
}

async function main(): Promise<void> {
  if (process.env.H01_PART === "2") { await part2(); return; }
  if (!process.env.KRX_API_KEY) throw new Error("KRX_API_KEY 없음");
  // ---- A. KRX 과거 깊이 ----
  console.log("=== A. KRX Open API 유가증권 일별매매정보(sto/stk_bydd_trd) 과거 깊이 ===");
  for (const d of ["20000104", "20010102", "20021014", "20050103", "20091230", "20100104"]) {
    const r = await krx("sto/stk_bydd_trd", d);
    const f = r.rows[0] ? Object.keys(r.rows[0]).join(",") : "-";
    console.log(`  ${d}: HTTP ${r.status}, ${r.rows.length}행 | 필드 ${f}${r.rows.length ? `\n    첫 행 ${trunc(JSON.stringify(r.rows[0]), 400)}` : `\n    응답 앞 ${trunc(r.raw.replace(/\s+/g, " "), 300)}`}`);
  }
  const deep = (await krx("sto/stk_bydd_trd", "20050103")).rows.length > 0 && (await krx("sto/stk_bydd_trd", "20000104")).rows.length > 0;
  if (!deep) console.log("  → 2000~2009 응답 없음: KRX Open API로는 과거 전종목(상장폐지 포함) 목록을 얻을 수 없다.");

  // ---- B. 월별 목록 → 생존 편향 점검·K200P 구성 ----
  const monthly: { d: string; rows: Row[] }[] = [];
  if (deep) {
    console.log("\n=== B. 2000-01~2010-01 매월 첫 거래일 전종목 목록(생존 편향·K200P 구성) ===");
    for (let y = 2000; y <= 2010; y++) for (let m = 1; m <= 12; m++) {
      if (y === 2010 && m > 1) break;
      const r = await firstTradingDay("sto/stk_bydd_trd", y, m);
      if (r) monthly.push(r); else console.log(`  ${y}-${m}: 6영업일 안에 행 없음`);
    }
    const last = monthly[monthly.length - 1], lastSet = new Set(last.rows.map((x) => x.ISU_CD));
    const seen = new Map<string, { nm: string; first: string; last: string; mcapLast: number; n: number; rank: number }>();
    for (const { d, rows } of monthly) {
      const ranked = rows.filter((x) => x.ISU_CD && x.ISU_CD.slice(-1) === "0").sort((a, b) => num(b.MKTCAP) - num(a.MKTCAP));
      const rk = new Map(ranked.map((x, i) => [x.ISU_CD, i + 1]));
      for (const x of rows) { const e = seen.get(x.ISU_CD); if (e) { e.last = d; e.mcapLast = num(x.MKTCAP); e.n++; e.nm = x.ISU_NM; e.rank = rk.get(x.ISU_CD) ?? 9999; } else seen.set(x.ISU_CD, { nm: x.ISU_NM, first: d, last: d, mcapLast: num(x.MKTCAP), n: 1, rank: rk.get(x.ISU_CD) ?? 9999 }); }
    }
    const gone = [...seen.entries()].filter(([c, e]) => !lastSet.has(c) && e.last < last.d);
    const goneCommon = gone.filter(([c]) => c.slice(-1) === "0");
    console.log(`  월 ${monthly.length}개(${monthly[0].d}~${last.d}), 기간 중 등장 종목 ${seen.size}개, ${last.d} 목록에 없는 종목 ${gone.length}개(보통주 ${goneCommon.length}개)`);
    console.log(`  월별 행 수(연 1월): ${monthly.filter((x) => x.d.slice(4, 6) === "01").map((x) => `${x.d.slice(0, 4)} ${x.rows.length}`).join(" · ")}`);
    // 표본 20: 사라지기 직전 월 시총 순위가 높은 보통주, 연도별로 고르게(연도마다 최대 3개)
    const byYear = new Map<string, [string, typeof gone[number][1]][]>();
    for (const g of goneCommon.sort((a, b) => a[1].rank - b[1].rank)) { const y = g[1].last.slice(0, 4); (byYear.get(y) ?? byYear.set(y, []).get(y) as [string, typeof g[1]][]).push(g); }
    const sample: [string, typeof gone[number][1]][] = [];
    for (let round = 0; sample.length < 20 && round < 5; round++) for (const y of [...byYear.keys()].sort()) { const a = byYear.get(y) as [string, typeof gone[number][1]][]; if (a[round] && sample.length < 20) sample.push(a[round]); }
    console.log("  상장폐지 후보 표본 20(사라지기 전 마지막 등장 월의 보통주 시총 순위 순, 연도별 고르게):\n  | 코드 | 이름 | 첫 등장 | 마지막 등장(월 첫 거래일) | 등장 월 수 | 마지막 시총(억) | 마지막 순위 |\n  |---|---|---|---|---|---|---|");
    for (const [c, e] of sample) console.log(`  | ${c} | ${e.nm} | ${e.first} | ${e.last} | ${e.n} | ${(e.mcapLast / 1e8).toFixed(0)} | ${e.rank} |`);
    // 연속성: 표본이 등장한 달 사이에 빠진 달(목록에 없던 달)이 있는지
    const gaps = sample.map(([c, e]) => { let miss = 0; for (const { d, rows } of monthly) if (d >= e.first && d <= e.last && !rows.some((x) => x.ISU_CD === c)) miss++; return `${c} ${miss}`; });
    console.log(`  표본 첫~마지막 등장 사이 빠진 달 수(거래정지 등): ${gaps.join(", ")}`);
    // K200P 구성
    const sp = ["20010102", "20030102", "20050103", "20070102", "20090102"].map((d) => monthly.find((x) => x.d >= d)).filter(Boolean) as { d: string; rows: Row[] }[];
    console.log("  K200P 구성 가능성(보통주 = 코드 끝 0, 이름에 스팩·기업인수목적 없음, '리츠'로 끝나지 않음; 유동성 하한은 하루 거래대금으로 대신 표시):");
    for (const { d, rows } of sp) {
      const el = rows.filter((x) => x.ISU_CD.slice(-1) === "0" && !/스팩|기업인수목적/.test(x.ISU_NM) && !x.ISU_NM.trim().endsWith("리츠")).sort((a, b) => num(b.MKTCAP) - num(a.MKTCAP));
      const r200 = el[199];
      console.log(`    ${d}: 전체 ${rows.length} · 보통주 후보 ${el.length} · 상위 2 ${el.slice(0, 2).map((x) => `${x.ISU_NM}(${x.ISU_CD}) ${(num(x.MKTCAP) / 1e12).toFixed(1)}조`).join(", ")} · 3~5위 ${el.slice(2, 5).map((x) => x.ISU_NM).join("·")} · 200위 ${r200 ? `${r200.ISU_NM} ${(num(r200.MKTCAP) / 1e8).toFixed(0)}억, 그날 거래대금 ${(num(r200.ACC_TRDVAL) / 1e8).toFixed(1)}억` : "-"} · 시장 구분 ${[...new Set(rows.map((x) => x.MKT_NM))].join("/")} · 소속부 ${[...new Set(rows.map((x) => x.SECT_TP_NM))].slice(0, 5).join("/")}`);
      const odd = el.slice(0, 200).filter((x) => /투자회사|인프라|펀드|부동산|선박|REIT|KODEX|TIGER/i.test(x.ISU_NM)).map((x) => x.ISU_NM);
      if (odd.length) console.log(`      상위 200 안 이름 주의: ${odd.join(", ")}`);
    }
  }

  // ---- C. 기준가 대조 ----
  if (deep) {
    console.log("\n=== C. 연속 거래일 쌍: 기준가(종가 − 대비) vs 전일 종가(권리락·분할 조정 반영 여부) ===");
    for (const [a, b] of [["20040102", "20040105"], ["20050103", "20050104"], ["20080102", "20080103"], ["20090102", "20090105"]]) {
      const ra = await krx("sto/stk_bydd_trd", a), rb = await krx("sto/stk_bydd_trd", b), pa = new Map(ra.rows.map((x) => [x.ISU_CD, num(x.TDD_CLSPRC)]));
      let same = 0, diff = 0, nb = 0; const ex: string[] = [];
      for (const x of rb.rows) {
        const p = pa.get(x.ISU_CD), cl = num(x.TDD_CLSPRC), cmp = num(x.CMPPREVDD_PRC);
        if (p === undefined || !(cl > 0) || !Number.isFinite(cmp)) continue;
        nb++; const base = cl - cmp;
        if (base === p) same++; else { diff++; if (ex.length < 6) ex.push(`${x.ISU_NM}(${x.ISU_CD}) 전일 ${p} 기준가 ${base} 종가 ${cl} 등락률 ${x.FLUC_RT}% 원가 비 ${((cl / p - 1) * 100).toFixed(2)}%`); }
      }
      console.log(`  ${a}→${b}: 공통 ${nb} · 기준가 = 전일 종가 ${same} · 다름 ${diff}${ex.length ? `\n    예: ${ex.join("\n    예: ")}` : ""}`);
    }
  }

  // ---- D. 벤치마크 ----
  console.log("\n=== D. 코스피200 지수·069500 과거 깊이 ===");
  for (const d of ["20010131", "20021011", "20050103", "20100104"]) {
    const r = await krx("idx/kospi_dd_trd", d), k2 = r.rows.find((x) => /^코스피 ?200$/.test(x.IDX_NM ?? ""));
    console.log(`  KRX idx/kospi_dd_trd ${d}: HTTP ${r.status}, ${r.rows.length}행${k2 ? ` | 코스피 200 ${JSON.stringify(k2)}` : r.rows.length ? ` | 지수명 예 ${r.rows.slice(0, 5).map((x) => x.IDX_NM).join(",")}` : ` | ${trunc(r.raw.replace(/\s+/g, " "), 200)}`}`);
  }
  for (const d of ["20021014", "20050103", "20100104"]) {
    const r = await krx("etp/etf_bydd_trd", d), e = r.rows.find((x) => x.ISU_CD === "069500");
    console.log(`  KRX etp/etf_bydd_trd ${d}: HTTP ${r.status}, ${r.rows.length}행${e ? ` | 069500 ${trunc(JSON.stringify(e), 300)}` : ""}`);
  }
  for (const [lb, iscd, s, e] of [["코스피200(2001)", "2001", "20000101", "20010630"], ["코스피200(2002)", "2001", "20020701", "20021231"], ["코스피(0001)", "0001", "20000101", "20000630"]] as const) {
    const j = await kis("inquire-daily-indexchartprice", "FHKUP03500100", { FID_COND_MRKT_DIV_CODE: "U", FID_INPUT_ISCD: iscd, FID_INPUT_DATE_1: s, FID_INPUT_DATE_2: e, FID_PERIOD_DIV_CODE: "D" });
    const a = (j?.output2 as Row[] | undefined) ?? [], ds = a.map((x) => x.stck_bsop_date).filter(Boolean).sort();
    console.log(`  KIS 업종 기간별 시세 ${lb} ${s}~${e}: ${a.length}행${ds.length ? ` ${ds[0]}~${ds[ds.length - 1]} | 첫 행 ${trunc(JSON.stringify(a[a.length - 1]), 200)}` : ` | output1 ${trunc(JSON.stringify(j?.output1 ?? j?.msg1 ?? ""), 200)}`}`);
  }

  // ---- E. KIS 일별 시세 ----
  console.log("\n=== E. KIS 국내주식 기간별 시세(FHKST03010100, 수정주가) — 과거 깊이·상장폐지 종목 응답(정보용) ===");
  const kd = async (code: string, s: string, e: string): Promise<void> => {
    const j = await kis("inquire-daily-itemchartprice", "FHKST03010100", { FID_COND_MRKT_DIV_CODE: "J", FID_INPUT_ISCD: code, FID_INPUT_DATE_1: s, FID_INPUT_DATE_2: e, FID_PERIOD_DIV_CODE: "D", FID_ORG_ADJ_PRC: "0" });
    const a = ((j?.output2 as Row[] | undefined) ?? []).filter((x) => x.stck_bsop_date), ds = a.map((x) => x.stck_bsop_date).sort();
    console.log(`  ${code} ${s}~${e}: ${a.length}행${ds.length ? ` ${ds[0]}~${ds[ds.length - 1]}` : ""} | 이름 ${String((j?.output1 as Row | undefined)?.hts_kor_isnm ?? "-")} | msg ${trunc(String(j?.msg1 ?? ""), 80)}`);
  };
  await kd("005930", "20010101", "20010331"); await kd("069500", "20021001", "20021231");
  if (monthly.length) {
    const last = monthly[monthly.length - 1], lastSet = new Set(last.rows.map((x) => x.ISU_CD));
    const lastSeen = new Map<string, string>(); for (const { d, rows } of monthly) for (const x of rows) lastSeen.set(x.ISU_CD, d);
    const g = [...lastSeen.entries()].filter(([c, d]) => !lastSet.has(c) && c.slice(-1) === "0" && d >= "20030101").slice(0, 5);
    for (const [c, d] of g) { const y = Number(d.slice(0, 4)); await kd(c, `${y - 1}0101`, `${y}${d.slice(4, 8)}`); }
  }
  console.log(`\n호출: KRX ${calls.krx} · KIS ${calls.kis} (상한 ${CAP}) | 저장 0 | 키 비출력`);
}

main().catch((e) => { console.error(e instanceof Error ? e.stack : e); process.exit(1); });
