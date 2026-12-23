/**
 * [임시 연구 — 병합 금지] 자율 회차 3: DART 사업보고서 원문 표본 점검(판정 기준 docs/research/dart-text-probe.md, 결과 보기 전 고정).
 * 호출: DART_API_KEY_3 500건 이내, 간격 2초. 저장 없음, DB 쓰기 0, 키 값 출력 없음, 수익률 계산 없음.
 */
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { mainXml, termFreq, cosine, jaccard } from "@/lib/reportText";
import { loadHarness, loadK200P, selectAll, SNAP_END } from "./researchHarness";

const DART = "https://opendart.fss.or.kr/api";
const CAP = 500, SEED = 20261223;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
let calls = 0;

async function get(path: string, q: string): Promise<Buffer> {
  for (let a = 1; ; a++) {
    if (calls >= CAP) throw new Error("표본 호출 상한");
    calls++;
    try {
      const r = await fetch(`${DART}/${path}?crtfc_key=${process.env.DART_API_KEY_3}&${q}`, { signal: AbortSignal.timeout(90_000) });
      const b = Buffer.from(await r.arrayBuffer());
      await sleep(2000);
      return b;
    } catch (e) {
      console.log(`  (요청 실패 ${path} ${a}회: ${(e as Error).name})`);
      if (a >= 3) throw new Error(`DART 요청 3회 실패: ${(e as Error).name}`);
      await sleep(5000);
    }
  }
}
function rng(seed: number): () => number { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

interface Filing { report_nm: string; rcept_no: string; rcept_dt: string }
interface Doc { code: string; fy: number; group: string; ok: boolean; why: string; hangul: number; tf?: Map<string, number>; rcept?: string }

async function main(): Promise<void> {
  if (!SNAP_END) throw new Error("고정 스냅샷 모드 필요");
  if (!process.env.DART_API_KEY_3) throw new Error("DART_API_KEY_3 없음");
  console.log(`사업보고서 원문 표본 점검 ${new Date().toISOString()}`);
  const h = await loadHarness(), { kAt } = await loadK200P(h);
  const years = new Map<string, Set<number>>(), lastDate = new Map<string, string>();
  for (const d of h.monthEnds) if (d >= "2011-01-01") for (const s of kAt(d)) {
    if (!years.has(s.code)) years.set(s.code, new Set());
    years.get(s.code)!.add(Number(d.slice(0, 4)));
    lastDate.set(s.code, s.dates[s.dates.length - 1]);
  }
  const corpRows = await selectAll<Record<string, unknown>>("dart_corp_codes", (f, t) => supabaseAdmin.from("dart_corp_codes").select("stock_code, corp_code").range(f, t));
  const corpOf = new Map(corpRows.map((r) => [String(r.stock_code), String(r.corp_code)]));
  const AdmZip = (await import("adm-zip")).default;
  const z = new AdmZip(await get("corpCode.xml", "x=1")); let cx = ""; for (const e of z.getEntries()) cx += e.getData().toString("utf-8");
  for (const m of cx.matchAll(/<corp_code>(\d+)<\/corp_code>\s*<corp_name>[^<]*<\/corp_name>\s*(?:<corp_eng_name>[^<]*<\/corp_eng_name>\s*)?<stock_code>([^<]*)<\/stock_code>/g)) { const c = m[2].trim(); if (c && !corpOf.has(c)) corpOf.set(c, m[1]); }

  const all = [...years.keys()].sort();
  const noCorp = all.filter((c) => !corpOf.has(c));
  console.log(`K200P(2011~) ${all.length}개사, 고유번호 없음 ${noCorp.length}`);
  const rand = rng(SEED);
  const pick = (pool: string[], n: number): string[] => { const p = [...pool], out: string[] = []; while (p.length && out.length < n) out.push(p.splice(Math.floor(rand() * p.length), 1)[0]); return out; };
  const live = pick(all.filter((c) => lastDate.get(c)! >= "2026-10-01"), 20);
  const gone = pick(all.filter((c) => lastDate.get(c)! < "2025-01-01"), 20);
  const early = pick(all.filter((c) => (years.get(c)!.has(2011) || years.get(c)!.has(2012)) && !live.includes(c) && !gone.includes(c)), 20);
  const want: { code: string; fy: number; group: string }[] = [];
  for (const [group, list] of [["계속", live], ["소멸", gone]] as const) for (const code of list) {
    const ys = [...years.get(code)!].sort(); const y = ys[Math.floor(rand() * ys.length)];
    want.push({ code, fy: y - 2, group }, { code, fy: y - 1, group });
  }
  for (const code of early) want.push({ code, fy: 2009, group: "초기" }, { code, fy: 2010, group: "초기" });

  const lists = new Map<string, Filing[]>();
  const docs: Doc[] = [];
  for (const w of want) {
    const corp = corpOf.get(w.code);
    if (!corp) { docs.push({ ...w, ok: false, why: "고유번호 없음", hangul: 0 }); continue; }
    if (!lists.has(w.code)) {
      const j = JSON.parse((await get("list.json", `corp_code=${corp}&bgn_de=20090101&end_de=20261026&pblntf_detail_ty=A001&last_reprt_at=N&page_count=100`)).toString("utf-8")) as { status: string; list?: Filing[] };
      lists.set(w.code, j.list ?? []);
    }
    const orig = lists.get(w.code)!.filter((f) => { const m = /^사업보고서\s*\((\d{4})\.(\d{2})\)/.exec(f.report_nm.trim()); return m && Number(m[1]) === w.fy; }).sort((a, b) => a.rcept_no.localeCompare(b.rcept_no))[0];
    if (!orig) { docs.push({ ...w, ok: false, why: `원본 없음(목록 ${lists.get(w.code)!.length}건)`, hangul: 0 }); continue; }
    const b = await get("document.xml", `rcept_no=${orig.rcept_no}`);
    if (b.subarray(0, 2).toString() !== "PK") { docs.push({ ...w, ok: false, why: `zip 아님: ${b.toString("utf-8").replace(/\s+/g, " ").slice(0, 120)}`, hangul: 0 }); continue; }
    const xml = mainXml(b, orig.rcept_no);
    if (!xml) { docs.push({ ...w, ok: false, why: "본문 파일 없음", hangul: 0 }); continue; }
    const { tf, hangul } = termFreq(xml);
    docs.push({ ...w, ok: true, why: "", hangul, tf, rcept: orig.rcept_no });
    console.log(`  ${w.group} ${w.code} FY${w.fy} 접수 ${orig.rcept_dt} zip ${(b.length / 1024).toFixed(0)}KiB 한글 ${hangul} 어휘 ${tf.size}`);
  }
  for (const d of docs.filter((x) => !x.ok)) console.log(`  실패 ${d.group} ${d.code} FY${d.fy}: ${d.why}`);

  const rate = (l: Doc[]): string => `${l.filter((d) => d.ok).length}/${l.length} = ${(100 * l.filter((d) => d.ok).length / l.length).toFixed(1)}%`;
  console.log(`P1 전체 ${rate(docs)} (기준 95)`);
  console.log(`P2 소멸 ${rate(docs.filter((d) => d.group === "소멸"))} (기준 90)`);
  console.log(`P3 FY2008~2011 ${rate(docs.filter((d) => d.fy >= 2008 && d.fy <= 2011))} (기준 90, 40건 이상)`);
  const okd = docs.filter((d) => d.ok);
  const long = okd.filter((d) => d.hangul >= 20000).length;
  console.log(`P4 한글 20,000자 이상 ${long}/${okd.length} = ${(100 * long / okd.length).toFixed(1)}% (기준 95)`);
  let pairs = 0, win = 0; const own: number[] = [], oth: number[] = [], jac: number[] = [];
  for (const d of okd) {
    const prev = okd.find((x) => x.code === d.code && x.fy === d.fy - 1);
    if (!prev) continue;
    const others = pick(okd.filter((x) => x.fy === d.fy - 1 && x.code !== d.code).map((x) => x.code), 5).map((c) => okd.find((x) => x.code === c && x.fy === d.fy - 1)!);
    if (!others.length) continue;
    const s = cosine(d.tf!, prev.tf!), o = others.reduce((a, x) => a + cosine(d.tf!, x.tf!), 0) / others.length;
    pairs++; if (s > o) win++; own.push(s); oth.push(o); jac.push(jaccard(d.tf!, prev.tf!));
  }
  const q = (a: number[]): string => { const s = [...a].sort((x, y) => x - y); return [0, 0.25, 0.5, 0.75, 1].map((p) => s[Math.floor(p * (s.length - 1))]?.toFixed(3)).join(" / "); };
  console.log(`P5 같은 회사 전년 > 다른 회사 평균: ${win}/${pairs} = ${(100 * win / pairs).toFixed(1)}% (기준 95)`);
  console.log(`  같은 회사 코사인(최소/25/중앙/75/최대) ${q(own)}\n  다른 회사 코사인 ${q(oth)}\n  같은 회사 자카드 ${q(jac)}`);
  let need = 0; for (const c of all) { const ys = [...years.get(c)!]; const fys = new Set<number>(); for (const y of ys) { fys.add(y - 1); fys.add(y - 2); if (y >= 2011) fys.add(y - 3); } need += [...fys].filter((f) => f >= 2008 && f <= 2025).length + 1; }
  console.log(`P6 전체 수집 추정 호출 ${need} (기준 16,000 이하)`);
  console.log(`DART 호출 ${calls}`);
}
main().catch((e) => { console.error((e as Error).message); process.exit(1); });
