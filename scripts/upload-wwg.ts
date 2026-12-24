// [임시 연구 — 병합 금지] /tmp/wwg/keep(정책브리핑 보도자료·첨부)을 연구 Storage research/wwg/에 올린다(다시 받지 않기 위함, 새 자료 20 MiB 이내).
import { readdirSync, readFileSync } from "node:fs";
import { uploadBuf } from "@/lib/nBookStore";

async function main(): Promise<void> {
  const dir = "/tmp/wwg/keep", bufs = readdirSync(dir).map((f) => [f, readFileSync(`${dir}/${f}`)] as const);
  const total = bufs.reduce((a, [, b]) => a + b.length, 0);
  if (total > 20 * 1048576) throw new Error("새 자료 20 MiB 초과 — 올리지 않음");
  await Promise.all(bufs.map(([f, b]) => uploadBuf(`research/wwg/${f}`, b)));
  console.log(`Storage 저장 research/wwg/ ${bufs.length}개 · ${(total / 1048576).toFixed(2)} MiB`);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
