// [임시 연구 — 병합 금지] /tmp/ftc/keep의 공정위 명단 파일을 연구 Storage research/ftc-group/에 올린다(새 자료 20 MiB 이내 확인).
import { readdirSync, readFileSync } from "node:fs";
import { uploadBuf } from "@/lib/nBookStore";

async function main(): Promise<void> {
  const dir = "/tmp/ftc/keep", files = readdirSync(dir);
  const bufs = files.map((f) => [f, readFileSync(`${dir}/${f}`)] as const);
  const total = bufs.reduce((a, [, b]) => a + b.length, 0);
  console.log(`올릴 파일 ${files.length}개 · ${(total / 1048576).toFixed(2)} MiB`);
  if (total > 20 * 1048576) throw new Error("새 자료 20 MiB 초과 — 올리지 않음");
  for (const [f, b] of bufs) await uploadBuf(`research/ftc-group/annual/${f}`, b);
  console.log("Storage 저장 완료: research/ftc-group/annual/");
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
