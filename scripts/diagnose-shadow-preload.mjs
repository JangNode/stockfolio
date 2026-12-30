/**
 * [점검용, 병합 금지] 저장 없이 여러 배치를 이어서 돌려 보기 위한 사전 로드 파일(node --import).
 * 쓰기는 실제 DB·Storage로 보내지 않고 SHADOW_DIR에만 남기고, 뒤이어 도는 배치는 그 내용을 읽는다(PostgREST의 필요한 부분만 흉내).
 * - NY_NOW: JS 시계를 이 시각으로 맞춘다.
 * - SH_KRX: {"2026-12-24":"2026-12-22",…} 아직 없는 날의 KRX 응답을 실제 과거 날의 응답으로 대신한다. 그 밖의 SH_KRX_FROM 이후 날짜는 빈 응답(휴장).
 * - SH_FSC: 금융위원회 자료 흉내(KRX 응답을 새 자료 항목 이름으로 바꿔 답함, 실제 호출 없음). ok = 정상, down = 모두 연결 실패, mid = 첫 응답만 주고 그 뒤 연결 실패, 429·403 = 그 상태 코드. 없으면 금융위원회 서버를 부르지 못하게 막음.
 *   연결 실패일 때 재시도 대기(10초·30초)는 짧게 줄인다.
 * - SH_HOT_END: 최근 가격 표의 마지막 날짜 조회에 이 날짜를 답한다(그날 14:30 배치가 끝난 상태).
 */
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

const RealDate = Date;
const shift = RealDate.parse(process.env.NY_NOW) - RealDate.now();
if (!Number.isFinite(shift)) throw new Error("NY_NOW가 없다");
class FakeDate extends RealDate {
  constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + shift); }
  static now() { return RealDate.now() + shift; }
  static [Symbol.hasInstance](x) { return x instanceof RealDate; }
}
globalThis.Date = FakeDate;

const DIR = process.env.SHADOW_DIR, SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!DIR || !SUPABASE) throw new Error("SHADOW_DIR·NEXT_PUBLIC_SUPABASE_URL이 없다");
const realFetch = globalThis.fetch;
/** 흉내 내는 표와 기본 키(null = 넣기만 하는 기록 표). 이 목록에 없는 표에 쓰면 오류로 멈춘다. */
const PK = {
  beta_price_history: ["market", "trade_date"], market_regime_daily: ["trade_date"], schedule_scrape_status: ["source"], stock_data_backfill_runs: null,
  krx_trading_calendar: ["trade_date"], fip1c_kospi_month_end: ["trade_date"], fip1c_signals: ["signal_date"], sm3_state: ["id"],
  paper_daily_snapshots: ["portfolio_id", "snapshot_date"], paper_trades: ["id"], paper_positions: ["id"], paper_portfolios: ["id"],
  kodex_sector_signals: ["signal_date"], kodex_sector_track: ["seed_won", "trade_date"],
};
const KRX_MAP = JSON.parse(process.env.SH_KRX || "{}"), KRX_FROM = process.env.SH_KRX_FROM || "9999-12-31";
const dash = (d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
const file = (...p) => { const f = path.join(DIR, ...p); fs.mkdirSync(path.dirname(f), { recursive: true }); return f; };
const readJson = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : d);
const json = (x, status = 200, headers = {}) => new Response(JSON.stringify(x), { status, headers: { "content-type": "application/json", ...headers } });

async function table(name, headers) {
  const f = file("db", `${name}.json`);
  if (fs.existsSync(f)) return readJson(f);
  const rows = [];
  if (PK[name]) for (let off = 0; ; off += 1000) {
    const r = await realFetch(`${SUPABASE}/rest/v1/${name}?select=*&order=${PK[name].map((k) => `${k}.asc`).join(",")}&limit=1000&offset=${off}`, { headers });
    if (!r.ok) throw new Error(`${name} 읽기 실패 HTTP ${r.status}`);
    const part = await r.json();
    rows.push(...part);
    if (part.length < 1000) break;
  }
  fs.writeFileSync(file("base", `${name}.json`), JSON.stringify(rows));
  fs.writeFileSync(f, JSON.stringify(rows));
  return rows;
}
const save = (name, rows) => fs.writeFileSync(file("db", `${name}.json`), JSON.stringify(rows));

