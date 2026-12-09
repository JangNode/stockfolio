// 자동 연구 회차 11(시험 495~) 기준값. 사전등록: docs/research/queue-20261213.md (첫 시험 전 커밋).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다. 데이터: DART 전체 재무제표 수집본 research/r11/fs.parquet(lib/autoRound11DartConfig.ts).
import type { AxP, AxHyp } from "./autoRound1Config";

const N: [string, Partial<AxP>][] = [["종목 수 20", { n: 20 }], ["종목 수 40", { n: 40 }]];
const P0: AxP = { n: 30, keepRank: 60, a: 400, minA: 0, b: 0, minB: 0 };
const NB: [string, Partial<AxP>][] = [...N, ["최대 경과일 300", { a: 300 }], ["최대 경과일 500", { a: 500 }]];

export const AX11_IDS = ["GPA1", "INV1", "SGA1"] as const;
/** 계정 판별(공백 제거한 계정명, 사업보고서 연결 우선·없으면 별도): 자산총계(재무상태표) · 재고자산(재무상태표, 이름이 정확히 "재고자산") · 매출총이익(손익, "매출총이익"으로 시작) · 판관비(손익, account_id 또는 이름). */
export const R11_ASSETS_NAME = "자산총계";
export const R11_INV_NAME = "재고자산";
export const R11_GP_NAME_RE = /^매출총이익/;
export const R11_SGA_IDS = ["dart_TotalSellingGeneralAdministrativeExpenses", "ifrs-full_SellingGeneralAndAdministrativeExpense", "ifrs_SellingGeneralAndAdministrativeExpense"] as const;
export const R11_SGA_NAME_RE = /^판매비와(일반)?관리비$|^판매비와경상개발비$|^판매비및관리비$/;
/** 시작 월말(K200P(PIT) 월말 계산 가능 비율 60% 유지, r11data run 48203072600 — 시험 전 고정, 성과 미계산). */
export const AX11_START: Record<string, string> = { GPA1: "2016-05-31", INV1: "2016-05-31", SGA1: "2016-05-31" };

export const AX11_HYPS: Record<string, AxHyp> = {
  GPA1: { id: "GPA1", name: "매출총이익/자산", trial: 495, asc: false, startSignal: AX11_START.GPA1, P0, nbs: NB },
  INV1: { id: "INV1", name: "재고자산 증가", trial: 497, asc: true, startSignal: AX11_START.INV1, P0, nbs: NB },
  SGA1: { id: "SGA1", name: "판관비/자산(조직 자본)", trial: 499, asc: false, startSignal: AX11_START.SGA1, P0, nbs: NB },
};
