import { test } from "node:test";
import assert from "node:assert/strict";
import { compareMonths, forwardReturn, parseForwardLog, simulateVirtual, summarizeVirtual, virtualTargetQty, type VirtualInput, type VirtualSignal } from "@/lib/fip1cVirtual";
import { fip1cShares } from "@/lib/fip1cEngine";

const near = (a: number, b: number, tol = 1e-6): void => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);
const noCost = { fee: 0, slipOf: () => 0, taxRate: () => 0 };

function input(over: Partial<VirtualInput> & { px: Record<string, Record<string, number>> }): VirtualInput {
  const { px, ...rest } = over;
  return {
    dates: Object.keys(Object.values(px)[0]).sort(),
    signals: [],
    closeOn: (c, d) => px[c]?.[d] ?? null,
    events: new Map(),
    capital: 1_000_000,
    costs: noCost,
    vanish: { graceDays: 14, windowDays: 20, haltDays: 5, minClose: 1000 },
    ...rest,
  };
}

test("목표 수량은 카드 규칙(줄마다 Math.round, 같은 종목은 더함)과 같다", () => {
  const rows = [
    { code: "A", name: "A", weight: 0.2, close: 33_000 },
    { code: "A", name: "A", weight: 0.02, close: 33_000 },
    { code: "B", name: "B", weight: 0.02, close: null },
  ];
  const q = virtualTargetQty(rows, 30_000_000);
  assert.equal(q.get("A"), fip1cShares(30_000_000, 0.2, 33_000) + fip1cShares(30_000_000, 0.02, 33_000));
  assert.equal(q.get("B"), 0);
  near(virtualTargetQty(rows, 30_000_000, true).get("A") as number, (30_000_000 * 0.22) / 33_000);
});

test("체결일에 매도 먼저·매수 나중, 비용은 연구 식((1+slip)(1+fee) / (1−slip)(1−fee−tax))", () => {
  const px = { A: { d1: 1000, d2: 1100, d3: 1200 }, B: { d1: 500, d2: 500, d3: 400 } };
  const signals: VirtualSignal[] = [
    { signalDate: "d0", execDate: "d1", rows: [{ code: "A", name: "A", weight: 1, close: 1000 }] },
    { signalDate: "d2s", execDate: "d3", rows: [{ code: "B", name: "B", weight: 1, close: 500 }] },
  ];
  const fee = 0.001, slip = 0.01, tax = 0.002;
  const r = simulateVirtual(input({ px, signals, capital: 1_000_000, costs: { fee, slipOf: () => slip, taxRate: () => tax } }));
  // d1: 1000주 목표지만 비용 때문에 현금이 모자라 줄인다
  const buyA = r.trades.find((t) => t.date === "d1" && t.code === "A")!;
  assert.equal(buyA.plannedQty, 1000);
  assert.equal(buyA.qty, Math.floor(1_000_000 / (1000 * (1 + slip) * (1 + fee))));
  near(r.days[0].cash, 1_000_000 - buyA.qty * 1000 * (1 + slip) * (1 + fee));
  // d3: A 전량 매도 → B 매수(목표 = 매매 전 평가액 × 1 ÷ 신호일 종가 500, 반올림)
  const d3 = r.trades.filter((t) => t.date === "d3");
  assert.deepEqual(d3.map((t) => t.side), ["sell", "buy"]);
  const sellA = d3[0];
  near(sellA.amount, buyA.qty * 1200 * (1 - slip));
  near(sellA.fee + sellA.tax, sellA.amount * (fee + tax));
  const cashAfterSell = r.days[1].cash + sellA.amount * (1 - fee - tax);
  const buyB = d3[1];
  assert.ok(buyB.qty * 400 * (1 + slip) * (1 + fee) <= cashAfterSell + 1e-6);
  assert.equal(r.days[2].holdings.length, 1);
  assert.equal(r.days[2].holdings[0].code, "B");
});

