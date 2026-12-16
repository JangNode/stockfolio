import { test } from "node:test";
import assert from "node:assert/strict";
import { computeFip1cSignal, fip1cShares, fipScore, pickKeep, prepareFip1c, type Fip1cData, type Fip1cSeries } from "@/lib/fip1cEngine";

// 합성 자료: 2010-01-25~2011-03-31 평일 달력(첫 신호일이 코어 시작일 2011-01-03 뒤인 2011-01-31이 되도록), 종목 i는 (k + i) % 35 < 35 − i인 날 1% 상승·아니면 1% 하락(i가 작을수록 상승일이 많음),
// 시총은 i가 클수록 크다(신호값 순서와 시총 순서가 반대). 900000은 신호값이 가장 높지만 제외 대상, 900001은 KOSPI 목록 밖.
function weekdays(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = new Date(`${from}T00:00:00Z`); d <= new Date(`${to}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    const w = d.getUTCDay();
    if (w !== 0 && w !== 6) out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

function series(code: string, cal: string[], up: (k: number) => boolean, mcapEok: number): Fip1cSeries {
  const close = new Float64Array(cal.length);
  close[0] = 10_000;
  for (let k = 1; k < cal.length; k++) close[k] = close[k - 1] * (up(k) ? 1.01 : 0.99);
  return { code, dates: [...cal], close, raw: Float64Array.from(close), mcapEok: new Float64Array(cal.length).fill(mcapEok), vol: new Float64Array(cal.length).fill(1000) };
}

function makeData(end = "2011-03-31"): Fip1cData {
  const cal = weekdays("2010-01-25", end);
  const stocks: Fip1cSeries[] = [];
  for (let i = 0; i < 35; i++) stocks.push(series(String(100000 + i), cal, (k) => (k + i) % 35 < 35 - i, (i + 1) * 100));
  stocks.push(series("900000", cal, () => true, 50), series("900001", cal, () => true, 60));
  const kospi = new Set(stocks.map((s) => s.code).filter((c) => c !== "900001"));
  return { cal, stocks, excluded: new Set(["900000"]), kospiSnapshots: [{ date: "2010-01-25", codes: kospi }], buyMult: 1.001, sellRate: () => 0.002, baseSlip: 0.001 };
}

test("pickKeep: 기존 보유는 keepRank 안이면 유지하고 나머지를 순위순으로 채운다", () => {
  const sorted = ["a", "b", "c", "d", "e", "f"];
  assert.deepEqual(pickKeep(sorted, new Set(["e", "f"]), 3, 5), ["e", "a", "b"]);
  assert.deepEqual(pickKeep(sorted, new Set(["f"]), 3, 5), ["a", "b", "c"]);
});

test("fipScore: (상승일 − 하락일) ÷ 표본, 표본 부족이면 NaN", () => {
  const cal = weekdays("2010-01-04", "2011-03-31");
  const s = series("x", cal, () => true, 1);
  const p = { idx: new Map(s.dates.map((d, i) => [d, i] as [string, number])), close: s.close };
  assert.equal(fipScore(cal, p, 260), 1);
  assert.ok(Number.isNaN(fipScore(cal, p, 200)));
});

test("fip1cShares: 금액 × 비중 ÷ 종가를 1주 단위 반올림", () => {
  assert.equal(fip1cShares(10_000_000, 0.02, 81_500), 2); // 2.45주 → 2주
  assert.equal(fip1cShares(10_000_000, 0.02, 60_000), 3); // 3.33주 → 3주
  assert.equal(fip1cShares(10_000_000, 0.2, 53_000), 38); // 37.7주 → 38주
  assert.equal(fip1cShares(0, 0.02, 1000), 0);
  assert.equal(fip1cShares(1_000_000, 0.02, null), 0);
});

test("computeFip1cSignal: 신호값 상위 30(제외·KOSPI 밖 종목 빼고), 코어 = 시총 상위 2", () => {
  const p = prepareFip1c(makeData());
  const sig = computeFip1cSignal(p, "2011-02-28");
  assert.equal(sig.firstSignalDate, "2011-01-31");
  assert.equal(sig.prev?.signalDate, "2011-01-31");
  assert.deepEqual([...(sig.prev?.targets ?? [])].sort(), [...sig.targets].sort());
  assert.deepEqual(sig.prev?.coreTargets.map((w) => w.code).sort(), ["100033", "100034"]);
  assert.deepEqual([...sig.targets].sort(), Array.from({ length: 30 }, (_, i) => String(100000 + i)));
  assert.equal(sig.candidates[0].code, "100000");
  assert.ok(!sig.candidates.some((c) => c.code === "900000" || c.code === "900001"));
  assert.equal(sig.k200Count, 35);
  assert.deepEqual(sig.core.holdings.map((w) => w.code).sort(), ["100033", "100034"]);
  assert.ok(Math.abs(sig.core.holdings.reduce((a, w) => a + w.weightInCore, 0) - 1) < 1e-12);
  assert.equal(sig.core.pending, null);
  assert.deepEqual(sig.kept.sort(), [...sig.targets].sort());
});

test("computeFip1cSignal: 신호일 뒤 자료가 있어도 결과가 같다(그날까지만 씀)", () => {
  const full = computeFip1cSignal(prepareFip1c(makeData("2011-03-31")), "2011-02-28");
  const cut = computeFip1cSignal(prepareFip1c(makeData("2011-02-28")), "2011-02-28");
  assert.deepEqual(full, cut);
});
