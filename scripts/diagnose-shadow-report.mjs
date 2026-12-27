/** [점검용, 병합 금지] 그림자 표의 상태를 한 번에 적는다. 사용: node scripts/diagnose-shadow-report.mjs "이름표" [check] — check면 실제 DB가 처음 읽었을 때와 같은지도 본다. */
import fs from "node:fs";
import path from "node:path";
const DIR = process.env.SHADOW_DIR, [, , label, check] = process.argv;
const rd = (d, t) => { const f = path.join(DIR, d, `${t}.json`); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null; };
const kst = (x) => new Date(x).toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" }), by = (l, f) => { const m = new Map(); for (const x of l) m.set(f(x), (m.get(f(x)) ?? 0) + 1); return m; };
console.log(`\n==== ${label}`);
const pf = rd("db", "paper_portfolios") ?? [], tr = rd("db", "paper_trades") ?? [], ps = rd("db", "paper_positions") ?? [], sn = rd("db", "paper_daily_snapshots") ?? [];
for (const style of ["sm3", "fip1c"]) {
  const p = pf.find((x) => x.style === style && x.market === "KR");
  if (!p) continue;
  const t = tr.filter((x) => x.portfolio_id === p.id), keys = by(t, (x) => `${kst(x.traded_at)}|${x.stock_code}|${x.side}`), dup = [...keys].filter(([, n]) => n > 1), s = sn.filter((x) => x.portfolio_id === p.id);
  console.log(`${style}: 매매 ${t.length}행(날짜별 ${JSON.stringify(Object.fromEntries(by(t, (x) => kst(x.traded_at))))}) · 겹친 매매 ${dup.length}건${dup.length ? ` ${JSON.stringify(dup.slice(0, 5))}` : ""} · 보유 ${ps.filter((x) => x.portfolio_id === p.id).length}종목 · 일별 ${s.length}행(${s.map((x) => x.snapshot_date).sort().slice(-3).join(", ")}) · 현금 ${Math.round(p.cash).toLocaleString("en-US")}`);
}
const st = (rd("db", "sm3_state") ?? [])[0];
if (st) { const x = st.state ?? {}; console.log(`sm3_state: 기준일 ${st.as_of} · 신호일 ${x.last_month_end?.date ?? "-"} · 다음 체결일 ${x.next_exec_date ?? "-"} · 예정 주문 ${(x.pending ?? []).length}건(${(x.pending ?? []).map((p) => `${p.side === "buy" ? "매수" : "매도"} ${p.name}`).join("·")})`); }
for (const x of (rd("db", "fip1c_signals") ?? []).sort((a, b) => (a.signal_date < b.signal_date ? -1 : 1)).slice(-3)) console.log(`fip1c_signals: 신호일 ${x.signal_date} → 체결일 ${x.exec_date} · 목표 ${x.targets?.length}줄`);
for (const x of (rd("db", "market_regime_daily") ?? []).sort((a, b) => (a.trade_date < b.trade_date ? -1 : 1)).slice(-2)) console.log(`market_regime_daily: ${x.trade_date} ${x.regime ?? ""} ${x.source ?? ""}`);
for (const x of (rd("db", "kodex_sector_signals") ?? []).sort((a, b) => (a.signal_date < b.signal_date ? -1 : 1))) console.log(`kodex_sector_signals: 신호일 ${x.signal_date} → 체결일 ${x.trade_date} · ${x.holdings.map((h) => h.name).join("·")}`);
const kt = rd("db", "kodex_sector_track") ?? [];
if (kt.length) console.log(`kodex_sector_track: ${kt.length}행 (체결일별 ${JSON.stringify(Object.fromEntries(by(kt, (x) => `${x.trade_date}→${x.mark_date}`)))})`);
const cal = rd("db", "krx_trading_calendar");
if (cal) { const o = new Map(cal.map((x) => [x.trade_date, x.is_open])), d = [...o.keys()].sort(); console.log(`달력: ${d[0]}~${d[d.length - 1]} ${d.length}일 · ${["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-04", "2027-05-03", "2027-07-19"].map((x) => `${x} ${o.has(x) ? (o.get(x) ? "개장" : "휴장") : "없음"}`).join(" · ")}`); }
for (const x of rd("db", "schedule_scrape_status") ?? []) if (["KRX_CALENDAR", "MARKET_REGIME", "KODEX_SECTOR", "FIP1C", "FIP1C_VIRTUAL", "SM3"].includes(x.source)) console.log(`상태 ${x.source}: 시도 ${x.last_attempt_at} · 성공 ${x.last_success_at} · 오류 ${x.last_error ? String(x.last_error).slice(0, 160) : "없음"}`);
if (check) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, k = process.env.SUPABASE_SERVICE_ROLE_KEY, res = [];
  for (const f of fs.readdirSync(path.join(DIR, "base"))) {
    const t = f.replace(".json", ""), base = rd("base", t);
    if (!base.length) continue;
    const cols = Object.keys(base[0]), idc = ["signal_date", "trade_date", "snapshot_date", "source", "id"].filter((c) => cols.includes(c)), now = [];
    for (let off = 0; ; off += 1000) { const r = await fetch(`${url}/rest/v1/${t}?select=*&order=${idc.map((c) => `${c}.asc`).join(",")}&limit=1000&offset=${off}`, { headers: { apikey: k, authorization: `Bearer ${k}` } }), part = await r.json(); now.push(...part); if (part.length < 1000) break; }
    const S = (l) => l.map((x) => JSON.stringify(x)).sort().join("\n");
    res.push(`${t} ${base.length}행 ${S(base) === S(now) ? "그대로" : `달라짐(지금 ${now.length}행)`}`);
  }
  console.log(`실제 DB: ${res.join(" · ")}`);
}
