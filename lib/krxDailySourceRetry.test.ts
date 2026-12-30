import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { fetchKrxDay } from "@/lib/krxDailySource";

// 예약 작업(FSC_ATTEMPT 있음)이 언제 새 실행기를 부르고 언제 바로 KRX로 가는지. 연결 실패는 기억되므로 연결 실패 시험을 뒤에 둔다.
console.log = () => {}; // 표준 출력에 찍힌 로그가 Node 테스트 실행기의 결과 전송과 섞이면 가끔 "Unable to deserialize cloned data"로 실패한다
const realFetch = globalThis.fetch, realTimeout = globalThis.setTimeout;
const dir = mkdtempSync(join(tmpdir(), "fsc-retry-")), marker = join(dir, "marker");
let fsc: () => Response, seen: string[];
const krxOk = () => new Response(JSON.stringify({ OutBlock_1: Array.from({ length: 950 }, () => ({ ISU_CD: "000000", TDD_CLSPRC: "200" })) }));
const envelope = (code: string) => new Response(JSON.stringify({ response: { header: { resultCode: code, resultMsg: "MSG" }, body: { totalCount: 0, items: "" } } }));

beforeEach(() => {
  process.env.DATA_GO_KR_KEY = "fsc-key-value"; process.env.KRX_API_KEY = "krx-key-value"; process.env.FSC_ATTEMPT = "1"; process.env.FSC_RETRY_MARKER = marker;
  seen = []; rmSync(marker, { force: true });
  globalThis.setTimeout = ((fn: () => void) => realTimeout(fn, 0)) as unknown as typeof setTimeout;
  globalThis.fetch = (async (input: string) => { const isFsc = new URL(input).hostname === "apis.data.go.kr"; seen.push(isFsc ? "fsc" : "krx"); return isFsc ? fsc() : krxOk(); }) as unknown as typeof fetch;
});
afterEach(() => { globalThis.fetch = realFetch; globalThis.setTimeout = realTimeout; delete process.env.FSC_ATTEMPT; delete process.env.FSC_RETRY_MARKER; });

test("한도 초과(429)·접근 거부(403)·키 오류·한도 코드는 다시 돌리지 않고 한 번 만에 KRX로 간다", async () => {
  const cases: (() => Response)[] = [
    () => new Response("Too Many", { status: 429 }), () => new Response("Forbidden", { status: 403 }),
    () => new Response("<cmmMsgHeader><returnAuthMsg>SERVICE_KEY_IS_NOT_REGISTERED_ERROR</returnAuthMsg><returnReasonCode>30</returnReasonCode></cmmMsgHeader>"), () => envelope("22"),
  ];
  for (const [i, reply] of cases.entries()) {
    seen = []; fsc = reply;
    assert.equal((await fetchKrxDay("stk_bydd_trd", `2026-11-0${i + 2}`)).length, 950);
    assert.deepEqual([seen.join(), existsSync(marker)], ["fsc,krx", false]);
  }
});
test("서버 오류·연결 끊김이면 1·2회차는 KRX를 부르지 않고 표시를 남기며 던진다", async () => {
  for (const [i, reply] of [() => new Response("", { status: 503 }), () => envelope("05"), () => { throw new TypeError("fetch failed"); }].entries()) {
    process.env.FSC_ATTEMPT = i === 0 ? "1" : "2"; seen = []; rmSync(marker, { force: true }); fsc = reply as () => Response;
    await assert.rejects(fetchKrxDay("stk_bydd_trd", `2026-11-1${i}`), /새 실행기에서 다시 돌린다/);
    assert.deepEqual([seen.includes("krx"), existsSync(marker)], [false, true]);
  }
});
test("3회차에서도 연결되지 않으면 KRX를 쓰고, 표시는 남기지 않는다", async () => {
  process.env.FSC_ATTEMPT = "3"; fsc = () => { throw new TypeError("fetch failed"); };
  assert.equal((await fetchKrxDay("stk_bydd_trd", "2026-11-20")).length, 950);
  assert.equal(existsSync(marker), false);
});
