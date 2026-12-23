import { test } from "node:test";
import assert from "node:assert/strict";
import { prepareFip1c, type Fip1cData, type Fip1cSeries } from "@/lib/fip1cEngine";
import { alignCloses, equalWeightSigma, makeSm3Kit, outsiderEnsembleRank, rankEnsemble, simSm3, volMultiplier, type Sm3Env } from "@/lib/sm3Engine";
import { SM3_BUYABLE_FRAC, SM3_CAPITAL, SM3_ENDED_GRACE_DAYS, SM3_MAX_STOCKS, SM3_STOP } from "@/lib/sm3Config";

// 합성 자료: 2010-01-04~2011-12-30 평일 달력. 종목 i는 i가 작을수록 상승일이 많고(FIP 신호), 시총은 i가 클수록 크다(코어 = 큰 i).
// 가격 수준은 종목마다 달라 일부(고가주)는 매수 가능 조건(1주 ≤ 계좌의 15%)에 걸린다.
function weekdays(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = new Date(`${from}T00:00:00Z`); d <= new Date(`${to}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    const w = d.getUTCDay();
    if (w !== 0 && w !== 6) out.push(d.toISOString().slice(0, 10));
  }
  return out;
}
function series(code: string, cal: string[], px0: number, step: (k: number) => number, mcapEok: number): Fip1cSeries {
  const close = new Float64Array(cal.length);
  close[0] = px0;
  for (let k = 1; k < cal.length; k++) close[k] = close[k - 1] * (1 + step(k));
  return { code, dates: [...cal], close, raw: Float64Array.from(close), mcapEok: new Float64Array(cal.length).fill(mcapEok), vol: new Float64Array(cal.length).fill(1000) };
}
const env: Sm3Env = { buyMult: 1.001, sellRate: () => 0.002, baseSlip: 0.001, feeRate: 0.00015, taxRate: () => 0.0018 };

function makeData(extra?: (stocks: Fip1cSeries[], cal: string[]) => void, end = "2011-12-30"): Fip1cData {
  const cal = weekdays("2010-01-04", end);
  const stocks: Fip1cSeries[] = [];
  for (let i = 0; i < 40; i++) stocks.push(series(String(100000 + i), cal, 2_000 + i * 700, (k) => ((k + i) % 40 < 40 - i ? 0.01 : -0.01), (i + 1) * 100));
  // 고가주: 시총 1위지만 1주가 1,000만 원의 15%(150만 원)를 넘는다 → 매수 불가
  stocks.push(series("100999", cal, 2_000_000, () => 0.0005, 99_999));
  extra?.(stocks, cal);
  return { cal, stocks, excluded: new Set(), kospiSnapshots: [{ date: "2010-01-04", codes: new Set(stocks.map((s) => s.code)) }], buyMult: env.buyMult, sellRate: env.sellRate, baseSlip: env.baseSlip };
}
const run = (data: Fip1cData, startDate = "2011-06-30", finalIsMonthEnd = false) => {
  const p = prepareFip1c(data), kit = makeSm3Kit(p, SM3_ENDED_GRACE_DAYS), cS = kit.calIdx.get(startDate) as number;
  return { kit, r: simSm3(kit, env, { startIdx: cS, capital: SM3_CAPITAL, finalIsMonthEnd }) };
};

test("rankEnsemble·outsiderEnsembleRank: 점수 내림차순, 풀 밖 종목은 1 + 더 높은 점수 수", () => {
  const r = rankEnsemble([{ code: "a", rets: [0.1, 0.2, 0.3] }, { code: "b", rets: [0.3, 0.1, 0.2] }, { code: "c", rets: [0.2, 0.3, 0.1] }, { code: "d", rets: [-0.1, -0.1, -0.1] }]);
  assert.equal(r.items[r.items.length - 1].code, "d");
  assert.equal(outsiderEnsembleRank(r, [0.5, 0.5, 0.5]), 1);
  // 풀 꼴찌 d와 점수가 같으면(동점) 더 높은 쪽으로 세지 않는다 → 1 + 3
  assert.equal(outsiderEnsembleRank(r, [-0.5, -0.5, -0.5]), 4);
});

test("volMultiplier·equalWeightSigma·alignCloses", () => {
  assert.equal(volMultiplier(0.4, 0.2, 2), 0.5);
  assert.equal(volMultiplier(0.1, 0.2, 2), 1);
  assert.equal(volMultiplier(Number.NaN, 0.2, 2), 1);
  const cal = ["d1", "d2", "d3"], idx = new Map([["d1", 0], ["d3", 1]]);
  assert.deepEqual([...alignCloses(cal, idx, [10, 12])], [10, 10, 12]);
  const flat = new Float64Array(30).fill(100);
  assert.equal(equalWeightSigma([flat], 29, 20, 252), 0);
  assert.ok(Number.isNaN(equalWeightSigma([flat], 5, 20, 252)));
});

test("simSm3: 불변식 — 현금 ≥ 0, 보유 8종목 이하, 정수 주, 매수 불가 종목 미매수, 평가액 재계산", () => {
  const { r } = run(makeData());
  assert.ok(r.days.length > 100);
  assert.ok(r.maxHold <= SM3_MAX_STOCKS, `보유 ${r.maxHold}종목`);
  for (const t of r.trades) {
    assert.ok(Number.isInteger(t.qty) && t.qty >= 1, `${t.date} ${t.code} qty ${t.qty}`);
    assert.ok(t.price > 0 && t.amount > 0);
    if (t.side === "buy") assert.ok(t.code !== "100999", "1주가 계좌의 15%를 넘는 종목은 사지 않는다");
  }
  for (const d of r.days) {
    assert.ok(d.cash >= -1e-6, `${d.date} 현금 ${d.cash}`);
    const sum = d.holdings.reduce((a, h) => a + h.qty * h.close, 0);
    assert.ok(Math.abs(d.cash + sum - d.total) <= 1, `${d.date} 평가액 ${d.total} ≠ 현금+보유 ${d.cash + sum}`);
  }
  const first = r.trades[0];
  assert.equal(first.date > "2011-06-30", true);
  assert.equal(first.side, "buy");
});

test("simSm3: 같은 입력이면 같은 결과, 마지막 날 뒤 자료를 없는 것으로 봐도 앞 날짜 결과가 같다", () => {
  const a = run(makeData()).r, b = run(makeData()).r;
  assert.deepEqual(a.days.map((d) => d.total), b.days.map((d) => d.total));
  const cut = run(makeData(undefined, "2011-09-30")).r;
  const n = cut.days.length - 1; // 마지막 날은 신호 비교에서 제외(체결은 같지만 안전하게 앞 날짜만)
  assert.deepEqual(cut.days.slice(0, n).map((d) => d.total), a.days.slice(0, n).map((d) => d.total));
});

test("simSm3: FIP1 위성 손절 — 편입 뒤 최고가 대비 −20% 이하 종가가 나오면 다음 거래일 종가에 전량 매도하고 월말 신호까지 다시 사지 않는다", () => {
  // 상승 추세 최상위 종목 100000이 2011-08-15에 급락(−30%)
  const crash = "2011-08-15";
  const { r } = run(makeData((stocks, cal) => {
    const s = stocks.find((x) => x.code === "100000") as Fip1cSeries, k0 = cal.indexOf(crash);
    for (let k = k0; k < cal.length; k++) { s.close[k] *= 0.7; s.raw[k] = s.close[k]; }
  }));
  const stopSell = r.trades.find((t) => t.code === "100000" && t.side === "sell" && t.reason.startsWith("손절"));
  assert.ok(r.stopsFip >= 1);
  assert.ok(stopSell, "FIP 손절 매도 기록이 있어야 한다");
  assert.ok(stopSell.date > crash, `손절 체결 ${stopSell.date}은 급락일 ${crash} 다음 거래일 이후`);
  const dates = new Set(r.days.map((d) => d.date));
  assert.ok(dates.has(stopSell.date));
  // 손절 뒤 그 달 안에는 100000을 다시 사지 않는다(FIP 슬리브 기준: 다음 월말 신호 전까지)
  const rebuy = r.trades.find((t) => t.code === "100000" && t.side === "buy" && t.role === "fip" && t.date > stopSell.date && t.date.slice(0, 7) === stopSell.date.slice(0, 7));
  assert.equal(rebuy, undefined);
  assert.ok(SM3_STOP === 0.2);
});

test("simSm3: 마지막 데이터일 종가 판단은 체결 없이 다음 거래일 주문·목표로만 남는다", () => {
  const { r, kit } = run(makeData(undefined, "2011-09-30"), "2011-06-30", true);
  const last = kit.cal[kit.nCal - 1];
  assert.equal(last, "2011-09-30");
  assert.ok(r.trades.every((t) => t.date <= last));
  assert.ok(r.lastMonthEnd?.date === last, "마지막 데이터일이 월말이면 그날 신호가 남는다");
  const fipTargets = r.targets.filter((t) => t.role === "fip");
  assert.equal(fipTargets.length, 3);
  assert.ok(r.targets.filter((t) => t.role === "core").length === 2);
  const wCore = r.targets.filter((t) => t.role === "core").reduce((a, t) => a + t.weight, 0);
  assert.ok(Math.abs(wCore - 0.4) < 1e-9);
  assert.ok(SM3_BUYABLE_FRAC === 0.15);
});

// 코어 두 종목(100039·100038)은 그대로인데 100039의 시총만 from부터 mult배가 된 자료
const withMcapJump = (jumps: readonly { from: string; mult: number }[]) => (stocks: Fip1cSeries[], cal: string[]): void => {
  const s = stocks.find((x) => x.code === "100039") as Fip1cSeries, base = s.mcapEok[0];
  for (let k = 0; k < cal.length; k++) for (const j of jumps) if (cal[k] >= j.from) s.mcapEok[k] = base * j.mult;
};
/**
 * date 종가 기준 코어 100039의 계좌 대비 비중. 코어 종목 구성이 그대로인지도 확인한다.
 * 이 자료는 LV 슬리브가 커져 현금이 모자라 두 번째 코어(100038) 매수가 잘리므로, 먼저 사는 100039로 본다.
 */
const weight039 = (r: ReturnType<typeof simSm3>, date: string): number => {
  const d = r.days.find((x) => x.date === date) as (typeof r.days)[number], core = d.holdings.filter((h) => h.role === "core");
  assert.deepEqual(core.map((h) => h.code).sort(), ["100038", "100039"], `${date} 코어 종목은 그대로여야 한다`);
  const h = core.find((x) => x.code === "100039") as (typeof core)[number];
  return (h.qty * h.close) / d.total;
};
/** 100039의 시총이 3배(12,000억)일 때와 기본(4,000억)일 때의 목표 비중. 둘 다 시총 상위 2 안이라 코어 교체는 없다. */
const W_HIGH = 0.4 * (12000 / (12000 + 3900)), W_LOW = 0.4 * (4000 / (4000 + 3900));
/** 처음부터 3배였다가 date부터 기본으로 내려오는 자료(비중을 줄이는 쪽이라 현금 한도에 걸리지 않는다) */
const dropFrom = (date: string) => withMcapJump([{ from: "2010-01-04", mult: 3 }, { from: date, mult: 1 }]);

test("simSm3: 코어 종목이 그대로여도 월 체결 비중은 그 달 신호일 시총 비율로 새로 계산한다", () => {
  // 2011-08-10에 시총이 줄어듦 → 8월 말(08-31) 신호, 09-01 체결부터 반영
  const { r } = run(makeData(dropFrom("2011-08-10")));
  assert.ok(Math.abs(weight039(r, "2011-07-01") - W_HIGH) < 0.005, `07-01 ${weight039(r, "2011-07-01")}`);
  assert.ok(weight039(r, "2011-08-31") > W_LOW + 0.015, `신호일 당일에는 아직 바꾸지 않는다: ${weight039(r, "2011-08-31")}`);
  assert.ok(Math.abs(weight039(r, "2011-09-01") - W_LOW) < 0.005, `09-01 ${weight039(r, "2011-09-01")} (기대 ${W_LOW})`);
  // 코어 교체 주문은 없었다(비중 맞춤만)
  assert.ok(r.trades.filter((t) => t.role === "core" && t.date > "2011-07-01").every((t) => t.reason === "월말 코어 비중 맞춤"));
});

test("simSm3: 코어 비중에는 신호일까지의 시총만 쓴다(체결일에 바뀐 시총은 다음 달에 반영)", () => {
  const { r } = run(makeData(dropFrom("2011-09-01")));
  assert.ok(weight039(r, "2011-09-01") > W_LOW + 0.04, `체결일에 바뀐 시총은 쓰지 않는다: ${weight039(r, "2011-09-01")}`);
  assert.ok(Math.abs(weight039(r, "2011-10-03") - W_LOW) < 0.005, `다음 월 체결에 반영: ${weight039(r, "2011-10-03")}`);
});

test("simSm3: 화면용 코어 목표 — 월말 신호 직후는 그 신호일 시총, 월중에는 마지막 월 체결에 쓴 비율", () => {
  const jump = withMcapJump([{ from: "2011-08-10", mult: 3 }]), after = W_HIGH;
  const wOf = (end: string, me: boolean): number => run(makeData(jump, end), "2011-06-30", me).r.targets.find((t) => t.role === "core" && t.code === "100039")?.weight as number;
  assert.ok(Math.abs(wOf("2011-08-30", false) - W_LOW) < 1e-9, "월중에는 아직 옛 비율");
  assert.ok(Math.abs(wOf("2011-08-31", true) - after) < 1e-9, "월말 신호 뒤 다음 거래일 목표");
  assert.ok(Math.abs(wOf("2011-09-15", false) - after) < 1e-9, "체결 뒤 월중 목표");
});

// ---- 코어 자리 규칙(0주여도 자리 점유, 매수 가능 여부는 월 신호일에 고정) ----
const patch = (stocks: Fip1cSeries[], code: string, px: (k: number) => number, mcapEok: number): void => {
  const s = stocks.find((x) => x.code === code) as Fip1cSeries;
  for (let k = 0; k < s.close.length; k++) { s.close[k] = px(k); s.raw[k] = s.close[k]; s.mcapEok[k] = mcapEok; }
};
/**
 * 엔진의 상태와 주문 사유를 쓰지 않고 시총·원 종가·월 신호일 평가액만으로 코어 자리와 5거래일 카운터를 다시 계산한다(이 합성 자료에는 거래정지·상장폐지가 없다).
 * 정식 교체 체결일도 월 체결일도 아닌 날의 코어 주문(위반)과, 주문이 있는 정식 교체일을 돌려준다.
 */
function auditCore(data: Fip1cData, r: ReturnType<typeof simSm3>, startDate = "2011-06-30"): { bad: string[]; swaps: string[]; seats: Map<string, string[]> } {
  const { cal } = data, cS = cal.indexOf(startDate), dayOf = new Map(r.days.map((d) => [d.date, d])), bad: string[] = [], swaps: string[] = [], seatsOn = new Map<string, string[]>();
  const isSignal = (k: number): boolean => k >= cS && k + 1 < cal.length && cal[k].slice(0, 7) !== cal[k + 1].slice(0, 7);
  const heldCore = (k: number): Map<string, number> => new Map((dayOf.get(cal[k])?.holdings ?? []).filter((h) => h.role === "core").map((h) => [h.code, h.qty]));
  let seats: string[] = [], ref = { k: cS, V: SM3_CAPITAL }, pend: { out: string[]; in: string[] } | null = null;
  const cnt = new Map<string, number>();
  for (let k = cS; k < cal.length; k++) {
    let swap = false;
    if (pend) {
      const p = pend; pend = null;
      swap = p.out.some((q) => (heldCore(k - 1).get(q) ?? 0) > 0);
      if (swap) swaps.push(cal[k]);
      seats = [...seats.filter((q) => !p.out.includes(q)), ...p.in];
      for (const q of p.out) cnt.delete(q);
    }
    seatsOn.set(cal[k], [...seats].sort());
    if (!swap && !isSignal(k - 1)) for (const t of r.trades) if (t.role === "core" && t.date === cal[k]) bad.push(`${t.date} ${t.side} ${t.code} ${t.qty}주`);
    for (const q of heldCore(k).keys()) if (!seats.includes(q)) bad.push(`${cal[k]} 자리 없는 ${q} 보유`);
    if (isSignal(k)) ref = { k, V: k === cS ? SM3_CAPITAL : (dayOf.get(cal[k]) as { total: number }).total };
    const top = data.stocks.filter((s) => s.raw[ref.k] <= SM3_BUYABLE_FRAC * ref.V).map((s) => ({ code: s.code, mc: s.mcapEok[k] })).sort((a, b) => b.mc - a.mc).slice(0, 2).map((x) => x.code);
    for (const q of seats) cnt.set(q, top.includes(q) ? 0 : (cnt.get(q) ?? 0) + 1);
    const out = seats.filter((q) => (cnt.get(q) as number) >= 5), inn = top.filter((q) => !seats.includes(q)).slice(0, 2 - (seats.length - out.length));
    if (out.length || inn.length) pend = { out, in: inn };
  }
  return { bad, swaps, seats: seatsOn };
}
const coreTrades = (r: ReturnType<typeof simSm3>, code?: string) => r.trades.filter((t) => t.role === "core" && (!code || t.code === code));
/** 시총 1위 100039(비쌈 없음), 2위는 1주 100만 원인데 시총이 작아 목표 금액이 1주의 절반에 못 미친다 → 0주 */
const zeroShare = (stocks: Fip1cSeries[]): void => {
  patch(stocks, "100999", () => 1000, 1);
  patch(stocks, "100039", () => 50_000, 400_000);
  patch(stocks, "100038", () => 1_000_000, 3_900);
};

test("simSm3 코어 자리 ①: 한 종목이 0주여도 자리를 차지하고, 남은 코어 종목을 월 체결 사이에 팔지 않는다", () => {
  const data = makeData(zeroShare), { r } = run(data), a = auditCore(data, r);
  assert.deepEqual(a.bad, []);
  assert.deepEqual(a.swaps, []);
  assert.equal(coreTrades(r, "100038").length, 0, "0주 종목은 사지 못한다");
  const first = r.trades.find((t) => t.code === "100039" && t.role === "core");
  assert.equal(first?.qty, Math.round((0.4 * SM3_CAPITAL * (400_000 / 403_900)) / 50_000));
  const july = r.days.filter((d) => d.date.startsWith("2011-07")).map((d) => d.holdings.find((h) => h.role === "core")?.qty);
  assert.deepEqual([...new Set(july)], [first?.qty], "7월 내내 수량이 그대로다");
  // 화면 목표에는 자리만 차지한 종목도 한 줄로 남고, 코어 목표 합은 40%다
  const t = r.targets.filter((x) => x.role === "core");
  assert.deepEqual(t.map((x) => x.code).sort(), ["100038", "100039"]);
  assert.ok(Math.abs(t.reduce((s, x) => s + x.weight, 0) - 0.4) < 1e-9);
});

test("simSm3 코어 자리 ①-2: 0주였던 종목은 다음 월 체결에서 살 수 있게 되면 산다", () => {
  const data = makeData((stocks, cal) => { zeroShare(stocks); const s = stocks.find((x) => x.code === "100038") as Fip1cSeries; for (let k = cal.indexOf("2011-08-10"); k < cal.length; k++) s.mcapEok[k] = 300_000; });
  const { r } = run(data);
  assert.deepEqual(auditCore(data, r).bad, []);
  assert.equal(coreTrades(r, "100038")[0]?.date, "2011-09-01");
});

test("simSm3 코어 자리 ②: 시총 2위가 15%를 넘어 다음 순위로 대체돼도 반복 교체가 없다", () => {
  const data = makeData((stocks) => { zeroShare(stocks); patch(stocks, "100999", () => 3_000_000, 200_000); });
  const { r } = run(data), a = auditCore(data, r);
  assert.deepEqual(a.bad, []);
  assert.deepEqual(a.swaps, []);
  assert.equal(coreTrades(r, "100999").length, 0);
  assert.deepEqual(a.seats.get("2011-07-15"), ["100038", "100039"], "대체 종목이 자리를 차지한다");
  assert.ok((r.days.find((d) => d.date === "2011-07-29")?.holdings.find((h) => h.role === "core")?.qty ?? 0) > 50);
});

test("simSm3 코어 자리 ③: 달 중간에 15% 기준을 넘나들어도 다음 월 신호일까지 교체하지 않는다", () => {
  // 100999: 시총 2위. 월 신호일(06-30·07-29)에는 140만 원, 07-06~07-20에는 300만 원
  const cal = makeData().cal, hi = (d: string): boolean => d >= "2011-07-06" && d <= "2011-07-20";
  const up = makeData((stocks) => { patch(stocks, "100039", () => 50_000, 400_000); patch(stocks, "100038", () => 30_000, 150_000); patch(stocks, "100999", (k) => (hi(cal[k]) ? 3_000_000 : 1_400_000), 300_000); });
  const a = run(up).r, x = auditCore(up, a);
  assert.deepEqual(x.bad, []);
  assert.deepEqual(x.swaps.filter((d) => d < "2011-08-01"), []);
  assert.deepEqual(coreTrades(a).filter((t) => t.date > "2011-07-01" && t.date < "2011-08-01"), []);
  // 반대: 월 신호일에는 300만 원(매수 불가), 달 중간에 140만 원으로 내려와도 자리를 빼앗지 않는다
  const down = makeData((stocks) => { patch(stocks, "100039", () => 50_000, 400_000); patch(stocks, "100038", () => 30_000, 150_000); patch(stocks, "100999", (k) => (hi(cal[k]) ? 1_400_000 : 3_000_000), 300_000); });
  const b = run(down).r, y = auditCore(down, b);
  assert.deepEqual(y.bad, []);
  assert.equal(coreTrades(b, "100999").length, 0);
});

test("simSm3 코어 자리 ④: 계좌 평가액이 줄어 15% 기준에 걸려도 다음 월 신호 뒤 5거래일이 지나야 정식 교체한다", () => {
  // 100999는 줄곧 140만 원(1,000만 원의 14%). 07-08에 100039가 90% 떨어져 07-29 신호일에도 15% 기준이 140만 원보다 낮다
  const cal = makeData().cal, k0 = cal.indexOf("2011-07-08");
  const data = makeData((stocks) => { patch(stocks, "100039", (k) => (k < k0 ? 50_000 : 5_000), 400_000); patch(stocks, "100038", () => 30_000, 150_000); patch(stocks, "100999", () => 1_400_000, 300_000); });
  const { r } = run(data), a = auditCore(data, r);
  const low = r.days.find((d) => d.date === "2011-07-08") as (typeof r.days)[number], sig = r.days.find((d) => d.date === "2011-07-29") as (typeof r.days)[number];
  assert.ok(1_400_000 > SM3_BUYABLE_FRAC * low.total && 1_400_000 > SM3_BUYABLE_FRAC * sig.total, `평가액 ${low.total}·${sig.total}`);
  assert.deepEqual(a.bad, []);
  // 월 신호일 07-29를 1일째로 세어 08-04가 5일째, 다음 거래일 08-05 체결
  assert.equal(a.swaps[0], "2011-08-05");
  assert.deepEqual(coreTrades(r).filter((t) => t.date > "2011-07-01" && t.date < "2011-08-01"), []);
  const out = r.trades.find((t) => t.role === "core" && t.code === "100999" && t.side === "sell" && t.date === "2011-08-05");
  assert.ok(out, "정식 교체일에 100999를 판다");
});
