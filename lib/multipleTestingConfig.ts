/**
 * [임시 연구 — 병합 금지] 다중 검정 보정 연구(정보용, 2026-12-14 사용자 지시). 시험 번호를 쓰지 않고 판정·포워드를 바꾸지 않는다.
 * 계열 재생성 대상·디플레이티드 샤프 비율(DSR)·과적합 확률(PBO, CSCV) 기준값. 근거:
 * - Bailey, D. H. & López de Prado, M. (2014), "The Deflated Sharpe Ratio: Correcting for Selection Bias, Backtest Overfitting and Non-Normality",
 *   Journal of Portfolio Management 40(5) — 식 (기대 최대 샤프) SR0 = √V · ((1−γ)Φ⁻¹(1−1/N) + γΦ⁻¹(1−1/(N·e))), DSR = Φ((SR−SR0)√(T−1) / √(1 − γ3·SR + (γ4−1)/4·SR²)).
 * - Bailey, D. H., Borwein, J., López de Prado, M. & Zhu, Q. J. (2017), "The Probability of Backtest Overfitting", Journal of Computational Finance 20(4) — CSCV.
 * - López de Prado, M. & Lewis, M. J. (2019), "Detection of false investment strategies using unsupervised learning methods", Quantitative Finance 19(9) — ONC 군집(독립 시험 수 추정).
 */

/** 자동 회차 1~13(시험 355~512)에서 시험한 가설(단독 ID; 코어 버전은 ID + "C"). autolog.md 순서. 회차 14(TPR1·REC1·TPG1)는 시험하지 않았다. */
export const MT_AX_IDS = [
  "REV1", "ILQ1", "SEA1", "BAB1", "AV1", "FIP1", "LTM1", "VCR1", "SKW1", "DBT1", "PDL1", "CSK1", "UVR1", "ACR1", "NPX1",
  "PCR1", "SRT1", "DRS1", "CGO1", "SGR1", "LEV1", "AGR1", "OPM1", "ATO1", "SP1", "FGN1", "ORG1", "FOC1", "PSL1", "FPD1",
  "FPS1", "IQ1", "RSB1", "OCS1", "DEQ1", "SVR1", "SVD1", "SVX1", "OPS1", "DOI1", "OQM1", "NIG1", "OAR1", "TRN1", "RWM1",
  "FIA1", "IFC1", "SPC1", "STK1", "TOM1", "TLN1", "KPS1", "OMG1", "RVS1", "ATC1", "SZ1", "VVO1", "DOL1", "RLG1", "DPG1",
  "PNS1", "ITR1", "PEF1", "RST1", "BBK1", "HIR1", "MSC1", "RTL1", "BND1", "TEN1", "GPA1", "INV1", "SGA1", "IRM1", "USL1",
  "IRV1", "SBA1", "SBF1", "SBS1",
] as const;

/** 누적 시험 수(PROTOCOL §7, 회차 19까지). DSR 첫째 시험 수. */
export const MT_TOTAL_TRIALS = 536;
/** DSR 후보: 사용자 지정 4개 + 관문 A~H 전부 통과 기록이 있는 시험(PROTOCOL §7, 293 이하에는 전부 통과 기록 없음). */
export const MT_CANDIDATES = [
  "DS13L", "DS13M", "RM1SC", "FIP1C",
  "VB1SC", "RM1VC", "DS15L", "NS1C", "SKW1C", "RSB1C", "RWM1C", "BBK1C",
  "CRP1", "WKS1", "SDL1", "RBB1", "STG1", "OVX1", "SLM1", "OPN1",
] as const;
/** "보정 후에도 유의" 판정선(사용자 예시: DSR 95% 이상). */
export const MT_DSR_SIGNIFICANT = 0.95;
/** 오일러-마스케로니 상수(기대 최대 샤프 근사식). */
export const MT_EULER_GAMMA = 0.5772156649015329;
/** 연환산 표기용 거래일 수(계산은 일간 샤프 그대로). */
export const MT_DAYS_PER_YEAR = 252;

/** ONC 군집: k = 2 … 최대(시험 수의 절반과 이 값 중 작은 것), 초기값 반복 횟수, k-평균 반복 상한, 난수 시드. */
export const MT_ONC_MAX_K = 120;
export const MT_ONC_INITS = 8;
export const MT_ONC_MAX_ITER = 100;
export const MT_ONC_SEED = 20261214;
/** 민감도: 평균 연결 계층 군집을 상관 임계값에서 자른 군집 수. */
export const MT_HIER_RHO = [0.9, 0.8, 0.7, 0.5] as const;

/** CSCV: 기간을 나눌 덩어리 수(사용자 지시 16 → 조합 C(16,8) = 12,870). */
export const MT_CSCV_S = 16;
/** CSCV 같은 기간 묶음: 연속 평가가 이 날짜(표준 첫 체결일)부터인 시험만. 민감도는 모든 시험이 계산 가능한 가장 늦은 시작일부터. */
export const MT_CSCV_STD_FROM = "2011-02-01";

/** 계열 저장 경로(Supabase Storage 연구 버킷). 실행마다 한 파일(gzip JSON 줄). */
export const MT_STORE_PREFIX = "research/mt/v1";
/** Storage 합계 가드(PROTOCOL §2): 올리기 전 합계 + 파일 크기가 이 값을 넘으면 올리지 않는다. */
export const MT_STORAGE_GUARD_MIB = 700;
