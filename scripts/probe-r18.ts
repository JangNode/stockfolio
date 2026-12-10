/**
 * [임시 진단 — 병합 금지, 시험 아님] 자동 회차 18 준비: 새 데이터 경로 점검(사용자 승인 2026-12-10). 문서: docs/research/r18-data-probe.md.
 * X 수출 통계: 한국은행 ECOS(연구 키) 수출 관련 통계표·품목(반도체)·월간 이력, FRED/ALFRED 한국 수출 계열의 빈티지(최초 공표값·공표일),
 *   관세청·산업부·정책브리핑 공개 웹 경로(robots.txt·이용약관·잠정치 보도자료 목록) — data.go.kr·KOSIS 키 발급은 회원 로그인이 필요해 쓰지 않는다.
 * C 종목별 신용잔고·대차거래: KIS 국내주식 신용잔고 일별추이(FHPST04760000, 결제일 기준 30건)·종목별 일별 대차거래추이(HHPST074500C0, 100건)의 과거 깊이·소멸 종목 기록.
 * 각 점검 호출 500건 이내(실제 수십 건). 저장 없음(Storage·DB 쓰기 0, KIS 토큰 행 갱신만), 응답은 요약만 출력, 키 값 출력 없음(URL의 키는 가림).
 * 로그인이 필요한 경로는 쓰지 않는다. KST 14:00~15:40에는 KIS를 호출하지 않는다.
 */
