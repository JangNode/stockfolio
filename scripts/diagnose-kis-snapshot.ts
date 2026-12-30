/**
 * [임시 점검 — 병합 금지] 월 마지막 거래일 밤에 KIS 종목 목록과 상장주식수를 받아 비공개 Storage에만 저장한다(사용자 결정 2026-12-30).
 * 저녁 종가는 잠정일 수 있어 저장하지 않는다. 한 종목이라도 못 받으면 저장하지 않고 실패한다. 23:00 KST를 넘기면 시작·저장하지 않는다.
 * 쓰기: Storage 새 파일 1개(덮어쓰기 금지), KIS 토큰 행 갱신만.
 */
import { gunzipSync, gzipSync } from "node:zlib";
import { getRawDailyForCheck } from "@/lib/kis";
import { kisMaster, type KisMarket } from "@/lib/kisMasterForCheck";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const BUCKET = "stock-daily-prices", PREFIX = "research/kis-month-end", D = process.env.KS_DATE || "2026-12-30", LAST = "22:58", WORKERS = 6, ROUNDS = 6;
const MIN: Record<KisMarket, number> = { kospi: 900, kosdaq: 1_600 }; // 2026-12-30 KRX 종목 수(935·1,800 안팎)보다 조금 낮게 — 목록이 덜 온 경우를 거른다
const kst = () => new Date().toLocaleString("sv-SE", { timeZone: "Asia/Seoul" }), sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
function checkTime() {
  const [d, t] = kst().split(" "), hm = t.slice(0, 5);
  if (d !== D) throw new Error(`오늘(${d})이 ${D}가 아니다`);
  if (hm < "15:40") throw new Error("장 마감 뒤에만 받는다");
  if (hm > LAST) throw new Error(`${LAST}이 지났다`);
}
async function main() {
  checkTime();
  const b = await supabaseAdmin.storage.getBucket(BUCKET);
  if (b.error || b.data.public !== false) throw new Error("버킷이 비공개인지 확인하지 못함");
  const startedAt = kst(), markets: Record<string, { listAt: string; rows: [string, string, number, string][] }> = {};
  for (const m of ["kospi", "kosdaq"] as const) {
    const list = await kisMaster(m), listAt = kst(), got = new Map<string, [number, string]>(), why = new Map<string, string>();
    if (list.size < MIN[m]) throw new Error(`${m} 목록 ${list.size}종목 — 너무 적다`);
    for (let round = 0; round < ROUNDS && got.size < list.size; round++) {
      if (round) await sleep(10_000 * round);
      checkTime();
      const todo = [...list.keys()].filter((c) => !got.has(c)); let i = 0;
      await Promise.all(Array.from({ length: WORKERS }, async () => {
        while (i < todo.length) {
          const c = todo[i++];
          try {
            const s = (await getRawDailyForCheck(c, D.replaceAll("-", ""), D.replaceAll("-", ""))).shares;
            if (Number.isInteger(s) && s > 0) got.set(c, [s, kst()]); else why.set(c, `주식 수 ${s}`);
          } catch (e) { why.set(c, (e as Error).message.slice(0, 120)); }
        }
      }));
      console.log(`${m} ${round + 1}회차: ${got.size}/${list.size} ${kst()}`);
    }
    const miss = [...list.keys()].filter((c) => !got.has(c));
    if (miss.length) throw new Error(`${m} 받지 못한 종목 ${miss.length}: ${miss.slice(0, 5).map((c) => `${c} ${why.get(c)}`).join(" / ")}`);
    markets[m] = { listAt, rows: [...list].map(([c, nm]) => [c, nm, ...got.get(c)!]) };
  }
  checkTime();
  const finishedAt = kst(), body = gzipSync(JSON.stringify({ date: D, startedAt, finishedAt, columns: ["code", "name", "listedShares", "receivedAt"], markets }));
  const path = `${PREFIX}/${D}/${finishedAt.slice(11, 16).replace(":", "")}.json.gz`;
  const up = await supabaseAdmin.storage.from(BUCKET).upload(path, body, { contentType: "application/gzip", upsert: false });
  if (up.error) throw new Error(`저장 실패: ${up.error.message}`);
  const dl = await supabaseAdmin.storage.from(BUCKET).download(path);
  if (dl.error || !Buffer.from(await dl.data.arrayBuffer()).equals(body)) throw new Error("저장한 파일을 다시 읽은 값이 다름");
  const back = JSON.parse(gunzipSync(body).toString()) as { markets: typeof markets };
  console.log(`SNAPSHOT OK ${path} ${body.length}바이트 | 코스피 ${back.markets.kospi.rows.length} · 코스닥 ${back.markets.kosdaq.rows.length} | 받은 시각 ${startedAt} ~ ${finishedAt} | 종가는 저장하지 않음`);
}
main().then(() => process.exit(0)).catch((e) => { console.error(`SNAPSHOT 실패: ${e instanceof Error ? e.message.slice(0, 600) : "?"} ${kst()}`); process.exit(1); });
