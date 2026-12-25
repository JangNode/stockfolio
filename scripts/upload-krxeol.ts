// [임시 연구 — 병합 금지] /tmp/krxeol/keep에 받은 안내 화면·가이드를 연구 Storage research/krx-eol/spec/에 올린다(다시 받지 않기 위함).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { uploadBuf } from "@/lib/nBookStore";

async function main(): Promise<void> {
  const dir = "/tmp/krxeol/keep";
  if (!existsSync(dir)) return;
  for (const f of readdirSync(dir)) { const b = readFileSync(`${dir}/${f}`); await uploadBuf(`research/krx-eol/spec/${f}`, b); console.log(`Storage 저장 research/krx-eol/spec/${f} ${b.length}B`); }
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
