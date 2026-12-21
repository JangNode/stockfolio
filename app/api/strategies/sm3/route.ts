import { NextResponse } from "next/server";
import { requireApproved } from "@/lib/requireApproved";
import { getSm3State, getSm3Status } from "@/lib/sm3Storage";

/**
 * 스크리닝 화면에서 SM3 전략을 고르면 나오는 결과(components/Sm3Candidates.tsx)가 읽는 라우트. 일일 배치(scripts/sm3-daily.ts)가 남긴 최신 상태 한 행과
 * 마지막 실행 상태를 그대로 내려준다. 매수 수량 계산은 화면에서 한다(lib/fip1cEngine.ts fip1cShares).
 * 정식 후보가 아니다(관문 I 미확인), 관찰용, 매매 권유 아님.
 */
export async function GET(request: Request) {
  const denied = await requireApproved(request);
  if (denied) return denied;

  try {
    const [row, status] = await Promise.all([getSm3State(), getSm3Status()]);
    return NextResponse.json({ row, status });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 502 });
  }
}
