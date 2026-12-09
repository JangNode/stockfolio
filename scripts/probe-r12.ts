/**
 * [임시 진단 — 병합 금지, 시험 아님] 자동 회차 12 준비: 새 데이터 경로 3종 가능성 점검(사용자 승인 2026-12-09). 문서: docs/research/r12-data-probe.md.
 * A 공매도 잔고(로그인 없는 공개 경로) · B 과거 업종 분류(KRX 업종 지수·구성 종목·종목 기본정보) · C 미국 업종 일별(KIS 해외 ETF·지수).
 * 각 점검 호출 500건 이내(실제 수십 건). 저장 없음(Supabase·Storage 쓰기 0, KIS 토큰 행 갱신만), 응답은 요약만 출력, 키 값 출력 없음.
 * 로그인이 필요한 경로는 쓰지 않는다 — 로그인 요구 응답(LOGOUT 등)을 받으면 그 경로는 "막힘"으로 기록하고 더 시도하지 않는다.
 * KST 14:00~15:40에는 KIS·KRX를 호출하지 않는다.
 */
import { kisGetForResearch } from "@/lib/kis";

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const trunc = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n)}…` : s);
const UA = "Mozilla/5.0 (research probe; stockfolio)";
const KRX_OPEN = "https://data-dbg.krx.co.kr/svc/apis";
const OV = "/uapi/overseas-price/v1/quotations";
const calls = { krxWeb: 0, krxOpen: 0, kis: 0, other: 0 };

async function fetchText(url: string, init?: RequestInit): Promise<{ status: number; url: string; text: string; ctype: string }> {
  const res = await fetch(url, { redirect: "follow", ...init, headers: { "User-Agent": UA, ...(init?.headers ?? {}) } });
  const text = await res.text();
  return { status: res.status, url: res.url, text, ctype: res.headers.get("content-type") ?? "" };
}
const title = (html: string): string => /<title>([^<]*)<\/title>/i.exec(html)?.[1]?.trim() ?? "-";
const strip = (html: string): string => html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

async function krxWebJson(bld: string, params: Record<string, string>): Promise<void> {
  calls.krxWeb++;
  const body = new URLSearchParams({ bld, locale: "ko_KR", ...params });
  try {
    const r = await fetchText("https://data.krx.co.kr/comm/bldAttendant/getJsonData.cmd", { method: "POST", body, headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8", Referer: "https://data.krx.co.kr/contents/MDC/MDI/mdiLoader/index.cmd", "X-Requested-With": "XMLHttpRequest" } });
    console.log(`  ${bld} ${JSON.stringify(params)} → HTTP ${r.status}, ${r.text.length} B, ${r.ctype} | 앞부분: ${trunc(r.text.replace(/\s+/g, " "), 300)}`);
  } catch (e) { console.log(`  ${bld} → 오류 ${(e as Error).message}`); }
  await sleep(1500);
}
async function page(label: string, url: string, find: RegExp[] = []): Promise<void> {
  calls.other++;
  try {
    const r = await fetchText(url);
    const t = strip(r.text);
    const hits = find.map((re) => { const m = re.exec(t); return m ? `"${trunc(t.slice(Math.max(0, m.index - 80), m.index + 160), 260)}"` : `(${re.source} 없음)`; });
    console.log(`  ${label}: HTTP ${r.status}, 최종 ${r.url}, ${r.text.length} B, 제목 "${title(r.text)}"${hits.length ? `\n    찾기: ${hits.join("\n    찾기: ")}` : ""}`);
    if (!find.length) console.log(`    본문 앞: ${trunc(t, 300)}`);
  } catch (e) { console.log(`  ${label}: 오류 ${(e as Error).message}`); }
  await sleep(1200);
}
async function krxOpen(endpoint: string, basDd: string, key: string): Promise<Record<string, string>[] | null> {
  calls.krxOpen++;
  try {
    const r = await fetchText(`${KRX_OPEN}/${endpoint}?basDd=${basDd}`, { headers: { AUTH_KEY: key } });
    let rows: Record<string, string>[] | null = null;
    try { const j = JSON.parse(r.text) as { OutBlock_1?: Record<string, string>[] }; rows = j.OutBlock_1 ?? null; } catch { /* 비 JSON */ }
    console.log(`  ${endpoint} basDd=${basDd} → HTTP ${r.status}, 행 ${rows ? rows.length : "-"}${rows && rows.length ? `, 필드 ${Object.keys(rows[0]).join(",")}` : ` | ${trunc(r.text.replace(/\s+/g, " "), 200)}`}`);
    await sleep(800);
    return rows;
  } catch (e) { console.log(`  ${endpoint} → 오류 ${(e as Error).message}`); return null; }
}

async function main(): Promise<void> {
  const kst = new Date(Date.now() + 9 * 3600_000), hm = kst.getUTCHours() * 60 + kst.getUTCMinutes();
  if (hm >= 14 * 60 && hm < 15 * 60 + 40) throw new Error("KST 14:00~15:40 — KIS·KRX 호출 금지 시간대라 실행하지 않는다");
  const only = (process.env.R12_ONLY ?? "A,B,C").split(",").map((x) => x.trim());
  console.log(`회차 12 경로 점검 시작 ${new Date().toISOString()} | 대상 ${only.join(",")} | 저장 없음, 키 비출력`);

  if (only.includes("A")) {
    console.log("\n=== A. 공매도 잔고 — 로그인 없는 공개 경로 ===");
    console.log("[A1] KRX 정보데이터시스템 JSON(개별종목 공매도 순보유잔고 MDCSTAT30502 · 공매도 종합 MDCSTAT30001) — 로그인 없이");
    await krxWebJson("dbms/MDC/STAT/srt/MDCSTAT30502", { searchType: "1", mktId: "STK", trdDd: "20240102", isuCd: "KR7005930003", strtDd: "20231201", endDd: "20240102", share: "1", money: "1", csvxls_isNo: "false" });
    await krxWebJson("dbms/MDC/STAT/srt/MDCSTAT30001", { mktId: "STK", trdDd: "20240102", inqCond: "STMFRTSCIFDRFS", share: "1", money: "1", csvxls_isNo: "false" });
    console.log("[A2] 구 공매도 종합포털(short.krx.co.kr) — 홈·옛 잔고 화면이 열리는지(정보데이터시스템 통합 여부)");
    await page("short.krx.co.kr 홈", "https://short.krx.co.kr/");
    await page("short.krx.co.kr 옛 잔고 화면", "https://short.krx.co.kr/contents/SRT/02/02010100/SRT02010100.jsp");
    console.log("[A3] robots.txt·이용 정책(자동 수집 허용 여부)");
    await page("data.krx.co.kr robots.txt", "https://data.krx.co.kr/robots.txt");
    await page("short.krx.co.kr robots.txt", "https://short.krx.co.kr/robots.txt");
    await page("KRX 정보데이터시스템 면책·저작권 고지", "https://data.krx.co.kr/templets/mdc/disclaimer_p1.jsp", [/(reproduc|복제|배포|전송)/i, /(automat|자동|crawl|크롤|스크래)/i]);
    await page("KRX 정보데이터시스템 이용약관", "https://data.krx.co.kr/contents/MDC/INFO/informationController/MDCINFO003.cmd", [/(자동|크롤|스크래|수집|robot|프로그램)/i, /(복제|배포|전송|저작권)/i, /(로그인|회원)/i]);
    console.log("[A4] KRX Open API 서비스 목록에 공매도·대차 서비스가 있는지");
    await page("KRX Open API 서비스 안내", "https://openapi.krx.co.kr/contents/OPP/INFO/service/OPPINFO004.cmd", [/공매도/, /대차/, /잔고/]);
    await page("KRX Open API 이용약관", "https://openapi.krx.co.kr/contents/OPP/INFO/OPPINFO005.jsp", [/(자동|수집|저장|가공)/, /(제3자|재배포|배포)/]);
  }

  if (only.includes("B")) {
    console.log("\n=== B. 과거 업종 분류 ===");
    const key = process.env.KRX_API_KEY;
    if (!key) console.log("  KRX_API_KEY 없음 — B1·B3 건너뜀");
    else {
      console.log("[B1] KRX Open API 코스피 지수 일별(idx/kospi_dd_trd) — 업종 지수가 들어 있는지, 과거 날짜에도 있는지");
      for (const d of ["20160630", "20210630", "20261023"]) {
        const rows = await krxOpen("idx/kospi_dd_trd", d, key);
        if (rows) console.log(`    지수 이름: ${rows.map((r) => r.IDX_NM).join(" · ")}`);
      }
      console.log("[B3] KRX Open API 종목 기본정보(sto/stk_isu_base_info)·일별매매(sto/stk_bydd_trd) — 업종(SECT_TP_NM 등) 칸이 있는지");
      for (const d of ["20160630", "20261023"]) {
        const rows = await krxOpen("sto/stk_isu_base_info", d, key);
        if (rows && rows.length) console.log(`    첫 행: ${trunc(JSON.stringify(rows[0]), 400)}`);
        const r2 = await krxOpen("sto/stk_bydd_trd", d, key);
        if (r2 && r2.length) console.log(`    첫 행: ${trunc(JSON.stringify(r2[0]), 400)} | 업종 칸 후보: ${Object.keys(r2[0]).filter((k) => /SECT|IND|UPJ/i.test(k)).join(",") || "없음"}`);
      }
    }
    console.log("[B2] KRX 정보데이터시스템 지수 구성 종목(MDCSTAT00601)·업종 분류 현황(MDCSTAT03901) — 로그인 없이, 과거 날짜");
    await krxWebJson("dbms/MDC/STAT/standard/MDCSTAT00601", { indIdx: "1", indIdx2: "013", trdDd: "20160630" });
    await krxWebJson("dbms/MDC/STAT/standard/MDCSTAT03901", { mktId: "STK", trdDd: "20160630" });
  }

  if (only.includes("C")) {
    console.log("\n=== C. 미국 업종 일별(신호용) — KIS 해외 ETF 일별(dailyprice)·해외지수 ===");
    const etfs: [string, string][] = [["AMS", "XLK"], ["AMS", "XLF"], ["AMS", "XLE"], ["AMS", "XLV"], ["AMS", "XLI"], ["AMS", "XLY"], ["AMS", "XLP"], ["AMS", "XLU"], ["AMS", "XLB"], ["NAS", "SOXX"], ["AMS", "XLRE"], ["AMS", "XLC"]];
    for (const [ex, sym] of etfs) for (const bymd of ["20110131", "20261023"]) {
      calls.kis++;
      try {
        const b = await kisGetForResearch(`${OV}/dailyprice`, "HHDFS76240000", { AUTH: "", EXCD: ex, SYMB: sym, GUBN: "0", BYMD: bymd, MODP: "1" });
        const rows = (b.output2 as Record<string, string>[] | undefined) ?? [];
        const ds = rows.map((r) => r.xymd).filter(Boolean).sort();
        console.log(`  ${ex}:${sym} BYMD=${bymd} → rt_cd ${String(b.rt_cd)} ${trunc(String(b.msg1 ?? ""), 40)} | ${rows.length}행 ${ds[0] ?? "-"}~${ds[ds.length - 1] ?? "-"}${rows[0] ? ` | 첫 행 ${trunc(JSON.stringify(rows[0]), 200)}` : ""}`);
      } catch (e) { console.log(`  ${ex}:${sym} BYMD=${bymd} → 오류 ${trunc((e as Error).message, 160)}`); }
      await sleep(400);
    }
    for (const code of ["SOX", ".SOX"]) {
      calls.kis++;
      try {
        const b = await kisGetForResearch(`${OV}/inquire-daily-chartprice`, "FHKST03030100", { FID_COND_MRKT_DIV_CODE: "N", FID_INPUT_ISCD: code, FID_INPUT_DATE_1: "20110103", FID_INPUT_DATE_2: "20110131", FID_PERIOD_DIV_CODE: "D" });
        const rows = (b.output2 as Record<string, string>[] | undefined) ?? [];
        console.log(`  해외지수 N:${code} 2011-01 → rt_cd ${String(b.rt_cd)} ${trunc(String(b.msg1 ?? ""), 40)} | ${rows.length}행${rows[0] ? ` | 첫 행 ${trunc(JSON.stringify(rows[0]), 200)}` : ""}`);
      } catch (e) { console.log(`  해외지수 N:${code} → 오류 ${trunc((e as Error).message, 160)}`); }
      await sleep(400);
    }
  }
  console.log(`\n호출 합계: KRX 정보데이터시스템 ${calls.krxWeb} · KRX Open API ${calls.krxOpen} · KIS ${calls.kis} · 기타 웹 ${calls.other} | 저장 없음 | 연구 DB 쓰기 0(KIS 토큰 행 갱신만) | 키 값 출력 없음`);
}

main().catch((e) => { console.error(e instanceof Error ? e.stack : e); process.exit(1); });
