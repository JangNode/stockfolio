// [임시 연구 — 병합 금지] 저장해 둔 공정위 명단 파일을 연구 Storage에서 /tmp/ftc/files로 내려받는다(공정위 요청 0).
import { mkdirSync, writeFileSync } from "node:fs";
import { downloadBuf } from "@/lib/nBookStore";

async function main(): Promise<void> {
  mkdirSync("/tmp/ftc/files", { recursive: true });
  const get = async (p: string): Promise<Buffer> => { const b = await downloadBuf(p); if (!b) throw new Error(`없음 ${p}`); return Buffer.from(b); };
  const meta = JSON.parse((await get("research/ftc-group/annual/meta.json")).toString("utf-8")) as { year: number; atchmnflNo: string }[];
  writeFileSync("/tmp/ftc/files/2015_39761", await get("research/ftc-group/2015/39761.xls"));
  for (const m of meta) writeFileSync(`/tmp/ftc/files/${m.year}_${m.atchmnflNo}`, await get(`research/ftc-group/annual/${m.year}_${m.atchmnflNo}.bin`));
  console.log(`내려받음 ${meta.length + 1}개`);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
