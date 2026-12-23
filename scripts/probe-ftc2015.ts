// [임시 연구 — 병합 금지] 공정위 2015년 명단 파일 1건 1회 재시도(PROTOCOL §9-9 4번). 요청 1건, 재시도 없음. 받은 파일은 연구 Storage에 저장해 다시 요청하지 않는다.
import { writeFileSync } from "node:fs";
import { uploadBuf } from "@/lib/nBookStore";

// 2015-05-01 게시물 39308 "2015년 4월중 대기업집단 소속회사 변동현황"의 XLS(첨부 번호 39761, 앞선 점검 실행 50954195457 로그에서 확인)
const URL_ = "https://www.ftc.go.kr/www/downloadBbsFile.do?atchmnflNo=39761";

async function main(): Promise<void> {
  console.log(`요청 1건(재시도 없음): ${URL_} @ ${new Date().toISOString()}`);
  const res = await fetch(URL_, { headers: { "User-Agent": "research-probe" }, signal: AbortSignal.timeout(90_000) });
  const buf = Buffer.from(await res.arrayBuffer());
  console.log(`HTTP ${res.status} ${res.headers.get("content-type")} ${buf.length}바이트 머리 ${buf.subarray(0, 8).toString("hex")}`);
  if (!res.ok || !buf.subarray(0, 4).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0]))) throw new Error("XLS(OLE) 파일이 아님 — 실패로 기록");
  writeFileSync("/tmp/ftc2015.xls", buf);
  await uploadBuf("research/ftc-group/2015/39761.xls", buf);
  console.log("Storage 저장: research/ftc-group/2015/39761.xls");
}
main().catch((e) => { console.error("실패:", e instanceof Error ? `${e.name} ${e.message} ${String((e as { cause?: unknown }).cause ?? "")}` : e); process.exit(1); });
