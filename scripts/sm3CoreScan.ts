/**
 * [임시 연구 — 병합 금지, 읽기 전용] SM3 코어 자리 규칙 전수 검사(sm3-forward-freeze.md §7-3). 시험 번호 없음, 성과는 출력하지 않는다.
 * 불변식: 정식 교체 체결일도 월 체결일도 아닌 날의 코어 주문은 0건.
 * 시뮬레이터의 내부 상태·주문 사유를 쓰지 않고, 시총 순위·원 종가·거래량·월 신호일 평가액만으로 자리와 5거래일 카운터를 다시 계산해 정식 교체일을 정한다.
 * 위반은 두 가지로 센다: 주문 기록(orderLog), 일별 보유 단위 수의 변화(스냅샷). 후자는 주문 기록이 빠져도 잡는다.
 */
import { simSmallAcct2, type Sa2Opts, type Sa2Run } from "@/lib/smallAcctSim2";
import { SA_BUYABLE_FRAC, SA_CORE_N, SA_MAX_STOCKS, SA_REQUIRED_ACCOUNT } from "@/lib/smallAcctConfig";
import { CS_RANK_DEPTH, CS_SWAP_CONFIRM_DAYS } from "@/lib/coreSatelliteConfig";
import type { makeDs13Engine } from "@/lib/ds13Engine";
import type { SmHyp } from "@/lib/autoRound21Config";
import type { Harness, S } from "@/scripts/researchHarness";
import { mkSa2Ctx } from "./smallAcct2";

type Eng = ReturnType<typeof makeDs13Engine>;
interface Audit { violOrder: number; violHold: number; violSeat: number; firstViol: string; swaps: number; swapDeferred: number; seatOnly: number; back: number; orders: number; zeroSeatDays: number }

/** daily = true면 매수 가능 여부를 매일 다시 정한다(수정 전 코드의 방식) — 0주 문제만 따로 세기 위한 비교용. */
function audit(h: Harness, E: Eng, r: Sa2Run, cS: number, end: number, me: ReadonlySet<number>, endedBefore: string, daily: boolean): Audit {
  const { CAL } = h, a: Audit = { violOrder: 0, violHold: 0, violSeat: 0, firstViol: "", swaps: 0, swapDeferred: 0, seatOnly: 0, back: 0, orders: 0, zeroSeatDays: 0 };
  const stock = (code: string): S => h.byCode.get(code) as S;
  const trades = (code: string, c: number): boolean => { const s = stock(code), i = s.idx.get(CAL[c]); return i !== undefined && s.vol[i] > 0; };
  const gone = (code: string, c: number): boolean => { const s = stock(code), last = s.dates[s.dates.length - 1]; return last < CAL[c] && last < endedBefore; };
  const eq = new Map(r.dates.map((d, i) => [d, r.equity[i]]));
  const coreOn = new Map(r.snaps.map((s) => [s.c, new Map(s.hold.filter((x) => x.role === "core").map((x) => [x.code, x.units] as [string, number]))]));
  const ordersOn = new Map<number, string[]>();
  for (const o of r.orderLog) if (o.role === "core") (ordersOn.get(o.c) ?? ordersOn.set(o.c, []).get(o.c) as string[]).push(o.code);
  const rankCap = (c: number): string[] => E.megaAt(c, CS_RANK_DEPTH).list.map((s) => ({ code: s.code, mc: s.mcapRow[s.idx.get(CAL[c]) as number] })).sort((p, q) => q.mc - p.mc || (p.code < q.code ? -1 : 1)).map((x) => x.code);
  let seats: string[] = [], ref = { c: cS, V: SA_REQUIRED_ACCOUNT };
  let pend: { c: number; out: string[]; in: string[]; late: boolean } | null = null;
  const cnt = new Map<string, number>(), left = new Map<string, number>();
  for (let c = cS; c <= end; c++) {
    const prev = coreOn.get(c - 1) ?? new Map<string, number>(), now = coreOn.get(c) ?? new Map<string, number>();
    for (const q of [...seats]) if (gone(q, c)) { seats = seats.filter((x) => x !== q); cnt.delete(q); }
    let swap = false;
    if (pend && pend.c === c) {
      const p = pend, next = [...seats.filter((q) => !p.out.includes(q)), ...p.in], real = p.out.some((q) => (prev.get(q) ?? 0) > 0);
      if (real && [...p.out, ...next].some((q) => !trades(q, c))) { p.c = c + 1; p.late = true; } else {
        pend = null; seats = next;
        for (const q of p.out) { cnt.delete(q); left.set(q, c); }
        for (const q of p.in) if (left.has(q)) a.back++;
        if (real) { swap = true; a.swaps++; if (p.late) a.swapDeferred++; } else if (p.out.length) a.seatOnly++;
      }
    }
    const monthFill = me.has(c - 1) && c - 1 >= cS, alive = (code: string): boolean => !gone(code, c);
    const ords = (ordersOn.get(c) ?? []).filter(alive);
    const moved = [...new Set([...prev.keys(), ...now.keys()])].filter(alive).filter((q) => { const x = prev.get(q) ?? 0, y = now.get(q) ?? 0; return Math.abs(x - y) > 1e-9 * Math.max(1, x, y); });
    a.orders += ords.length;
    if (!swap && !monthFill) {
      a.violOrder += ords.length; if (moved.length) a.violHold++;
      if ((ords.length || moved.length) && !a.firstViol) a.firstViol = `${CAL[c]} ${[...new Set([...ords, ...moved])].join("+")}`;
    }
    if ([...now.keys()].some((q) => !seats.includes(q))) a.violSeat++;
    if (c > cS && seats.some((q) => !((now.get(q) ?? 0) > 0))) a.zeroSeatDays++;
    if (c === end) break;
    const V = c === cS ? SA_REQUIRED_ACCOUNT : (eq.get(CAL[c]) as number);
    if (daily || me.has(c)) ref = { c, V };
    const can = (code: string): boolean => { const s = stock(code), i = s.idx.get(CAL[ref.c]); return i !== undefined && s.raw[i] > 0 && s.raw[i] <= SA_BUYABLE_FRAC * ref.V; };
    const top = rankCap(c).filter(can).slice(0, SA_CORE_N);
    for (const q of seats) cnt.set(q, top.includes(q) ? 0 : (cnt.get(q) ?? 0) + 1);
    if (!pend) {
      const out = seats.filter((q) => (cnt.get(q) ?? 0) >= CS_SWAP_CONFIRM_DAYS), room = SA_CORE_N - (seats.length - out.length);
      const inn = top.filter((q) => !seats.includes(q)).slice(0, Math.max(room, 0));
      if (out.length || inn.length) pend = { c: c + 1, out, in: inn, late: false };
    }
  }
  return a;
}

