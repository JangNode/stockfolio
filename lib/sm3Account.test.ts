import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSm3State, expectedPriceEnd, toLedgerRows, toPositionRows } from "@/lib/sm3Account";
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

test("expectedPriceEnd: 가격 파일에 있어야 하는 마지막 거래일", () => {
  const open = ["2026-12-28", "2026-12-29", "2026-12-30", "2027-01-04"];
  const at = (now: string, days = open): string | null => expectedPriceEnd(days, now, "10:30");
  assert.equal(at("2027-01-04 11:36"), "2026-12-30"); // 첫 거래일, 갱신 뒤: 전년 마지막 거래일
  assert.equal(at("2027-01-04 09:50"), "2026-12-29"); // 갱신 전에는 그 앞 거래일까지만 있어도 된다
  assert.equal(at("2026-12-31 20:00"), "2026-12-29"); // 휴장일에는 12-30 자료가 아직 없다
  assert.equal(at("2027-01-02 13:00"), "2026-12-29");
  assert.equal(at("2027-01-04 11:36", ["2027-01-04"]), null); // 캘린더에 지난 거래일이 없으면 알 수 없다
});
