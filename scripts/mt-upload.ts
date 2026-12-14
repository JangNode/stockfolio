/**
 * [임시 연구 — 병합 금지] 다중 검정 보정 연구(정보용): researchGates 계열 저장 모드(MT_CAPTURE_DIR)가 적은 series.jsonl을
 * gzip으로 묶어 Supabase Storage 연구 버킷 research/mt/v1/<태그>.jsonl.gz 한 사본으로 올린다. 외부 API 호출 없음, 연구 DB 쓰기 0.
 * Storage 합계 + 파일 크기가 가드(700 MiB)를 넘으면 올리지 않고 실패로 끝낸다.
 */
import { existsSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { uploadBuf, storageUsage, MiB } from "@/lib/nBookStore";
import { MT_STORE_PREFIX, MT_STORAGE_GUARD_MIB } from "@/lib/multipleTestingConfig";

async function main(): Promise<void> {
  const dir = (process.env.MT_CAPTURE_DIR ?? "").trim(), f = `${dir}/series.jsonl`;
  if (!dir || !existsSync(f)) { console.log(`[MT] 저장할 계열 없음(${f}) — 올리지 않음`); return; }
  const raw = readFileSync(f), lines = raw.toString("utf8").split("\n").filter(Boolean);
  const ids = lines.map((l) => { const o = JSON.parse(l) as { id: string; trial: number; dates: string[] }; return `${o.id}(${o.trial}, ${o.dates.length}일)`; });
  const gz = gzipSync(raw, { level: 9 });
  const tag = (process.env.MT_TAG ?? "run").replace(/[^A-Za-z0-9_.-]+/g, "_").slice(0, 120);
  const before = await storageUsage();
  if ((before.total + gz.byteLength) / MiB > MT_STORAGE_GUARD_MIB) throw new Error(`Storage 가드: ${(before.total / MiB).toFixed(2)} + ${(gz.byteLength / MiB).toFixed(2)} MiB > ${MT_STORAGE_GUARD_MIB} — 올리지 않음`);
  const path = `${MT_STORE_PREFIX}/${tag}.jsonl.gz`;
  await uploadBuf(path, gz);
  const after = await storageUsage();
  console.log(`[MT] 계열 ${lines.length}개 올림: ${path} (${(raw.byteLength / MiB).toFixed(2)} MiB → gzip ${(gz.byteLength / MiB).toFixed(2)} MiB) | Storage ${(before.total / MiB).toFixed(2)} → ${(after.total / MiB).toFixed(2)} MiB(가드 ${MT_STORAGE_GUARD_MIB})`);
  console.log(`[MT] 목록: ${ids.join(", ")}`);
}

main().catch((e) => { console.error(e instanceof Error ? e.stack : e); process.exit(1); });