const cmp = (a, b) => (typeof a === "number" ? a - Number(b) : String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0);
function test(v, expr) {
  if (expr.startsWith("not.")) return !test(v, expr.slice(4));
  const i = expr.indexOf("."), op = expr.slice(0, i), arg = expr.slice(i + 1);
  if (op === "is") return arg === "null" ? v === null || v === undefined : String(v) === arg;
  if (op === "in") return arg.slice(1, -1).split(",").map((x) => x.replace(/^"|"$/g, "")).includes(String(v));
  if (v === null || v === undefined) return false;
  if (op === "eq") return cmp(v, arg) === 0;
  if (op === "neq") return cmp(v, arg) !== 0;
  if (op === "gt") return cmp(v, arg) > 0;
  if (op === "gte") return cmp(v, arg) >= 0;
  if (op === "lt") return cmp(v, arg) < 0;
  if (op === "lte") return cmp(v, arg) <= 0;
  throw new Error(`흉내 내지 않는 조건: ${expr}`);
}
const RESERVED = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);
const matches = (params) => { const fs_ = [...params].filter(([k]) => !RESERVED.has(k)); return (r) => fs_.every(([k, e]) => test(r[k], e)); };
const pick = (rows, sel) => (!sel || sel === "*" ? rows : rows.map((r) => Object.fromEntries(sel.split(",").map((c) => c.trim()).map((c) => { if (!(c in r)) throw new Error(`흉내 표에 없는 열: ${c}`); return [c, r[c]]; }))));

async function rest(name, method, params, headers, body) {
  const auth = { apikey: headers.get("apikey"), authorization: headers.get("authorization") };
  let rows = await table(name, auth);
  const prefer = headers.get("prefer") ?? "", accept = headers.get("accept") ?? "";
  if (method === "GET" || method === "HEAD") {
    let out = rows.filter(matches(params));
    const total = out.length, order = params.get("order");
    if (order) {
      const keys = order.split(",").map((o) => { const [k, dir] = o.split("."); return [k, dir === "desc" ? -1 : 1]; });
      out = [...out].sort((a, b) => { for (const [k, s] of keys) { const c = cmp(a[k], b[k]); if (c) return c * s; } return 0; });
    }
    const off = Number(params.get("offset") ?? 0), lim = params.has("limit") ? Number(params.get("limit")) : 1000;
    out = pick(out.slice(off, off + lim), params.get("select"));
    const h = { "content-range": `${out.length ? `${off}-${off + out.length - 1}` : "*"}/${total}` };
    if (method === "HEAD") return new Response(null, { status: 200, headers: h });
    if (accept.includes("vnd.pgrst.object")) return out.length === 1 ? json(out[0], 200, h) : json({ code: "PGRST116", message: `${out.length}행`, details: "", hint: null }, 406);
    return json(out, 200, h);
  }
  let touched = [];
  if (method === "POST") {
    const input = JSON.parse(body), list = Array.isArray(input) ? input : [input];
    const key = params.get("on_conflict")?.split(",") ?? PK[name], idOf = (r) => (key ? key.map((k) => String(r[k])).join("|") : null);
    const at = new Map(rows.map((r, i) => [idOf(r), i]));
    for (const r of list) {
      const i = key && key.every((k) => r[k] !== undefined) ? at.get(idOf(r)) : undefined;
      if (i === undefined) { const n = PK[name]?.[0] === "id" && r.id === undefined ? { id: randomUUID(), ...r } : r; rows.push(n); at.set(idOf(n), rows.length - 1); touched.push(n); }
      else if (prefer.includes("ignore-duplicates")) continue;
      else if (prefer.includes("merge-duplicates")) { rows[i] = { ...rows[i], ...r }; touched.push(rows[i]); }
      else return json({ code: "23505", message: `중복 키: ${name} ${idOf(r)}`, details: "", hint: null }, 409);
    }
  } else if (method === "PATCH") {
    const m = matches(params), p = JSON.parse(body);
    rows = rows.map((r) => { if (!m(r)) return r; const n = { ...r, ...p }; touched.push(n); return n; });
  } else if (method === "DELETE") {
    const m = matches(params);
    touched = rows.filter(m); rows = rows.filter((r) => !m(r));
  } else throw new Error(`흉내 내지 않는 요청: ${method} ${name}`);
  save(name, rows);
  console.log(`[그림자] ${method} ${name} ${touched.length}행`);
  return prefer.includes("return=representation") ? json(pick(touched, params.get("select")), method === "POST" ? 201 : 200) : new Response(method === "POST" ? "" : null, { status: method === "POST" ? 201 : 204 });
}

