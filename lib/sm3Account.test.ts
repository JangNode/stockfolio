import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSm3State, toLedgerRows, toPositionRows } from "@/lib/sm3Account";
import type { Sm3Day, Sm3Run, Sm3Trade } from "@/lib/sm3Engine";

const trade = (over: Partial<Sm3Trade>): Sm3Trade => ({
  date: "2027-01-04", signalDate: "2026-12-30", role: "core", side: "buy", code: "005930", qty: 3, close: 80_000, price: 80_080, amount: 240_240, fee: 36, tax: 0, slipCost: 240, realizedPnl: 0, reason: "월말 코어 비중 맞춤", ...over,
});

test("toLedgerRows: 같은 날 같은 종목·방향은 한 줄로 합치고 수량 가중 평균가를 낸다", () => {
  const rows = toLedgerRows([trade({}), trade({ role: "fip", qty: 2, price: 80_000, amount: 160_000 }), trade({ side: "sell", code: "000660", realizedPnl: 5_000 })], (c) => `종목${c}`);
  assert.equal(rows.length, 2);
  const buy = rows.find((r) => r.side === "buy")!;
  assert.equal(buy.qty, 5);
  assert.ok(Math.abs(buy.price - (240_240 + 160_000) / 5) < 1e-9);
  assert.ok(buy.rationale.includes("코어") && buy.rationale.includes("FIP1") && buy.rationale.includes("관찰"));
  assert.equal(buy.realizedPnl, null);
  assert.equal(rows.find((r) => r.side === "sell")!.realizedPnl, 5_000);
});

test("toPositionRows: 같은 종목이 두 역할로 있어도 한 줄(수량·원가 합산)", () => {
  const day: Sm3Day = {
    date: "2027-01-04", cash: 100, stockEval: 1000, total: 1100,
    holdings: [
      { role: "core", code: "005930", qty: 3, close: 80_000, cost: 240_000, openedAt: "2027-01-04", fromPeak: 0 },
      { role: "fip", code: "005930", qty: 1, close: 80_000, cost: 80_000, openedAt: "2027-01-05", fromPeak: 0 },
      { role: "lv", code: "000660", qty: 2, close: 200_000, cost: 400_000, openedAt: "2027-01-04", fromPeak: -0.1 },
    ],
  };
  const rows = toPositionRows(day, (c) => c);
  assert.equal(rows.length, 2);
  const s = rows.find((r) => r.code === "005930")!;
  assert.equal(s.qty, 4);
  assert.equal(s.avgPrice, 80_000);
  assert.equal(s.openedAt, "2027-01-04");
  assert.deepEqual(toPositionRows(undefined, (c) => c), []);
});

test("buildSm3State: 마지막 날 평가액·보유·목표·다음 거래일 주문을 담는다", () => {
  const run: Sm3Run = {
    days: [{ date: "2027-01-04", cash: 5, stockEval: 95, total: 100, holdings: [{ role: "lv", code: "000660", qty: 2, close: 200_000, cost: 1, openedAt: "2027-01-04", fromPeak: -0.19 }] }],
    trades: [], stopsFip: 0, stopsLv: 1, maxHold: 1, lvMult: 0.8, lastMonthEnd: { date: "2026-12-30", fip: ["005930"] }, vanished: [],
    pending: [{ role: "lv", code: "000660", side: "sell", reason: "LV 손절" }],
    targets: [{ role: "core", code: "005930", weight: 0.4 }],
  };
  const st = buildSm3State(run, { firstSignal: "2026-12-30", start: "2027-01-04", nextExecDate: "2027-01-05", nameOf: (c) => `n${c}`, closeOf: (c) => (c === "005930" ? 80_000 : null) });
  assert.equal(st.equity, 100);
  assert.equal(st.pending[0].name, "n000660");
  assert.equal(st.targets[0].close, 80_000);
  assert.equal(st.holdings[0].from_peak, -0.19);
  assert.equal(st.next_exec_date, "2027-01-05");
  assert.equal(st.stops.lv, 1);
});
