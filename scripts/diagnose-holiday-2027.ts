/** [임시 점검 — 병합 금지] KIS 국내휴장일조회가 지금 주는 2027년 휴장일과 DB에 저장된 거래일 달력을 나란히 출력한다. DB 쓰기 0(KIS 토큰 행 갱신만). */
import { getDomesticHolidayCheck } from "@/lib/kis";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const wd = (d: string): string => "일월화수목금토"[new Date(`${d}T00:00:00Z`).getUTCDay()];
const isWeekday = (d: string): boolean => !"일토".includes(wd(d));
const next = (d: string): string => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };

async function main(): Promise<void> {
  const kis = new Map<string, boolean>();
  let base = "2026-12-28", calls = 0;
  while (base <= "2028-01-05") {
    const b = await getDomesticHolidayCheck(base.replaceAll("-", ""));
    calls++;
    if (!b.length) break;
    for (const x of b) kis.set(x.date, x.isOpen);
    base = next(b[b.length - 1].date);
    await new Promise((r) => setTimeout(r, 1000));
  }
  const show = (m: Map<string, boolean>, y: string): string => [...m].filter(([d, o]) => d.startsWith(y) && isWeekday(d) && !o).map(([d]) => `${d}(${wd(d)})`).join(" ");
  const open = (m: Map<string, boolean>, y: string): number => [...m].filter(([d, o]) => d.startsWith(y) && o).length;
  const ks = [...kis.keys()].sort();
  console.log(`KIS ${calls}회: ${ks[0]}~${ks[ks.length - 1]}, 2027년 ${ks.filter((d) => d.startsWith("2027")).length}일 중 개장 ${open(kis, "2027")}일 | 주말인데 개장 ${[...kis].filter(([d, o]) => o && !isWeekday(d)).length}일`);
  console.log(`HOLIDAY KIS 2027 평일 휴장: ${show(kis, "2027")}`);
  console.log(`HOLIDAY KIS 2026 말: ${[...kis].filter(([d]) => d < "2027-01-06").map(([d, o]) => `${d}(${wd(d)}) ${o ? "개장" : "휴장"}`).join(" ")}`);

  const db = new Map<string, boolean>();
  for (let f = 0; ; f += 1000) {
    const { data, error } = await supabaseAdmin.from("krx_trading_calendar").select("trade_date, is_open").order("trade_date").range(f, f + 999);
    if (error) throw new Error(error.message);
    for (const r of data) db.set(String(r.trade_date), Boolean(r.is_open));
    if (data.length < 1000) break;
  }
  const ds = [...db.keys()];
  console.log(`DB 달력 ${ds.length}일: ${ds[0]}~${ds[ds.length - 1]}, 2027년 개장 ${open(db, "2027")}일`);
  console.log(`HOLIDAY DB 2026 평일 휴장: ${show(db, "2026")}`);
  console.log(`HOLIDAY DB 2027 평일 휴장: ${show(db, "2027")}`);
  const diff = ds.filter((d) => kis.has(d) && kis.get(d) !== db.get(d));
  console.log(`HOLIDAY DB와 지금 KIS가 다른 날 ${diff.length}일: ${diff.map((d) => `${d}(${wd(d)}) DB ${db.get(d) ? "개장" : "휴장"} / KIS ${kis.get(d) ? "개장" : "휴장"}`).join(" ")}`);
  const { data: s } = await supabaseAdmin.from("schedule_scrape_status").select("*").eq("source", "KRX_CALENDAR").maybeSingle();
  console.log(`수집 상태 ${JSON.stringify(s)}`);
}
main().catch((e) => { console.error("실패:", (e as Error).message); process.exit(1); });
