/**
 * [임시 연구 — 병합 금지] 위키백과 조회수 수집(WAT1·WAT2, 사전등록 docs/research/queue-20261223-wat.md). 점검 W1~W5 통과 뒤 수집.
 * 호출: Wikimedia 공개 API만(키·로그인 없음). 저장: Storage research/wiki/views.json 한 사본, DB 쓰기 0. 점검에서 받은 자료(probe.json)는 다시 요청하지 않는다.
 * 요청 간격: 조회수 10초, 그 밖 2초. 429는 Retry-After가 있을 때 한 번만 기다리고 두 번째 429는 중단(저장분 유지). 연결·5xx 실패는 같은 요청 3회면 중단.
 * 작업 시간 한도를 넘으면 저장하고 정상 종료한다(다시 실행하면 이어서 받는다).
 */
import { downloadBuf, uploadBuf } from "@/lib/nBookStore";

const UA = "research-probe/0.1 (academic research)";
const GAP_MS = 2000, VIEW_GAP_MS = 10_000, BUDGET_MS = 280 * 60_000, SAVE_EVERY = 20;
const PROBE = "research/wiki/probe.json", OUT = "research/wiki/views.json";
const API = "https://ko.wikipedia.org/w/api.php?format=json&formatversion=2&action=query";
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
let calls = 0, last = 0, n429 = 0;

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
    if (status === 429) {
      if (++n429 > 1 || !(retryAfter > 0 && retryAfter <= 600)) throw new Error("429 — 중단(저장분 유지)");
      await sleep(retryAfter * 1000);
    } else {
      if (a >= 3) throw new Error("같은 요청 3회 실패 — 중단(저장분 유지)");
      await sleep(30_000);
    }
  }
}

type Views = Record<string, [string, number][]>;
interface Store { map: [string, { title: string; how: string }][]; redirects: [string, string[]][]; views: Views }
interface Q { query?: { pages?: { title: string; redirects?: { title: string }[] }[] }; continue?: Record<string, string> }
const readJson = async <T>(path: string): Promise<T | null> => { const b = await downloadBuf(path); return b ? (JSON.parse(Buffer.from(b).toString("utf-8")) as T) : null; };

async function main(): Promise<void> {
  const t0 = Date.now();
  const probe = await readJson<Store>(PROBE);
  if (!probe?.map || !probe.views) throw new Error("probe.json 없음 또는 불완전 — 중단");
  const prev = await readJson<Store>(OUT);
  const store: Store = prev ?? { map: probe.map, redirects: probe.redirects, views: { ...probe.views } };
  const save = async (): Promise<void> => { await uploadBuf(OUT, Buffer.from(JSON.stringify(store))); };
  await save();
  const rd = new Map(store.redirects);
  const titles = [...new Set(store.map.map(([, v]) => v.title))].sort();
  const need = titles.filter((t) => !rd.has(t));
  console.log(`대응 종목 ${store.map.length}, 문서 ${titles.length}, 넘겨주기 미확인 ${need.length}, 받은 제목 ${Object.keys(store.views).length}`);
  for (let i = 0; i < need.length; i += 50) {
    const chunk = need.slice(i, i + 50), got = new Map<string, string[]>(chunk.map((t) => [t, []]));
    let cont: Record<string, string> | undefined = {};
    while (cont) {
      const q: string = Object.entries(cont).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join("");
      const j = JSON.parse((await get(`${API}&prop=redirects&rdlimit=500&rdnamespace=0&titles=${encodeURIComponent(chunk.join("|"))}${q}`)) ?? "{}") as Q;
      for (const p of j.query?.pages ?? []) got.set(p.title, [...(got.get(p.title) ?? []), ...(p.redirects ?? []).map((x) => x.title)]);
      cont = j.continue;
    }
    for (const [t, v] of got) rd.set(t, v);
    store.redirects = [...rd];
    await save();
  }
  const queue = [...new Set(titles.flatMap((t) => [t, ...(rd.get(t) ?? [])]))].filter((t) => store.views[t] === undefined);
  console.log(`조회수 요청 예정 ${queue.length}건(약 ${((queue.length * VIEW_GAP_MS) / 3_600_000).toFixed(1)}시간)`);
  let done = 0;
  try {
    for (const t of queue) {
      if (Date.now() - t0 > BUDGET_MS) break;
      const u = await get(`https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/ko.wikipedia/all-access/user/${encodeURIComponent(t.replace(/ /g, "_"))}/monthly/2015070100/2026110100`);
      store.views[t] = ((JSON.parse(u ?? "{}") as { items?: { timestamp: string; views: number }[] }).items ?? []).map((it) => [`${it.timestamp.slice(0, 4)}-${it.timestamp.slice(4, 6)}`, it.views]);
      if (++done % SAVE_EVERY === 0) await save();
      if (done % 200 === 0) console.log(`  ${done}/${queue.length}, 누적 호출 ${calls}`);
    }
  } finally {
    await save();
    console.log(`이번 실행 ${done}건, 남은 ${queue.length - done}건 | Wikimedia 호출 ${calls}건, 429 ${n429}회 | 저장 ${(Buffer.byteLength(JSON.stringify(store)) / 1048576).toFixed(3)} MiB`);
  }
}

main().catch((e) => { console.error((e as Error).message); process.exit(1); });