test("현금 부족은 '매매 뒤 비중 − 목표 비중'이 가장 큰 종목부터 1주씩 줄인다", () => {
  // A는 반올림으로 목표보다 크게 올라감(0.5 × 1000 / 300 = 1.67 → 2주 = 60%)
  const px = { A: { d1: 300 }, B: { d1: 100 } };
  const signals: VirtualSignal[] = [{ signalDate: "d0", execDate: "d1", rows: [{ code: "A", name: "A", weight: 0.5, close: 300 }, { code: "B", name: "B", weight: 0.5, close: 100 }] }];
  const r = simulateVirtual(input({ px, signals, capital: 1000 }));
  // 목표 A 2주(600) + B 5주(500) = 1100 > 1000 → A(60% vs 50%)를 1주 줄임
  assert.equal(r.trades.find((t) => t.code === "A")!.qty, 1);
  assert.equal(r.trades.find((t) => t.code === "B")!.qty, 5);
  assert.ok(r.days[0].cash >= 0);
});

test("체결일 종가 없는 종목은 매매하지 않고 보유 유지, 평가는 마지막 종가", () => {
  const px: Record<string, Record<string, number>> = { A: { d1: 100, d2: 110, d3: 120 }, B: { d1: 100, d2: 100, d3: 100 } };
  delete px.A.d3;
  const signals: VirtualSignal[] = [
    { signalDate: "d0", execDate: "d1", rows: [{ code: "A", name: "A", weight: 1, close: 100 }] },
    { signalDate: "d2", execDate: "d3", rows: [{ code: "B", name: "B", weight: 1, close: 100 }] },
  ];
  const r = simulateVirtual(input({ px, signals, dates: ["d1", "d2", "d3"] }));
  assert.deepEqual(r.skipped, [{ date: "d3", code: "A" }]);
  const d3 = r.days[2];
  assert.equal(d3.holdings.find((h) => h.code === "A")!.close, 110);
  assert.equal(r.trades.filter((t) => t.date === "d3" && t.code === "A").length, 0);
});

test("분할(계수 0.5)은 수량 2배, 병합 단주는 현금화 — 평가액 연속", () => {
  const px = { A: { d1: 1000, d2: 500, d3: 1500 } };
  const signals: VirtualSignal[] = [{ signalDate: "d0", execDate: "d1", rows: [{ code: "A", name: "A", weight: 1, close: 1000 }] }];
  const split = simulateVirtual(input({ px: { A: { d1: 1000, d2: 500 } }, signals, capital: 10_000, events: new Map([["A", [{ date: "d2", factor: 0.5 }]]]) }));
  assert.equal(split.days[1].holdings[0].qty, 20);
  near(split.days[1].total, split.days[0].total);
  // 3주 → 1:2 병합(계수 2) → 1.5주 → 1주 + 0.5주 × 종가 현금
  const merge = simulateVirtual(input({ px: { A: { d1: 1000, d3: 2000 } }, signals, dates: ["d1", "d3"], capital: 3000, events: new Map([["A", [{ date: "d3", factor: 2 }]]]) }));
  assert.equal(merge.days[1].holdings[0].qty, 1);
  near(merge.days[1].total, 3000);
  void px;
});

test("누적 수익·최대 낙폭·069500 대비 차이", () => {
  const s = summarizeVirtual([
    { date: "a", total: 100, bench: 10 },
    { date: "b", total: 120, bench: 11 },
    { date: "c", total: 90, bench: null },
    { date: "d", total: 110, bench: 12 },
  ], 100)!;
  near(s.cum, 0.1);
  near(s.mdd, 0.25);
  assert.equal(s.peakDate, "b");
  assert.equal(s.troughDate, "c");
  near(s.benchCum as number, 0.2);
  near(s.excess as number, -0.1);
});

