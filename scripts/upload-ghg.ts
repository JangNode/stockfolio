// [임시 연구 — 병합 금지] /tmp/ghg/keep에 받은 공공데이터포털 파일을 연구 Storage research/ghg/에 올린다(다시 받지 않기 위함, 20 MiB 이내).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { uploadBuf } from "@/lib/nBookStore";

async function main(): Promise<void> {
  const dir = "/tmp/ghg/keep";
  if (!existsSync(dir)) { console.log("받은 파일 없음 — 올리지 않음"); return; }
  for (const f of readdirSync(dir)) {
    const b = readFileSync(`${dir}/${f}`);
    if (b.length > 20 * 1048576) throw new Error("20 MiB 초과 — 올리지 않음");
    await uploadBuf(`research/ghg/${f}`, b);
    console.log(`Storage 저장: research/ghg/${f} ${b.length}B`);
  }
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