const BLOBS = () => readJson(file("blobs.json"), {});
async function storage(url, method, init, input) {
  const p = decodeURIComponent(url.pathname.replace("/storage/v1/object/", ""));
  if (method === "POST" && p.startsWith("list/")) {
    const bucket = p.slice(5), q = JSON.parse(init.body), prefix = (q.prefix ?? "").replace(/\/$/, ""), r = await realFetch(input, init), list = await r.json();
    for (const [k, m] of Object.entries(BLOBS())) {
      const full = k.slice(bucket.length + 1), dir = path.posix.dirname(full) === "." ? "" : path.posix.dirname(full), name = path.posix.basename(full);
      if (!k.startsWith(`${bucket}/`) || dir !== prefix || (q.search && !name.includes(q.search))) continue;
      const e = { name, id: m.eTag, updated_at: m.at, created_at: m.at, last_accessed_at: m.at, metadata: { eTag: m.eTag, size: m.size, mimetype: "application/octet-stream", lastModified: m.at, contentLength: m.size, httpStatusCode: 200 } }, i = list.findIndex((x) => x.name === name);
      if (i >= 0) list[i] = e; else list.push(e);
    }
    return json(list, r.status);
  }
  const hit = BLOBS()[p];
  if ((method === "GET" || method === "HEAD") && hit) return new Response(method === "HEAD" ? null : fs.readFileSync(file("blob", p)), { status: 200, headers: { "content-type": "application/octet-stream", "content-length": String(hit.size) } });
  if (method === "GET" || method === "HEAD") return realFetch(input, init);
  if (method === "POST" || method === "PUT") {
    let b = init.body;
    if (b instanceof FormData) b = [...b.values()].find((x) => typeof x !== "string");
    const buf = Buffer.from(await new Response(b).arrayBuffer());
    fs.writeFileSync(file("blob", p), buf);
    fs.writeFileSync(file("blobs.json"), JSON.stringify({ ...BLOBS(), [p]: { size: buf.length, eTag: `"shadow-${randomUUID()}"`, at: new Date().toISOString() } }));
    console.log(`[그림자] 파일 저장 ${p} ${(buf.length / 1048576).toFixed(2)} MiB`);
    return json({ Key: p, Id: "shadow" });
  }
  throw new Error(`막음: Storage ${method} ${p}`);
}

const counts = { krx: 0, mocked: 0 };
async function krx(url, input, init) {
  const bas = url.searchParams.get("basDd") ?? "", d = dash(bas);
  if (d < KRX_FROM) { counts.krx++; return realFetch(input, init); }
  counts.mocked++;
  const src = KRX_MAP[d];
  if (!src) return json({ OutBlock_1: [] });
  const f = file("krx", `${url.pathname.split("/").pop()}_${src}.json`);
  if (!fs.existsSync(f)) {
    url.searchParams.set("basDd", src.replaceAll("-", ""));
    counts.krx++;
    const r = await realFetch(url.href, init), t = await r.text();
    if (!r.ok || !(JSON.parse(t).OutBlock_1?.length > 0)) throw new Error(`KRX 대신 쓸 날 ${src} 응답 이상 HTTP ${r.status}`);
    fs.writeFileSync(f, t);
  }
  return new Response(fs.readFileSync(f, "utf8").replaceAll(src.replaceAll("-", ""), bas), { status: 200, headers: { "content-type": "application/json" } });
}

