/**
 * [점검용, 병합 금지] KODEX 업종 전략 2026-11-30 신호 복구 전 백업과 대조(KR_MODE=backup), 복구 뒤 확인(KR_MODE=verify).
 * 실제 DB 쓰기 0. backup은 비공개 Storage에 JSON 한 개를 만든다(이미 있으면 덮어쓰지 않음).
 * 앞 단계에서 그림자 표(SHADOW_DIR)에 10-30·11-30 신호를 지금 자료로 다시 계산해 둔 상태에서 돈다.
 */
import fs from "node:fs";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const BUCKET = "stock-daily-prices", FILE = "research/ops-backup/kodex-sector-20261227.json", OLD = "2026-10-30", LOST = "2026-11-30";
type Row = Record<string, unknown>;
async function all(t: string, order: string): Promise<Row[]> { const { data, error } = await supabaseAdmin.from(t).select("*").order(order); if (error) throw new Error(`${t}: ${error.message}`); return (data ?? []) as Row[]; }
const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v as Row).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
function diff(a: Row, b: Row, skip: string[]): string[] { return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !skip.includes(k) && JSON.stringify(canon(a[k])) !== JSON.stringify(canon(b[k]))); }
const line = (r: Row): string => `신호일 ${r.signal_date} → 체결일 ${r.trade_date} · 계산 ${new Date(String(r.computed_at)).toLocaleString("sv-SE", { timeZone: "Asia/Seoul" })} KST · K200P ${r.k200p_count} · 업종 ${(r.top_sectors as string[]).join(",")} · ${(r.holdings as { name: string; weight: number }[]).map((h) => `${h.name} ${(h.weight * 100).toFixed(2)}%`).join(" · ")}`;

async function main(): Promise<void> {
  const signals = await all("kodex_sector_signals", "signal_date"), track = await all("kodex_sector_track", "trade_date"), status = (await all("schedule_scrape_status", "source")).filter((r) => r.source === "KODEX_SECTOR");
  console.log(`저장된 신호 ${signals.length}행 · 추적 ${track.length}행 · 상태 ${JSON.stringify(status[0])}`);
  for (const s of signals) console.log(`  ${line(s)}`);
  const shadow = JSON.parse(fs.readFileSync(`${process.env.SHADOW_DIR}/db/kodex_sector_signals.json`, "utf8")) as Row[], shTrack = JSON.parse(fs.readFileSync(`${process.env.SHADOW_DIR}/db/kodex_sector_track.json`, "utf8")) as Row[];
  const sh = (d: string): Row => { const r = shadow.find((x) => x.signal_date === d); if (!r) throw new Error(`그림자 표에 ${d} 없음`); return r; };
  const old = signals.find((r) => r.signal_date === OLD);
  if (old) { const d = diff(old, sh(OLD), ["computed_at"]); console.log(`${OLD} 신호를 지금 자료로 다시 계산한 값 ↔ 저장된 값: ${d.length ? `다른 칸 ${d.join(", ")}` : "모든 칸 같음"}`); }
  if (process.env.KR_MODE === "backup") {
    if (signals.some((r) => r.signal_date === LOST)) console.log(`${LOST} 행이 이미 있음 — 백업에 포함`);
    const body = JSON.stringify({ made_at: new Date().toISOString(), reason: `${LOST} 신호 복구 전`, kodex_sector_signals: signals, kodex_sector_track: track, schedule_scrape_status: status }), b = supabaseAdmin.storage.from(BUCKET);
    const up = await b.upload(FILE, Buffer.from(body), { contentType: "application/json", upsert: false });
    if (up.error) throw new Error(`백업 저장 실패: ${up.error.message}`);
    const dl = await b.download(FILE);
    if (dl.error || (await dl.data.text()) !== body) throw new Error("백업을 다시 읽은 내용이 다름");
    console.log(`백업 저장: ${FILE} ${body.length}자, 다시 읽어 같음`);
    const { data: adj, error } = await supabaseAdmin.from("stock_price_adjustment_events").select("stock_code, event_date, adjustment_factor, detected_at").eq("status", "applied").gt("event_date", OLD).order("event_date");
    if (error) throw new Error(error.message);
    console.log(`${OLD} 뒤 분할·병합 조정 ${adj?.length ?? 0}건: ${(adj ?? []).map((a) => `${a.stock_code} ${a.event_date} ×${Number(a.adjustment_factor).toFixed(4)}`).join(" · ")}`);
    for (const t of ["stock_industry_classification", "dart_corp_codes"]) { const { data } = await supabaseAdmin.from(t).select("updated_at").order("updated_at", { ascending: false }).limit(1), { count } = await supabaseAdmin.from(t).select("*", { count: "exact", head: true }).gt("updated_at", "2026-11-30T06:30:00Z"); console.log(`${t}: 마지막 갱신 ${data?.[0]?.updated_at}, 11-30 장 마감 뒤 갱신 ${count}행`); }
    console.log(`복구하면 저장될 신호: ${line(sh(LOST))}\n복구하면 저장될 추적 ${shTrack.length - track.length}행: ${shTrack.map((r) => `${Number(r.seed_won).toLocaleString("en-US")}원 ${r.trade_date}→${r.mark_date} ${Math.round(Number(r.mark_value)).toLocaleString("en-US")}`).join(" · ")}`);
    return;
  }
  const got = signals.find((r) => r.signal_date === LOST);
  if (!got) throw new Error(`${LOST} 신호가 저장돼 있지 않음`);
  const d = diff(got, sh(LOST), ["computed_at"]);
  console.log(`${LOST} 저장된 값 ↔ 따로 다시 계산한 값: ${d.length ? `다른 칸 ${d.join(", ")}` : "모든 칸 같음"}`);
  // 신호에 쓰는 구간(모멘텀 시작 월말~신호일) 안의 분할·병합 가운데, 원래 실행할 시각(12-01 10:00) 뒤에 알게 된 것이 있는가
  const { data: late, error: lateErr } = await supabaseAdmin.from("stock_price_adjustment_events").select("stock_code, event_date, detected_at").eq("status", "applied").gt("event_date", "2026-05-31").lte("event_date", LOST).gt("detected_at", "2026-12-01T01:00:00Z");
  if (lateErr) throw new Error(lateErr.message);
  console.log(`2026-05-31~${LOST} 분할·병합 중 12-01 10:00 뒤에 알게 된 것: ${late?.length ?? 0}건 ${(late ?? []).map((x) => `${x.stock_code} ${x.event_date} (알게 된 때 ${String(x.detected_at).slice(0, 10)})`).join(" · ")}`);
  const dl = await supabaseAdmin.storage.from(BUCKET).download(FILE);
  if (dl.error) throw new Error(`백업 읽기 실패: ${dl.error.message}`);
  const bk = JSON.parse(await dl.data.text()) as { kodex_sector_signals: Row[]; kodex_sector_track: Row[] };
  const chg = bk.kodex_sector_signals.filter((r) => { const n = signals.find((x) => x.signal_date === r.signal_date); return !n || diff(r, n, []).length > 0; }), months = signals.map((r) => String(r.signal_date).slice(0, 7));
  console.log(`백업에 있던 신호 ${bk.kodex_sector_signals.length}행 중 바뀐 행 ${chg.length} · 추적 ${bk.kodex_sector_track.length} → ${track.length}행 · 신호가 있는 달 ${months.join(", ")}`);
  for (const r of track) console.log(`  추적 ${Number(r.seed_won).toLocaleString("en-US")}원 ${r.trade_date}→${r.mark_date} ${Math.round(Number(r.mark_value)).toLocaleString("en-US")}`);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
