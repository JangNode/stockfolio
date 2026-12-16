import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  allocateBuys, annualizedGapPp, assertPaperRequest, decomposeMonth, fillVsClosePct, forwardReturn, krxTickUp, parseAccountNo, parseForwardLog, planRebalance, targetShares,
} from "@/lib/fip1cPaper";
import { KIS_PAPER_BASE_URL, KIS_PAPER_TR } from "@/lib/fip1cPaperConfig";

test("모의투자 가드: 모의 도메인 + 모의 TR ID만 통과", () => {
  for (const tr of Object.values(KIS_PAPER_TR)) assert.doesNotThrow(() => assertPaperRequest(`${KIS_PAPER_BASE_URL}/uapi/domestic-stock/v1/trading/order-cash`, tr));
  assert.doesNotThrow(() => assertPaperRequest(`${KIS_PAPER_BASE_URL}/oauth2/tokenP`, null));
});

test("모의투자 가드: 실전 도메인·변형 주소·실전 TR ID는 즉시 실패", () => {
  const bad = [
    "https://openapi.koreainvestment.com:9443/uapi/domestic-stock/v1/trading/order-cash",
    "https://openapi.koreainvestment.com:29443/uapi/domestic-stock/v1/trading/order-cash",
    "https://openapivts.koreainvestment.com:9443/uapi/domestic-stock/v1/trading/order-cash",
    "http://openapivts.koreainvestment.com:29443/uapi/domestic-stock/v1/trading/order-cash",
    "https://openapivts.koreainvestment.com.example.com:29443/x",
    "https://user:pw@openapivts.koreainvestment.com:29443/x",
    "https://openapivts.koreainvestment.com/x",
    "not a url",
  ];
  for (const u of bad) assert.throws(() => assertPaperRequest(u, KIS_PAPER_TR.buy), /모의투자 가드/, u);
  for (const tr of ["TTTC0802U", "TTTC0801U", "TTTC0012U", "TTTC0011U", "TTTC8434R", "TTTC8001R", "TTTC8908R", "", "VTTC0803U"]) {
    assert.throws(() => assertPaperRequest(`${KIS_PAPER_BASE_URL}/uapi/domestic-stock/v1/trading/order-cash`, tr), /모의투자 가드/, tr);
  }
});

