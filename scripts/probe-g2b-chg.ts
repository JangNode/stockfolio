/**
 * [임시 연구 — 병합 금지] 나라장터 계약정보 G5 추가 확인(시험 아님): 등록 뒤 바뀐 행의 이전 금액이 변경이력에 남아 있는지(docs/research/g2b-probe.md §1-3, 이력을 보기 전 고정).
 * 호출 약 100건(하루 상한 800, 간격 2초). 업체·사람 이름과 전화는 출력하지 않는다. 키 값 출력 없음, DB 쓰기 0.
 */
import { g2b, hasG2bKey, loadCalls, saveCalls, usedToday } from "@/lib/g2bApi";

const S = "CntrctInfoService" as const, OPS = [["물품", "Thng"], ["공사", "Cnstwk"], ["용역", "Servc"]] as const, WEEKS = [["20140605", "20140611"], ["20200505", "20200511"]] as const;
const BIG = 8, REST = 7, LATE_DAYS = 30;
const num = (v: unknown): number => Number(String(v ?? "").replace(/[^0-9.-]/g, "")) || 0;
const day = (v: unknown): string => String(v ?? "").slice(0, 10);
const late = (r: Record<string, unknown>): boolean => !!r.chgDt && !!r.rgstDt && (Date.parse(day(r.chgDt)) - Date.parse(day(r.rgstDt))) / 86400e3 > LATE_DAYS;
const pct = (a: number, b: number): string => (b ? `${((100 * a) / b).toFixed(1)}%` : "-");

async function main(): Promise<void> {
  if (!hasG2bKey) throw new Error("DATA_GO_KR_KEY 없음");
  await loadCalls();
  console.log(`오늘 이미 쓴 호출 ${usedToday(S)}`);
  for (const [a, b] of WEEKS) for (const [name, op] of OPS) {
    const page = await g2b(S, `getCntrctInfoList${op}`, { inqryDiv: 1, inqryBgnDt: `${a}0000`, inqryEndDt: `${b}2359`, pageNo: 1, numOfRows: 999 });
    const hist = await g2b(S, `getCntrctInfoList${op}ChgHstry`, { inqryDiv: 1, inqryBgnDt: `${a}0000`, inqryEndDt: `${b}2359`, pageNo: 1, numOfRows: 1 });
    const all = page.items.reduce((s, r) => s + num(r.thtmCntrctAmt), 0), ch = page.items.filter(late).sort((x, y) => num(y.thtmCntrctAmt) - num(x.thtmCntrctAmt)), chAmt = ch.reduce((s, r) => s + num(r.thtmCntrctAmt), 0);
    const rest = ch.slice(BIG), pick = [...ch.slice(0, BIG), ...(rest.length <= REST ? rest : Array.from({ length: REST }, (_, i) => rest[Math.floor(((i + 0.5) * rest.length) / REST)]))];
    console.log(`\n== ${a}~${b} ${name}: ${page.total}건 중 첫 쪽 ${page.items.length}행, 30일 뒤 바뀐 행 ${ch.length}(금액 ${pct(chAmt, all)}) | 그 주에 생긴 변경이력 ${hist.total}건 | 확인 ${pick.length}건`);
    let none = 0, same = 0, diff = 0, noneAmt = 0, sameAmt = 0, diffAmt = 0;
    for (const r of pick) {
      const no = String(r.untyCntrctNo), now = num(r.thtmCntrctAmt), h = await g2b(S, `getCntrctInfoList${op}ChgHstry`, { inqryDiv: 2, untyCntrctNo: no, pageNo: 1, numOfRows: 100 });
      const amts = h.items.map((x) => num(x.thtmCntrctAmt)), changed = amts.some((v) => v !== now);
      if (!h.items.length) { none++; noneAmt += now; } else if (changed) { diff++; diffAmt += now; } else { same++; sameAmt += now; }
      const seq = h.items.map((x) => `${day(x.chgDt) || day(x.rgstDt)}:${(num(x.thtmCntrctAmt) / 1e6).toFixed(1)}`);
      console.log(`  지금 ${(now / 1e6).toFixed(1)}백만(총 ${(num(r.totCntrctAmt) / 1e6).toFixed(1)}) 차수 ${String(r.dcsnCntrctNo).slice(-2)} 등록 ${day(r.rgstDt)} 변경 ${day(r.chgDt)} | 이력 ${h.code} ${h.total}건 ${[...seq.slice(0, 4), ...(seq.length > 4 ? ["…", seq[seq.length - 1]] : [])].join(" ")}`);
    }
    const t = noneAmt + sameAmt + diffAmt;
    console.log(`  → 이력 없음 ${none}건(금액 ${pct(noneAmt, t)}) · 이력 있고 금액 같음 ${same}건(${pct(sameAmt, t)}) · 이력에 다른 금액 ${diff}건(${pct(diffAmt, t)}) | 칸 전체 금액 대비 확인한 금액 ${pct(t, all)}, 그중 이력 없음 ${pct(noneAmt, all)}`);
    await saveCalls();
  }
}
main().catch((e) => { console.error((e as Error).message); process.exitCode = 1; }).finally(async () => { try { await saveCalls(); console.log(`오늘 쓴 호출 ${usedToday(S)}`); } catch (e) { console.error((e as Error).message); } });
