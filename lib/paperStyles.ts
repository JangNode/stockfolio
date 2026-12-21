import type { Market } from "@/lib/market";
import { SM3_PAPER_LABEL, SM3_PAPER_STYLE } from "@/lib/sm3Config";

/** AI 모의투자 스타일(포트폴리오 슬롯) 공통 정의. 서버/클라이언트 양쪽에서 다 쓰므로
 * (lib/paperStrategy.ts는 server-only) 순수 상수만 여기 따로 둔다 — 화면에 전략이
 * 나열되는 곳(개요/전략 상세/매매 내역 등)은 전부 PAPER_STYLE_ORDER를 그대로 써서,
 * 새 스타일이 추가되면 이 배열 하나만 고치면 되게 한다. */
export type PaperStyle = "aggressive" | "conservative" | "surge_stock";

// 표시 순서: 안정형 → 공격형 → 급등주. 실험조합형·커스텀 스타일은 2026-10 전략 정리로
// 종료됐다(DB의 해당 계좌·이력 행은 보존하고 화면·배치에서는 다루지 않는다).
export const PAPER_STYLE_ORDER: PaperStyle[] = ["conservative", "aggressive", "surge_stock"];

export const PAPER_STYLE_LABEL: Record<PaperStyle, string> = {
  aggressive: "공격형",
  conservative: "안정형",
  surge_stock: "급등주",
};

/** 스타일별로 계좌가 존재하는 시장. scripts/paper-trade.ts의 loadPortfolios()가 이 맵을 기준으로 실제
 * 시딩된 (style, market) 조합이 정확한지 검증하고, 화면(components/PaperTrading.tsx)도
 * 이 맵으로 "이 스타일은 국내 전용" 안내를 판단한다. */
export const PAPER_STYLE_MARKETS: Record<PaperStyle, readonly Market[]> = {
  conservative: ["KR", "US"],
  aggressive: ["KR", "US"],
  surge_stock: ["KR", "US"],
};

/** FIP1C 계좌(사용자 지정 2026-12-20). AI가 매일 전략을 다시 만드는 위 스타일들과 달리 월 1회 FIP1C 신호(fip1c_signals)를 그대로 따라 가상 매매하는
 * 고정 전략 계좌다(scripts/fip1c-virtual.ts가 기록, 시작 1억 원, 국내 전용). 매일 도는 AI 모의투자 배치(scripts/paper-trade.ts)는 이 계좌를 건드리지
 * 않으므로 PaperStyle·PAPER_STYLE_ORDER에는 넣지 않고, 화면용 목록에만 더한다. */
export const FIP1C_PAPER_STYLE = "fip1c";
/** SM3 소액 8종목 계좌(사용자 결정 2026-12-21). 정식 후보가 아니다(관문 I 미확인) — 관찰용 가상 계좌(scripts/sm3-daily.ts가 기록, 시작 1,000만 원, 국내 전용).
 * FIP1C와 마찬가지로 AI 모의투자 배치는 이 계좌를 건드리지 않아 PaperStyle·PAPER_STYLE_ORDER에는 넣지 않고 화면용 목록에만 더한다. */
export type PaperDisplayStyle = PaperStyle | typeof FIP1C_PAPER_STYLE | typeof SM3_PAPER_STYLE;
export const PAPER_DISPLAY_STYLE_ORDER: PaperDisplayStyle[] = [...PAPER_STYLE_ORDER, FIP1C_PAPER_STYLE, SM3_PAPER_STYLE];
export const PAPER_DISPLAY_STYLE_LABEL: Record<PaperDisplayStyle, string> = { ...PAPER_STYLE_LABEL, fip1c: "FIP1C", sm3: SM3_PAPER_LABEL };
export const PAPER_DISPLAY_STYLE_MARKETS: Record<PaperDisplayStyle, readonly Market[]> = { ...PAPER_STYLE_MARKETS, fip1c: ["KR"], sm3: ["KR"] };
