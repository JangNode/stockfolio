import { NextResponse } from "next/server";
import { requireApproved } from "@/lib/requireApproved";
import { getFip1cStatus, listFip1cSignals } from "@/lib/fip1cStorage";
import { FIP1C_API_SIGNAL_LIMIT } from "@/lib/fip1cConfig";

/**
 * 스크리닝 화면에서 FIP1C 전략을 고르면 나오는 결과(components/Fip1cCandidates.tsx)가 읽는 라우트. 월간 배치(scripts/fip1c-signal.ts)가 쌓은 최근 신호 행과
 * 마지막 실행 상태를 그대로 내려준다. 매수 수량 계산은 화면에서 한다(lib/fip1cEngine.ts fip1cShares).
 */
export async function GET(request: Request) {
  const denied = await requireApproved(request);
  if (denied) return denied;

  try {
    const [signals, status] = await Promise.all([listFip1cSignals(FIP1C_API_SIGNAL_LIMIT), getFip1cStatus()]);
    return NextResponse.json({ signals, status });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 502 });
  }
}
