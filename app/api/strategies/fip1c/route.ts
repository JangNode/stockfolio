import { NextResponse } from "next/server";
import { requireApproved } from "@/lib/requireApproved";
import { getFip1cStatus, listFip1cSignals } from "@/lib/fip1cStorage";
import { FIP1C_API_SIGNAL_LIMIT } from "@/lib/fip1cConfig";
import { getVirtualView } from "@/lib/fip1cVirtualStorage";

/**
 * 스크리닝 화면 "FIP1C 전략 후보" 카드가 읽는 라우트. 월간 배치(scripts/fip1c-signal.ts)가 쌓은 최근 신호 행과
 * 마지막 실행 상태를 그대로 내려준다. 매수 수량 계산은 화면에서 한다(lib/fip1cEngine.ts fip1cShares).
 * virtual: 앱 내부 가상 포트폴리오 기록(scripts/fip1c-virtual.ts). 읽기에 실패해도 신호 카드는 그대로 보이도록 따로 잡는다.
 */
export async function GET(request: Request) {
  const denied = await requireApproved(request);
  if (denied) return denied;

  try {
    const [signals, status, virtual] = await Promise.all([
      listFip1cSignals(FIP1C_API_SIGNAL_LIMIT),
      getFip1cStatus(),
      getVirtualView().catch((e: unknown) => ({ error: e instanceof Error ? e.message : String(e) })),
    ]);
    return NextResponse.json({ signals, status, virtual });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 502 });
  }
}
