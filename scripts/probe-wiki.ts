/**
 * [임시 연구 — 병합 금지] 자율 회차 2: 위키백과 조회수 자료 점검(PROTOCOL §9-8 ③, 기준 docs/research/wiki-attention-probe.md, 결과 보기 전 고정).
 * 호출: Wikimedia 공개 API만(키·로그인 없음). 저장: Storage research/wiki/probe.json(대응표·받은 조회수, 다시 요청하지 않기 위한 것), DB 쓰기 0.
 * 2026-12-22 첫 실행은 조회수 API의 HTTP 429로 중단(W5 미확인) → §9-9에 따라 24시간 뒤 1회 재시도. 조회수 요청 간격 10초, 429의 Retry-After를 지킨다.
 */
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { uploadBuf } from "@/lib/nBookStore";
import { loadHarness, loadK200P, selectAll, SNAP_END } from "./researchHarness";

const UA = "research-probe/0.1 (academic research)";
const GAP_MS = 2000, VIEW_GAP_MS = 10_000, SEED = 20261222, FROM = "2015-08-01", W5_FROM = "2016-08-01", SAMPLE = 100;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
let calls = 0, last = 0, netFail = 0;
/** 반환 null = 404(자료 없음). 그 밖의 실패는 3회 연속이면 중단. */
async function get(url: string): Promise<string | null> {
  for (let a = 1; a <= 2; a++) {
    const wait = last + (url.includes("/metrics/pageviews/") ? VIEW_GAP_MS : GAP_MS) - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now(); calls++;
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json,text/html" }, signal: AbortSignal.timeout(60_000) });
      if (r.status === 404) { netFail = 0; return null; }
      if (r.status === 429) { const s = Number(r.headers.get("retry-after") ?? 0); console.log(`  (429, Retry-After ${s}초)`); if (s > 0 && s <= 600) await sleep(s * 1000); }
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      netFail = 0;
      return await r.text();
    } catch (e) {
      console.log(`  (요청 실패 ${a}회 ${url.slice(0, 90)}: ${(e as Error).message.slice(0, 80)})`);
      if (++netFail >= 3) throw new Error("접속 실패 3회 연속 — 중단");
    }
  }
  return null;
}
async function page(url: string, re: RegExp, max: number): Promise<void> {
  const t0 = await get(url);
  const t = (t0 ?? "").replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();
  console.log(`=== ${url} → 본문 ${t.length}자 ===`);
  let prev = -600, n = 0;
  for (const m of t.matchAll(re)) { const i = m.index ?? 0; if (i - prev < 400 || n >= max) continue; console.log(`  …${t.slice(Math.max(0, i - 150), i + 300)}…`); prev = i; n++; }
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
  await page("https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_User-Agent_Policy", /(User-Agent|automated|bot)/g, 4);
  await page("https://wikitech.wikimedia.org/wiki/Robot_policy", /(automated|rate|User-Agent|login|logged)/g, 6);
  await page("https://wikimedia.org/api/rest_v1/", /(Terms of Use|license|CC0|limit)/g, 5);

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
  const raw: Record<string, unknown> = {};
  const save = (): Promise<void> => uploadBuf("research/wiki/probe.json", Buffer.from(JSON.stringify({ map: [...map], redirects: [...redirects], views: raw })));
  await save();
  for (const c of pick) {
    const main = map.get(c)!.title, s = new Set<string>();
    for (const t of [main, ...(redirects.get(main) ?? [])]) {
      const u = await get(`https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/ko.wikipedia/all-access/user/${encodeURIComponent(t.replace(/ /g, "_"))}/monthly/2015070100/2026110100`);
      // 문서 생성 판정은 현재 제목과 넘겨주기 제목의 조회 기록이 있는 첫 달(생성 전에는 기록이 없거나 아주 적다).
      raw[t] = JSON.parse(u ?? "{}");
      for (const it of (JSON.parse(u ?? "{}") as { items?: { timestamp: string; views: number }[] }).items ?? []) if (it.views > 0) s.add(`${it.timestamp.slice(0, 4)}-${it.timestamp.slice(4, 6)}`);
    }
    have.set(c, s);
    await save();
  }
  const smS = sm.filter((x) => x.d >= W5_FROM && have.has(x.code));
  const ok = smS.filter((x) => { const s = have.get(x.code)!, ym = x.d.slice(0, 7); for (let k = 0; k < 12; k++) if (!s.has(ymAdd(ym, -k))) return false; return true; });
  console.log(`W5 표본 종목-월 중 직전 12개월 조회수가 모두 있음: ${pct(ok.length, smS.length)} (기준 90%)`);
  const firsts = pick.map((c) => [...have.get(c)!].sort()[0] ?? "없음");
  console.log(`표본 문서의 첫 조회 달: ${[...new Set(firsts)].sort().map((m) => `${m} ${firsts.filter((x) => x === m).length}`).join(" · ")}`);
  console.log(`Wikimedia 호출 ${calls}건`);
}

main().catch((e) => { console.error((e as Error).message); process.exit(1); });