test("포워드 장부 비교: 끝난 달만, (from, to] 구간, 분해 합 = 차이", () => {
  const log = parseForwardLog("date,fip1c_ret_pct,x,b069500_ret_pct\n2027-01-04,0,0,0\n2027-01-05,1,0,0.5\n2027-01-29,1,0,0\n2027-02-01,0,0,0\n");
  const fr = forwardReturn(log, "2027-01-04", "2027-01-29")!;
  near(fr.fip1c, 1.01 * 1.01 - 1);
  const day = (date: string, total: number) => ({ date, cash: 0, stockEval: total, total, buyAmt: 0, sellAmt: 0, costAmt: date === "2027-01-05" ? 1 : 0, holdings: [] });
  const v = [day("2027-01-04", 1000), day("2027-01-05", 1010), day("2027-01-29", 1030), day("2027-02-01", 1030)];
  const sh = [day("2027-01-04", 1000), day("2027-01-05", 1010), day("2027-01-29", 1025), day("2027-02-01", 1025)];
  const m = compareMonths(v, sh, [], log, 1);
  assert.equal(m.length, 1);
  assert.equal(m[0].month_end, "2027-01-29");
  assert.equal(m[0].start_date, "2027-01-04");
  near(m[0].paper_ret_pct, 3);
  near(m[0].decomposition.rounding_pp + m[0].decomposition.other_pp, m[0].decomposition.gap_pp);
  near(m[0].decomposition.cost_pct, 0.1);
});

test("포워드 비교: 가상 기록이 달 끝 날짜에 못 미치면 그 달은 비교하지 않는다", () => {
  const log = parseForwardLog("date,fip1c_ret_pct,b069500_ret_pct\n2027-01-04,0,0\n2027-01-29,1,0\n2027-02-01,0,0\n");
  const day = (date: string, total: number) => ({ date, cash: 0, stockEval: total, total, buyAmt: 0, sellAmt: 0, costAmt: 0, holdings: [] });
  const v = [day("2027-01-04", 1000), day("2027-01-28", 1010)];
  assert.equal(compareMonths(v, v, [], log, 1).length, 0);
});

test("소멸: 거래가 끝난 종목은 마지막 종가로 청산, 정지가 길었거나 1,000원 미만이면 전액 손실", () => {
  const days = ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-25", "2027-02-01"];
  const signals: VirtualSignal[] = [{ signalDate: "2026-12-30", execDate: "2027-01-04", rows: [{ code: "A", name: "A", weight: 0.5, close: 2000 }, { code: "B", name: "B", weight: 0.5, close: 500 }] }];
  // C는 01-06~01-25 정지 뒤 02-01 재개 → 소멸 아님
  const signals2 = [{ ...signals[0], rows: [...signals[0].rows.map((r) => ({ ...r, weight: 0.4 })), { code: "C", name: "C", weight: 0.2, close: 1000 }] }];
  const px = { A: { "2027-01-04": 2000, "2027-01-05": 2100 }, B: { "2027-01-04": 500, "2027-01-05": 400 }, C: { "2027-01-04": 1000, "2027-01-05": 1000, "2027-02-01": 1100 }, Z: Object.fromEntries(days.map((d) => [d, 1])) };
  const r = simulateVirtual(input({ px, signals: signals2, dates: days, capital: 1_000_000 }));
  // 자료 끝 02-01 − 14일 = 01-18 이전에 끝남 → 01-06에 처리. A 2,100원 청산, B 400원(< 1,000) 전액 손실
  assert.deepEqual(r.vanished, [{ date: "2027-01-06", code: "A", loss: false }, { date: "2027-01-06", code: "B", loss: true }]);
  const a = r.trades.find((t) => t.code === "A" && t.side === "sell")!;
  near(a.amount, 200 * 2100);
  assert.deepEqual(r.days[2].holdings.map((h) => [h.code, h.qty]), [["C", 200]]);
  near(r.days[4].total, r.days[0].cash + 200 * 2100 + 200 * 1100);
});
