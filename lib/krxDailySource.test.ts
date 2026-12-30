import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { fetchKrxDay } from "@/lib/krxDailySource";

console.log = () => {}; // 표준 출력에 찍힌 로그가 Node 테스트 실행기의 결과 전송과 섞이면 가끔 "Unable to deserialize cloned data"로 실패한다
const realFetch = globalThis.fetch, realTimeout = globalThis.setTimeout;
type Reply = { status?: number; json?: unknown } | Error;
let fsc: (url: URL) => Reply, krx: (url: URL) => Reply, seen: string[];

const fscBody = (items: unknown[]): Reply => ({ json: { response: { header: { resultCode: "00", resultMsg: "NORMAL SERVICE." }, body: { totalCount: items.length, items: { item: items } } } } });
const fscStock = (n: number, market: string, base = 0) => Array.from({ length: n }, (_, i) => ({ basDt: "20261223", srtnCd: String(base + i).padStart(6, "0"), itmsNm: "종목", mrktCtg: market, clpr: "100", mkp: "99", hipr: "101", lopr: "98", trqu: i === 0 ? "0" : "10", trPrc: "1000", mrktTotAmt: "500000000", lstgStCnt: "5000000" }));
const krxRows = (n: number) => ({ json: { OutBlock_1: Array.from({ length: n }, (_, i) => ({ ISU_CD: String(i).padStart(6, "0"), TDD_CLSPRC: "200" })) } });

beforeEach(() => {
  process.env.DATA_GO_KR_KEY = "fsc-key-value"; process.env.KRX_API_KEY = "krx-key-value"; seen = [];
  globalThis.setTimeout = ((fn: () => void) => realTimeout(fn, 0)) as unknown as typeof setTimeout; // 재시도 대기 생략
  globalThis.fetch = (async (input: string) => {
    const url = new URL(input), isFsc = url.hostname === "apis.data.go.kr"; seen.push(isFsc ? "fsc" : "krx");
    const r = (isFsc ? fsc : krx)(url); if (r instanceof Error) throw r;
    return new Response(JSON.stringify(r.json ?? {}), { status: r.status ?? 200 });
  }) as unknown as typeof fetch;
});
afterEach(() => { globalThis.fetch = realFetch; globalThis.setTimeout = realTimeout; });

test("새 자료가 충분하면 KRX를 부르지 않고, 코스피·코스닥은 한 번에 받는다", async () => {
  fsc = () => fscBody([...fscStock(900, "KOSPI"), ...fscStock(1500, "KOSDAQ", 1000), ...fscStock(100, "KONEX", 5000)]); krx = () => new Error("부르면 안 됨");
  const [a, b] = await Promise.all([fetchKrxDay("stk_bydd_trd", "2026-12-01"), fetchKrxDay("ksq_bydd_trd", "20261201")]);
  assert.deepEqual([a.length, b.length, seen.join()], [900, 1500, "fsc"]);
  assert.deepEqual(a[0], { BAS_DD: "20261223", ISU_CD: "000000", ISU_NM: "종목", MKT_NM: "KOSPI", TDD_CLSPRC: "100", TDD_OPNPRC: "99", TDD_HGPRC: "101", TDD_LWPRC: "98", ACC_TRDVOL: "0", ACC_TRDVAL: "1000", MKTCAP: "500000000", LIST_SHRS: "5000000" });
});
test("새 자료가 없으면 KRX를 쓰고, 둘 다 없으면 빈 배열이다", async () => {
  fsc = () => fscBody([]); krx = () => krxRows(950);
  assert.equal((await fetchKrxDay("stk_bydd_trd", "2026-12-02")).length, 950);
  krx = () => krxRows(0);
  assert.deepEqual(await fetchKrxDay("stk_bydd_trd", "2026-12-03"), []);
});
test("덜 올라온 하루치는 쓰지 않는다: KRX가 있으면 KRX, 없으면 던진다", async () => {
  fsc = () => fscBody(fscStock(300, "KOSPI")); krx = () => krxRows(950);
  assert.equal((await fetchKrxDay("stk_bydd_trd", "2026-12-04"))[0].TDD_CLSPRC, "200");
  krx = () => krxRows(0);
  await assert.rejects(fetchKrxDay("stk_bydd_trd", "2026-12-07"), /아직 올라오는 중/);
  delete process.env.KRX_API_KEY;
  await assert.rejects(fetchKrxDay("stk_bydd_trd", "2026-12-08"), /아직 올라오는 중/);
});
test("2020년 이전은 KRX만 부르고, 지수는 이름이 정확히 같은 것만 돌려준다", async () => {
  fsc = () => new Error("부르면 안 됨"); krx = () => krxRows(900);
  await fetchKrxDay("stk_bydd_trd", "2019-12-30");
  assert.equal(seen.join(), "krx");
  fsc = () => fscBody([{ basDt: "20261223", idxNm: "코스피", clpr: "4,100.50" }, { basDt: "20261223", idxNm: "코스피 200", clpr: "550" }]);
  assert.deepEqual(await fetchKrxDay("kospi_dd_trd", "2026-12-23"), [{ BAS_DD: "20261223", IDX_NM: "코스피", CLSPRC_IDX: "4100.50" }]);
});
test("새 자료 없음 + KRX 오류(종료 뒤)는 빈 배열, 둘 다 오류면 던지고 키는 드러나지 않는다", async () => {
  fsc = () => fscBody([]); krx = () => ({ status: 403 });
  assert.deepEqual(await fetchKrxDay("etf_bydd_trd", "2026-12-09"), []);
  fsc = (u) => new Error(`연결 실패 ${u.toString()}`);
  await assert.rejects(fetchKrxDay("etf_bydd_trd", "2026-12-10"), (e: Error) => !e.message.includes("fsc-key-value") && !e.message.includes("krx-key-value") && /HTTP 403/.test(e.message));
});
// 아래는 연결 실패를 기억하는 상태가 남으므로 맨 뒤에 둔다
test("금융위원회 서버에 연결하지 못하면 그 뒤로는 바로 KRX를 쓰고, KRX의 정상적인 0행은 휴장일로 본다", async () => {
  fsc = () => new Error("연결 실패"); krx = () => krxRows(950);
  assert.equal((await fetchKrxDay("stk_bydd_trd", "2026-12-14")).length, 950);
  krx = () => krxRows(0);
  assert.deepEqual(await fetchKrxDay("stk_bydd_trd", "2026-12-25"), []);
  assert.equal(seen.includes("fsc"), false);
  krx = () => ({ json: { respMsg: "종료" } });
  await assert.rejects(fetchKrxDay("stk_bydd_trd", "2026-12-15"), /연결하지 못함.*OutBlock_1/);
});
test("KRX 키가 없으면(종료 뒤) 연결 실패 뒤에도 금융위원회 서버를 다시 부른다", async () => {
  delete process.env.KRX_API_KEY; fsc = () => fscBody(fscStock(900, "KOSPI"));
  assert.equal((await fetchKrxDay("stk_bydd_trd", "2026-12-16")).length, 900);
});