export function sm3CoreScan(h: Harness, E: Eng, hy: SmHyp, cFirst: number): void {
  const { CAL, nCal } = h, starts = E.monthEndIdx.filter((c) => c >= cFirst && c + 1 < nCal);
  const yearLater = (d: string): string => `${Number(d.slice(0, 4)) + 1}${d.slice(4)}`;
  const kinds: { nm: string; seats: NonNullable<Sa2Opts["coreSeats"]>; daily: boolean }[] = [
    { nm: "수정 뒤(월 고정 판정)", seats: "fixed", daily: false }, { nm: "수정 전 코드(월 고정 판정)", seats: "held", daily: false }, { nm: "수정 전 코드(매일 판정 = 0주 문제만)", seats: "held", daily: true },
  ];
  const lines: string[] = []; let nShort = 0, nSub = 0;
  const cache = new Map<string, Sa2Run>();
  const plan = starts.map((cS) => { const lim = yearLater(CAL[cS]); let end = nCal - 1; if (CAL[nCal - 1] >= lim) { end = cS; while (end + 1 < nCal && CAL[end + 1] <= lim) end++; } else nShort++; return { cS, end }; });
  for (const { cS } of plan) if (E.megaAt(cS, CS_RANK_DEPTH).list.slice(0, SA_CORE_N).some((s) => s.raw[s.idx.get(CAL[cS]) as number] > SA_BUYABLE_FRAC * SA_REQUIRED_ACCOUNT)) nSub++;
  for (const k of kinds) {
    const t = { bad: 0, violOrder: 0, violHold: 0, violSeat: 0, swaps: 0, swapDeferred: 0, seatOnly: 0, back: 0, orders: 0, zeroSeat: 0 }, ex: string[] = [];
    for (const { cS, end } of plan) {
      const key = `${k.seats}|${cS}`;
      let r = cache.get(key);
      if (!r) {
        const base = mkSa2Ctx(h, E, cS, hy), snapDays = new Set<number>(); for (let c = cS; c <= end; c++) snapDays.add(c);
        r = simSmallAcct2({ ...base, nCal: end + 1 }, { account: SA_REQUIRED_ACCOUNT, lot: true, buyable: true, holdLimit: SA_MAX_STOCKS, coreMcap: "signal", coreSeats: k.seats, snapDays, log: true });
        if (k.seats === "held") cache.set(key, r);
      }
      const a = audit(h, E, r, cS, end, new Set(starts), h.endedBefore, k.daily);
      if (a.violOrder || a.violHold || a.violSeat) { t.bad++; if (ex.length < 6) ex.push(`${CAL[cS]}→${a.firstViol || "자리 불일치"}`); }
      for (const f of ["violOrder", "violHold", "violSeat", "swaps", "swapDeferred", "seatOnly", "back", "orders"] as const) t[f] += a[f];
      if (a.zeroSeatDays > 0) t.zeroSeat++;
    }
    lines.push(`| ${k.nm} | ${starts.length} | ${t.bad} | ${t.violOrder} | ${t.violHold} | ${t.violSeat} | ${t.swaps} | ${t.swapDeferred} | ${t.seatOnly} | ${t.back} | ${t.zeroSeat} | ${t.orders} |`);
    if (ex.length) lines.push(`위반 예(${k.nm}): ${ex.join(" · ")}`);
  }
  console.log(`\n=== SM3 코어 자리 전수 검사(시험 아님, 성과 출력 없음) ===\n시작일 ${starts.length}개(${CAL[starts[0]]}~${CAL[starts[starts.length - 1]]}), 12개월씩. 12개월이 안 남아 자료 끝(${CAL[nCal - 1]})까지만 돈 시작일 ${nShort}개. 시작일에 시총 상위 2종목 중 하나가 15% 조건에 걸리는 시작일 ${nSub}개`);
  console.log(`| 코드·판정 방식 | 시작일 | 위반 시작일 | 위반 주문 건수 | 보유가 변한 위반일 | 자리 밖 보유일 | 정식 교체(주문 있음) | 그중 순연 | 자리만 교체 | 되돌아온 교체 | 0주 자리가 있던 시작일 | 코어 주문 전체 |\n|---|---|---|---|---|---|---|---|---|---|---|---|\n${lines.filter((l) => l.startsWith("|")).join("\n")}\n${lines.filter((l) => !l.startsWith("|")).join("\n")}`);
}
