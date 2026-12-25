/**
 * [임시 점검 — 병합 금지] 새해 첫 거래일(2027-01-04) 아침을 미리 돌려 보기 위한 사전 로드 파일(node --import).
 * - NY_NOW: JS 시계를 이 시각으로 맞춘다.
 * - Supabase 쓰기 요청은 모두 막고 무엇을 쓰려 했는지만 출력한다. 읽기용 POST(파일 목록, DB 크기 조회)만 통과시킨다.
 * - NY_CAL_FROM: 거래일 달력 조회에 "이 날짜부터" 조건을 덧붙인다(1-2 새벽 교체 뒤 상태).
 * - NY_DATA_END: 최근 가격 표를 이 날짜까지만 있는 것처럼 본다.
 */
const RealDate = Date;
const shift = RealDate.parse(process.env.NY_NOW) - RealDate.now();
if (!Number.isFinite(shift)) throw new Error("NY_NOW가 없다");
class FakeDate extends RealDate {
  constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + shift); }
  static now() { return RealDate.now() + shift; }
  static [Symbol.hasInstance](x) { return x instanceof RealDate; }
}
globalThis.Date = FakeDate;

const realFetch = globalThis.fetch;
const SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!SUPABASE) throw new Error("NEXT_PUBLIC_SUPABASE_URL이 없다");
const FILTERS = { krx_trading_calendar: ["gte", process.env.NY_CAL_FROM], stock_daily_prices_recent: ["lte", process.env.NY_DATA_END] };
const counts = { krx: 0, blocked: 0 };

/** 쓰려던 내용에서 짧은 값만 골라 한 줄로 만든다. */
function brief(body) {
  if (typeof body !== "string") return `${body?.byteLength ?? body?.size ?? "?"}바이트`;
  try {
    const j = JSON.parse(body), rows = Array.isArray(j) ? j : [j];
    const short = Object.fromEntries(Object.entries(rows[0] ?? {}).flatMap(([k, v]) => (v === null || ["string", "number", "boolean"].includes(typeof v) ? [[k, typeof v === "string" ? v.slice(0, 160) : v]] : Array.isArray(v) ? [[k, `${v.length}개`]] : [])));
    return `${rows.length}행 첫 행 ${JSON.stringify(short).slice(0, 700)}`;
  } catch { return `${body.length}자`; }
}

globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = (init.method ?? (typeof input === "object" && "method" in input ? input.method : "GET")).toUpperCase();
  if (url.hostname.endsWith("krx.co.kr")) counts.krx++;
  if (!url.href.startsWith(SUPABASE)) {
    if (method !== "GET") throw new Error(`막음: ${method} ${url.hostname}`);
    return realFetch(input, init);
  }
  const readPost = method === "POST" && (url.pathname.startsWith("/storage/v1/object/list/") || url.pathname === "/rest/v1/rpc/research_storage_report");
  if (method !== "GET" && method !== "HEAD" && !readPost) {
    counts.blocked++;
    console.log(`[쓰기 막음] ${method} ${url.pathname} ${brief(init.body)}`);
    return url.pathname.startsWith("/storage/") ? Response.json({ Key: "blocked", Id: "blocked" }) : new Response("", { status: 201 });
  }
  const f = FILTERS[url.pathname.replace("/rest/v1/", "")];
  if (method === "GET" && f?.[1]) {
    url.searchParams.append("trade_date", `${f[0]}.${f[1]}`);
    return realFetch(url.href, init);
  }
  return realFetch(input, init);
};
process.on("exit", () => { if (counts.krx || counts.blocked) console.log(`[연습] 시계 ${process.env.NY_NOW} · KRX 호출 ${counts.krx}건 · 막은 쓰기 ${counts.blocked}건`); });