import { kisGetForResearch } from "@/lib/kis";

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const trunc = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n)}…` : s);
const UA = "Mozilla/5.0 (research probe; stockfolio)";
const QT = "/uapi/domestic-stock/v1/quotations";
const calls = { kis: 0, ecos: 0, fred: 0, web: 0 };

async function web(label: string, url: string, find: RegExp[] = []): Promise<void> {
  calls.web++;
  try {
    const res = await fetch(url, { redirect: "follow", headers: { "User-Agent": UA } });
    const text = await res.text(), t = text.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    const hits = find.map((re) => { const m = re.exec(t); return m ? `"${trunc(t.slice(Math.max(0, m.index - 80), m.index + 220), 300)}"` : `(${re.source} 없음)`; });
    console.log(`  ${label}: HTTP ${res.status}, 최종 ${res.url}, ${text.length} B${hits.length ? `\n    찾기: ${hits.join("\n    찾기: ")}` : `\n    앞: ${trunc(text.replace(/\s+/g, " "), 500)}`}`);
  } catch (e) { console.log(`  ${label}: 오류 ${(e as Error).message}`); }
  await sleep(1200);
}

async function kis(label: string, path: string, tr: string, params: Record<string, string>): Promise<void> {
  calls.kis++;
  try {
    const j = await kisGetForResearch(`${QT}/${path}`, tr, params);
    const parts = Object.entries(j).map(([k, v]) => {
      if (Array.isArray(v)) {
        const rows = v as Record<string, unknown>[];
        const dks = rows.length ? Object.keys(rows[0]).filter((x) => /dt|date|bsop/i.test(x)) : [];
        const rng = dks.map((dk) => { const ds = rows.map((r) => String(r[dk])).filter((x) => /^\d{8}$/.test(x)).sort(); return ds.length ? `${dk} ${ds[0]}~${ds[ds.length - 1]}(${ds.length})` : `${dk} -`; }).join(", ");
        const nz = rows.filter((r) => Object.entries(r).some(([kk, vv]) => /rmnd|blce|amt|qty/i.test(kk) && Number(vv) !== 0)).length;
        return `${k}: ${rows.length}행${rows.length ? ` 필드 ${Object.keys(rows[0]).join(",")}` : ""}${rng ? ` | ${rng}` : ""} | 잔고·수량 0 아닌 행 ${nz}${rows.length ? `\n      첫 행 ${trunc(JSON.stringify(rows[0]), 500)}\n      끝 행 ${trunc(JSON.stringify(rows[rows.length - 1]), 300)}` : ""}`;
      }
      if (v && typeof v === "object") return `${k}: {${Object.keys(v as object).join(",")}} ${trunc(JSON.stringify(v), 300)}`;
      return `${k}=${trunc(String(v), 100)}`;
    });
    console.log(`  ${label}\n    ${parts.join("\n    ")}`);
  } catch (e) { console.log(`  ${label}: 오류 ${trunc((e as Error).message, 300)}`); }
  await sleep(700);
}

async function getJson(kind: "ecos" | "fred", url: string, mask: string): Promise<Record<string, unknown> | null> {
  calls[kind]++;
  try { const r = await fetch(url, { headers: { "User-Agent": UA } }); const t = await r.text(); await sleep(600); try { return JSON.parse(t) as Record<string, unknown>; } catch { console.log(`  ${kind} 비JSON HTTP ${r.status}: ${trunc(t.split(mask).join("***"), 300)}`); return null; } }
  catch (e) { console.log(`  ${kind} 오류 ${(e as Error).message.split(mask).join("***")}`); return null; }
}

async function main(): Promise<void> {
  const kst = new Date(Date.now() + 9 * 3600_000), hm = kst.getUTCHours() * 60 + kst.getUTCMinutes();
  const only = (process.env.R18_ONLY || "X,C").split(",").map((x) => x.trim());
  if (only.includes("X")) {
    console.log("\n=== X1. 한국은행 ECOS 수출 통계표 ===");
    const ek = process.env.ECOS_API_KEY ?? "";
    if (!ek) console.log("  ECOS_API_KEY 없음 — 생략");
    else {
      const E = "https://ecos.bok.or.kr/api";
      const tabs: { STAT_CODE: string; STAT_NAME: string; CYCLE: string | null; SRCH_YN: string; ORG_NAME: string | null }[] = [];
      for (const [a, b] of [[1, 1000], [1001, 2000]]) { const j = await getJson("ecos", `${E}/StatisticTableList/${ek}/json/kr/${a}/${b}`, ek); const rows = ((j?.StatisticTableList as Record<string, unknown> | undefined)?.row ?? []) as typeof tabs; tabs.push(...rows); if (rows.length < 1000) break; }
      const hit = tabs.filter((t) => /수출/.test(t.STAT_NAME) && t.SRCH_YN === "Y");
      console.log(`  통계표 ${tabs.length}개 중 이름에 '수출'·조회 가능 ${hit.length}개:\n    ${hit.map((t) => `${t.STAT_CODE} ${t.STAT_NAME} [${t.CYCLE ?? "-"}] ${t.ORG_NAME ?? ""}`).join("\n    ")}`);
      const picks: { code: string; item: string; name: string; cycle: string }[] = [];
      for (const t of hit.slice(0, 20)) {
        const j = await getJson("ecos", `${E}/StatisticItemList/${ek}/json/kr/1/500/${t.STAT_CODE}`, ek);
        const items = ((j?.StatisticItemList as Record<string, unknown> | undefined)?.row ?? []) as { ITEM_CODE: string; ITEM_NAME: string; CYCLE: string; START_TIME: string; END_TIME: string; GRP_NAME: string }[];
        const semi = items.filter((x) => /반도체|총계|합계|수출액|수출총액/.test(x.ITEM_NAME));
        console.log(`  ${t.STAT_CODE} 항목 ${items.length}개 | 반도체·총계류: ${semi.slice(0, 8).map((x) => `${x.ITEM_CODE} ${x.ITEM_NAME}[${x.CYCLE} ${x.START_TIME}~${x.END_TIME}]`).join(" · ") || "없음"}`);
        for (const x of semi) if (x.CYCLE === "M" && picks.length < 4 && !picks.some((p) => p.code === t.STAT_CODE && /반도체/.test(p.name) === /반도체/.test(x.ITEM_NAME))) picks.push({ code: t.STAT_CODE, item: x.ITEM_CODE, name: `${t.STAT_NAME} / ${x.ITEM_NAME}`, cycle: "M" });
      }
      for (const p of picks) {
        const j = await getJson("ecos", `${E}/StatisticSearch/${ek}/json/kr/1/400/${p.code}/M/201001/202611/${p.item}`, ek);
        const rows = ((j?.StatisticSearch as Record<string, unknown> | undefined)?.row ?? []) as { TIME: string; DATA_VALUE: string; UNIT_NAME: string }[];
        console.log(`  월간 이력 ${p.code}/${p.item} ${p.name}: ${rows.length}행 ${rows.length ? `${rows[0].TIME}~${rows[rows.length - 1].TIME} 단위 ${rows[0].UNIT_NAME} | 처음 ${rows.slice(0, 3).map((r) => `${r.TIME}=${r.DATA_VALUE}`).join(", ")} | 끝 ${rows.slice(-3).map((r) => `${r.TIME}=${r.DATA_VALUE}`).join(", ")}` : trunc(JSON.stringify(j), 200)}`);
      }
      console.log("  (ECOS 응답에는 공표일·빈티지 필드가 없다 — 현재 수정값만)");
    }
    console.log("\n=== X2. FRED/ALFRED 한국 수출 계열 빈티지 ===");
    const fk = process.env.FRED_API_KEY ?? "";
    if (!fk) console.log("  FRED_API_KEY 없음 — 생략");
    else {
      const F = "https://api.stlouisfed.org/fred";
      const s = await getJson("fred", `${F}/series/search?search_text=korea+exports&api_key=${fk}&file_type=json&limit=40&order_by=popularity`, fk);
      const ser = ((s?.seriess ?? []) as { id: string; title: string; frequency_short: string; observation_start: string; observation_end: string; units_short: string; seasonal_adjustment_short: string; last_updated: string }[]).filter((x) => x.frequency_short === "M" && /Korea/.test(x.title));
      console.log(`  검색 월간 한국 계열 ${ser.length}개:\n    ${ser.slice(0, 15).map((x) => `${x.id} ${trunc(x.title, 90)} [${x.units_short} ${x.seasonal_adjustment_short} ${x.observation_start}~${x.observation_end}, 갱신 ${x.last_updated}]`).join("\n    ")}`);
      for (const x of ser.slice(0, 5)) {
        const v = await getJson("fred", `${F}/series/vintagedates?series_id=${x.id}&api_key=${fk}&file_type=json&limit=10000`, fk);
        const vd = (v?.vintage_dates ?? []) as string[];
        const y2012 = vd.filter((d) => d.startsWith("2012")), y2024 = vd.filter((d) => d.startsWith("2024"));
        console.log(`  ${x.id} 빈티지 ${vd.length}개 ${vd[0] ?? "-"}~${vd[vd.length - 1] ?? "-"} | 2012년 ${y2012.length}개(${y2012.slice(0, 6).join(",")}) | 2024년 ${y2024.length}개(${y2024.slice(0, 6).join(",")})`);
        if (y2012.length) {
          const rt = y2012[Math.min(2, y2012.length - 1)];
          const o = await getJson("fred", `${F}/series/observations?series_id=${x.id}&api_key=${fk}&file_type=json&realtime_start=${rt}&realtime_end=${rt}&observation_start=2011-06-01&observation_end=2012-12-01`, fk);
          const obs = (o?.observations ?? []) as { date: string; value: string; realtime_start: string }[];
          const now = await getJson("fred", `${F}/series/observations?series_id=${x.id}&api_key=${fk}&file_type=json&observation_start=2011-06-01&observation_end=2012-12-01`, fk);
          const nob = new Map(((now?.observations ?? []) as { date: string; value: string }[]).map((q) => [q.date, q.value]));
          console.log(`    빈티지 ${rt} 시점 마지막 관측 ${obs[obs.length - 1]?.date ?? "-"}(공표 지연 확인) | 당시값 vs 현재값: ${obs.slice(-4).map((q) => `${q.date} ${q.value}→${nob.get(q.date) ?? "-"}`).join(" · ")}`);
        }
      }
    }
    console.log("\n=== X3. 공개 웹 경로(로그인 없이) ===");
    await web("관세청 robots.txt", "https://www.customs.go.kr/robots.txt");
    await web("수출입무역통계(tradedata.go.kr) robots.txt", "https://tradedata.go.kr/robots.txt");
    await web("산업통상자원부 robots.txt", "https://www.motie.go.kr/robots.txt");
    await web("정책브리핑 robots.txt", "https://www.korea.kr/robots.txt");
    await web("KDI 경제정보센터 robots.txt", "https://eiec.kdi.re.kr/robots.txt");
    await web("KDI 경제정보센터 잠정치 자료 목록(검색)", "https://eiec.kdi.re.kr/policy/materialList.do?pg=1&pp=20&search_txt=%EC%9E%A0%EC%A0%95%EC%B9%98", [/1일\s*~\s*\d+월?\s*10일/, /잠정치/, /\d{4}\.\d{2}\.\d{2}/]);
    await web("정책브리핑 보도자료 검색(수출입 현황 잠정치)", "https://www.korea.kr/briefing/pressReleaseList.do?srchKeyword=%EC%88%98%EC%B6%9C%EC%9E%85+%ED%98%84%ED%99%A9+%EC%9E%A0%EC%A0%95%EC%B9%98", [/잠정치/, /로그인/, /\d{4}\.\d{2}\.\d{2}/]);
    await web("관세청 이용약관·저작권정책", "https://www.customs.go.kr/kcs/cm/cntnts/cntntsView.do?mi=2902&cntntsId=812", [/저작권/, /자동/, /수집/, /공공누리/]);
    await web("tradedata.go.kr 첫 화면", "https://tradedata.go.kr/cts/index.do", [/로그인/, /회원/, /품목별/]);
    await web("data.go.kr 관세청 품목별 수출입실적(키 발급 요건)", "https://www.data.go.kr/data/15100475/openapi.do", [/활용신청/, /로그인/, /인증키/]);
  }
  if (only.includes("C")) {
    console.log("\n=== C. 종목별 신용잔고·대차거래(KIS) ===");
    if (hm >= 14 * 60 && hm < 15 * 60 + 40) console.log("  KST 14:00~15:40 — KIS 점검 생략");
    else {
      const live: [string, string][] = [["005930", "20110315"], ["005930", "20130315"], ["005930", "20160315"], ["005930", "20190315"], ["005930", "20220315"], ["005930", "20250314"], ["035720", "20160315"]];
      const gone: [string, string, string][] = [["036490", "20211015", "SK머티리얼즈 ~2021-11-26"], ["028150", "20210514", "GS홈쇼핑 ~2021-06-28"], ["096640", "20230601", "~2023-07-14"], ["033630", "20150415", "~2015-06-04"], ["066270", "20161215", "~2017-02-02"]];
      for (const [code, d] of live) await kis(`신용잔고 일별 ${code} 결제일 ${d}`, "daily-credit-balance", "FHPST04760000", { FID_COND_MRKT_DIV_CODE: "J", FID_COND_SCR_DIV_CODE: "20476", FID_INPUT_ISCD: code, FID_INPUT_DATE_1: d });
      for (const [code, d, nm] of gone) await kis(`신용잔고 일별 소멸 ${code}(${nm}) 결제일 ${d}`, "daily-credit-balance", "FHPST04760000", { FID_COND_MRKT_DIV_CODE: "J", FID_COND_SCR_DIV_CODE: "20476", FID_INPUT_ISCD: code, FID_INPUT_DATE_1: d });
      for (const [code, d] of live) { const y = d.slice(0, 4); await kis(`대차거래 일별 ${code} ${y}0101~${d}`, "daily-loan-trans", "HHPST074500C0", { MRKT_DIV_CLS_CODE: "3", MKSC_SHRN_ISCD: code, START_DATE: `${y}0101`, END_DATE: d, CTS: "" }); }
      for (const [code, d, nm] of gone) { const y = d.slice(0, 4); await kis(`대차거래 일별 소멸 ${code}(${nm}) ${y}0101~${d}`, "daily-loan-trans", "HHPST074500C0", { MRKT_DIV_CLS_CODE: "3", MKSC_SHRN_ISCD: code, START_DATE: `${y}0101`, END_DATE: d, CTS: "" }); }
    }
  }
  if (only.includes("X2")) {
    console.log("\n=== X4. 후속: ECOS 수출금액지수 품목 단계·FRED 수정 폭·공표 일정 ===");
    const ek = process.env.ECOS_API_KEY ?? "", fk = process.env.FRED_API_KEY ?? "";
    if (ek) {
      const j = await getJson("ecos", `https://ecos.bok.or.kr/api/StatisticItemList/${ek}/json/kr/1/1000/403Y001`, ek);
      const items = ((j?.StatisticItemList as Record<string, unknown> | undefined)?.row ?? []) as { ITEM_CODE: string; ITEM_NAME: string; CYCLE: string; START_TIME: string; END_TIME: string; P_ITEM_CODE: string | null; GRP_NAME: string }[];
      const m = items.filter((x) => x.CYCLE === "M");
      console.log(`  403Y001 월간 항목 ${m.length}개, 코드 길이별: ${[...new Set(m.map((x) => x.ITEM_CODE.length))].sort().map((L) => `${L}자 ${m.filter((x) => x.ITEM_CODE.length === L).length}`).join(" · ")}`);
      console.log(`  상위 단계(코드 4~5자): ${m.filter((x) => x.ITEM_CODE.length <= 6).map((x) => `${x.ITEM_CODE} ${x.ITEM_NAME}(${x.START_TIME}~, 상위 ${x.P_ITEM_CODE ?? "-"})`).join(" | ")}`);
    }
    if (fk) {
      const F = "https://api.stlouisfed.org/fred", id = "XTEXVA01KRM667N";
      for (const rt of ["2014-03-14", "2018-03-15", "2022-03-15"]) {
        const o = await getJson("fred", `${F}/series/observations?series_id=${id}&api_key=${fk}&file_type=json&realtime_start=${rt}&realtime_end=${rt}&observation_start=${String(Number(rt.slice(0, 4)) - 1)}-01-01&observation_end=${rt.slice(0, 4)}-12-01`, fk);
        const now = await getJson("fred", `${F}/series/observations?series_id=${id}&api_key=${fk}&file_type=json&observation_start=${String(Number(rt.slice(0, 4)) - 1)}-01-01&observation_end=${rt.slice(0, 4)}-12-01`, fk);
        const nob = new Map(((now?.observations ?? []) as { date: string; value: string }[]).map((q) => [q.date, Number(q.value)]));
        const obs = ((o?.observations ?? []) as { date: string; value: string }[]).filter((q) => q.value !== ".");
        const diffs = obs.map((q) => (nob.get(q.date) ?? NaN) / Number(q.value) - 1).filter(Number.isFinite).map((x) => Math.abs(x) * 100);
        console.log(`  ${id} 빈티지 ${rt}: 마지막 관측 ${obs[obs.length - 1]?.date ?? "-"} | 당시값 대비 현재값 |차이| % 평균 ${diffs.length ? (diffs.reduce((a, b) => a + b, 0) / diffs.length).toFixed(3) : "-"} 최대 ${diffs.length ? Math.max(...diffs).toFixed(3) : "-"} (${diffs.length}개월)`);
      }
    }
    await web("KDI 경제정보센터 '무역지수' 자료 목록(한국은행 공표일)", "https://eiec.kdi.re.kr/policy/materialList.do?pg=1&pp=40&search_txt=%EB%AC%B4%EC%97%AD%EC%A7%80%EC%88%98", [/무역지수[^\d]{0,40}\d{4}\.\d{2}\.\d{2}/, /\d{4}년\s*\d{1,2}월\s*무역지수/]);
    await web("KDI 잠정치 목록 마지막 쪽(가장 오래된 자료)", "https://eiec.kdi.re.kr/policy/materialList.do?pg=7&pp=40&search_txt=%EC%9E%A0%EC%A0%95%EC%B9%98", [/\d{4}년\s*\d{1,2}월[^\]]{0,40}잠정치\]\s*[^\d]{0,20}\d{4}\.\d{2}\.\d{2}/g]);
    await web("KDI '수출입동향' 목록(산업부 월간 확정·잠정, 오래된 쪽)", "https://eiec.kdi.re.kr/policy/materialList.do?pg=10&pp=40&search_txt=%EC%88%98%EC%B6%9C%EC%9E%85%EB%8F%99%ED%96%A5", [/수출입\s*동향[^\d]{0,60}\d{4}\.\d{2}\.\d{2}/]);
    await web("KDI 이용약관", "https://eiec.kdi.re.kr/etc/agreement.do", [/저작권/, /자동/, /수집/, /공공누리/]);
  }
  if (only.includes("X3")) {
    console.log("\n=== X5. KDI 목록 쪽 넘김 구조 ===");
    for (const u of ["https://eiec.kdi.re.kr/policy/materialList.do?pg=1&pp=40&search_txt=%EB%AC%B4%EC%97%AD%EC%A7%80%EC%88%98", "https://eiec.kdi.re.kr/policy/materialList.do?pg=2&pp=40&search_txt=%EB%AC%B4%EC%97%AD%EC%A7%80%EC%88%98"]) {
      calls.web++;
      try {
        const r = await fetch(u, { headers: { "User-Agent": UA } }), html = await r.text();
        const links = [...new Set([...html.matchAll(/href="([^"]*materialList\.do[^"]*)"/g)].map((m) => m[1].replace(/&amp;/g, "&")))].slice(0, 12);
        const js = [...new Set([...html.matchAll(/(fn_\w*[Pp]age\w*|goPage\w*|linkPage\w*)\(([^)]*)\)/g)].map((m) => `${m[1]}(${m[2]})`))].slice(0, 10);
        const forms = [...html.matchAll(/<input[^>]+name="([^"]+)"[^>]*value="([^"]*)"/g)].map((m) => `${m[1]}=${m[2]}`).slice(0, 25);
        const t = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), i = t.indexOf("총 ");
        console.log(`  ${u.split("?")[1]}: HTTP ${r.status} ${html.length} B\n    링크 ${links.join(" | ")}\n    쪽 함수 ${js.join(" | ")}\n    입력칸 ${forms.join(" ")}\n    목록 앞 ${trunc(t.slice(i, i + 700), 700)}`);
      } catch (e) { console.log(`  오류 ${(e as Error).message}`); }
      await sleep(1500);
    }
  }
  if (only.includes("C2")) {
    console.log("\n=== C2. 후속: 대차거래 시작 시점·신용 비율 정의 ===");
    if (hm >= 14 * 60 && hm < 15 * 60 + 40) console.log("  KST 14:00~15:40 — KIS 점검 생략");
    else {
      for (const [a, b] of [["20140101", "20140531"], ["20150101", "20150531"], ["20150601", "20151031"], ["20151101", "20151231"]]) await kis(`대차거래 일별 005930 ${a}~${b}`, "daily-loan-trans", "HHPST074500C0", { MRKT_DIV_CLS_CODE: "3", MKSC_SHRN_ISCD: "005930", START_DATE: a, END_DATE: b, CTS: "" });
      await kis("대차거래 일별 000660 20151101~20151231", "daily-loan-trans", "HHPST074500C0", { MRKT_DIV_CLS_CODE: "3", MKSC_SHRN_ISCD: "000660", START_DATE: "20151101", END_DATE: "20151231", CTS: "" });
      await kis("대차거래 일별 091990(코스닥) 20160101~20160315", "daily-loan-trans", "HHPST074500C0", { MRKT_DIV_CLS_CODE: "3", MKSC_SHRN_ISCD: "091990", START_DATE: "20160101", END_DATE: "20160315", CTS: "" });
      await kis("신용잔고 일별 000660 결제일 20110131(2011년 초 깊이)", "daily-credit-balance", "FHPST04760000", { FID_COND_MRKT_DIV_CODE: "J", FID_COND_SCR_DIV_CODE: "20476", FID_INPUT_ISCD: "000660", FID_INPUT_DATE_1: "20110131" });
      await kis("신용잔고 일별 005930 결제일 20100315(2010년)", "daily-credit-balance", "FHPST04760000", { FID_COND_MRKT_DIV_CODE: "J", FID_COND_SCR_DIV_CODE: "20476", FID_INPUT_ISCD: "005930", FID_INPUT_DATE_1: "20100315" });
    }
  }
  console.log(`\n호출 합계: KIS ${calls.kis} · ECOS ${calls.ecos} · FRED ${calls.fred} · 웹 ${calls.web} | 저장 없음, 연구 DB 쓰기 0(KIS 토큰 행 갱신만), 키 값 출력 없음`);
}
main().catch((e) => { console.error(e); process.exit(1); });
