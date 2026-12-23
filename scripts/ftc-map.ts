// [임시 연구 — 병합 금지] 공정위 명단의 법인등록번호 → 상장 종목코드(DART 기업개황 jurir_no 정확 일치). 후보는 정규화 이름이 같은 상장 고유번호만. DART 간격 2초, 응답은 Storage에 저장해 다시 요청하지 않는다.
import { readFileSync } from "node:fs";
import AdmZip from "adm-zip";
import { downloadBuf, uploadBuf } from "@/lib/nBookStore";
import { normStakeName } from "@/lib/stakeNames";

const DART = "https://opendart.fss.or.kr/api", CACHE = "research/ftc-group/dart_company.json";
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
type Row = [string, string, string];
interface Corp { corp: string; stock: string; name: string }

async function get(path: string, q: string): Promise<Buffer> {
  const r = await fetch(`${DART}/${path}?crtfc_key=${process.env.DART_API_KEY_3}&${q}`, { signal: AbortSignal.timeout(90_000) });
  const b = Buffer.from(await r.arrayBuffer());
  await sleep(2000);
  return b;
}

async function main(): Promise<void> {
  if (!process.env.DART_API_KEY_3) throw new Error("DART_API_KEY_3 없음");
  const parsed = JSON.parse(readFileSync("/tmp/ftc/parsed.json", "utf-8")) as Record<string, Row[]>;
  const names = new Map<string, Set<string>>();
  for (const rows of Object.values(parsed)) for (const [, n, j] of rows) { if (!names.has(j)) names.set(j, new Set()); const k = normStakeName(n); if (k) names.get(j)!.add(k); }
  let cx = ""; for (const e of new AdmZip(await get("corpCode.xml", "x=1")).getEntries()) cx += e.getData().toString("utf-8");
  const byName = new Map<string, Corp[]>();
  let nListed = 0;
  for (const m of cx.matchAll(/<corp_code>(\d+)<\/corp_code>\s*<corp_name>([^<]*)<\/corp_name>\s*(?:<corp_eng_name>[^<]*<\/corp_eng_name>\s*)?<stock_code>([^<]*)<\/stock_code>/g)) {
    const stock = m[3].trim(); if (!stock) continue;
    nListed++;
    const k = normStakeName(m[2].replace(/&amp;/g, "&")); if (!byName.has(k)) byName.set(k, []);
    byName.get(k)!.push({ corp: m[1], stock, name: m[2] });
  }
  const cand = new Map<string, Corp>();
  for (const set of names.values()) for (const k of set) for (const c of byName.get(k) ?? []) cand.set(c.corp, c);
  const prev = await downloadBuf(CACHE);
  const cache: Record<string, string> = prev ? (JSON.parse(Buffer.from(prev).toString("utf-8")) as Record<string, string>) : {};
  console.log(`법인등록번호 ${names.size}개 · DART 상장 고유번호 ${nListed} · 이름 후보 ${cand.size}(저장된 응답 ${Object.keys(cache).length})`);
  let calls = 0; const statuses = new Map<string, number>();
  try {
    for (const c of [...cand.values()].sort((a, b) => a.corp.localeCompare(b.corp))) {
      if (cache[c.corp] !== undefined) continue;
      const j = JSON.parse((await get("company.json", `corp_code=${c.corp}`)).toString("utf-8")) as { status: string; jurir_no?: string };
      calls++; statuses.set(j.status, (statuses.get(j.status) ?? 0) + 1);
      if (j.status === "020") throw new Error("DART 호출 한도(020)");
      if (j.status === "000" || j.status === "013") cache[c.corp] = (j.jurir_no ?? "").replace(/\D/g, "");
    }
  } finally {
    await uploadBuf(CACHE, Buffer.from(JSON.stringify(cache)));
    console.log(`DART company.json ${calls}건(상태 ${JSON.stringify([...statuses])}) · 응답 저장 ${Object.keys(cache).length}`);
  }
  const jidStock = new Map<string, string>(); let dup = 0;
  for (const c of cand.values()) { const j = cache[c.corp]; if (j && names.has(j)) { if (jidStock.has(j) && jidStock.get(j) !== c.stock) dup++; jidStock.set(j, c.stock); } }
  const years: Record<string, Record<string, string>> = {};
  console.log(`법인등록번호 일치 ${jidStock.size}개 회사(번호 하나에 종목 둘 ${dup}건)`);
  for (const [y, rows] of Object.entries(parsed)) {
    const m: Record<string, string> = {};
    for (const [g, , j] of rows) { const s = jidStock.get(j); if (s) m[s] = g; }
    years[y] = m;
    const size = new Map<string, number>(); for (const g of Object.values(m)) size.set(g, (size.get(g) ?? 0) + 1);
    const nameOnly = new Set(rows.filter(([, n, j]) => !jidStock.has(j) && byName.has(normStakeName(n))).map(([, , j]) => j)).size;
    console.log(`${y}: 회사 ${rows.length} · 상장 연결 ${Object.keys(m).length} · 상장 2곳 이상 집단 ${[...size.values()].filter((v) => v >= 2).length} · 이름은 같지만 번호가 달라 버림 ${nameOnly}`);
  }
  await uploadBuf("research/ftc-group/groups.json", Buffer.from(JSON.stringify({ years })));
  console.log("Storage 저장: research/ftc-group/groups.json");
}
main().catch((e) => { console.error(e instanceof Error ? `${e.name} ${e.message} ${String((e as { cause?: unknown }).cause ?? "")}` : e); process.exit(1); });