let fscSeen = 0;
async function fsc(url) {
  const mode = process.env.SH_FSC;
  if (!mode) throw new Error("막음: 금융위원회 서버");
  fscSeen++;
  if (mode === "429" || mode === "403") return new Response("거부", { status: Number(mode) });
  if (mode === "down" || (mode === "mid" && fscSeen > 1)) { console.log(`[그림자] 금융위원회 연결 실패 흉내(${fscSeen}번째 요청)`); throw new TypeError("fetch failed", { cause: { code: "UND_ERR_CONNECT_TIMEOUT" } }); }
  const bas = url.searchParams.get("basDt"), op = url.pathname.split("/").pop();
  const day = async (api) => (await (await krx(new URL(`https://data-dbg.krx.co.kr/svc/apis/${api}?basDd=${bas}`), `https://data-dbg.krx.co.kr/svc/apis/${api}?basDd=${bas}`, { headers: { AUTH_KEY: process.env.KRX_API_KEY } })).json()).OutBlock_1 ?? [];
  let item;
  if (op.startsWith("getStockMarketIndex")) { const n = url.searchParams.get("idxNm"); item = (await day(n === "코스피" ? "idx/kospi_dd_trd" : "idx/kosdaq_dd_trd")).filter((r) => r.IDX_NM === n).map((r) => ({ basDt: bas, idxNm: n, clpr: r.CLSPRC_IDX })); }
  else {
    const rows = op.startsWith("getETF") ? (await day("etp/etf_bydd_trd")).map((r) => [r, ""]) : [...(await day("sto/stk_bydd_trd")).map((r) => [r, "KOSPI"]), ...(await day("sto/ksq_bydd_trd")).map((r) => [r, "KOSDAQ"])];
    item = rows.map(([r, m]) => ({ basDt: bas, srtnCd: r.ISU_CD, itmsNm: r.ISU_NM, mrktCtg: m, clpr: r.TDD_CLSPRC, mkp: r.TDD_OPNPRC, hipr: r.TDD_HGPRC, lopr: r.TDD_LWPRC, trqu: r.ACC_TRDVOL, trPrc: r.ACC_TRDVAL, mrktTotAmt: r.MKTCAP, lstgStCnt: r.LIST_SHRS }));
  }
  return json({ response: { header: { resultCode: "00", resultMsg: "NORMAL SERVICE." }, body: { totalCount: item.length, items: { item } } } });
}
if (process.env.SH_FSC) { const realTimeout = globalThis.setTimeout; globalThis.setTimeout = (fn, ms, ...a) => realTimeout(fn, ms === 10_000 || ms === 30_000 ? 5 : ms, ...a); }

globalThis.fetch = async (input, init = {}) => {
  if (typeof input === "object" && !(input instanceof URL) && "method" in input) throw new Error("흉내 내지 않는 요청 형식(Request 객체)");
  const url = new URL(typeof input === "string" ? input : input.href), method = (init.method ?? "GET").toUpperCase();
  if (url.hostname.endsWith("krx.co.kr") && url.pathname.includes("/svc/apis/")) return krx(url, input, init);
  if (url.hostname === "apis.data.go.kr") return fsc(url);
  if (!url.href.startsWith(SUPABASE)) {
    if (method !== "GET") throw new Error(`막음: ${method} ${url.hostname}`);
    return realFetch(input, init);
  }
  if (url.pathname.startsWith("/storage/v1/object/")) return storage(url, method, init, input);
  if (url.pathname === "/rest/v1/rpc/research_storage_report") return realFetch(input, init);
  const name = url.pathname.replace("/rest/v1/", "");
  if (name in PK) return rest(name, method, url.searchParams, new Headers(init.headers), init.body);
  if (method !== "GET" && method !== "HEAD") throw new Error(`막음: 목록에 없는 표에 쓰기 ${method} ${name}`);
  if (name === "stock_daily_prices_recent" && process.env.SH_HOT_END && url.searchParams.get("select") === "trade_date" && url.searchParams.get("limit") === "1") return json([{ trade_date: process.env.SH_HOT_END }]);
  return realFetch(input, init);
};
process.on("exit", () => { if (counts.krx || counts.mocked) console.log(`[그림자] 시계 ${process.env.NY_NOW} · KRX 실제 호출 ${counts.krx}건 · 대신 답한 호출 ${counts.mocked}건`); });
