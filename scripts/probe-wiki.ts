/**
 * [임시 연구 — 병합 금지] 자율 회차 2: 위키백과 조회수 자료 점검(PROTOCOL §9-8 ③, 기준 docs/research/wiki-attention-probe.md, 결과 보기 전 고정).
 * 호출: Wikimedia 공개 API만(키·로그인 없음). 저장: Storage research/wiki/probe.json(대응표·받은 조회수, 다시 요청하지 않기 위한 것), DB 쓰기 0.
 * 2026-12-22 첫 실행은 조회수 API의 HTTP 429로 중단(W5 미확인) → §9-9에 따라 24시간 뒤 1회 재시도. 조회수 요청 간격 10초, 429의 Retry-After를 지킨다.
 */
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { downloadBuf, uploadBuf } from "@/lib/nBookStore";
import { loadHarness, loadK200P, selectAll, SNAP_END } from "./researchHarness";

const UA = "research-probe/0.1 (academic research)";
const GAP_MS = 2000, VIEW_GAP_MS = 10_000, SEED = 20261222, FROM = "2015-08-01", W5_FROM = "2016-08-01", SAMPLE = 100;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
let calls = 0, last = 0, n429 = 0;
/**
 * 반환 null = 404(자료 없음). 실패를 "자료 없음"으로 바꾸지 않는다.
 * 1회 재시도 규칙(§9-9): 429는 Retry-After가 있을 때 한 번만 기다려 같은 요청을 다시 보낸다. Retry-After 없는 429, 두 번째 429, 같은 요청의 두 번째 실패는 전체 중단(접는다).
 */
async function get(url: string): Promise<string | null> {
  for (let a = 1; ; a++) {
    const wait = last + (url.includes("/metrics/pageviews/") ? VIEW_GAP_MS : GAP_MS) - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now(); calls++;
    let status = 0, retryAfter = 0, why = "";
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(60_000) });
      status = r.status;
      if (status === 404) return null;
      if (r.ok) return await r.text();
      retryAfter = Number(r.headers.get("retry-after") ?? 0);
      why = `HTTP ${status}`;
    } catch (e) { why = (e as Error).message.slice(0, 80); }
    console.log(`  (요청 실패 ${a}회 ${url.slice(0, 90)}: ${why}${status === 429 ? `, Retry-After ${retryAfter}초` : ""}, 누적 호출 ${calls})`);
    if (status === 429 && (++n429 > 1 || !(retryAfter > 0 && retryAfter <= 600))) throw new Error("429 — 재시도 규칙에 따라 중단(접는다)");
    if (a >= 2) throw new Error("같은 요청 2회 실패 — 중단(접는다)");
    if (status === 429) await sleep(retryAfter * 1000);
  }
}

const API = "https://ko.wikipedia.org/w/api.php?format=json&formatversion=2&action=query";
interface Page { title: string; missing?: boolean; pageprops?: { disambiguation?: string }; redirects?: { title: string }[] }
interface Q { query?: { pages?: Page[]; redirects?: { from: string; to: string }[]; normalized?: { from: string; to: string }[] }; continue?: Record<string, string> }
const clean = (n: string): string => n.replace(/\(주\)|㈜|주식회사/g, "").replace(/\s+/g, "");

/** 제목 목록 → 실제 문서 제목(넘겨주기 따라감, 동음이의·없음 제외). */
async function byTitle(names: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (let i = 0; i < names.length; i += 50) {
    const chunk = names.slice(i, i + 50);
    const t = await get(`${API}&redirects=1&prop=pageprops&ppprop=disambiguation&titles=${encodeURIComponent(chunk.join("|"))}`);
    const j = JSON.parse(t ?? "{}") as Q;
    const step = (m: { from: string; to: string }[] | undefined, x: string): string => m?.find((e) => e.from === x)?.to ?? x;
    for (const n of chunk) {
      const final = step(j.query?.redirects, step(j.query?.normalized, n));
      const p = j.query?.pages?.find((x) => x.title === final);
      if (p && !p.missing && p.pageprops?.disambiguation === undefined) out.set(n, p.title);
    }
  }
  return out;
}

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const ymAdd = (ym: string, k: number): string => { const d = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + k, 1)); return d.toISOString().slice(0, 7); };

