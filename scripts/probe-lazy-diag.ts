/**
 * [임시 연구 — 병합 금지] 자율 회차 11: 사업보고서 본문 표본 점검(회차 3)의 실패 원인을 나눠 본다. 문서: docs/research/dart-text-probe.md "재점검 준비".
 * 회사 코드는 우리 DB dart_corp_codes(매주 갱신, 상장폐지 회사 포함)에서 읽는다. 고유번호 파일(corpCode.xml)은 시간 초과가 잦아 받지 않는다(2026-12-27 18:40 실행 52089245735가 이 파일에서 멈춤).
 * 판정·수익률 계산 없음, 저장 없음, DB 쓰기 0. DART_API_KEY_2 200건 이내, 간격 0.15초(PROTOCOL §9-18). 키 값·요청 주소·사람 이름 출력 없음.
 */
import AdmZip from "adm-zip";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { decodeTable, downloadBuf } from "@/lib/nBookStore";
import { mainXml, termFreq } from "@/lib/reportText";
import { R32_FILINGS } from "@/lib/autoRound32Config";
import { r32Filings, r32Key } from "@/lib/autoRound32Sig";
import { loadHarness, loadK200P, mulberry32, selectAll, SNAP_END } from "./researchHarness";
import { loadHoldout } from "./holdoutSig";

const DART = "https://opendart.fss.or.kr/api", CAP = 200, GAP_MS = 150, SEED = 20261228;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
let calls = 0;
async function get(path: string, q: string): Promise<Buffer> {
  for (let a = 1; ; a++) {
    if (calls >= CAP) throw new Error("호출 상한");
    calls++;
    try {
      const r = await fetch(`${DART}/${path}?crtfc_key=${process.env.DART_API_KEY_2}&${q}`, { signal: AbortSignal.timeout(90_000) }), b = Buffer.from(await r.arrayBuffer());
      await sleep(GAP_MS);
      return b;
    } catch (e) { const why = `${(e as Error).name} ${((e as Error).cause as { code?: string } | undefined)?.code ?? ""}`.trim(); console.log(`  (요청 실패 ${path} ${a}회: ${why})`); if (a >= 3) throw new Error(`DART 요청 3회 실패: ${why}`); await sleep(1000 * 2 ** a); }
  }
}
interface Filing { report_nm: string; rcept_no: string; rcept_dt: string; rm: string }
async function annual(corp: string, from: string, to: string): Promise<Filing[]> {
  const j = JSON.parse((await get("list.json", `corp_code=${corp}&bgn_de=${from}&end_de=${to}&pblntf_detail_ty=A001&last_reprt_at=N&page_count=100`)).toString("utf-8")) as { status: string; list?: Filing[] };
  return j.list ?? [];
}
const shown = (f: Filing): string => `${f.report_nm.replace(/\s+/g, " ").trim()}|${f.rcept_dt}${f.rm ? `|${f.rm}` : ""}`;
const text = (b: Buffer): string => { try { return new TextDecoder("utf-8", { fatal: true }).decode(b); } catch { return new TextDecoder("euc-kr").decode(b); } };
const hangulAll = (xml: string): number => (xml.replace(/<[^>]*>/g, " ").match(/[가-힣]/g) ?? []).length;

// 회차 3 실행 51473615470의 실패·분량 미달(코드, 회계연도)
const NO_ORIG: [string, number][] = [["126560", 2010], ["002780", 2010], ["000810", 2009], ["000810", 2010], ["009970", 2009], ["009970", 2010], ["138250", 2013], ["045710", 2010], ["005900", 2010], ["000830", 2011], ["103130", 2009], ["004010", 2010], ["004010", 2011], ["117930", 2011], ["101060", 2009], ["101060", 2010], ["003190", 2010], ["011780", 2009], ["011780", 2010], ["013570", 2009], ["013570", 2010], ["024720", 2009], ["018880", 2009], ["018880", 2010], ["001430", 2009], ["010520", 2009], ["010520", 2010], ["011760", 2009], ["011760", 2010], ["021240", 2009], ["021240", 2010], ["004150", 2009], ["004150", 2010], ["005440", 2009], ["005440", 2010]];
const NO_BODY: [string, number][] = [["060980", 2014], ["002270", 2014], ["002270", 2015], ["138250", 2014], ["027390", 2014], ["000030", 2015], ["037620", 2014], ["037620", 2015]];
const SHORT: [string, number][] = [["027390", 2013], ["045710", 2009], ["005900", 2011], ["000060", 2009], ["002550", 2011], ["024720", 2010], ["001430", 2010], ["006800", 2009], ["006800", 2010], ["004800", 2009], ["004800", 2010], ["003920", 2009], ["003920", 2010], ["025860", 2009], ["025860", 2010], ["000370", 2009], ["000370", 2010]];
const QTR: [string, number][] = [["001230", 2022], ["036570", 2024], ["018260", 2025], ["002840", 2020], ["020150", 2014], ["060980", 2014], ["000030", 2016], ["003410", 2021], ["000830", 2014], ["117930", 2014]];
const nameFy = (f: Filing): number | null => { const m = /사업보고서\s*\((\d{4})\.(\d{2})\)/.exec(f.report_nm); return m ? Number(m[1]) : null; };