test("모의투자 코드에 실전 주문 경로가 없다(실전 도메인·실전 TR ID·실전 키·실전 클라이언트)", () => {
  const files = ["lib/fip1cPaper.ts", "lib/fip1cPaperConfig.ts", "lib/kisPaper.ts", "lib/fip1cPaperStorage.ts", "scripts/fip1c-paper.ts", ".github/workflows/fip1c-paper.yml"];
  for (const f of files) {
    const src = readFileSync(join(process.cwd(), f), "utf8");
    // 실전 도메인 주소는 실행 시작 때 가드가 막는지 확인하는 한 줄(scripts/fip1c-paper.ts selfCheckGuard)에만 있다.
    const realHost = src.split("\n").filter((l) => l.includes("openapi.koreainvestment.com"));
    if (f === "scripts/fip1c-paper.ts") {
      assert.equal(realHost.length, 1, `${f}: 실전 도메인 주소는 가드 자체 점검 한 줄에만`);
      assert.match(realHost[0], /^\s*assertPaperRequest\("https:\/\/openapi\.koreainvestment\.com:9443\//, `${f}: 가드 자체 점검 줄 형태`);
      assert.match(src, /function selfCheckGuard\(\): void \{\n  try \{\n    assertPaperRequest\("https:\/\/openapi\.koreainvestment\.com:9443\/[^"]*", "VTTC0802U"\);\n  \} catch \{\n    return;\n  \}\n  throw /, `${f}: selfCheckGuard 형태`);
    } else assert.deepEqual(realHost, [], `${f}: 실전 도메인 주소`);
    assert.equal(/TTTC\d|CTSC\d/.test(src), false, `${f}: 실전 TR ID`);
    assert.equal(/KIS_APP_KEY|KIS_APP_SECRET|KIS_BASE_URL/.test(src), false, `${f}: 실전 키·주소 환경 변수`);
    assert.equal(/from "@\/lib\/kis"|from "\.\/kis"|lib\/kis\.ts"/.test(src), false, `${f}: 실전 클라이언트 import`);
  }
  // 네트워크 요청은 lib/kisPaper.ts의 fetch 두 곳뿐이고, 둘 다 리다이렉트를 따라가지 않는다(가드 우회 방지).
  const kp = readFileSync(join(process.cwd(), "lib/kisPaper.ts"), "utf8");
  assert.equal(kp.match(/\bfetch\(/g)?.length, 2, "kisPaper.ts fetch 개수");
  assert.equal(kp.match(/redirect: "error"/g)?.length, 2, "kisPaper.ts redirect: error 개수");
  assert.equal(kp.match(/assertPaperRequest\(url, /g)?.length, 2, "kisPaper.ts 가드 호출 개수");
});

test("계좌번호 파싱(숫자 10자리)", () => {
  assert.deepEqual(parseAccountNo("12345678-01"), { cano: "12345678", prdt: "01" });
  assert.deepEqual(parseAccountNo("1234567801"), { cano: "12345678", prdt: "01" });
  assert.throws(() => parseAccountNo("1234-5678"));
  assert.throws(() => parseAccountNo(undefined));
});

test("KRX 호가 단위 올림", () => {
  assert.equal(krxTickUp(1_999.2), 2_000);
  assert.equal(krxTickUp(4_996), 5_000);
  assert.equal(krxTickUp(11_231), 11_240);
  assert.equal(krxTickUp(44_440), 44_450);
  assert.equal(krxTickUp(193_617), 193_700);
  assert.equal(krxTickUp(278_255), 278_500);
  assert.equal(krxTickUp(1_249_370), 1_250_000);
  assert.equal(krxTickUp(191_700), 191_700);
});

test("목표 수량: 카드와 같이 줄마다 반올림한 뒤 종목별로 더한다", () => {
  const t = targetShares([
    { code: "005930", name: "삼성전자", weight: 0.2237, close: 191_700 },
    { code: "000660", name: "SK하이닉스", weight: 0.1763, close: 1_237_000 },
    { code: "000660", name: "SK하이닉스", weight: 0.02, close: 1_237_000 },
    { code: "005930", name: "삼성전자", weight: 0.02, close: 191_700 },
    { code: "999999", name: "종가없음", weight: 0.02, close: null },
  ], 30_000_000);
  // 카드 화면(3천만 원): 코어 35주·4주, FIP1 3주·0주
  assert.equal(t.get("005930")?.qty, 38);
  assert.equal(t.get("000660")?.qty, 4);
  assert.equal(t.get("999999")?.qty, 0);
  assert.ok(Math.abs((t.get("005930")?.weight ?? 0) - 0.2437) < 1e-12);
});

const T = (entries: [string, number, number][]) => new Map(entries.map(([code, qty, weight]) => [code, { name: code, qty, weight }]));

test("주문 계획: 목표에 없는 보유는 전량 매도, 늘어나면 매수, 돈이 충분하면 줄이지 않음", () => {
  const p = planRebalance({
    targets: T([["A", 10, 0.5], ["B", 5, 0.25]]),
    holdings: new Map([["A", { name: "A", qty: 12 }], ["C", { name: "C", qty: 3 }]]),
    prices: new Map([["A", 1_000], ["B", 1_000], ["C", 1_000]]),
    accountWon: 20_000, cashWon: 10_000, feeRate: 0.00015, taxRate: 0.002,
  });
  assert.deepEqual(p.sells.map((s) => [s.code, s.qty]), [["A", 2], ["C", 3]]);
  assert.deepEqual(p.buys.map((s) => [s.code, s.qty]), [["B", 5]]);
  assert.deepEqual(p.reduced, []);
});

test("주문 계획: 돈이 모자라면 (실제 비중 − 목표 비중)이 가장 큰 종목부터 1주씩 줄인다", () => {
  // 계좌 10,000원, 현금 10,000원. 목표 A 6주(비중 0.5 → 실제 0.6), B 5주(비중 0.5 → 실제 0.5): 필요 11,000원 > 10,000원
  const p = planRebalance({
    targets: T([["A", 6, 0.5], ["B", 5, 0.5]]),
    holdings: new Map(),
    prices: new Map([["A", 1_000], ["B", 1_000]]),
    accountWon: 10_000, cashWon: 10_000, feeRate: 0, taxRate: 0,
  });
  assert.deepEqual(p.reduced.map((r) => [r.code, r.by]), [["A", 1]]);
  assert.deepEqual(p.buys.map((s) => [s.code, s.qty]).sort(), [["A", 5], ["B", 5]]);
});

test("주문 계획: 가격이 없는 종목은 주문하지 않고 보유 그대로", () => {
  const p = planRebalance({
    targets: T([["A", 1, 0.5]]),
    holdings: new Map([["H", { name: "H", qty: 7 }]]),
    prices: new Map([["A", 1_000]]),
    accountWon: 10_000, cashWon: 10_000, feeRate: 0, taxRate: 0,
  });
  assert.deepEqual(p.noPrice, ["H"]);
  assert.deepEqual(p.sells, []);
  assert.equal(p.finalQty.get("H"), 7);
});

test("동시호가 매수 배분: 현금 안에서 앞에서부터, 나머지는 재시도 대상으로", () => {
  const { now, rest } = allocateBuys([{ code: "A", name: "A", qty: 3 }, { code: "B", name: "B", qty: 4 }], (c) => (c === "A" ? 1_000 : 500), 2_600, 0);
  assert.deepEqual(now.map((x) => [x.code, x.qty]), [["A", 2], ["B", 1]]);
  assert.deepEqual(rest.map((x) => [x.code, x.qty]), [["A", 1], ["B", 3]]);
});

test("체결가와 종가 차이: 양수 = 불리", () => {
  assert.equal(fillVsClosePct("buy", 101, 100), 1);
  assert.equal(fillVsClosePct("sell", 99, 100), 1);
  assert.equal(fillVsClosePct("buy", 0, 100), null);
});

test("포워드 장부 파싱과 구간 수익: (from, to], 끝 날짜가 없으면 null", () => {
  const log = parseForwardLog("date,fip1c_ret_pct,rm1sc_ret_pct,b069500_ret_pct\n2027-01-04,0,0,0\n2027-01-05,1,9,2\n2027-01-06,-1,9,0\n");
  const r = forwardReturn(log, "2027-01-04", "2027-01-06");
  assert.ok(r && Math.abs(r.fip1c - (1.01 * 0.99 - 1)) < 1e-12 && Math.abs(r.b069500 - 0.02) < 1e-12);
  assert.equal(forwardReturn(log, "2027-01-04", "2027-01-07"), null);
  assert.throws(() => parseForwardLog("date,x\n"));
});

test("월 차이 분해: 체결가·비용·나머지 합이 차이와 같다", () => {
  const d = decomposeMonth({
    startValue: 100_000_000, paperRet: 0.01, fwdRet: 0.015,
    fills: [{ side: "buy", qty: 10, avgPrice: 101_000, close: 100_000 }, { side: "sell", qty: 10, avgPrice: 99_000, close: 100_000 }],
    actualCost: 5_000, feeRate: 0.00015, taxRate: 0.002, slipRate: 0.001,
  });
  assert.ok(Math.abs(d.gap_pp - -0.5) < 1e-9);
  assert.ok(Math.abs(d.fill_pp - -0.02) < 1e-9); // (1,000 + 1,000) × 10 ÷ 1억
  assert.ok(Math.abs(d.gap_pp - (d.fill_pp + d.cost_pp + d.qty_other_pp)) < 1e-12);
  assert.ok(Math.abs(annualizedGapPp(0.02, 0.01, 12) - (1.02 / 1.01 - 1) * 100) < 1e-9);
});