async function main(): Promise<void> {
  if (!SNAP_END) throw new Error("고정 스냅샷 모드 필요");
  console.log(`위키백과 조회수 점검 ${new Date().toISOString()}`);
  // 저장 경로를 외부 요청 전에 확인한다(우리 코드 오류로 1회 기회를 잃지 않도록).
  const PATH = "research/wiki/probe.json";
  if (await downloadBuf(PATH)) throw new Error(`${PATH}가 이미 있음 — 외부 요청 없이 중단(저장 자료 재사용 검토)`);
  const store: Record<string, unknown> = { startedAt: new Date().toISOString() };
  const save = async (): Promise<void> => { await uploadBuf(PATH, Buffer.from(JSON.stringify(store))); };
  await save();

  const h = await loadHarness(), { kAt, nameOf } = await loadK200P(h);
  const months = h.monthEnds.filter((d) => d >= FROM && d <= h.dataEnd);
  const sm: { d: string; code: string }[] = [];
  for (const d of months) for (const s of kAt(d)) sm.push({ d, code: s.code });
  const codes = [...new Set(sm.map((x) => x.code))].sort();
  const lastOf = new Map(h.stocks.map((s) => [s.code, s.last]));
  const ended = new Set(codes.filter((c) => (Date.parse(h.dataEnd) - Date.parse(lastOf.get(c) ?? h.dataEnd)) / 86_400_000 > 30));
  console.log(`월말 ${months.length}개(${months[0]}~${months[months.length - 1]}), 종목-월 ${sm.length}, 종목 ${codes.length}(기록이 끝난 종목 ${ended.size})`);
  const corpRows = await selectAll<Record<string, unknown>>("dart_corp_codes", (f, t) => supabaseAdmin.from("dart_corp_codes").select("stock_code, corp_name").order("stock_code").range(f, t));
  const corpName = new Map(corpRows.map((r) => [String(r.stock_code), String(r.corp_name)]));

  // ① Wikidata 종목코드(P249)
  const sparql = `SELECT ?ticker ?title WHERE { { ?item p:P414 ?st . ?st ps:P414 ?ex ; pq:P249 ?ticker . } UNION { ?item wdt:P414 ?ex ; wdt:P249 ?ticker . } ?ex rdfs:label ?l . FILTER(LANG(?l)="en" && (CONTAINS(?l,"Korea") || CONTAINS(?l,"KOSDAQ") || CONTAINS(?l,"KOSPI"))) FILTER(REGEX(?ticker,"^[0-9]{6}$")) ?a schema:about ?item ; schema:isPartOf <https://ko.wikipedia.org/> ; schema:name ?title . }`;
  const wd = JSON.parse((await get(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`)) ?? "{}") as { results?: { bindings: { ticker: { value: string }; title: { value: string } }[] } };
  const wdMap = new Map<string, string>();
  for (const b of (wd.results?.bindings ?? []).sort((a, c) => (a.title.value < c.title.value ? -1 : 1))) if (!wdMap.has(b.ticker.value)) wdMap.set(b.ticker.value, b.title.value);
  console.log(`Wikidata 국내 종목코드→kowiki ${wdMap.size}건`);
  store.wikidata = [...wdMap]; await save();

  // ② 회사명 = 제목
  const rest = codes.filter((c) => !wdMap.has(c));
  const nameFor = new Map(rest.map((c) => [c, clean(corpName.get(c) ?? nameOf.get(c) ?? "")]));
  const found = await byTitle([...new Set([...nameFor.values()].filter((n) => n !== "" && !/[|#<>[\]{}]/.test(n)))]);
  const map = new Map<string, { title: string; how: string }>();
  for (const c of codes) {
    const t = wdMap.get(c);
    if (t) map.set(c, { title: t, how: "wikidata" });
    else { const f = found.get(nameFor.get(c) ?? ""); if (f) map.set(c, { title: f, how: "name" }); }
  }
  const pct = (a: number, b: number): string => `${a}/${b} = ${b ? ((100 * a) / b).toFixed(1) : "-"}%`;
  const smE = sm.filter((x) => ended.has(x.code));
  console.log(`대응 종목 ${map.size}/${codes.length} (Wikidata ${[...map.values()].filter((v) => v.how === "wikidata").length} · 이름 ${[...map.values()].filter((v) => v.how === "name").length})`);
  console.log(`W3 종목-월 대응: ${pct(sm.filter((x) => map.has(x.code)).length, sm.length)} (기준 90%)`);
  console.log(`W4 기록이 끝난 종목의 종목-월 대응: ${pct(smE.filter((x) => map.has(x.code)).length, smE.length)} (기준 80%)`);
  const miss = codes.filter((c) => !map.has(c));
  console.log(`대응 없음 ${miss.length}: ${miss.map((c) => `${c} ${corpName.get(c) ?? "?"}`).join(", ")}`);
  console.log(`이름 대응 표본: ${[...map].filter(([, v]) => v.how === "name").slice(0, 60).map(([c, v]) => `${c} ${corpName.get(c)}→${v.title}`).join(" · ")}`);

  store.map = [...map]; await save();

  // W5 문서 표본의 조회수 이력
  const r = rng(SEED), pool = [...map.keys()].sort();
  for (let i = 0; i < Math.min(SAMPLE, pool.length); i++) { const j = i + Math.floor(r() * (pool.length - i)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const pick = pool.slice(0, SAMPLE);
  const titles = pick.map((c) => map.get(c)!.title);
  const redirects = new Map<string, string[]>();
  for (let i = 0; i < titles.length; i += 50) {
    let cont: Record<string, string> | undefined = {};
    while (cont) {
      const q: string = Object.entries(cont).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join("");
      const j = JSON.parse((await get(`${API}&prop=redirects&rdlimit=500&rdnamespace=0&titles=${encodeURIComponent(titles.slice(i, i + 50).join("|"))}${q}`)) ?? "{}") as Q;
      for (const p of j.query?.pages ?? []) redirects.set(p.title, [...(redirects.get(p.title) ?? []), ...(p.redirects ?? []).map((x) => x.title)]);
      cont = j.continue;
    }
  }
  const nRd = pick.reduce((a, c) => a + (redirects.get(map.get(c)!.title)?.length ?? 0), 0);
  console.log(`표본 ${pick.length}개 문서, 넘겨주기 ${nRd}개`);
  const have = new Map<string, Set<string>>();
  const views: Record<string, [string, number][]> = {};
  store.redirects = [...redirects]; store.sample = pick; store.views = views;
  await save();
  console.log(`조회수 요청 예정 ${pick.length + nRd}건 × ${VIEW_GAP_MS / 1000}초`);
  for (const [n, c] of pick.entries()) {
    const main = map.get(c)!.title, s = new Set<string>();
    for (const t of [main, ...(redirects.get(main) ?? [])]) {
      const u = await get(`https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/ko.wikipedia/all-access/user/${encodeURIComponent(t.replace(/ /g, "_"))}/monthly/2015070100/2026110100`);
      // 문서 생성 판정은 현재 제목과 넘겨주기 제목의 조회 기록이 있는 첫 달(생성 전에는 기록이 없거나 아주 적다). 저장은 [월, 조회수]만.
      views[t] = ((JSON.parse(u ?? "{}") as { items?: { timestamp: string; views: number }[] }).items ?? []).map((it) => [`${it.timestamp.slice(0, 4)}-${it.timestamp.slice(4, 6)}`, it.views]);
      for (const [ym, v] of views[t]) if (v > 0) s.add(ym);
    }
    have.set(c, s);
    await save();
    if ((n + 1) % 20 === 0) console.log(`  표본 ${n + 1}/${pick.length}, 누적 호출 ${calls}`);
  }
  const smS = sm.filter((x) => x.d >= W5_FROM && have.has(x.code));
  const ok = smS.filter((x) => { const s = have.get(x.code)!, ym = x.d.slice(0, 7); for (let k = 0; k < 12; k++) if (!s.has(ymAdd(ym, -k))) return false; return true; });
  console.log(`W5 표본 종목-월 중 직전 12개월 조회수가 모두 있음: ${pct(ok.length, smS.length)} (기준 90%)`);
  const firsts = pick.map((c) => [...have.get(c)!].sort()[0] ?? "없음");
  console.log(`표본 문서의 첫 조회 달: ${[...new Set(firsts)].sort().map((m) => `${m} ${firsts.filter((x) => x === m).length}`).join(" · ")}`);
  console.log(`Wikimedia 호출 ${calls}건, 429 ${n429}회, 저장 ${(Buffer.byteLength(JSON.stringify(store)) / 1048576).toFixed(3)} MiB`);
}

main().catch((e) => { console.error((e as Error).message); process.exit(1); });
