/** [점검용, 병합 금지] 한 번만 돌린 사본(once)과 여러 번 돌린 사본(chain)의 표·가격 파일 행이 같은지 비교한다. 자동 id와 기록 시각은 뺀다. */
import fs from "node:fs";
const A = ".shadow-once/db", B = ".shadow-chain/db", SKIP = /^(id|.*_at|computed.*)$/;
const LOG = new Set(["stock_data_backfill_runs", "schedule_scrape_status"]); // 실행 기록 표(횟수만큼 달라지는 것이 정상)
const strip = (x) => (Array.isArray(x) ? x.map(strip) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).filter(([k]) => !SKIP.test(k)).sort().map(([k, v]) => [k, strip(v)])) : x);
const rows = (d, f) => (fs.existsSync(`${d}/${f}`) ? JSON.parse(fs.readFileSync(`${d}/${f}`, "utf8")).map((r) => JSON.stringify(strip(r))).sort() : []);
let bad = 0;
for (const f of [...new Set([...fs.readdirSync(A), ...fs.readdirSync(B)])].sort()) {
  const a = rows(A, f), b = rows(B, f), same = a.join("\n") === b.join("\n"), dup = b.length - new Set(b).size;
  const t = f.replace(".json", ""); if (!same && !LOG.has(t)) bad++;
  console.log(`RETRY3 비교 ${t}: 한 번 ${a.length}행 · 여러 번 ${b.length}행 → ${same ? "같음" : LOG.has(t) ? "다름(실행 기록 표라 정상)" : "★ 다름"}${dup && !LOG.has(t) ? ` · 똑같은 행 ${dup}개` : ""}`);
  if (!same && !LOG.has(t)) { const sb = new Set(b), sa = new Set(a); for (const x of a.filter((r) => !sb.has(r)).slice(0, 2)) console.log(`   한 번에만: ${x.slice(0, 300)}`); for (const x of b.filter((r) => !sa.has(r)).slice(0, 2)) console.log(`   여러 번에만: ${x.slice(0, 300)}`); }
}
const blobs = (d) => JSON.parse(fs.readFileSync(`${d}/blobs.json`, "utf8"));
const a = blobs(".shadow-once"), b = blobs(".shadow-chain");
for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])]) {
  const ok = a[k] && b[k] && fs.readFileSync(`.shadow-once/blob/${k}`).equals(fs.readFileSync(`.shadow-chain/blob/${k}`));
  console.log(`RETRY3 비교 파일 ${k.split("/").slice(-1)}: 크기 ${a[k]?.size} · ${b[k]?.size} → ${ok ? "내용까지 같음" : "내용 순서가 다르거나 다름 → 행 비교 필요"}`); if (!ok) bad++;
}
console.log(bad ? `RETRY3 결과: ★ 다른 것 ${bad}개` : "RETRY3 결과: 여러 번 돌려도 한 번 돌린 것과 같음"); process.exit(bad ? 1 : 0);
