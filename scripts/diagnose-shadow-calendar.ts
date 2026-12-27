/** [점검용, 병합 금지] 1-2 06:00 연 1회 달력 갱신을 흉내: 저장된 달력에서 오늘(맞춘 시각) 뒤 날짜를 받아 온 것처럼 만들고(공식 자료와 다른 2일은 고쳐서), 실제 교체 함수를 부른다. 쓰기는 그림자 표로만 간다. */
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { replaceKrxTradingCalendar } from "@/lib/krxTradingCalendar";

const FIX: Record<string, boolean> = { "2027-05-03": false, "2027-07-19": false }; // run 52086249054: KIS·월력요항 모두 휴장
async function main(): Promise<void> {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" }), days: { date: string; isOpen: boolean }[] = [];
  for (let off = 0; ; off += 1000) {
    const { data, error } = await supabaseAdmin.from("krx_trading_calendar").select("trade_date, is_open").gte("trade_date", today).order("trade_date").range(off, off + 999);
    if (error) throw new Error(error.message);
    days.push(...(data ?? []).map((r) => ({ date: r.trade_date as string, isOpen: FIX[r.trade_date as string] ?? (r.is_open as boolean) })));
    if ((data ?? []).length < 1000) break;
  }
  console.log(`달력 갱신 흉내: ${days[0].date}~${days[days.length - 1].date} ${days.length}일`);
  await replaceKrxTradingCalendar(days);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