async function main(): Promise<void> {
  if (!SNAP_END) throw new Error("고정 스냅샷 모드 필요");
  if (!process.env.DART_API_KEY_2) throw new Error("DART_API_KEY_2 없음");
  const corpRows = await selectAll<Record<string, unknown>>("dart_corp_codes", (f, t) => supabaseAdmin.from("dart_corp_codes").select("stock_code, corp_code").range(f, t)), corpOf = new Map(corpRows.map((r) => [String(r.stock_code), String(r.corp_code)]));
  const noCode = [...new Set([...NO_ORIG, ...NO_BODY, ...SHORT].map(([c]) => c))].filter((c) => !corpOf.has(c)); if (noCode.length) throw new Error(`회사 코드 없음: ${noCode.join(",")}`);
  const h = await loadHarness(); await loadK200P(h);
  const lists = new Map<string, Filing[]>();
  const listOf = async (code: string): Promise<Filing[]> => { const hit = lists.get(code); if (hit) return hit; const l = await annual(corpOf.get(code) as string, "20090101", "20261026"); lists.set(code, l); return l; };

  console.log("\n[가] '원본 없음' 35건: 그 회계연도의 접수 이름(머리말 포함)과 상장 여부");
  for (const [code, fy] of NO_ORIG) {
    const l = await listOf(code), hit = l.filter((f) => nameFy(f) === fy), s = h.byCode.get(code), at = (d: string): string => (s && s.dates[0] <= d && s.dates[s.dates.length - 1] >= d ? "상장" : "없음");
    console.log(`  ${code} FY${fy}: ${hit.length ? hit.map(shown).join(" ; ") : "없음"} | 가격 ${s?.dates[0]}~${s?.dates[s.dates.length - 1]}(다음 해 4-15 ${at(`${fy + 1}-04-15`)}) | 목록의 회계연도 ${[...new Set(l.map(nameFy))].sort().join(",")}`);
  }
  const first = (l: Filing[], fy: number, any: boolean): Filing | undefined => l.filter((f) => nameFy(f) === fy && (any || f.report_nm.trim().startsWith("사업보고서"))).sort((a, b) => a.rcept_no.localeCompare(b.rcept_no))[0];
  console.log("\n[나] '본문 파일 없음' 8건: zip 안 파일 이름과 크기");
  for (const [code, fy] of NO_BODY) {
    const f = first(await listOf(code), fy, false);
    if (!f) { console.log(`  ${code} FY${fy}: 목록에 없음`); continue; }
    const b = await get("document.xml", `rcept_no=${f.rcept_no}`);
    console.log(`  ${code} FY${fy} ${f.rcept_no}: ${b.subarray(0, 2).toString() === "PK" ? new AdmZip(b).getEntries().map((e) => { const t = text(e.getData()); return `${e.entryName} ${(e.header.size / 1024).toFixed(0)}KiB 한글 ${termFreq(t).hangul}`; }).join(" ; ") : b.toString("utf-8").replace(/\s+/g, " ").slice(0, 120)}`);
  }
  console.log("\n[다] 20,000자 미만 17건: 표를 뺀 글자 수와 표를 넣은 글자 수");
  for (const [code, fy] of SHORT) {
    const f = first(await listOf(code), fy, false);
    if (!f) { console.log(`  ${code} FY${fy}: 목록에 없음`); continue; }
    const b = await get("document.xml", `rcept_no=${f.rcept_no}`), x = b.subarray(0, 2).toString() === "PK" ? mainXml(b, f.rcept_no) : null;
    console.log(`  ${code} FY${fy} ${f.report_nm.trim()}: ${x ? `표 뺀 한글 ${termFreq(x).hangul}, 전체 한글 ${hangulAll(x)}, 문서 ${(x.length / 1024).toFixed(0)}K자` : "본문 없음"}`);
  }

  console.log("\n[마] 분기·반기 보고서 본문 길이(회차 3에 이미 뽑힌 회사 10개, 보유한 목록의 접수번호로 읽는다)");
  const fb = await downloadBuf(R32_FILINGS);
  if (!fb) throw new Error("보유한 공시 목록 없음");
  const { by } = r32Filings(await decodeTable(fb));
  for (const [code, fy] of QTR) {
    const out: string[] = [];
    for (const ord of [1, 2, 3]) {
      const f = by.get(r32Key(corpOf.get(code) as string, fy, ord)), nm = ["", "1분기", "반기", "3분기"][ord];
      if (!f) { out.push(`${nm} 목록에 없음`); continue; }
      const b = await get("document.xml", `rcept_no=${f.no}`), x = b.subarray(0, 2).toString() === "PK" ? mainXml(b, f.no) : null;
      out.push(`${nm} ${x ? `${termFreq(x).hangul}(표 포함 ${hangulAll(x)})` : b.subarray(0, 2).toString() === "PK" ? `본문 이름 다름(${new AdmZip(b).getEntries().map((e) => `${e.entryName} ${(e.header.size / 1024).toFixed(0)}KiB`).slice(0, 4).join(", ")})` : "zip 아님"}`);
    }
    console.log(`  ${code} FY${fy}: ${out.join(" · ")}`);
  }

  console.log("\n[라] 2001~2010 확인 가능 여부: 거래대금 상위 200에 든 적 있는 회사 20개(끝난 회사 10 + 계속 10)");
  const o = await loadHoldout(), everU = new Set<string>();
  for (const d of o.h.monthEnds) if (d >= "2001-01-01") {
    const mp = o.k.membAt(d), c: { code: string; v: number }[] = [];
    for (const s of o.h.stocks) { const i = s.idx.get(d); if (i !== undefined && !o.k.excluded.has(s.code) && mp?.has(s.code) && s.mcapRow[i] > 0) c.push({ code: s.code, v: s.mcapRow[i] }); }
    for (const x of c.sort((a, b) => b.v - a.v).slice(0, 200)) everU.add(x.code);
  }
  const all = [...everU].sort(), noCorp = all.filter((c) => !corpOf.has(c)), rand = mulberry32(SEED), pick = (l: string[], n: number): string[] => { const p = [...l], r: string[] = []; while (p.length && r.length < n) r.push(p.splice(Math.floor(rand() * p.length), 1)[0]); return r; };
  const ended = (c: string): boolean => (o.lastRaw.get(c) ?? "") < "2010-12-01", gone = pick(all.filter((c) => ended(c) && corpOf.has(c)), 10), live = pick(all.filter((c) => !ended(c) && corpOf.has(c)), 10);
  console.log(`  대상 ${all.length}개사(끝난 회사 ${all.filter(ended).length}), DART 고유번호 없음 ${noCorp.length}(끝난 회사 ${noCorp.filter(ended).length})`);
  const FY = [2000, 2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 2009], cnt = new Map<number, { need: number; have: number }>(FY.map((y) => [y, { need: 0, have: 0 }]));
  for (const [g, l] of [["끝난", gone], ["계속", live]] as const) for (const code of l) {
    const f = await annual(corpOf.get(code) as string, "19990101", "20111231"), d = o.rawDates.get(code) ?? [], a = d[0] ?? "9999", b = d[d.length - 1] ?? "0000", have = new Set(f.map(nameFy));
    for (const y of FY) if (a <= `${y}-12-20` && b >= `${y + 1}-04-15`) { const c = cnt.get(y) as { need: number; have: number }; c.need++; if (have.has(y)) c.have++; }
    const out: string[] = [];
    for (const y of [2001, 2004, 2007]) {
      if (!(a <= `${y}-12-20` && b >= `${y + 1}-04-15`)) { out.push(`FY${y} 상장 전후`); continue; }
      const x = first(f, y, true);
      if (!x) { out.push(`FY${y} 접수 없음`); continue; }
      const buf = await get("document.xml", `rcept_no=${x.rcept_no}`), t = buf.subarray(0, 2).toString() === "PK" ? mainXml(buf, x.rcept_no) : null;
      out.push(`FY${y} ${t ? `한글 ${termFreq(t).hangul}(표 포함 ${hangulAll(t)})` : buf.subarray(0, 2).toString() === "PK" ? `본문 이름 다름(${new AdmZip(buf).getEntries().map((e) => e.entryName).slice(0, 3).join(",")})` : "zip 아님"}`);
    }
    console.log(`  ${g} ${code} 가격 ${a}~${b} 접수된 회계연도 ${[...have].filter((x) => x !== null).sort().join(",")} | ${out.join(" · ")}`);
  }
  console.log(`  회계연도별 사업보고서가 있는 비율(상장 중이던 회사 가운데): ${FY.map((y) => `${y} ${cnt.get(y)?.have}/${cnt.get(y)?.need}`).join(" · ")}`);
  console.log(`\nDART 호출 ${calls}건, 저장 없음`);
}
main().catch((e) => { console.error((e as Error).message); process.exit(1); });
