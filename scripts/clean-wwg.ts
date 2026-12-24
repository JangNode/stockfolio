// [임시 연구 — 병합 금지] 이용 조건이 확인되지 않은 2013년도 동반성장지수 보도자료 사본(이 회차에 올린 파일)만 연구 Storage research/wwg/에서 지운다. 목록을 먼저 출력한다.
import { nBucket, storageUsage, MiB } from "@/lib/nBookStore";

const MINE = ["2013_0.hwp", "2013_0.hwp.txt", "2013_page.txt", "meta.json"];
async function list(): Promise<string[]> {
  const { data, error } = await nBucket().list("research/wwg", { limit: 100 });
  if (error) throw new Error(error.message);
  for (const f of data) console.log(`  ${f.name} ${(f.metadata as { size?: number } | null)?.size ?? "-"}B ${f.created_at}`);
  return data.map((f) => f.name);
}
async function main(): Promise<void> {
  console.log("지우기 전"); const names = await list();
  const rm = names.filter((n) => MINE.includes(n)).map((n) => `research/wwg/${n}`);
  if (rm.length) { const { error } = await nBucket().remove(rm); if (error) throw new Error(error.message); }
  console.log(`지움 ${rm.join(", ")}\n지운 뒤`); await list();
  console.log(`Storage 합계 ${((await storageUsage()).total / MiB).toFixed(2)} MiB`);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
