/**
 * [임시 진단 — 병합 금지, 시험 아님] 자동 회차 13 준비: 새 데이터 경로 2종 가능성 점검(사용자 승인 2026-12-09). 문서: docs/research/r13-data-probe.md.
 * A 애널리스트 컨센서스·추정치 수정: KIS Open API 종목투자의견(FHKST663300C0)·증권사별 투자의견(FHKST663400C0)·종목추정실적(HHKST668300C0)의 과거 깊이,
 *   웹 경로(FnGuide·네이버 금융·한경 컨센서스)의 robots.txt·로그인 요구.
 * B 공급망(고객사-공급사): DART 사업보고서 원문(document.xml)에 "주요 매출처" 정보가 있는지(구조화 여부), 웹 경로 robots.
 * 각 점검 호출 500건 이내(실제 수십 건). 저장 없음(Storage·DB 쓰기 0, KIS 토큰 행 갱신만), 응답은 요약만 출력, 키 값 출력 없음.
 * 로그인이 필요한 경로는 쓰지 않는다. KST 14:00~15:40에는 KIS를 호출하지 않는다.
 */
import AdmZip from "adm-zip";
import { kisGetForResearch } from "@/lib/kis";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const trunc = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n)}…` : s);
const UA = "Mozilla/5.0 (research probe; stockfolio)";
const QT = "/uapi/domestic-stock/v1/quotations";
const DART = "https://opendart.fss.or.kr/api";
const calls = { kis: 0, dart: 0, web: 0 };

async function web(label: string, url: string, find: RegExp[] = []): Promise<void> {
  calls.web++;
  try {
    const res = await fetch(url, { redirect: "follow", headers: { "User-Agent": UA } });
    const text = await res.text(), t = text.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    const hits = find.map((re) => { const m = re.exec(t); return m ? `"${trunc(t.slice(Math.max(0, m.index - 60), m.index + 200), 260)}"` : `(${re.source} 없음)`; });
    console.log(`  ${label}: HTTP ${res.status}, 최종 ${res.url}, ${text.length} B${hits.length ? `\n    찾기: ${hits.join("\n    찾기: ")}` : `\n    앞: ${trunc(text.replace(/\s+/g, " "), 400)}`}`);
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
        const dk = rows.length ? Object.keys(rows[0]).find((x) => /dt|date|bsop|stck_bsop/i.test(x)) : undefined;
        const ds = dk ? rows.map((r) => String(r[dk])).filter((x) => /^\d{8}$/.test(x)).sort() : [];
        return `${k}: ${rows.length}행${rows.length ? ` 필드 ${Object.keys(rows[0]).join(",")}` : ""}${ds.length ? ` | ${dk} ${ds[0]}~${ds[ds.length - 1]}` : ""}${rows.length ? `\n      첫 행 ${trunc(JSON.stringify(rows[0]), 400)}` : ""}`;
      }
      if (v && typeof v === "object") return `${k}: {${Object.keys(v as object).join(",")}} ${trunc(JSON.stringify(v), 300)}`;
      return `${k}=${trunc(String(v), 80)}`;
    });
    console.log(`  ${label}\n    ${parts.join("\n    ")}`);
  } catch (e) { console.log(`  ${label}: 오류 ${trunc((e as Error).message, 300)}`); }
  await sleep(700);
}

async function dartBuf(path: string, key: string): Promise<Buffer | null> {
  calls.dart++;
  try { const r = await fetch(`${DART}/${path}${path.includes("?") ? "&" : "?"}crtfc_key=${key}`); const b = Buffer.from(await r.arrayBuffer()); await sleep(800); return b; } catch (e) { console.log(`  DART ${path.split("?")[0]} 오류 ${(e as Error).message}`); return null; }
}

async function main(): Promise<void> {
  const kst = new Date(Date.now() + 9 * 3600_000), hm = kst.getUTCHours() * 60 + kst.getUTCMinutes();
  const only = (process.env.R13_ONLY ?? "A,B").split(",").map((x) => x.trim());
  if (only.includes("A")) {
    console.log("\n=== A. 애널리스트 컨센서스·추정치 ===");
    if (hm >= 14 * 60 && hm < 15 * 60 + 40) console.log("  KST 14:00~15:40 — KIS 점검 생략");
    else {
      for (const code of ["005930", "000660", "035420"]) for (const [d1, d2] of [["20160101", "20161231"], ["20200101", "20201231"], ["20250101", "20251231"]]) {
        await kis(`종목투자의견 ${code} ${d1}~${d2}`, "invest-opinion", "FHKST663300C0", { FID_COND_MRKT_DIV_CODE: "J", FID_COND_SCR_DIV_CODE: "16633", FID_INPUT_ISCD: code, FID_INPUT_DATE_1: d1, FID_INPUT_DATE_2: d2 });
      }
      await kis("증권사별 투자의견(증권사 코드 미상 — 빈 값으로 형식만)", "invest-opbysec", "FHKST663400C0", { FID_COND_MRKT_DIV_CODE: "J", FID_COND_SCR_DIV_CODE: "16634", FID_INPUT_ISCD: "", FID_DIV_CLS_CODE: "0", FID_INPUT_DATE_1: "20200101", FID_INPUT_DATE_2: "20201231" });
      for (const code of ["005930", "000660"]) await kis(`종목추정실적 ${code}`, "estimate-perform", "HHKST668300C0", { SHT_CD: code });
    }
    await web("FnGuide robots.txt", "https://comp.fnguide.com/robots.txt");
    await web("FnGuide 컨센서스 화면(삼성전자)", "https://comp.fnguide.com/SVO2/ASP/SVD_Consensus.asp?pGB=1&gicode=A005930", [/로그인/, /컨센서스/, /무단/]);
    await web("네이버 금융 robots.txt", "https://finance.naver.com/robots.txt");
    await web("한경 컨센서스 robots.txt", "https://consensus.hankyung.com/robots.txt");
    await web("한경 컨센서스 첫 화면", "https://consensus.hankyung.com/", [/로그인/, /유료/, /회원/]);
  }
  if (only.includes("B")) {
    console.log("\n=== B. 공급망(고객사-공급사) ===");
    const key = process.env.DART_API_KEY_3;
    if (!key) console.log("  DART_API_KEY_3 없음 — DART 점검 생략");
    else {
      const codes = ["005930", "005380", "009150", "011070"];
      const { data } = await supabaseAdmin.from("dart_corp_codes").select("stock_code, corp_code").in("stock_code", codes);
      const corpOf = new Map((data ?? []).map((r) => [String(r.stock_code), String(r.corp_code)]));
      for (const code of codes) for (const y of ["2017", "2024"]) {
        const corp = corpOf.get(code);
        if (!corp) { console.log(`  ${code}: corp_code 없음`); continue; }
        const lb = await dartBuf(`list.json?corp_code=${corp}&bgn_de=${y}0101&end_de=${y}1231&pblntf_detail_ty=A001&page_count=10`, key);
        const lj = lb ? (JSON.parse(lb.toString("utf-8")) as { status?: string; list?: { rcept_no: string; report_nm: string }[] }) : null;
        const rep = lj?.list?.find((x) => /사업보고서/.test(x.report_nm));
        if (!rep) { console.log(`  ${code} ${y}: 사업보고서 없음(status ${lj?.status})`); continue; }
        const db = await dartBuf(`document.xml?rcept_no=${rep.rcept_no}`, key);
        if (!db) continue;
        try {
          const zip = new AdmZip(db), ents = zip.getEntries();
          let txt = "";
          for (const e of ents) txt += e.getData().toString("utf-8");
          const plain = txt.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
          const pats = [/주요\s*매출처/, /주요\s*고객/, /매출처별/, /주요\s*거래처/];
          const found = pats.map((re) => { const m = re.exec(plain); return m ? `${re.source}: "${trunc(plain.slice(m.index, m.index + 260), 260)}"` : `${re.source}: 없음`; });
          const tbl = /주요\s*매출처[\s\S]{0,4000}?<TABLE/i.test(txt) ? "표 근처 있음" : "표 근처 없음";
          console.log(`  ${code} ${y} ${rep.report_nm.trim()}(${rep.rcept_no}) 원문 파일 ${ents.length}개 ${(db.length / 1024).toFixed(0)} KiB | ${tbl}\n    ${found.join("\n    ")}`);
        } catch { console.log(`  ${code} ${y}: 원문 zip 아님 — 앞 ${trunc(db.toString("utf-8"), 200)}`); }
      }
    }
    await web("OpenDART 이용약관(자동 호출 허용 여부)", "https://opendart.fss.or.kr/intro/terms.do", [/자동/, /크롤/, /금지/, /제\s*\d+\s*조/]);
  }
  console.log(`\n호출 합계: KIS ${calls.kis} · DART ${calls.dart} · 웹 ${calls.web} | 저장 없음, 연구 DB 쓰기 0(KIS 토큰 행 갱신만), 키 값 출력 없음`);
}
main().catch((e) => { console.error(e); process.exit(1); });
