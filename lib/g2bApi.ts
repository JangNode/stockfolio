/**
 * [임시 연구 — 병합 금지] 공공데이터포털 조달청 API 호출 도우미(PROTOCOL §9-14, docs/research/g2b-probe.md).
 * 키 값과 키가 든 요청 주소는 출력하지 않는다. 하루 호출 수는 Storage research/g2b/calls.json에 KST 날짜별로 센다.
 */
import { downloadBuf, uploadBuf, kstDate } from "@/lib/nBookStore";

const HOST = "https://apis.data.go.kr/1230000";
export type G2bService = "CntrctInfoService" | "PubDataOpnStdService" | "ScsbidInfoService";
const DIR: Record<G2bService, string> = { CntrctInfoService: "ao", PubDataOpnStdService: "ao", ScsbidInfoService: "as" };
/** 하루 상한 = 개발계정 한도의 95%(PROTOCOL §9-16. 안내 화면 2026-12-25: 계약정보서비스 1,000 · 개방표준서비스 10,000 · 낙찰정보서비스 1,000). */
export const G2B_DAY_CAP: Record<G2bService, number> = { CntrctInfoService: 950, PubDataOpnStdService: 9500, ScsbidInfoService: 950 };
const CALLS = "research/g2b/calls.json", GAP_MS = 2000, TIMEOUT_MS = 180_000, RETRY = 2;

export interface G2bRes { code: string; msg: string; total: number; items: Record<string, unknown>[]; bytes: number; ms: number }
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const raw = (process.env.DATA_GO_KR_KEY ?? "").trim();
export const hasG2bKey = raw !== "";
const enc = raw.includes("%") ? raw : encodeURIComponent(raw);
export function scrub(s: string): string {
  let t = s;
  for (const k of new Set([raw, enc, encodeURIComponent(raw), raw.includes("%") ? decodeURIComponent(raw) : raw])) if (k) t = t.split(k).join("[키]");
  return t.replace(/serviceKey=[^&\s"'<]+/gi, "serviceKey=[키]");
}

let counts: Record<string, number> | null = null, last = 0; // 날짜는 부를 때마다 다시 본다(자정을 넘기는 실행)
export async function loadCalls(): Promise<Record<string, number>> {
  if (!counts) { const b = await downloadBuf(CALLS); counts = b ? (JSON.parse(Buffer.from(b).toString("utf-8")) as Record<string, number>) : {}; }
  return counts;
}
export async function saveCalls(): Promise<void> { if (counts) await uploadBuf(CALLS, Buffer.from(JSON.stringify(counts))); }
export const usedToday = (s: G2bService): number => counts?.[`${kstDate()}|${s}`] ?? 0;

interface Envelope { response?: { header?: { resultCode?: string; resultMsg?: string }; body?: { totalCount?: number | string; items?: unknown } } }
const parseJson = (t: string): Envelope | null => { try { return JSON.parse(t) as Envelope; } catch { return null; } }; // XML 오류 응답이면 null

export async function g2b(service: G2bService, op: string, params: Record<string, string | number>): Promise<G2bRes> {
  const c = await loadCalls();
  const q = Object.entries(params).map(([a, b]) => `${a}=${encodeURIComponent(String(b))}`).join("&");
  let err = "";
  for (let a = 0; a <= RETRY; a++) {
    const k = `${kstDate()}|${service}`;
    if ((c[k] ?? 0) >= G2B_DAY_CAP[service]) throw new Error(`오늘 호출 상한 ${G2B_DAY_CAP[service]}건(${service})`);
    await sleep(Math.max(0, last + GAP_MS - Date.now()) + (a ? 10_000 * a : 0));
    c[k] = (c[k] ?? 0) + 1;
    const t0 = Date.now();
    try {
      const r = await fetch(`${HOST}/${DIR[service]}/${service}/${op}?serviceKey=${enc}&type=json&${q}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      const text = await r.text(), ms = Date.now() - t0;
      last = Date.now();
      const j = parseJson(text);
      if (j?.response?.header) {
        const it = j.response.body?.items, arr = Array.isArray(it) ? it : Array.isArray((it as { item?: unknown[] } | undefined)?.item) ? (it as { item: unknown[] }).item : [];
        return { code: String(j.response.header.resultCode ?? ""), msg: String(j.response.header.resultMsg ?? ""), total: Number(j.response.body?.totalCount ?? 0), items: arr as Record<string, unknown>[], bytes: text.length, ms };
      }
      const code = /<returnReasonCode>(\d+)</.exec(text)?.[1] ?? /"resultCode"\s*:\s*"?(\d+)/.exec(text)?.[1] ?? `HTTP${r.status}`;
      const msg = /<returnAuthMsg>([^<]+)</.exec(text)?.[1] ?? scrub(text).replace(/\s+/g, " ").slice(0, 200);
      if (r.status < 500) return { code, msg: scrub(msg), total: 0, items: [], bytes: text.length, ms };
      err = `${code} ${scrub(msg)}`;
    } catch (e) { last = Date.now(); err = scrub(`${(e as Error).name} ${(e as Error).message} ${(e as { cause?: { code?: string } }).cause?.code ?? ""}`); }
    console.log(`  (요청 실패 ${op} ${a + 1}회: ${err.slice(0, 160)})`);
  }
  throw new Error(`요청 ${RETRY + 1}회 실패: ${op} ${err.slice(0, 160)}`);
}

export interface CorpPart { type: string; name: string; share: number; biz: string }
/** corpList "[순번^업체구분^공동도급^업체명^대표자명^국적명^지분율^채권자명^담당자성명^사업자등록번호],…" → 이름·전화 등 개인정보 칸은 버린다. */
export function parseCorps(v: unknown): CorpPart[] {
  const out: CorpPart[] = [];
  for (const m of String(v ?? "").matchAll(/\[(\d+\^[^\]]*)\]/g)) {
    const f = m[1].split("^");
    out.push({ type: f[1] ?? "", name: f[3] ?? "", share: Number(String(f[6] ?? "").replace(/[^0-9.]/g, "")), biz: String(f[f.length - 1] ?? "").replace(/\D/g, "") });
  }
  return out;
}
