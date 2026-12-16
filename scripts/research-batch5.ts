/**
 * [임시 연구 — 병합 금지, 읽기 전용, 외부 요청 0건] 연구 묶음 5: RM1(잔차 모멘텀)·LR1(바닥 탈출)·PF1(우선주 괴리)·TS1(신고가 추세 추종)·MV1(최소분산)·BS1(지루한 주식). 사전 등록: docs/research/batch5-prereg.md (정의 커밋 f5c2668, 첫 시험 전).
 * 월간·분기 목표 비중 전략은 lib/rebalSim.ts, TS1은 lib/slotSim.ts, C 형태는 DS6 코어(연구 DS8·DS9와 같은 코드)와 combineCS 규칙으로 합성한다. 게이트 A~H는 scripts/researchGates.ts 그대로.
 * ALLOC_MODE=repro: DS6 재현·신호 독립 대조·체결 타이밍·BS1 단계 2 검증만(성과 미계산) / a: RM1·RM1C·RM1F / b1: LR1·LR1F / b2: PF1·PF1F / b3: TS1 / b4: MV1·MV1C / c: BS1·BS1C. 시험 번호 시작은 B5_TRIAL(기본 294).
 * 공시(DART) 사용 없음, 가격 데이터만, 외부 요청 0, 연구 DB 쓰기 0.
 */
import { createHash } from "node:crypto";
import { simSlots, type SimCand, type SimPos, type SimRun, type SimTrade } from "@/lib/slotSim";
import { L_SLIPPAGE } from "@/lib/megacapTrendConfig";
import { PEAD_H_CAGR_GAIN_PP, PEAD_H_MDD_GAIN_PP, PEAD_H_MDD_GAIN_STRONG_PP, PEAD_H_CAGR_FLOOR_PP } from "@/lib/peadConfig";
import { KSS_R3_DRAWS, KSS_R3_SEED, F_E_TOP_TRADES, F_C_MAX_CAGR_DROP, F_C_MAX_MDD_WORSEN, F_F_MIN_PCTILE } from "@/lib/kodexSectorSatConfig";
import { SAT_MDD_EPS, SAT_KSIC_DIVISION_NAMES } from "@/lib/satelliteV1Config";
import { sgrAt, agrAt, levAt, opmAt, atoAt, spAt, type FinRp } from "@/lib/autoRound3Fin";
import { AX3_HYPS, AX3_FIN_IDS, AX3_EOK } from "@/lib/autoRound3Config";
import { AX4_HYPS, AX4_FLOW_IDS, AX4_FIN_IDS, AX4_MCAP_EOK_TO_UNIT, AX4_Q_COUNT, AX4_Q_MIN } from "@/lib/autoRound4Config";
import { iq1At, deq1At, rsb1At, ocs1At, ops1At, doi1At, oqm1At, nig1At, oar1At, omg1At, rvs1At, atc1At, dol1At, rlg1At, rst1At, buildRp4, type Rp4 } from "@/lib/autoRound4Fin";
import { AX6_HYPS, AX6_FLOW_IDS, AX6_SHORT_IDS, AX6_PX_IDS, AX6_FIN_IDS, AX6_TOM_DAYS } from "@/lib/autoRound6Config";
import { AX7_HYPS, AX7_FIN_IDS, AX7_DIV_IDS, RLG_REPORTS, RLG_DEADLINE_ANNUAL_DAYS, RLG_DEADLINE_QUARTER_DAYS, RLG_MAX_LAG_DAYS } from "@/lib/autoRound7Config";
import { AX8_HYPS, AX8_FLOW8_IDS, AX8_FLOW8_COL, AX8_FIN_IDS, RST1_REPORTS } from "@/lib/autoRound8Config";
import { AX9_HYPS, AX9_IDS } from "@/lib/autoRound9Config";
import { buildR9, hir1At, msc1At, bbk1SharesAt, type R9Data } from "@/lib/autoRound9Sig";
import { R9_FILES, R9_DATA_VERSION } from "@/lib/autoRound9DartConfig";
import { AX10_HYPS, AX10_IDS } from "@/lib/autoRound10Config";
import { buildR10, rtl1At, ten1At, dbt1DeltaAt, type R10Data } from "@/lib/autoRound10Sig";
import { R10_FILE, R10_DATA_VERSION } from "@/lib/autoRound10DartConfig";
import { AX11_HYPS, AX11_IDS } from "@/lib/autoRound11Config";
import { buildR11, r11At, type R11Data } from "@/lib/autoRound11Sig";
import { R11_FILE, R11_DATA_VERSION } from "@/lib/autoRound11DartConfig";
import { AX12_HYPS, AX12_IDS, R12_IDX_FILE, R12_US_FILE, R12_DATA_VERSION, R12_US_OF_SECTOR, R12_ASSIGN_WIN, R12_ASSIGN_MIN, R12_IRM_SKIP, R12_US_MAX_STALE_DAYS } from "@/lib/autoRound12Config";
import { AX13_HYPS, AX13_IDS, R13_COMPS_OF, R13_FAMILIES, R13_ACTIVE_FRAC } from "@/lib/autoRound13Config";
import { r13Pct, r13Avg, r13RoundRobin } from "@/lib/autoRound13Sig";
import { RBB_P0, RBB_NB, STG_P0, STG_NB, OVX_P0, OVX_NB, type RbbP, type StgP, type OvxP } from "@/lib/autoRound16Config";
import { AX18_HYPS, AX18_IDS, R18_FILES, R18_DATA_VERSION } from "@/lib/autoRound18Config";
import { AX19_HYPS, AX19_IDS, R19_FILES, R19_DATA_VERSION } from "@/lib/autoRound19Config";
import { buildR19, shbAt, lbrAt, type R19Data, type R19Rec } from "@/lib/autoRound19Sig";
import { buildR18, windowMean, exportItemOf, exmAt, releaseOf, latestYm, type R18Data } from "@/lib/autoRound18Sig";
import { R17_KSP_FROM_RANK, R17_KSP_TO_RANK, R17_KSQ_TOP, R17_LIQ_WON, R17_UNIV_SIGNALS, SLM_P0, SLM_NB, OPN_MAX_GAP, type SlmP } from "@/lib/autoRound17Config";
import { R15_CORE_W, CRP_P0, CRP_NB, CRP_MIN_FRAC, WKS_P0, WKS_NB, SDL_P0, SDL_NB, type CrpP, type WksP, type SdlP } from "@/lib/autoRound15Config";
import { AX14_HYPS, AX14_IDS, R14_FILE, R14_DATA_VERSION, R14_SECTOR_MIN, R14_PREV_MAX_DAYS, R14_RATING } from "@/lib/autoRound14Config";
import { buildR14, tpr1At, rec1At, tpg1Raw, type R14Data } from "@/lib/autoRound14Sig";
import { buildR12, r12SectorAt, r12IdxRet, r12UsRet, r12RelLogPbr, type R12Data } from "@/lib/autoRound12Sig";
import { FR8_FILL_FILE } from "@/lib/flowR8Config";
import { AX5_HYPS, AX5_SHORT_IDS, AX5_FIN_IDS, AX5_PX_IDS, AX5_MIN_NONZERO_FRAC, AX5_CARRY_MAX_MONTHS, AX5_SPIKE_PCT } from "@/lib/autoRound5Config";
import { FR4_FILL_FILE, FR5_FILL_FILE, FR5_BAN_FULL } from "@/lib/flowR4Config";
import { AX2_HYPS, AX2_RECALC_REL_TOL, AX2_LTM_SKIP, AX2_LTM_START_MIN_IDX, AX2_CORR_WITH } from "@/lib/autoRound2Config";
import { AX_HYPS, AX_STD_START_SIGNAL, AX_STD_FIRST_FILL, AX_REF, AX_RECALC_MONTHS, AX_RECALC_SEED, AX_INVARIANT_TOL, AX_SHIFTS, AX_F_DENOMINATOR, type AxP, type AxHyp } from "@/lib/autoRound1Config";
import { MX_F_DENOMINATOR, MX1_P0, MX1_NB, MX_REF, MX_START_SIGNAL, MX_START_FIRST_FILL, MX_RECALC_MONTHS, MX_RECALC_SEED, MX_INVARIANT_TOL, MX_SHIFTS, type MxP } from "@/lib/maxConfig";
import { NS_F_DENOMINATOR, NS1_P0, NS1_NB, NS_TIE_EPS, NS_ROW_LOOKBACK, NS_REF, NS_START_SIGNAL, NS_START_FIRST_FILL, NS_CHK_SPLIT_CASES, NS_CHK_EVENT_CASES, NS_CHK_SPLIT_TOL, NS_CHK_DIR_MIN, NS_CHK_WINDOW_DAYS, NS_CHK_STOP_WRONG_FRAC, NS_CHK_SPLIT_AFTER_ROWS, NS_RECALC_MONTHS, NS_RECALC_SEED, NS_INVARIANT_TOL, NS_SHIFTS, NS_GLITCH_TOL, type NsP } from "@/lib/netIssueConfig";
import { IM_F_DENOMINATOR, IM_KSIC_LEN, IM1_P0, IM1_NB, IM_ROW_LOOKBACK, IM_REF, IM_START_SIGNAL, IM_START_FIRST_FILL, IM_RECALC_MONTHS, IM_RECALC_SEED, IM_SHIFTS, IM_STOP_MIN_SECTORS, IM_STOP_SMALL_SECTOR_MONTH_FRAC, IM_INVARIANT_TOL, type ImP } from "@/lib/indMomConfig";
import { rebalSim, type RebalRun } from "@/lib/rebalSim";
import { getIndexPriceSeries } from "@/lib/betaPriceHistoryStorage";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { INVESTOR_FLOW_STOCK_STORE_BUCKET, INVESTOR_FLOW_STOCK_CLEAN_PREFIX } from "@/lib/investorFlowConfig";
import { PRICE_CORRECTION_PATH, loadPriceOverrides, type PriceOverride, type PriceOverrideFile } from "@/lib/priceCorrection";
import { K200P_CORR_TARGETS, K200P_CORR_CONTROLS, K200P_CORR_CONTROL_MAX_DIFF_PP, K200P_CORR_CONTROL_MAX_SHIFT_DAYS, K200P_CORR_MAX_CALLS, K200P_CORR_SLEEP_MS, KRX_API_BASE } from "@/lib/k200pCorrectionConfig";
import { blockedNow, kst, sleep } from "@/lib/forwardCollectKit";
import { DS13_W, DS13_NB_W, DS13_NB_RM_N, DS13_WIN2, DS13_WATCH, type Alloc3 } from "@/lib/ds13Config";
import { RT1_P0, RT2_P0, RT1_NB, RT2_NB, RT_BASELINE_MAX_GAP_PP, RT_WATCH, RT_TOP_N_WEIGHT, type RtP } from "@/lib/rt1Config";
import { DQ_LIMIT_CHANGE_DATE, DQ_LIMIT_BEFORE, DQ_LIMIT_AFTER, DQ_LIMIT_TOL, DQ_LISTING_MAX_ROW, DQ_RESUME_MIN_GAP, DQ_LIQUIDATION_ROWS, DQ_MCAP_DIFF_FRAC, DQ_VANISH_WINDOW_DAYS, DQ_VANISH_HALT_DAYS, DQ_VANISH_MIN_CLOSE, DQ_ALT_LAST_ROWS, DQ_ALT_LAST_RETURN, DQ_RECENT_VANISH_DAYS, DQ_LIST_MAX, DQ_RECOVER_ROWS, DQ_RECOVER_TOL } from "@/lib/dataQualityConfig";
import { solveMinVar, projectCappedSimplex } from "@/lib/minVar";
import { B5_F_DENOMINATOR, B5_CORE_W, B5_MA_DAYS, B5_MA_NB, B5_RM_P0, B5_LR_P0, B5_LR_NB, B5_PF_P0, B5_PF_NB, B5_PF_SLIP, B5_PF_TV_DAYS, B5_TS_P0, B5_TS_NB, B5_TS_CAP, B5_MV_P0, B5_MV_NB, B5_MV_KKT_TOL, B5_MV_MAX_ITER, B5_MV_CHECK_SAMPLES, B5_BS_P0, B5_BS_NB, B5_BS_SLIP_K200, B5_BS_SLIP_OTHER, type RmP, type LrP, type PfP, type TsP, type MvP, type BsP, B5_FILTER_LOW } from "@/lib/batch5Config";
import { capWeights } from "@/lib/coreCapWeights";
import { DS89_DS6_REF, DS8_SMOOTH_WIN, DS89_CORE_W } from "@/lib/ds89Config";
import { CS_MOVE_COST } from "@/lib/coreSatelliteConfig";
import { makeDs13Engine, type Sl, type CoreRun, type Strat, type FCfg } from "@/lib/ds13Engine";
import { downloadBuf, decodeTable, nPath } from "@/lib/nBookStore";
import { cachedBytes } from "@/lib/researchFileCache";
import { intradayInspect } from "./intradayInspect";
import { intradayStats } from "./intradayStats";
import { intradayPre, intradayTest } from "./intradayTest";
import { makeRoeIndex, preRowToRep, type FinRep, type RoeOut, type RoeWhy } from "@/lib/qualityRoe";
import { R_STORE_PREFIX, Q2F_STORE_PATH } from "@/lib/kodexSectorSatConfig";
import { selectAll } from "./researchHarness";
import { ZERO_SUSPECT_ON, suspectLog, zeroSuspects } from "./researchHarness";
import { VB1_P0, VB2_P0, VB1_NB, VB2_NB, VB_FIRST_TRIAL, VB_PRIOR_TESTS, VB_F_DENOMINATOR, VB_COVERAGE_MIN, VB_C2_START, VB_C2_WINDOW1_TO, VB_C2_WINDOW2_FROM, VB_EQ_AGE_NB, type VbP } from "@/lib/valueConfig";
import { V2_W, V2_NB_W, V2_F_DENOMINATOR, V2_START, V2_WATCH, V2_LOSS_FROM } from "@/lib/value2Config";
import { V3_F_DENOMINATOR, V3_TOP_N, V3_MDD_WINDOW, V3_TERCILES, V3_WATCH, VL1_P0, VL1_NB, type VlP, type VlUniv } from "@/lib/value3Config";
import { VEQ_DATA_FILE, VEQ_DATA_CACHE_NAME, VEQ_AR_DATA_FILE } from "@/lib/valueEquityConfig";
import { VS_F_DENOMINATOR, VS_START, VS_REF, VB1S_P0, VB1S_NB, type VbsP } from "@/lib/vbStopConfig";
import { CM_F_DENOMINATOR, CM_START, CM_REF, CM1_P0, CM1S_P0, CM1_NB, CM1S_NB, type CmP } from "@/lib/compositeConfig";
import { EG_F_DENOMINATOR, EG_LAG_MONTHS, EG_COVERAGE_MIN, EG_START, EG_REF, EG1_P0, EGM1_P0, EG_NB, type EgP } from "@/lib/roeChgConfig";
import { RV_F_DENOMINATOR, RV_MIN_VALID_FRAC, RV_REF, RV1_P0, RV1_NB, type RvP } from "@/lib/rm1vConfig";
import { DS15_F_DENOMINATOR, DS15_NB_W, DS15_REF } from "@/lib/ds15Config";
import { DIV_DATA_FILE } from "@/lib/dividendConfig";
import { CW_F_DENOMINATOR, CW_P0, CW_NB, CW_REF, CW_START_SIGNAL, CW_START_FIRST_FILL, CW_F_POOL, CW_F_SEED, CW_F_DRAWS, CW_INVARIANT_TOL, CW_RECALC_MONTHS, CW_SHIFTS, type CwP } from "@/lib/coreWideConfig";
import { CF_FIRST_TRIAL, CF_F_DENOMINATOR, CF_P0, CF_NB, CF_REF, CF_START_SIGNAL, CF_START_FIRST_FILL, CF_F_SEED, CF_F_DRAWS, CF_INVARIANT_TOL, CF_SHIFTS, type CfP } from "@/lib/coreFilterConfig";
import type { CoreFilterOpt, CoreSpec } from "@/lib/ds13Engine";
import { WR_FIRST_TRIAL, WR_F_DENOMINATOR, WR1_P0, WR_CAP, WR_NB, WR1C_W, WR_START_SIGNAL, WR_START_FIRST_FILL, WR_REF, WR_RECALC_ENTRIES, WR_RECALC_EXITS, WR_RECALC_PRIORITY_DAYS, type WrP } from "@/lib/trendHoldConfig";
import { DV_F_DENOMINATOR, DV_FIRST_TRIAL, DV_PRIOR_TESTS, DV1_P0, DV_NB, DV_COVERAGE_MIN, DV1C_W, DV_WIN1_TO, DV_WIN2_FROM, DV_DS6_REF, DV_RECALC_N, DV_START, DV_HIST_YEARS, type DvP } from "@/lib/dividendTestConfig";
import { S_F_DENOMINATOR, S_NEXT_MONTH_DAYS, S_REF, RM1S_P0, RM1S_NB, type RmsP } from "@/lib/stopConfig";
import { E_F_DENOMINATOR, E_PLANNED_START, EY1_P0, EY1_NB, type EyP } from "@/lib/eyConfig";
import { M_F_DENOMINATOR, M_REF_CAPW, M_REF_CAPW_USER, TC1_P0, TC1_NB, TC2_P0, TC2_NB, type TcP } from "@/lib/megacapConfig";
import { H_F_DENOMINATOR, HM1_P0, HM1_NB, type HmP } from "@/lib/high52Config";
import { Q_FIRST_TRIAL, Q_PRIOR_TESTS, Q_F_DENOMINATOR, Q1_P0, QV1_P0, Q1_NB, QV1_NB, Q_PLANNED_START, Q_FIN_KSIC, type QP } from "@/lib/qualityConfig";
import { loadHarness, loadK200P, verifySnapshotManifest, dbRead, storageLine, mulberry32, SNAP_END, f2, avg, median, PRICE_CORRECTION_ON, NEUTRALIZE_ON, type S, type Win } from "./researchHarness";
import { MT_AX_IDS } from "@/lib/multipleTestingConfig";
import { H01_PROXY_TEST_FROM, H01_PROXY_TEST_TO, H01_PROXY_ANCHORS, H01_PROXY_HORIZON_BREAKS } from "@/lib/holdout2001Config";
import { h01Gate } from "./holdout2001Gate";
import { hsigRun } from "./holdoutSig";
import { PIT_MIN_AVG_TRADING_VALUE_WON } from "@/lib/strategyBacktestSummaryConfig";
import { evaluate, summaryReport, mtCaptureOn, type CandSpec, type Verdict, type Windows } from "./researchGates";


const T0 = Date.now();
const sha = (b: Uint8Array | Buffer | string): string => createHash("sha256").update(b).digest("hex");
/** 공통 평가 시작 이후로 자른 일별 계열(구성요소 하나의 계좌 기준). */

async function main(): Promise<void> {
  const MODE = (process.env.ALLOC_MODE ?? "").trim().toLowerCase();
  if (!["repro", "a", "b1", "b2", "b3", "b4", "c", "info", "bsv", "dq", "rtpre", "rt", "kcorr", "kcov", "ds13pre", "ds13", "ds13ex", "ds13rob", "vdata", "vcov", "vpre", "vinfo", "vtest", "v2pre", "v2info", "v2test", "v3pre", "v3info", "v3test", "mininsp", "mininsp2", "intpre", "inttest", "qdata", "qpre", "qinfo", "qtest", "hpre", "htest", "hinfo", "mpre", "mtest", "minfo", "epre", "etest", "einfo", "spre", "stest", "sinfo", "sinfo2", "vbspre", "vbstest", "vbsinfo", "vbsinfo2", "cmpre", "cmtest", "cminfo", "cminfo2", "egcov", "egpre", "egtest", "eginfo", "eginfo2", "rvpre", "rvtest", "rvinfo", "rvinfo2", "ds15pre", "ds15test", "ds15info", "ds15info2", "dvcov", "dvraw", "dvpre", "dvtest", "dvinfo", "dvinfo2", "wrpre", "wrtest", "wrinfo", "cfpre", "cftest", "cfinfo", "cfinfo2", "cwpre", "cwtest", "cwinfo", "cwinfo2", "imdata", "impre", "iminfo", "iminfo2", "imtest", "nsdata", "nspre", "nsinfo", "nsinfo2", "nstest", "mxpre", "mxinfo", "mxinfo2", "mxtest", "axpre", "axinfo", "axinfo2", "axtest", "axdata", "r9data", "r10data", "r11data", "r12data", "r13data", "r13sn", "r13info", "r14data", "r15pre", "r15info", "r15test", "r16pre", "r16info", "r16test", "r17data", "r17pre", "r17info", "r17test", "r18data", "r18pre", "r18info", "r18test", "r18sat", "r19data", "r19pre", "r19info", "r19test", "mtax", "h01mcap", "h01check", "h01gate", "hsigpre", "hsigrun", "hsigmain", "hsiginfo", "hsig2tab", "hsig2run"].includes(MODE)) throw new Error("ALLOC_MODE=repro|a|b1|b2|b3|b4|c|info|bsv|dq|rtpre|rt|kcorr|kcov|ds13pre|ds13|ds13ex|ds13rob|vdata|vcov|vpre|vinfo|vtest|v2pre|v2info|v2test|v3pre|v3info|v3test|mininsp|mininsp2|intpre|inttest|qdata 필요");
  const IDS = (process.env.B5_IDS ?? "").trim() ? new Set((process.env.B5_IDS as string).split(",").map((x) => x.trim())) : null;
  if (NEUTRALIZE_ON) console.log(`*** 정보용 중립화 모드(NEUTRALIZE_CODES=${process.env.NEUTRALIZE_CODES}): 해당 종목의 수정 수익률을 전 기간 0으로 둔다(시험 아님) ***`);
  if (PRICE_CORRECTION_ON && MODE !== "ds13pre" && MODE !== "ds13" && MODE !== "ds13ex" && MODE !== "ds13rob" && MODE !== "vdata" && MODE !== "vcov" && MODE !== "vpre" && MODE !== "vinfo" && MODE !== "vtest" && !/^v[23]/.test(MODE) && !(/^(q|h|m|e|s)(pre|info|test)$/.test(MODE) || /^(vbs|cm|eg|rv|ds15|dv|wr|cf|cw|im|ns|mx|ax)(pre|info|test|data)$/.test(MODE)) && !((MODE === "minfo" || MODE === "sinfo" || MODE === "vbsinfo" || MODE === "cminfo" || MODE === "rvinfo" || MODE === "ds15info" || MODE === "dvinfo" || MODE === "wrinfo" || MODE === "cfinfo" || MODE === "cwinfo" || MODE === "iminfo" || MODE === "nsinfo" || MODE === "mxinfo" || MODE === "axinfo") && NEUTRALIZE_ON)) console.log(`*** 보정 재채점 모드(PRICE_CORRECTION=k200p17): 정의·관문·이웃값·난수 시드는 그대로, 가격 입력만 보정. 시험 번호는 원 시험 번호 표지이며 누적 시험 횟수에 더하지 않는다. 대상 ID: ${IDS ? [...IDS].join(",") : "전체"} ***`);
  console.log(`연구 묶음 5 ${MODE === "repro" ? "사전 점검(DS6 재현·신호 독립 대조·체결 타이밍, 성과 미계산)" : `블록 ${MODE} 시험`} 시작(읽기 전용): ${new Date().toISOString()}`);
  if (!SNAP_END || process.env.PARQUET_CACHE_FROZEN !== "1") throw new Error("고정 스냅샷 모드(RESEARCH_DATA_END, PARQUET_CACHE_FROZEN=1)가 아니면 실행하지 않는다");
  if (process.env.BENCH_AUX_069500 !== "1") throw new Error("069500 보조 파일 모드(BENCH_AUX_069500=1)가 아니면 실행하지 않는다");
  console.log(await verifySnapshotManifest());
  const h = await loadHarness();
  const { CAL, nCal, byCode } = h;
  const k200pInfo = await loadK200P(h);
  const { excluded, membAt, nameOf, indOf } = k200pInfo;
  if (MODE === "h01mcap") {
    // 과거 구간 검증 가능성 점검(정보용, 시험 아님, 외부 호출 0): 2001~2010은 점-시점 상장주식수를 얻을 수 없어 근사 시총(기준일 시총 × 수정 종가 비)이 필요하다.
    // 실제 시총이 있는 2011~2016 월말에서, 근사 시총으로 만든 K200P(같은 제외·유동성·시장 규칙)와 상위 2(DS6 코어)가 실제와 얼마나 같은지 잰다.
    const mes = h.monthEnds.filter((d) => d >= H01_PROXY_TEST_FROM && d <= H01_PROXY_TEST_TO);
    const elig = (d: string): S[] => { const m = membAt(d); if (!m) return []; return h.stocks.filter((s) => { const i = s.idx.get(d); return i !== undefined && s.avgTvRow[i] >= PIT_MIN_AVG_TRADING_VALUE_WON && !excluded.has(s.code) && m.get(s.code) === "KOSPI"; }); };
    console.log(`=== [H01-MCAP] 근사 시총 K200P 대조(월말 ${mes.length}개 ${mes[0]}~${mes[mes.length - 1]}; 수정 종가는 스냅샷 수정값 — 2015년 이전 분할·병합 미조정분이 있어 KIS 수정주가보다 보수적) ===`);
    console.log("| 기준일 | 기준일까지 거리 | 월 수 | K200P 겹침 평균 | 최소 | 상위 2 집합 일치 | 1위 일치 | 실제 상위 2가 근사 상위 5 안 |\n|---|---|---|---|---|---|---|---|");
    for (const A of H01_PROXY_ANCHORS) {
      const anc = new Map<string, { a: number }>();
      for (const s of h.stocks) { let a = -1; for (let i = s.dates.length - 1; i >= 0; i--) if (s.dates[i] <= A) { a = i; break; } if (a >= 0) anc.set(s.code, { a }); }
      const prox = (s: S, i: number): number => { const x = anc.get(s.code); if (!x) return Number.NaN; return (s.mcapRow[x.a] * s.close[i]) / s.close[x.a]; };
      const buckets = new Map<string, { n: number; ov: number[]; top2: number; top1: number; in5: number }>();
      for (const d of mes) {
        const el = elig(d), tr = [...el].sort((a, b) => b.mcapRow[a.idx.get(d) as number] - a.mcapRow[b.idx.get(d) as number] || (a.code < b.code ? -1 : 1)).slice(0, 200);
        const px = el.filter((s) => Number.isFinite(prox(s, s.idx.get(d) as number))).sort((a, b) => prox(b, b.idx.get(d) as number) - prox(a, a.idx.get(d) as number) || (a.code < b.code ? -1 : 1));
        const p200 = new Set(px.slice(0, 200).map((s) => s.code)), ov = tr.filter((s) => p200.has(s.code)).length / Math.max(tr.length, 1);
        const t2 = tr.slice(0, 2).map((s) => s.code), p2 = px.slice(0, 2).map((s) => s.code), p5 = new Set(px.slice(0, 5).map((s) => s.code));
        const yrs = (Date.parse(A) - Date.parse(d)) / (365.25 * 86_400_000), b = H01_PROXY_HORIZON_BREAKS.filter((x) => yrs >= x).length;
        const key = ["0~3년", "3~6년", "6~9년", "9년 이상"][b];
        for (const k of [key, "전체"]) { const e = buckets.get(k) ?? { n: 0, ov: [], top2: 0, top1: 0, in5: 0 }; e.n++; e.ov.push(ov); if (t2.every((c) => p2.includes(c))) e.top2++; if (t2[0] === p2[0]) e.top1++; if (t2.every((c) => p5.has(c))) e.in5++; buckets.set(k, e); }
      }
      for (const k of ["0~3년", "3~6년", "6~9년", "9년 이상", "전체"]) { const e = buckets.get(k); if (!e) continue; console.log(`| ${A} | ${k} | ${e.n} | ${f2(avg(e.ov) * 100)}% | ${f2(Math.min(...e.ov) * 100)}% | ${f2((e.top2 / e.n) * 100)}% | ${f2((e.top1 / e.n) * 100)}% | ${f2((e.in5 / e.n) * 100)}% |`); }
    }
    // 어긋난 상위 2 사례(기준일 2019-12-30)
    {
      const A = H01_PROXY_ANCHORS[1], anc = new Map<string, number>();
      for (const s of h.stocks) { for (let i = s.dates.length - 1; i >= 0; i--) if (s.dates[i] <= A) { anc.set(s.code, i); break; } }
      const prox = (s: S, i: number): number => { const a = anc.get(s.code); return a === undefined ? Number.NaN : (s.mcapRow[a] * s.close[i]) / s.close[a]; };
      const bad: string[] = [];
      for (const d of mes) {
        const el = elig(d), tr = [...el].sort((a, b) => b.mcapRow[a.idx.get(d) as number] - a.mcapRow[b.idx.get(d) as number]).slice(0, 3), px = el.filter((s) => Number.isFinite(prox(s, s.idx.get(d) as number))).sort((a, b) => prox(b, b.idx.get(d) as number) - prox(a, a.idx.get(d) as number)).slice(0, 3);
        if (tr.slice(0, 2).map((s) => s.code).sort().join() !== px.slice(0, 2).map((s) => s.code).sort().join()) bad.push(`${d} 실제 ${tr.map((s) => nameOf.get(s.code) ?? s.code).join("·")} / 근사 ${px.map((s) => nameOf.get(s.code) ?? s.code).join("·")}`);
      }
      console.log(`\n상위 2 불일치 월(기준일 ${A}, ${bad.length}개): ${bad.slice(0, 15).join(" | ")}`);
    }
    console.log(`\n${storageLine()} | 외부 요청 0 | 시험 번호 없음`);
    return;
  }
  if (MODE === "h01check" || MODE === "h01gate") { await h01Gate(MODE, h, k200pInfo); return; }
  if (MODE === "hsigpre" || MODE === "hsigrun" || MODE === "hsigmain" || MODE === "hsiginfo" || MODE === "hsig2tab" || MODE === "hsig2run") { await hsigRun(MODE, h, k200pInfo); return; }
  if (ZERO_SUSPECT_ON) zeroSuspects(h, excluded);
  const E = makeDs13Engine(h, k200pInfo);
  const { cPE, NW, FULL, W, env, label, randLV1, mcapNear, lv1Of, zeroSl, coreOf, coreReplSet, combineCS, DS6D, build, rank200, al, nRows, rowAt, bL, filterMult, retFill, medianOf, sdOf, monthEndIdx, isQuarterEnd, pickKeep, equalW, rmSorted, rmScore, RM1, mvCov, mvStats, MV1, sigDays, startOf, runS, sliceSl, slFromRun, combine2, combineN, d13Of, mkRMS, rmsLog, rm1scOf, makeStopper } = E;

  console.log(`연속 평가: 초기 배분 ${CAL[cPE]} 종가(비용 없음), 수익률 집계 ${FULL.from}~${h.dataEnd} | 구간 ${NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);

  // ---- 0. 069500 기준선 ----
  console.log(`\n=== 0. 069500 기준선 (수익 집계 ${FULL.from}~; 원주가, 가격 수익만; 모든 구간의 기준선 시작일 = 해당 구간 시작일; CAGR % / MDD %) ===\n| 구간 | 기준선 첫 수익률 날짜 | 069500 (보조 파일) |\n|---|---|---|`);
  for (const [wn, w] of W.ALL) {
    const b = h.st(h.bhP, w), first = h.bhP.dates.find((d) => d >= w.from);
    console.log(`| ${wn} | ${first} | ${f2(b.cagr)} / ${f2(b.mdd)} |`);
  }
  const bhFrom = { dates: h.bhP.dates.filter((d) => d >= FULL.from), ret: h.bhP.ret.filter((_, k) => h.bhP.dates[k] >= FULL.from) };
  const bhAsRun = { dates: bhFrom.dates, ret: bhFrom.ret } as unknown as SimRun;




  const asRun = (s: Sl): { dates: string[]; ret: number[]; costFrac: number[]; turn: { d: string; v: number }[]; nPos: number[]; inv: number[] } => ({ dates: s.dates, ret: s.ret, costFrac: s.costFrac, turn: s.dates.map((d, i) => ({ d, v: s.turn[i] })), nPos: s.nPos, inv: s.inv });
  const sg = (x: number): string => `${x >= 0 ? "+" : ""}${f2(x)}`;
  const cell = (r: { dates: string[]; ret: number[] }, w: Win): string => { const s = h.st(r, w); return `${f2(s.cagr)} / ${f2(s.mdd)}`; };
  /** 게이트 F: LV1 무작위 대조(같은 신호일·주문 수, 같은 청산 규칙, 시드·횟수 고정) — 평활 설정마다 따로 만든다. */
  const randCache = new Map<string, { full: Float64Array; k0: number }[]>();
  const randOf = (smooth?: number): { full: Float64Array; k0: number }[] => {
    const key = `${smooth ?? "-"}`;
    let a = randCache.get(key);
    if (!a) {
      const base = lv1Of(1, smooth).run, ob = new Map<number, number>();
      for (const c of base.entryCs) ob.set(c - 1, (ob.get(c - 1) ?? 0) + 1);
      const rng = mulberry32(KSS_R3_SEED);
      a = [];
      for (let k = 0; k < KSS_R3_DRAWS; k++) { const r = randLV1(rng, ob, smooth); a.push({ full: Float64Array.from(r.ret), k0: r.dates.findIndex((dd) => dd >= FULL.from) }); }
      randCache.set(key, a);
      console.log(`  [F] LV1${smooth === undefined ? "" : ` 평활 ${smooth}일`} 무작위 대조 ${KSS_R3_DRAWS}회 준비(${((Date.now() - T0) / 60000).toFixed(1)}분 경과)`);
    }
    return a;
  };

  // =====================================================================================================================
  // 묶음 5 공용 자료: K200P 순위, 수정 종가 정렬, 행 존재 누적, 069500 일수익률·지수 수준·이동평균
  // =====================================================================================================================


  // ---- RT1·RT2 (시가총액 비중 + 잔차 모멘텀 기울기) / RT0(기준선: K200P 전 종목 시총 비중) ----
  const mcAt = (s: S, c: number): number => { const i = rowAt(s, c); return i === undefined ? Number.NaN : s.mcapRow[i]; };
  /** 상한 cap으로 시총 비중을 만든다(기존 capWeights). 상한 × 종목 수 < 1이면 균등 비중(방어 규칙). */
  const capW = (mcs: number[], cap: number): number[] => (cap * mcs.length < 1 - 1e-12 ? mcs.map(() => 1 / mcs.length) : capWeights(mcs, cap));
  const rtSorted = (c: number, P: RtP): { code: string; sc: number }[] => rmSorted(c, { ...B5_RM_P0, start: P.start, skip: P.skip, minValid: P.minValid });
  const rtPick = (c: number, held: ReadonlySet<string>, P: RtP): string[] => {
    const sorted = rtSorted(c, P).map((x) => x.code), nS = sorted.length;
    return pickKeep(sorted, held, Math.ceil(P.share * nS), Math.ceil((P.share + P.keepOff) * nS));
  };
  const rtWeights = (c: number, codes: string[], cap: number, m: number): Map<string, number> => {
    const live = codes.filter((code) => { const s = byCode.get(code) as S; return mcAt(s, c) > 0; });
    if (!live.length) return new Map();
    const w = capW(live.map((code) => mcAt(byCode.get(code) as S, c)), cap);
    return new Map(live.map((code, k) => [code, w[k] * m] as [string, number]));
  };
  const RT1: Strat<RtP> = {
    id: "RT1", P0: RT1_P0, nbs: RT1_NB, signalDays: monthEndIdx, isSwap: () => true,
    targets: (c, held, P, m) => rtWeights(c, rtPick(c, held, P), P.cap, m),
    pool: (c, P) => rtSorted(c, P).map((x) => x.code),
    slip: () => L_SLIPPAGE, vanish: "last", wOf: (P) => P.cap,
    wMap: (c, codes, P, m) => rtWeights(c, codes, P.cap, m),
  };
  const RT2: Strat<RtP> = { ...RT1, id: "RT2", P0: RT2_P0, nbs: RT2_NB };
  const RT0: Strat<RtP> = {
    id: "RT0", P0: RT1_P0, nbs: [], signalDays: monthEndIdx, isSwap: () => true,
    targets: (c, _held, P, m) => rtWeights(c, rank200(c).list.map((s) => s.code), P.cap, m),
    pool: (c) => rank200(c).list.map((s) => s.code),
    slip: () => L_SLIPPAGE, vanish: "last", wOf: (P) => P.cap,
  };

  // ---- LR1 ----
  const lrCands = (c: number, P: LrP): { code: string; long: number }[] => {
    const rk = rank200(c), out: { code: string; long: number }[] = [];
    if (c - P.longStart < 0) return out;
    const bRecent = bL[c] / bL[c - P.recent] - 1;
    for (const s of rk.list) {
      const a = al(s);
      if (nRows(s, c - P.longStart, c) < P.minValid) continue;
      const a0 = a[c - P.longStart], a1 = a[c - P.longEnd], a2 = a[c], a3 = a[c - P.recent];
      if (!(a0 > 0 && a1 > 0 && a2 > 0 && a3 > 0)) continue;
      if (!(a2 / a3 - 1 > bRecent)) continue;
      out.push({ code: s.code, long: a1 / a0 - 1 });
    }
    const rr = rk.rank;
    out.sort((x, y) => x.long - y.long || (rr.get(x.code) as number) - (rr.get(y.code) as number));
    return out;
  };
  const LR1: Strat<LrP> = {
    id: "LR1", P0: B5_LR_P0, nbs: B5_LR_NB, signalDays: monthEndIdx, isSwap: isQuarterEnd,
    targets: (c, held, P, m, swap) => (swap ? equalW(pickKeep(lrCands(c, P).map((x) => x.code), held, P.n, P.n * P.keepMult), 1 / P.n, m) : equalW([...held], 1 / P.n, m)),
    pool: (c, P) => lrCands(c, P).map((x) => x.code),
    slip: () => L_SLIPPAGE, vanish: "last", wOf: (P) => 1 / P.n,
  };

  // ---- PF1 ----
  const prefCodes = h.stocks.filter((s) => s.code[s.code.length - 1] === "5" && h.byCode.has(s.code.slice(0, 5) + "0"));
  const pairs = prefCodes.map((p) => ({ p, c: h.byCode.get(p.code.slice(0, 5) + "0") as S }));
  const tvAvg = (s: S, c: number, days: number): number => { let sum = 0; for (let k = Math.max(c - days + 1, 0); k <= c; k++) { const i = s.idx.get(CAL[k]); if (i !== undefined) sum += s.raw[i] * s.vol[i]; } return sum / days; };
  const pfZ = (c: number, pr: { p: S; c: S }, P: PfP): number => {
    const ap = al(pr.p), ac = al(pr.c);
    if (!(ap[c] > 0 && ac[c] > 0)) return Number.NaN;
    const ss: number[] = [];
    for (let k = Math.max(c - P.zWin, 0); k <= c - 1; k++) {
      if (rowAt(pr.p, k) === undefined || rowAt(pr.c, k) === undefined || !(ap[k] > 0 && ac[k] > 0)) continue;
      ss.push(Math.log(ap[k] / ac[k]));
    }
    if (ss.length < 2) return Number.NaN;
    const mu = ss.reduce((x, y) => x + y, 0) / ss.length, sd = sdOf(ss, ss.length);
    return sd > 0 ? (Math.log(ap[c] / ac[c]) - mu) / sd : Number.NaN;
  };
  const pfElig = (c: number, P: PfP): { code: string; z: number }[] => {
    const out: { code: string; z: number }[] = [];
    for (const pr of pairs) {
      const ip = rowAt(pr.p, c), ic = rowAt(pr.c, c);
      if (ip === undefined || ic === undefined || !(pr.p.vol[ip] > 0) || !(pr.c.vol[ic] > 0)) continue;
      if (nRows(pr.p, c - P.zWin + 1, c) < P.minValid || nRows(pr.c, c - P.zWin + 1, c) < P.minValid) continue;
      if (!(tvAvg(pr.p, c, B5_PF_TV_DAYS) >= P.minTv)) continue;
      const z = pfZ(c, pr, P);
      if (Number.isFinite(z)) out.push({ code: pr.p.code, z });
    }
    out.sort((x, y) => x.z - y.z || (x.code < y.code ? -1 : 1));
    return out;
  };
  const PF1: Strat<PfP> = {
    id: "PF1", P0: B5_PF_P0, nbs: B5_PF_NB, signalDays: monthEndIdx, isSwap: () => true,
    targets: (c, held, P, m) => equalW(pickKeep(pfElig(c, P).map((x) => x.code), held, P.n, P.n * P.keepMult), 1 / P.n, m),
    pool: (c, P) => pfElig(c, P).map((x) => x.code),
    slip: () => B5_PF_SLIP, vanish: "last", wOf: (P) => 1 / P.n,
  };


  // ---- BS1 ----
  // 성능 전용 메모이제이션(결과 불변): 같은 (신호일, 파라미터)의 적격 목록·정렬을 무작위 대조 1000회·이웃이 반복 계산하지 않게 한다.
  const bsEligMemo = new Map<string, string[]>(), bsSortedMemo = new Map<string, { code: string; score: number }[]>();
  const bsElig = (c: number, P: BsP): string[] => {
    const key = `${c}|${JSON.stringify(P)}`, hit = bsEligMemo.get(key);
    if (hit) return hit;
    const r = bsEligRaw(c, P);
    bsEligMemo.set(key, r);
    return r;
  };
  const bsEligRaw = (c: number, P: BsP): string[] => {
    const d = CAL[c], m = membAt(d), out: string[] = [];
    if (!m) return out;
    for (const s of h.stocks) {
      const i = s.idx.get(d);
      if (i === undefined || excluded.has(s.code)) continue;
      const mk = m.get(s.code);
      if (mk !== "KOSPI" && mk !== "KOSDAQ") continue;
      if (nRows(s, 0, c) < P.minRows || s.raw[i] < P.minPrice) continue;
      let zero = 0, zero20 = false;
      const tvs: number[] = [];
      for (let k = c - P.zeroVolWin + 1; k <= c; k++) { const j = rowAt(s, k); const noTrade = j === undefined || s.vol[j] === 0; if (noTrade) { zero++; if (k > c - P.recentZeroWin) zero20 = true; } }
      if (zero > P.zeroVolMax || zero20) continue;
      for (let k = c - P.tvMedianDays + 1; k <= c; k++) { const j = rowAt(s, k); tvs.push(j === undefined ? 0 : s.raw[j] * s.vol[j]); }
      if (!(medianOf(tvs) >= P.minTv)) continue;
      out.push(s.code);
    }
    return out;
  };
  const pctRank = (vals: number[]): number[] => {
    const idx = vals.map((v, i) => i).sort((a, b) => vals[a] - vals[b]);
    const out = new Array<number>(vals.length);
    let i = 0;
    while (i < idx.length) { let j = i; while (j + 1 < idx.length && vals[idx[j + 1]] === vals[idx[i]]) j++; const avgRank = (i + j) / 2; for (let k = i; k <= j; k++) out[idx[k]] = vals.length > 1 ? avgRank / (vals.length - 1) : 0; i = j + 1; }
    return out;
  };
  const bsSorted = (c: number, P: BsP): { code: string; score: number }[] => {
    const key = `${c}|${JSON.stringify(P)}`, hit = bsSortedMemo.get(key);
    if (hit) return hit;
    const r = bsSortedRaw(c, P);
    bsSortedMemo.set(key, r);
    return r;
  };
  const bsSortedRaw = (c: number, P: BsP): { code: string; score: number }[] => {
    const el = bsElig(c, P), a: number[] = [], b: number[] = [], t: number[] = [];
    for (const code of el) {
      const s = h.byCode.get(code) as S, r = retFill(s);
      const win = new Float64Array(P.volWin); for (let k = 0; k < P.volWin; k++) win[k] = r[c - P.volWin + 1 + k];
      a.push(sdOf(win, P.volWin));
      const last = Array.from({ length: P.topWin }, (_, k) => r[c - P.topWin + 1 + k]).sort((x, y) => y - x);
      b.push((last[0] + last[1] + last[2]) / 3);
      let tv = 0;
      for (let k = c - P.turnWin + 1; k <= c; k++) { const j = rowAt(s, k); if (j !== undefined) { const cap = s.mcapRow[j] * 1e8; if (cap > 0) tv += (s.raw[j] * s.vol[j]) / cap; } }
      t.push(tv / P.turnWin);
    }
    const pa = pctRank(a), pb = pctRank(b), pt = pctRank(t);
    return el.map((code, k) => ({ code, score: (pa[k] + pb[k] + pt[k]) / 3 })).sort((x, y) => x.score - y.score || (x.code < y.code ? -1 : 1));
  };
  const BS1: Strat<BsP> = {
    id: "BS1", P0: B5_BS_P0, nbs: B5_BS_NB, signalDays: monthEndIdx, isSwap: () => true,
    targets: (c, held, P, m) => equalW(pickKeep(bsSorted(c, P).map((x) => x.code), held, P.n, P.n * P.keepMult), 1 / P.n, m),
    pool: (c, P) => bsElig(c, P),
    slip: (code, c, lag) => (rank200(Math.max(c - lag, 0)).rank.has(code) ? B5_BS_SLIP_K200 : B5_BS_SLIP_OTHER), vanish: "loss", wOf: (P) => 1 / P.n,
  };

  // ---- TS1 (슬롯 시뮬레이터) ----
  const tsSignals = (c: number, P: TsP): S[] => {
    const rk = rank200(c), out: S[] = [];
    if (c - P.win + 1 < 0) return out;
    for (const s of rk.list) {
      if (nRows(s, c - P.win + 1, c) < P.minValid) continue;
      const a = al(s);
      let mx = Number.NEGATIVE_INFINITY;
      for (let k = c - P.win + 1; k <= c - 1; k++) if (a[k] > mx) mx = a[k];
      if (a[c] > mx) out.push(s);
    }
    return out;
  };
  const tsPool = (c: number, P: TsP): S[] => rank200(c).list.filter((s) => { const i = rowAt(s, c); return i !== undefined && s.vol[i] > 0 && c - P.win + 1 >= 0 && nRows(s, c - P.win + 1, c) >= P.minValid; });
  const tsExit = (P: TsP) => (p: SimPos, _c: number, i: number | undefined): string | null => (i !== undefined && p.s.close[i] <= p.peak * (1 - P.stop) ? `손절(고점 −${f2(P.stop * 100)}%)` : null);

  // =====================================================================================================================
  // 실행기: 재조정 시뮬레이터 호출, 무작위 대조, 합성(코어-위성), 게이트 명세
  // =====================================================================================================================
  /** 실제 보유 구간의 길이(신호일 개수 단위) 표본. */
  const holdSamplesOf = <P,>(def: Strat<P>, F: boolean, cS: number, run: RebalRun): number[] => {
    const days = sigDays(def, F).filter((c) => c >= cS);
    const out: number[] = [];
    for (const t of [...run.trades, ...run.open]) out.push(Math.max(1, days.filter((d) => d > t.entryC - 1 && d <= t.exitC - 1).length));
    return out;
  };
  const randomS = <P,>(def: Strat<P>, P: P, cS: number, F: FCfg | null, rng: () => number, ordersByDay: Map<number, number>, hold: number[]): RebalRun => {
    const days = sigDays(def, F !== null).filter((c) => c >= cS), jOf = new Map(days.map((c, j) => [c, j]));
    const exp = new Map<string, number>();
    return rebalSim(env(cS), { slipOf: (code, c) => def.slip(code, c, 1), vanish: def.vanish, vanishLoss: def.vanishLoss }, {
      isSignal: (c) => jOf.has(c),
      targetsAt: (c) => {
        const j = jOf.get(c) as number;
        for (const [code, e] of [...exp]) if (e <= j) exp.delete(code);
        const k = ordersByDay.get(c) ?? 0;
        if (k > 0) {
          const pl = def.pool(c, P).filter((code) => !exp.has(code));
          for (let a = 0; a < Math.min(k, pl.length); a++) { const m = a + Math.floor(rng() * (pl.length - a)); [pl[a], pl[m]] = [pl[m], pl[a]]; exp.set(pl[a], j + hold[Math.floor(rng() * hold.length)]); }
        }
        const mult = F ? filterMult(c, F.ma) : 1;
        return def.wMap ? def.wMap(c, [...exp.keys()], P, mult) : new Map([...exp.keys()].map((code) => [code, def.wOf(P) * mult] as [string, number]));
      },
      stockOf: (code) => h.byCode.get(code),
    }, { lag: 1, atOpen: def.atOpen, openMaxGap: def.atOpen ? OPN_MAX_GAP : undefined });
  };
  const hVs = (full: { cagr: number; mdd: number }, rb: { cagr: number; mdd: number }): { ok: boolean; text: string } => {
    const dc = full.cagr - rb.cagr, dm = rb.mdd - full.mdd;
    const c1 = dc >= PEAD_H_CAGR_GAIN_PP, c2 = dm >= PEAD_H_MDD_GAIN_PP && dc >= -PEAD_H_CAGR_FLOOR_PP;
    return { ok: c1 || c2, text: `CAGR ${dc >= 0 ? "+" : ""}${f2(dc)}%p, MDD ${dm >= 0 ? "−" : "+"}${f2(Math.abs(dm))}%p(개선 ${f2(dm)}%p; ${PEAD_H_MDD_GAIN_STRONG_PP}%p 이상 ${dm >= PEAD_H_MDD_GAIN_STRONG_PP ? "O" : "X"}) → 조건1(CAGR +${PEAD_H_CAGR_GAIN_PP}%p) ${c1 ? "O" : "X"}, 조건2(MDD 개선 ${PEAD_H_MDD_GAIN_PP}%p ∧ CAGR ≥ −${PEAD_H_CAGR_FLOOR_PP}%p) ${c2 ? "O" : "X"}` };
  };
  const bhAll = { dates: h.bhP.dates, ret: h.bhP.ret } as unknown as SimRun;
  const windowsFor = (cS: number): Windows => {
    const from = CAL[cS + 1];
    const NW: [string, Win][] = [[`구간 1 ${from}~2016-12-29`, { from, to: "2016-12-29" }], ["구간 2 2017-04~2021-12", { from: "2017-04-04", to: "2021-12-31" }], ["구간 3 2022-01~2026-10-26", { from: "2022-01-01", to: "9999-12-31" }]];
    const FULLX: Win = { from, to: "9999-12-31" };
    return { NW, FULL: FULLX, ALL: [...NW, [`연속 전체 ${from.slice(0, 7)}~2026-10`, FULLX]], noEx26: true, contamNote: "경고(오염): 이 구간 전체(2011~2026)는 DS6·DS4 등 선행 연구에서 이미 반복해 본 데이터다. 변형(F·C 형태)은 DS6·DS7·DS10 결과를 본 뒤 만든 것(선택 편향)이라 순수 검증이 아니다." };
  };
  const pnlS = (t: SimTrade): number => (t.proceeds - t.spend) / t.vAtEntry;
  const topRepl = (r: SimRun, from: string): Set<string> => new Set(r.trades.filter((t) => CAL[t.exitC] >= from).sort((a, b) => pnlS(b) - pnlS(a)).slice(0, F_E_TOP_TRADES).map((t) => `${t.code}|${t.entryC}`));


  // =====================================================================================================================
  // 공통 보고(판정 불사용) + 게이트 명세 생성
  // =====================================================================================================================
  const BH_FROM = (from: string): { dates: string[]; ret: number[] } => ({ dates: h.bhP.dates.filter((d) => d >= from), ret: h.bhP.ret.filter((_, k) => h.bhP.dates[k] >= from) });
  interface Ctx { id: string; trial: number; cS: number; Wx: Windows; sleeveW: number; contrib?: Map<string, { pct: number; days: number }>; trades: SimTrade[]; open: SimTrade[]; filterBase?: () => SimRun; filterMa?: number; sigList?: number[]; extraLines?: (run: SimRun) => void }
  const SH = ["005930", "000660", "005935"];
  const reportCommon = (ctx: Ctx, run: SimRun): void => {
    const { id, Wx } = ctx, from = Wx.FULL.from, ds6 = b6.res.run;
    console.log(`\n=== ${id} vs 069500 vs DS6 (CAGR % / MDD %; 같은 구간 = 이 전략 시작 ${from}~) ===\n| 구간 | 069500 | DS6 | ${id} | ${id} − 069500 CAGR %p | ${id} − 069500 MDD %p | ${id} − DS6 CAGR %p | ${id} − DS6 MDD %p |\n|---|---|---|---|---|---|---|---|`);
    for (const [wn, w] of Wx.ALL) {
      const a = h.st(h.bhP, w), s6 = h.st(ds6, w), sc = h.st(run, w);
      console.log(`| ${wn} | ${f2(a.cagr)} / ${f2(a.mdd)} | ${f2(s6.cagr)} / ${f2(s6.mdd)} | ${f2(sc.cagr)} / ${f2(sc.mdd)} | ${sg(sc.cagr - a.cagr)} | ${sg(sc.mdd - a.mdd)} | ${sg(sc.cagr - s6.cagr)} | ${sg(sc.mdd - s6.mdd)} |`);
    }
    const bh = BH_FROM(from), d6 = { dates: ds6.dates.filter((d) => d >= from), ret: ds6.ret.filter((_, k) => ds6.dates[k] >= from) };
    const years: number[] = [];
    for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) years.push(y);
    console.log(`\n=== 연도별 수익률 % (${years[0]}년은 ${from}부터, ${years[years.length - 1]}년은 ${h.dataEnd}까지) ===\n| 연도 | 069500 | DS6 | ${id} | ${id} − 069500 %p | ${id} − DS6 %p |\n|---|---|---|---|---|---|`);
    const ex: number[] = [], ex6: number[] = [];
    for (const y of years) {
      const a = h.yearRet(bh, y), c6 = h.yearRet(d6, y), cc = h.yearRet(run, y);
      ex.push(cc - a); ex6.push(cc - c6);
      console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cc)} | ${sg(cc - a)} | ${sg(cc - c6)} |`);
    }
    console.log(`${id} − 069500 승·패 연수: 승 ${ex.filter((x) => x > 0).length} / 패 ${ex.filter((x) => x < 0).length} (평균 ${sg(avg(ex))}%p, 중앙값 ${sg(median(ex))}%p) | ${id} − DS6 승·패 연수: 승 ${ex6.filter((x) => x > 0).length} / 패 ${ex6.filter((x) => x < 0).length} (평균 ${sg(avg(ex6))}%p)`);
    const fs = h.st(run, Wx.FULL);
    const all = [...ctx.trades, ...ctx.open].filter((t) => CAL[t.exitC] >= from), closed = ctx.trades.filter((t) => CAL[t.exitC] >= from);
    const nets = closed.map((t) => (t.proceeds / t.spend - 1) * 100);
    console.log(`\n${id} 요약(판정 불사용): 평균 보유 종목 수 ${f2(fs.avgN)}, 평균 투자 비중 ${f2(fs.avgInv)}%(현금 비중 평균 ${f2(100 - fs.avgInv)}%), 연 회전율 ${f2(fs.turnover)}%, 비용 합계 ${f2(fs.cost)}% | 닫힌 보유 구간 ${closed.length}건: 승률 ${f2((nets.filter((x) => x > 0).length / Math.max(nets.length, 1)) * 100)}%, 평균 이익 ${f2(avg(nets.filter((x) => x > 0)))}%, 평균 손실 ${f2(avg(nets.filter((x) => x <= 0)))}%, 손익비 ${f2(avg(nets.filter((x) => x > 0)) / Math.max(-avg(nets.filter((x) => x <= 0)), 1e-9))}, 구간당 기대값(비용 후 순수익률 평균) ${f2(avg(nets))}% | 열린 구간 ${ctx.open.length}건 포함 전체 ${all.length}건`);
    // 삼성전자·SK하이닉스(PF1은 삼성전자우) 보유 기간·손익 기여
    const wS = ctx.sleeveW;
    for (const code of SH) {
      const ts = all.filter((t) => t.code === code);
      const cb = ctx.contrib?.get(code);
      if (!ts.length && !cb) continue;
      const pnl = cb ? cb.pct * wS : ts.reduce((a, t) => a + pnlS(t), 0) * 100;
      const spans = ts.map((t) => `${CAL[t.entryC]}~${t.reason === "기간 끝 평가" ? "보유 중" : CAL[t.exitC]}`).slice(0, 8).join(", ");
      console.log(`${label(code)}: 보유 구간 ${ts.length}건${cb ? `, 보유 일수 ${cb.days}일` : ""}, 가격 손익 기여 합 ${sg(pnl)}%p(계좌 대비 일별 기여의 단순 합, 비용 제외${cb && wS !== 1 ? `, 위성 비중 ${wS} 반영` : ""}) | 구간: ${spans}${ts.length > 8 ? " …" : ""}`);
    }
    // 초과수익의 출처: 종목·업종 기여
    if (ctx.contrib) {
      const arr = [...ctx.contrib.entries()].map(([code, v]) => ({ code, pct: v.pct * wS, days: v.days })).sort((a, b) => b.pct - a.pct);
      const tot = arr.reduce((a, x) => a + x.pct, 0);
      console.log(`종목별 가격 손익 기여(%p, 단순 합, 상위 8 / 하위 5; 전체 합 ${sg(tot)}): ${arr.slice(0, 8).map((x) => `${label(x.code)} ${sg(x.pct)}`).join(", ")} | 하위: ${arr.slice(-5).map((x) => `${label(x.code)} ${sg(x.pct)}`).join(", ")}`);
      const ind = new Map<string, number>();
      for (const x of arr) { const k = (indOf.get(x.code) ?? "").slice(0, 2) || "미상"; ind.set(k, (ind.get(k) ?? 0) + x.pct); }
      const ia = [...ind.entries()].sort((a, b) => b[1] - a[1]);
      console.log(`업종(KSIC 2자리) 기여(%p, 상위 5 / 하위 3): ${ia.slice(0, 5).map(([k, v]) => `${k} ${sg(v)}`).join(", ")} | ${ia.slice(-3).map(([k, v]) => `${k} ${sg(v)}`).join(", ")}`);
    } else {
      const byCode = new Map<string, number>();
      for (const t of closed) byCode.set(t.code, (byCode.get(t.code) ?? 0) + pnlS(t) * 100);
      const arr = [...byCode.entries()].sort((a, b) => b[1] - a[1]);
      console.log(`종목별 닫힌 거래 손익 기여(진입 시 계좌 대비 %의 합, 상위 8 / 하위 5): ${arr.slice(0, 8).map(([c, v]) => `${label(c)} ${sg(v)}`).join(", ")} | 하위: ${arr.slice(-5).map(([c, v]) => `${label(c)} ${sg(v)}`).join(", ")}`);
    }
    // F 형태: 필터가 현금으로 간 기간
    if (ctx.filterBase && ctx.filterMa && ctx.sigList) {
      const base = ctx.filterBase(), sl = ctx.sigList, on = new Set<string>();
      for (let i = 0; i < sl.length; i++) {
        if (filterMult(sl[i], ctx.filterMa) < 1) { const end = i + 1 < sl.length ? sl[i + 1] + 1 : nCal - 1; for (let k = sl[i] + 2; k <= end; k++) on.add(CAL[k]); }
      }
      const idx = run.dates.map((d, k) => (on.has(d) ? k : -1)).filter((k) => k >= 0);
      const sumF = idx.reduce((a, k) => a + run.ret[k], 0), baseIdx = new Map(base.dates.map((d, k) => [d, k]));
      const sumB = idx.reduce((a, k) => a + (base.ret[baseIdx.get(run.dates[k]) as number] ?? 0), 0);
      const sF = h.st(run, Wx.FULL), sB = h.st(base, Wx.FULL);
      console.log(`${id} 필터 보고(근사: 신호 체결 다음 날부터 다음 체결일까지): 필터 가동(주식 50%) ${on.size}거래일(전체 ${run.dates.length}일의 ${f2((on.size / Math.max(run.dates.length, 1)) * 100)}%, ${idx.length ? `첫 ${run.dates[idx[0]]} 마지막 ${run.dates[idx[idx.length - 1]]}` : "없음"}) | 그 기간 일수익률 단순 합: ${id} ${f2(sumF)}%p vs 필터 없는 단독 ${f2(sumB)}%p (필터 손익 기여 ${sg(sumF - sumB)}%p) | 연속 전체: ${id} ${f2(sF.cagr)} / ${f2(sF.mdd)} vs 단독 ${f2(sB.cagr)} / ${f2(sB.mdd)} (CAGR ${sg(sF.cagr - sB.cagr)}%p, MDD ${sg(sF.mdd - sB.mdd)}%p)`);
    }
    ctx.extraLines?.(run);
  };

  // ---- 표준 게이트 명세 ----
  const gateNotes = (id: string, trial: number, nNb: number): void => {
    console.log(`${id}(시험 ${trial}) 게이트 해석(사전등록): C = 진입·청산·재조정 체결을 모두 +1거래일(lag 2); D = 이웃 ${nNb}개 모두 연속 전체 CAGR ≥ 069500; E = 닫힌 거래 손익 상위 3개를 069500 수익률로 대체; F = 같은 신호일 신규 진입 수·보유 기간 분포의 무작위 대조 ${KSS_R3_DRAWS}회(시드 ${KSS_R3_SEED}), 백분위 ≥ 95(참고선 ${f2(100 * (1 - 0.05 / B5_F_DENOMINATOR))}); G = 진입 건수 ≥ 100; H = 069500만 판정(CAGR +${PEAD_H_CAGR_GAIN_PP}%p, 또는 MDD 개선 ${PEAD_H_MDD_GAIN_PP}%p ∧ CAGR ≥ −${PEAD_H_CAGR_FLOOR_PP}%p).`);
  };
  const mkS = <P,>(def: Strat<P>, id: string, trial: number, F: boolean, cS: number, Wx: Windows, title: string, cfg?: Partial<Ctx>): CandSpec => {
    const FC = (ma: number): FCfg | null => (F ? { ma } : null), P0 = def.P0;
    const base = runS(def, P0, cS, FC(B5_MA_DAYS), { lag: 1, detail: true });
    const hold = holdSamplesOf(def, F, cS, base);
    const nbs: { label: string; run: () => SimRun }[] = def.nbs.map(([lb, ch]) => ({ label: lb, run: () => runS(def, { ...P0, ...ch }, cS, FC(B5_MA_DAYS), { lag: 1 }) }));
    if (F) for (const ma of B5_MA_NB) nbs.push({ label: `이동평균 ${ma}일`, run: () => runS(def, P0, cS, FC(ma), { lag: 1 }) });
    return {
      id, trial, title, defense: false, capFrac: def.wOf(P0), fDenominator: MODE === "vtest" ? VB_F_DENOMINATOR : MODE === "v2test" ? V2_F_DENOMINATOR : MODE === "v3test" ? V3_F_DENOMINATOR : MODE === "qtest" ? Q_F_DENOMINATOR : MODE === "htest" ? H_F_DENOMINATOR : MODE === "mtest" ? M_F_DENOMINATOR : MODE === "etest" ? E_F_DENOMINATOR : MODE === "stest" ? S_F_DENOMINATOR : MODE === "vbstest" ? VS_F_DENOMINATOR : MODE === "cmtest" ? CM_F_DENOMINATOR : MODE === "egtest" ? EG_F_DENOMINATOR : MODE === "rvtest" ? RV_F_DENOMINATOR : MODE === "dvtest" ? DV_F_DENOMINATOR : MODE === "imtest" ? IM_F_DENOMINATOR : MODE === "nstest" ? NS_F_DENOMINATOR : MODE === "mxtest" ? MX_F_DENOMINATOR : MODE === "axtest" || MODE === "r15test" || MODE === "r16test" || MODE === "r17test" || MODE === "r18test" || MODE === "r19test" ? AX_F_DENOMINATOR : B5_F_DENOMINATOR, ref: { id: "069500", run: bhAll },
      hRule: (full, rb) => { const a = hVs(full, rb); return { ok: a.ok, note: `[사전등록: 069500만 판정] 069500 ${f2(rb.cagr)} / ${f2(rb.mdd)} → ${a.ok ? "O" : "X"} (${a.text})` }; },
      run: (o) => runS(def, P0, cS, FC(B5_MA_DAYS), o),
      neighbors: nbs,
      random: (rng, ob) => randomS(def, P0, cS, FC(B5_MA_DAYS), rng, ob, hold),
      reasons: ["순위 밖", "목표 0", "폐지", "폐지(전액 손실)"], label,
      extra: (run) => {
        gateNotes(id, trial, nbs.length);
        const r = run as RebalRun;
        reportCommon({ id, trial, cS, Wx, sleeveW: 1, contrib: r.contrib, trades: r.trades, open: r.open, filterBase: F ? () => runS(def, P0, cS, null, { lag: 1, detail: true }) : undefined, filterMa: B5_MA_DAYS, sigList: sigDays(def, true).filter((c) => c >= cS), ...cfg }, run);
      },
    };
  };
  /** C 형태: DS6 코어 40%(정의 그대로, 같은 코드·같은 캐시) + 위성 60% = 새 전략. */
  const mkC = <P,>(def: Strat<P>, id: string, trial: number, cS: number, Wx: Windows, title: string, monthlySig?: ReadonlySet<string>): CandSpec => {
    const P0 = def.P0, from = Wx.FULL.from, wC = B5_CORE_W;
    /** 코어-위성 합성: monthlySig가 있으면 그 날짜 종가에 목표 금액을 계산해 다음 거래일 종가에 옮기는 월 리밸런스(combineN), 없으면 기존 일별 40:60 재조정(combine2). */
    const comb = (core: Sl, sat: Sl): { run: SimRun; moved: number[] } => (monthlySig ? combineN([core, sat], [wC, 1 - wC], CS_MOVE_COST, monthlySig) : combine2(core, sat, wC, CS_MOVE_COST));
    const coreSlOf = (lag: number, repl?: Set<string>): { run: CoreRun; sl: Sl } => { const x = coreOf(2, undefined, lag, { repl }); return { run: x.run, sl: sliceSl(x.sl, from) }; };
    const baseSat = runS(def, P0, cS, null, { lag: 1, detail: true });
    const hold = holdSamplesOf(def, false, cS, baseSat);
    const satOrders = new Map<number, number>();
    for (const c of baseSat.entryCs) satOrders.set(c - 1, (satOrders.get(c - 1) ?? 0) + 1);
    const build = (P: P, o: { lag: number; replSat?: boolean; replCore?: boolean }): { res: { run: SimRun; moved: number[] }; sat: RebalRun; core: CoreRun } => {
      const sat = runS(def, P, cS, null, { lag: o.lag, detail: true, replace: o.replSat ? topRepl(baseSat, from) : undefined });
      const cx = o.replCore ? coreSlOf(1, coreReplSet(coreOf(2, undefined, 1).run)) : coreSlOf(o.lag);
      return { res: comb(cx.sl, slFromRun(sat)), sat, core: cx.run };
    };
    const base = build(P0, { lag: 1 });
    const merge = (b: ReturnType<typeof build>): SimRun => {
      const r: SimRun = { ...b.res.run };
      r.trades = [...b.sat.trades.map((t) => ({ ...t, vAtEntry: t.vAtEntry / (1 - wC) })), ...b.core.trades.map((t) => ({ ...t, vAtEntry: t.vAtEntry / wC }))];
      r.entryCs = [...b.sat.entryCs, ...b.core.entryCs]; r.haltSkip = b.sat.haltSkip + b.core.haltSkip; r.exitDefer = b.sat.exitDefer + b.core.exitDefer;
      return r;
    };
    const nbs: { label: string; run: () => SimRun }[] = def.nbs.map(([lb, ch]) => ({ label: lb, run: () => build({ ...P0, ...ch }, { lag: 1 }).res.run }));
    return {
      id, trial, title, defense: false, capFrac: def.wOf(P0), fDenominator: MODE === "vtest" ? VB_F_DENOMINATOR : MODE === "v2test" ? V2_F_DENOMINATOR : MODE === "v3test" ? V3_F_DENOMINATOR : MODE === "qtest" ? Q_F_DENOMINATOR : MODE === "htest" ? H_F_DENOMINATOR : MODE === "mtest" ? M_F_DENOMINATOR : MODE === "etest" ? E_F_DENOMINATOR : MODE === "stest" ? S_F_DENOMINATOR : MODE === "vbstest" ? VS_F_DENOMINATOR : MODE === "cmtest" ? CM_F_DENOMINATOR : MODE === "egtest" ? EG_F_DENOMINATOR : MODE === "rvtest" ? RV_F_DENOMINATOR : MODE === "dvtest" ? DV_F_DENOMINATOR : MODE === "imtest" ? IM_F_DENOMINATOR : MODE === "nstest" ? NS_F_DENOMINATOR : MODE === "mxtest" ? MX_F_DENOMINATOR : MODE === "axtest" || MODE === "r15test" || MODE === "r16test" || MODE === "r17test" || MODE === "r18test" || MODE === "r19test" ? AX_F_DENOMINATOR : B5_F_DENOMINATOR, ref: { id: "069500", run: bhAll },
      hRule: (full, rb) => { const a = hVs(full, rb); return { ok: a.ok, note: `[사전등록: 069500만 판정] 069500 ${f2(rb.cagr)} / ${f2(rb.mdd)} → ${a.ok ? "O" : "X"} (${a.text})` }; },
      run: (o) => (o.replace ? merge(build(P0, { lag: 1, replSat: true })) : merge(build(P0, { lag: o.lag }))),
      neighbors: nbs,
      random: (rng) => comb(coreSlOf(1).sl, slFromRun(randomS(def, P0, cS, null, rng, satOrders, hold))).run,
      reasons: ["순위 밖", "목표 0", "폐지", "폐지(전액 손실)"], label,
      extra: (run) => {
        gateNotes(id, trial, nbs.length);
        console.log(`${id} 게이트 E 해석(사전등록, DS8·DS9와 같음): 위성의 닫힌 거래 중 손익 상위 3개를 069500 수익률로 바꾼 위성 + 실제 코어를 같은 합성 규칙으로 돌린 연속 전체 CAGR ≥ 069500. 코어 상위 3개 대체는 보고만. F: 위성 무작위 대조를 실제 코어(고정)와 40:60 합성. G: 위성+코어 진입 합.`);
        reportCommon({ id, trial, cS, Wx, sleeveW: 1 - wC, contrib: baseSat.contrib, trades: [...baseSat.trades], open: baseSat.open, extraLines: (r) => ds6GateLine(id, Wx, r) }, run);
        const bb = base;
        console.log(`${id} 코어-위성 리밸 이동 금액 연 % ${f2(bb.res.moved.reduce((a, x) => a + x, 0) * 100 / Math.max((Date.parse(h.dataEnd) - Date.parse(from)) / 86_400_000 / 365.25, 1e-9))}, 위성 단독(같은 구간) CAGR/MDD ${cellS(slFromRun(baseSat), Wx.FULL)} | 코어 단독 ${cellS(sliceSl(coreOf(2, undefined, 1).sl, from), Wx.FULL)}`);
      },
    };
  };
  // =====================================================================================================================
  // 회차 15 틀 변경(queue-20261217.md): 하위 계좌 비중이 규칙에 따라 바뀌는 합성(combineV)과 그 후보 명세(mkFW). F의 무작위 위성도 같은 규칙으로 합성한다.
  // =====================================================================================================================
  /** decide(i): i일 종가 뒤(그날까지의 하위 계좌 수익만 보고) 다음 거래일에 맞출 목표 비중을 내거나 null(그대로). */
  type FwDecide = (i: number, parts: Sl[], isSig: boolean, wNow?: readonly number[]) => number[] | null;
  interface FwStat { wc: number[]; episodes: number; onDays: number; days: number }
  const newFwStat = (): FwStat => ({ wc: [], episodes: 0, onDays: 0, days: 0 });
  /** combineN과 같은 체결·비용 규칙(목표 금액을 다음 거래일 종가에 옮기고 이동 금액 × rate 비용), 목표 비중만 decide가 정한다. */
  const combineV = (parts: Sl[], w0: readonly number[], rate: number, sigDates: ReadonlySet<string>, decide: FwDecide): { run: SimRun; moved: number[]; wEnd: number[][] } => {
    const m = parts.length, n = parts[0].dates.length;
    for (const p of parts) if (p.dates.length !== n || p.dates.some((d, k) => d !== parts[0].dates[k])) throw new Error("하위 계좌 날짜 축이 다르다");
    const sleeve = [...w0], q: number[][] = [], zero = new Array<number>(m).fill(0);
    const ret: number[] = [], costFrac: number[] = [], nPos: number[] = [], inv: number[] = [], turn: { d: string; v: number }[] = [], wMax: number[] = [], moved: number[] = [], wEnd: number[][] = [];
    for (let i = 0; i < n; i++) {
      const Vprev = sleeve.reduce((a, x) => a + x, 0), wPrev = sleeve.map((x) => x / Vprev);
      for (let j = 0; j < m; j++) sleeve[j] *= 1 + parts[j].ret[i] / 100;
      let mv = 0, cs = 0;
      const pending = q.length > 0 ? (q.shift() as number[]) : zero;
      if (pending.some((x) => x !== 0)) {
        for (let j = 0; j < m; j++) { sleeve[j] += pending[j]; if (pending[j] > 0) mv += pending[j]; }
        cs = rate * mv;
        if (mv > 0) for (let j = 0; j < m; j++) if (pending[j] > 0) sleeve[j] -= (cs * pending[j]) / mv;
      }
      const V = sleeve.reduce((a, x) => a + x, 0), wc = sleeve.map((x) => x / V);
      ret.push((V / Vprev - 1) * 100); moved.push(mv / Vprev); wEnd.push(wc);
      costFrac.push(parts.reduce((a, p, j) => a + wPrev[j] * p.costFrac[i], 0) + cs / Vprev);
      nPos.push(parts.reduce((a, p) => a + p.nPos[i], 0));
      inv.push(parts.reduce((a, p, j) => a + wc[j] * p.inv[i], 0));
      turn.push({ d: parts[0].dates[i], v: parts.reduce((a, p, j) => a + wPrev[j] * p.turn[i], 0) + mv / Vprev });
      const wm = parts.map((p, j) => wPrev[j] * p.wMax[i]).filter(Number.isFinite);
      wMax.push(wm.length ? Math.max(...wm) : Number.NaN);
      const t = decide(i, parts, sigDates.has(parts[0].dates[i]), wc);
      q.push(t ? t.map((w, j) => w * V - sleeve[j]) : zero);
    }
    return { run: { dates: parts[0].dates, ret, costFrac, nPos, inv, turn, trades: [], entryCs: [], wMax, haltSkip: 0, exitDefer: 0 } as SimRun, moved, wEnd };
  };
  const sdOf2 = (x: number[]): number => { const mu = x.reduce((a, v) => a + v, 0) / x.length; return Math.sqrt(x.reduce((a, v) => a + (v - mu) ** 2, 0) / (x.length - 1)); };
  /** ① CRP1: 월말마다 직전 a거래일 σ로 코어 비중 = σ위성 ÷ (σ코어 + σ위성), [lo, hi]로 자름. 창 안 값이 모자라면 40%. */
  const crpDecide = (Q: CrpP, st: FwStat): FwDecide => (i, parts, isSig) => {
    if (!isSig) return null;
    let wc = R15_CORE_W;
    const k0 = i - Q.a + 1;
    if (k0 >= 0) {
      const xc: number[] = [], xs: number[] = [];
      for (let k = k0; k <= i; k++) if (Number.isFinite(parts[0].ret[k]) && Number.isFinite(parts[1].ret[k])) { xc.push(parts[0].ret[k]); xs.push(parts[1].ret[k]); }
      if (xc.length >= Q.a * CRP_MIN_FRAC) { const sc = sdOf2(xc), ss = sdOf2(xs); if (sc > 0 && ss > 0) wc = Math.min(Q.hi, Math.max(Q.lo, ss / (sc + ss))); }
    }
    st.wc.push(wc);
    return [wc, 1 - wc];
  };
  /** ③ SDL1: 위성 전략 자체 가치(하위 계좌 1의 누적)의 고점 대비 낙폭으로 위성 몫의 shift를 LV1(하위 계좌 2)로 옮기고 되돌림. 월말에는 현재 상태 비중으로 재조정. */
  const sdlDecide = (Q: SdlP, st: FwStat): FwDecide => {
    let nav = 1, peak = 1, on = false;
    return (i, parts, isSig) => {
      nav *= 1 + parts[1].ret[i] / 100; if (nav > peak) peak = nav;
      const dd = (nav / peak - 1) * 100;
      let ch = false;
      if (!on && dd <= -Q.on) { on = true; ch = true; st.episodes++; } else if (on && dd >= -Q.off) { on = false; ch = true; }
      st.days++; if (on) st.onDays++;
      if (!ch && !isSig) return null;
      const sw = (1 - R15_CORE_W) * Q.shift;
      return on ? [R15_CORE_W, 1 - R15_CORE_W - sw, sw] : [R15_CORE_W, 1 - R15_CORE_W, 0];
    };
  };
  /** 회차 15 후보 명세: 위성 = def(FIP1, 정의 그대로), 코어 = DS6 코어, 합성 = 규칙(Q). mkC와 같은 E·F·G·C 처리. */
  const mkFW = <Q,>(def: Strat<AxP>, satP0: AxP, id: string, trial: number, cS: number, Wx: Windows, title: string, sigSet: ReadonlySet<string>, rule: { P0: Q; nbs: [string, Partial<Q>][]; w0: number[]; withLV1: boolean; decide: (Q: Q, st: FwStat) => FwDecide; info: (st: FwStat) => string }): CandSpec => {
    const from = Wx.FULL.from;
    const coreSlOf = (lag: number, repl?: Set<string>): { run: CoreRun; sl: Sl } => { const x = coreOf(2, undefined, lag, { repl }); return { run: x.run, sl: sliceSl(x.sl, from) }; };
    const lvSl = (lag: number): Sl[] => (rule.withLV1 ? [sliceSl(lv1Of(lag).sl, from)] : []);
    const comb = (core: Sl, sat: Sl, lag: number, Q: Q, st: FwStat = newFwStat()) => combineV([core, sat, ...lvSl(lag)], rule.w0, CS_MOVE_COST, sigSet, rule.decide(Q, st));
    const baseSat = runS(def, satP0, cS, null, { lag: 1, detail: true });
    const hold = holdSamplesOf(def, false, cS, baseSat);
    const satOrders = new Map<number, number>();
    for (const c of baseSat.entryCs) satOrders.set(c - 1, (satOrders.get(c - 1) ?? 0) + 1);
    const build = (Q: Q, o: { lag: number; replSat?: boolean; replCore?: boolean }, st?: FwStat) => {
      const sat = runS(def, satP0, cS, null, { lag: o.lag, detail: true, replace: o.replSat ? topRepl(baseSat, from) : undefined });
      const cx = o.replCore ? coreSlOf(1, coreReplSet(coreOf(2, undefined, 1).run)) : coreSlOf(o.lag);
      return { res: comb(cx.sl, slFromRun(sat), o.lag, Q, st), sat, core: cx.run };
    };
    const merge = (b: ReturnType<typeof build>): SimRun => {
      const r: SimRun = { ...b.res.run };
      r.trades = [...b.sat.trades.map((t) => ({ ...t, vAtEntry: t.vAtEntry / (1 - R15_CORE_W) })), ...b.core.trades.map((t) => ({ ...t, vAtEntry: t.vAtEntry / R15_CORE_W }))];
      r.entryCs = [...b.sat.entryCs, ...b.core.entryCs]; r.haltSkip = b.sat.haltSkip + b.core.haltSkip; r.exitDefer = b.sat.exitDefer + b.core.exitDefer;
      return r;
    };
    const nbs: { label: string; run: () => SimRun }[] = rule.nbs.map(([lb, ch]) => ({ label: lb, run: () => build({ ...rule.P0, ...ch }, { lag: 1 }).res.run }));
    return {
      id, trial, title, defense: false, capFrac: def.wOf(satP0), fDenominator: AX_F_DENOMINATOR, ref: { id: "069500", run: bhAll },
      hRule: (full, rb) => { const a = hVs(full, rb); return { ok: a.ok, note: `[사전등록: 069500만 판정] 069500 ${f2(rb.cagr)} / ${f2(rb.mdd)} → ${a.ok ? "O" : "X"} (${a.text})` }; },
      run: (o) => (o.replace ? merge(build(rule.P0, { lag: 1, replSat: true })) : merge(build(rule.P0, { lag: o.lag }))),
      neighbors: nbs,
      random: (rng) => comb(coreSlOf(1).sl, slFromRun(randomS(def, satP0, cS, null, rng, satOrders, hold)), 1, rule.P0).run,
      reasons: ["순위 밖", "목표 0", "폐지", "폐지(전액 손실)"], label,
      extra: (run) => {
        gateNotes(id, trial, nbs.length);
        console.log(`${id} 게이트 해석(사전등록 queue-20261217.md): 위성 = FIP1 정의 그대로, 코어 = DS6 코어. E: 위성 닫힌 거래 손익 상위 3개를 069500 수익률로 바꾼 위성 + 실제 코어를 같은 규칙으로 합성. F: 위성 무작위 대조를 실제 코어와 **같은 규칙**으로 합성. C: 하위 계좌 체결 +1거래일(규칙의 목표 비중 이동 자체는 지연하지 않음 — DS7~DS9와 같음).`);
        reportCommon({ id, trial, cS, Wx, sleeveW: 1 - R15_CORE_W, contrib: baseSat.contrib, trades: [...baseSat.trades], open: baseSat.open, extraLines: (r) => ds6GateLine(id, Wx, r) }, run);
        const st = newFwStat(), bb = build(rule.P0, { lag: 1 }, st);
        console.log(`[R15-I] ${id} 규칙 정보: ${rule.info(st)} | 하위 계좌 이동 금액 연 % ${f2(bb.res.moved.reduce((a, x) => a + x, 0) * 100 / Math.max((Date.parse(h.dataEnd) - Date.parse(from)) / 86_400_000 / 365.25, 1e-9))}`);
      },
    };
  };
  /** ② WKS1: FIP1 신호를 매주 마지막 거래일(+ 월말)에 갱신. 주중 신호일엔 유지 범위(keep위) 안 보유 종목은 비중 그대로(−1 유지 표지), 새 종목만 1/n로 산다. 월말엔 n종목 동일 비중 재조정. */
  const weekEnds = (() => { const out: number[] = []; const wk = (d: string): number => Math.floor((Date.parse(d) / 86_400_000 + 3) / 7); for (let k = 0; k < CAL.length; k++) if (k === CAL.length - 1 || wk(CAL[k + 1]) !== wk(CAL[k])) out.push(k); return out; })();
  const mkWKS = (fip: AxHyp): Strat<WksP> => {
    const base = mkAX(fip, "WKS1-base", fip.P0, []), first = monthEndIdx.find((x) => x >= 253 && CAL[x] >= fip.startSignal) as number;
    const meS = new Set(monthEndIdx);
    const days = [...new Set([...monthEndIdx, ...weekEnds])].filter((c) => c >= first).sort((a, b) => a - b);
    const order = (c: number): string[] => axList(fip, c, fip.P0).map((x) => x.code);
    return {
      id: "WKS1", P0: WKS_P0, nbs: WKS_NB, signalDays: days, isSwap: () => true,
      targets: (c, held, P, m) => { const sel = pickKeep(order(c), held, P.n, P.keep); return meS.has(c) ? equalW(sel, 1 / P.n, m) : new Map(sel.map((code) => [code, held.has(code) ? -1 : (1 / P.n) * m] as [string, number])); },
      pool: (c) => order(c), slip: base.slip, vanish: base.vanish, vanishLoss: base.vanishLoss, wOf: (P) => 1 / P.n,
    };
  };
  // ---- 회차 16 틀 변경 2차(queue-20261218.md) ----
  /** ① RBB1: 매일 종가 코어 비중이 40%에서 band 넘게 벗어나면 다음 거래일 40:60으로(월말 강제 재조정 없음). */
  const rbbDecide = (Q: RbbP, st: FwStat): FwDecide => (_i, _parts, _isSig, wNow) => {
    st.days++;
    if (!wNow || Math.abs(wNow[0] - R15_CORE_W) <= Q.band) return null;
    st.episodes++;
    return [R15_CORE_W, 1 - R15_CORE_W];
  };
  /** ② STG1: 위성을 k묶음으로 나눠 묶음 j는 매월 d_{L-1-floor(j·L/k)}에 다시 고름. 상태는 실행마다 새로(신호일이 되돌아가면 초기화). */
  const mkSTG = (fip: AxHyp, P0: StgP = STG_P0): Strat<StgP> => {
    const base = mkAX(fip, "STG1-base", fip.P0, []), first = monthEndIdx.find((x) => x >= 253 && CAL[x] >= fip.startSignal) as number;
    const byMonth = new Map<string, number[]>();
    for (let k = 0; k < CAL.length; k++) { const m = CAL[k].slice(0, 7), a = byMonth.get(m) ?? []; a.push(k); byMonth.set(m, a); }
    const trancheDays = (K: number): Map<number, number[]> => { const out = new Map<number, number[]>(); for (const days of byMonth.values()) { const L = days.length; for (let j = 0; j < K; j++) { const c = days[L - 1 - Math.floor((j * L) / K)]; if (c < first) continue; const a = out.get(c) ?? []; a.push(j); out.set(c, a); } } out.set(first, Array.from({ length: K }, (_, j) => j)); return out; };
    const tdMemo = new Map<number, Map<number, number[]>>();
    const td = (K: number): Map<number, number[]> => { let v = tdMemo.get(K); if (!v) { v = trancheDays(K); tdMemo.set(K, v); } return v; };
    let lastC = -1, mem: string[][] = [];
    const order = (c: number): string[] => axList(fip, c, fip.P0).map((x) => x.code);
    return {
      id: "STG1", P0, nbs: STG_NB, signalDays: [...new Set([2, 3, 4, P0.k].flatMap((K) => [...td(K).keys()]))].sort((a, b) => a - b), isSwap: () => true,
      targets: (c, _held, P, m) => {
        if (c <= lastC || c === first) mem = Array.from({ length: P.k }, () => []);
        lastC = c;
        const js = td(P.k).get(c);
        if (!js) return new Map([..._held].map((code) => [code, -1] as [string, number])); // 이 k의 묶음 날이 아니면 거래 없음(유지 표지)
        const ord = order(c);
        // 묶음의 "이전 구성"은 실제로 들고 있는 종목 기준(거래정지로 못 산 종목 제외), 어느 묶음에도 없는 보유 종목(청산 순연 등)은 이번에 갱신하는 묶음에 넣어 FIP1과 같은 유지 규칙을 따른다(사전 점검 3 결함 수정).
        const orphans = [..._held].filter((code) => !mem.some((g) => g.includes(code)));
        for (const j of js) mem[j] = pickKeep(ord, new Set([...mem[j].filter((code) => _held.has(code)), ...orphans]), P.n, P.keep);
        const w = new Map<string, number>();
        for (const g of mem) for (const code of g) w.set(code, (w.get(code) ?? 0) + (1 / P.k) * (1 / P.n) * m);
        return w;
      },
      pool: (c) => order(c), slip: base.slip, vanish: base.vanish, vanishLoss: base.vanishLoss, wOf: (P) => 1 / P.n,
    };
  };
  /** ③ OVX1: FIP1 순위표에서 신호일 K200P 시총 상위 m종목을 뺀 뒤 FIP1C와 같은 선정(상위 n, 유지 keepRank). */
  const mkOVX = (fip: AxHyp): Strat<OvxP> => {
    const base = mkAX(fip, "OVX1-base", fip.P0, []);
    const order = (c: number, m: number): string[] => { const ex = new Set(rank200(c).list.slice(0, m).map((s) => s.code)); return axList(fip, c, fip.P0).map((x) => x.code).filter((code) => !ex.has(code)); };
    return {
      id: "OVX1", P0: OVX_P0, nbs: OVX_NB, signalDays: base.signalDays, isSwap: () => true,
      targets: (c, held, P, m) => equalW(pickKeep(order(c, P.m), held, P.n, P.keepRank), 1 / P.n, m),
      pool: (c, P) => order(c, P.m), slip: base.slip, vanish: base.vanish, vanishLoss: base.vanishLoss, wOf: (P) => 1 / P.n,
    };
  };
  const r16Specs = (trialOf: (id: string) => number) => {
    const fip = AX2_HYPS.FIP1, sat = mkAX(fip, "FIP1", fip.P0, []), cS = startOf(sat, false), Wx = axWindows(cS), sigSet = new Set(monthEndIdx.filter((c) => c > cS).map((c) => CAL[c]));
    const specs: Record<string, () => CandSpec> = {
      RBB1: () => mkFW<RbbP>(sat, fip.P0, "RBB1", trialOf("RBB1"), cS, Wx, "RBB1: DS6 코어 + FIP1 위성, 코어 비중이 40%에서 ±8%p 넘게 벗어날 때만 다음 거래일에 40:60으로(월말 강제 재조정 없음)", new Set<string>(), { P0: RBB_P0, nbs: RBB_NB, w0: [R15_CORE_W, 1 - R15_CORE_W], withLV1: false, decide: rbbDecide, info: (st) => `이탈 폭 재조정 ${st.episodes}회(${st.days}거래일, 연 ${f2(st.episodes / Math.max(1e-9, st.days / 252))}회)` }),
      STG1: () => mkC(mkSTG(fip), "STG1", trialOf("STG1"), cS, Wx, "STG1: DS6 코어 40% + FIP1 위성 60%(세 묶음, 각 묶음 매월 다른 날에 30종목·유지 60), 코어-위성 월 리밸", sigSet),
      OVX1: () => mkC(mkOVX(fip), "OVX1", trialOf("OVX1"), cS, Wx, "OVX1: DS6 코어 40% + FIP1 위성 60%(신호일 시총 상위 2종목 제외), 코어-위성 월 리밸", sigSet),
    };
    return { fip, sat, cS, Wx, sigSet, specs };
  };
  // ---- 회차 17 유니버스 변경(queue-20261219.md): K200P 밖 중형주군 = 코스피 시총 201~400위 ∪ 코스닥 시총 상위 100(월말 시장 구분 PIT, 제외 규칙 같음), 거래대금 하한 ----
  /** 신호일 c의 직전 20행 평균 거래대금(원, 거래대금 0이면 종가×거래량 대체 — lib/pitUniverse.ts 규칙, K200P 자격과 같은 값). 행 부족 NaN. */
  const tvAvg20 = (s: S, c: number): number => { const i = s.idx.get(CAL[c]); return i === undefined ? Number.NaN : s.avgTvRow[i]; };
  const midMemo = new Map<string, { list: S[]; rank: Map<string, number> }>();
  /** kind: "KSP"(코스피 201~400) · "KSQ"(코스닥 상위 100) · "MID"(둘의 합). liq = 직전 20행 평균 거래대금 하한(원, 0이면 하한 없음). 시총 큰 순 정렬. */
  const midUniv = (c: number, kind: "KSP" | "KSQ" | "MID", liq: number): { list: S[]; rank: Map<string, number> } => {
    const key = `${kind}|${c}|${liq}`, hit = midMemo.get(key);
    if (hit) return hit;
    const d = CAL[c], m = membAt(d), ksp: { s: S; mc: number }[] = [], ksq: { s: S; mc: number }[] = [];
    if (m) for (const st of h.stocks) { const i = st.idx.get(d); if (i === undefined || excluded.has(st.code)) continue; const mk = m.get(st.code); if (mk === "KOSPI") ksp.push({ s: st, mc: st.mcapRow[i] }); else if (mk === "KOSDAQ") ksq.push({ s: st, mc: st.mcapRow[i] }); }
    const by = (a: { s: S; mc: number }, b: { s: S; mc: number }): number => b.mc - a.mc || (a.s.code < b.s.code ? -1 : 1);
    ksp.sort(by); ksq.sort(by);
    const pick = [...(kind !== "KSQ" ? ksp.slice(R17_KSP_FROM_RANK, R17_KSP_TO_RANK) : []), ...(kind !== "KSP" ? ksq.slice(0, R17_KSQ_TOP) : [])].filter((x) => liq <= 0 || tvAvg20(x.s, c) >= liq).sort(by).map((x) => x.s);
    const v = { list: pick, rank: new Map(pick.map((st, k) => [st.code, k + 1])) };
    midMemo.set(key, v);
    return v;
  };
  /** 중형주군 순위표(axList와 같은 정렬·보완 규칙, 유니버스만 midUniv(MID, 거래대금 하한)). */
  const axListU = (hy: AxHyp, c: number, P: AxP): { code: string; x: number }[] => {
    const PP = axEff(hy, c, P);
    const key = `U|${hy.id}|${c}|${PP.a}|${PP.minA}|${PP.b}|${PP.minB}`, hit = axMemo.get(key);
    if (hit) return hit;
    const rk = midUniv(c, "MID", R17_LIQ_WON), e: { code: string; x: number; r: number }[] = [], asc = hy.asc;
    for (const st of rk.list) { const x = axScore(hy, st, c, PP); if (Number.isFinite(x)) e.push({ code: st.code, x, r: rk.rank.get(st.code) as number }); }
    e.sort(asc ? (a, b) => a.x - b.x || a.r - b.r : (a, b) => b.x - a.x || a.r - b.r);
    let out = e.map(({ code, x }) => ({ code, x }));
    if (out.length < P.n && (PP.a !== hy.P0.a || PP.minA !== hy.P0.minA || PP.b !== hy.P0.b || PP.minB !== hy.P0.minB)) out = axListU(hy, c, { ...P, a: hy.P0.a, minA: hy.P0.minA, b: hy.P0.b, minB: hy.P0.minB });
    axMemo.set(key, out);
    return out;
  };
  /** mkAX와 같은 선정(상위 n 동일 비중, keepRank 유지), 순위표만 중형주군. 슬리피지 규칙 그대로(K200P 밖 = 0.2%). */
  const mkAXU = (hy: AxHyp, id: string): Strat<AxP> => {
    const base = mkAX(hy, `${id}-base`, hy.P0, hy.nbs);
    return { ...base, id, targets: (c, held, P, m) => equalW(pickKeep(axListU(hy, c, P).map((x) => x.code), held, P.n, P.keepRank), 1 / P.n, m), pool: (c, P) => axListU(hy, c, P).map((x) => x.code) };
  };
  /** SLM1: 월말마다 직전 a거래일 위성 누적 − 코어 누적 > 0이면 코어 lo, 아니면 hi(창 부족이면 40%). */
  const slmDecide = (Q: SlmP, st: FwStat): FwDecide => (i, parts, isSig) => {
    if (!isSig) return null;
    let wc = R15_CORE_W;
    const k0 = i - Q.a + 1;
    if (k0 >= 0) { let rc = 1, rs = 1; for (let k = k0; k <= i; k++) { if (Number.isFinite(parts[0].ret[k])) rc *= 1 + parts[0].ret[k] / 100; if (Number.isFinite(parts[1].ret[k])) rs *= 1 + parts[1].ret[k] / 100; } wc = rs - rc > 0 ? Q.lo : Q.hi; }
    st.wc.push(wc);
    return [wc, 1 - wc];
  };
  /** 회차 17 후보 명세(queue-20261219.md). 유니버스 6가설은 신호별 사전등록 시작일(= K200P 판본과 같은 시작일), SLM1·OPN1은 FIP1C 시작일. */
  const r17Specs = (trialOf: (id: string) => number) => {
    const fip = AX2_HYPS.FIP1, sat = mkAX(fip, "FIP1", fip.P0, []), cS = startOf(sat, false), Wx = axWindows(cS), sigSet = new Set(monthEndIdx.filter((c) => c > cS).map((c) => CAL[c]));
    const avgArr = (a: number[]): number => (a.length ? a.reduce((u, v) => u + v, 0) / a.length : Number.NaN);
    const uni = new Map<string, { hy: AxHyp; def: Strat<AxP>; cS: number; Wx: Windows; sigSet: Set<string> }>();
    for (const sid of R17_UNIV_SIGNALS) { const hy = r13Hy(sid), def = mkAXU(hy, `${sid}M`), c0 = startOf(def, false); uni.set(`${sid}M`, { hy, def, cS: c0, Wx: axWindows(c0), sigSet: new Set(monthEndIdx.filter((c) => c > c0).map((c) => CAL[c])) }); }
    const specs: Record<string, () => CandSpec> = {};
    for (const [id, u] of uni) specs[id] = () => mkC(u.def, id, trialOf(id), u.cS, u.Wx, `${id}: DS6 코어 40% + 위성 60% = ${u.hy.id} 신호를 K200P 밖 중형주군(코스피 시총 201~400위 ∪ 코스닥 시총 상위 100, 월말 시장 구분 PIT, 직전 20행 평균 거래대금 ≥ 5억)에서 상위 30 동일 비중·유지 60, 월 리밸`, u.sigSet);
    specs.SLM1 = () => mkFW<SlmP>(sat, fip.P0, "SLM1", trialOf("SLM1"), cS, Wx, "SLM1: DS6 코어 + FIP1 위성, 월말마다 직전 126거래일 위성 누적 − 코어 누적 > 0이면 코어 30%, 아니면 50%(다음 거래일 이동)", sigSet, { P0: SLM_P0, nbs: SLM_NB, w0: [R15_CORE_W, 1 - R15_CORE_W], withLV1: false, decide: slmDecide, info: (st) => `코어 비중 월말 ${st.wc.length}회: 30% ${st.wc.filter((x) => x === SLM_P0.lo).length}회 · 50% ${st.wc.filter((x) => x === SLM_P0.hi).length}회 · 40%(창 부족) ${st.wc.filter((x) => x === R15_CORE_W).length}회, 평균 ${f2(avgArr(st.wc) * 100)}%` });
    specs.OPN1 = () => mkC({ ...mkAX(fip, "OPN1", fip.P0, fip.nbs), atOpen: true }, "OPN1", trialOf("OPN1"), cS, Wx, "OPN1: DS6 코어 40% + FIP1 위성 60%(FIP1C와 같은 신호, 위성 체결만 다음 거래일 시가), 코어-위성 월 리밸", sigSet);
    return { fip, sat, cS, Wx, sigSet, specs, uni };
  };
  // ---- 멈춤 조건 ⓒ(2026-12-10 변경, PROTOCOL §6-4): 위성끼리의 일간 상관 ----
  /** 같은 시작 c0의 기존 후보 위성: FIP1(FIP1C 위성)·RM1S(RM1SC 위성)·DS13L 위성 합성(RM1 + LV1 50:50, DS13L과 같은 월말 재조정·이동 비용). */
  const satRefs = (c0: number, W2: Windows): { nm: string; run: { dates: string[]; ret: number[] } }[] => {
    const fip = AX2_HYPS.FIP1, fs = runS(mkAX(fip, "FIP1", fip.P0, []), fip.P0, c0, null, { lag: 1, detail: true });
    const rm = rm1scOf(c0, W2), d13 = d13Of("LV1", c0, W2);
    const d13sat = combineN([slFromRun(d13.base.rm as RebalRun), sliceSl(lv1Of(1).sl, W2.FULL.from)], [0.5, 0.5], CS_MOVE_COST, d13.sigSet).run;
    return [{ nm: "FIP1", run: fs }, { nm: "RM1S", run: rm.sat }, { nm: "DS13L위성", run: d13sat }];
  };
  /** 두 일간 수익 계열의 상관(from 이후 공통 날짜). */
  const corrRuns = (a: { dates: string[]; ret: number[] }, b: { dates: string[]; ret: number[] }, from: string): { r: number; n: number } => {
    const mb = new Map(b.dates.map((d, i) => [d, b.ret[i]])), xs: number[] = [], ys: number[] = [];
    a.dates.forEach((d, i) => { const y = mb.get(d); if (d >= from && y !== undefined && Number.isFinite(y) && Number.isFinite(a.ret[i])) { xs.push(a.ret[i]); ys.push(y); } });
    const mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
    return { r: sxy / Math.sqrt(sxx * syy), n: xs.length };
  };
  const satCorrLine = (id: string, sat: { dates: string[]; ret: number[] }, refs: { nm: string; run: { dates: string[]; ret: number[] } }[], from: string): { line: string; ok: boolean } => {
    const cs = refs.map((x) => ({ nm: x.nm, ...corrRuns(sat, x.run, from) })), ok = cs.every((x) => x.r < 0.9);
    return { line: `[H2-SAT] ${id} 위성 일간 상관(멈춤 조건 ⓒ, 2026-12-10 기준): ${cs.map((x) => `${x.nm} ${f2(x.r)}`).join(" | ")} (공통 ${cs[0]?.n ?? 0}일) → ⓒ ${ok ? "충족(모두 0.90 미만)" : "미충족"}`, ok };
  };
  /** 회차 15 세 후보 명세(같은 시작일 = FIP1C, queue-20261217.md). */
  const r15Specs = (trialOf: (id: string) => number) => {
    const fip = AX2_HYPS.FIP1, sat = mkAX(fip, "FIP1", fip.P0, []), cS = startOf(sat, false), Wx = axWindows(cS), sigSet = new Set(monthEndIdx.filter((c) => c > cS).map((c) => CAL[c]));
    const avgArr = (a: number[]): number => (a.length ? a.reduce((u, v) => u + v, 0) / a.length : Number.NaN);
    const specs: Record<string, () => CandSpec> = {
      CRP1: () => mkFW<CrpP>(sat, fip.P0, "CRP1", trialOf("CRP1"), cS, Wx, "CRP1: DS6 코어 + FIP1 위성, 코어 비중 = 직전 60거래일 σ위성 ÷ (σ코어 + σ위성), 25~55%로 자름, 월말 결정·다음 거래일 이동", sigSet, { P0: CRP_P0, nbs: CRP_NB, w0: [R15_CORE_W, 1 - R15_CORE_W], withLV1: false, decide: crpDecide, info: (st) => `코어 비중 월말 ${st.wc.length}회: 평균 ${f2(avgArr(st.wc) * 100)}% · 최소 ${f2(Math.min(...st.wc) * 100)}% · 최대 ${f2(Math.max(...st.wc) * 100)}% · 하한 ${f2((st.wc.filter((x) => x <= CRP_P0.lo + 1e-12).length / Math.max(1, st.wc.length)) * 100)}%·상한 ${f2((st.wc.filter((x) => x >= CRP_P0.hi - 1e-12).length / Math.max(1, st.wc.length)) * 100)}%의 달에서 막힘` }),
      WKS1: () => mkC(mkWKS(fip), "WKS1", trialOf("WKS1"), cS, Wx, "WKS1: DS6 코어 40% + FIP1 위성 60%(매주 갱신, 30종목, 90위 밖에서만 매도, 주중엔 비중 재조정 없음, 월말 동일 비중), 코어-위성 월 리밸", sigSet),
      SDL1: () => mkFW<SdlP>(sat, fip.P0, "SDL1", trialOf("SDL1"), cS, Wx, "SDL1: DS6 코어 40% + FIP1 위성 60%, 위성 자체 낙폭 −15% 이하면 위성 몫 절반을 LV1로, −5% 이내 회복이면 되돌림", sigSet, { P0: SDL_P0, nbs: SDL_NB, w0: [R15_CORE_W, 1 - R15_CORE_W, 0], withLV1: true, decide: sdlDecide, info: (st) => `LV1 전환(낙폭 −${SDL_P0.on}% 진입) ${st.episodes}회 · 전환 상태 ${st.onDays}일(전체 ${st.days}일의 ${f2((st.onDays / Math.max(1, st.days)) * 100)}%)` }),
    };
    return { fip, sat, cS, Wx, sigSet, specs };
  };
  const cellS = (s: Sl, w: Win): string => { const x = h.st({ dates: s.dates, ret: s.ret }, w); return `${f2(x.cagr)} / ${f2(x.mdd)}`; };

  // =====================================================================================================================
  // DS13: 코어 40% + 모멘텀 위성(RM1) 30% + 저위험 위성(MV1 또는 LV1) 30%, 하위 계좌 간 월 1회 재조정
  // =====================================================================================================================
  /** 신호일마다 목표 비중표를 실제 보유 경로(이전 목표 = 보유)로 이어 만든다(보고용 근사). */
  const pathTgG = <P,>(def: Strat<P>, c0: number): { c: number; t: Map<string, number> }[] => {
    const out: { c: number; t: Map<string, number> }[] = [];
    let held: ReadonlySet<string> = new Set();
    for (const c of sigDays(def, false).filter((x) => x >= c0)) { const t = def.targets(c, held, def.P0, 1, true); out.push({ c, t }); held = new Set(t.keys()); }
    return out;
  };
  /** 구간 내 복리 수익률 %와 고점일·저점일. */
  const winStat = (r: { dates: string[]; ret: number[] }, a: string, b: string): { tot: number; mdd: number; peak: string; trough: string } => {
    let v = 1, pk = 1, pkD = a, mdd = 0, mp = a, mt = a, any = false;
    for (let i = 0; i < r.dates.length; i++) {
      const d = r.dates[i];
      if (d < a || d > b) continue;
      if (!any) { any = true; pkD = d; mp = d; mt = d; }
      v *= 1 + r.ret[i] / 100;
      if (v > pk) { pk = v; pkD = d; }
      const dd = 1 - v / pk;
      if (dd > mdd) { mdd = dd; mp = pkD; mt = d; }
    }
    return { tot: (v - 1) * 100, mdd: mdd * 100, peak: mp, trough: mt };
  };
  const win2Detail = (runs: { name: string; run: { dates: string[]; ret: number[] } }[]): void => {
    const { from: wa, to: wb } = DS13_WIN2;
    console.log(`\n=== 구간 2 상세(${wa}~${wb}): 연도별 수익률 % (2017은 ${wa}부터)와 이 구간의 최대 낙폭(고점일 → 저점일) ===`);
    console.log(`| 연도 | ${runs.map((x) => x.name).join(" | ")} |\n|---|${runs.map(() => "---").join("|")}|`);
    for (let y = 2017; y <= 2021; y++) console.log(`| ${y} | ${runs.map((x) => f2(winStat(x.run, y === 2017 ? wa : `${y}-01-01`, y === 2021 ? wb : `${y}-12-31`).tot)).join(" | ")} |`);
    console.log(`| 구간 전체 복리 | ${runs.map((x) => f2(winStat(x.run, wa, wb).tot)).join(" | ")} |`);
    console.log(`| 구간 MDD % (고점일 → 저점일) | ${runs.map((x) => { const w = winStat(x.run, wa, wb); return `${f2(w.mdd)} (${w.peak} → ${w.trough})`; }).join(" | ")} |`);
  };
  const D13_KIND_LABEL = { MV1: "MV1(최소분산)", LV1: "LV1(DS6 위성)" } as const;
  const d13Handles = new Map<string, ReturnType<typeof d13Of>>();
  const mkD13 = (id: string, trial: number, kind: "MV1" | "LV1", cS: number, Wx: Windows, title: string): CandSpec => {
    const d = d13Of(kind, cS, Wx), { from, W0, rmP0, sigSet } = d;
    d13Handles.set(id, d);
    const baseRm = d.base.rm, baseLow = d.base.low;
    if (baseRm.dates[0] !== from || d.base.res.run.dates[0] !== from) throw new Error(`${id}: 하위 계좌 시작일이 ${from}과 다르다`);
    const rmHold = holdSamplesOf(RM1, false, cS, baseRm), rmOrders = new Map<number, number>();
    for (const c of baseRm.entryCs) rmOrders.set(c - 1, (rmOrders.get(c - 1) ?? 0) + 1);
    const lowHold = kind === "MV1" ? holdSamplesOf(MV1, false, cS, baseLow as RebalRun) : [], lowOrders = new Map<number, number>();
    for (const c of baseLow.entryCs) lowOrders.set(c - 1, (lowOrders.get(c - 1) ?? 0) + 1);
    const coreFixed = d.coreSlOf(1).sl;
    const topRepl2 = (): { rm: Set<string>; low: Set<string> } => {
      const arr: { sl: "rm" | "low"; key: string; pnl: number }[] = [];
      for (const t of baseRm.trades) if (CAL[t.exitC] >= from) arr.push({ sl: "rm", key: `${t.code}|${t.entryC}`, pnl: pnlS(t) * W0[1] });
      for (const t of baseLow.trades) if (CAL[t.exitC] >= from) arr.push({ sl: "low", key: `${t.code}|${t.entryC}`, pnl: pnlS(t) * W0[2] });
      arr.sort((a, b) => b.pnl - a.pnl);
      const top = arr.slice(0, F_E_TOP_TRADES);
      return { rm: new Set(top.filter((x) => x.sl === "rm").map((x) => x.key)), low: new Set(top.filter((x) => x.sl === "low").map((x) => x.key)) };
    };
    const nbs: { label: string; run: () => SimRun }[] = [
      ...DS13_NB_W.map(([lb, w]) => ({ label: lb, run: () => d.build({ w, lag: 1 }).res.run })),
      ...DS13_NB_RM_N.map((n) => ({ label: `RM1 종목 수 ${n}`, run: () => d.build({ rmP: { ...rmP0, n }, lag: 1 }).res.run })),
    ];
    let kLv = 0;
    return {
      id, trial, title, defense: false, capFrac: 0.015, fDenominator: MODE === "vtest" ? VB_F_DENOMINATOR : MODE === "v2test" ? V2_F_DENOMINATOR : MODE === "v3test" ? V3_F_DENOMINATOR : MODE === "qtest" ? Q_F_DENOMINATOR : MODE === "htest" ? H_F_DENOMINATOR : MODE === "mtest" ? M_F_DENOMINATOR : MODE === "etest" ? E_F_DENOMINATOR : MODE === "stest" ? S_F_DENOMINATOR : MODE === "vbstest" ? VS_F_DENOMINATOR : MODE === "cmtest" ? CM_F_DENOMINATOR : MODE === "egtest" ? EG_F_DENOMINATOR : MODE === "rvtest" ? RV_F_DENOMINATOR : MODE === "dvtest" ? DV_F_DENOMINATOR : MODE === "imtest" ? IM_F_DENOMINATOR : MODE === "nstest" ? NS_F_DENOMINATOR : MODE === "mxtest" ? MX_F_DENOMINATOR : MODE === "axtest" || MODE === "r15test" || MODE === "r16test" || MODE === "r17test" || MODE === "r18test" || MODE === "r19test" ? AX_F_DENOMINATOR : B5_F_DENOMINATOR, ref: { id: "069500", run: bhAll },
      hRule: (full, rb) => { const a = hVs(full, rb); return { ok: a.ok, note: `[사전등록: 069500만 판정] 069500 ${f2(rb.cagr)} / ${f2(rb.mdd)} → ${a.ok ? "O" : "X"} (${a.text})` }; },
      run: (o) => (o.replace ? d.merge(d.build({ lag: 1, repl: topRepl2() })) : d.merge(d.build({ lag: o.lag }))),
      neighbors: nbs,
      random: (rng) => {
        const rmR = randomS(RM1, rmP0, cS, null, rng, rmOrders, rmHold);
        let lowSl: Sl;
        if (kind === "MV1") lowSl = slFromRun(randomS(MV1, MV1.P0, cS, null, rng, lowOrders, lowHold));
        else { const dr = randOf(undefined), x = dr[kLv++ % dr.length]; lowSl = sliceSl({ ...zeroSl, ret: Array.from(x.full.subarray(x.k0)) }, from); }
        return combineN([coreFixed, slFromRun(rmR), lowSl], W0, CS_MOVE_COST, sigSet).run;
      },
      reasons: ["순위 밖", "목표 0", "폐지", "폐지(전액 손실)"], label,
      extra: (run) => {
        gateNotes(id, trial, nbs.length);
        console.log(`${id} 게이트 E 해석(사전등록): 두 위성(모멘텀 + 저위험)의 닫힌 거래 중 계좌 기준 손익 상위 3개를 069500 수익률로 바꾸고 코어는 실제 그대로 돌린 연속 전체 CAGR ≥ 069500(출력의 상위 거래 목록은 코어 포함 참고용). F: 위성별 무작위 대조(모멘텀: RM1 무작위, 저위험: ${kind === "MV1" ? "MV1 무작위" : "LV1 기존 무작위 같은 번호 표본"})를 실제 코어와 40/30/30으로 합성, 시드 20261022 1,000회, 백분위 ≥ 95. G: 코어 + 두 위성 진입 합.`);
        const b = d.base, contrib = new Map<string, { pct: number; days: number }>();
        for (const [code, v] of baseRm.contrib) contrib.set(code, { pct: v.pct * W0[1], days: v.days });
        if (kind === "MV1") for (const [code, v] of (baseLow as RebalRun).contrib) { const o = contrib.get(code); contrib.set(code, { pct: (o?.pct ?? 0) + v.pct * W0[2], days: (o?.days ?? 0) + v.days }); }
        reportCommon({ id, trial, cS, Wx, sleeveW: 1, contrib, trades: [...baseRm.trades, ...baseLow.trades], open: [...baseRm.open, ...((baseLow as RebalRun).open ?? [])], extraLines: (r) => ds6GateLine(id, Wx, r) }, run);
        // 손익 분해(하위 계좌 비중 × 일별 수익률 단순 합 %p), 재조정 이동·비용
        const names = ["코어(DS6 코어)", "모멘텀 위성(RM1)", `저위험 위성(${D13_KIND_LABEL[kind]})`];
        const win = (a: string, z: string): number[] => names.map((_, j) => b.res.run.dates.reduce((acc, dd, i) => (dd >= a && dd <= z ? acc + b.res.contribDaily[j][i] : acc), 0));
        const yrs = Math.max((Date.parse(h.dataEnd) - Date.parse(from)) / 86_400_000 / 365.25, 1e-9);
        const fullC = win(from, h.dataEnd), w2C = win(DS13_WIN2.from, DS13_WIN2.to), totC = fullC.reduce((x, y) => x + y, 0), totW2 = w2C.reduce((x, y) => x + y, 0);
        console.log(`\n${id} 손익 분해(하위 계좌 비중 × 일별 수익률의 단순 합 %p; 비용은 각 하위 계좌 수익률에 이미 반영, 재조정 비용 별도)`);
        console.log("| 하위 계좌 | 연속 전체 기여 %p (비중) | 구간 2 기여 %p | 평균 비중(종가, 이동 후) % | 단독(같은 구간) CAGR / MDD |\n|---|---|---|---|---|");
        names.forEach((nm, j) => console.log(`| ${nm} | ${f2(fullC[j])} (${f2(totC ? (fullC[j] / totC) * 100 : 0)}%) | ${f2(w2C[j])} (${f2(totW2 ? (w2C[j] / totW2) * 100 : 0)}%) | ${f2(avg(b.res.wEnd.map((w) => w[j])) * 100)} | ${cellS(b.sls[j], Wx.FULL)} |`));
        console.log(`재조정(월 1회) 이동 금액 연 ${f2(b.res.moved.reduce((x, y) => x + y, 0) * 100 / yrs)}%(계좌 대비), 이동 비용 합계 ${f2(b.res.cost.reduce((x, y) => x + y, 0) * 100)}%p(연 ${f2(b.res.cost.reduce((x, y) => x + y, 0) * 100 / yrs)}%p) | 하위 계좌 비중이 목표에서 벗어난 정도(종가 기준 최대 이탈 %p): ${names.map((nm, j) => `${nm.split("(")[0]} ${f2(Math.max(...b.res.wEnd.map((w) => Math.abs(w[j] - W0[j]))) * 100)}`).join(", ")}`);
        // 삼성전자·SK하이닉스 평균 비중(코어 + 위성 합산, 월말 신호일 목표 기준 근사)
        const ptRm = pathTgG(RM1, cS), ptMv = kind === "MV1" ? pathTgG(MV1, cS) : [];
        const lowSl = b.sls[2], lv = baseLow;
        for (const code of DS13_WATCH) {
          let sc = 0, sr = 0, sl2 = 0, nSig = 0;
          for (let jj = 0; jj < ptRm.length; jj++) {
            const c = ptRm[jj].c; nSig++;
            const ev = [...b.core.events].filter((e) => e.c <= c + 1).pop(), wCore = ev ? (ev.w[ev.set.indexOf(code)] ?? 0) : 0;
            sc += wCore; sr += ptRm[jj].t.get(code) ?? 0;
            if (kind === "MV1") sl2 += ptMv[jj]?.t.get(code) ?? 0;
            else { const di = lowSl.dates.indexOf(CAL[c + 1]); const held = lv.trades.filter((t) => t.entryC < c + 1 && c + 1 <= t.exitC).map((t) => t.code); if (di >= 0 && held.includes(code)) sl2 += lowSl.inv[di] / Math.max(held.length, 1); }
          }
          console.log(`${label(code)} 평균 목표 비중(월말 신호일 ${nSig}개 평균, 계좌 기준 %): 코어 ${f2((sc / nSig) * W0[0] * 100)} + 모멘텀 위성 ${f2((sr / nSig) * W0[1] * 100)} + 저위험 위성 ${f2((sl2 / nSig) * W0[2] * 100)} = ${f2(((sc / nSig) * W0[0] + (sr / nSig) * W0[1] + (sl2 / nSig) * W0[2]) * 100)}% (코어는 교체 이벤트 시점 비중, 저위험 위성 ${kind === "LV1" ? "LV1은 투자 비중 ÷ 보유 종목 수로 근사" : "MV1 목표 비중"})`);
        }
      },
    };
  };

  // =====================================================================================================================
  // DS15L(339)·DS15M(340): 사전등록 docs/research/ds15-prereg.md, 기준값 lib/ds15Config.ts — DS13의 모멘텀 위성(RM1)만 RM1S(329와 같은 손절 구현)로 바꾼 3계좌 월 재조정
  // =====================================================================================================================
  const d15Of = (kind: "MV1" | "LV1", cS: number, Wx: Windows, shift = 0) => {
    const from = Wx.FULL.from, W0 = DS13_W;
    // shift > 0은 정보용 견고성 점검: 첫 신호일(cS) 뒤의 월 신호일(RM1S·MV1 신호, 하위 계좌 간 재조정 신호)만 마지막 거래일에서 shift 거래일 앞당긴다(DS13과 같은 방식).
    const MV1x = shift === 0 ? MV1 : { ...MV1, signalDays: MV1.signalDays.map((c) => (c > cS ? c - shift : c)) };
    const rms = mkRMS("RM1S", RM1S_P0, RM1S_NB, { shift });
    const sigSet = new Set(monthEndIdx.filter((c) => c > cS).map((c) => CAL[c - shift]));
    const coreSlOf = (lag: number): { run: CoreRun; sl: Sl } => { const x = coreOf(2, undefined, lag, {}); return { run: x.run, sl: sliceSl(x.sl, from) }; };
    const lowOf = (lag: number, repl?: Set<string>): { run: SimRun; sl: Sl } => {
      if (kind === "MV1") { const r = runS(MV1x, MV1.P0, cS, null, { lag, detail: true, replace: repl }); return { run: r, sl: slFromRun(r) }; }
      const x = lv1Of(lag, undefined, repl);
      return { run: x.run, sl: sliceSl(x.sl, from) };
    };
    const build = (o: { w?: Alloc3; stopP?: Partial<RmsP>; lag: number; repl?: { rm: Set<string>; low: Set<string> } }) => {
      const rm = runS(rms, { ...RM1S_P0, ...o.stopP }, cS, null, { lag: o.lag, detail: true, replace: o.repl?.rm }), lo = lowOf(o.lag, o.repl?.low), cx = coreSlOf(o.lag);
      const sls = [cx.sl, slFromRun(rm), lo.sl];
      return { res: combineN(sls, o.w ?? W0, CS_MOVE_COST, sigSet), rm, low: lo.run, core: cx.run, sls, nStops: rmsLog.length };
    };
    type D15Parts = ReturnType<typeof build>;
    const merge = (b: D15Parts, w: Alloc3 = W0): SimRun => {
      const r: SimRun = { ...b.res.run };
      r.trades = [...b.rm.trades.map((t) => ({ ...t, vAtEntry: t.vAtEntry / w[1] })), ...b.low.trades.map((t) => ({ ...t, vAtEntry: t.vAtEntry / w[2] })), ...b.core.trades.map((t) => ({ ...t, vAtEntry: t.vAtEntry / w[0] }))];
      r.entryCs = [...b.rm.entryCs, ...b.low.entryCs, ...b.core.entryCs];
      r.haltSkip = b.rm.haltSkip + b.low.haltSkip + b.core.haltSkip; r.exitDefer = b.rm.exitDefer + b.low.exitDefer + b.core.exitDefer;
      return r;
    };
    const base = build({ lag: 1 }), stopsBase = [...rmsLog];
    return { from, W0, sigSet, coreSlOf, lowOf, build, merge, base, rms, stopsBase };
  };
  const mkD15 = (id: string, trial: number, kind: "MV1" | "LV1", cS: number, Wx: Windows, title: string): CandSpec => {
    const d = d15Of(kind, cS, Wx), { from, W0, sigSet, rms } = d;
    const baseRm = d.base.rm, baseLow = d.base.low;
    if (baseRm.dates[0] !== from || d.base.res.run.dates[0] !== from) throw new Error(`${id}: 하위 계좌 시작일이 ${from}과 다르다`);
    const rmHold = holdSamplesOf(rms, false, cS, baseRm), rmOrders = new Map<number, number>();
    for (const c of baseRm.entryCs) rmOrders.set(c - 1, (rmOrders.get(c - 1) ?? 0) + 1);
    const lowHold = kind === "MV1" ? holdSamplesOf(MV1, false, cS, baseLow as RebalRun) : [], lowOrders = new Map<number, number>();
    for (const c of baseLow.entryCs) lowOrders.set(c - 1, (lowOrders.get(c - 1) ?? 0) + 1);
    const coreFixed = d.coreSlOf(1).sl;
    const topRepl2 = (): { rm: Set<string>; low: Set<string> } => {
      const arr: { sl: "rm" | "low"; key: string; pnl: number }[] = [];
      for (const t of baseRm.trades) if (CAL[t.exitC] >= from) arr.push({ sl: "rm", key: `${t.code}|${t.entryC}`, pnl: pnlS(t) * W0[1] });
      for (const t of baseLow.trades) if (CAL[t.exitC] >= from) arr.push({ sl: "low", key: `${t.code}|${t.entryC}`, pnl: pnlS(t) * W0[2] });
      arr.sort((a, b) => b.pnl - a.pnl);
      const top = arr.slice(0, F_E_TOP_TRADES);
      return { rm: new Set(top.filter((x) => x.sl === "rm").map((x) => x.key)), low: new Set(top.filter((x) => x.sl === "low").map((x) => x.key)) };
    };
    const nbs: { label: string; run: () => SimRun }[] = [
      ...RM1S_NB.map(([lb, ch]) => ({ label: lb, run: () => d.merge(d.build({ stopP: ch, lag: 1 })) })),
      ...DS15_NB_W.map(([lb, w]) => ({ label: lb, run: () => d.merge(d.build({ w, lag: 1 }), w) })),
    ];
    let kLv = 0;
    return {
      id, trial, title, defense: false, capFrac: 0.015, fDenominator: DS15_F_DENOMINATOR, ref: { id: "069500", run: bhAll },
      hRule: (full, rb) => { const a = hVs(full, rb); return { ok: a.ok, note: `[사전등록: 069500만 판정] 069500 ${f2(rb.cagr)} / ${f2(rb.mdd)} → ${a.ok ? "O" : "X"} (${a.text})` }; },
      run: (o) => (o.replace ? d.merge(d.build({ lag: 1, repl: topRepl2() })) : d.merge(d.build({ lag: o.lag }))),
      neighbors: nbs,
      random: (rng) => {
        const rmR = randomS(rms, RM1S_P0, cS, null, rng, rmOrders, rmHold);
        let lowSl: Sl;
        if (kind === "MV1") lowSl = slFromRun(randomS(MV1, MV1.P0, cS, null, rng, lowOrders, lowHold));
        else { const dr = randOf(undefined), x = dr[kLv++ % dr.length]; lowSl = sliceSl({ ...zeroSl, ret: Array.from(x.full.subarray(x.k0)) }, from); }
        return combineN([coreFixed, slFromRun(rmR), lowSl], W0, CS_MOVE_COST, sigSet).run;
      },
      reasons: ["순위 밖", "목표 0", "폐지", "폐지(전액 손실)"], label,
      extra: (run) => {
        gateNotes(id, trial, nbs.length);
        console.log(`${id} 게이트 E 해석(사전등록): 두 위성(RM1S + 저위험)의 닫힌 거래 중 계좌 기준 손익 상위 3개를 069500 수익률로 바꾸고 코어는 실제 그대로 돌린 연속 전체 CAGR ≥ 069500. F: 위성별 무작위 대조(모멘텀: 손절 없는 RM1S 진입 건수·보유 분포 무작위, 저위험: ${kind === "MV1" ? "MV1 무작위" : "LV1 기존 무작위 같은 번호 표본"})를 실제 코어와 40/30/30으로 합성, 시드 20261022 1,000회, 백분위 ≥ 95(참고선 97.50). G: 코어 + 두 위성 진입 합. 손절 발동(기본 −20%) ${d.stopsBase.length}건.`);
        const b = d.base, contrib = new Map<string, { pct: number; days: number }>();
        for (const [code, v] of baseRm.contrib) contrib.set(code, { pct: v.pct * W0[1], days: v.days });
        if (kind === "MV1") for (const [code, v] of (baseLow as RebalRun).contrib) { const o = contrib.get(code); contrib.set(code, { pct: (o?.pct ?? 0) + v.pct * W0[2], days: (o?.days ?? 0) + v.days }); }
        reportCommon({ id, trial, cS, Wx, sleeveW: 1, contrib, trades: [...baseRm.trades, ...baseLow.trades], open: [...baseRm.open, ...((baseLow as RebalRun).open ?? [])], extraLines: (r) => ds6GateLine(id, Wx, r) }, run);
        const names = ["코어(DS6 코어)", "모멘텀 위성(RM1S)", `저위험 위성(${D13_KIND_LABEL[kind]})`];
        const win = (a: string, z: string): number[] => names.map((_, j) => b.res.run.dates.reduce((acc, dd, i) => (dd >= a && dd <= z ? acc + b.res.contribDaily[j][i] : acc), 0));
        const yrs = Math.max((Date.parse(h.dataEnd) - Date.parse(from)) / 86_400_000 / 365.25, 1e-9);
        const fullC = win(from, h.dataEnd), totC = fullC.reduce((x, y) => x + y, 0);
        console.log(`\n${id} 손익 분해(하위 계좌 비중 × 일별 수익률의 단순 합 %p; 비용은 각 하위 계좌 수익률에 이미 반영, 재조정 비용 별도)`);
        console.log("| 하위 계좌 | 연속 전체 기여 %p (비중) | 평균 비중(종가, 이동 후) % | 단독(같은 구간) CAGR / MDD |\n|---|---|---|---|");
        names.forEach((nm, j) => console.log(`| ${nm} | ${f2(fullC[j])} (${f2(totC ? (fullC[j] / totC) * 100 : 0)}%) | ${f2(avg(b.res.wEnd.map((w) => w[j])) * 100)} | ${cellS(b.sls[j], Wx.FULL)} |`));
        console.log(`재조정(월 1회) 이동 금액 연 ${f2(b.res.moved.reduce((x, y) => x + y, 0) * 100 / yrs)}%(계좌 대비), 이동 비용 합계 ${f2(b.res.cost.reduce((x, y) => x + y, 0) * 100)}%p(연 ${f2(b.res.cost.reduce((x, y) => x + y, 0) * 100 / yrs)}%p) | 하위 계좌 비중이 목표에서 벗어난 정도(종가 기준 최대 이탈 %p): ${names.map((nm, j) => `${nm.split("(")[0]} ${f2(Math.max(...b.res.wEnd.map((w) => Math.abs(w[j] - W0[j]))) * 100)}`).join(", ")}`);
      },
    };
  };
  // =====================================================================================================================
  // DS6 환경 확인 + 같은 구간 DS6 관문(C 형태 비교용)
  // =====================================================================================================================
  const b6 = build(DS6D);
  {
    const sF = h.st(b6.res.run, FULL), s1 = h.st(b6.res.run, { from: FULL.from, to: "2016-12-30" });
    const ok = f2(sF.cagr) === f2(DS89_DS6_REF.전체[0]) && f2(sF.mdd) === f2(DS89_DS6_REF.전체[1]) && f2(s1.cagr) === f2(DS89_DS6_REF.구간1[0]) && f2(s1.mdd) === f2(DS89_DS6_REF.구간1[1]);
    console.log(`\nDS6 재현(환경 확인): 연속 전체 ${f2(sF.cagr)} / ${f2(sF.mdd)} (기록 ${DS89_DS6_REF.전체.join(" / ")}), 구간 1(CAGR 기간 ${FULL.from}~2016-12-30) ${f2(s1.cagr)} / ${f2(s1.mdd)} (기록 ${DS89_DS6_REF.구간1.join(" / ")}) → ${ok ? "일치" : "불일치"}`);
    if (!ok && (MODE === "vpre" || MODE === "vtest" || MODE === "vinfo" || /^v[23]/.test(MODE) || (/^(q|h|m|e|s)(pre|info|test)$/.test(MODE) || /^(vbs|cm|eg|rv|ds15|dv|wr|cf|cw|im|ns|mx|ax)(pre|info|test|data)$/.test(MODE)) && !((MODE === "minfo" || MODE === "sinfo" || MODE === "vbsinfo" || MODE === "cminfo" || MODE === "rvinfo" || MODE === "ds15info" || MODE === "dvinfo" || MODE === "wrinfo" || MODE === "cfinfo" || MODE === "cwinfo" || MODE === "iminfo" || MODE === "nsinfo" || MODE === "mxinfo" || MODE === "axinfo") && NEUTRALIZE_ON) || (!PRICE_CORRECTION_ON && !NEUTRALIZE_ON))) throw new Error("DS6 기록과 다르다 — 시험을 시작하지 않고 중단해 보고한다");
    if (!ok) console.log("  (보정 적용·중립화 모드: 기록값과 달라짐은 기대된 결과이며 중단하지 않는다)");
  }
  const ds6Lines = new Map<string, string>();
  const ds6GateLine = (id: string, Wx: Windows, run: SimRun): void => {
    const from = Wx.FULL.from;
    let line = ds6Lines.get(from);
    if (!line) {
      const r6 = b6.res.run, eps = SAT_MDD_EPS;
      let bCount = 0;
      for (const [, w] of Wx.NW) { const a = h.st(r6, w), b = h.st(h.bhP, w); if (a.cagr > b.cagr && a.mdd <= b.mdd + eps) bCount++; }
      const full6 = h.st(r6, Wx.FULL), dl = h.st(build(DS6D, { coreLag: 2, satLag: 2 }).res.run, Wx.FULL);
      const gC = full6.cagr - dl.cagr <= F_C_MAX_CAGR_DROP && dl.mdd - full6.mdd <= F_C_MAX_MDD_WORSEN;
      const draws = randOf(undefined).map((dr) => h.st(combineCS(b6.coreX.sl, { ...zeroSl, ret: Array.from(dr.full.subarray(dr.k0)) }, DS89_CORE_W, CS_MOVE_COST).run, Wx.FULL).cagr);
      const pct = (draws.filter((x) => x < full6.cagr).length / draws.length) * 100;
      line = `DS6(같은 구간 ${from}~) 관문: B ${bCount}개 구간(${bCount >= 2 ? "O" : "X"}) | C 지연 CAGR ${f2(dl.cagr)}(하락 ${f2(full6.cagr - dl.cagr)}%p)·MDD ${f2(dl.mdd)}(악화 ${f2(dl.mdd - full6.mdd)}%p) → ${gC ? "O" : "X"} | F 무작위 백분위 ${f2(pct)} → ${pct >= F_F_MIN_PCTILE ? "O" : "X"} (DS6 ${f2(full6.cagr)} / ${f2(full6.mdd)})`;
      ds6Lines.set(from, line);
    }
    console.log(`${id} ← ${line}`);
    void run;
  };

  // =====================================================================================================================
  // TS1 실행기·명세
  // =====================================================================================================================
  const cTS = cPE;
  const tsCfg = (P: TsP) => ({ slip: L_SLIPPAGE, maxPos: P.slots, capFrac: B5_TS_CAP, cooldown: 0 });
  const runTS = (P: TsP, o: { lag: number; replace?: Set<string>; detail?: boolean }): SimRun => simSlots(env(cTS), tsCfg(P), { candsOf: (c) => tsSignals(c, P).map((s) => ({ s, code: s.code })), exitReason: tsExit(P) }, { lag: o.lag, replace: o.replace, detail: o.detail });
  const randomTS = (P: TsP, rng: () => number, ob: Map<number, number>): SimRun => simSlots(env(cTS), tsCfg(P), {
    candsOf: (c, held, blocked) => {
      const n = ob.get(c) ?? 0;
      if (!n) return [];
      const pl = tsPool(c, P).filter((s) => !held(s.code) && !blocked(s.code)), out: SimCand[] = [];
      while (out.length < n && pl.length) { const s = pl.splice(Math.floor(rng() * pl.length), 1)[0]; out.push({ s, code: s.code }); }
      return out;
    },
    exitReason: tsExit(P),
  }, { lag: 1 });
  const mkTS = (id: string, trial: number, Wx: Windows): CandSpec => {
    const P0 = B5_TS_P0;
    const nbs = B5_TS_NB.map(([lb, ch]) => ({ label: lb, run: () => runTS({ ...P0, ...ch }, { lag: 1 }) }));
    return {
      id, trial, title: `${id}: K200P 종목이 252거래일 신고가(직전 251거래일 종가 최댓값 초과)를 내면 다음 거래일 종가에 평가액의 5% 매수(슬롯 20), 종가가 진입 후 최고 종가의 75% 이하이면 청산`, defense: false, capFrac: B5_TS_CAP, fDenominator: MODE === "vtest" ? VB_F_DENOMINATOR : MODE === "v2test" ? V2_F_DENOMINATOR : MODE === "v3test" ? V3_F_DENOMINATOR : MODE === "qtest" ? Q_F_DENOMINATOR : MODE === "htest" ? H_F_DENOMINATOR : MODE === "mtest" ? M_F_DENOMINATOR : MODE === "etest" ? E_F_DENOMINATOR : MODE === "stest" ? S_F_DENOMINATOR : MODE === "vbstest" ? VS_F_DENOMINATOR : MODE === "cmtest" ? CM_F_DENOMINATOR : MODE === "egtest" ? EG_F_DENOMINATOR : MODE === "rvtest" ? RV_F_DENOMINATOR : MODE === "dvtest" ? DV_F_DENOMINATOR : MODE === "imtest" ? IM_F_DENOMINATOR : MODE === "nstest" ? NS_F_DENOMINATOR : MODE === "mxtest" ? MX_F_DENOMINATOR : MODE === "axtest" || MODE === "r15test" || MODE === "r16test" || MODE === "r17test" || MODE === "r18test" || MODE === "r19test" ? AX_F_DENOMINATOR : B5_F_DENOMINATOR, ref: { id: "069500", run: bhAll },
      hRule: (full, rb) => { const a = hVs(full, rb); return { ok: a.ok, note: `[사전등록: 069500만 판정] 069500 ${f2(rb.cagr)} / ${f2(rb.mdd)} → ${a.ok ? "O" : "X"} (${a.text})` }; },
      run: (o) => runTS(P0, o), neighbors: nbs, random: (rng, ob) => randomTS(P0, rng, ob),
      reasons: [`손절(고점 −${f2(P0.stop * 100)}%)`], label,
      extra: (run) => {
        gateNotes(id, trial, nbs.length);
        const closed = run.trades.filter((t) => CAL[t.exitC] >= Wx.FULL.from);
        const hold = closed.map((t) => t.exitC - t.entryC), stops = closed.filter((t) => t.reason.startsWith("손절"));
        const give = stops.map((t) => ((t.peakAdj - t.exitAdj) / t.peakAdj) * 100);
        console.log(`${id} 보고: 평균 보유 일수 ${f2(avg(hold))}(중앙값 ${f2(median(hold))}), 닫힌 거래 ${closed.length}건 중 손절 ${stops.length}건, 손절 시 고점 대비 평균 반납 폭 ${f2(avg(give))}%(중앙값 ${f2(median(give))}%), 손절 거래 평균 수익률 ${f2(avg(stops.map((t) => (t.proceeds / t.spend - 1) * 100)))}%, 신호는 많았는데 슬롯이 차서 무시된 일수 비율은 보고하지 않음(사전등록 한계)`);
        reportCommon({ id, trial, cS: cTS, Wx, sleeveW: 1, trades: run.trades, open: [] }, run);
      },
    };
  };

  // =====================================================================================================================
  // 사전 점검용 브루트포스(과거 이력만, 다른 자료 접근 경로: 이진 탐색·직접 합산)
  // =====================================================================================================================
  const bsExact = (s: S, k: number): number => { if (k < 0) return -1; const d = CAL[k]; let lo = 0, hi = s.dates.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (s.dates[m] === d) return m; if (s.dates[m] < d) lo = m + 1; else hi = m - 1; } return -1; };
  const bsAtOrBefore = (s: S, k: number): number => { if (k < 0) return -1; const d = CAL[k]; let lo = 0, hi = s.dates.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (s.dates[m] <= d) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
  const bpx = (s: S, k: number): number => { const r = bsAtOrBefore(s, k); return r >= 0 ? s.close[r] : 0; };
  const bruteRank = (c: number): S[] => {
    const d = CAL[c], m = membAt(d), e: { s: S; mc: number }[] = [];
    if (m) for (const s of h.stocks) { const i = s.idx.get(d); if (i !== undefined && !excluded.has(s.code) && m.get(s.code) === "KOSPI") e.push({ s, mc: s.mcapRow[i] }); }
    e.sort((a, b) => b.mc - a.mc || (a.s.code < b.s.code ? -1 : 1));
    return e.slice(0, 200).map((x) => x.s);
  };
  const cmpLists = (label: string, mod: { code: string; v: number }[], br: { code: string; v: number }[], tol: number): string | null => {
    if (mod.length !== br.length) return `${label}: 길이 ${mod.length} ≠ ${br.length}`;
    const bm = new Map(br.map((x) => [x.code, x.v]));
    for (let i = 0; i < mod.length; i++) {
      const v = bm.get(mod[i].code);
      if (v === undefined) return `${label}: 모듈에만 ${mod[i].code}`;
      if (Math.abs(v - mod[i].v) > tol * Math.max(1, Math.abs(v))) return `${label}: ${mod[i].code} 값 ${mod[i].v} ≠ ${v}`;
      if (mod[i].code !== br[i].code && Math.abs(mod[i].v - br[i].v) > tol * Math.max(1, Math.abs(br[i].v))) return `${label}: ${i + 1}번째 ${mod[i].code} ≠ ${br[i].code}`;
    }
    return null;
  };
  const bruteSelect = (sorted: string[], held: ReadonlySet<string>, n: number, keepRank: number): string[] => {
    const keep: string[] = [];
    for (let k = 0; k < sorted.length && k < keepRank; k++) if (held.has(sorted[k]) && keep.length < n) keep.push(sorted[k]);
    const out = [...keep];
    for (let k = 0; k < sorted.length && out.length < n; k++) if (!out.includes(sorted[k])) out.push(sorted[k]);
    return out;
  };
  const bRetBrute = (k: number): number => { const r = h.bhRet.get(CAL[k]); return r === undefined ? Number.NaN : r; };
  const bruteRm = (c: number, P: RmP): { code: string; v: number }[] => {
    const out: { code: string; v: number }[] = [];
    bruteRank(c).forEach((s) => {
      const xs: number[] = [], ys: number[] = [];
      if (c - P.start >= 1) for (let k = c - P.start; k <= c - P.skip; k++) {
        const jd = bsExact(s, k), jp = bsExact(s, k - 1), x = bRetBrute(k);
        if (jd < 0 || jp < 0 || !Number.isFinite(x)) continue;
        xs.push(x); ys.push(s.close[jd] / s.close[jp] - 1);
      }
      const n = xs.length;
      if (n < P.minValid) return;
      const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
      let sxx = 0, sxy = 0;
      for (let i = 0; i < n; i++) { sxx += (xs[i] - mx) ** 2; sxy += (xs[i] - mx) * (ys[i] - my); }
      const beta = sxy / sxx, alpha = my - beta * mx;
      let sse = 0, sumRes = 0;
      for (let i = 0; i < n; i++) { const e = ys[i] - alpha - beta * xs[i]; sse += e * e; sumRes += ys[i] - beta * xs[i]; }
      const sd = Math.sqrt(sse / (n - 1));
      if (sd > 0) out.push({ code: s.code, v: sumRes / (sd * Math.sqrt(n)) });
    });
    const rk = new Map(bruteRank(c).map((s, k) => [s.code, k]));
    return out.sort((a, b) => b.v - a.v || (rk.get(a.code) as number) - (rk.get(b.code) as number));
  };
  const bruteLr = (c: number, P: LrP): { code: string; v: number }[] => {
    const out: { code: string; v: number }[] = [];
    if (c - P.longStart < 0) return out;
    let bRecent = 1;
    for (let k = c - P.recent + 1; k <= c; k++) bRecent *= 1 + (Number.isFinite(bRetBrute(k)) ? bRetBrute(k) : 0);
    bRecent -= 1;
    const rank = bruteRank(c), rk = new Map(rank.map((s, k) => [s.code, k]));
    for (const s of rank) {
      let valid = 0;
      for (let k = c - P.longStart; k <= c; k++) if (bsExact(s, k) >= 0) valid++;
      if (valid < P.minValid) continue;
      const a0 = bpx(s, c - P.longStart), a1 = bpx(s, c - P.longEnd), a2 = bpx(s, c), a3 = bpx(s, c - P.recent);
      if (!(a0 > 0 && a1 > 0 && a2 > 0 && a3 > 0) || !(a2 / a3 - 1 > bRecent)) continue;
      out.push({ code: s.code, v: a1 / a0 - 1 });
    }
    return out.sort((a, b) => a.v - b.v || (rk.get(a.code) as number) - (rk.get(b.code) as number));
  };
  const brutePf = (c: number, P: PfP): { code: string; v: number }[] => {
    const out: { code: string; v: number }[] = [];
    for (const { p, c: cs } of pairs) {
      const ip = bsExact(p, c), ic = bsExact(cs, c);
      if (ip < 0 || ic < 0 || !(p.vol[ip] > 0) || !(cs.vol[ic] > 0)) continue;
      let vp = 0, vc = 0, tv = 0;
      for (let k = c - P.zWin + 1; k <= c; k++) { if (bsExact(p, k) >= 0) vp++; if (bsExact(cs, k) >= 0) vc++; }
      if (vp < P.minValid || vc < P.minValid) continue;
      for (let k = c - B5_PF_TV_DAYS + 1; k <= c; k++) { const j = bsExact(p, k); if (j >= 0) tv += p.raw[j] * p.vol[j]; }
      if (!(tv / B5_PF_TV_DAYS >= P.minTv)) continue;
      const ss: number[] = [];
      for (let k = c - P.zWin; k <= c - 1; k++) { const jp = bsExact(p, k), jc = bsExact(cs, k); if (jp >= 0 && jc >= 0 && p.close[jp] > 0 && cs.close[jc] > 0) ss.push(Math.log(p.close[jp] / cs.close[jc])); }
      if (ss.length < 2) continue;
      const mu = ss.reduce((a, b) => a + b, 0) / ss.length, sd = Math.sqrt(ss.reduce((a, b) => a + (b - mu) ** 2, 0) / (ss.length - 1));
      const sc = bpx(p, c), cc = bpx(cs, c);
      if (sd > 0 && sc > 0 && cc > 0) out.push({ code: p.code, v: (Math.log(sc / cc) - mu) / sd });
    }
    return out.sort((a, b) => a.v - b.v || (a.code < b.code ? -1 : 1));
  };
  const bruteBs = (c: number, P: BsP): { code: string; v: number }[] => {
    const d = CAL[c], m = membAt(d), el: S[] = [];
    if (!m) return [];
    for (const s of h.stocks) {
      const i = bsExact(s, c);
      if (i < 0 || excluded.has(s.code)) continue;
      const mk = m.get(s.code);
      if (mk !== "KOSPI" && mk !== "KOSDAQ") continue;
      let rows = 0;
      for (let k = 0; k <= c; k++) if (bsExact(s, k) >= 0) rows++;
      if (rows < P.minRows || s.raw[i] < P.minPrice) continue;
      let zero = 0, zero20 = false;
      for (let k = c - P.zeroVolWin + 1; k <= c; k++) { const j = bsExact(s, k); if (j < 0 || s.vol[j] === 0) { zero++; if (k > c - P.recentZeroWin) zero20 = true; } }
      if (zero > P.zeroVolMax || zero20) continue;
      const tvs: number[] = [];
      for (let k = c - P.tvMedianDays + 1; k <= c; k++) { const j = bsExact(s, k); tvs.push(j < 0 ? 0 : s.raw[j] * s.vol[j]); }
      tvs.sort((a, b) => a - b);
      const med = tvs.length % 2 ? tvs[(tvs.length - 1) / 2] : (tvs[tvs.length / 2 - 1] + tvs[tvs.length / 2]) / 2;
      if (!(med >= P.minTv)) continue;
      el.push(s);
    }
    const vals = el.map((s) => {
      const r = (k: number): number => { const a = bpx(s, k - 1), b = bpx(s, k); return a > 0 && b > 0 ? b / a - 1 : 0; };
      const rs: number[] = []; for (let k = c - P.volWin + 1; k <= c; k++) rs.push(r(k));
      const mu = rs.reduce((x, y) => x + y, 0) / rs.length, sd = Math.sqrt(rs.reduce((x, y) => x + (y - mu) ** 2, 0) / (rs.length - 1));
      const last: number[] = []; for (let k = c - P.topWin + 1; k <= c; k++) last.push(r(k));
      last.sort((x, y) => y - x);
      let tv = 0;
      for (let k = c - P.turnWin + 1; k <= c; k++) { const j = bsExact(s, k); if (j >= 0 && s.mcapRow[j] > 0) tv += (s.raw[j] * s.vol[j]) / (s.mcapRow[j] * 1e8); }
      return [sd, (last[0] + last[1] + last[2]) / 3, tv / P.turnWin];
    });
    const pr = (col: number): number[] => vals.map((v) => { const x = v[col]; let less = 0, eq = 0; for (const w of vals) { if (w[col] < x) less++; else if (w[col] === x) eq++; } return vals.length > 1 ? (less + (eq - 1) / 2) / (vals.length - 1) : 0; });
    const p0 = pr(0), p1 = pr(1), p2 = pr(2);
    return el.map((s, k) => ({ code: s.code, v: (p0[k] + p1[k] + p2[k]) / 3 })).sort((a, b) => a.v - b.v || (a.code < b.code ? -1 : 1));
  };
  const bruteTs = (c: number, P: TsP): string[] => {
    const out: string[] = [];
    if (c - P.win + 1 < 0) return out;
    for (const s of bruteRank(c)) {
      let valid = 0;
      for (let k = c - P.win + 1; k <= c; k++) if (bsExact(s, k) >= 0) valid++;
      if (valid < P.minValid) continue;
      let mx = Number.NEGATIVE_INFINITY;
      for (let k = c - P.win + 1; k <= c - 1; k++) { const v = bpx(s, k); if (v > mx) mx = v; }
      if (bpx(s, c) > mx) out.push(s.code);
    }
    return out;
  };
  const bruteMvCov = (c: number, P: MvP): { codes: string[]; S: Float64Array } => {
    const codes: string[] = [], cols: number[][] = [];
    for (const s of bruteRank(c).slice(0, P.top)) {
      if (c - P.win + 1 < 1) continue;
      let valid = 0;
      for (let k = c - P.win + 1; k <= c; k++) if (bsExact(s, k) >= 0) valid++;
      if (valid < P.minValid) continue;
      const r: number[] = [];
      for (let k = c - P.win + 1; k <= c; k++) { const a = bpx(s, k - 1), b = bpx(s, k); r.push(a > 0 && b > 0 ? b / a - 1 : 0); }
      codes.push(s.code); cols.push(r);
    }
    const n = codes.length, T = P.win, mean = cols.map((r) => r.reduce((a, b) => a + b, 0) / T), S = new Float64Array(n * n);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      let s = 0;
      for (let t = 0; t < T; t++) s += (cols[i][t] - mean[i]) * (cols[j][t] - mean[j]);
      s /= T - 1;
      S[i * n + j] = i === j ? s : P.lambda * s;
    }
    return { codes, S };
  };
  const fails: string[] = [];
  const note = (m: string | null, tag: string): void => { if (m) { fails.push(`${tag}: ${m}`); } };

  // =====================================================================================================================
  // 사전 점검 (ALLOC_MODE=repro, 성과 미계산)
  // =====================================================================================================================
  if (MODE === "repro") {
    const checkStrat = <P,>(tag: string, def: Strat<P>, brSorted: (c: number, P: P) => { code: string; v: number }[], modSorted: (c: number, P: P) => { code: string; v: number }[], nOf: (P: P) => number, keepOf: (P: P) => number, F: boolean, nbStep: number): void => {
      const cS = startOf(def, false);
      const variants: [string, P, number][] = [["기본", def.P0, 1], ...def.nbs.map(([lb, ch]) => [lb, { ...def.P0, ...ch }, nbStep] as [string, P, number])];
      for (const [lb, Pv, step] of variants) {
        let nBad = 0, nDays = 0, nSel = 0, firstBad = "";
        const wrap: Strat<P> = { ...def, targets: (c, held, Pp, m, swap) => {
          const t = def.targets(c, held, Pp, m, swap);
          if (!swap) { const a = [...t.keys()].sort().join(), b = [...held].sort().join(); if (a !== b) { nBad++; firstBad ||= `${CAL[c]} 비교체일 목표 ≠ 보유`; } return t; }
          if (nDays++ % step !== 0) return t;
          const a = modSorted(c, Pp), b = brSorted(c, Pp), msg = cmpLists("순위", a, b, 1e-9);
          if (msg) { nBad++; firstBad ||= `${CAL[c]} ${msg}`; }
          else {
            const sel = bruteSelect(b.map((x) => x.code), held, nOf(Pp), keepOf(Pp)), w = (1 / nOf(Pp)) * m;
            nSel++;
            const same = sel.length === t.size && sel.every((code) => Math.abs((t.get(code) ?? -1) - w) < 1e-15);
            if (!same) { nBad++; firstBad ||= `${CAL[c]} 선정 ${sel.length}개 ≠ 모듈 ${t.size}개`; }
          }
          return t;
        } };
        runS(wrap, Pv, cS, F ? { ma: B5_MA_DAYS } : null, { lag: 1 });
        console.log(`  ${tag} ${lb}${F ? "(필터 형태)" : ""}: 신호일 ${nDays}일 중 대조 ${nSel}일, 불일치 ${nBad}건 ${nBad === 0 ? "통과" : `불일치 (${firstBad})`}`);
        if (nBad > 0) note(`${tag} ${lb} ${firstBad}`, "신호 대조");
      }
    };
    console.log(`\n=== 1. 구조·시작일 (첫 유효 신호일 = 평가 시작 전날) ===`);
    const starts = { RM1: startOf(RM1, false), LR1: startOf(LR1, false), PF1: startOf(PF1, false), MV1: startOf(MV1, false), BS1: startOf(BS1, false) };
    for (const [k, c] of Object.entries(starts)) console.log(`  ${k}: 첫 신호일 ${CAL[c]}(평가 시작 ${CAL[c + 1]}), 월말 신호일 ${monthEndIdx.filter((x) => x >= c).length}개(분기 ${monthEndIdx.filter((x) => x >= c && isQuarterEnd(x)).length}개)`);
    console.log(`  TS1: 평가 시작 ${CAL[cTS + 1]}(초기 ${CAL[cTS]})`);
    {
      const cnt = (f: (c: number) => number): string => { const v = monthEndIdx.filter((c) => c >= 253).map(f); return `최소 ${Math.min(...v)} / 중앙값 ${median(v)} / 최대 ${Math.max(...v)}`; };
      console.log(`  RM1 점수 있는 종목 수(월말, K200P 안): ${cnt((c) => rmSorted(c, B5_RM_P0).length)}`);
      console.log(`  LR1 후보 수(월말; 최근 수익률 > 069500, 유효 일수 조건): ${cnt((c) => lrCands(c, B5_LR_P0).length)} | 후보 20개 미만인 분기말 ${monthEndIdx.filter((c) => c >= starts.LR1 && isQuarterEnd(c) && lrCands(c, B5_LR_P0).length < 20).length}개`);
      console.log(`  PF1 대상 우선주 수(월말, 5억 기준): ${cnt((c) => pfElig(c, B5_PF_P0).length)} | 10개 미만인 월 ${monthEndIdx.filter((c) => c >= starts.PF1 && pfElig(c, B5_PF_P0).length < 10).length}개 / 전체 ${monthEndIdx.filter((c) => c >= starts.PF1).length}개 | 우선주 짝 ${pairs.length}개`);
      console.log(`  MV1 자산 수(월말, 상위 100 중 유효): ${cnt((c) => mvCov(c, B5_MV_P0).n)}`);
      console.log(`  BS1 유니버스 크기(월말): ${cnt((c) => bsElig(c, B5_BS_P0).length)}`);
    }
    console.log(`\n=== 2. 신호 독립 대조 (모듈 = 브루트포스(이진 탐색·직접 합산, 과거 이력만), 실제 보유 경로 위에서; 기본은 모든 신호일, 이웃은 표본) ===`);
    checkStrat("RM1", RM1, (c, P) => bruteRm(c, P), (c, P) => rmSorted(c, P).map((x) => ({ code: x.code, v: x.sc })), (P) => P.n, (P) => P.n * P.keepMult, false, 6);
    checkStrat("RM1", RM1, (c, P) => bruteRm(c, P), (c, P) => rmSorted(c, P).map((x) => ({ code: x.code, v: x.sc })), (P) => P.n, (P) => P.n * P.keepMult, true, 1000000);
    checkStrat("LR1", LR1, (c, P) => bruteLr(c, P), (c, P) => lrCands(c, P).map((x) => ({ code: x.code, v: x.long })), (P) => P.n, (P) => P.n * P.keepMult, false, 1);
    checkStrat("LR1", LR1, (c, P) => bruteLr(c, P), (c, P) => lrCands(c, P).map((x) => ({ code: x.code, v: x.long })), (P) => P.n, (P) => P.n * P.keepMult, true, 1000000);
    checkStrat("PF1", PF1, (c, P) => brutePf(c, P), (c, P) => pfElig(c, P).map((x) => ({ code: x.code, v: x.z })), (P) => P.n, (P) => P.n * P.keepMult, false, 1);
    checkStrat("BS1", BS1, (c, P) => bruteBs(c, P), (c, P) => bsSorted(c, P).map((x) => ({ code: x.code, v: x.score })), (P) => P.n, (P) => P.n * P.keepMult, false, 12);
    {
      // TS1: 매 거래일 신호 목록 대조(기본은 모든 판단일, 이웃은 10일마다)
      for (const [lb, P] of [["기본", B5_TS_P0] as [string, TsP], ...B5_TS_NB.map(([l, ch]) => [l, { ...B5_TS_P0, ...ch }] as [string, TsP])]) {
        let nBad = 0, nDays = 0, nSig = 0, firstBad = "";
        const step = lb === "기본" ? 1 : 10;
        for (let c = cTS; c < nCal - 1; c += step) {
          const a = tsSignals(c, P).map((s) => s.code), b = bruteTs(c, P);
          nDays++; nSig += a.length;
          if (a.join() !== b.join()) { nBad++; firstBad ||= `${CAL[c]} 모듈 ${a.length}개 ≠ 브루트 ${b.length}개`; }
        }
        console.log(`  TS1 ${lb}: 판단일 ${nDays}일 중 신호 합 ${nSig}개, 불일치 ${nBad}일 ${nBad === 0 ? "통과" : `불일치 (${firstBad})`}`);
        if (nBad > 0) note(`TS1 ${lb} ${firstBad}`, "신호 대조");
      }
    }
    {
      // MV1: KKT·합·상하한(모든 신호일), 서로 다른 시작점 풀이와 목적함수 대조(표본 24개)
      const cS = starts.MV1, days = monthEndIdx.filter((c) => c >= cS), pick = new Set(days.filter((_, k) => k % Math.max(1, Math.floor(days.length / B5_MV_CHECK_SAMPLES)) === 0).slice(0, B5_MV_CHECK_SAMPLES));
      let nChk = 0, maxWDiff = 0, maxObjRel = 0, nBad = 0, firstBad = "";
      const wrap: Strat<MvP> = { ...MV1, targets: (c, held, P, m, swap) => {
        const t = MV1.targets(c, held, P, m, swap);
        let sum = 0;
        for (const [, w] of t) { sum += w; if (w < -1e-15 || w > P.cap * m + 1e-12) { nBad++; firstBad ||= `${CAL[c]} 비중 범위 위반`; } }
        if (Math.abs(sum - m) > 1e-9) { nBad++; firstBad ||= `${CAL[c]} 합 ${sum} ≠ ${m}`; }
        if (pick.has(c)) {
          const { codes, S } = bruteMvCov(c, P), n = codes.length, start = new Float64Array(n);
          for (let i = 0; i < n; i++) start[i] = i < Math.ceil(n / 5) ? 1 : 0;
          const sp = new Float64Array(n); projectCappedSimplex(start, Math.max(P.cap, 1 / n), sp);
          const r = solveMinVar(S, n, Math.max(P.cap, 1 / n), B5_MV_KKT_TOL, B5_MV_MAX_ITER, sp);
          const wm = new Float64Array(n); codes.forEach((code, i) => { wm[i] = t.get(code) ?? 0; });
          let obj = 0; for (let i = 0; i < n; i++) { let q = 0; for (let j = 0; j < n; j++) q += S[i * n + j] * wm[j]; obj += wm[i] * q; }
          let dmax = 0; for (let i = 0; i < n; i++) dmax = Math.max(dmax, Math.abs(wm[i] - r.w[i]));
          maxWDiff = Math.max(maxWDiff, dmax); maxObjRel = Math.max(maxObjRel, Math.abs(obj - r.obj * m * m) / r.obj);
          nChk++;
          if (!(Math.abs(obj - r.obj * m * m) / r.obj < 1e-9)) { nBad++; firstBad ||= `${CAL[c]} 목적함수 상대 차이 ${Math.abs(obj - r.obj) / r.obj}`; }
        }
        return t;
      } };
      runS(wrap, MV1.P0, cS, null, { lag: 1 });
      console.log(`  MV1 기본: 신호일 ${days.length}일 KKT 최대 위반 ${mvStats.maxKkt.toExponential(2)}(기준 ${B5_MV_KKT_TOL}), 최대 반복 ${mvStats.maxIter}, 풀이 ${mvStats.solves}회, 미수렴 ${mvStats.fails}회 | 두 번째 시작점 풀이 대조 ${nChk}일: 비중 최대 차이 ${maxWDiff.toExponential(2)}, 목적함수 상대 차이 최대 ${maxObjRel.toExponential(2)} | 범위·합 위반 ${nBad}건 ${nBad === 0 ? "통과" : `불일치 (${firstBad})`}`);
      if (nBad > 0) note(firstBad, "MV1");
      for (const [lb, ch] of B5_MV_NB) { runS(MV1, { ...MV1.P0, ...ch }, cS, null, { lag: 1 }); console.log(`  MV1 ${lb}: 풀이 완료(KKT 누적 최대 ${mvStats.maxKkt.toExponential(2)}, 미수렴 ${mvStats.fails}회)`); }
    }
    console.log(`\n=== 3. 체결 타이밍·구조 점검 (기본 설정 lag 1·2: 진입 = 신호일 + lag, 보유 종목 수 ≤ 목표, 비용 ≥ 0) ===`);
    const timing = <P,>(tag: string, def: Strat<P>, F: boolean, nMax: (P: P) => number): void => {
      const cS = startOf(def, false), sd = new Set(sigDays(def, F).filter((c) => c >= cS));
      for (const lag of [1, 2]) {
        const r = runS(def, def.P0, cS, F ? { ma: B5_MA_DAYS } : null, { lag, detail: true });
        const badEntry = r.entryCs.filter((c) => !sd.has(c - lag)).length, over = r.nPos.some((n, i) => n - r.nDefer[i] > nMax(def.P0)), negCost = r.costFrac.filter((x) => x < -1e-12).length, nanRet = r.ret.filter((x) => !Number.isFinite(x)).length;
        console.log(`  ${tag}${F ? "(필터)" : ""} lag ${lag}: 진입 ${r.entryCs.length}건, 보유 구간 닫힘 ${r.trades.length}건·열림 ${r.open.length}건 | 신호일 + ${lag}이 아닌 진입 ${badEntry}건 | 최대 보유 종목 ${Math.max(...r.nPos)}(순연 청산 제외 ${Math.max(...r.nPos.map((n, i) => n - r.nDefer[i]))}, 목표 ${nMax(def.P0)}) | 음수 비용 ${negCost}일, 비정상 수익률 ${nanRet}일 | 폐지 청산 ${r.trades.filter((t) => t.reason.startsWith("폐지")).length}건, 거래정지 매수 건너뜀 ${r.haltSkip}건, 청산 순연 ${r.exitDefer}건`);
        if (badEntry > 0 || over || negCost > 0 || nanRet > 0) note(`${tag} lag ${lag}`, "체결 타이밍");
      }
    };
    timing("RM1", RM1, false, (P) => P.n); timing("RM1", RM1, true, (P) => P.n);
    timing("LR1", LR1, false, (P) => P.n); timing("LR1", LR1, true, (P) => P.n);
    timing("PF1", PF1, false, (P) => P.n); timing("MV1", MV1, false, () => 100); timing("BS1", BS1, false, (P) => P.n);
    for (const lag of [1, 2]) {
      const r = runTS(B5_TS_P0, { lag, detail: true });
      const sigOk = r.entryCs.every((c) => tsSignals(c - lag, B5_TS_P0).some((s) => r.trades.concat([]).length >= 0 && s !== undefined));
      const holds = r.trades.map((t) => t.exitC - t.entryC);
      console.log(`  TS1 lag ${lag}: 진입 ${r.entryCs.length}건, 닫힌 거래 ${r.trades.length}건, 최대 보유 ${Math.max(...r.nPos)}(슬롯 ${B5_TS_P0.slots}), 보유 일수 중앙값 ${median(holds)}, 손절 ${r.trades.filter((t) => t.reason.startsWith("손절")).length}건 ${sigOk ? "" : "(신호 대조 실패)"}`);
      if (Math.max(...r.nPos) > B5_TS_P0.slots) note(`TS1 lag ${lag} 슬롯 초과`, "체결 타이밍");
    }
    console.log(`\n=== 4. BS1 단계 2 검증 (가격 Parquet 안, 외부 호출 없음) ===`);
    {
      const evs: { code: string; eventDate: string; factor: number }[] = [];
      for (const [code, list] of h.adjustments) for (const e of list) evs.push({ code, eventDate: e.eventDate, factor: e.factor });
      evs.sort((a, b) => (a.eventDate < b.eventDate ? -1 : 1));
      const pickEv = [0, 1, 2, 3, 4].map((k) => evs[Math.floor((evs.length * (k + 0.5)) / 5)]);
      for (const e of pickEv) {
        const s = h.byCode.get(e.code); if (!s) continue;
        const i = s.dates.findIndex((d) => d >= e.eventDate);
        if (i < 1) continue;
        const rawR = s.raw[i] / s.raw[i - 1], adjR = s.close[i] / s.close[i - 1];
        console.log(`  분할·권리락 표본 ${label(e.code)} ${e.eventDate} 계수 ${e.factor.toFixed(4)}: 원 종가 ${s.raw[i - 1]} → ${s.raw[i]}(비율 ${rawR.toFixed(4)}), 수정 종가 비율 ${adjR.toFixed(4)} (수정 종가 일수익률 ${f2((adjR - 1) * 100)}%)`);
      }
      const delisted = h.stocks.filter((s) => s.last < h.endedBefore);
      let vz = 0, vzRows = 0;
      for (const s of h.stocks) { let any = false; for (let i = 0; i < s.vol.length; i++) if (s.vol[i] === 0) { vzRows++; any = true; } if (any) vz++; }
      console.log(`  상장폐지(마지막 행 < ${h.endedBefore}) ${delisted.length}종목: 마지막 행 날짜가 폐지 전 날짜로 들어 있음(마지막 행 거래량 0인 종목 ${delisted.filter((s) => s.vol[s.vol.length - 1] === 0).length}개) | 거래정지일 표기: 거래량 0 행(가격은 직전 값 유지)이 있는 종목 ${vz}개, 행 ${vzRows}개 | 달력 전체 ${nCal}일`);
      for (const d of ["2011-12-29", "2016-12-29", "2020-06-30", "2023-09-27", "2026-10-23"]) {
        const c = h.calIdx.get(d); if (c === undefined) continue;
        const a = new Set(rank200(c).list.map((s) => s.code)), b = new Set(bruteRank(c).map((s) => s.code));
        console.log(`  시총 상위 200 대조 ${d}: K200P 모듈 ${a.size} ∩ 월말 시장표 방식 ${b.size} = ${[...a].filter((x) => b.has(x)).length}종목 일치`);
      }
      console.log(`  수정 종가 일수익률 대 K200P 수정주가 수익률: 같은 자료(h.stocks.close)를 쓰므로 정의상 동일(검증 대상 아님)`);
    }
    console.log(`\n사전 점검 종료: DS6 재현, 신호 독립 대조(RM1·LR1·PF1·BS1·TS1 기본·이웃, MV1 KKT·두 번째 시작점), 체결 타이밍, BS1 단계 2 검증 ${fails.length === 0 ? "통과" : `— 실패 ${fails.length}건`}. 성과는 계산·출력하지 않았다 | ${storageLine()} | Supabase 쓴 행 0 | Storage 쓰기 0 | 외부 요청 0 | DART 호출 0 | 소요 ${((Date.now() - T0) / 60000).toFixed(1)}분`);
    if (fails.length) { for (const f of fails) console.log(`  실패: ${f}`); throw new Error("사전 점검 실패 — 중단하고 보고한다(구현 오류만 수정, 사유 기록)"); }
    return;
  }

  // =====================================================================================================================
  // 시험 (블록별)
  // =====================================================================================================================
  const verdicts: Verdict[] = [];
  let tn = Number(process.env.B5_TRIAL ?? "294");
  const trialNums: number[] = [];
  const doS = <P,>(def: Strat<P>, id: string, F: boolean, title: string): void => {
    if (IDS && !IDS.has(id)) return;
    const cS = startOf(def, false), Wx = windowsFor(cS), trial = tn++;
    trialNums.push(trial);
    console.log(`\n연속 평가(${id}, 시험 ${trial}): 첫 신호일 ${CAL[cS]}, 수익률 집계 ${Wx.FULL.from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    verdicts.push(evaluate(h, Wx, mkS(def, id, trial, F, cS, Wx, title)));
  };
  const doC = <P,>(def: Strat<P>, id: string, title: string): void => {
    if (IDS && !IDS.has(id)) return;
    const cS = startOf(def, false), Wx = windowsFor(cS), trial = tn++;
    trialNums.push(trial);
    console.log(`\n연속 평가(${id}, 시험 ${trial}): 위성 첫 신호일 ${CAL[cS]}, 수익률 집계 ${Wx.FULL.from}~${h.dataEnd} (069500·DS6도 같은 구간)`);
    verdicts.push(evaluate(h, Wx, mkC(def, id, trial, cS, Wx, title)));
  };
  const ttl = (nm: string, extra: string): string => `${nm}: ${extra}`;

  // =====================================================================================================================
  // 저평가(PBR) VB1·VB2·VB1C 공용: 자본(정기 재무, 접수일 < 신호일) · PBR · 소멸 규칙 · 시작일·구간
  // =====================================================================================================================
  interface EqRec { rcept: string; eq: number; cfs: boolean }
  const eqBy = new Map<string, EqRec[]>();
  const eqSrc = { r: 0, pre: 0 };
  const loadEqTables = async (): Promise<void> => {
    if (eqBy.size > 0) return; // 이미 적재(회차 12 IRV1이 axPrep4에서 다시 부를 수 있음)
    const isoD = (d: unknown): string => { const x = String(d ?? ""); return /^\d{8}$/.test(x) ? `${x.slice(0, 4)}-${x.slice(4, 6)}-${x.slice(6)}` : x.slice(0, 10); };
    const push = (stock: string, rcept: string, eq: number, cfs: boolean): void => { if (!rcept) return; const a = eqBy.get(stock) ?? []; a.push({ rcept, eq, cfs }); eqBy.set(stock, a); };
    const finBuf = await cachedBytes(`${R_STORE_PREFIX}/fin.parquet`, () => downloadBuf(`${R_STORE_PREFIX}/fin.parquet`));
    if (!finBuf) throw new Error("research/r_allcap/fin.parquet이 없다 — 중단");
    for (const r of await decodeTable(finBuf)) { const eq = typeof r.eq_c === "number" && Number.isFinite(r.eq_c) ? r.eq_c : null; if (eq === null) continue; push(String(r.stock_code), isoD(r.rcept_dt), eq, String(r.fs_div) === "CFS"); eqSrc.r++; }
    const pre = await cachedBytes(VEQ_DATA_CACHE_NAME, () => downloadBuf(VEQ_DATA_FILE));
    if (pre) for (const r of await decodeTable(pre)) { const eq = typeof r.eq_total === "number" && Number.isFinite(r.eq_total) ? r.eq_total : null; if (eq === null) continue; push(String(r.stock_code), isoD(r.rcept_dt), eq, String(r.eq_total_basis) === "cons"); eqSrc.pre++; }
    // 접수일 오름차순, 같은 접수일이면 별도 → 연결 순(마지막 = 연결 우선)
    for (const a of eqBy.values()) a.sort((x, y) => (x.rcept < y.rcept ? -1 : x.rcept > y.rcept ? 1 : 0) || Number(x.cfs) - Number(y.cfs));
    console.log(`자본 자료 적재: R fin ${eqSrc.r}행 + 2016 이전 수집 ${eqSrc.pre}행(${pre ? "있음" : "없음"}), 종목 ${eqBy.size}개`);
  };
  const dayDiffV = (a: string, b: string): number => (Date.parse(b) - Date.parse(a)) / 86_400_000;
  /** 접수일 < 신호일(접수일 다음 거래일부터 반영)인 가장 최근 보고서. 같은 접수일이 여럿이면 연결 우선. */
  const latestEq = (code: string, d: string): EqRec | undefined => {
    const a = eqBy.get(code);
    if (!a) return undefined;
    let lo = 0, hi = a.length - 1, r = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (a[m].rcept < d) { r = m; lo = m + 1; } else hi = m - 1; }
    return r >= 0 ? a[r] : undefined;
  };
  type PbrWhy = "ok" | "no_report" | "stale" | "neg" | "no_row";
  const pbrAt = (c: number, s: S, maxAge: number): { pbr: number; why: PbrWhy } => {
    const d = CAL[c], i = s.idx.get(d);
    if (i === undefined) return { pbr: Number.NaN, why: "no_row" };
    const e = latestEq(s.code, d);
    if (!e) return { pbr: Number.NaN, why: "no_report" };
    if (dayDiffV(e.rcept, d) > maxAge) return { pbr: Number.NaN, why: "stale" };
    if (!(e.eq > 0)) return { pbr: Number.NaN, why: "neg" };
    return { pbr: (s.mcapRow[i] * 1e8) / e.eq, why: "ok" };
  };
  const vbMemo = new Map<string, string[]>();
  /** BS1 적격 종목 중 PBR이 있는 종목을 점수 오름차순(낮을수록 좋음)으로. wB = 0이면 PBR 순위만, 아니면 (wB × BS1 점수 + wP × PBR 백분위) ÷ (wB + wP). */
  const vbSorted = (c: number, P: VbP): string[] => {
    const key = `${c}|${P.maxAge}|${P.wB}|${P.wP}`, hit = vbMemo.get(key);
    if (hit) return hit;
    const el = bsElig(c, B5_BS_P0), list: { code: string; pbr: number }[] = [];
    for (const code of el) { const x = pbrAt(c, h.byCode.get(code) as S, P.maxAge); if (x.why === "ok") list.push({ code, pbr: x.pbr }); }
    let out: string[];
    if (P.wB === 0) out = list.sort((a, b) => a.pbr - b.pbr || (a.code < b.code ? -1 : 1)).map((x) => x.code);
    else {
      const bsMap = new Map(bsSorted(c, B5_BS_P0).map((x) => [x.code, x.score] as [string, number]));
      const pr = pctRank(list.map((x) => x.pbr));
      out = list.map((x, k) => ({ code: x.code, sc: (P.wB * (bsMap.get(x.code) as number) + P.wP * pr[k]) / (P.wB + P.wP) })).sort((a, b) => a.sc - b.sc || (a.code < b.code ? -1 : 1)).map((x) => x.code);
    }
    vbMemo.set(key, out);
    return out;
  };
  /** 소멸 처리(사용자 지정 2026-11-20, 이번 결과를 보기 전에 정함): 마지막 종가 청산, 단 사라지기 직전 DQ_VANISH_WINDOW_DAYS(20)거래일 안 거래정지(행 없는 날) DQ_VANISH_HALT_DAYS(5)일 이상이거나 마지막 종가가 DQ_VANISH_MIN_CLOSE(1,000원) 미만이면 전액 손실. */
  const vanishMemo = new Map<string, boolean>();
  const vbVanishLoss = (code: string): boolean => {
    let v = vanishMemo.get(code);
    if (v === undefined) {
      const s = h.byCode.get(code) as S, li = h.calIdx.get(s.last) as number;
      let halt = 0;
      for (let k = Math.max(li - DQ_VANISH_WINDOW_DAYS + 1, 0); k <= li; k++) if (!s.idx.has(CAL[k])) halt++;
      v = halt >= DQ_VANISH_HALT_DAYS || s.raw[s.dates.length - 1] < DQ_VANISH_MIN_CLOSE;
      vanishMemo.set(code, v);
    }
    return v;
  };
  const V_START = (process.env.V_START ?? "").trim(), V_CASE = V_START >= VB_C2_START || process.env.V_FORCE_C2 === "1" ? "C2" : "C1"; // 시작 월말이 2016-05-31 이후면 C-2 규칙(두 구간), 이전이면 C-1(기존 3구간)
  const cStartV = V_START ? CAL.indexOf(V_START) : -1;
  const mkVB = (id: string, P0: VbP, nbs: [string, Partial<VbP>][]): Strat<VbP> => ({
    id, P0, nbs, signalDays: monthEndIdx.filter((c) => c >= cStartV), isSwap: () => true,
    targets: (c, held, P, m) => equalW(pickKeep(vbSorted(c, P), held, P.n, P.n * P.keepMult), 1 / P.n, m),
    pool: (c, P) => vbSorted(c, P),
    slip: (code, c, lag) => (rank200(Math.max(c - lag, 0)).rank.has(code) ? B5_BS_SLIP_K200 : B5_BS_SLIP_OTHER), vanish: "rule", vanishLoss: vbVanishLoss, wOf: (P) => 1 / P.n,
  });
  const requireStart = (): void => { if (cStartV < 0 || !monthEndIdx.includes(cStartV)) throw new Error(`V_START=${V_START || "(없음)"}이 월말 신호일이 아니다 — 중단`); };
  /** 연속 + 구간: C-2는 2016-05~2021-12 / 2022-01~2026-10-26(두 구간 모두 069500 우위일 때 B 통과), C-1은 기존 3구간. */
  const windowsV = (cS: number): Windows => {
    const from = CAL[cS + 1];
    if (V_CASE !== "C2") return windowsFor(cS);
    const NW: [string, Win][] = [[`구간 1 ${from}~${VB_C2_WINDOW1_TO}`, { from, to: VB_C2_WINDOW1_TO }], [`구간 2 ${VB_C2_WINDOW2_FROM}~${h.dataEnd}`, { from: VB_C2_WINDOW2_FROM, to: "9999-12-31" }]];
    const FULLX: Win = { from, to: "9999-12-31" };
    return { NW, FULL: FULLX, ALL: [...NW, [`연속 전체 ${from.slice(0, 7)}~${h.dataEnd.slice(0, 7)}`, FULLX]], noEx26: true, contamNote: "경고(오염): 이 구간(2011~2026)은 선행 연구에서 반복해 본 데이터다. 이 가설은 BS1·RT1·DS13 결과를 본 뒤 만든 것(선택 편향)이라 순수 검증이 아니다." };
  };
  const BSA_FOR_V: Strat<BsP> = { ...BS1, targets: (c, _held, P, m) => { const el = bsElig(c, P); return equalW(el, 1 / Math.max(el.length, 1), m); } };
  const mkVB1F = (): Strat<VbP> => ({ ...mkVB("VB1", VB1_P0, VB1_NB), id: "VB1F", nbs: [] });
  // =====================================================================================================================
  // 저PBR 대형주 VL1(316)·VL1C(317): VB1 정의 + 유니버스를 신호일 K200P(PIT) ∩ BS1 적격(이웃값: 시총 상위 300)으로 제한
  // =====================================================================================================================
  const vlMemo = new Map<string, string[]>();
  /** 유니버스 후보(PBR 확인 전): k200p = BS1 적격 ∩ 신호일 K200P(PIT), top300 = BS1 적격 중 신호일 시총 상위 V3_TOP_N. */
  const vlPool = (c: number, univ: VlUniv): string[] => {
    const el = bsElig(c, B5_BS_P0);
    if (univ === "k200p") { const k = rank200(c).rank; return el.filter((code) => k.has(code)); }
    return el.map((code) => ({ code, mc: mcAt(h.byCode.get(code) as S, c) })).sort((a, b) => b.mc - a.mc || (a.code < b.code ? -1 : 1)).slice(0, V3_TOP_N).map((x) => x.code);
  };
  /** 유니버스 ∩ PBR 있음을 PBR 오름차순(같으면 종목코드 순)으로. */
  const vlSorted = (c: number, P: VlP): string[] => {
    const key = `${c}|${P.univ}|${P.maxAge}`, hit = vlMemo.get(key);
    if (hit) return hit;
    const list: { code: string; pbr: number }[] = [];
    for (const code of vlPool(c, P.univ)) { const x = pbrAt(c, h.byCode.get(code) as S, P.maxAge); if (x.why === "ok") list.push({ code, pbr: x.pbr }); }
    const out = list.sort((a, b) => a.pbr - b.pbr || (a.code < b.code ? -1 : 1)).map((x) => x.code);
    vlMemo.set(key, out);
    return out;
  };
  const mkVL = (id: string, P0: VlP, nbs: [string, Partial<VlP>][]): Strat<VlP> => ({
    id, P0, nbs, signalDays: monthEndIdx.filter((c) => c >= cStartV), isSwap: () => true,
    targets: (c, held, P, m) => equalW(pickKeep(vlSorted(c, P), held, P.n, P.n * P.keepMult), 1 / P.n, m),
    pool: (c, P) => vlSorted(c, P),
    slip: (code, c, lag) => (rank200(Math.max(c - lag, 0)).rank.has(code) ? B5_BS_SLIP_K200 : B5_BS_SLIP_OTHER), vanish: "rule", vanishLoss: vbVanishLoss, wOf: (P) => 1 / P.n,
  });
  // =====================================================================================================================
  // 재무 품질(ROE) Q1(320)·QV1(321)·QV1C(322): ROE 정의는 lib/qualityRoe.ts(고정), 사전등록 docs/research/quality-prereg.md
  // =====================================================================================================================
  const loadRoeReps = async (): Promise<{ fin: Record<string, unknown>[]; pre: Record<string, unknown>[]; repsR: FinRep[]; repsPre: FinRep[] }> => {
    const isoD = (d: unknown): string => { const x = String(d ?? ""); return /^\d{8}$/.test(x) ? `${x.slice(0, 4)}-${x.slice(4, 6)}-${x.slice(6)}` : x.slice(0, 10); };
    const nn = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
    const finBuf = await cachedBytes(`${R_STORE_PREFIX}/fin.parquet`, () => downloadBuf(`${R_STORE_PREFIX}/fin.parquet`)), preBuf = await cachedBytes(VEQ_DATA_CACHE_NAME, () => downloadBuf(VEQ_DATA_FILE));
    if (!finBuf || !preBuf) throw new Error("재무 파일이 없다 — 중단");
    const fin = await decodeTable(finBuf), pre = await decodeTable(preBuf);
    const repsR: FinRep[] = fin.map((r) => ({ code: String(r.stock_code), year: Number(r.bsns_year), rc: String(r.reprt_code), fs: String(r.fs_div), rcept: isoD(r.rcept_dt), rceptNo: String(r.rcept_no), status: String(r.status), niC: nn(r.ni_c), niA: nn(r.ni_a), niP: nn(r.ni_p), niPA: nn(r.ni_pa), eqC: nn(r.eq_c) }));
    // 백필 행은 R fin에 같은 (종목, 사업연도, 보고서)가 있으면 R을 우선한다(같은 보고서를 두 번 세지 않는다).
    const have = new Set(repsR.map((r) => `${r.code}|${r.year}|${r.rc}`)), repsPre: FinRep[] = [];
    for (const r of pre) {
      const x = preRowToRep({ code: String(r.stock_code), kind: String(r.kind), year: Number(r.bsns_year), periodEnd: String(r.period_end), rceptNo: String(r.rcept_no), rcept: isoD(r.rcept_dt), basis: r.eq_total_basis === null || r.eq_total_basis === undefined ? null : String(r.eq_total_basis), eqTotal: nn(r.eq_total), niYtd: nn(r.ni_ytd), niPrev: nn(r.ni_prev_ytd), niMonths: nn(r.ni_months) });
      if (x && !have.has(`${x.code}|${x.year}|${x.rc}`)) repsPre.push(x);
    }
    return { fin, pre, repsR, repsPre };
  };
  let roeIdx: ReturnType<typeof makeRoeIndex> | undefined;
  const loadRoe = async (): Promise<void> => {
    const x = await loadRoeReps();
    roeIdx = makeRoeIndex([...x.repsR, ...x.repsPre]);
    console.log(`ROE 자료 적재: R fin ${x.repsR.length}행 + 2016 이전 백필 ${x.repsPre.length}행(R과 겹치는 보고서 제외), 종목 ${roeIdx.nStocks}개`);
  };
  const roeOf = (code: string, d: string, maxAge: number): RoeOut => (roeIdx as ReturnType<typeof makeRoeIndex>).roeAt(code, d, maxAge);

  // =====================================================================================================================
  // 배당(DV1·DV1C): DART alotMatter 수집본(research/dividend/dividend.parquet) · 배당수익률 · 연속성
  // =====================================================================================================================
  /** 한 (종목, 사업연도) 행. d0 = 그 사업연도 보통주 주당 현금배당금(당기), d1·d2 = 전기·전전기(같은 보고서). null = 숫자 아님. dash = 당기 표기가 "-"(무배당·해당 없음). */
  interface DivRec { fy: number; rcept: string; d0: number | null; d1: number | null; d2: number | null; kind: "num" | "dash" | "none" | "nocommon"; amended: boolean; no: string }
  const divBy = new Map<string, DivRec[]>();
  const divStat = { rows: 0, s000: 0, s013: 0, num: 0, dash: 0, nocommon: 0, none: 0, amended: 0 };
  const divRaw: { code: string; fy: number; status: string; rcept: string; raw: string; rows: string; d0: number | null; d1: number | null; d2: number | null }[] = [];
  /** 보통주 행 판별(사전등록 div-prereg.md §데이터 해석): "보통" 표기 행이 있으면 그 첫 행, 없으면 첫 행이 우선·종류 표기가 아닐 때 첫 행(원행 점검 dvraw: 보통·우선 표기가 같이 있는 12,468행에서 보통주가 첫 행인 경우 98.85%). */
  const divParse = (rows: string): { knd: string; tok: string[] }[] => rows.split(";").filter((x) => x !== "").map((x) => { const a = x.split("|"); return { knd: (a[0] ?? "").trim(), tok: [(a[1] ?? "").trim(), (a[2] ?? "").trim(), (a[3] ?? "").trim()] }; });
  const divNum = (t: string): number | null => { const u = t.replace(/,/g, ""); if (u === "" || u === "-") return null; const v = Number(u); return Number.isFinite(v) ? v : null; };
  const divPick = (ps: { knd: string; tok: string[] }[]): { knd: string; tok: string[] } | undefined => ps.find((x) => /보통/.test(x.knd)) ?? (ps.length > 0 && !ps.some((x) => /보통/.test(x.knd)) && !/우선|종류/.test(ps[0].knd) ? ps[0] : undefined);
  const loadDiv = async (): Promise<void> => {
    const buf = await cachedBytes("div_dividend.parquet", () => downloadBuf(DIV_DATA_FILE));
    if (!buf) throw new Error("research/dividend/dividend.parquet가 없다 — 중단");
    const nz = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
    let nStoredDiff = 0, nStoredSame = 0;
    for (const r of await decodeTable(buf)) {
      divStat.rows++;
      const status = String(r.status), code = String(r.stock_code), fy = Number(r.bsns_year), rcept = String(r.rcept_dt ?? ""), rows = String(r.dps_rows ?? "");
      const com = divPick(divParse(rows)), raw = com ? com.tok[0] : "", d0 = com ? divNum(com.tok[0]) : null, d1 = com ? divNum(com.tok[1]) : null, d2 = com ? divNum(com.tok[2]) : null;
      divRaw.push({ code, fy, status, rcept, raw, rows, d0, d1, d2 });
      if (status === "013") { divStat.s013++; continue; }
      if (status !== "000") continue;
      divStat.s000++;
      if (!rcept) continue;
      const sd = nz(r.dps_common); // 수집 시점 파서 값(보통 표기 행 또는 단일 행)과의 일관성 점검
      if (sd !== null) { if (sd === d0) nStoredSame++; else nStoredDiff++; }
      let kind: DivRec["kind"];
      if (d0 !== null) { kind = "num"; divStat.num++; }
      else if (raw === "-") { kind = "dash"; divStat.dash++; }
      else if (rows === "") { kind = "none"; divStat.none++; }
      else { kind = "nocommon"; divStat.nocommon++; }
      const am = String(r.amended ?? "") === "Y"; if (am) divStat.amended++;
      const a = divBy.get(code) ?? []; a.push({ fy, rcept, d0, d1, d2, kind, amended: am, no: String(r.rcept_no ?? "") }); divBy.set(code, a);
    }
    for (const a of divBy.values()) a.sort((x, y) => x.fy - y.fy || (x.rcept < y.rcept ? -1 : 1));
    console.log(`배당 자료 적재: 행 ${divStat.rows}(status 000 ${divStat.s000} · 013 ${divStat.s013}), 접수일 있는 000 행: 숫자 ${divStat.num} · 대시("-") ${divStat.dash} · 보통주 행 판별 불가 ${divStat.nocommon} · 배당 항목 없음 ${divStat.none} | 정정본 ${divStat.amended} | 종목 ${divBy.size}개 | 수집 시점 파서 값이 있던 행 ${nStoredSame + nStoredDiff}건 중 재해석과 같음 ${nStoredSame} · 다름 ${nStoredDiff}`);
  };
  type DivWhy = "ok" | "no_report" | "stale" | "no_common" | "no_value";
  interface DivOut { why: DivWhy; fy?: number; rcept?: string; dps?: number; d1?: number | null; d2?: number | null; age?: number }
  /** 접수일 < 신호일(접수일 다음 거래일부터 반영)인 보고서 중 사업연도가 가장 큰 것(같은 사업연도면 접수일이 늦은 것). 경과 maxAge일 초과면 "stale". 숫자 또는 "-"(= 무배당 0)이면 계산됨. */
  const divAt = (code: string, d: string, maxAge: number): DivOut => {
    const a = divBy.get(code);
    if (!a) return { why: "no_report" };
    let F: DivRec | undefined;
    for (const r of a) { if (r.rcept >= d) continue; if (!F || r.fy > F.fy || (r.fy === F.fy && r.rcept > F.rcept)) F = r; }
    if (!F) return { why: "no_report" };
    const age = dayDiffV(F.rcept, d);
    if (age > maxAge) return { why: "stale", fy: F.fy, rcept: F.rcept, age };
    if (F.kind === "nocommon" || F.kind === "none") return { why: "no_common", fy: F.fy, rcept: F.rcept, age };
    const dps = F.kind === "dash" ? 0 : F.d0;
    if (dps === null) return { why: "no_value", fy: F.fy, rcept: F.rcept, age };
    return { why: "ok", fy: F.fy, rcept: F.rcept, dps, d1: F.kind === "dash" ? null : F.d1, d2: F.kind === "dash" ? null : F.d2, age };
  };
  const qMemo = new Map<string, string[]>();
  /** BS1 적격 ∧ ROE 있음(∧ wP > 0이면 PBR 있음)을 점수 내림차순으로. wP = 0이면 ROE 순위만(Q1), 아니면 (wP × PBR 하위 백분위 + wR × ROE 상위 백분위) ÷ (wP + wR). 같으면 종목코드 순. */
  const qSorted = (c: number, P: QP): string[] => {
    const key = `${c}|${P.maxAge}|${P.wP}|${P.wR}`, hit = qMemo.get(key);
    if (hit) return hit;
    const d = CAL[c], list: { code: string; pbr: number; roe: number }[] = [];
    for (const code of bsElig(c, B5_BS_P0)) {
      const r = roeOf(code, d, P.maxAge);
      if (r.why !== "ok") continue;
      let pbr = Number.NaN;
      if (P.wP > 0) { const x = pbrAt(c, h.byCode.get(code) as S, P.maxAge); if (x.why !== "ok") continue; pbr = x.pbr; }
      list.push({ code, pbr, roe: r.roe as number });
    }
    let out: string[];
    if (P.wP === 0) out = list.sort((a, b) => b.roe - a.roe || (a.code < b.code ? -1 : 1)).map((x) => x.code);
    else {
      const pp = pctRank(list.map((x) => x.pbr)), pr = pctRank(list.map((x) => x.roe));
      out = list.map((x, k) => ({ code: x.code, sc: (P.wP * (1 - pp[k]) + P.wR * pr[k]) / (P.wP + P.wR) })).sort((a, b) => b.sc - a.sc || (a.code < b.code ? -1 : 1)).map((x) => x.code);
    }
    qMemo.set(key, out);
    return out;
  };
  const mkQ = (id: string, P0: QP, nbs: [string, Partial<QP>][]): Strat<QP> => ({
    id, P0, nbs, signalDays: monthEndIdx.filter((c) => c >= cStartV), isSwap: () => true,
    targets: (c, held, P, m) => equalW(pickKeep(qSorted(c, P), held, P.n, P.n * P.keepMult), 1 / P.n, m),
    pool: (c, P) => qSorted(c, P),
    slip: (code, c, lag) => (rank200(Math.max(c - lag, 0)).rank.has(code) ? B5_BS_SLIP_K200 : B5_BS_SLIP_OTHER), vanish: "rule", vanishLoss: vbVanishLoss, wOf: (P) => 1 / P.n,
  });
  // =====================================================================================================================
  // ROE 변화 EG1(335)·EGM1(336): 사전등록 docs/research/roechg-prereg.md, 기준값 lib/roeChgConfig.ts (ROE는 lib/qualityRoe.ts의 TTM 정의 그대로, 유니버스·체결·비용은 VB1·Q1과 같음, 모멘텀 점수는 RM1 rmScore)
  // =====================================================================================================================
  const egPrevMap = new Map<number, number>();
  /** 신호일(월말) c보다 EG_LAG_MONTHS개월 앞선 월말 인덱스(없으면 −1). */
  const egPrevC = (c: number): number => {
    if (!egPrevMap.size) monthEndIdx.forEach((x, j) => { if (j >= EG_LAG_MONTHS) egPrevMap.set(x, monthEndIdx[j - EG_LAG_MONTHS]); });
    return egPrevMap.get(c) ?? -1;
  };
  type EgRow = { code: string; roe: number; prev: number; chg: number };
  const egMemo = new Map<string, EgRow[]>();
  /** 신호일 c(ROE 기준일 CAL[c])와 1년 전 기준 인덱스 cp(ROE 기준일 CAL[cp])로: BS1 적격 ∩ ROE(지금)·ROE(1년 전) 둘 다 "계산됨"인 종목을 ROE 변화 내림차순(동점은 종목코드)으로. */
  const egRowsAt = (c: number, cp: number): EgRow[] => {
    if (cp < 0) return [];
    const key = `${c}|${cp}`, hit = egMemo.get(key);
    if (hit) return hit;
    const out: EgRow[] = [], d = CAL[c], dp = CAL[cp];
    for (const code of bsElig(c, B5_BS_P0)) {
      const a = roeOf(code, d, EG1_P0.maxAge);
      if (a.why !== "ok") continue;
      const b = roeOf(code, dp, EG1_P0.maxAge);
      if (b.why !== "ok") continue;
      out.push({ code, roe: a.roe as number, prev: b.roe as number, chg: (a.roe as number) - (b.roe as number) });
    }
    out.sort((x, y) => y.chg - x.chg || (x.code < y.code ? -1 : 1));
    egMemo.set(key, out);
    return out;
  };
  type EgmRow = EgRow & { sc: number; rC: number; rM: number; avg: number };
  const egmMemo = new Map<string, EgmRow[]>();
  /** EGM1: EG1 후보 ∩ RM1 점수 계산 가능, (ROE 변화 순위 + 모멘텀 순위) ÷ 2 오름차순(동점은 ROE 변화 순위 → 종목코드). */
  const egmRowsAt = (c: number, cp: number): EgmRow[] => {
    const key = `${c}|${cp}`, hit = egmMemo.get(key);
    if (hit) return hit;
    const base = egRowsAt(c, cp).map((x) => ({ ...x, sc: rmScore(h.byCode.get(x.code) as S, c, EGM1_P0.rm) })).filter((x) => Number.isFinite(x.sc));
    const rC = new Map(base.map((x, k) => [x.code, k + 1] as [string, number])), rM = new Map([...base].sort((a, b) => b.sc - a.sc || (a.code < b.code ? -1 : 1)).map((x, k) => [x.code, k + 1] as [string, number]));
    const out = base.map((x) => ({ ...x, rC: rC.get(x.code) as number, rM: rM.get(x.code) as number, avg: ((rC.get(x.code) as number) + (rM.get(x.code) as number)) / 2 })).sort((a, b) => a.avg - b.avg || a.rC - b.rC || (a.code < b.code ? -1 : 1));
    egmMemo.set(key, out);
    return out;
  };
  const egSorted = (c: number): string[] => egRowsAt(c, egPrevC(c)).map((x) => x.code);
  const egmSorted = (c: number): string[] => egmRowsAt(c, egPrevC(c)).map((x) => x.code);
  /** shift > 0(정보용 견고성 점검): 첫 신호일 뒤 월 신호일을 shift 거래일 앞당기고, 1년 전 기준일도 같은 만큼 앞당긴다. */
  const mkEG = (id: string, P0: EgP, nbs: [string, Partial<EgP>][], withMom: boolean, o: { shift?: number } = {}): Strat<EgP> => {
    const shift = o.shift ?? 0, first = monthEndIdx.find((x) => x >= cStartV) as number;
    const meOf = (c: number): number => (shift === 0 || c === first ? c : c + shift);
    const cpOf = (c: number): number => { const cp = egPrevC(meOf(c)); return cp < 0 ? -1 : meOf(c) === c ? cp : cp - shift; };
    const sorted = (c: number): string[] => (withMom ? egmRowsAt(c, cpOf(c)) : egRowsAt(c, cpOf(c))).map((x) => x.code);
    return {
      id, P0, nbs, signalDays: monthEndIdx.filter((c) => c >= cStartV).map((c) => (shift > 0 && c > first ? c - shift : c)), isSwap: () => true,
      targets: (c, held, P, m) => equalW(pickKeep(sorted(c), held, P.n, P.n * P.keepMult), 1 / P.n, m),
      pool: (c) => sorted(c),
      slip: (code, c, lag) => (rank200(Math.max(c - lag, 0)).rank.has(code) ? B5_BS_SLIP_K200 : B5_BS_SLIP_OTHER), vanish: "rule", vanishLoss: vbVanishLoss, wOf: (P) => 1 / P.n,
    };
  };
  // =====================================================================================================================
  // 배당 DV1(341)·DV1C(342): 사전등록 docs/research/div-prereg.md, 기준값 lib/dividendTestConfig.ts (배당 자료 = research/dividend/dividend.parquet, 유니버스·체결·비용은 VB1·Q1·EG1과 같음)
  // =====================================================================================================================
  type DvRow = { code: string; yld: number; dps: number; fy: number; rcept: string };
  const dvMemo = new Map<string, DvRow[]>();
  /**
   * 신호일 c: BS1 적격 ∩ 배당 계산됨(divAt "ok": 접수일 < 신호일, 경과 maxAge일 이내, 보통주 당기 값 숫자 또는 "-") ∩ 배당 연속성(직전 3개 사업연도 = 가장 최근 보고서의 당기·전기·전전기 보통주 주당 현금배당금이 모두 > 0)
   * ∩ 순이익 TTM > 0 ∧ 자본 > 0(Q1 roeAt "ok") ∩ 원종가 > 0. 배당수익률 = 주당 현금배당금(당기) ÷ 신호일 원종가, 내림차순(동점은 종목코드).
   */
  const dvRowsAt = (c: number, P: DvP): DvRow[] => {
    const key = `${c}|${P.maxAge}`, hit = dvMemo.get(key);
    if (hit) return hit;
    const out: DvRow[] = [], d = CAL[c];
    for (const code of bsElig(c, B5_BS_P0)) {
      const o = divAt(code, d, P.maxAge);
      if (o.why !== "ok" || !((o.dps as number) > 0 && (o.d1 ?? 0) > 0 && (o.d2 ?? 0) > 0)) continue;
      if (roeOf(code, d, P.maxAge).why !== "ok") continue;
      const s = h.byCode.get(code) as S, px = s.raw[s.idx.get(d) as number];
      if (!(px > 0)) continue;
      out.push({ code, yld: (o.dps as number) / px, dps: o.dps as number, fy: o.fy as number, rcept: o.rcept as string });
    }
    out.sort((x, y) => y.yld - x.yld || (x.code < y.code ? -1 : 1));
    dvMemo.set(key, out);
    return out;
  };
  const dvSorted = (c: number, P: DvP): string[] => dvRowsAt(c, P).map((x) => x.code);
  /** shift > 0(정보용 견고성 점검): 첫 신호일 뒤 월 신호일을 shift 거래일 앞당긴다(신호일의 배당·ROE는 그 신호일 기준으로 다시 계산한다). */
  const mkDV = (id: string, P0: DvP, nbs: [string, Partial<DvP>][], o: { shift?: number } = {}): Strat<DvP> => {
    const shift = o.shift ?? 0, first = monthEndIdx.find((x) => x >= cStartV) as number;
    return {
      id, P0, nbs, signalDays: monthEndIdx.filter((c) => c >= cStartV).map((c) => (shift > 0 && c > first ? c - shift : c)), isSwap: () => true,
      targets: (c, held, P, m) => equalW(pickKeep(dvSorted(c, P), held, P.n, P.n * P.keepMult), 1 / P.n, m),
      pool: (c, P) => dvSorted(c, P),
      slip: (code, c, lag) => (rank200(Math.max(c - lag, 0)).rank.has(code) ? B5_BS_SLIP_K200 : B5_BS_SLIP_OTHER), vanish: "rule", vanishLoss: vbVanishLoss, wOf: (P) => 1 / P.n,
    };
  };
  // =====================================================================================================================
  // 신고가 돌파 보유 WR1(343)·WR1C(344): 사전등록 docs/research/trendhold-prereg.md, 기준값 lib/trendHoldConfig.ts (슬롯 시뮬레이터 = TS1과 같은 엔진, 신호 창·시작 틀·데이터 표준·C 형태만 다름)
  // =====================================================================================================================
  const cW = CAL.indexOf(WR_START_SIGNAL);
  const wrCfg = (P: WrP) => ({ slip: L_SLIPPAGE, maxPos: P.slots, capFrac: WR_CAP, cooldown: 0 });
  /** 신호일 c: K200P(PIT) 종목 중 오늘 종가 > 직전 win거래일(당일 제외) 최고 종가, 창 안 가격 행 ≥ minValid, 오늘 가격 행 있음. K200P 순위(시총 큰 순) 그대로 반환. */
  const wrSignals = (c: number, P: WrP): S[] => {
    const out: S[] = [];
    if (c - P.win < 0) return out;
    for (const s of rank200(c).list) {
      if (rowAt(s, c) === undefined) continue;
      if (nRows(s, c - P.win, c - 1) < P.minValid) continue;
      // 창 최고 종가는 창 안 실제 가격 행만으로 구한다(행 없는 날의 앞채움 값은 창 이전 종가일 수 있어 쓰지 않는다 — 사전 점검 run 46221473251에서 발견·수정, 시험 전).
      const a = al(s);
      let mx = Number.NEGATIVE_INFINITY;
      for (let k = c - P.win; k <= c - 1; k++) if (rowAt(s, k) !== undefined && a[k] > mx) mx = a[k];
      if (a[c] > mx) out.push(s);
    }
    return out;
  };
  const wrPool = (c: number, P: WrP): S[] => rank200(c).list.filter((s) => { const i = rowAt(s, c); return i !== undefined && s.vol[i] > 0 && c - P.win >= 0 && nRows(s, c - P.win, c - 1) >= P.minValid; });
  const wrExit = (P: WrP) => (p: SimPos, _c: number, i: number | undefined): string | null => (i !== undefined && p.s.close[i] <= p.peak * (1 - P.stop) ? `손절(고점 −${f2(P.stop * 100)}%)` : null);
  const runWR = (P: WrP, o: { lag: number; replace?: Set<string>; detail?: boolean }): SimRun => simSlots(env(cW), wrCfg(P), { candsOf: (c) => wrSignals(c, P).map((s) => ({ s, code: s.code })), exitReason: wrExit(P) }, { lag: o.lag, replace: o.replace, detail: o.detail });
  const randomWR = (P: WrP, rng: () => number, ob: Map<number, number>): SimRun => simSlots(env(cW), wrCfg(P), {
    candsOf: (c, held, blocked) => {
      const n = ob.get(c) ?? 0;
      if (!n) return [];
      const pl = wrPool(c, P).filter((s) => !held(s.code) && !blocked(s.code)), out: SimCand[] = [];
      while (out.length < n && pl.length) { const s = pl.splice(Math.floor(rng() * pl.length), 1)[0]; out.push({ s, code: s.code }); }
      return out;
    },
    exitReason: wrExit(P),
  }, { lag: 1 });
  const wrGateTitle = "K200P(PIT) 종목 종가가 직전 252거래일 최고 종가(당일 제외)를 넘으면 신호, 다음 거래일 종가에 min(평가액의 5%, 현금)으로 진입(최대 20종목, 같은 날 신호 과다 시 시총 큰 순), 진입 후 최고 종가 대비 −25% 이하이면 다음 거래일 종가에 전량 청산, 재조정·다른 청산 없음";
  const mkWR = (id: string, trial: number, Wx: Windows): CandSpec => {
    const P0 = WR1_P0;
    const nbs = WR_NB.map(([lb, ch]) => ({ label: lb, run: () => runWR({ ...P0, ...ch }, { lag: 1 }) }));
    return {
      id, trial, title: `${id}: ${wrGateTitle}`, defense: false, capFrac: WR_CAP, fDenominator: WR_F_DENOMINATOR, ref: { id: "069500", run: bhAll },
      hRule: (full, rb) => { const a = hVs(full, rb); return { ok: a.ok, note: `[사전등록: 069500만 판정] 069500 ${f2(rb.cagr)} / ${f2(rb.mdd)} → ${a.ok ? "O" : "X"} (${a.text})` }; },
      run: (o) => runWR(P0, o), neighbors: nbs, random: (rng, ob) => randomWR(P0, rng, ob),
      reasons: [`손절(고점 −${f2(P0.stop * 100)}%)`], label,
      extra: (run) => {
        gateNotes(id, trial, nbs.length);
        const closed = run.trades.filter((t) => CAL[t.exitC] >= Wx.FULL.from);
        const hold = closed.map((t) => t.exitC - t.entryC), stops = closed.filter((t) => t.reason.startsWith("손절"));
        const give = stops.map((t) => ((t.peakAdj - t.exitAdj) / t.peakAdj) * 100);
        console.log(`${id} 보고: 평균 보유 일수 ${f2(avg(hold))}(중앙값 ${f2(median(hold))}), 닫힌 거래 ${closed.length}건 중 손절 ${stops.length}건, 손절 시 고점 대비 평균 반납 폭 ${f2(avg(give))}%(중앙값 ${f2(median(give))}%), 손절 거래 평균 수익률 ${f2(avg(stops.map((t) => (t.proceeds / t.spend - 1) * 100)))}% | 평균 보유 종목 수 ${f2(avg(run.nPos))} · 평균 투자 비중 ${f2(avg(run.inv) * 100)}%(현금 ${f2((1 - avg(run.inv)) * 100)}%)`);
        reportCommon({ id, trial, cS: cW, Wx, sleeveW: 1, trades: run.trades, open: [] }, run);
      },
    };
  };
  /** WR1C: DS6 코어(같은 코드·같은 캐시) 40% + WR1 위성 60%, 월 신호일 종가에 코어:WR1 비율만 40:60으로 맞춰 다음 거래일 종가에 옮김(combineN, 이동 비용 CS_MOVE_COST). WR1 내부 종목은 건드리지 않는다. */
  const mkWRC = (id: string, trial: number, Wx: Windows, monthlySig: ReadonlySet<string>): CandSpec => {
    const P0 = WR1_P0, from = Wx.FULL.from, [wC, wS] = WR1C_W;
    const comb = (core: Sl, sat: Sl): { run: SimRun; moved: number[] } => combineN([core, sat], [wC, wS], CS_MOVE_COST, monthlySig);
    const coreSlOf = (lag: number, repl?: Set<string>): { run: CoreRun; sl: Sl } => { const x = coreOf(2, undefined, lag, { repl }); return { run: x.run, sl: sliceSl(x.sl, from) }; };
    const baseSat = runWR(P0, { lag: 1, detail: true });
    const satOrders = new Map<number, number>();
    for (const c of baseSat.entryCs) satOrders.set(c - 1, (satOrders.get(c - 1) ?? 0) + 1);
    const build2 = (P: WrP, o: { lag: number; replSat?: boolean; replCore?: boolean }): { res: { run: SimRun; moved: number[] }; sat: SimRun; core: CoreRun } => {
      const sat = runWR(P, { lag: o.lag, detail: true, replace: o.replSat ? topRepl(baseSat, from) : undefined });
      const cx = o.replCore ? coreSlOf(1, coreReplSet(coreOf(2, undefined, 1).run)) : coreSlOf(o.lag);
      return { res: comb(cx.sl, slFromRun(sat as unknown as RebalRun)), sat, core: cx.run };
    };
    const base = build2(P0, { lag: 1 });
    const merge = (b: ReturnType<typeof build2>): SimRun => {
      const r: SimRun = { ...b.res.run };
      r.trades = [...b.sat.trades.map((t) => ({ ...t, vAtEntry: t.vAtEntry / wS })), ...b.core.trades.map((t) => ({ ...t, vAtEntry: t.vAtEntry / wC }))];
      r.entryCs = [...b.sat.entryCs, ...b.core.entryCs]; r.haltSkip = b.sat.haltSkip + b.core.haltSkip; r.exitDefer = b.sat.exitDefer + b.core.exitDefer;
      return r;
    };
    const nbs = WR_NB.map(([lb, ch]) => ({ label: lb, run: () => build2({ ...P0, ...ch }, { lag: 1 }).res.run }));
    return {
      id, trial, title: `${id}: DS6 코어 40% + WR1 60%, 월 리밸런스에서 코어:WR1 비율만 조정(WR1 내부 종목은 그대로)`, defense: false, capFrac: WR_CAP, fDenominator: WR_F_DENOMINATOR, ref: { id: "069500", run: bhAll },
      hRule: (full, rb) => { const a = hVs(full, rb); return { ok: a.ok, note: `[사전등록: 069500만 판정] 069500 ${f2(rb.cagr)} / ${f2(rb.mdd)} → ${a.ok ? "O" : "X"} (${a.text})` }; },
      run: (o) => (o.replace ? merge(build2(P0, { lag: 1, replSat: true })) : merge(build2(P0, { lag: o.lag }))),
      neighbors: nbs,
      random: (rng) => comb(coreSlOf(1).sl, slFromRun(randomWR(P0, rng, satOrders) as unknown as RebalRun)).run,
      reasons: [`손절(고점 −${f2(P0.stop * 100)}%)`], label,
      extra: (run) => {
        gateNotes(id, trial, nbs.length);
        console.log(`${id} 게이트 E 해석(사전등록, DS8·DS9와 같음): 위성의 닫힌 거래 중 손익 상위 3개를 069500 수익률로 바꾼 위성 + 실제 코어를 같은 합성 규칙으로 돌린 연속 전체 CAGR ≥ 069500. F: 위성 무작위 대조를 실제 코어(고정)와 40:60 월 합성. G: 위성+코어 진입 합.`);
        reportCommon({ id, trial, cS: cW, Wx, sleeveW: wS, trades: [...baseSat.trades], open: [], extraLines: (r) => ds6GateLine(id, Wx, r) }, run);
        console.log(`${id} 코어-위성 리밸 이동 금액 연 % ${f2(base.res.moved.reduce((a, x) => a + x, 0) * 100 / Math.max((Date.parse(h.dataEnd) - Date.parse(from)) / 86_400_000 / 365.25, 1e-9))}, 위성 단독(같은 구간) CAGR/MDD ${cellS(slFromRun(baseSat as unknown as RebalRun), Wx.FULL)} | 코어 단독 ${cellS(sliceSl(coreOf(2, undefined, 1).sl, from), Wx.FULL)}`);
      },
    };
  };
  // =====================================================================================================================
  // 코어 이동평균 필터 CF1(345)·CF2(346): 사전등록 docs/research/corefilter-prereg.md, 기준값 lib/coreFilterConfig.ts (코어 종목별 필터는 lib/ds13Engine.ts simCore의 filter 옵션, 위성·합성은 DS13L·RM1SC 그대로)
  // =====================================================================================================================
  const cfOpt = (P: CfP, extra: Partial<CoreFilterOpt> = {}): CoreFilterOpt => ({ win: P.win, buf: P.buf, minValidFrac: P.minValidFrac, ...extra });
  /** CF1 = DS13L 구조, CF2 = RM1SC 구조. parts(lag, o) = 그 구조를 코어 필터 옵션·대체 집합으로 한 번 돌린 결과. */
  const cfParts = (which: "CF1" | "CF2", Wx: Windows) => {
    const from = Wx.FULL.from;
    if (which === "CF1") {
      const d = d13Of("LV1", cW, Wx), W0 = d.W0;
      const parts = (lag: number, o: { coreFilt?: CoreFilterOpt; repl?: { sat: Set<string>; low: Set<string>; core: Set<string> } } = {}) => {
        const b = d.build({ lag, coreFilt: o.coreFilt, repl: o.repl ? { rm: o.repl.sat, low: o.repl.low, core: o.repl.core } : undefined });
        return { res: b.res, core: b.core, sls: b.sls, satTrades: [{ list: b.rm.trades, w: W0[1] }, { list: b.low.trades, w: W0[2] }], coreW: W0[0], sat: b.rm, low: b.low, merge: () => d.merge(b) };
      };
      return { from, W0: [...W0] as number[], sigSet: d.sigSet, parts };
    }
    const sigSet = new Set(monthEndIdx.filter((c) => c > cW).map((c) => CAL[c]));
    const parts = (lag: number, o: { coreFilt?: CoreFilterOpt; repl?: { sat: Set<string>; low: Set<string>; core: Set<string> } } = {}) => {
      const x = rm1scOf(cW, Wx, { lag, replace: o.repl?.sat, coreFilter: o.coreFilt, coreRepl: o.repl?.core });
      const merge = (): SimRun => {
        const r: SimRun = { ...x.res.run };
        r.trades = [...x.sat.trades.map((t) => ({ ...t, vAtEntry: t.vAtEntry / (1 - B5_CORE_W) })), ...x.core.trades.map((t) => ({ ...t, vAtEntry: t.vAtEntry / B5_CORE_W }))];
        r.entryCs = [...x.sat.entryCs, ...x.core.entryCs]; r.haltSkip = x.sat.haltSkip + x.core.haltSkip; r.exitDefer = x.sat.exitDefer + x.core.exitDefer;
        return r;
      };
      return { res: x.res, core: x.core, sls: x.sls, satTrades: [{ list: x.sat.trades, w: 1 - B5_CORE_W }], coreW: B5_CORE_W, sat: x.sat, low: undefined as SimRun | undefined, merge };
    };
    return { from, W0: [B5_CORE_W, 1 - B5_CORE_W] as number[], sigSet, parts };
  };
  const mkCF = (id: string, trial: number, which: "CF1" | "CF2", Wx: Windows): CandSpec => {
    const P0 = CF_P0, F = cfParts(which, Wx), { from, W0, sigSet } = F, f0 = cfOpt(P0);
    const base = F.parts(1, { coreFilt: f0 });
    const nbs = CF_NB.map(([lb, ch]) => ({ label: lb, run: () => F.parts(1, { coreFilt: cfOpt({ ...P0, ...ch }) }).merge() }));
    const topReplCF = (): { sat: Set<string>; low: Set<string>; core: Set<string> } => {
      const arr: { k: "sat" | "low" | "core"; key: string; pnl: number }[] = [];
      base.satTrades.forEach((st, j) => { for (const t of st.list) if (CAL[t.exitC] >= from) arr.push({ k: which === "CF1" && j === 1 ? "low" : "sat", key: `${t.code}|${t.entryC}`, pnl: pnlS(t) * st.w }); });
      for (const t of base.core.trades) if (CAL[t.exitC] >= from) arr.push({ k: "core", key: `${t.code}|${t.entryC}`, pnl: pnlS(t) * base.coreW });
      arr.sort((a, b) => b.pnl - a.pnl);
      const top = arr.slice(0, F_E_TOP_TRADES), pick = (k: string): Set<string> => new Set(top.filter((x) => x.k === k).map((x) => x.key));
      return { sat: pick("sat"), low: pick("low"), core: pick("core") };
    };
    const spans = (base.core as CoreRun).spans;
    let kDraw = 0;
    return {
      id, trial, title: `${id}: ${which === "CF1" ? "DS13L 구조(코어 40% + RM1 위성 30% + LV1 위성 30%)" : "RM1SC 구조(코어 40% + RM1S 60%, 손절 −20%)"}에서 코어 종목별 200일 이동평균 필터(±2% 완충, 현금 종목 비중 재배분 없음), 매일 판단·다음 거래일 종가 체결, 위성·월 합성은 그대로`, defense: false, capFrac: 0.015, fDenominator: CF_F_DENOMINATOR, ref: { id: "069500", run: bhAll },
      hRule: (full, rb) => { const a = hVs(full, rb); return { ok: a.ok, note: `[사전등록: 069500만 판정] 069500 ${f2(rb.cagr)} / ${f2(rb.mdd)} → ${a.ok ? "O" : "X"} (${a.text})` }; },
      run: (o) => (o.replace ? F.parts(1, { coreFilt: f0, repl: topReplCF() }).merge() : F.parts(o.lag, { coreFilt: f0 }).merge()),
      neighbors: nbs,
      random: (rng) => {
        const draw = new Map<string, Uint8Array>();
        for (const sp of spans) {
          const n = sp.states.length, r = Math.floor(rng() * n);
          let a = draw.get(sp.code);
          if (!a) { a = new Uint8Array(CAL.length).fill(2); draw.set(sp.code, a); }
          for (let k = 0; k < n; k++) a[sp.from + k] = sp.states[(k + r) % n];
        }
        const ov = (code: string, c: number): boolean | undefined => { const a = draw.get(code); if (!a || a[c] === 2) return undefined; return a[c] === 1; };
        const cx = coreOf(2, undefined, 1, { filter: cfOpt(P0, { override: ov }) }), coreSl = sliceSl(cx.sl, from);
        return combineN([coreSl, ...base.sls.slice(1)], W0, CS_MOVE_COST, sigSet).run;
      },
      reasons: ["순위 밖", "목표 0", "폐지", "폐지(전액 손실)", "시총 순위 밖", "필터 현금", "기간 끝 평가"], label,
      extra: (run) => {
        void kDraw;
        gateNotes(id, trial, nbs.length);
        console.log(`${id} 게이트 E 해석(사전등록): 닫힌 거래 중 계좌 기준 손익 상위 3개(위성 + 코어 레그 통틀어)를 069500 수익률로 바꾼 연속 전체 CAGR ≥ 069500. F: 코어 종목별 편입 구간 안에서 실제 상태열을 무작위 순환 이동(보유·현금 일수·전환 횟수 보존)해 같은 코어 구성·같은 위성으로 월 합성, ${CF_F_DRAWS}회(시드 ${CF_F_SEED}), 백분위 ≥ 95(참고선 97.50). G: 위성 진입 + 코어 레그 진입 합. C: 코어 상태 체결·위성·월 재조정 모두 +1거래일.`);
        const cr = base.core as CoreRun, yrs = Math.max((Date.parse(h.dataEnd) - Date.parse(from)) / 86_400_000 / 365.25, 1e-9);
        const nFlip = cr.flips.filter((x) => CAL[x.c] >= from).length, coreCash = 1 - avg(base.sls[0].inv);
        console.log(`${id} 코어 필터: 전환 체결 ${nFlip}회(연평균 ${f2(nFlip / yrs)}회, 보유→현금 ${cr.flips.filter((x) => CAL[x.c] >= from && x.to === "cash").length} · 현금→보유 ${cr.flips.filter((x) => CAL[x.c] >= from && x.to === "hold").length}), 평균 코어 현금 비중 ${f2(coreCash * 100)}%(코어 안; 계좌 대비 ${f2(coreCash * W0[0] * 100)}%), 코어 편입 구간 ${cr.spans.length}개, 코어 레그 진입 ${cr.entryCs.length}건 | 코어 단독(같은 구간) ${cellS(base.sls[0], Wx.FULL)}`);
        const contrib = new Map<string, { pct: number; days: number }>();
        for (const x of [base.sat as unknown as RebalRun, base.low as unknown as RebalRun | undefined]) if (x && (x as RebalRun).contrib) { const w = x === base.sat ? W0[1] : W0[2]; for (const [code, v] of (x as RebalRun).contrib) { const o = contrib.get(code); contrib.set(code, { pct: (o?.pct ?? 0) + v.pct * w, days: (o?.days ?? 0) + v.days }); } }
        reportCommon({ id, trial, cS: cW, Wx, sleeveW: 1, contrib, trades: [...base.satTrades.flatMap((x) => x.list), ...base.core.trades], open: [...((base.sat as RebalRun).open ?? []), ...(((base.low as RebalRun | undefined)?.open) ?? [])], extraLines: (r) => ds6GateLine(id, Wx, r) }, run);
      },
    };
  };
  // =====================================================================================================================
  // 코어 확장 CW1(347)·CW2(348): 사전등록 docs/research/corewide-prereg.md, 기준값 lib/coreWideConfig.ts (코어 구성만 시총 상위 5종목·상한 50%로 바꾼다: lib/ds13Engine.ts의 코어 N·capW 옵션, 위성·합성은 DS13L·RM1SC 그대로)
  // =====================================================================================================================
  const cwSpec = (P: CwP): CoreSpec => ({ N: P.n, capW: P.cap });
  const cwParts = (which: "CW1" | "CW2", Wx: Windows) => {
    const from = Wx.FULL.from;
    if (which === "CW1") {
      const d = d13Of("LV1", cW, Wx), W0 = d.W0;
      const parts = (lag: number, o: { spec?: CoreSpec; repl?: { sat: Set<string>; low: Set<string>; core: Set<string> } } = {}) => {
        const b = d.build({ lag, coreSpec: o.spec, repl: o.repl ? { rm: o.repl.sat, low: o.repl.low, core: o.repl.core } : undefined });
        return { res: b.res, core: b.core, sls: b.sls, satTrades: [{ list: b.rm.trades, w: W0[1] }, { list: b.low.trades, w: W0[2] }], coreW: W0[0], sat: b.rm, low: b.low, merge: () => d.merge(b) };
      };
      return { from, W0: [...W0] as number[], sigSet: d.sigSet, parts };
    }
    const sigSet = new Set(monthEndIdx.filter((c) => c > cW).map((c) => CAL[c]));
    const parts = (lag: number, o: { spec?: CoreSpec; repl?: { sat: Set<string>; low: Set<string>; core: Set<string> } } = {}) => {
      const x = rm1scOf(cW, Wx, { lag, replace: o.repl?.sat, coreSpec: o.spec, coreRepl: o.repl?.core });
      const merge = (): SimRun => {
        const r: SimRun = { ...x.res.run };
        r.trades = [...x.sat.trades.map((t) => ({ ...t, vAtEntry: t.vAtEntry / (1 - B5_CORE_W) })), ...x.core.trades.map((t) => ({ ...t, vAtEntry: t.vAtEntry / B5_CORE_W }))];
        r.entryCs = [...x.sat.entryCs, ...x.core.entryCs]; r.haltSkip = x.sat.haltSkip + x.core.haltSkip; r.exitDefer = x.sat.exitDefer + x.core.exitDefer;
        return r;
      };
      return { res: x.res, core: x.core, sls: x.sls, satTrades: [{ list: x.sat.trades, w: 1 - B5_CORE_W }], coreW: B5_CORE_W, sat: x.sat, low: undefined as SimRun | undefined, merge };
    };
    return { from, W0: [B5_CORE_W, 1 - B5_CORE_W] as number[], sigSet, parts };
  };
  /** 월말 인덱스 중 c 이하 가장 가까운 값(없으면 −1). */
  const meLast = new Int32Array(CAL.length).fill(-1);
  { let k = 0; for (let c = 0; c < CAL.length; c++) { while (k < monthEndIdx.length && monthEndIdx[k] <= c) k++; meLast[c] = k > 0 ? monthEndIdx[k - 1] : -1; } }
  const mkCW = (id: string, trial: number, which: "CW1" | "CW2", Wx: Windows): CandSpec => {
    const P0 = CW_P0, F = cwParts(which, Wx), { from, W0, sigSet } = F, spec0 = cwSpec(P0);
    const base = F.parts(1, { spec: spec0 });
    const nbs = CW_NB.map(([lb, ch]) => ({ label: lb, run: () => F.parts(1, { spec: cwSpec({ ...P0, ...ch }) }).merge() }));
    const topReplCW = (): { sat: Set<string>; low: Set<string>; core: Set<string> } => {
      const arr: { k: "sat" | "low" | "core"; key: string; pnl: number }[] = [];
      base.satTrades.forEach((st, j) => { for (const t of st.list) if (CAL[t.exitC] >= from) arr.push({ k: which === "CW1" && j === 1 ? "low" : "sat", key: `${t.code}|${t.entryC}`, pnl: pnlS(t) * st.w }); });
      for (const t of base.core.trades) if (CAL[t.exitC] >= from) arr.push({ k: "core", key: `${t.code}|${t.entryC}`, pnl: pnlS(t) * base.coreW });
      arr.sort((a, b) => b.pnl - a.pnl);
      const top = arr.slice(0, F_E_TOP_TRADES), pick = (k: string): Set<string> => new Set(top.filter((x) => x.k === k).map((x) => x.key));
      return { sat: pick("sat"), low: pick("low"), core: pick("core") };
    };
    return {
      id, trial, title: `${id}: ${which === "CW1" ? "DS13L 구조(코어 40% + RM1 위성 30% + LV1 위성 30%)" : "RM1SC 구조(코어 40% + RM1S 60%, 손절 −20%)"}에서 코어를 월말 K200P 시총 상위 5종목(시총 비중, 종목당 상한 50%)으로 교체, 위성·월 합성은 그대로`, defense: false, capFrac: 0.015, fDenominator: CW_F_DENOMINATOR, ref: { id: "069500", run: bhAll },
      hRule: (full, rb) => { const a = hVs(full, rb); return { ok: a.ok, note: `[사전등록: 069500만 판정] 069500 ${f2(rb.cagr)} / ${f2(rb.mdd)} → ${a.ok ? "O" : "X"} (${a.text})` }; },
      run: (o) => (o.replace ? F.parts(1, { spec: spec0, repl: topReplCW() }).merge() : F.parts(o.lag, { spec: spec0 }).merge()),
      neighbors: nbs,
      random: (rng) => {
        const drawn = new Map<number, S[]>();
        const topOv = (c: number): S[] => {
          const m = meLast[c];
          if (m < 0) return E.megaAt(c, 60).list;
          let l = drawn.get(m);
          if (!l) {
            const pool = [...E.megaAt(m, 60).list.slice(0, CW_F_POOL)], pick: S[] = [];
            while (pick.length < P0.n && pool.length) pick.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
            const order = new Map(E.megaAt(m, 60).list.map((s, k) => [s.code, k] as [string, number]));
            l = pick.sort((a, b) => (order.get(a.code) as number) - (order.get(b.code) as number));
            drawn.set(m, l);
          }
          return l;
        };
        const cx = coreOf(P0.n, P0.cap, 1, { topOverride: topOv }), coreSl = sliceSl(cx.sl, from);
        return combineN([coreSl, ...base.sls.slice(1)], W0, CS_MOVE_COST, sigSet).run;
      },
      reasons: ["순위 밖", "목표 0", "폐지", "폐지(전액 손실)", "시총 순위 밖", "기간 끝 평가"], label,
      extra: (run) => {
        gateNotes(id, trial, nbs.length);
        console.log(`${id} 게이트 E 해석(사전등록): 닫힌 거래 중 계좌 기준 손익 상위 3개(위성 + 코어 레그 통틀어)를 069500 수익률로 바꾼 연속 전체 CAGR ≥ 069500. F: 월말마다 K200P(PIT) 시총 상위 ${CW_F_POOL}종목 중 ${P0.n}종목을 무작위로 코어로 삼고(같은 시총 비율·상한·교체 5거래일 확인) 같은 위성으로 월 합성, ${CW_F_DRAWS}회(시드 ${CW_F_SEED}), 백분위 ≥ 95(참고선 97.50). G: 위성 진입 + 코어 진입 합. C: 코어·위성·월 재조정 모두 +1거래일.`);
        const cr = base.core as CoreRun, yrs = Math.max((Date.parse(h.dataEnd) - Date.parse(from)) / 86_400_000 / 365.25, 1e-9);
        console.log(`${id} 코어: 편입·교체 체결 이벤트 ${cr.events.length}회, 코어 레그 진입 ${cr.entryCs.length}건(연평균 ${f2(cr.entryCs.length / yrs)}건), 코어 평균 보유 종목 수 ${f2(avg(base.sls[0].nPos))}, 코어 안 단일 종목 최대 비중 평균 ${f2(avg(base.sls[0].wMax.filter(Number.isFinite)) * 100)}% | 코어 단독(같은 구간) ${cellS(base.sls[0], Wx.FULL)}`);
        const contrib = new Map<string, { pct: number; days: number }>();
        for (const x of [base.sat as unknown as RebalRun, base.low as unknown as RebalRun | undefined]) if (x && (x as RebalRun).contrib) { const w = x === base.sat ? W0[1] : W0[2]; for (const [code, v] of (x as RebalRun).contrib) { const o = contrib.get(code); contrib.set(code, { pct: (o?.pct ?? 0) + v.pct * w, days: (o?.days ?? 0) + v.days }); } }
        reportCommon({ id, trial, cS: cW, Wx, sleeveW: 1, contrib, trades: [...base.satTrades.flatMap((x) => x.list), ...base.core.trades], open: [...((base.sat as RebalRun).open ?? []), ...(((base.low as RebalRun | undefined)?.open) ?? [])], extraLines: (r) => ds6GateLine(id, Wx, r) }, run);
      },
    };
  };
  // =====================================================================================================================
  // 잔차 모멘텀 + 역변동성 비중 RM1V(337)·RM1VC(338): 사전등록 docs/research/rm1v-prereg.md, 기준값 lib/rm1vConfig.ts (신호·유니버스·유지·체결은 RM1 그대로, 비중만 역변동성 + 상한)
  // =====================================================================================================================
  const rvVolMemo = new Map<string, number>();
  /** 신호일 c까지 직전 win거래일 일간 수익률(달력 앞채움 종가, 행 없는 날 0)의 표본 표준편차. 창 안 실제 종가 행이 win × RV_MIN_VALID_FRAC개 미만이거나 표준편차가 0이면 NaN. */
  const rvVol = (code: string, c: number, win: number): number => {
    const key = `${code}|${c}|${win}`, hit = rvVolMemo.get(key);
    if (hit !== undefined) return hit;
    const s = h.byCode.get(code) as S;
    let v = Number.NaN;
    if (c - win + 1 >= 1 && nRows(s, c - win + 1, c) >= Math.ceil(RV_MIN_VALID_FRAC * win - 1e-9)) {
      const r = retFill(s);
      let m = 0;
      for (let k = c - win + 1; k <= c; k++) m += r[k];
      m /= win;
      let ss = 0;
      for (let k = c - win + 1; k <= c; k++) ss += (r[k] - m) ** 2;
      const sd = Math.sqrt(ss / (win - 1));
      if (sd > 0 && Number.isFinite(sd)) v = sd;
    }
    rvVolMemo.set(key, v);
    return v;
  };
  /** 종목들(선정 순서 그대로)의 목표 비중: 1/σ에 비례, 합 100%, 종목당 상한 cap(넘는 몫은 나머지에 역변동성 비율로 재배분, 반복). σ 불가 종목은 σ가 계산되는 종목들의 중앙값으로 대체(없으면 동일 비중). 모두 상한에 걸려 합이 100% 미만이면 나머지는 현금. */
  const rvWeights = (c: number, codes: string[], P: RvP, m: number): Map<string, number> => {
    const vols = codes.map((code) => rvVol(code, c, P.volWin)), fin = vols.filter((v) => Number.isFinite(v)), med = fin.length ? medianOf(fin) : Number.NaN;
    const inv = vols.map((v) => (fin.length ? 1 / (Number.isFinite(v) ? v : med) : 1)), w = new Array<number>(codes.length).fill(0), free = new Set(codes.map((_, i) => i));
    let rem = 1;
    while (free.size) {
      let si = 0;
      for (const i of free) si += inv[i];
      const over = [...free].filter((i) => (rem * inv[i]) / si > P.cap);
      if (!over.length) { for (const i of free) w[i] = (rem * inv[i]) / si; break; }
      for (const i of over) { w[i] = P.cap; free.delete(i); }
      rem -= over.length * P.cap;
    }
    return new Map(codes.map((code, i) => [code, w[i] * m] as [string, number]).filter(([, x]) => x > 0));
  };
  /** shift > 0(정보용 견고성 점검): 첫 신호일 뒤 월 신호일을 shift 거래일 앞당긴다(변동성·모멘텀은 그 앞당긴 날 기준). */
  const mkRV = (id: string, P0: RvP, nbs: [string, Partial<RvP>][], o: { shift?: number } = {}): Strat<RvP> => {
    const shift = o.shift ?? 0;
    return {
      ...(RM1 as unknown as Strat<RvP>), id, P0, nbs, signalDays: monthEndIdx.map((c) => (shift > 0 && c > cFirstME ? c - shift : c)), isSwap: () => true,
      targets: (c, held, P, m) => rvWeights(c, pickKeep(rmSorted(c, P).map((x) => x.code), held, P.n, P.n * P.keepMult), P, m),
      pool: (c, P) => RM1.pool(c, P),
      wMap: (c, codes, P, m) => rvWeights(c, codes, P, m), wOf: (P) => P.cap,
    };
  };
  /** RM1VC = 코어 40% + RM1V 60%, 월 리밸런스(combineN). shift > 0은 정보용 견고성 점검. */
  const rvcOf = (cS: number, Wx: Windows, o: { lag?: number; shift?: number; P?: Partial<RvP> } = {}) => {
    const lag = o.lag ?? 1, shift = o.shift ?? 0, from = Wx.FULL.from, rv = mkRV("RM1V", RV1_P0, RV1_NB, { shift });
    const sigSet = new Set(monthEndIdx.filter((c) => c > cS).map((c) => CAL[c - shift]));
    const sat = runS(rv, { ...RV1_P0, ...o.P }, cS, null, { lag, detail: true }), cx = coreOf(2, undefined, lag, {}), core = sliceSl(cx.sl, from), sls = [core, slFromRun(sat)];
    return { res: combineN(sls, [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet), sat, core: cx.run, sls, rv, sigSet, from };
  };
  // =====================================================================================================================
  // 52주 신고가 근접 HM1(323)·HM1C(324): 사전등록 docs/research/high52-prereg.md, 기준값 lib/high52Config.ts
  // =====================================================================================================================
  // =====================================================================================================================
  // 순발행 NS1(351)·NS1C(352): 사전등록 docs/research/netissue-prereg.md, 기준값 lib/netIssueConfig.ts
  // =====================================================================================================================
  const nsCumMemo = new Map<string, Float64Array>(), nsShMemo = new Map<string, Float64Array>();
  /** 행별 누적 분할·병합 계수(lib/priceAdjustment.ts applyAdjustmentsInPlace와 같은 규칙: 이벤트일 이전 행에 이후 이벤트 계수의 곱). 가격 보정·중립화는 포함하지 않는다. */
  const nsCum = (s: S): Float64Array => {
    let a = nsCumMemo.get(s.code);
    if (!a) {
      const adj = h.adjustments.get(s.code) ?? [], n = s.dates.length;
      a = new Float64Array(n).fill(1);
      if (adj.length) {
        const cf: number[] = new Array(adj.length + 1).fill(1);
        for (let k = adj.length - 1; k >= 0; k--) cf[k] = cf[k + 1] * adj[k].factor;
        let k = 0;
        for (let i = 0; i < n; i++) { while (k < adj.length && adj[k].eventDate <= s.dates[i]) k++; a[i] = cf[k]; }
      }
      nsCumMemo.set(s.code, a);
    }
    return a;
  };
  /** 대리 주식 수(행별) = 시가총액(원) ÷ 수정 종가(원 종가 × 누적 분할·병합 계수). 원 종가가 0 이하면 NaN. */
  const nsShares = (s: S): Float64Array => {
    let a = nsShMemo.get(s.code);
    if (!a) {
      const cum = nsCum(s), n = s.dates.length;
      a = new Float64Array(n);
      for (let i = 0; i < n; i++) a[i] = s.raw[i] > 0 && s.mcapRow[i] > 0 ? (s.mcapRow[i] * 1e8) / (s.raw[i] * cum[i]) : Number.NaN;
      nsShMemo.set(s.code, a);
    }
    return a;
  };
  /** 달력 인덱스 k 이전 NS_ROW_LOOKBACK거래일 안의 가장 가까운 가격 행(없으면 undefined). */
  const nsRowAt = (s: S, k: number): number | undefined => {
    for (let j = k; j >= Math.max(k - NS_ROW_LOOKBACK, 0); j--) { const i = s.idx.get(CAL[j]); if (i !== undefined) return i; }
    return undefined;
  };
  /** 분할·병합 조정 이벤트일에 대리값이 ±NS_GLITCH_TOL을 넘게 불연속인 이벤트 날짜(종목별, 데이터 결함: 조정 판정과 상장주식수 반영 시점 어긋남). */
  const nsGlitchMemo = new Map<string, string[]>();
  const nsGlitch = (s: S): string[] => {
    let g = nsGlitchMemo.get(s.code);
    if (!g) {
      g = [];
      const sh = nsShares(s);
      for (const e of h.adjustments.get(s.code) ?? []) { const i = s.idx.get(e.eventDate); if (i !== undefined && i >= 1 && Math.abs(sh[i] / sh[i - 1] - 1) > NS_GLITCH_TOL) g.push(e.eventDate); }
      nsGlitchMemo.set(s.code, g);
    }
    return g;
  };
  /** 신호일 c의 순발행 ln(주식 수 t) − ln(주식 수 t−win). 행이 없거나 주식 수를 못 구하면 NaN. useGlitch면 창 안에 불연속 이벤트가 있는 종목도 NaN. */
  const nsX = (s: S, c: number, win: number, useGlitch = true): number => {
    if (c - win < 0) return Number.NaN;
    const i1 = nsRowAt(s, c), i0 = nsRowAt(s, c - win);
    if (i1 === undefined || i0 === undefined) return Number.NaN;
    if (useGlitch) { const d0 = s.dates[i0], d1 = s.dates[i1]; if (nsGlitch(s).some((d) => d > d0 && d <= d1)) return Number.NaN; }
    const sh = nsShares(s), a = sh[i1], b = sh[i0];
    return a > 0 && b > 0 ? Math.log(a / b) : Number.NaN;
  };
  const nsMemo = new Map<string, { code: string; x: number }[]>();
  /** 신호일 c의 순위표: 계산 가능한 K200P(PIT) 종목을 순발행(|x| < NS_TIE_EPS는 0) 오름차순(rev면 내림차순), 같으면 신호일 시총 큰 순(K200P 순위). c − win < 0이면 창 NS1_P0.win으로 대신 계산한다(창 504 이웃의 2012-01 이전). */
  const nsList = (c: number, P: NsP, rev = false): { code: string; x: number }[] => {
    const win = c - P.win < 0 ? NS1_P0.win : P.win, key = `${c}|${win}|${rev ? 1 : 0}`, hit = nsMemo.get(key);
    if (hit) return hit;
    const rk = rank200(c), e: { code: string; x: number; r: number }[] = [];
    for (const s of rk.list) { const x = nsX(s, c, win); if (Number.isFinite(x)) e.push({ code: s.code, x: Math.abs(x) < NS_TIE_EPS ? 0 : x, r: rk.rank.get(s.code) as number }); }
    e.sort(rev ? (a, b) => b.x - a.x || a.r - b.r : (a, b) => a.x - b.x || a.r - b.r);
    const out = e.map(({ code, x }) => ({ code, x }));
    nsMemo.set(key, out);
    return out;
  };
  const mkNS = (id: string, P0: NsP, nbs: [string, Partial<NsP>][], o: { shift?: number; rev?: boolean } = {}): Strat<NsP> => {
    const shift = o.shift ?? 0, first = monthEndIdx.find((x) => x >= 253) as number;
    return {
      id, P0, nbs, signalDays: monthEndIdx.map((c) => (shift > 0 && c > first ? c - shift : c)), isSwap: () => true,
      targets: (c, held, P, m) => equalW(pickKeep(nsList(c, P, o.rev).map((x) => x.code), held, P.n, P.keepRank), 1 / P.n, m),
      pool: (c, P) => nsList(c, P, o.rev).map((x) => x.code),
      slip: (code, c, lag) => (rank200(Math.max(c - lag, 0)).rank.has(code) ? B5_BS_SLIP_K200 : B5_BS_SLIP_OTHER), vanish: "rule", vanishLoss: vbVanishLoss, wOf: (P) => 1 / P.n,
    };
  };
  const nsGateTitle = "K200P(PIT) 종목의 순발행 ln(대리 주식 수 t) − ln(대리 주식 수 t−252)(대리 주식 수 = 시총 ÷ 분할·병합 조정 종가) 낮은 순 상위 30종목 동일 비중(1/30, 순발행 같으면 시총 큰 순), 기존 보유는 순위 60 이내면 유지, 월말 신호·다음 거래일 종가 체결, 전량 투자";
  /** 날짜(YYYY-MM-DD) 이하 마지막 행 인덱스(없으면 −1). */
  const nsRowLE = (s: S, date: string): number => { let lo = 0, hi = s.dates.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (s.dates[m] <= date) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
  const addDays = (d: string, n: number): string => new Date(Date.parse(d) + n * 86_400_000).toISOString().slice(0, 10);

  // =====================================================================================================================
  // MAX(복권형 급등) MX1(353)·MX1C(354): 사전등록 docs/research/max-prereg.md, 기준값 lib/maxConfig.ts
  // =====================================================================================================================
  const mxNeutral = new Set((process.env.NEUTRALIZE_CODES ?? "").split(",").map((x) => x.trim()).filter(Boolean)), mxCloseMemo = new Map<string, Float64Array>();
  /** MAX 계산용 수정 종가. 보통은 보정·0% 처리가 끝난 S.close. 중립화(두 종목 수익 0 정보용) 실행에서 중립화된 종목만 분할·병합 조정만 적용한 종가(원 종가 × 누적 계수)를 써서 선정이 실제와 같게 한다. */
  const mxClose = (s: S): Float64Array => {
    if (!(NEUTRALIZE_ON && mxNeutral.has(s.code))) return s.close;
    let a = mxCloseMemo.get(s.code);
    if (!a) { const cum = nsCum(s); a = new Float64Array(s.dates.length); for (let i = 0; i < a.length; i++) a[i] = s.raw[i] * cum[i]; mxCloseMemo.set(s.code, a); }
    return a;
  };
  /** 신호일 c의 MAX = 창(c−win+1 ~ c 거래일) 안 일간 수익률(그날과 전 거래일 둘 다 가격 행이 있는 날만) 중 큰 top개의 평균. 창 안 가격 행이 minRows 미만이거나 계산 가능한 일간 수익률이 top개 미만이면 NaN. */
  const mxVal = (s: S, c: number, P: MxP): number => {
    const k0 = c - P.win + 1;
    if (k0 < 1) return Number.NaN;
    const cl = mxClose(s), rets: number[] = [];
    let rows = 0;
    for (let k = k0; k <= c; k++) {
      const i = s.idx.get(CAL[k]);
      if (i === undefined) continue;
      rows++;
      const j = s.idx.get(CAL[k - 1]);
      if (j !== undefined && cl[i] > 0 && cl[j] > 0) rets.push(cl[i] / cl[j] - 1);
    }
    if (rows < P.minRows || rets.length < P.top) return Number.NaN;
    rets.sort((a, b) => b - a);
    let sum = 0;
    for (let t = 0; t < P.top; t++) sum += rets[t];
    return sum / P.top;
  };
  const mxMemo = new Map<string, { code: string; x: number }[]>();
  /** 신호일 c의 순위표: MAX 계산 가능한 K200P(PIT) 종목을 MAX 오름차순(rev면 내림차순), 같으면 신호일 시총 큰 순(K200P 순위). */
  const mxList = (c: number, P: MxP, rev = false): { code: string; x: number }[] => {
    const key = `${c}|${P.win}|${P.top}|${P.minRows}|${rev ? 1 : 0}`, hit = mxMemo.get(key);
    if (hit) return hit;
    const rk = rank200(c), e: { code: string; x: number; r: number }[] = [];
    for (const s of rk.list) { const x = mxVal(s, c, P); if (Number.isFinite(x)) e.push({ code: s.code, x, r: rk.rank.get(s.code) as number }); }
    e.sort(rev ? (a, b) => b.x - a.x || a.r - b.r : (a, b) => a.x - b.x || a.r - b.r);
    const out = e.map(({ code, x }) => ({ code, x }));
    mxMemo.set(key, out);
    return out;
  };
  const mkMX = (id: string, P0: MxP, nbs: [string, Partial<MxP>][], o: { shift?: number; rev?: boolean } = {}): Strat<MxP> => {
    const shift = o.shift ?? 0, first = monthEndIdx.find((x) => x >= 253) as number;
    return {
      id, P0, nbs, signalDays: monthEndIdx.map((c) => (shift > 0 && c > first ? c - shift : c)), isSwap: () => true,
      targets: (c, held, P, m) => equalW(pickKeep(mxList(c, P, o.rev).map((x) => x.code), held, P.n, P.keepRank), 1 / P.n, m),
      pool: (c, P) => mxList(c, P, o.rev).map((x) => x.code),
      slip: (code, c, lag) => (rank200(Math.max(c - lag, 0)).rank.has(code) ? B5_BS_SLIP_K200 : B5_BS_SLIP_OTHER), vanish: "rule", vanishLoss: vbVanishLoss, wOf: (P) => 1 / P.n,
    };
  };
  const mxGateTitle = "K200P(PIT) 종목의 MAX(직전 21거래일 일간 수익률 중 큰 5개의 평균, 창 안 가격 행 15일 미만 제외) 낮은 순 상위 30종목 동일 비중(1/30), 기존 보유는 순위 60 이내면 유지, 월말 신호·다음 거래일 종가 체결, 전량 투자";

  // =====================================================================================================================
  // 자동 연구 회차 1(355~364): REV1·ILQ1·SEA1·BAB1·AV1. 사전등록 docs/research/queue-20261203.md, 기준값 lib/autoRound1Config.ts
  // =====================================================================================================================
  const axHyp = (): AxHyp => axHypOf(IDS ? [...IDS][0] : "");
  const axHypOf = (id: string): AxHyp => {
    const hy = AX_HYPS[id] ?? AX2_HYPS[id] ?? AX3_HYPS[id] ?? AX4_HYPS[id] ?? AX5_HYPS[id] ?? AX6_HYPS[id] ?? AX7_HYPS[id] ?? AX8_HYPS[id] ?? AX9_HYPS[id] ?? AX10_HYPS[id] ?? AX11_HYPS[id] ?? AX12_HYPS[id] ?? AX13_HYPS[id] ?? AX14_HYPS[id] ?? AX18_HYPS[id] ?? AX19_HYPS[id];
    if (!hy) throw new Error(`ids=${id || "(없음)"}: AX_HYPS·AX2_HYPS·AX3_HYPS·AX4_HYPS에 없는 가설 — 중단`);
    // LTM1: 첫 계산 가능 월말 = 달력 인덱스 ≥ AX2_LTM_START_MIN_IDX인 첫 월말(queue-20261204.md H2)
    if (hy.startSignal === "") { const c0 = monthEndIdx.find((x) => x >= AX2_LTM_START_MIN_IDX); if (c0 === undefined) throw new Error(`${id}: 첫 계산 가능 월말 없음`); return { ...hy, startSignal: CAL[c0] }; }
    return hy;
  };
  const axBr = new Float64Array(nCal).fill(Number.NaN);
  for (let k = 0; k < nCal; k++) { const r = h.bhRet.get(CAL[k]); if (r !== undefined) axBr[k] = r; }
  const axMeByYm = new Map<string, string>();
  for (const d of h.monthEnds) axMeByYm.set(d.slice(0, 7), d);
  const axYm = (y: number, m: number): string => `${y}-${String(m).padStart(2, "0")}`;
  /** 그날 거래대금(원) = 저장소 표준 `tradingValueWon`(lib/pitUniverse.ts): trading_value > 0이면 그 값, 아니면(2015~2022 기존 행은 0) 원 종가 × 거래량. */
  const axTv = (s: S, i: number): number => (s.tv[i] > 0 ? s.tv[i] : s.raw[i] * s.vol[i]);
  // ---- 회차 3(queue-20261205.md): 재무 로딩·평균 쌍상관·하락장 복원력 보조 ----
  let axFin: Map<string, FinRp[]> | null = null, axFinRaw: Map<string, Record<string, unknown>[]> | null = null;
  // ---- 회차 4(queue-20261206.md): 수급·보강 재무 로딩과 신호 ----
  let axFlow: Map<string, { f: Float64Array; o: Float64Array; p: Float64Array }> | null = null;
  let axFlowRaw: Map<string, Map<string, [number, number, number]>> | null = null;
  let axShort: Map<string, { q: Float64Array; sv: Float64Array; tv: Float64Array }> | null = null;
  let axShortRaw: Map<string, Map<string, [number, number, number]>> | null = null;
  /** 공매도 전 종목 금지 기간(FR5_BAN_FULL) 거래일 표지. */
  const axBan = new Uint8Array(nCal);
  for (let k = 0; k < nCal; k++) for (const [a, b] of FR5_BAN_FULL) if (CAL[k] >= a && CAL[k] <= b) axBan[k] = 1;
  let axFlow8: Map<string, Record<string, Float64Array>> | null = null;
  let axR9: R9Data | null = null;
  let axR10: R10Data | null = null;
  let axR11: R11Data | null = null;
  let axR12: R12Data | null = null;
  let axR14: R14Data | null = null;
  let axR18: R18Data | null = null;
  let axR19: R19Data | null = null;
  let axR14Raw: Map<string, Record<string, unknown>[]> | null = null;
  let axR12Raw: { idx: Map<string, Map<string, string>>; us: Map<string, [string, string][]> } | null = null;
  const axR13IndepPct = new Map<string, Map<string, number> | null>(); // 회차 13 독립 재계산 전용(구성 신호 독립 구현 값으로 만든 백분위)
  const axR12IndepSec = new Map<string, string>(); // 독립 재계산 전용 업종 메모(주 구현 메모와 공유하지 않음)
  let axR11Raw: Map<string, Record<string, unknown>[]> | null = null;
  let axR10Raw: Map<string, Map<string, Record<string, unknown>[]>> | null = null;
  let axR9Raw: { emp: Map<string, Record<string, unknown>[]>; major: Map<string, Record<string, unknown>[]>; tre: Map<string, Record<string, unknown>[]> } | null = null;
  let axFlow8Raw: Map<string, Map<string, Record<string, number>>> | null = null;
  let axFin4: Map<string, Rp4[]> | null = null;
  let axFin4Raw: { r: Record<string, unknown>[]; pre: Record<string, unknown>[]; ar: Record<string, unknown>[] } | null = null;
  const axIso = (d: unknown): string => { const x = String(d ?? ""); return /^\d{8}$/.test(x) ? `${x.slice(0, 4)}-${x.slice(4, 6)}-${x.slice(6)}` : x.slice(0, 10); };
  const axNn = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
  /** 수급(정리본 → N 보완 → 회차 4 보강, 같은 종목-일은 먼저 읽은 값)과 2011~2015 보강 재무를 한 번만 읽는다. */
  const axPrep4 = async (hy: AxHyp): Promise<void> => {
    if ((AX19_IDS as readonly string[]).includes(hy.id) && !axR19) {
      const rd = async (pth: string): Promise<Record<string, unknown>[]> => { const b = await cachedBytes(`${pth}.${R19_DATA_VERSION}`, () => downloadBuf(pth)); if (!b) throw new Error(`${pth} 없음 — 중단`); return (await decodeTable(b)) as Record<string, unknown>[]; };
      const mr = [...(await rd(R19_FILES.mrhl)), ...(await rd(R19_FILES.mrhlEarly))], em = [...(await rd(R19_FILES.emp)), ...(await rd(R19_FILES.empEarly))], ac = await rd(R19_FILES.acnt);
      axR19 = buildR19(mr, em, ac);
      console.log(`회차 19 자료 적재: 소액주주 ${mr.length}행 · 직원 ${em.length}행 · 주요계정 ${ac.length}행 → ${Object.entries(axR19.stat).map(([k, v]) => `${k} ${v}`).join(", ")} | 종목: 주주 수 ${axR19.holders.size} · 급여 ${axR19.salary.size} · 별도 매출 ${axR19.revenue.size}`);
    }
    if ((AX18_IDS as readonly string[]).includes(hy.id) && !axR18) {
      const rd = async (pth: string): Promise<Record<string, unknown>[]> => { const b = await cachedBytes(`${pth}.${R18_DATA_VERSION}`, () => downloadBuf(pth)); if (!b) throw new Error(`${pth} 없음 — 중단`); return (await decodeTable(b)) as Record<string, unknown>[]; };
      const cr = await rd(R18_FILES.credit), ln = await rd(R18_FILES.loan), ex = await rd(R18_FILES.export), rl = await rd(R18_FILES.release);
      axR18 = buildR18(cr, ln, ex, rl);
      console.log(`회차 18 자료 적재: 신용잔고 ${cr.length}행(종목 ${axR18.cr.size}) · 대차거래 ${ln.length}행(종목 ${axR18.ln.size}) · 수출금액지수 ${ex.length}행(품목 ${axR18.ex.size}) · 공표일 ${rl.length}개월`);
    }
    if (((AX4_FLOW_IDS as readonly string[]).includes(hy.id) || (AX6_FLOW_IDS as readonly string[]).includes(hy.id)) && !axFlow) {
      const rows: Record<string, unknown>[] = [];
      for (let y = 2010; y <= 2026; y++) { const pth = `${INVESTOR_FLOW_STOCK_CLEAN_PREFIX}/${y}.parquet`, b = await cachedBytes(pth, () => downloadBuf(pth)); if (b) rows.push(...(await decodeTable(b))); }
      for (const pth of [nPath("kis_flow_fill.parquet"), nPath(FR4_FILL_FILE)]) { const b = await cachedBytes(pth, () => downloadBuf(pth)); if (!b) throw new Error(`${pth} 없음 — 중단`); rows.push(...(await decodeTable(b))); }
      axFlow = new Map(); axFlowRaw = new Map();
      for (const r of rows) {
        const code = String(r.stock_code), d = String(r.trade_date);
        let rm = axFlowRaw.get(code); if (!rm) { rm = new Map(); axFlowRaw.set(code, rm); }
        if (rm.has(d)) continue;
        const f = axNn(r.frgn_ntby_amt), o = axNn(r.orgn_ntby_amt), q = axNn(r.prsn_ntby_amt);
        rm.set(d, [f ?? Number.NaN, o ?? Number.NaN, q ?? Number.NaN]);
        const k = h.calIdx.get(d);
        if (k === undefined) continue;
        let fl = axFlow.get(code);
        if (!fl) { fl = { f: new Float64Array(nCal).fill(Number.NaN), o: new Float64Array(nCal).fill(Number.NaN), p: new Float64Array(nCal).fill(Number.NaN) }; axFlow.set(code, fl); }
        fl.f[k] = f ?? Number.NaN; fl.o[k] = o ?? Number.NaN; fl.p[k] = q ?? Number.NaN;
      }
      console.log(`수급 자료 적재: ${rows.length}행 읽음, 종목 ${axFlow.size}개 (정리본 + N 보완 + 회차 4 보강)`);
    }
    if ((AX14_IDS as readonly string[]).includes(hy.id) && !axR14) {
      const b = await cachedBytes(`${R14_FILE}.${R14_DATA_VERSION}`, () => downloadBuf(R14_FILE));
      if (!b) throw new Error(`${R14_FILE} 없음 — 중단`);
      const rows = (await decodeTable(b)) as Record<string, unknown>[];
      axR14 = buildR14(rows as never);
      axR14Raw = new Map(); for (const r of rows) { const k = String(r.code); const a = axR14Raw.get(k); if (a) a.push(r); else axR14Raw.set(k, [r]); }
      console.log(`회차 14 투자의견 자료 적재: ${rows.length}행, 종목 ${axR14.by.size} | 등급 있는 행 ${axR14.stat.ranked} · 목표주가 있는 행 ${axR14.stat.tp}`);
      if (hy.id === "TPG1") await axPrep4(AX12_HYPS.IRM1); // 점-시점 업종(회차 12)
    }
    if ((AX12_IDS as readonly string[]).includes(hy.id) && !axR12) {
      const rd = async (pth: string): Promise<Record<string, unknown>[]> => { const b = await cachedBytes(`${pth}.${R12_DATA_VERSION}`, () => downloadBuf(pth)); if (!b) throw new Error(`${pth} 없음 — 중단`); return (await decodeTable(b)) as Record<string, unknown>[]; };
      const ix = await rd(R12_IDX_FILE), us = await rd(R12_US_FILE);
      axR12 = buildR12(CAL, ix as never, us as never);
      axR12Raw = { idx: new Map(), us: new Map() };
      for (const r of ix) { const nm = String(r.idx_nm ?? ""); let m = axR12Raw.idx.get(nm); if (!m) { m = new Map(); axR12Raw.idx.set(nm, m); } m.set(String(r.bas_dd ?? ""), String(r.clsprc ?? "")); }
      for (const r of us) { const k = String(r.sym ?? ""); const a = axR12Raw.us.get(k) ?? []; a.push([String(r.xymd ?? ""), String(r.clos ?? "")]); axR12Raw.us.set(k, a); }
      const miss = Object.keys(R12_US_OF_SECTOR).filter((nm) => !axR12?.idx.has(nm));
      console.log(`회차 12 자료 적재: KRX 지수 ${ix.length}행(업종 지수 ${axR12.idx.size}개${miss.length ? `, 자료 없음 ${miss.join("·")}` : ""}) · 미국 ${us.length}행(${[...axR12.us.keys()].join("·")})`);
      if (hy.id === "IRV1") await loadEqTables();
    }
    if ((AX11_IDS as readonly string[]).includes(hy.id) && !axR11) {
      const pth = R11_FILE("fs"), b = await cachedBytes(`${pth}.${R11_DATA_VERSION}`, () => downloadBuf(pth));
      if (!b) throw new Error(`${pth} 없음 — 중단`);
      const fs = (await decodeTable(b)) as Record<string, unknown>[];
      axR11 = buildR11(fs as never);
      axR11Raw = new Map(); for (const r of fs) { const k = String(r.stock_code); const a = axR11Raw.get(k); if (a) a.push(r); else axR11Raw.set(k, [r]); }
      console.log(`회차 11 DART 자료 적재: 전체 재무제표(필요 계정) ${fs.length}행 → 보고서 단위 ${Object.entries(axR11.stat).map(([k, v]) => `${k} ${v}`).join(", ")}`);
    }
    if ((AX10_IDS as readonly string[]).includes(hy.id) && !axR10) {
      const rd = async (k: string): Promise<Record<string, unknown>[]> => { const pth = R10_FILE(k), b = await cachedBytes(`${pth}.${R10_DATA_VERSION}`, () => downloadBuf(pth)); if (!b) throw new Error(`${pth} 없음 — 중단`); return (await decodeTable(b)) as Record<string, unknown>[]; };
      const mr = await rd("mrhl"), bd = await rd("bond"), em = await rd("emp");
      axR10 = buildR10(mr as never, bd as never, em as never);
      const grp = (rows: Record<string, unknown>[]): Map<string, Record<string, unknown>[]> => { const m = new Map<string, Record<string, unknown>[]>(); for (const r of rows) { const k = String(r.stock_code); const a = m.get(k); if (a) a.push(r); else m.set(k, [r]); } return m; };
      axR10Raw = new Map([["mrhl", grp(mr)], ["bond", grp(bd)], ["emp", grp(em)]]);
      console.log(`회차 10 DART 자료 적재: 소액주주 ${mr.length}행·회사채 ${bd.length}행·직원 ${em.length}행 → 보고서 단위 ${Object.entries(axR10.stat).map(([k, v]) => `${k} ${v}`).join(", ")}`);
    }
    if ((AX9_IDS as readonly string[]).includes(hy.id) && !axR9) {
      const rd = async (pth: string): Promise<Record<string, unknown>[]> => { const b = await cachedBytes(`${pth}.${R9_DATA_VERSION}`, () => downloadBuf(pth)); if (!b) throw new Error(`${pth} 없음 — 중단`); return (await decodeTable(b)) as Record<string, unknown>[]; };
      const emp = await rd(R9_FILES.emp), major = await rd(R9_FILES.major), tre = await rd(R9_FILES.treasury);
      axR9 = buildR9(emp as never, major as never, tre as never);
      const grp = (rows: Record<string, unknown>[]): Map<string, Record<string, unknown>[]> => { const m = new Map<string, Record<string, unknown>[]>(); for (const r of rows) { const k = String(r.stock_code); const a = m.get(k); if (a) a.push(r); else m.set(k, [r]); } return m; };
      axR9Raw = { emp: grp(emp), major: grp(major), tre: grp(tre) };
      console.log(`회차 9 DART 자료 적재: 직원 ${emp.length}행·최대주주 ${major.length}행·자기주식 ${tre.length}행 → 보고서 단위 ${Object.entries(axR9.stat).map(([k, v]) => `${k} ${v}`).join(", ")}`);
    }
    if ((AX8_FLOW8_IDS as readonly string[]).includes(hy.id) && !axFlow8) {
      const pth = nPath(FR8_FILL_FILE), b = await cachedBytes(pth, () => downloadBuf(pth));
      if (!b) throw new Error(`${pth} 없음 — 중단`);
      const rows = await decodeTable(b), cols = Object.values(AX8_FLOW8_COL);
      axFlow8 = new Map(); axFlow8Raw = new Map();
      for (const r of rows) {
        const code = String(r.stock_code), d = String(r.trade_date);
        let rm = axFlow8Raw.get(code); if (!rm) { rm = new Map(); axFlow8Raw.set(code, rm); }
        if (rm.has(d)) continue;
        const rec: Record<string, number> = {};
        for (const k of cols) rec[k] = axNn(r[`${k}_amt`]) ?? Number.NaN;
        rm.set(d, rec);
        const kk = h.calIdx.get(d);
        if (kk === undefined) continue;
        let fl = axFlow8.get(code);
        if (!fl) { fl = {}; for (const k of cols) fl[k] = new Float64Array(nCal).fill(Number.NaN); axFlow8.set(code, fl); }
        for (const k of cols) fl[k][kk] = rec[k];
      }
      console.log(`기관 세부 유형 수급 자료 적재: ${rows.length}행 읽음, 종목 ${axFlow8.size}개 (회차 8 수집본)`);
    }
    if (((AX5_SHORT_IDS as readonly string[]).includes(hy.id) || (AX6_SHORT_IDS as readonly string[]).includes(hy.id)) && !axShort) {
      const pth = nPath(FR5_FILL_FILE), b = await cachedBytes(pth, () => downloadBuf(pth));
      if (!b) throw new Error(`${pth} 없음 — 중단`);
      const rows = await decodeTable(b);
      axShort = new Map(); axShortRaw = new Map();
      for (const r of rows) {
        const code = String(r.stock_code), d = String(r.trade_date);
        let rm = axShortRaw.get(code); if (!rm) { rm = new Map(); axShortRaw.set(code, rm); }
        if (rm.has(d)) continue;
        const q = axNn(r.ssts_qty), sv = axNn(r.ssts_tr_pbmn), tv = axNn(r.acml_tr_pbmn);
        rm.set(d, [q ?? Number.NaN, sv ?? Number.NaN, tv ?? Number.NaN]);
        const k = h.calIdx.get(d);
        if (k === undefined) continue;
        let fl = axShort.get(code);
        if (!fl) { fl = { q: new Float64Array(nCal).fill(Number.NaN), sv: new Float64Array(nCal).fill(Number.NaN), tv: new Float64Array(nCal).fill(Number.NaN) }; axShort.set(code, fl); }
        fl.q[k] = q ?? Number.NaN; fl.sv[k] = sv ?? Number.NaN; fl.tv[k] = tv ?? Number.NaN;
      }
      console.log(`공매도 거래 자료 적재: ${rows.length}행, 종목 ${axShort.size}개`);
    }
    if (((AX4_FIN_IDS as readonly string[]).includes(hy.id) || (AX5_FIN_IDS as readonly string[]).includes(hy.id) || (AX6_FIN_IDS as readonly string[]).includes(hy.id) || (AX7_FIN_IDS as readonly string[]).includes(hy.id) || (AX8_FIN_IDS as readonly string[]).includes(hy.id)) && !axFin4) {
      const finB = await cachedBytes(`${R_STORE_PREFIX}/fin.parquet`, () => downloadBuf(`${R_STORE_PREFIX}/fin.parquet`)), preB = await cachedBytes(VEQ_DATA_CACHE_NAME, () => downloadBuf(VEQ_DATA_FILE)), arB = await cachedBytes(VEQ_AR_DATA_FILE, () => downloadBuf(VEQ_AR_DATA_FILE));
      if (!finB || !preB || !arB) throw new Error("재무 파일(fin.parquet·fin_pre2016·fin_pre2016_ar2)이 없다 — 중단");
      axFin4Raw = { r: await decodeTable(finB) as unknown as Record<string, unknown>[], pre: await decodeTable(preB) as unknown as Record<string, unknown>[], ar: await decodeTable(arB) as unknown as Record<string, unknown>[] };
      const built = buildRp4(axFin4Raw.r, axFin4Raw.pre, axFin4Raw.ar);
      axFin4 = built.byCode;
      const nonDec = built.nonDec;
      console.log(`보강 재무 적재: R fin ${axFin4Raw.r.length}행 + 2011~2015 백필 ${axFin4Raw.pre.length}행(재무 보강 ${axFin4Raw.ar.length}행, 12월 결산이 아닌 ${nonDec.size}개사 제외, R과 겹치는 보고서 제외), 종목 ${axFin4.size}개`);
    }
    if ((AX7_DIV_IDS as readonly string[]).includes(hy.id) && divBy.size === 0) await loadDiv();
  };
  /** 수급 창 합(신호일 c 포함 직전 P.a거래일): 가격 행이 있고 세 투자자 금액이 모두 있는 날만 유효. mc = 신호일(또는 직전 가격 행) 시가총액(백만원). */
  const flowWin = (s: S, c: number, P: AxP): { n: number; sf: number; so: number; sp: number; pos: number; neg: number; mc: number } | null => {
    if (!axFlow) throw new Error("수급 파일이 로딩되지 않았다(axPrep4) — 중단");
    const fl = axFlow.get(s.code);
    if (!fl) return null;
    let n = 0, sf = 0, so = 0, sp = 0, pos = 0, neg = 0;
    for (let k = c - P.a + 1; k <= c; k++) {
      if (!s.idx.has(CAL[k]) || !Number.isFinite(fl.f[k]) || !Number.isFinite(fl.o[k]) || !Number.isFinite(fl.p[k])) continue;
      n++; sf += fl.f[k]; so += fl.o[k]; sp += fl.p[k];
      if (fl.f[k] > 0) pos++; else if (fl.f[k] < 0) neg++;
    }
    const i1 = nsRowAt(s, c);
    return { n, sf, so, sp, pos, neg, mc: i1 === undefined ? 0 : s.mcapRow[i1] * AX4_MCAP_EOK_TO_UNIT };
  };
  /** 공매도 창 통계(신호일 c 포함 직전 a거래일): 전 종목 금지일이 하나라도 있으면 무효(NaN). 유효 일 = 가격 행·공매도 수량·공매도 거래대금·거래대금이 모두 있는 날. */
  const shortRaw = (hy: AxHyp, s: S, c: number, P: AxP): number => {
    if (!axShort) throw new Error("공매도 파일이 로딩되지 않았다(axPrep4) — 중단");
    const fl = axShort.get(s.code);
    if (!fl || c - P.a < 0) return Number.NaN;
    let n = 0, nz = 0, sv = 0, tv = 0, spike = 0, nb = 0, svb = 0, tvb = 0;
    const xs: number[] = [], ys: number[] = [], clS = mxClose(s);
    for (let k = c - P.a + 1; k <= c; k++) {
      if (!s.idx.has(CAL[k])) continue;
      if (axBan[k]) return Number.NaN;
      if (!Number.isFinite(fl.q[k]) || !Number.isFinite(fl.sv[k]) || !(fl.tv[k] > 0)) continue;
      if (hy.id === "SPC1") { const i = s.idx.get(CAL[k]) as number, j = s.idx.get(CAL[k - 1]); if (j !== undefined && clS[i] > 0 && clS[j] > 0) { xs.push(fl.sv[k] / fl.tv[k]); ys.push(clS[i] / clS[j] - 1); } }
      n++; if (fl.q[k] > 0) nz++;
      sv += fl.sv[k]; tv += fl.tv[k];
      if ((fl.sv[k] / fl.tv[k]) * 100 >= AX5_SPIKE_PCT) spike++;
      if (k > c - P.b) { nb++; svb += fl.sv[k]; tvb += fl.tv[k]; }
    }
    if (n < P.minA || nz / n < AX5_MIN_NONZERO_FRAC || !(tv > 0)) return Number.NaN;
    if (hy.id === "SPC1") {
      if (xs.length < P.minA) return Number.NaN;
      const m = xs.length, mx = xs.reduce((a, b) => a + b, 0) / m, my = ys.reduce((a, b) => a + b, 0) / m;
      let sxy = 0, sxx = 0, syy = 0;
      for (let t = 0; t < m; t++) { sxy += (xs[t] - mx) * (ys[t] - my); sxx += (xs[t] - mx) ** 2; syy += (ys[t] - my) ** 2; }
      return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : Number.NaN;
    }
    if (hy.id === "SVR1") return sv / tv;
    if (hy.id === "SVD1") return nb >= P.minB && tvb > 0 ? svb / tvb - sv / tv : Number.NaN;
    return spike / n;
  };
  /** 공매도 신호(직전 값 유지): 신호일 창이 무효면 같은 종목의 가장 최근 유효 월말 신호값을 최대 AX5_CARRY_MAX_MONTHS개월 거슬러 올라가 쓴다. */
  const shortScore = (hy: AxHyp, s: S, c: number, P: AxP): number => {
    const v = shortRaw(hy, s, c, P);
    if (Number.isFinite(v)) return v;
    const mes = h.monthEnds;
    let j = mes.length - 1;
    while (j >= 0 && h.calIdx.get(mes[j]) as number >= c) j--;
    for (let t = 0; t < AX5_CARRY_MAX_MONTHS && j - t >= 0; t++) { const x = shortRaw(hy, s, h.calIdx.get(mes[j - t]) as number, P); if (Number.isFinite(x)) return x; }
    return Number.NaN;
  };
  const fpdMemo = new Map<string, Map<string, number>>();
  /** FPD1: 신호일 K200P(PIT) 중 수급·가격 창이 모두 유효한 종목의 (외국인+기관 순매수 ÷ 시총)·(창 수익률) 백분위(동률은 평균 위치) 차이. */
  const fpdMap = (c: number, P: AxP): Map<string, number> => {
    const key = `${c}|${P.a}|${P.minA}`, hit = fpdMemo.get(key);
    if (hit) return hit;
    const e: { code: string; fl: number; rt: number }[] = [];
    for (const s of rank200(c).list) {
      const w = flowWin(s, c, P), cl = mxClose(s), i1 = nsRowAt(s, c), i0 = nsRowAt(s, c - P.a);
      let rows = 0;
      for (let k = c - P.a + 1; k <= c; k++) if (s.idx.has(CAL[k])) rows++;
      if (!w || w.n < P.minA || !(w.mc > 0) || rows < P.minA || i1 === undefined || i0 === undefined || !(cl[i0] > 0)) continue;
      e.push({ code: s.code, fl: (w.sf + w.so) / w.mc, rt: cl[i1] / cl[i0] - 1 });
    }
    const pct = (vals: number[], x: number): number => { let lt = 0, eq = 0; for (const v of vals) { if (v < x) lt++; else if (v === x) eq++; } return (lt + 0.5 * eq) / vals.length; };
    const fls = e.map((x) => x.fl), rts = e.map((x) => x.rt), out = new Map<string, number>();
    for (const x of e) out.set(x.code, pct(fls, x.fl) - pct(rts, x.rt));
    fpdMemo.set(key, out);
    return out;
  };
  const flowScore = (hy: AxHyp, s: S, c: number, P: AxP): number => {
    if (hy.id === "FPD1") return fpdMap(c, P).get(s.code) ?? Number.NaN;
    const w = flowWin(s, c, P);
    if (!w || w.n < P.minA || !(w.mc > 0)) return Number.NaN;
    if (hy.id === "FGN1") return w.sf / w.mc;
    if (hy.id === "ORG1") return w.so / w.mc;
    if (hy.id === "FOC1") return Math.min(w.sf / w.mc, w.so / w.mc);
    if (hy.id === "PSL1") return -w.sp / w.mc;
    if (hy.id === "FPS1") return (w.pos - w.neg) / w.n;
    throw new Error(`알 수 없는 수급 가설 ${hy.id}`);
  };
  /** 재무 가설이면 연구 R fin.parquet을 읽어 보고서 목록(모듈용)과 원 행(독립 재계산용)을 만든다. 다른 가설은 아무것도 하지 않는다. */
  const axPrep = async (hy: AxHyp): Promise<void> => {
    if ((AX13_IDS as readonly string[]).includes(hy.id)) { for (const id of R13_COMPS_OF[hy.id]) await axPrep(r13Hy(id)); return; } // 회차 13 묶음: 구성 신호 자료를 모두 적재
    if (!(AX3_FIN_IDS as readonly string[]).includes(hy.id)) { await axPrep4(hy); return; }
    if (axFin) return;
    await loadEqTables();
    const { fin } = await loadRoeReps();
    const isoD = (d: unknown): string => { const x = String(d ?? ""); return /^\d{8}$/.test(x) ? `${x.slice(0, 4)}-${x.slice(4, 6)}-${x.slice(6)}` : x.slice(0, 10); };
    const nn = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
    const ordOf: Record<string, number> = { "11013": 1, "11012": 2, "11014": 3, "11011": 4 };
    axFin = new Map(); axFinRaw = new Map();
    for (const r of fin) {
      const rc = String(r.reprt_code), add = rc === "11012" || rc === "11014", k = String(r.stock_code);
      const x: FinRp = { fs: String(r.fs_div), y: Number(r.bsns_year), ord: ordOf[rc] ?? 0, rcept: isoD(r.rcept_dt), rev: nn(add ? r.rev_a : r.rev_c), revPrev: nn(add ? r.rev_pa : r.rev_p), oi: nn(add ? r.oi_a : r.oi_c), oiPrev: nn(add ? r.oi_pa : r.oi_p), assets: nn(r.assets_c), liab: nn(r.liab_c) };
      (axFin.get(k) ?? axFin.set(k, []).get(k) as FinRp[]).push(x);
      (axFinRaw.get(k) ?? axFinRaw.set(k, []).get(k) as Record<string, unknown>[]).push(r);
    }
  };
  /** PCR1 평균 쌍상관: 신호일 c의 K200P 종목별. 쌍마다 창 안에서 둘 다 유효한 날이 P.b일 이상이면 피어슨 상관, 쌍이 P.minB개 이상이고 본인 유효 수익률이 P.minA 이상이면 평균. */
  const pcrMemo = new Map<string, Map<string, number>>();
  const pcrMap = (c: number, P: AxP): Map<string, number> => {
    const key = `${c}|${P.a}|${P.minA}|${P.b}|${P.minB}`, hit = pcrMemo.get(key);
    if (hit) return hit;
    const rk = rank200(c).list, nS = rk.length, T = P.a, out = new Map<string, number>();
    if (c - T < 0) { for (const s2 of rk) out.set(s2.code, Number.NaN); pcrMemo.set(key, out); return out; }
    const k0 = c - T + 1, R: Float64Array[] = [], nV: number[] = [];
    for (const s2 of rk) {
      const cl = mxClose(s2), a = new Float64Array(T).fill(Number.NaN);
      let nv = 0;
      for (let t = 0; t < T; t++) { const i = s2.idx.get(CAL[k0 + t]), j = s2.idx.get(CAL[k0 + t - 1]); if (i !== undefined && j !== undefined && cl[i] > 0 && cl[j] > 0) { a[t] = cl[i] / cl[j] - 1; nv++; } }
      R.push(a); nV.push(nv);
    }
    const sum = new Float64Array(nS), cnt = new Int32Array(nS);
    for (let i = 0; i < nS; i++) for (let j = i + 1; j < nS; j++) {
      let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
      const ra = R[i], rb = R[j];
      for (let t = 0; t < T; t++) { const x = ra[t], y = rb[t]; if (x === x && y === y) { n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; } }
      if (n < P.b) continue;
      const vx = n * sxx - sx * sx, vy = n * syy - sy * sy;
      if (!(vx > 0 && vy > 0)) continue;
      const r = (n * sxy - sx * sy) / Math.sqrt(vx * vy);
      sum[i] += r; cnt[i]++; sum[j] += r; cnt[j]++;
    }
    rk.forEach((s2, i) => out.set(s2.code, nV[i] >= P.minA && cnt[i] >= P.minB ? sum[i] / cnt[i] : Number.NaN));
    pcrMemo.set(key, out);
    return out;
  };
  /** PDL1 지연 D = 1 − R²(첫 열만) ÷ R²(모든 열). 표본 평균을 뺀 정규방정식을 부분 피벗 가우스 소거로 푼다. 계산 불가면 NaN. */
  const axDelay = (ys: number[], X: number[][]): number => {
    const n = ys.length, m = X[0].length, my = ys.reduce((a, x) => a + x, 0) / n, mx: number[] = [];
    for (let j = 0; j < m; j++) { let t = 0; for (let i = 0; i < n; i++) t += X[i][j]; mx.push(t / n); }
    const A: number[][] = Array.from({ length: m }, () => new Array<number>(m).fill(0)), bv = new Array<number>(m).fill(0);
    let syy = 0;
    for (let i = 0; i < n; i++) {
      const dy = ys[i] - my;
      syy += dy * dy;
      for (let a = 0; a < m; a++) { const da = X[i][a] - mx[a]; bv[a] += da * dy; for (let b = a; b < m; b++) A[a][b] += da * (X[i][b] - mx[b]); }
    }
    for (let a = 0; a < m; a++) for (let b = 0; b < a; b++) A[a][b] = A[b][a];
    if (!(syy > 0) || !(A[0][0] > 0)) return Number.NaN;
    const r2r = (bv[0] * bv[0]) / (A[0][0] * syy);
    const M = A.map((row, i) => [...row, bv[i]]);
    for (let col = 0; col < m; col++) {
      let piv = col;
      for (let r = col + 1; r < m; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
      if (!(Math.abs(M[piv][col]) > 1e-300)) return Number.NaN;
      [M[col], M[piv]] = [M[piv], M[col]];
      for (let r = col + 1; r < m; r++) { const f = M[r][col] / M[col][col]; for (let q = col; q <= m; q++) M[r][q] -= f * M[col][q]; }
    }
    const beta = new Array<number>(m).fill(0);
    for (let r = m - 1; r >= 0; r--) { let t = M[r][m]; for (let q = r + 1; q < m; q++) t -= M[r][q] * beta[q]; beta[r] = t / M[r][r]; }
    let ssr = 0;
    for (let a = 0; a < m; a++) ssr += beta[a] * bv[a];
    const r2u = ssr / syy;
    return r2u > 0 ? 1 - r2r / r2u : Number.NaN;
  };
  /** 회차 19 신호(자료 D를 인자로 받아 미래 누수 점검에서 잘린 자료로 다시 부를 수 있게 함). P.a = maxAge(일). */
  const r19Score = (D: R19Data | null, id: string, s: S, c: number, P: AxP): number => {
    if (!D) throw new Error("회차 19 자료가 로딩되지 않았다(axPrep4) — 중단");
    if (id === "SHB1") return shbAt(D, s.code, CAL[c], P.a);
    if (id === "LBR1") return lbrAt(D, s.code, CAL[c], P.a);
    throw new Error(`알 수 없는 회차 19 가설 ${id}`);
  };
  /** 회차 18 신호(자료 D를 인자로 받아 미래 누수 점검에서 잘린 자료로 다시 부를 수 있게 함). */
  const r18Score = (D: R18Data | null, id: string, s: S, c: number, P: AxP): number => {
    if (!D) throw new Error("회차 18 자료가 로딩되지 않았다(axPrep4) — 중단");
    if (id === "CRB1") return c - P.a < 0 ? Number.NaN : windowMean(D.cr.get(s.code), CAL[c - P.a], CAL[c], P.minA);
    if (id === "LNB1") return c - 1 - P.a < 0 ? Number.NaN : windowMean(D.ln.get(s.code), CAL[c - 1 - P.a], CAL[c - 1], P.minA, (d, v) => { const i = s.idx.get(d); if (i === undefined || !(s.raw[i] > 0) || !(s.mcapRow[i] > 0)) return Number.NaN; return v / ((s.mcapRow[i] * AX3_EOK) / s.raw[i]); });
    if (id === "EXM1") { const it = exportItemOf(indAllIM.get(s.code) ?? ""); return it ? exmAt(D, it, CAL[c], P.a) : Number.NaN; }
    throw new Error(`알 수 없는 회차 18 가설 ${id}`);
  };
  /** 신호값(가설별). 계산 불가면 NaN. 일간 수익률은 공통 정의(그날과 전 거래일 둘 다 가격 행이 있을 때만). */
  /** 회차 12 점-시점 업종(신호일 c까지 R12_ASSIGN_WIN거래일 일간 수익률 상관 최대 KRX 업종 지수). */
  const r12SecMemo = new Map<string, string | null>();
  const r12Sec = (s: S, c: number): string | null => {
    const key = `${s.code}|${c}`;
    if (r12SecMemo.has(key)) return r12SecMemo.get(key) as string | null;
    const cl = mxClose(s);
    const ret = (k: number): number => { const i = s.idx.get(CAL[k]), j = s.idx.get(CAL[k - 1]); return i !== undefined && j !== undefined && cl[i] > 0 && cl[j] > 0 ? cl[i] / cl[j] - 1 : Number.NaN; };
    const v = axR12 ? r12SectorAt(axR12, ret, c)?.nm ?? null : null;
    r12SecMemo.set(key, v);
    return v;
  };
  /** IRV1 동료: 신호일 c의 K200P(PIT) 종목 중 PBR(최대 경과일 a)이 있는 종목의 PBR을 업종별로. */
  const r12PeerMemo = new Map<string, Map<string, number[]>>();
  const r12Peers = (c: number, a: number): Map<string, number[]> => {
    const key = `${c}|${a}`;
    let m = r12PeerMemo.get(key);
    if (!m) {
      m = new Map();
      for (const st of rank200(c).list) { const sec = r12Sec(st, c), x = pbrAt(c, st, a); if (sec === null || x.why !== "ok") continue; const l = m.get(sec) ?? []; l.push(x.pbr); m.set(sec, l); }
      r12PeerMemo.set(key, m);
    }
    return m;
  };
  /** 회차 13: 구성 신호 ID → 그 신호의 사전등록 가설(자기 회차 설정 그대로). */
  const r13Hy = (id: string): AxHyp => { const x = AX_HYPS[id] ?? AX2_HYPS[id] ?? AX3_HYPS[id] ?? AX4_HYPS[id] ?? AX5_HYPS[id] ?? AX6_HYPS[id] ?? AX7_HYPS[id] ?? AX8_HYPS[id] ?? AX9_HYPS[id] ?? AX10_HYPS[id] ?? AX11_HYPS[id] ?? AX12_HYPS[id]; if (!x) throw new Error(`회차 13 구성 신호 ${id} 정의 없음 — 중단`); return x; };
  const r13PctMemo = new Map<string, Map<string, number> | null>();
  /** 구성 신호 id의 월말 c 순위 백분위(기본 파라미터 순위표 axList, 비활성이면 null). */
  const r13PctOf = (id: string, c: number): Map<string, number> | null => {
    const key = `${id}|${c}`;
    if (r13PctMemo.has(key)) return r13PctMemo.get(key) as Map<string, number> | null;
    const hy = r13Hy(id), v = r13Pct(axList(hy, c, hy.P0).map((x) => x.code), rank200(c).list.length);
    r13PctMemo.set(key, v);
    return v;
  };
  const r13MapMemo = new Map<string, Map<string, number>>();
  /** 묶음 bid의 월말 c 신호값(종목 → 값): SBA1·SBF1 = 백분위 평균(높을수록 좋음), SBS1 = 계열별 번갈아 뽑기 위치(낮을수록 좋음). */
  const r13Map = (bid: string, c: number, a: number): Map<string, number> => {
    const key = `${bid}|${c}|${a}`, hit = r13MapMemo.get(key);
    if (hit) return hit;
    const rk = rank200(c), out = new Map<string, number>();
    const avgList = (ids: readonly string[]): { code: string; v: number; r: number }[] => {
      const pms = ids.map((id) => r13PctOf(id, c)), e: { code: string; v: number; r: number }[] = [];
      for (const st of rk.list) { const v = r13Avg(pms, st.code, a); if (Number.isFinite(v)) e.push({ code: st.code, v, r: rk.rank.get(st.code) as number }); }
      return e;
    };
    if (bid === "SBS1") {
      const fams = R13_FAMILIES.map(([, ids]) => avgList(ids).sort((x, y) => y.v - x.v || x.r - y.r).map((x) => x.code));
      for (const [code, pos] of r13RoundRobin(fams)) out.set(code, pos);
    } else for (const x of avgList(R13_COMPS_OF[bid])) out.set(x.code, x.v);
    r13MapMemo.set(key, out);
    return out;
  };
  /** 회차 14: 날짜(ISO) 이전 가장 가까운 가격 행의 수정계수(수정 종가 ÷ 원 종가) — 목표주가를 수정 종가 단위로. */
  const r14Adj = (s: S) => (d: string): number => { let lo = 0, hi = s.dates.length - 1, j = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (s.dates[m] <= d) { j = m; lo = m + 1; } else hi = m - 1; } return j >= 0 && s.raw[j] > 0 && s.close[j] > 0 ? s.close[j] / s.raw[j] : Number.NaN; };
  const r14TpgMemo = new Map<string, Map<string, number>>();
  /** TPG1: 신호일 c의 K200P 종목별 목표주가 괴리 → 점-시점 업종 안 백분위(업종 안 계산 가능 R14_SECTOR_MIN 이상, 괴리 높은 순·같으면 시총 큰 순, 1 = 업종 1위). */
  const r14Tpg = (c: number, a: number, minA: number): Map<string, number> => {
    const key = `${c}|${a}|${minA}`, hit = r14TpgMemo.get(key);
    if (hit) return hit;
    const rk = rank200(c), by = new Map<string, { code: string; v: number; r: number }[]>(), out = new Map<string, number>();
    for (const st of rk.list) {
      const i = nsRowAt(st, c), v = i === undefined ? Number.NaN : tpg1Raw(axR14 as R14Data, st.code, CAL[c], a, minA, r14Adj(st), st.close[i]), sec = Number.isFinite(v) ? r12Sec(st, c) : null;
      if (sec === null) continue;
      const l = by.get(sec) ?? []; l.push({ code: st.code, v, r: rk.rank.get(st.code) as number }); by.set(sec, l);
    }
    for (const l of by.values()) { if (l.length < R14_SECTOR_MIN) continue; l.sort((x, y) => y.v - x.v || x.r - y.r); l.forEach((x, i) => out.set(x.code, 1 - i / (l.length - 1))); }
    r14TpgMemo.set(key, out);
    return out;
  };
  const axScore = (hy: AxHyp, s: S, c: number, P: AxP): number => {
    if ((AX18_IDS as readonly string[]).includes(hy.id)) return r18Score(axR18, hy.id, s, c, P);
    if ((AX19_IDS as readonly string[]).includes(hy.id)) return r19Score(axR19, hy.id, s, c, P);
    const cl = mxClose(s);
    const dret = (k: number): number => { const i = s.idx.get(CAL[k]), j = s.idx.get(CAL[k - 1]); return i !== undefined && j !== undefined && cl[i] > 0 && cl[j] > 0 ? cl[i] / cl[j] - 1 : Number.NaN; };
    if (hy.id === "REV1") {
      if (c - P.a < 0) return Number.NaN;
      let rows = 0;
      for (let k = c - P.a + 1; k <= c; k++) if (s.idx.has(CAL[k])) rows++;
      const i1 = nsRowAt(s, c), i0 = nsRowAt(s, c - P.a);
      if (rows < P.minA || i1 === undefined || i0 === undefined || !(cl[i0] > 0)) return Number.NaN;
      return cl[i1] / cl[i0] - 1;
    }
    if (hy.id === "ILQ1") {
      if (c - P.a < 0) return Number.NaN;
      let sum = 0, n = 0;
      for (let k = c - P.a + 1; k <= c; k++) { const r = dret(k), i = s.idx.get(CAL[k]); if (i === undefined || !Number.isFinite(r) || !(axTv(s, i) > 0)) continue; sum += Math.abs(r) / axTv(s, i); n++; }
      return n >= P.minA ? sum / n : Number.NaN;
    }
    if (hy.id === "SEA1") {
      const d = CAL[c], y0 = Number(d.slice(0, 4)), m0 = Number(d.slice(5, 7)), tM = m0 === 12 ? 1 : m0 + 1, tY = m0 === 12 ? y0 + 1 : y0;
      let sum = 0, n = 0;
      for (let j = 1; j <= P.a; j++) {
        const dEnd = axMeByYm.get(axYm(tY - j, tM)), dPrev = axMeByYm.get(tM === 1 ? axYm(tY - j - 1, 12) : axYm(tY - j, tM - 1));
        if (dEnd === undefined || dPrev === undefined) continue;
        const iE = nsRowAt(s, h.calIdx.get(dEnd) as number), iP = nsRowAt(s, h.calIdx.get(dPrev) as number);
        if (iE === undefined || iP === undefined || !(cl[iE] > 0) || !(cl[iP] > 0)) continue;
        sum += cl[iE] / cl[iP] - 1; n++;
      }
      return n >= P.minA ? sum / n : Number.NaN;
    }
    if (hy.id === "BAB1") {
      if (c - P.a < 0) return Number.NaN;
      let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
      for (let k = c - P.a + 1; k <= c; k++) { const y = dret(k), x = axBr[k]; if (!Number.isFinite(y) || !Number.isFinite(x)) continue; n++; sx += x; sy += y; sxx += x * x; sxy += x * y; }
      const den = n * sxx - sx * sx;
      return n >= P.minA && den > 0 ? (n * sxy - sx * sy) / den : Number.NaN;
    }
    if (hy.id === "AV1") {
      if (c - P.b < 0) return Number.NaN;
      const mean = (len: number): { m: number; n: number } => { let sum = 0, n = 0; for (let k = c - len + 1; k <= c; k++) { const i = s.idx.get(CAL[k]); if (i !== undefined && axTv(s, i) > 0) { sum += axTv(s, i); n++; } } return { m: n ? sum / n : Number.NaN, n }; };
      const sh = mean(P.a), lg = mean(P.b);
      return sh.n >= P.minA && lg.n >= P.minB && lg.m > 0 ? sh.m / lg.m : Number.NaN;
    }
    // ---- 회차 2(queue-20261204.md) ----
    if (hy.id === "FIP1") {
      if (c - P.a < 0) return Number.NaN;
      let n = 0, pos = 0, neg = 0;
      for (let k = c - P.a + 1; k <= c; k++) { const r = dret(k); if (!Number.isFinite(r)) continue; n++; if (r > 0) pos++; else if (r < 0) neg++; }
      return n >= P.minA ? (pos - neg) / n : Number.NaN;
    }
    if (hy.id === "LTM1") {
      const k0 = c - P.a, k1 = c - AX2_LTM_SKIP;
      if (k0 < 0) return Number.NaN;
      let rows = 0;
      for (let k = k0 + 1; k <= k1; k++) if (s.idx.has(CAL[k])) rows++;
      const i1 = nsRowAt(s, k1), i0 = nsRowAt(s, k0);
      return rows >= P.minA && i1 !== undefined && i0 !== undefined && cl[i0] > 0 ? cl[i1] / cl[i0] - 1 : Number.NaN;
    }
    if (hy.id === "VCR1") {
      if (c - P.b < 0) return Number.NaN;
      const sdw = (len: number, minN: number): number => {
        const v: number[] = [];
        for (let k = c - len + 1; k <= c; k++) { const r = dret(k); if (Number.isFinite(r)) v.push(r); }
        if (v.length < minN || v.length < 2) return Number.NaN;
        const m = v.reduce((a, x) => a + x, 0) / v.length;
        let ss = 0;
        for (const x of v) ss += (x - m) ** 2;
        return Math.sqrt(ss / (v.length - 1));
      };
      const sh = sdw(P.a, P.minA), lg = sdw(P.b, P.minB);
      return sh >= 0 && lg > 0 ? sh / lg : Number.NaN;
    }
    if (hy.id === "SKW1") {
      if (c - P.a < 0) return Number.NaN;
      const v: number[] = [];
      for (let k = c - P.a + 1; k <= c; k++) { const r = dret(k); if (Number.isFinite(r)) v.push(r); }
      if (v.length < P.minA) return Number.NaN;
      const m = v.reduce((a, x) => a + x, 0) / v.length;
      let m2 = 0, m3 = 0;
      for (const x of v) { m2 += (x - m) ** 2; m3 += (x - m) ** 3; }
      m2 /= v.length; m3 /= v.length;
      return m2 > 0 ? m3 / m2 ** 1.5 : Number.NaN;
    }
    if (hy.id === "DBT1") {
      if (c - P.a < 0) return Number.NaN;
      let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
      for (let k = c - P.a + 1; k <= c; k++) { const y = dret(k), x = axBr[k]; if (!Number.isFinite(y) || !Number.isFinite(x) || !(x < 0)) continue; n++; sx += x; sy += y; sxx += x * x; sxy += x * y; }
      const den = n * sxx - sx * sx;
      return n >= P.minA && den > 0 ? (n * sxy - sx * sy) / den : Number.NaN;
    }
    if (hy.id === "PDL1") {
      if (c - P.a < 0) return Number.NaN;
      const ys: number[] = [], X: number[][] = [];
      for (let k = c - P.a + 1; k <= c; k++) {
        const y = dret(k);
        if (!Number.isFinite(y)) continue;
        const row: number[] = [];
        let ok = true;
        for (let j = 0; j <= P.b; j++) { const x = k - j >= 0 ? axBr[k - j] : Number.NaN; if (!Number.isFinite(x)) { ok = false; break; } row.push(x); }
        if (ok) { ys.push(y); X.push(row); }
      }
      return ys.length >= P.minA ? axDelay(ys, X) : Number.NaN;
    }
    if (hy.id === "CSK1") {
      if (c - P.a < 0) return Number.NaN;
      const ys: number[] = [], xs: number[] = [];
      for (let k = c - P.a + 1; k <= c; k++) { const y = dret(k), x = axBr[k]; if (Number.isFinite(y) && Number.isFinite(x)) { ys.push(y); xs.push(x); } }
      if (ys.length < P.minA) return Number.NaN;
      const n = ys.length, my = ys.reduce((a, x) => a + x, 0) / n, mx = xs.reduce((a, x) => a + x, 0) / n;
      let num = 0, vy = 0, vx = 0;
      for (let i = 0; i < n; i++) { const ey = ys[i] - my, ex = xs[i] - mx; num += ey * ex * ex; vy += ey * ey; vx += ex * ex; }
      num /= n; vy /= n; vx /= n;
      const den = Math.sqrt(vy) * vx;
      return den > 0 ? num / den : Number.NaN;
    }
    if (hy.id === "UVR1") {
      if (c - P.a < 0) return Number.NaN;
      let n = 0, up = 0, tot = 0;
      for (let k = c - P.a + 1; k <= c; k++) {
        const r = dret(k), i = s.idx.get(CAL[k]);
        if (i === undefined || !Number.isFinite(r) || !(axTv(s, i) > 0)) continue;
        n++; tot += axTv(s, i);
        if (r > 0) up += axTv(s, i);
      }
      return n >= P.minA && tot > 0 ? up / tot : Number.NaN;
    }
    if (hy.id === "ACR1") {
      if (c - P.a < 0) return Number.NaN;
      const a: number[] = [], b: number[] = [];
      for (let k = c - P.a + 2; k <= c; k++) { const r1 = dret(k - 1), r0 = dret(k); if (Number.isFinite(r1) && Number.isFinite(r0)) { a.push(r1); b.push(r0); } }
      if (a.length < P.minA) return Number.NaN;
      const n = a.length, ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n;
      let sab = 0, saa = 0, sbb = 0;
      for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
      return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : Number.NaN;
    }
    if (hy.id === "NPX1") {
      if (c - P.a < 0) return Number.NaN;
      const i = nsRowAt(s, c - P.a);
      return i !== undefined && s.raw[i] > 0 ? s.raw[i] : Number.NaN;
    }
    // ---- 회차 3(queue-20261205.md) ----
    if (hy.id === "PCR1") return pcrMap(c, P).get(s.code) ?? Number.NaN;
    if (hy.id === "SRT1") {
      if (c - P.a < 0) return Number.NaN;
      const v: number[] = [];
      for (let k = c - P.a + 1; k <= c; k++) { const r = dret(k); if (Number.isFinite(r)) v.push(r); }
      if (v.length < P.minA) return Number.NaN;
      let sm = 0, dn = 0;
      for (const x of v) { sm += x; if (x < 0) dn += x * x; }
      const dd = Math.sqrt(dn / v.length);
      return dd > 0 ? sm / v.length / dd : Number.NaN;
    }
    if (hy.id === "DRS1") {
      const mi = h.monthEnds.indexOf(CAL[c]);
      if (mi - P.a < 0) return Number.NaN;
      const ms: { m: number; ex: number; j: number }[] = [];
      for (let j = 0; j < P.a; j++) {
        const e = h.calIdx.get(h.monthEnds[mi - j]) as number, pv = h.calIdx.get(h.monthEnds[mi - j - 1]) as number;
        const iE = nsRowAt(s, e), iP = nsRowAt(s, pv);
        if (iE === undefined || iP === undefined || !(cl[iE] > 0) || !(cl[iP] > 0)) continue;
        let mk = 1;
        for (let k = pv + 1; k <= e; k++) if (Number.isFinite(axBr[k])) mk *= 1 + axBr[k];
        ms.push({ m: mk - 1, ex: cl[iE] / cl[iP] - 1 - (mk - 1), j });
      }
      if (ms.length < P.minA) return Number.NaN;
      ms.sort((x, y) => x.m - y.m || x.j - y.j);
      let sm = 0;
      for (let q = 0; q < P.b; q++) sm += ms[q].ex;
      return sm / P.b;
    }
    if (hy.id === "CGO1") {
      if (c - P.a < 0) return Number.NaN;
      let n = 0, sw = 0, swp = 0;
      for (let k = c - P.a + 1; k <= c; k++) {
        const i = s.idx.get(CAL[k]);
        if (i === undefined || !(cl[i] > 0)) continue;
        const tv = axTv(s, i), mc = s.mcapRow[i] * AX3_EOK;
        if (!(tv > 0) || !(mc > 0)) continue;
        const w = tv / mc;
        n++; sw += w; swp += w * cl[i];
      }
      const i1 = nsRowAt(s, c);
      if (n < P.minA || !(sw > 0) || i1 === undefined || !(cl[i1] > 0)) return Number.NaN;
      return (cl[i1] - swp / sw) / cl[i1];
    }
    if ((AX5_SHORT_IDS as readonly string[]).includes(hy.id) || (AX6_SHORT_IDS as readonly string[]).includes(hy.id)) return shortScore(hy, s, c, P);
    if (hy.id === "FIA1" || hy.id === "IFC1") {
      if (!axFlow) throw new Error("수급 파일이 로딩되지 않았다(axPrep4) — 중단");
      const fl = axFlow.get(s.code);
      if (!fl || c - P.a < 0) return Number.NaN;
      if (hy.id === "FIA1") {
        let n = 0, ag = 0, dis = 0;
        for (let k = c - P.a + 1; k <= c; k++) {
          if (!s.idx.has(CAL[k]) || !Number.isFinite(fl.f[k]) || !Number.isFinite(fl.o[k]) || !Number.isFinite(fl.p[k])) continue;
          n++; const a = Math.sign(fl.f[k]), b = Math.sign(fl.o[k]);
          if (a !== 0 && b !== 0) { if (a === b) ag++; else dis++; }
        }
        return n >= P.minA ? (ag - dis) / n : Number.NaN;
      }
      const xs: number[] = [], ys: number[] = [];
      for (let k = c - P.a + 1; k <= c; k++) { if (!s.idx.has(CAL[k]) || !Number.isFinite(fl.f[k]) || !Number.isFinite(fl.o[k]) || !Number.isFinite(fl.p[k])) continue; const r = dret(k); if (Number.isFinite(r)) { xs.push(fl.o[k]); ys.push(r); } }
      if (xs.length < P.minA) return Number.NaN;
      const m = xs.length, mx = xs.reduce((a, b) => a + b, 0) / m, my = ys.reduce((a, b) => a + b, 0) / m;
      let sxy = 0, sxx = 0, syy = 0;
      for (let t = 0; t < m; t++) { sxy += (xs[t] - mx) * (ys[t] - my); sxx += (xs[t] - mx) ** 2; syy += (ys[t] - my) ** 2; }
      return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : Number.NaN;
    }
    if (hy.id === "STK1") {
      if (c - P.a < 0) return Number.NaN;
      let nv = 0, run = 0, best = 0;
      for (let k = c - P.a + 1; k <= c; k++) { const r = dret(k); if (!Number.isFinite(r)) { run = 0; continue; } nv++; if (r > 0) { run++; if (run > best) best = run; } else run = 0; }
      return nv >= P.minA ? best : Number.NaN;
    }
    if (hy.id === "TOM1") {
      const mi = h.monthEnds.indexOf(CAL[c]);
      if (mi - P.a < 0) return Number.NaN;
      let sum = 0, nv = 0;
      for (let j = 0; j < P.a; j++) { const e = h.calIdx.get(h.monthEnds[mi - j]) as number, i1 = nsRowAt(s, e), i0 = nsRowAt(s, e - AX6_TOM_DAYS); if (i1 === undefined || i0 === undefined || !(cl[i1] > 0) || !(cl[i0] > 0)) continue; sum += cl[i1] / cl[i0] - 1; nv++; }
      return nv >= P.minA ? sum / nv : Number.NaN;
    }
    if (hy.id === "TLN1") {
      if (c - P.a < 0) return Number.NaN;
      const px: number[] = [], py: number[] = [];
      for (let k = c - P.a + 1; k <= c; k++) { const i = s.idx.get(CAL[k]); if (i === undefined || !(cl[i] > 0)) continue; px.push(k - (c - P.a + 1)); py.push(Math.log(cl[i])); }
      if (px.length < P.minA) return Number.NaN;
      const mx = px.reduce((a, b) => a + b, 0) / px.length, my = py.reduce((a, b) => a + b, 0) / py.length;
      let sxy = 0, sxx = 0, syy = 0;
      for (let t = 0; t < px.length; t++) { sxy += (px[t] - mx) * (py[t] - my); sxx += (px[t] - mx) ** 2; syy += (py[t] - my) ** 2; }
      return sxx > 0 && syy > 0 ? Math.sign(sxy) * ((sxy * sxy) / (sxx * syy)) : Number.NaN;
    }
    if (hy.id === "KPS1") {
      const mi = h.monthEnds.indexOf(CAL[c]);
      if (mi - P.a + 1 < 0) return Number.NaN;
      let cnt = 0, valid = 0;
      for (let j = 0; j < P.a; j++) { const d2 = h.monthEnds[mi - j]; if (d2 < "2011-01-31") continue; valid++; if (rank200(h.calIdx.get(d2) as number).rank.has(s.code)) cnt++; }
      return valid >= P.minA ? cnt / valid : Number.NaN;
    }
    // ---- 회차 14(queue-20261216.md) 애널리스트 의견·목표주가 ----
    if ((AX14_IDS as readonly string[]).includes(hy.id)) {
      if (!axR14) throw new Error("회차 14 자료가 로딩되지 않았다(axPrep4) — 중단");
      if (hy.id === "TPR1") return tpr1At(axR14, s.code, CAL[c], P.a, P.minA, r14Adj(s));
      if (hy.id === "REC1") return rec1At(axR14, s.code, CAL[c], P.a, P.minA);
      const v = r14Tpg(c, P.a, P.minA).get(s.code); return v === undefined ? Number.NaN : v;
    }
    // ---- 회차 13(queue-20261215.md) 묶음 위성 ----
    if ((AX13_IDS as readonly string[]).includes(hy.id)) { const v = r13Map(hy.id, c, P.a).get(s.code); return v === undefined ? Number.NaN : v; }
    // ---- 회차 12(queue-20261214.md) ----
    if ((AX12_IDS as readonly string[]).includes(hy.id)) {
      if (!axR12) throw new Error("회차 12 자료가 로딩되지 않았다(axPrep4) — 중단");
      const sec = r12Sec(s, c);
      if (sec === null) return Number.NaN;
      if (hy.id === "IRM1") {
        const k0 = c - P.a, k1 = c - R12_IRM_SKIP;
        if (k0 < 0) return Number.NaN;
        let rows = 0;
        for (let k = k0 + 1; k <= k1; k++) if (s.idx.has(CAL[k])) rows++;
        const i1 = nsRowAt(s, k1), i0 = nsRowAt(s, k0), ir = r12IdxRet(axR12, sec, k0, k1);
        return rows >= P.minA && i1 !== undefined && i0 !== undefined && cl[i0] > 0 && Number.isFinite(ir) ? cl[i1] / cl[i0] - 1 - ir : Number.NaN;
      }
      if (hy.id === "USL1") return r12UsRet(axR12, sec, CAL[c], P.a);
      const own = pbrAt(c, s, P.a);
      return own.why === "ok" ? r12RelLogPbr(own.pbr, r12Peers(c, P.a).get(sec) ?? [], P.minA) : Number.NaN;
    }
    // ---- 회차 11(queue-20261213.md) ----
    if ((AX11_IDS as readonly string[]).includes(hy.id)) {
      if (!axR11) throw new Error("회차 11 DART 자료가 로딩되지 않았다(axPrep4) — 중단");
      const v = r11At(axR11, hy.id, s.code, CAL[c], P.a);
      return v === null ? Number.NaN : v;
    }
    // ---- 회차 10(queue-20261212.md) ----
    if ((AX10_IDS as readonly string[]).includes(hy.id)) {
      if (!axR10) throw new Error("회차 10 DART 자료가 로딩되지 않았다(axPrep4) — 중단");
      const d = CAL[c];
      if (hy.id === "RTL1") { const v = rtl1At(axR10, s.code, d, P.a); return v === null ? Number.NaN : v; }
      if (hy.id === "TEN1") { const v = ten1At(axR10, s.code, d, P.a); return v === null ? Number.NaN : v; }
      const dv = dbt1DeltaAt(axR10, s.code, d, P.a), i = s.idx.get(d);
      if (dv === null || i === undefined || !(s.mcapRow[i] > 0)) return Number.NaN;
      return dv / (s.mcapRow[i] * 1e8);
    }
    // ---- 회차 9(queue-20261211.md) ----
    if ((AX9_IDS as readonly string[]).includes(hy.id)) {
      if (!axR9) throw new Error("회차 9 DART 자료가 로딩되지 않았다(axPrep4) — 중단");
      const d = CAL[c];
      if (hy.id === "HIR1") { const v = hir1At(axR9, s.code, d, P.a); return v === null ? Number.NaN : v; }
      if (hy.id === "MSC1") { const v = msc1At(axR9, s.code, d, P.a); return v === null ? Number.NaN : v; }
      const sh = bbk1SharesAt(axR9, s.code, d, P.a), i = s.idx.get(d);
      if (sh === null || i === undefined || !(s.raw[i] > 0) || !(s.mcapRow[i] > 0)) return Number.NaN;
      return sh / ((s.mcapRow[i] * 1e8) / s.raw[i]);
    }
    // ---- 회차 8(queue-20261210.md) ----
    if ((AX8_FLOW8_IDS as readonly string[]).includes(hy.id)) {
      if (!axFlow8) throw new Error("세부 유형 수급 파일이 로딩되지 않았다(axPrep4) — 중단");
      const arr = axFlow8.get(s.code)?.[AX8_FLOW8_COL[hy.id]];
      if (!arr || c - P.a < 0) return Number.NaN;
      let n = 0, sum = 0;
      for (let k = c - P.a + 1; k <= c; k++) { if (!s.idx.has(CAL[k]) || !Number.isFinite(arr[k])) continue; n++; sum += arr[k]; }
      const i1 = nsRowAt(s, c), mc = i1 === undefined ? 0 : s.mcapRow[i1] * AX4_MCAP_EOK_TO_UNIT;
      return n >= P.minA && mc > 0 ? sum / mc : Number.NaN;
    }
    if ((AX8_FIN_IDS as readonly string[]).includes(hy.id)) {
      if (!axFin4) throw new Error("재무 파일이 로딩되지 않았다(axPrep4) — 중단");
      const list = axFin4.get(s.code);
      if (!list) return Number.NaN;
      const v = rst1At(list, CAL[c], P.a);
      return v === null ? Number.NaN : v;
    }
    // ---- 회차 7(queue-20261209.md) ----
    if (hy.id === "SZ1") { const i = s.idx.get(CAL[c]); return i !== undefined && s.mcapRow[i] > 0 ? s.mcapRow[i] : Number.NaN; }
    if (hy.id === "VVO1") {
      if (c - P.a < 0) return Number.NaN;
      const tvs: number[] = [];
      for (let k = c - P.a + 1; k <= c; k++) { const i = s.idx.get(CAL[k]); if (i === undefined) continue; const tv = axTv(s, i); if (tv > 0) tvs.push(tv); }
      if (tvs.length < P.minA) return Number.NaN;
      const m = tvs.reduce((a, b) => a + b, 0) / tvs.length;
      let ss = 0;
      for (const x of tvs) ss += (x - m) ** 2;
      return m > 0 ? Math.sqrt(ss / tvs.length) / m : Number.NaN;
    }
    if ((AX7_FIN_IDS as readonly string[]).includes(hy.id)) {
      if (!axFin4) throw new Error("재무 파일이 로딩되지 않았다(axPrep4) — 중단");
      const list = axFin4.get(s.code);
      if (!list) return Number.NaN;
      const v = hy.id === "DOL1" ? dol1At(list, CAL[c], P.a) : rlg1At(list, CAL[c], P.a);
      return v === null ? Number.NaN : v;
    }
    if (hy.id === "DPG1") { const r = divAt(s.code, CAL[c], P.a); return r.why === "ok" && r.dps !== undefined && r.dps > 0 && r.d1 !== undefined && r.d1 !== null && r.d1 > 0 ? r.dps / r.d1 - 1 : Number.NaN; }
    if ((AX6_FIN_IDS as readonly string[]).includes(hy.id)) {
      if (!axFin4) throw new Error("재무 파일이 로딩되지 않았다(axPrep4) — 중단");
      const list = axFin4.get(s.code);
      if (!list) return Number.NaN;
      const d = CAL[c], v = hy.id === "OMG1" ? omg1At(list, d, P.a) : hy.id === "RVS1" ? rvs1At(list, d, P.a) : atc1At(list, d, P.a);
      return v === null ? Number.NaN : v;
    }
    if (hy.id === "TRN1") {
      let n = 0, sum = 0;
      for (let k = c - P.a + 1; k <= c; k++) { const i = s.idx.get(CAL[k]); if (i === undefined || !(cl[i] > 0)) continue; const tv = axTv(s, i), mc = s.mcapRow[i] * AX3_EOK; if (tv > 0 && mc > 0) { n++; sum += tv / mc; } }
      return n >= P.minA ? sum / n : Number.NaN;
    }
    if (hy.id === "RWM1") {
      const mi = h.monthEnds.indexOf(CAL[c]);
      if (mi - P.a < 0) return Number.NaN;
      let pos = 0, nv = 0;
      for (let j = 0; j < P.a; j++) {
        const e = h.calIdx.get(h.monthEnds[mi - j]) as number, pv = h.calIdx.get(h.monthEnds[mi - j - 1]) as number;
        const iE = nsRowAt(s, e), iP = nsRowAt(s, pv);
        if (iE === undefined || iP === undefined || !(cl[iE] > 0) || !(cl[iP] > 0)) continue;
        let mk = 1;
        for (let k = pv + 1; k <= e; k++) if (Number.isFinite(axBr[k])) mk *= 1 + axBr[k];
        nv++; if (cl[iE] / cl[iP] - 1 - (mk - 1) > 0) pos++;
      }
      return nv >= P.minA ? pos / nv : Number.NaN;
    }
    if ((AX4_FLOW_IDS as readonly string[]).includes(hy.id)) return flowScore(hy, s, c, P);
    if ((AX5_FIN_IDS as readonly string[]).includes(hy.id)) {
      if (!axFin4) throw new Error("재무 파일이 로딩되지 않았다(axPrep4) — 중단");
      const list = axFin4.get(s.code);
      if (!list) return Number.NaN;
      const d = CAL[c], v = hy.id === "OPS1" ? ops1At(list, d, P.a) : hy.id === "DOI1" ? doi1At(list, d, P.a) : hy.id === "OQM1" ? oqm1At(list, d, P.a) : hy.id === "NIG1" ? nig1At(list, d, P.a) : oar1At(list, d, P.a);
      return v === null ? Number.NaN : v;
    }
    if ((AX4_FIN_IDS as readonly string[]).includes(hy.id)) {
      if (!axFin4) throw new Error("재무 파일이 로딩되지 않았다(axPrep4) — 중단");
      const list = axFin4.get(s.code);
      if (!list) return Number.NaN;
      const d = CAL[c], v = hy.id === "IQ1" ? iq1At(list, d, P.a) : hy.id === "RSB1" ? rsb1At(list, d, P.a) : hy.id === "OCS1" ? ocs1At(list, d, P.a) : deq1At(list, d, P.a);
      return v === null ? Number.NaN : v;
    }
    if ((AX3_FIN_IDS as readonly string[]).includes(hy.id)) {
      const list = axFin?.get(s.code);
      if (!axFin) throw new Error("재무 파일이 로딩되지 않았다(axPrep) — 중단");
      if (!list) return Number.NaN;
      const d = CAL[c], i = s.idx.get(d);
      const v = hy.id === "SGR1" ? sgrAt(list, d, P.a) : hy.id === "LEV1" ? levAt(list, d, P.a) : hy.id === "AGR1" ? agrAt(list, d, P.a) : hy.id === "OPM1" ? opmAt(list, d, P.a) : hy.id === "ATO1" ? atoAt(list, d, P.a) : spAt(list, d, P.a, i === undefined ? 0 : s.mcapRow[i] * AX3_EOK);
      return v === null ? Number.NaN : v;
    }
    throw new Error(`알 수 없는 가설 ${hy.id}`);
  };
  const fpdIndepMemo = new Map<string, Map<string, number>>();
  const fin4RecMemo = new Map<string, Rp4[]>();
  /** 회차 4 재무 지표 독립 재계산(사전 점검 전용): lib/autoRound4Fin.ts를 거치지 않고 R fin·백필·재무 보강 원 행에서 다시 만든 보고서로 계산한다. */
  const fin4Indep = (id: string, code: string, d: string, maxAge: number): number | null => {
    if (!axFin4Raw) throw new Error("재무 파일이 로딩되지 않았다(axPrep4) — 중단");
    let recs = fin4RecMemo.get(code);
    if (!recs) {
      recs = [];
      const ord: Record<string, number> = { "11013": 1, "11012": 2, "11014": 3, "11011": 4 }, seen = new Set<string>();
      for (const r of axFin4Raw.r) {
        if (String(r.stock_code) !== code) continue;
        const rc = String(r.reprt_code), cum = rc === "11012" || rc === "11014";
        seen.add(`${Number(r.bsns_year)}|${ord[rc]}`);
        recs.push({ fs: String(r.fs_div), y: Number(r.bsns_year), ord: ord[rc], rcept: axIso(r.rcept_dt), ni: axNn(r[cum ? "ni_a" : "ni_c"]), niPrev: axNn(r[cum ? "ni_pa" : "ni_p"]), oi: axNn(r[cum ? "oi_a" : "oi_c"]), oiPrev: axNn(r[cum ? "oi_pa" : "oi_p"]), eq: axNn(r.eq_c), rev: axNn(r[cum ? "rev_a" : "rev_c"]), revPrev: axNn(r[cum ? "rev_pa" : "rev_p"]), assets: axNn(r.assets_c) , st: String(r.status) });
      }
      const nonDec = axFin4Raw.pre.some((r) => String(r.stock_code) === code && String(r.kind) === "annual" && String(r.period_end).slice(5, 7) !== "12");
      if (!nonDec) for (const r of axFin4Raw.pre) {
        if (String(r.stock_code) !== code) continue;
        const m = Number(String(r.period_end).slice(5, 7)), o = m === 3 ? 1 : m === 6 ? 2 : m === 9 ? 3 : m === 12 ? 4 : 0;
        if (o === 0 || seen.has(`${Number(r.bsns_year)}|${o}`)) continue;
        const a = axFin4Raw.ar.find((x) => String(x.rcept_no) === String(r.rcept_no));
        const nm = axNn(r.ni_months), om = a ? axNn(a.oi_months) : null, rm = a ? axNn(a.rev_months) : null, nOk = nm !== null && Math.abs(nm - m) <= 1, oOk = om !== null && Math.abs(om - m) <= 1, rOk = rm !== null && Math.abs(rm - m) <= 1;
        recs.push({ fs: String(r.eq_total_basis) === "sep" ? "OFS" : "CFS", y: Number(r.bsns_year), ord: o, rcept: axIso(r.rcept_dt), ni: nOk ? axNn(r.ni_ytd) : null, niPrev: nOk ? axNn(r.ni_prev_ytd) : null, oi: oOk && a ? axNn(a.oi_ytd) : null, oiPrev: oOk && a ? axNn(a.oi_prev_ytd) : null, eq: axNn(r.eq_total), rev: rOk && a ? axNn(a.rev_ytd) : null, revPrev: rOk && a ? axNn(a.rev_prev_ytd) : null, assets: a ? axNn(a.assets_total) : null });
      }
      fin4RecMemo.set(code, recs);
    }
    if (id === "RLG1") {
      // 같은 (사업연도, 순서, fs)의 가장 늦은 접수본 → (사업연도, 순서)별로 fs 중 가장 이른 접수일
      const perFs = new Map<string, string>(), byYo = new Map<string, string>();
      for (const x of recs) { if (!(x.rcept < d)) continue; const k = `${x.y}|${x.ord}|${x.fs}`, b = perFs.get(k); if (b === undefined || x.rcept > b) perFs.set(k, x.rcept); }
      for (const [k, rc] of perFs) { const kk = k.split("|").slice(0, 2).join("|"), b = byYo.get(kk); if (b === undefined || rc < b) byYo.set(kk, rc); }
      let ly = -1, lq = 0;
      for (const [kk, rc] of byYo) { if ((Date.parse(d) - Date.parse(rc)) / 86_400_000 > maxAge) continue; const [yy, qq] = kk.split("|").map(Number); if (yy > ly || (yy === ly && qq > lq)) { ly = yy; lq = qq; } }
      if (ly < 0) return null;
      let tot = 0;
      for (let j = 0; j < RLG_REPORTS; j++) {
        const qi = ly * 4 + (lq - 1) - j, yy = Math.floor(qi / 4), qq = (qi % 4) + 1, rc = byYo.get(`${yy}|${qq}`);
        if (rc === undefined) return null;
        const lag = (Date.parse(rc) - Date.parse(`${yy}-${["03-31", "06-30", "09-30", "12-31"][qq - 1]}`)) / 86_400_000;
        if (!(lag >= 0 && lag <= RLG_MAX_LAG_DAYS)) return null;
        tot += (qq === 4 ? RLG_DEADLINE_ANNUAL_DAYS : RLG_DEADLINE_QUARTER_DAYS) - lag;
      }
      return tot / RLG_REPORTS;
    }
    for (const fs of ["CFS", "OFS"]) {
      const best = new Map<string, Rp4>();
      for (const x of recs) { if (x.fs !== fs || !(x.rcept < d)) continue; const k = `${x.y}|${x.ord}`, b = best.get(k); if (!b || x.rcept > b.rcept) best.set(k, x); }
      const all = [...best.values()];
      const cand = all.filter((x) => (id !== "DEQ1" || x.ord === 4) && (Date.parse(d) - Date.parse(x.rcept)) / 86_400_000 <= maxAge);
      if (!cand.length) continue;
      const L = cand.reduce((a, b) => (b.y > a.y || (b.y === a.y && b.ord > a.ord) ? b : a));
      const prevAnn = all.filter((x) => x.ord === 4 && x.y === L.y - 1 && x.rcept < L.rcept).sort((a, b) => (a.rcept < b.rcept ? 1 : -1))[0];
      const gc = (r: Rp4, it: "ni" | "oi" | "rev"): number | null => (it === "ni" ? r.ni : it === "oi" ? r.oi : r.rev);
      const ttmOf = (it: "ni" | "oi" | "rev"): number | null => {
        const cur = gc(L, it), pv = it === "ni" ? L.niPrev : it === "oi" ? L.oiPrev : L.revPrev, an = prevAnn ? gc(prevAnn, it) : null;
        if (cur === null) return null;
        if (L.ord === 4) return cur;
        return pv === null || an === null ? null : an + cur - pv;
      };
      const qv = (y: number, q: number, it: "ni" | "oi" | "rev"): { v: number; eq: number | null } | null => {
        const r = best.get(`${y}|${q}`);
        if (!r) return null;
        const cur = gc(r, it);
        if (cur === null) return null;
        if (q === 1) return { v: cur, eq: r.eq };
        const p = best.get(`${y}|${q - 1}`), pv = p ? gc(p, it) : null;
        return pv === null ? null : { v: cur - pv, eq: r.eq };
      };
      const series = (it: "ni" | "oi" | "rev"): ({ v: number; eq: number | null } | null)[] => Array.from({ length: AX4_Q_COUNT }, (_, j) => { const qi = L.y * 4 + (L.ord - 1) - j; return qv(Math.floor(qi / 4), (qi % 4) + 1, it); });
      let v: number | null = null;
      if (id === "IQ1") { const n = ttmOf("ni"), o = ttmOf("oi"); v = n !== null && o !== null && o > 0 ? n / o : null; }
      else if (id === "DEQ1") v = L.eq !== null && prevAnn && prevAnn.eq !== null && prevAnn.eq > 0 ? L.eq / prevAnn.eq - 1 : null;
      else if (id === "RSB1") {
        const ro = series("ni").filter((x): x is { v: number; eq: number } => x !== null && x.eq !== null && x.eq > 0).map((x) => x.v / x.eq);
        if (ro.length >= AX4_Q_MIN) { const mean = ro.reduce((a, b) => a + b, 0) / ro.length; v = Math.sqrt(ro.reduce((a, b) => a + (b - mean) * (b - mean), 0) / ro.length); }
      } else if (id === "OCS1") {
        const q = series("oi").filter((x): x is { v: number; eq: number | null } => x !== null);
        if (q.length >= AX4_Q_MIN) v = q.filter((x) => x.v > 0).length / q.length;
      } else if (id === "OPS1") {
        const so = series("oi"), sr = series("rev"), mg: number[] = [];
        for (let j = 0; j < AX4_Q_COUNT; j++) { const a = so[j], b = sr[j]; if (a !== null && b !== null && b.v > 0) mg.push(a.v / b.v); }
        if (mg.length >= AX4_Q_MIN) { const mean = mg.reduce((a, b) => a + b, 0) / mg.length; v = Math.sqrt(mg.reduce((a, b) => a + (b - mean) * (b - mean), 0) / mg.length); }
      } else if (id === "OMG1" || id === "ATC1") {
        const Lp = best.get(`${L.y - 1}|${L.ord}`);
        const ttmR = (r: Rp4, it: "oi" | "rev"): number | null => {
          const cur = gc(r, it);
          if (cur === null) return null;
          if (r.ord === 4) return cur;
          const pv = it === "oi" ? r.oiPrev : r.revPrev, an = all.filter((x) => x.ord === 4 && x.y === r.y - 1 && x.rcept < r.rcept).sort((a, b) => (a.rcept < b.rcept ? 1 : -1))[0], av = an ? gc(an, it) : null;
          return pv === null || av === null ? null : av + cur - pv;
        };
        const val = (r: Rp4): number | null => { const rv = ttmR(r, "rev"); if (id === "ATC1") return rv !== null && rv > 0 && r.assets !== null && r.assets > 0 ? rv / r.assets : null; const o = ttmR(r, "oi"); return o !== null && rv !== null && rv > 0 ? o / rv : null; };
        const a = val(L), b = Lp ? val(Lp) : null;
        v = a !== null && b !== null ? a - b : null;
      } else if (id === "RST1") {
        let yy = L.y, qq = L.ord, corr = 0, okAll = true;
        for (let j = 0; j < RST1_REPORTS; j++) {
          const r = best.get(`${yy}|${qq}`);
          if (!r || (r.st !== "orig" && r.st !== "corr")) { okAll = false; break; }
          if (r.st === "corr") corr++;
          qq--; if (qq === 0) { qq = 4; yy--; }
        }
        v = okAll ? corr / RST1_REPORTS : null;
      } else if (id === "DOL1") {
        const so = series("oi"), sr = series("rev"), xs: number[] = [], ys: number[] = [];
        for (let j = 0; j < AX4_Q_COUNT; j++) { const a = so[j], b = sr[j]; if (a !== null && b !== null) { xs.push(b.v); ys.push(a.v); } }
        if (xs.length >= AX4_Q_MIN) {
          const n = xs.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
          const cv = xs.reduce((a, b, t) => a + (b - mx) * (ys[t] - my), 0) / n, vx = xs.reduce((a, b) => a + (b - mx) * (b - mx), 0) / n;
          v = vx > 0 && mx > 0 && my > 0 ? (cv / vx) * (mx / my) : null;
        }
      } else if (id === "RVS1") {
        const P2 = L.ord === 1 ? best.get(`${L.y - 1}|4`) : best.get(`${L.y}|${L.ord - 1}`);
        const yy = (r: Rp4): number | null => (r.rev !== null && r.revPrev !== null && r.revPrev > 0 ? r.rev / r.revPrev - 1 : null);
        const a = yy(L), b = P2 ? yy(P2) : null;
        v = a !== null && b !== null ? a - b : null;
      } else if (id === "DOI1") v = L.oi !== null && L.oiPrev !== null && L.oiPrev > 0 ? L.oi / L.oiPrev - 1 : null;
      else if (id === "NIG1") v = L.ni !== null && L.niPrev !== null && L.niPrev > 0 ? L.ni / L.niPrev - 1 : null;
      else if (id === "OAR1") { const o = ttmOf("oi"); v = o !== null && L.assets !== null && L.assets > 0 ? o / L.assets : null; }
      else if (id === "OQM1") { const so = series("oi"); v = so[0] !== null && so[1] !== null && L.assets !== null && L.assets > 0 ? (so[0].v - so[1].v) / L.assets : null; }
      if (v !== null && Number.isFinite(v)) return v;
    }
    return null;
  };
  const pcrIndepMemo = new Map<string, Map<string, number>>();
  /** 재무 지표 독립 재계산(사전 점검 전용): lib/autoRound3Fin.ts를 거치지 않고 fin.parquet 원 행에서 직접 계산한다. */
  const finIndep = (id: string, code: string, d: string, maxAge: number, mcapWon: number): number | null => {
    const rows = axFinRaw?.get(code) ?? [];
    if (!axFinRaw) throw new Error("재무 파일이 로딩되지 않았다(axPrep) — 중단");
    const iso = (x: unknown): string => { const t = String(x ?? ""); return /^\d{8}$/.test(t) ? `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6)}` : t.slice(0, 10); };
    const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
    const pick = (y: number, rc: string, fs: string, before: string): Record<string, unknown> | undefined => {
      let best: Record<string, unknown> | undefined;
      for (const r of rows) if (Number(r.bsns_year) === y && String(r.reprt_code) === rc && String(r.fs_div) === fs && iso(r.rcept_dt) < before && (!best || iso(r.rcept_dt) > iso(best.rcept_dt))) best = r;
      return best;
    };
    const add = (r: Record<string, unknown>): boolean => { const rc = String(r.reprt_code); return rc === "11012" || rc === "11014"; };
    const cur = (r: Record<string, unknown>, k: "rev" | "oi"): number | null => num(add(r) ? r[`${k}_a`] : r[`${k}_c`]);
    const prv = (r: Record<string, unknown>, k: "rev" | "oi"): number | null => num(add(r) ? r[`${k}_pa`] : r[`${k}_p`]);
    const ttmOf = (fs: string, r: Record<string, unknown>, k: "rev" | "oi"): number | null => {
      const cu = cur(r, k);
      if (cu === null) return null;
      if (String(r.reprt_code) === "11011") return cu;
      const pv = prv(r, k), fy = pick(Number(r.bsns_year) - 1, "11011", fs, iso(r.rcept_dt)), fv = fy ? num(fy[`${k}_c`]) : null;
      return pv === null || fv === null ? null : fv + cu - pv;
    };
    for (const fs of ["CFS", "OFS"]) {
      let latest: Record<string, unknown> | undefined;
      for (let y = 2026; y >= 2015 && !latest; y--) for (const rc of id === "AGR1" ? ["11011"] : ["11011", "11014", "11012", "11013"]) {
        const r = pick(y, rc, fs, d);
        if (r && (Date.parse(d) - Date.parse(iso(r.rcept_dt))) / 86_400_000 <= maxAge) { latest = r; break; }
      }
      if (!latest) continue;
      const as = num(latest.assets_c), li = num(latest.liab_c);
      let v: number | null = null;
      if (id === "SGR1") { const a = cur(latest, "rev"), b = prv(latest, "rev"); v = a !== null && b !== null && b > 0 ? a / b - 1 : null; }
      else if (id === "AGR1") { const pr = pick(Number(latest.bsns_year) - 1, "11011", fs, iso(latest.rcept_dt)), pa = pr ? num(pr.assets_c) : null; v = as !== null && pa !== null && pa > 0 ? as / pa - 1 : null; }
      else if (id === "LEV1") v = as !== null && li !== null && as > 0 && li >= 0 ? li / as : null;
      else if (id === "OPM1") { const r = ttmOf(fs, latest, "rev"), o = ttmOf(fs, latest, "oi"); v = r !== null && o !== null && r > 0 ? o / r : null; }
      else if (id === "ATO1") { const r = ttmOf(fs, latest, "rev"); v = r !== null && r > 0 && as !== null && as > 0 ? r / as : null; }
      else if (id === "SP1") { const r = ttmOf(fs, latest, "rev"); v = r !== null && r > 0 && mcapWon > 0 ? r / mcapWon : null; }
      if (v !== null && Number.isFinite(v)) return v;
    }
    return null;
  };
  /** 독립 재계산(사전 점검 전용): 달력 인덱스 맵·캐시 없이 날짜 문자열·행 맵·월말 날짜를 CAL에서 다시 도출해 계산한다. */
  const axIndep = (hy: AxHyp, s: S, c: number, P: AxP): number => {
    const rowOf = new Map<string, number>();
    for (let i = 0; i < s.dates.length; i++) rowOf.set(s.dates[i], i);
    const cl = mxClose(s), wd = (len: number): string[] => CAL.slice(c - len, c + 1);
    const rowBack = (k: number): number | undefined => { for (let t = k; t >= Math.max(k - NS_ROW_LOOKBACK, 0); t--) { const i = rowOf.get(CAL[t]); if (i !== undefined) return i; } return undefined; };
    const retOn = (d: string, p: string): number => { const i = rowOf.get(d), j = rowOf.get(p); return i !== undefined && j !== undefined && cl[i] > 0 && cl[j] > 0 ? cl[i] / cl[j] - 1 : Number.NaN; };
    if (hy.id === "REV1") {
      if (c - P.a < 0) return Number.NaN;
      const rows = wd(P.a).slice(1).filter((d) => rowOf.has(d)).length, i1 = rowBack(c), i0 = rowBack(c - P.a);
      return rows >= P.minA && i1 !== undefined && i0 !== undefined && cl[i0] > 0 ? cl[i1] / cl[i0] - 1 : Number.NaN;
    }
    if (hy.id === "ILQ1") {
      if (c - P.a < 0) return Number.NaN;
      const ds = wd(P.a), vals: number[] = [];
      for (let t = 1; t < ds.length; t++) { const r = retOn(ds[t], ds[t - 1]), i = rowOf.get(ds[t]); if (Number.isFinite(r) && i !== undefined && axTv(s, i) > 0) vals.push(Math.abs(r) / axTv(s, i)); }
      return vals.length >= P.minA ? vals.reduce((a, b) => a + b, 0) / vals.length : Number.NaN;
    }
    if (hy.id === "SEA1") {
      const lastOf = new Map<string, string>();
      for (const d of CAL) lastOf.set(d.slice(0, 7), d);
      const [y0, m0] = [Number(CAL[c].slice(0, 4)), Number(CAL[c].slice(5, 7))], tM = m0 === 12 ? 1 : m0 + 1, tY = m0 === 12 ? y0 + 1 : y0, vals: number[] = [];
      for (let j = 1; j <= P.a; j++) {
        const a = lastOf.get(`${tY - j}-${String(tM).padStart(2, "0")}`), b = lastOf.get(tM === 1 ? `${tY - j - 1}-12` : `${tY - j}-${String(tM - 1).padStart(2, "0")}`);
        if (a === undefined || b === undefined) continue;
        const iE = rowBack(CAL.indexOf(a)), iP = rowBack(CAL.indexOf(b));
        if (iE !== undefined && iP !== undefined && cl[iE] > 0 && cl[iP] > 0) vals.push(cl[iE] / cl[iP] - 1);
      }
      return vals.length >= P.minA ? vals.reduce((a, b) => a + b, 0) / vals.length : Number.NaN;
    }
    if (hy.id === "BAB1") {
      if (c - P.a < 0) return Number.NaN;
      const ds = wd(P.a), xs: number[] = [], ys: number[] = [];
      for (let t = 1; t < ds.length; t++) { const y = retOn(ds[t], ds[t - 1]), x = h.bhRet.get(ds[t]); if (Number.isFinite(y) && x !== undefined && Number.isFinite(x)) { xs.push(x); ys.push(y); } }
      if (xs.length < P.minA) return Number.NaN;
      const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
      let cov = 0, vr = 0;
      for (let t = 0; t < xs.length; t++) { cov += (xs[t] - mx) * (ys[t] - my); vr += (xs[t] - mx) ** 2; }
      return vr > 0 ? cov / vr : Number.NaN;
    }
    if (hy.id === "AV1") {
      if (c - P.b < 0) return Number.NaN;
      const m = (len: number): { m: number; n: number } => { const v = wd(len - 1).map((d) => rowOf.get(d)).filter((i): i is number => i !== undefined && axTv(s, i) > 0).map((i) => axTv(s, i)); return { m: v.length ? v.reduce((a, b) => a + b, 0) / v.length : Number.NaN, n: v.length }; };
      const sh = m(P.a), lg = m(P.b);
      return sh.n >= P.minA && lg.n >= P.minB && lg.m > 0 ? sh.m / lg.m : Number.NaN;
    }
    // ---- 회차 2(독립 구현: 날짜 문자열·행 맵, 합산 방식을 달리한 별도 계산) ----
    const vals = (len: number): number[] => { const ds = wd(len), v: number[] = []; for (let t = 1; t < ds.length; t++) { const r = retOn(ds[t], ds[t - 1]); if (Number.isFinite(r)) v.push(r); } return v; };
    if (hy.id === "FIP1") {
      if (c - P.a < 0) return Number.NaN;
      const v = vals(P.a);
      return v.length >= P.minA ? (v.filter((x) => x > 0).length - v.filter((x) => x < 0).length) / v.length : Number.NaN;
    }
    if (hy.id === "LTM1") {
      if (c - P.a < 0) return Number.NaN;
      const rows = CAL.slice(c - P.a + 1, c - AX2_LTM_SKIP + 1).filter((d) => rowOf.has(d)).length, i1 = rowBack(c - AX2_LTM_SKIP), i0 = rowBack(c - P.a);
      return rows >= P.minA && i1 !== undefined && i0 !== undefined && cl[i0] > 0 ? cl[i1] / cl[i0] - 1 : Number.NaN;
    }
    if (hy.id === "VCR1") {
      if (c - P.b < 0) return Number.NaN;
      const sd = (len: number, minN: number): number => { const v = vals(len); if (v.length < minN || v.length < 2) return Number.NaN; const s1 = v.reduce((a, x) => a + x, 0), s2 = v.reduce((a, x) => a + x * x, 0); return Math.sqrt(Math.max(0, (s2 - (s1 * s1) / v.length) / (v.length - 1))); };
      const sh = sd(P.a, P.minA), lg = sd(P.b, P.minB);
      return sh >= 0 && lg > 0 ? sh / lg : Number.NaN;
    }
    if (hy.id === "SKW1") {
      if (c - P.a < 0) return Number.NaN;
      const v = vals(P.a);
      if (v.length < P.minA) return Number.NaN;
      const n = v.length, e1 = v.reduce((a, x) => a + x, 0) / n, e2 = v.reduce((a, x) => a + x * x, 0) / n, e3 = v.reduce((a, x) => a + x * x * x, 0) / n;
      const m2 = e2 - e1 * e1, m3 = e3 - 3 * e1 * e2 + 2 * e1 ** 3;
      return m2 > 0 ? m3 / Math.pow(m2, 1.5) : Number.NaN;
    }
    if (hy.id === "DBT1") {
      if (c - P.a < 0) return Number.NaN;
      const ds = wd(P.a), xs: number[] = [], ys: number[] = [];
      for (let t = 1; t < ds.length; t++) { const y = retOn(ds[t], ds[t - 1]), x = h.bhRet.get(ds[t]); if (Number.isFinite(y) && x !== undefined && Number.isFinite(x) && x < 0) { xs.push(x); ys.push(y); } }
      if (xs.length < P.minA) return Number.NaN;
      const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
      let cov = 0, vr = 0;
      for (let t = 0; t < xs.length; t++) { cov += (xs[t] - mx) * (ys[t] - my); vr += (xs[t] - mx) ** 2; }
      return vr > 0 ? cov / vr : Number.NaN;
    }
    if (hy.id === "PDL1") {
      if (c - P.a < 0) return Number.NaN;
      const ds = wd(P.a), ys: number[] = [], rows: number[][] = [];
      for (let t = 1; t < ds.length; t++) {
        const y = retOn(ds[t], ds[t - 1]);
        if (!Number.isFinite(y)) continue;
        const k = c - P.a + t, row: number[] = [1];
        let ok = true;
        for (let j = 0; j <= P.b; j++) { const x = k - j >= 0 ? h.bhRet.get(CAL[k - j]) : undefined; if (x === undefined || !Number.isFinite(x)) { ok = false; break; } row.push(x); }
        if (ok) { ys.push(y); rows.push(row); }
      }
      if (ys.length < P.minA) return Number.NaN;
      // 절편 열을 포함한 비중심 정규방정식(가우스-조던)으로 SSR를 직접 계산한다
      const r2 = (cols: number): number => {
        const q = cols + 1, M: number[][] = Array.from({ length: q }, () => new Array<number>(q + 1).fill(0));
        for (let i = 0; i < ys.length; i++) for (let a = 0; a < q; a++) { M[a][q] += rows[i][a] * ys[i]; for (let b = 0; b < q; b++) M[a][b] += rows[i][a] * rows[i][b]; }
        for (let col = 0; col < q; col++) {
          let piv = col;
          for (let r = col + 1; r < q; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
          const tmp = M[col]; M[col] = M[piv]; M[piv] = tmp;
          const d = M[col][col];
          for (let b = col; b <= q; b++) M[col][b] /= d;
          for (let r = 0; r < q; r++) if (r !== col) { const f = M[r][col]; for (let b = col; b <= q; b++) M[r][b] -= f * M[col][b]; }
        }
        const beta = M.map((row) => row[q]);
        const my = ys.reduce((a, b) => a + b, 0) / ys.length;
        let ssr = 0, sst = 0;
        for (let i = 0; i < ys.length; i++) { let fit = 0; for (let a = 0; a < q; a++) fit += beta[a] * rows[i][a]; ssr += (ys[i] - fit) ** 2; sst += (ys[i] - my) ** 2; }
        return 1 - ssr / sst;
      };
      const ru = r2(P.b + 1), rr = r2(1);
      return ru > 0 ? 1 - rr / ru : Number.NaN;
    }
    if (hy.id === "CSK1") {
      if (c - P.a < 0) return Number.NaN;
      const ds = wd(P.a), xs: number[] = [], ys: number[] = [];
      for (let t = 1; t < ds.length; t++) { const y = retOn(ds[t], ds[t - 1]), x = h.bhRet.get(ds[t]); if (Number.isFinite(y) && x !== undefined && Number.isFinite(x)) { xs.push(x); ys.push(y); } }
      if (ys.length < P.minA) return Number.NaN;
      const n = ys.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
      const ex = xs.map((x) => x - mx), ey = ys.map((y) => y - my);
      const num = ey.reduce((a, y, i) => a + y * ex[i] * ex[i], 0) / n, vy = ey.reduce((a, y) => a + y * y, 0) / n, vx = ex.reduce((a, x) => a + x * x, 0) / n;
      return vy > 0 && vx > 0 ? num / (Math.sqrt(vy) * vx) : Number.NaN;
    }
    if (hy.id === "UVR1") {
      if (c - P.a < 0) return Number.NaN;
      const ds = wd(P.a), tvs: number[] = [], rets: number[] = [];
      for (let t = 1; t < ds.length; t++) { const r = retOn(ds[t], ds[t - 1]), i = rowOf.get(ds[t]); if (Number.isFinite(r) && i !== undefined && axTv(s, i) > 0) { rets.push(r); tvs.push(axTv(s, i)); } }
      const tot = tvs.reduce((a, b) => a + b, 0);
      return rets.length >= P.minA && tot > 0 ? tvs.reduce((a, v, i) => a + (rets[i] > 0 ? v : 0), 0) / tot : Number.NaN;
    }
    if (hy.id === "ACR1") {
      if (c - P.a < 0) return Number.NaN;
      const ds = wd(P.a), a: number[] = [], b: number[] = [];
      for (let t = 2; t < ds.length; t++) { const r1 = retOn(ds[t - 1], ds[t - 2]), r0 = retOn(ds[t], ds[t - 1]); if (Number.isFinite(r1) && Number.isFinite(r0)) { a.push(r1); b.push(r0); } }
      if (a.length < P.minA) return Number.NaN;
      const n = a.length, ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n;
      const cov = a.reduce((x, v, i) => x + (v - ma) * (b[i] - mb), 0), va = a.reduce((x, v) => x + (v - ma) ** 2, 0), vb = b.reduce((x, v) => x + (v - mb) ** 2, 0);
      return va > 0 && vb > 0 ? cov / Math.sqrt(va * vb) : Number.NaN;
    }
    if (hy.id === "NPX1") {
      if (c - P.a < 0) return Number.NaN;
      const i = rowBack(c - P.a);
      return i !== undefined && s.raw[i] > 0 ? s.raw[i] : Number.NaN;
    }
    // ---- 회차 3(독립 구현) ----
    if (hy.id === "SRT1") {
      if (c - P.a < 0) return Number.NaN;
      const v = vals(P.a);
      if (v.length < P.minA) return Number.NaN;
      const mean = v.reduce((a, x) => a + x, 0) / v.length, dd = Math.sqrt(v.map((x) => Math.min(x, 0) ** 2).reduce((a, x) => a + x, 0) / v.length);
      return dd > 0 ? mean / dd : Number.NaN;
    }
    if (hy.id === "DRS1") {
      const lastOf = new Map<string, string>();
      for (const d of CAL) lastOf.set(d.slice(0, 7), d);
      const mes = [...lastOf.values()].sort(), mi = mes.indexOf(CAL[c]);
      if (mi - P.a < 0) return Number.NaN;
      const items: { m: number; ex: number; j: number }[] = [];
      for (let j = 0; j < P.a; j++) {
        const kE = CAL.indexOf(mes[mi - j]), kP = CAL.indexOf(mes[mi - j - 1]), iE = rowBack(kE), iP = rowBack(kP);
        if (iE === undefined || iP === undefined || !(cl[iE] > 0) || !(cl[iP] > 0)) continue;
        let mk = 1;
        for (const d of CAL.slice(kP + 1, kE + 1)) { const x = h.bhRet.get(d); if (x !== undefined && Number.isFinite(x)) mk *= 1 + x; }
        items.push({ m: mk - 1, ex: (cl[iE] / cl[iP] - 1) - (mk - 1), j });
      }
      if (items.length < P.minA) return Number.NaN;
      const worst = [...items].sort((x, y) => (x.m === y.m ? x.j - y.j : x.m - y.m)).slice(0, P.b);
      return worst.reduce((a, x) => a + x.ex, 0) / P.b;
    }
    if (hy.id === "CGO1") {
      if (c - P.a < 0) return Number.NaN;
      const ds = wd(P.a).slice(1), w: number[] = [], px: number[] = [];
      for (const d of ds) {
        const i = rowOf.get(d);
        if (i === undefined || !(cl[i] > 0)) continue;
        const tv = axTv(s, i), mc = s.mcapRow[i] * AX3_EOK;
        if (tv > 0 && mc > 0) { w.push(tv / mc); px.push(cl[i]); }
      }
      const i1 = rowBack(c), sw = w.reduce((a, x) => a + x, 0);
      if (w.length < P.minA || !(sw > 0) || i1 === undefined || !(cl[i1] > 0)) return Number.NaN;
      const rp = w.reduce((a, x, k) => a + x * px[k], 0) / sw;
      return (cl[i1] - rp) / cl[i1];
    }
    if (hy.id === "PCR1") {
      const key = `${c}|${P.a}|${P.minA}|${P.b}|${P.minB}`;
      let mp = pcrIndepMemo.get(key);
      if (!mp) {
        mp = new Map<string, number>();
        const rk = rank200(c).list, ds = CAL.slice(c - P.a, c + 1);
        const arr = rk.map((s2) => {
          const ro = new Map<string, number>();
          s2.dates.forEach((d, i) => ro.set(d, i));
          const c2 = mxClose(s2);
          return ds.slice(1).map((d, t) => { const i = ro.get(d), j = ro.get(ds[t]); return i !== undefined && j !== undefined && c2[i] > 0 && c2[j] > 0 ? c2[i] / c2[j] - 1 : Number.NaN; });
        });
        for (let i = 0; i < rk.length; i++) {
          const nValid = arr[i].filter((x) => Number.isFinite(x)).length, rs: number[] = [];
          for (let j = 0; j < rk.length; j++) {
            if (j === i) continue;
            const xs: number[] = [], ys: number[] = [];
            for (let t = 0; t < arr[i].length; t++) if (Number.isFinite(arr[i][t]) && Number.isFinite(arr[j][t])) { xs.push(arr[i][t]); ys.push(arr[j][t]); }
            if (xs.length < P.b) continue;
            const mx = xs.reduce((a, x) => a + x, 0) / xs.length, my = ys.reduce((a, x) => a + x, 0) / ys.length;
            let cov = 0, vx = 0, vy = 0;
            for (let t = 0; t < xs.length; t++) { cov += (xs[t] - mx) * (ys[t] - my); vx += (xs[t] - mx) ** 2; vy += (ys[t] - my) ** 2; }
            if (vx > 0 && vy > 0) rs.push(cov / Math.sqrt(vx * vy));
          }
          mp.set(rk[i].code, nValid >= P.minA && rs.length >= P.minB ? rs.reduce((a, x) => a + x, 0) / rs.length : Number.NaN);
        }
        pcrIndepMemo.set(key, mp);
      }
      return mp.get(s.code) ?? Number.NaN;
    }
    // ---- 회차 6(독립 구현) ----
    if ((AX6_FLOW_IDS as readonly string[]).includes(hy.id)) {
      if (!axFlowRaw) throw new Error("수급 파일이 로딩되지 않았다(axPrep4) — 중단");
      const days = wd(P.a).slice(1).filter((d) => { if (!rowOf.has(d)) return false; const v = axFlowRaw?.get(s.code)?.get(d); return !!v && v.every((x) => Number.isFinite(x)); });
      if (hy.id === "FIA1") {
        let ag = 0, dis = 0;
        for (const d of days) { const v = axFlowRaw.get(s.code)?.get(d) as [number, number, number]; if ((v[0] > 0 && v[1] > 0) || (v[0] < 0 && v[1] < 0)) ag++; else if ((v[0] > 0 && v[1] < 0) || (v[0] < 0 && v[1] > 0)) dis++; }
        return days.length >= P.minA ? (ag - dis) / days.length : Number.NaN;
      }
      const xs: number[] = [], ys: number[] = [];
      for (const d of days) { const di = CAL.indexOf(d), r = retOn(d, CAL[di - 1]); if (Number.isFinite(r)) { xs.push((axFlowRaw.get(s.code)?.get(d) as [number, number, number])[1]); ys.push(r); } }
      if (xs.length < P.minA) return Number.NaN;
      const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
      const cov = xs.reduce((a, b, t) => a + (b - mx) * (ys[t] - my), 0), vx = xs.reduce((a, b) => a + (b - mx) ** 2, 0), vy = ys.reduce((a, b) => a + (b - my) ** 2, 0);
      return vx > 0 && vy > 0 ? cov / Math.sqrt(vx * vy) : Number.NaN;
    }
    if (hy.id === "STK1") {
      if (c - P.a < 0) return Number.NaN;
      const ds = wd(P.a);
      let nv = 0, run = 0, best = 0;
      for (let t = 1; t < ds.length; t++) { const r = retOn(ds[t], ds[t - 1]); if (!Number.isFinite(r)) { run = 0; continue; } nv++; run = r > 0 ? run + 1 : 0; best = Math.max(best, run); }
      return nv >= P.minA ? best : Number.NaN;
    }
    if (hy.id === "TOM1") {
      const lastOf = new Map<string, string>();
      for (const d of CAL) lastOf.set(d.slice(0, 7), d);
      const mes = [...lastOf.values()].sort(), mi = mes.indexOf(CAL[c]);
      if (mi - P.a < 0) return Number.NaN;
      const vals: number[] = [];
      for (let j = 0; j < P.a; j++) { const kE = CAL.indexOf(mes[mi - j]), iE = rowBack(kE), iB = rowBack(kE - AX6_TOM_DAYS); if (iE !== undefined && iB !== undefined && cl[iE] > 0 && cl[iB] > 0) vals.push(cl[iE] / cl[iB] - 1); }
      return vals.length >= P.minA ? vals.reduce((a, b) => a + b, 0) / vals.length : Number.NaN;
    }
    if (hy.id === "TLN1") {
      if (c - P.a < 0) return Number.NaN;
      const pts: [number, number][] = [];
      wd(P.a - 1).forEach((d, t) => { const i = rowOf.get(d); if (i !== undefined && cl[i] > 0) pts.push([t, Math.log(cl[i])]); });
      if (pts.length < P.minA) return Number.NaN;
      const mt = pts.reduce((a, q) => a + q[0], 0) / pts.length, my = pts.reduce((a, q) => a + q[1], 0) / pts.length;
      const sxy = pts.reduce((a, q) => a + (q[0] - mt) * (q[1] - my), 0), sxx = pts.reduce((a, q) => a + (q[0] - mt) ** 2, 0), syy = pts.reduce((a, q) => a + (q[1] - my) ** 2, 0);
      return sxx > 0 && syy > 0 ? (sxy > 0 ? 1 : sxy < 0 ? -1 : 0) * ((sxy * sxy) / (sxx * syy)) : Number.NaN;
    }
    if (hy.id === "KPS1") {
      const lastOf = new Map<string, string>();
      for (const d of CAL) lastOf.set(d.slice(0, 7), d);
      const mes = [...lastOf.values()].sort(), mi = mes.indexOf(CAL[c]);
      if (mi - P.a + 1 < 0) return Number.NaN;
      let cnt = 0, valid = 0;
      for (let j = 0; j < P.a; j++) { const d2 = mes[mi - j]; if (d2 < "2011-01-31") continue; valid++; if (rank200(CAL.indexOf(d2)).list.some((x) => x.code === s.code)) cnt++; }
      return valid >= P.minA ? cnt / valid : Number.NaN;
    }
    // ---- 회차 8(독립 구현) ----
    if ((AX8_FLOW8_IDS as readonly string[]).includes(hy.id)) {
      if (!axFlow8Raw) throw new Error("세부 유형 수급 파일이 로딩되지 않았다(axPrep4) — 중단");
      if (c - P.a < 0) return Number.NaN;
      const raw = axFlow8Raw.get(s.code), col = AX8_FLOW8_COL[hy.id], vals: number[] = [];
      for (const d of wd(P.a - 1)) { const v = raw?.get(d)?.[col]; if (rowOf.has(d) && v !== undefined && Number.isFinite(v)) vals.push(v); }
      const i1 = rowBack(c), mc = i1 === undefined ? 0 : s.mcapRow[i1] * AX4_MCAP_EOK_TO_UNIT;
      return vals.length >= P.minA && mc > 0 ? vals.reduce((a, b) => a + b, 0) / mc : Number.NaN;
    }
    // ---- 회차 14(독립 구현): 원행 문자열(종목 → 보고 행)만, 날짜는 8자리 문자열 비교, 수정계수는 행 맵으로 따로 찾고, 직전 보고는 증권사별 목록에서 선형 탐색 ----
    if ((AX14_IDS as readonly string[]).includes(hy.id)) {
      if (!axR14Raw) throw new Error("회차 14 원행이 로딩되지 않았다 — 중단");
      const dd = CAL[c].split("-").join("");
      const dayN = (x8: string): number => Date.UTC(+x8.slice(0, 4), +x8.slice(4, 6) - 1, +x8.slice(6, 8)) / 86_400_000;
      const factor = (st: S, x8: string): number => { const want = `${x8.slice(0, 4)}-${x8.slice(4, 6)}-${x8.slice(6, 8)}`; let best = -1; for (let i = 0; i < st.dates.length && st.dates[i] <= want; i++) best = i; return best >= 0 && st.raw[best] > 0 && st.close[best] > 0 ? st.close[best] / st.raw[best] : Number.NaN; };
      const grade = (nm: unknown): number | undefined => { const k = String(nm ?? "").split(" ").join("").split("\t").join("").toUpperCase(); return Object.prototype.hasOwnProperty.call(R14_RATING, k) ? R14_RATING[k] : undefined; };
      const reps = (st: S): { d: string; b: string; g: number | undefined; tp: number }[] => (axR14Raw?.get(st.code) ?? []).map((r) => ({ d: String(r.dt ?? ""), b: String(r.broker ?? "").trim(), g: grade(r.opn_nm), tp: Number(String(r.tp ?? "").split(",").join("")) })).filter((x) => /^[0-9]{8}$/.test(x.d)).map((x) => ({ ...x, tp: x.tp > 0 ? x.tp : 0 }));
      const inW = (x: { d: string }): boolean => x.d < dd && dayN(dd) - dayN(x.d) <= P.a;
      const prevSame = (all: { d: string; b: string; g: number | undefined; tp: number }[], x: { d: string; b: string }, ok: (y: { g: number | undefined; tp: number }) => boolean): { d: string; g: number | undefined; tp: number } | undefined => {
        let best: { d: string; g: number | undefined; tp: number } | undefined;
        for (const y of all) if (y.b === x.b && y.d < x.d && ok(y) && (!best || y.d >= best.d)) best = y; // 같은 날 여러 행이면 원행 순서의 마지막(주 구현의 안정 정렬 뒤 역탐색과 같은 행)
        return best && dayN(x.d) - dayN(best.d) <= R14_PREV_MAX_DAYS ? best : undefined;
      };
      if (hy.id === "TPR1") {
        const all = reps(s), ch: number[] = [];
        for (const x of all) { if (!inW(x) || !(x.tp > 0)) continue; const p = prevSame(all, x, (y) => y.tp > 0); if (!p) continue; const f1 = factor(s, x.d), f0 = factor(s, p.d); if (f1 > 0 && f0 > 0) ch.push((x.tp * f1) / (p.tp * f0) - 1); }
        return ch.length >= P.minA ? ch.reduce((u, v) => u + v, 0) / ch.length : Number.NaN;
      }
      if (hy.id === "REC1") {
        const all = reps(s); let n = 0, net = 0;
        for (const x of all) { if (!inW(x) || x.g === undefined) continue; n++; const p = prevSame(all, x, (y) => y.g !== undefined); if (!p) continue; net += Math.sign((x.g as number) - (p.g as number)); }
        return n >= P.minA ? net / n : Number.NaN;
      }
      // TPG1: 업종 안 백분위(업종은 주 구현과 같은 점-시점 업종 함수 r12Sec — 회차 12에서 따로 대조함)
      const rawOf = (st: S): number => {
        const lastBy = new Map<string, { d: string; v: number }>();
        for (const x of reps(st)) { if (!inW(x) || !(x.tp > 0)) continue; const f = factor(st, x.d); if (!(f > 0)) continue; const o = lastBy.get(x.b); if (!o || x.d >= o.d) lastBy.set(x.b, { d: x.d, v: x.tp * f }); }
        if (lastBy.size < P.minA) return Number.NaN;
        const v = [...lastBy.values()].map((o) => o.v).sort((u, w) => u - w), h2 = Math.floor(v.length / 2), med = v.length % 2 === 1 ? v[h2] : (v[h2 - 1] + v[h2]) / 2;
        const ro = new Map<string, number>(); for (let i = 0; i < st.dates.length; i++) ro.set(st.dates[i], i);
        let i0: number | undefined; for (let k = c; k >= Math.max(0, c - NS_ROW_LOOKBACK) && i0 === undefined; k--) i0 = ro.get(CAL[k]);
        return i0 !== undefined && st.close[i0] > 0 ? med / st.close[i0] - 1 : Number.NaN;
      };
      const mySec = r12Sec(s, c), me = rawOf(s);
      if (mySec === null || !Number.isFinite(me)) return Number.NaN;
      const mc = (st: S): number => st.mcapRow[st.idx.get(CAL[c]) as number] ?? 0;
      const peers = rank200(c).list.filter((st) => r12Sec(st, c) === mySec).map((st) => ({ code: st.code, v: rawOf(st), m: mc(st) })).filter((x) => Number.isFinite(x.v));
      if (peers.length < R14_SECTOR_MIN) return Number.NaN;
      peers.sort((x, y) => (y.v !== x.v ? y.v - x.v : y.m - x.m));
      const pos = peers.findIndex((x) => x.code === s.code);
      return 1 - pos / (peers.length - 1);
    }
    // ---- 회차 13(독립 구현): 구성 신호의 독립 구현(axIndep) 값을 시총 큰 순 동점 처리로 다시 정렬해 백분위·평균·번갈아 뽑기를 따로 계산 ----
    if ((AX13_IDS as readonly string[]).includes(hy.id)) {
      const rk = rank200(c), dc = CAL[c], N0 = rk.list.length;
      const pctI = (id: string): Map<string, number> | null => {
        const key = `${id}|${c}`;
        if (axR13IndepPct.has(key)) return axR13IndepPct.get(key) as Map<string, number> | null;
        const ch = r13Hy(id), Pe = axEff(ch, c, ch.P0), rows: [string, number, number][] = [];
        for (const st of rk.list) { const x = axIndep(ch, st, c, Pe); if (Number.isFinite(x)) rows.push([st.code, ch.asc ? x : -x, st.mcapRow[st.idx.get(dc) as number]]); }
        rows.sort((u, v) => (u[1] !== v[1] ? u[1] - v[1] : v[2] !== u[2] ? v[2] - u[2] : u[0] < v[0] ? -1 : 1));
        let m: Map<string, number> | null = null;
        if (rows.length >= 2 && rows.length / N0 >= R13_ACTIVE_FRAC) { m = new Map(); const L = rows.length; for (let i = 0; i < L; i++) m.set(rows[i][0], 1 - i / (L - 1)); }
        axR13IndepPct.set(key, m);
        return m;
      };
      const meanOf = (ids: readonly string[], code: string): number => {
        const act = ids.map(pctI).filter((m) => m !== null) as Map<string, number>[];
        if (!act.length) return Number.NaN;
        const got = act.map((m) => m.get(code)).filter((v) => v !== undefined) as number[];
        return got.length >= Math.max(1, Math.ceil((P.a * act.length) / 100 - 1e-9)) ? Math.round((got.reduce((u, v) => u + v, 0) / got.length) * 1e12) / 1e12 : Number.NaN;
      };
      if (hy.id !== "SBS1") return meanOf(R13_COMPS_OF[hy.id], s.code);
      const lists = R13_FAMILIES.map(([, ids]) => rk.list.map((st) => [st.code, meanOf(ids, st.code), st.mcapRow[st.idx.get(dc) as number]] as [string, number, number]).filter((x) => Number.isFinite(x[1])).sort((u, v) => (v[1] !== u[1] ? v[1] - u[1] : v[2] - u[2])).map((x) => x[0])).filter((l) => l.length > 0);
      if (lists.length < 2) return Number.NaN;
      // 계열마다 다음 미선정 종목 위치를 따로 가진 번갈아 뽑기
      const taken: string[] = [];
      const idx = lists.map(() => 0), seen = new Set<string>();
      let progress = true;
      while (progress) {
        progress = false;
        lists.forEach((l, f) => { let k = idx[f]; while (k < l.length && seen.has(l[k])) k++; if (k < l.length) { seen.add(l[k]); taken.push(l[k]); idx[f] = k + 1; progress = true; } else idx[f] = k; });
      }
      const pos = taken.indexOf(s.code);
      return pos < 0 ? Number.NaN : pos;
    }
    // ---- 회차 12(독립 구현): 원행 문자열(지수 이름 → 8자리 날짜 → 종가 문자열)·날짜 문자열로 업종을 다시 배정(평균을 먼저 빼는 두 번 통과 상관), 미국 행은 선형 탐색 ----
    if ((AX12_IDS as readonly string[]).includes(hy.id)) {
      if (!axR12Raw) throw new Error("회차 12 원행이 로딩되지 않았다 — 중단");
      const raw = axR12Raw;
      const d8 = (d: string): string => d.split("-").join("");
      const px = (nm: string, d: string): number => { const t = (raw.idx.get(nm)?.get(d8(d)) ?? "").split(",").join(""); const y = t === "" ? Number.NaN : Number(t); return y > 0 ? y : Number.NaN; };
      const secOf = (st: S, cc: number): string => {
        const mk = `${st.code}|${cc}`, hit = axR12IndepSec.get(mk);
        if (hit !== undefined) return hit;
        const v = secOf0(st, cc);
        axR12IndepSec.set(mk, v);
        return v;
      };
      const secOf0 = (st: S, cc: number): string => {
        if (cc - R12_ASSIGN_WIN < 0) return "";
        const ro = new Map<string, number>(); for (let i = 0; i < st.dates.length; i++) ro.set(st.dates[i], i);
        const cs = mxClose(st), days = CAL.slice(cc - R12_ASSIGN_WIN, cc + 1);
        const sr = days.slice(1).map((d, t) => { const i = ro.get(d), j = ro.get(days[t]); return i !== undefined && j !== undefined && cs[i] > 0 && cs[j] > 0 ? cs[i] / cs[j] - 1 : Number.NaN; });
        let bestNm = "", bestR = -2;
        for (const nm of Object.keys(R12_US_OF_SECTOR).sort()) {
          if (!raw.idx.has(nm)) continue;
          const xs: number[] = [], ys: number[] = [];
          days.slice(1).forEach((d, t) => { const y = px(nm, d) / px(nm, days[t]) - 1; if (Number.isFinite(sr[t]) && Number.isFinite(y)) { xs.push(sr[t]); ys.push(y); } });
          if (xs.length < R12_ASSIGN_MIN) continue;
          const mx = xs.reduce((u, v) => u + v, 0) / xs.length, my = ys.reduce((u, v) => u + v, 0) / ys.length;
          let cxy = 0, cxx = 0, cyy = 0;
          for (let t = 0; t < xs.length; t++) { cxy += (xs[t] - mx) * (ys[t] - my); cxx += (xs[t] - mx) ** 2; cyy += (ys[t] - my) ** 2; }
          if (!(cxx > 0 && cyy > 0)) continue;
          const r = cxy / Math.sqrt(cxx * cyy);
          if (r > bestR) { bestR = r; bestNm = nm; }
        }
        return bestNm;
      };
      const sec = secOf(s, c);
      if (sec === "") return Number.NaN;
      if (hy.id === "IRM1") {
        if (c - P.a < 0) return Number.NaN;
        const dA = CAL[c - P.a], dB = CAL[c - R12_IRM_SKIP];
        const rows = CAL.slice(c - P.a + 1, c - R12_IRM_SKIP + 1).filter((d) => rowOf.has(d)).length, i1 = rowBack(c - R12_IRM_SKIP), i0 = rowBack(c - P.a);
        const ir = px(sec, dB) / px(sec, dA) - 1;
        return rows >= P.minA && i1 !== undefined && i0 !== undefined && cl[i0] > 0 && Number.isFinite(ir) ? cl[i1] / cl[i0] - 1 - ir : Number.NaN;
      }
      if (hy.id === "USL1") {
        const sym = R12_US_OF_SECTOR[sec], dd = d8(CAL[c]);
        const pts = (raw.us.get(sym) ?? []).filter(([x, v]) => x.length === 8 && x < dd && Number(v.split(",").join("")) > 0).map(([x, v]) => [x, Number(v.split(",").join(""))] as [string, number]).sort((u, v) => (u[0] < v[0] ? -1 : u[0] > v[0] ? 1 : 0));
        const uniq = pts.filter((q, t) => t === 0 || q[0] !== pts[t - 1][0]);
        if (uniq.length < P.a + 1) return Number.NaN;
        const last = uniq[uniq.length - 1], first = uniq[uniq.length - 1 - P.a];
        const stale = (Date.UTC(+dd.slice(0, 4), +dd.slice(4, 6) - 1, +dd.slice(6, 8)) - Date.UTC(+last[0].slice(0, 4), +last[0].slice(4, 6) - 1, +last[0].slice(6, 8))) / 86_400_000;
        return stale > R12_US_MAX_STALE_DAYS ? Number.NaN : last[1] / first[1] - 1;
      }
      // IRV1: 자본은 접수일 < 신호일인 행을 선형으로 훑어 가장 늦은 접수일(같으면 연결, 그다음 목록 뒤 행)을 고른다.
      const pbrOf = (st: S): number => {
        const d = CAL[c], ro = st.dates.indexOf(d);
        if (ro < 0) return Number.NaN;
        let e: EqRec | undefined;
        for (const x of eqBy.get(st.code) ?? []) if (x.rcept < d && (!e || x.rcept > e.rcept || (x.rcept === e.rcept && (x.cfs || !e.cfs)))) e = x; // 같은 접수일이면 연결 우선, 같은 종류끼리는 목록의 뒤 행(VB1 latestEq 관례: 정렬 후 마지막)
        if (!e || (Date.parse(d) - Date.parse(e.rcept)) / 86_400_000 > P.a || !(e.eq > 0)) return Number.NaN;
        return (st.mcapRow[ro] * 1e8) / e.eq;
      };
      const own = pbrOf(s);
      if (!(own > 0)) return Number.NaN;
      const logs: number[] = [];
      for (const st of rank200(c).list) { if (secOf(st, c) !== sec) continue; const v = pbrOf(st); if (v > 0) logs.push(Math.log(v)); }
      if (logs.length < P.minA) return Number.NaN;
      logs.sort((u, v) => u - v);
      const h2 = Math.floor(logs.length / 2), med = logs.length % 2 === 1 ? logs[h2] : (logs[h2 - 1] + logs[h2]) / 2;
      return Math.log(own) - med;
    }
    // ---- 회차 11(독립 구현): 원행 문자열만, 보고서(접수번호)별로 다시 묶고 split·includes·startsWith로 계정 판별 ----
    if ((AX11_IDS as readonly string[]).includes(hy.id)) {
      if (!axR11Raw) throw new Error("회차 11 DART 원행이 로딩되지 않았다 — 중단");
      const dd = CAL[c].replace(/-/g, "");
      const sv = (x: unknown): string => (x === null || x === undefined ? "" : String(x)).trim();
      const nm = (x: unknown): string => sv(x).split(" ").join("").split("\t").join("").split("\n").join("");
      const nv = (x: unknown): number | null => { const t = sv(x).split(",").join(""); if (t === "" || t === "-") return null; const y = Number(t); return Number.isFinite(y) ? y : null; };
      let best: { no: string; fy: number; rows: Record<string, unknown>[] } | undefined;
      const byNo = new Map<string, Record<string, unknown>[]>();
      for (const r of axR11Raw.get(s.code) ?? []) { const no = sv(r.rcept_no); if (sv(r.status) !== "000" || no.length < 8 || !(no.slice(0, 8) < dd)) continue; const a = byNo.get(no); if (a) a.push(r); else byNo.set(no, [r]); }
      for (const [no, rows] of byNo) { const fy = Number(sv(rows[0].bsns_year)); if (!best || no.slice(0, 8) > best.no.slice(0, 8) || (no.slice(0, 8) === best.no.slice(0, 8) && fy > best.fy)) best = { no, fy, rows }; }
      if (!best) return Number.NaN;
      const a8 = best.no.slice(0, 8), age = (Date.UTC(+dd.slice(0, 4), +dd.slice(4, 6) - 1, +dd.slice(6, 8)) - Date.UTC(+a8.slice(0, 4), +a8.slice(4, 6) - 1, +a8.slice(6, 8))) / 86_400_000;
      if (age > P.a) return Number.NaN;
      const bsRows = best.rows.filter((r) => sv(r.sj_div) === "BS"), plRows = best.rows.filter((r) => ["IS", "CIS"].includes(sv(r.sj_div)));
      const at = bsRows.filter((r) => nm(r.account_nm) === "자산총계")[0];
      const A = at ? nv(at.thstrm_amount) : null;
      if (A === null || !(A > 0)) return Number.NaN;
      if (hy.id === "GPA1") { const g = plRows.filter((r) => nm(r.account_nm).startsWith("매출총이익"))[0]; const G = g ? nv(g.thstrm_amount) : null; return G === null ? Number.NaN : G / A; }
      if (hy.id === "SGA1") {
        const ids = ["dart_TotalSellingGeneralAdministrativeExpenses", "ifrs-full_SellingGeneralAndAdministrativeExpense", "ifrs_SellingGeneralAndAdministrativeExpense"], names = ["판매비와관리비", "판매비와일반관리비", "판매비와경상개발비", "판매비및관리비"];
        const r = plRows.filter((x) => ids.includes(sv(x.account_id)))[0] ?? plRows.filter((x) => names.includes(nm(x.account_nm)))[0];
        const V = r ? nv(r.thstrm_amount) : null; return V === null || V < 0 ? Number.NaN : V / A;
      }
      const iv = bsRows.filter((r) => nm(r.account_nm) === "재고자산")[0], AP = at ? nv(at.frmtrm_amount) : null;
      const I1 = iv ? nv(iv.thstrm_amount) : null, I0 = iv ? nv(iv.frmtrm_amount) : null;
      return I1 === null || I0 === null || AP === null || !(AP > 0) ? Number.NaN : (I1 - I0) / ((A + AP) / 2);
    }
    // ---- 회차 10(독립 구현): 원행 문자열만, includes·split 기반, 접수번호 앞 8자리 문자열 비교 ----
    if ((AX10_IDS as readonly string[]).includes(hy.id)) {
      if (!axR10Raw) throw new Error("회차 10 DART 원행이 로딩되지 않았다 — 중단");
      const dd = CAL[c].replace(/-/g, "");
      const days = (a8: string): number => (Date.UTC(+dd.slice(0, 4), +dd.slice(4, 6) - 1, +dd.slice(6, 8)) - Date.UTC(+a8.slice(0, 4), +a8.slice(4, 6) - 1, +a8.slice(6, 8))) / 86_400_000;
      const sv = (x: unknown): string => (x === null || x === undefined ? "" : String(x)).trim();
      const nv = (x: unknown): number | null => { const t = sv(x).split(",").join("").split("%").join(""); if (t === "" || t === "-") return null; const y = Number(t); return Number.isFinite(y) ? y : null; };
      const groups = (k: string, rcs: string[]): { fy: number; rc: string; no: string; rows: Record<string, unknown>[] }[] => {
        const m = new Map<string, { fy: number; rc: string; no: string; rows: Record<string, unknown>[] }>();
        for (const r of axR10Raw?.get(k)?.get(s.code) ?? []) { const no = sv(r.rcept_no), rc = sv(r.reprt_code); if (sv(r.status) !== "000" || no.length < 8 || !(no.slice(0, 8) < dd) || !rcs.includes(rc)) continue; const key = `${sv(r.bsns_year)}|${rc}|${no}`; let g = m.get(key); if (!g) { g = { fy: Number(sv(r.bsns_year)), rc, no, rows: [] }; m.set(key, g); } g.rows.push(r); }
        return [...m.values()];
      };
      const newest = <T extends { fy: number; rc: string; no: string }>(xs: T[], order: string[]): T | undefined => xs.slice().sort((x, y) => (x.no.slice(0, 8) < y.no.slice(0, 8) ? 1 : x.no.slice(0, 8) > y.no.slice(0, 8) ? -1 : y.fy - x.fy || order.indexOf(y.rc) - order.indexOf(x.rc)))[0];
      if (hy.id === "RTL1" || hy.id === "TEN1") {
        const vals = groups(hy.id === "RTL1" ? "mrhl" : "emp", ["11011"]).map((g) => {
          if (hy.id === "RTL1") { const r = g.rows.filter((x) => sv(x.se).includes("소액주주"))[0]; const v = r ? nv(r.hold_stock_rate) : null; return { ...g, v: v === null ? Number.NaN : v }; }
          const tl = g.rows.filter((x) => ["성별합계", "합계", "총계", "계"].includes(sv(x.fo_bbm).split(" ").join(""))), use = tl.length > 0 ? tl : g.rows;
          let w = 0, t = 0; for (const x of use) { const n = nv(x.sm), y = nv(x.avrg_cnwk_sdytrn); if (n !== null && y !== null && n > 0) { w += n; t += n * y; } }
          return { ...g, v: w > 0 ? t / w : Number.NaN };
        }).filter((g) => Number.isFinite(g.v));
        const b = newest(vals, ["11011"]);
        return b && days(b.no.slice(0, 8)) <= P.a ? b.v : Number.NaN;
      }
      const vals = groups("bond", ["11012", "11011"]).map((g) => { const r = g.rows.filter((x) => sv(x.remndr_exprtn2).split(" ").join("") === "합계")[0]; return { ...g, v: r ? (nv(r.sm) ?? 0) : Number.NaN }; }).filter((g) => Number.isFinite(g.v));
      const b = newest(vals, ["11012", "11011"]);
      if (!b || days(b.no.slice(0, 8)) > P.a) return Number.NaN;
      const p = vals.filter((x) => x.fy === b.fy - 1 && x.rc === b.rc).sort((x, y) => (x.no.slice(0, 8) < y.no.slice(0, 8) ? 1 : -1))[0];
      const i = rowOf.get(CAL[c]);
      if (!p || i === undefined || !(s.mcapRow[i] > 0)) return Number.NaN;
      return (b.v - p.v) / (s.mcapRow[i] * 1e8);
    }
    // ---- 회차 9(독립 구현): 원행(axR9Raw) 문자열만 쓰는 따로 짠 코드(정규식 대신 includes, 날짜는 접수번호 앞 8자리 문자열 비교·Date.UTC 경과일) ----
    if ((AX9_IDS as readonly string[]).includes(hy.id)) {
      if (!axR9Raw) throw new Error("회차 9 DART 원행이 로딩되지 않았다 — 중단");
      const dd = CAL[c].replace(/-/g, "");
      const days = (a8: string): number => (Date.UTC(+dd.slice(0, 4), +dd.slice(4, 6) - 1, +dd.slice(6, 8)) - Date.UTC(+a8.slice(0, 4), +a8.slice(4, 6) - 1, +a8.slice(6, 8))) / 86_400_000;
      const sv = (x: unknown): string => (x === null || x === undefined ? "" : String(x)).trim();
      const nv = (x: unknown): number | null => { const t = sv(x).split(",").join(""); if (t === "" || t === "-") return null; const y = Number(t); return Number.isFinite(y) ? y : null; };
      const isCom = (k: unknown): boolean => { const t = sv(k), com = t.includes("보통") || /의결권\s*있/.test(t); const bad = /의결권\s*없/.test(t) || t.includes("우선") || t.includes("종류"); return com && (!bad || t.includes("보통")); };
      // 보고서별(접수번호) 묶기, 접수일 < 신호일만
      const reps = (rows: Record<string, unknown>[] | undefined, rcs: string[] | null): { fy: number; rc: string; no: string; rows: Record<string, unknown>[] }[] => {
        const m = new Map<string, { fy: number; rc: string; no: string; rows: Record<string, unknown>[] }>();
        for (const r of rows ?? []) {
          const no = sv(r.rcept_no); if (sv(r.status) !== "000" || no.length < 8 || !(no.slice(0, 8) < dd)) continue;
          const rc = sv(r.reprt_code) || "11011"; if (rcs && !rcs.includes(rc)) continue;
          const k = `${sv(r.bsns_year)}|${rc}|${no}`; let g = m.get(k); if (!g) { g = { fy: Number(sv(r.bsns_year)), rc, no, rows: [] }; m.set(k, g); } g.rows.push(r);
        }
        return [...m.values()];
      };
      const pickLatest = <T extends { fy: number; rc: string; no: string }>(xs: T[], order: string[]): T | undefined => xs.slice().sort((x, y) => (x.no.slice(0, 8) < y.no.slice(0, 8) ? 1 : x.no.slice(0, 8) > y.no.slice(0, 8) ? -1 : y.fy - x.fy || order.indexOf(y.rc) - order.indexOf(x.rc)))[0];
      const pickFy = <T extends { fy: number; rc: string; no: string }>(xs: T[], fy: number, rc: string): T | undefined => xs.filter((x) => x.fy === fy && x.rc === rc).sort((x, y) => (x.no.slice(0, 8) < y.no.slice(0, 8) ? 1 : -1))[0];
      if (hy.id === "HIR1") {
        const vals = reps(axR9Raw.emp.get(s.code), null).map((g) => {
          const tl = g.rows.filter((r) => ["성별합계", "합계", "총계", "계"].includes(sv(r.fo_bbm).split(" ").join("")));
          const use = tl.length > 0 ? tl : g.rows; let t = 0;
          for (const r of use) { const v = nv(r.sm); if (v === null) return { ...g, v: Number.NaN }; t += v; }
          return { ...g, v: t > 0 ? t : Number.NaN };
        }).filter((g) => Number.isFinite(g.v));
        const b = pickLatest(vals, ["11011"]); if (!b || days(b.no.slice(0, 8)) > P.a) return Number.NaN;
        const p = pickFy(vals, b.fy - 1, "11011");
        return p && p.v > 0 ? b.v / p.v - 1 : Number.NaN;
      }
      if (hy.id === "MSC1") {
        const vals = reps(axR9Raw.major.get(s.code), ["11012", "11011"]).map((g) => {
          const tots = g.rows.filter((r) => sv(r.nm).split(" ").join("") === "계");
          const pk = tots.filter((r) => isCom(r.stock_knd))[0] ?? tots.filter((r) => sv(r.stock_knd).split(" ").join("") === "합계")[0] ?? (tots.length === 1 ? tots[0] : undefined);
          const v = pk ? nv(pk.trmend_posesn_stock_qota_rt) : null;
          return { ...g, v: v === null ? Number.NaN : v };
        }).filter((g) => Number.isFinite(g.v));
        const b = pickLatest(vals, ["11012", "11011"]); if (!b || days(b.no.slice(0, 8)) > P.a) return Number.NaN;
        const p = pickFy(vals, b.fy - 1, b.rc);
        return p ? b.v - p.v : Number.NaN;
      }
      // BBK1
      const vals = reps(axR9Raw.tre.get(s.code), null).map((g) => {
        const t = g.rows.filter((r) => sv(r.acqs_mth1).split(" ").join("") === "총계" && isCom(r.stock_knd))[0];
        let v: number;
        if (t) v = (nv(t.change_qy_acqs) ?? 0) - (nv(t.change_qy_dsps) ?? 0);
        else v = g.rows.some((r) => nv(r.change_qy_acqs) !== null || nv(r.change_qy_dsps) !== null) ? Number.NaN : 0;
        return { ...g, v };
      }).filter((g) => Number.isFinite(g.v));
      const ORD = ["11013", "11012", "11014", "11011"];
      const b = pickLatest(vals, ORD); if (!b || days(b.no.slice(0, 8)) > P.a) return Number.NaN;
      let ttm: number;
      if (b.rc === "11011") ttm = b.v;
      else { const a = pickFy(vals, b.fy - 1, "11011"), q = pickFy(vals, b.fy - 1, b.rc); if (!a || !q) return Number.NaN; ttm = b.v + a.v - q.v; }
      const i = rowOf.get(CAL[c]);
      if (i === undefined || !(s.raw[i] > 0) || !(s.mcapRow[i] > 0)) return Number.NaN;
      return (ttm * s.raw[i]) / (s.mcapRow[i] * 1e8);
    }
    if ((AX8_FIN_IDS as readonly string[]).includes(hy.id)) {
      const v = fin4Indep(hy.id, s.code, CAL[c], P.a);
      return v === null ? Number.NaN : v;
    }
    // ---- 회차 7(독립 구현) ----
    if (hy.id === "SZ1") { const i = rowOf.get(CAL[c]); return i !== undefined && s.mcapRow[i] > 0 ? s.mcapRow[i] : Number.NaN; }
    if (hy.id === "VVO1") {
      if (c - P.a < 0) return Number.NaN;
      const vals: number[] = [];
      for (const d of wd(P.a - 1)) { const i = rowOf.get(d); if (i !== undefined && axTv(s, i) > 0) vals.push(axTv(s, i)); }
      if (vals.length < P.minA) return Number.NaN;
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length, vr = vals.reduce((a, b) => a + (b - mean) * (b - mean), 0) / vals.length;
      return mean > 0 ? Math.sqrt(vr) / mean : Number.NaN;
    }
    if ((AX7_FIN_IDS as readonly string[]).includes(hy.id)) {
      const v = fin4Indep(hy.id, s.code, CAL[c], P.a);
      return v === null ? Number.NaN : v;
    }
    if (hy.id === "DPG1") {
      const d = CAL[c];
      let best: (typeof divRaw)[number] | undefined;
      for (const r of divRaw) { if (r.code !== s.code || r.status !== "000" || r.rcept === "" || !(r.rcept < d)) continue; if (!best || r.fy > best.fy || (r.fy === best.fy && r.rcept > best.rcept)) best = r; }
      if (!best || (Date.parse(d) - Date.parse(best.rcept)) / 86_400_000 > P.a) return Number.NaN;
      const ps = best.rows.split(";").filter((x) => x !== "").map((x) => x.split("|").map((t) => t.trim()));
      const pick = ps.find((a) => /보통/.test(a[0] ?? "")) ?? (ps.length > 0 && !ps.some((a) => /보통/.test(a[0] ?? "")) && !/우선|종류/.test(ps[0][0] ?? "") ? ps[0] : undefined);
      if (!pick) return Number.NaN;
      const num = (t: string | undefined): number | null => { const u = (t ?? "").replace(/,/g, ""); if (u === "" || u === "-") return null; const v = Number(u); return Number.isFinite(v) ? v : null; };
      const a0 = num(pick[1]), a1 = num(pick[2]);
      return a0 !== null && a1 !== null && a0 > 0 && a1 > 0 ? a0 / a1 - 1 : Number.NaN;
    }
    if ((AX6_FIN_IDS as readonly string[]).includes(hy.id)) {
      const v = fin4Indep(hy.id, s.code, CAL[c], P.a);
      return v === null ? Number.NaN : v;
    }
    // ---- 회차 5(독립 구현) ----
    if ((AX5_SHORT_IDS as readonly string[]).includes(hy.id) || (AX6_SHORT_IDS as readonly string[]).includes(hy.id)) {
      if (!axShortRaw) throw new Error("공매도 파일이 로딩되지 않았다(axPrep4) — 중단");
      const raw = axShortRaw;
      const stat = (cc: number): number => {
        if (cc - P.a < 0) return Number.NaN;
        const days = CAL.slice(cc - P.a + 1, cc + 1).filter((d) => rowOf.has(d));
        if (days.some((d) => FR5_BAN_FULL.some(([a, b]) => d >= a && d <= b))) return Number.NaN;
        const rows = days.map((d) => ({ d, v: raw.get(s.code)?.get(d) })).filter((x): x is { d: string; v: [number, number, number] } => x.v !== undefined && Number.isFinite(x.v[0]) && Number.isFinite(x.v[1]) && x.v[2] > 0);
        const tot = rows.reduce((a, x) => a + x.v[2], 0), svs = rows.reduce((a, x) => a + x.v[1], 0);
        if (rows.length < P.minA || rows.filter((x) => x.v[0] > 0).length / rows.length < AX5_MIN_NONZERO_FRAC || !(tot > 0)) return Number.NaN;
        if (hy.id === "SPC1") {
          const xs: number[] = [], ys: number[] = [];
          for (const x of rows) { const di = CAL.indexOf(x.d), r = di > 0 ? retOn(x.d, CAL[di - 1]) : Number.NaN; if (Number.isFinite(r)) { xs.push(x.v[1] / x.v[2]); ys.push(r); } }
          if (xs.length < P.minA) return Number.NaN;
          const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
          const cov = xs.reduce((a, b, t) => a + (b - mx) * (ys[t] - my), 0), vx = xs.reduce((a, b) => a + (b - mx) ** 2, 0), vy = ys.reduce((a, b) => a + (b - my) ** 2, 0);
          return vx > 0 && vy > 0 ? cov / Math.sqrt(vx * vy) : Number.NaN;
        }
        if (hy.id === "SVR1") return svs / tot;
        if (hy.id === "SVD1") { const bw = new Set(CAL.slice(cc - P.b + 1, cc + 1)), rb = rows.filter((x) => bw.has(x.d)), tb = rb.reduce((a, x) => a + x.v[2], 0); return rb.length >= P.minB && tb > 0 ? rb.reduce((a, x) => a + x.v[1], 0) / tb - svs / tot : Number.NaN; }
        return rows.filter((x) => (x.v[1] / x.v[2]) * 100 >= AX5_SPIKE_PCT).length / rows.length;
      };
      const v0 = stat(c);
      if (Number.isFinite(v0)) return v0;
      const lastOf = new Map<string, string>();
      for (const d of CAL) lastOf.set(d.slice(0, 7), d);
      const prior = [...lastOf.values()].sort().filter((d) => CAL.indexOf(d) < c).reverse().slice(0, AX5_CARRY_MAX_MONTHS);
      for (const d of prior) { const x = stat(CAL.indexOf(d)); if (Number.isFinite(x)) return x; }
      return Number.NaN;
    }
    if (hy.id === "TRN1") {
      if (c - P.a < 0) return Number.NaN;
      const vals: number[] = [];
      for (const d of wd(P.a).slice(1)) { const i = rowOf.get(d); if (i === undefined || !(cl[i] > 0)) continue; const tv = axTv(s, i), mc = s.mcapRow[i] * 1e8; if (tv > 0 && mc > 0) vals.push(tv / mc); }
      return vals.length >= P.minA ? vals.reduce((a, b) => a + b, 0) / vals.length : Number.NaN;
    }
    if (hy.id === "RWM1") {
      const lastOf = new Map<string, string>();
      for (const d of CAL) lastOf.set(d.slice(0, 7), d);
      const mes = [...lastOf.values()].sort(), mi = mes.indexOf(CAL[c]);
      if (mi - P.a < 0) return Number.NaN;
      let pos = 0, nv = 0;
      for (let j = 0; j < P.a; j++) {
        const kE = CAL.indexOf(mes[mi - j]), kP = CAL.indexOf(mes[mi - j - 1]), iE = rowBack(kE), iP = rowBack(kP);
        if (iE === undefined || iP === undefined || !(cl[iE] > 0) || !(cl[iP] > 0)) continue;
        let mk = 1;
        for (const d of CAL.slice(kP + 1, kE + 1)) { const x = h.bhRet.get(d); if (x !== undefined && Number.isFinite(x)) mk *= 1 + x; }
        nv++; if (cl[iE] / cl[iP] - 1 - (mk - 1) > 0) pos++;
      }
      return nv >= P.minA ? pos / nv : Number.NaN;
    }
    if ((AX5_FIN_IDS as readonly string[]).includes(hy.id)) {
      const v = fin4Indep(hy.id, s.code, CAL[c], P.a);
      return v === null ? Number.NaN : v;
    }
    // ---- 회차 4(독립 구현: 날짜 문자열·행 맵·원 행에서 다시 만든 수급·재무) ----
    if ((AX4_FLOW_IDS as readonly string[]).includes(hy.id)) {
      if (!axFlowRaw) throw new Error("수급 파일이 로딩되지 않았다(axPrep4) — 중단");
      const raw = axFlowRaw, win = CAL.slice(c - P.a + 1, c + 1);
      const stat = (s2: S): { n: number; sf: number; so: number; sp: number; pos: number; neg: number; mc: number } => {
        const ro = new Map<string, number>();
        s2.dates.forEach((d, i) => ro.set(d, i));
        const vs: [number, number, number][] = [];
        for (const d of win) { if (!ro.has(d)) continue; const v = raw.get(s2.code)?.get(d); if (v && v.every((x) => Number.isFinite(x))) vs.push(v); }
        let mcI: number | undefined;
        for (let t = c; t >= Math.max(c - NS_ROW_LOOKBACK, 0) && mcI === undefined; t--) mcI = ro.get(CAL[t]);
        return { n: vs.length, sf: vs.reduce((a, v) => a + v[0], 0), so: vs.reduce((a, v) => a + v[1], 0), sp: vs.reduce((a, v) => a + v[2], 0), pos: vs.filter((v) => v[0] > 0).length, neg: vs.filter((v) => v[0] < 0).length, mc: mcI === undefined ? 0 : (s2.mcapRow[mcI] * 1e8) / 1e6 };
      };
      if (hy.id === "FPD1") {
        const key = `${c}|${P.a}|${P.minA}`;
        let mp = fpdIndepMemo.get(key);
        if (!mp) {
          mp = new Map<string, number>();
          const ent: { code: string; fl: number; rt: number }[] = [];
          for (const s2 of rank200(c).list) {
            const st = stat(s2), ro = new Map<string, number>();
            s2.dates.forEach((d, i) => ro.set(d, i));
            const c2 = mxClose(s2), back = (k: number): number | undefined => { for (let t = k; t >= Math.max(k - NS_ROW_LOOKBACK, 0); t--) { const i = ro.get(CAL[t]); if (i !== undefined) return i; } return undefined; };
            const rows = win.filter((d) => ro.has(d)).length, i1 = back(c), i0 = back(c - P.a);
            if (st.n >= P.minA && st.mc > 0 && rows >= P.minA && i1 !== undefined && i0 !== undefined && c2[i0] > 0) ent.push({ code: s2.code, fl: (st.sf + st.so) / st.mc, rt: c2[i1] / c2[i0] - 1 });
          }
          const sortedF = ent.map((e) => e.fl).sort((a, b) => a - b), sortedR = ent.map((e) => e.rt).sort((a, b) => a - b);
          const lo = (arr: number[], x: number): number => { let l = 0, r = arr.length; while (l < r) { const m = (l + r) >> 1; if (arr[m] < x) l = m + 1; else r = m; } return l; };
          const hi = (arr: number[], x: number): number => { let l = 0, r = arr.length; while (l < r) { const m = (l + r) >> 1; if (arr[m] <= x) l = m + 1; else r = m; } return l; };
          const pc = (arr: number[], x: number): number => (lo(arr, x) + hi(arr, x)) / (2 * arr.length);
          for (const e of ent) mp.set(e.code, pc(sortedF, e.fl) - pc(sortedR, e.rt));
          fpdIndepMemo.set(key, mp);
        }
        return mp.get(s.code) ?? Number.NaN;
      }
      const st = stat(s);
      if (st.n < P.minA || !(st.mc > 0)) return Number.NaN;
      if (hy.id === "FGN1") return st.sf / st.mc;
      if (hy.id === "ORG1") return st.so / st.mc;
      if (hy.id === "FOC1") return st.sf / st.mc < st.so / st.mc ? st.sf / st.mc : st.so / st.mc;
      if (hy.id === "PSL1") return 0 - st.sp / st.mc;
      if (hy.id === "FPS1") return (st.pos - st.neg) / st.n;
    }
    if ((AX4_FIN_IDS as readonly string[]).includes(hy.id)) {
      const v = fin4Indep(hy.id, s.code, CAL[c], P.a);
      return v === null ? Number.NaN : v;
    }
    if ((AX3_FIN_IDS as readonly string[]).includes(hy.id)) {
      const i = rowOf.get(CAL[c]), v = finIndep(hy.id, s.code, CAL[c], P.a, i === undefined ? 0 : s.mcapRow[i] * AX3_EOK);
      return v === null ? Number.NaN : v;
    }
    throw new Error(`알 수 없는 가설 ${hy.id}`);
  };
  const axMemo = new Map<string, { code: string; x: number }[]>();
  /** 창이 신호일 이력보다 길면(BAB1 창 315의 2011-01~03 신호일, LTM1 L 882 등) 기본 파라미터로 대신 계산한다(queue-20261203.md §6, queue-20261204.md §1). */
  const axEff = (hy: AxHyp, c: number, P: AxP): AxP => {
    if (hy.id === "DRS1" || hy.id === "RWM1" || hy.id === "TOM1" || hy.id === "KPS1") return h.monthEnds.indexOf(CAL[c]) - P.a < 0 ? { ...P, a: hy.P0.a, minA: hy.P0.minA, b: hy.P0.b, minB: hy.P0.minB } : P; // 월 이력이 창(개월)보다 짧은 신호일(queue-20261205.md H3)
    const hist = hy.id === "AV1" || hy.id === "VCR1" ? P.b : hy.id === "SEA1" || hy.id === "NPX1" || (AX3_FIN_IDS as readonly string[]).includes(hy.id) || (AX4_FIN_IDS as readonly string[]).includes(hy.id) || (AX5_FIN_IDS as readonly string[]).includes(hy.id) || (AX6_FIN_IDS as readonly string[]).includes(hy.id) || (AX7_FIN_IDS as readonly string[]).includes(hy.id) || (AX7_DIV_IDS as readonly string[]).includes(hy.id) || (AX8_FIN_IDS as readonly string[]).includes(hy.id) || (AX9_IDS as readonly string[]).includes(hy.id) || (AX10_IDS as readonly string[]).includes(hy.id) || (AX11_IDS as readonly string[]).includes(hy.id) || hy.id === "IRV1" || (AX13_IDS as readonly string[]).includes(hy.id) || (AX14_IDS as readonly string[]).includes(hy.id) || hy.id === "SZ1" ? 0 : P.a;
    return c - hist < 0 ? { ...P, a: hy.P0.a, minA: hy.P0.minA, b: hy.P0.b, minB: hy.P0.minB } : P;
  };
  /** 신호일 c의 순위표: 신호값 계산 가능한 K200P(PIT) 종목을 가설 방향(rev면 반대)으로 정렬, 같으면 신호일 시총 큰 순(K200P 순위). */
  const axList = (hy: AxHyp, c: number, P: AxP, rev = false): { code: string; x: number }[] => {
    const PP = axEff(hy, c, P);
    const key = `${hy.id}|${c}|${PP.a}|${PP.minA}|${PP.b}|${PP.minB}|${rev ? 1 : 0}`, hit = axMemo.get(key);
    if (hit) return hit;
    const rk = rank200(c), e: { code: string; x: number; r: number }[] = [], asc = hy.asc !== rev;
    for (const s of rk.list) { const x = axScore(hy, s, c, PP); if (Number.isFinite(x)) e.push({ code: s.code, x, r: rk.rank.get(s.code) as number }); }
    e.sort(asc ? (a, b) => a.x - b.x || a.r - b.r : (a, b) => b.x - a.x || a.r - b.r);
    let out = e.map(({ code, x }) => ({ code, x }));
    // 이웃 파라미터로 계산 가능한 종목이 목표 종목 수 미만이면 그 신호일엔 기본 파라미터로 대신 계산한다(queue-20261204.md §4 DBT1 보완; 기본 파라미터 자체의 부족은 보완하지 않는다 — 데이터 문제로 건너뜀).
    if (out.length < P.n && (PP.a !== hy.P0.a || PP.minA !== hy.P0.minA || PP.b !== hy.P0.b || PP.minB !== hy.P0.minB)) out = axList(hy, c, { ...P, a: hy.P0.a, minA: hy.P0.minA, b: hy.P0.b, minB: hy.P0.minB }, rev);
    axMemo.set(key, out);
    return out;
  };
  /** 연속 + 구간. 시작 월말이 VB_C2_START(2016-05-31) 이후면 C-2 구간(시작 다음 거래일~2021-12-31 / 2022-01-01~, B는 두 구간 모두), 이전이면 기존 3구간(queue-20261205.md §1). */
  const axWindows = (cS: number): Windows => {
    if (CAL[cS] < VB_C2_START) return windowsFor(cS);
    const from = CAL[cS + 1];
    const NW: [string, Win][] = [[`구간 1 ${from}~${VB_C2_WINDOW1_TO}`, { from, to: VB_C2_WINDOW1_TO }], [`구간 2 ${VB_C2_WINDOW2_FROM}~${h.dataEnd}`, { from: VB_C2_WINDOW2_FROM, to: "9999-12-31" }]];
    const FULLX: Win = { from, to: "9999-12-31" };
    return { NW, FULL: FULLX, ALL: [...NW, [`연속 전체 ${from.slice(0, 7)}~${h.dataEnd.slice(0, 7)}`, FULLX]], noEx26: true, contamNote: "경고(오염): 이 구간(2011~2026)은 선행 연구에서 반복해 본 데이터다. 이 가설은 앞선 시험 결과를 본 뒤 만든 것(선택 편향)이라 순수 검증이 아니다." };
  };
  const mkAX = (hy: AxHyp, id: string, P0: AxP, nbs: [string, Partial<AxP>][], o: { shift?: number; rev?: boolean } = {}): Strat<AxP> => {
    const shift = o.shift ?? 0, first = monthEndIdx.find((x) => x >= 253 && CAL[x] >= hy.startSignal) as number;
    return {
      id, P0, nbs, signalDays: monthEndIdx.filter((c) => CAL[c] >= hy.startSignal).map((c) => (shift > 0 && c > first ? c - shift : c)), isSwap: () => true,
      targets: (c, held, P, m) => equalW(pickKeep(axList(hy, c, P, o.rev).map((x) => x.code), held, P.n, P.keepRank), 1 / P.n, m),
      pool: (c, P) => axList(hy, c, P, o.rev).map((x) => x.code),
      slip: (code, c, lag) => (rank200(Math.max(c - lag, 0)).rank.has(code) ? B5_BS_SLIP_K200 : B5_BS_SLIP_OTHER), vanish: "rule", vanishLoss: vbVanishLoss, wOf: (P) => 1 / P.n,
    };
  };

  // =====================================================================================================================
  // 업종 모멘텀 종목 구성 IM1(349)·IM1C(350): 사전등록 docs/research/indmom-prereg.md, 기준값 lib/indMomConfig.ts
  // =====================================================================================================================
  /** 업종 분류(DART induty_code 현재값 하나): DB 표 ∪ Q2 보완 파일 ∪ R 보완 파일(겹침 0건). 이 묶음 모드(im*)에서만 읽는다(Storage 읽기 약 0.02 MiB, DART 호출 0). */
  const indAllIM = new Map<string, string>(indOf);
  if (/^im(pre|info|info2|test)$/.test(MODE) || /^r18(data|pre|info|test)$/.test(MODE)) {
    for (const path of [Q2F_STORE_PATH, `${R_STORE_PREFIX}/induty_fill.parquet`]) {
      const b = await cachedBytes(path, () => downloadBuf(path));
      if (!b) throw new Error(`${path} 없음 — 업종 분류를 채울 수 없어 중단`);
      let n = 0;
      for (const r of await decodeTable(b)) if (r.status === "ok" && r.induty_code && !indAllIM.has(String(r.stock_code))) { indAllIM.set(String(r.stock_code), String(r.induty_code)); n++; }
      console.log(`업종 보완 파일 적용(${path}): ${n}종목 추가 (합집합 ${indAllIM.size}종목)`);
    }
  }
  const secOfIM = (code: string): string => (indAllIM.get(code) ?? "").slice(0, IM_KSIC_LEN);
  /** 날짜 인덱스 k 이전 IM_ROW_LOOKBACK거래일 안의 가장 가까운 가격 행(없으면 undefined). */
  const lastRowIM = (s: S, k: number): number | undefined => {
    for (let j = k; j >= Math.max(k - IM_ROW_LOOKBACK, 0); j--) { const i = s.idx.get(CAL[j]); if (i !== undefined) return i; }
    return undefined;
  };
  interface ImSec { sec: string; ret: number; n: number }
  const imMemo = new Map<string, { secs: ImSec[]; mem: Map<string, S[]> }>();
  /** 신호일 c의 업종표: 업종별 K200P(PIT) 구성원(시총 큰 순) + 유효 종목 minSec개 이상 업종의 시총 가중 수익률(창 c−from ~ c−skip, 가중치 = 창 시작 행의 시총), 수익률 내림차순(동률 업종 코드 오름차순). */
  const imTable = (c: number, P: ImP): { secs: ImSec[]; mem: Map<string, S[]> } => {
    const key = `${c}|${P.from}|${P.skip}|${P.minSec}`, memo = imMemo.get(key);
    if (memo) return memo;
    const mem = new Map<string, S[]>(), secs: ImSec[] = [];
    for (const s of rank200(c).list) {
      const g = secOfIM(s.code);
      if (!g) continue;
      const a = mem.get(g);
      if (a) a.push(s); else mem.set(g, [s]);
    }
    if (c - P.from >= 0) for (const [g, ss] of mem) {
      let sw = 0, swr = 0, n = 0;
      for (const s of ss) {
        const iS = lastRowIM(s, c - P.from), iE = lastRowIM(s, c - P.skip);
        if (iS === undefined || iE === undefined) continue;
        const w = s.mcapRow[iS], r = s.close[iE] / s.close[iS] - 1;
        if (!(w > 0) || !Number.isFinite(r)) continue;
        n++; sw += w; swr += w * r;
      }
      if (n >= P.minSec) secs.push({ sec: g, ret: swr / sw, n });
    }
    secs.sort((x, y) => y.ret - x.ret || (x.sec < y.sec ? -1 : 1));
    const v = { secs, mem };
    imMemo.set(key, v);
    return v;
  };
  const imTargets = (c: number, held: ReadonlySet<string>, P: ImP): Map<string, number> => {
    const t = imTable(c, P), out = new Map<string, number>();
    if (!t.secs.length) return out;
    const heldSec = new Set<string>();
    for (const code of held) { const g = secOfIM(code); if (g) heldSec.add(g); }
    for (const g of pickKeep(t.secs.map((x) => x.sec), heldSec, P.nSec, P.keepRank)) {
      const top = (t.mem.get(g) as S[]).slice(0, P.nStock);
      for (const s of top) out.set(s.code, 1 / P.nSec / top.length);
    }
    return out;
  };
  const imPool = (c: number, P: ImP): string[] => { const t = imTable(c, P); return t.secs.flatMap((x) => (t.mem.get(x.sec) as S[]).map((s) => s.code)); };
  const mkIM = (id: string, P0: ImP, nbs: [string, Partial<ImP>][], o: { shift?: number } = {}): Strat<ImP> => {
    const shift = o.shift ?? 0, first = monthEndIdx.find((x) => x >= 253) as number;
    return {
      id, P0, nbs, signalDays: monthEndIdx.map((c) => (shift > 0 && c > first ? c - shift : c)), isSwap: () => true,
      targets: (c, held, P) => imTargets(c, held, P),
      pool: (c, P) => imPool(c, P),
      slip: (code, c, lag) => (rank200(Math.max(c - lag, 0)).rank.has(code) ? B5_BS_SLIP_K200 : B5_BS_SLIP_OTHER), vanish: "rule", vanishLoss: vbVanishLoss, wOf: (P) => 1 / (P.nSec * P.nStock),
    };
  };
  const imGateTitle = "K200P(PIT) 업종(KSIC 2자리, 현재 분류)별 시총 가중 수익률(창 t−252~t−21, 가중치 창 시작 시총) 상위 3개 업종(유효 종목 3개 미만 업종 제외, 기존 보유 업종은 순위 5위 이내면 유지), 각 업종 시총 상위 5종목 업종 안 동일 비중(업종별 1/3), 월말 신호·다음 거래일 종가 체결, 전량 투자";

  const hmMemo = new Map<string, { code: string; sc: number }[]>();
  /** 신호일 c의 K200P(PIT) 종목 점수 = 신호일 종가 ÷ 직전 lookback거래일(당일 제외) 최고 종가(수정 종가, 실제 종가 행만 사용 — 달력 앞채움 안 씀). 행이 lookback × minValidFrac개 미만이면 제외. 높은 순, 동점은 시총 순위. */
  const hmSorted = (c: number, P: HmP): { code: string; sc: number }[] => {
    const key = `${c}|${P.lookback}|${P.minValidFrac}`;
    const memo = hmMemo.get(key);
    if (memo) return memo;
    const rk = rank200(c), e: { code: string; sc: number }[] = [], k0 = c - P.lookback, need = Math.ceil(P.lookback * P.minValidFrac);
    if (k0 >= 0) for (const s of rk.list) {
      const ic = rowAt(s, c);
      if (ic === undefined) continue;
      let mx = Number.NEGATIVE_INFINITY, n = 0;
      for (let k = k0; k <= c - 1; k++) { const i = s.idx.get(CAL[k]); if (i === undefined) continue; n++; if (s.close[i] > mx) mx = s.close[i]; }
      if (n < need || !(mx > 0) || !Number.isFinite(s.close[ic])) continue;
      e.push({ code: s.code, sc: s.close[ic] / mx });
    }
    e.sort((x, y) => y.sc - x.sc || (rk.rank.get(x.code) as number) - (rk.rank.get(y.code) as number));
    hmMemo.set(key, e);
    return e;
  };
  const mkHM = (id: string, P0: HmP, nbs: [string, Partial<HmP>][]): Strat<HmP> => ({
    id, P0, nbs, signalDays: monthEndIdx, isSwap: () => true,
    targets: (c, held, P, m) => equalW(pickKeep(hmSorted(c, P).map((x) => x.code), held, P.n, P.n * P.keepMult), 1 / P.n, m),
    pool: (c, P) => hmSorted(c, P).map((x) => x.code),
    slip: (code, c, lag) => (rank200(Math.max(c - lag, 0)).rank.has(code) ? B5_BS_SLIP_K200 : B5_BS_SLIP_OTHER), vanish: "rule", vanishLoss: vbVanishLoss, wOf: (P) => 1 / P.n,
  });
  // =====================================================================================================================
  // 시총 상위 5종목 TC1(325)·TC2(326): 사전등록 docs/research/megacap-prereg.md, 기준값 lib/megacapConfig.ts
  // =====================================================================================================================
  const meSet = new Set(monthEndIdx), cFirstME = monthEndIdx.find((x) => x >= 253) as number;
  /** 각 거래일 c 이하 가장 가까운 월말 인덱스(없으면 −1): 월 중에는 그 월말에 정한 시총 상위 그룹을 그대로 쓴다. */
  const meAt = new Int32Array(CAL.length).fill(-1);
  { let k = 0; for (let c = 0; c < CAL.length; c++) { while (k < monthEndIdx.length && monthEndIdx[k] <= c) k++; meAt[c] = k > 0 ? monthEndIdx[k - 1] : -1; } }
  /** 신호일 c의 그룹 = 직전(포함) 월말 신호일의 K200P(PIT) 시총 상위 n종목(시총 같으면 종목코드 순). */
  const tcGroup = (c: number, P: TcP): S[] => { const g = meAt[c]; return g < 0 ? [] : rank200(g).list.slice(0, P.n); };
  const tcMemo = new Map<string, boolean | undefined>();
  /** 이동평균 조건: 그날 종가 > 직전 ma거래일(당일 포함) 종가 행 평균(수정 종가). ma = 0이면 항상 true, 그날 종가 행이 없으면 undefined(상태 유지), 기간 안 행이 ma × minValidFrac개 미만이거나 기간이 모자라면 false. */
  const tcCond = (s: S, c: number, P: TcP): boolean | undefined => {
    if (P.ma === 0) return true;
    const ic = rowAt(s, c);
    if (ic === undefined) return undefined;
    const key = `${s.code}|${c}|${P.ma}|${P.minValidFrac}`, memo = tcMemo.get(key);
    if (memo !== undefined) return memo;
    let v = false;
    const k0 = c - P.ma + 1;
    if (k0 >= 0) {
      let sum = 0, n = 0;
      for (let k = k0; k <= c; k++) { const i = s.idx.get(CAL[k]); if (i !== undefined) { sum += s.close[i]; n++; } }
      v = n >= Math.ceil(P.ma * P.minValidFrac) && s.close[ic] > sum / n;
    }
    tcMemo.set(key, v);
    return v;
  };
  const mkTC = (id: string, P0: TcP, nbs: [string, Partial<TcP>][], daily: boolean): Strat<TcP> => ({
    id, P0, nbs, signalDays: daily ? Array.from({ length: CAL.length - cFirstME }, (_, k) => cFirstME + k) : monthEndIdx, isSwap: () => true,
    targets: (c, held, P) => {
      const out = new Map<string, number>(), isME = meSet.has(c);
      for (const s of tcGroup(c, P)) {
        const cd = tcCond(s, c, P), isHeld = held.has(s.code);
        if (cd === undefined) { if (isHeld) out.set(s.code, -1); continue; }
        if (!cd) continue;
        out.set(s.code, isME || !isHeld ? 1 / P.n : -1);
      }
      return out;
    },
    pool: (c) => rank200(c).list.map((s) => s.code),
    slip: (code, c, lag) => (rank200(Math.max(c - lag, 0)).rank.has(code) ? B5_BS_SLIP_K200 : B5_BS_SLIP_OTHER), vanish: "rule", vanishLoss: vbVanishLoss, wOf: (P) => 1 / P.n,
  });
  /** 보고용: 거래일 c ≥ cS 중 코드가 (그룹 ∧ 조건)이던 날의 비율 × 1/n = 평균 목표 비중(계좌 기준, 비중 표류·체결 지연 무시). */
  const tcAvgW = (code: string, P: TcP, cS: number): number => {
    let sum = 0, n = 0;
    for (let c = cS; c < CAL.length; c++) { n++; const g = tcGroup(c, P).find((s) => s.code === code); if (g && tcCond(g, c, P) === true) sum += 1 / P.n; }
    return n ? sum / n : 0;
  };
  // =====================================================================================================================
  // 이익수익률 EY1(327)·EY1C(328): 사전등록 docs/research/ey-prereg.md, 기준값 lib/eyConfig.ts (ROE 정의는 lib/qualityRoe.ts 그대로)
  // =====================================================================================================================
  const eyMemo = new Map<string, { code: string; ey: number }[]>();
  /** BS1 적격 ∧ TTM 순이익 > 0 ∧ 자본 > 0(ROE 정의의 ok)인 종목을 이익수익률(TTM 순이익 ÷ 시가총액) 내림차순으로. 시가총액 = 신호일 mcapRow × 1억원(PBR과 같음). 같으면 종목코드 순. */
  const eySorted = (c: number, P: EyP): { code: string; ey: number }[] => {
    const key = `${c}|${P.maxAge}`, hit = eyMemo.get(key);
    if (hit) return hit;
    const d = CAL[c], list: { code: string; ey: number }[] = [];
    for (const code of bsElig(c, B5_BS_P0)) {
      const r = roeOf(code, d, P.maxAge);
      if (r.why !== "ok") continue;
      const s = h.byCode.get(code) as S, i = s.idx.get(d);
      if (i === undefined) continue;
      const mc = s.mcapRow[i] * 1e8;
      if (!(mc > 0)) continue;
      list.push({ code, ey: (r.ttm as number) / mc });
    }
    list.sort((a, b) => b.ey - a.ey || (a.code < b.code ? -1 : 1));
    eyMemo.set(key, list);
    return list;
  };
  const mkEY = (id: string, P0: EyP, nbs: [string, Partial<EyP>][]): Strat<EyP> => ({
    id, P0, nbs, signalDays: monthEndIdx.filter((c) => c >= cStartV), isSwap: () => true,
    targets: (c, held, P, m) => equalW(pickKeep(eySorted(c, P).map((x) => x.code), held, P.n, P.n * P.keepMult), 1 / P.n, m),
    pool: (c, P) => eySorted(c, P).map((x) => x.code),
    slip: (code, c, lag) => (rank200(Math.max(c - lag, 0)).rank.has(code) ? B5_BS_SLIP_K200 : B5_BS_SLIP_OTHER), vanish: "rule", vanishLoss: vbVanishLoss, wOf: (P) => 1 / P.n,
  });
  // =====================================================================================================================
  // 잔차 모멘텀 + 손절 RM1S(329)·RM1SC(330): 사전등록 docs/research/stop-prereg.md, 기준값 lib/stopConfig.ts (신호·유니버스·체결·비용은 RM1 그대로)
  // =====================================================================================================================
  // RM1S 전략(mkRMS)·손절 기록(rmsLog)은 lib/ds13Engine.ts에서 가져온다(시험 코드를 옮긴 그대로, 포워드 도구와 같은 코드).
  /** 손절 발동 뒤 다음 달 수익: 매도 체결일(c + 1) 종가 → 그 뒤 S_NEXT_MONTH_DAYS거래일 종가(수정 종가, 달력 앞채움 값). */
  const stopNext = (ev: { code: string; c: number }): number => {
    const a = al(h.byCode.get(ev.code) as S), f = ev.c + 1, g = Math.min(f + S_NEXT_MONTH_DAYS, CAL.length - 1);
    return a[f] > 0 && a[g] > 0 ? a[g] / a[f] - 1 : Number.NaN;
  };
  // =====================================================================================================================
  // 저PBR + 손절 VB1S(331)·VB1SC(332): 사전등록 docs/research/vbstop-prereg.md, 기준값 lib/vbStopConfig.ts (신호·유니버스·체결·비용은 VB1 그대로, 손절은 RM1S와 같은 lib/ds13Engine.ts makeStopper)
  // =====================================================================================================================
  const vbStopper = makeStopper(), vbsLog = vbStopper.log;
  const mkVBS = (id: string, P0: VbsP, nbs: [string, Partial<VbsP>][], o: { shift?: number } = {}): Strat<VbsP> =>
    vbStopper.mk<VbsP>(id, mkVB(id, VB1_P0, []) as unknown as Strat<VbsP>, (c, P) => vbSorted(c, P), P0, nbs, { firstC: cStartV, shift: o.shift });
  /** VB1SC = 코어 40% + VB1S 60%, 월 리밸런스(combineN). shift > 0은 정보용 견고성 점검(첫 신호일 뒤 월 신호일과 하위 계좌 간 재조정 신호를 shift 거래일 앞당김). */
  const vbscOf = (cS: number, Wx: Windows, o: { lag?: number; shift?: number; stopP?: Partial<VbsP> } = {}) => {
    const lag = o.lag ?? 1, shift = o.shift ?? 0, from = Wx.FULL.from, vbs = mkVBS("VB1S", VB1S_P0, VB1S_NB, { shift });
    const sigSet = new Set(monthEndIdx.filter((c) => c > cS).map((c) => CAL[c - shift]));
    const sat = runS(vbs, { ...VB1S_P0, ...o.stopP }, cS, null, { lag, detail: true }), cx = coreOf(2, undefined, lag, {}), core = sliceSl(cx.sl, from), sls = [core, slFromRun(sat)];
    return { res: combineN(sls, [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet), sat, core: cx.run, sls, vbs, sigSet, from };
  };
  // =====================================================================================================================
  // 저PBR + 잔차 모멘텀 복합 CM1(333)·CM1S(334): 사전등록 docs/research/composite-prereg.md, 기준값 lib/compositeConfig.ts (유니버스·PBR 조건·체결·비용은 VB1, 모멘텀 점수는 RM1 rmScore, 손절은 RM1S·VB1S와 같은 makeStopper)
  // =====================================================================================================================
  type CmRow = { code: string; pbr: number; sc: number; rP: number; rM: number; avg: number };
  const cmMemo = new Map<number, CmRow[]>();
  /** 신호일 c의 후보 집합(BS1 적격 ∩ PBR 있음(접수일 < 신호일·경과 maxAge·자본 > 0) ∩ RM1 점수 계산 가능)을 평균 순위 순으로. 순위는 후보 집합 안에서 서수(PBR 오름차순, 모멘텀 점수 내림차순, 동점은 종목코드), 평균 동점은 PBR 순위 → 종목코드. */
  const cmRows = (c: number): CmRow[] => {
    const hit = cmMemo.get(c);
    if (hit) return hit;
    const list: { code: string; pbr: number; sc: number }[] = [];
    for (const code of bsElig(c, B5_BS_P0)) {
      const s = h.byCode.get(code) as S, x = pbrAt(c, s, CM1_P0.maxAge);
      if (x.why !== "ok") continue;
      const sc = rmScore(s, c, CM1_P0.rm);
      if (!Number.isFinite(sc)) continue;
      list.push({ code, pbr: x.pbr, sc });
    }
    const rP = new Map([...list].sort((a, b) => a.pbr - b.pbr || (a.code < b.code ? -1 : 1)).map((x, k) => [x.code, k + 1] as [string, number]));
    const rM = new Map([...list].sort((a, b) => b.sc - a.sc || (a.code < b.code ? -1 : 1)).map((x, k) => [x.code, k + 1] as [string, number]));
    const out = list.map((x) => ({ ...x, rP: rP.get(x.code) as number, rM: rM.get(x.code) as number, avg: ((rP.get(x.code) as number) + (rM.get(x.code) as number)) / 2 })).sort((a, b) => a.avg - b.avg || a.rP - b.rP || (a.code < b.code ? -1 : 1));
    cmMemo.set(c, out);
    return out;
  };
  const cmSorted = (c: number, _P: CmP): string[] => cmRows(c).map((x) => x.code);
  const mkCM = (id: string, P0: CmP, nbs: [string, Partial<CmP>][]): Strat<CmP> => ({
    id, P0, nbs, signalDays: monthEndIdx.filter((c) => c >= cStartV), isSwap: () => true,
    targets: (c, held, P, m) => equalW(pickKeep(cmSorted(c, P), held, P.n, P.n * P.keepMult), 1 / P.n, m),
    pool: (c, P) => cmSorted(c, P),
    slip: (code, c, lag) => (rank200(Math.max(c - lag, 0)).rank.has(code) ? B5_BS_SLIP_K200 : B5_BS_SLIP_OTHER), vanish: "rule", vanishLoss: vbVanishLoss, wOf: (P) => 1 / P.n,
  });
  const cmStopper = makeStopper(), cmsLog = cmStopper.log;
  const mkCMS = (id: string, P0: CmP, nbs: [string, Partial<CmP>][], o: { shift?: number } = {}): Strat<CmP> =>
    cmStopper.mk<CmP>(id, mkCM(id, CM1_P0, []), (c, P) => cmSorted(c, P), P0, nbs, { firstC: cStartV, shift: o.shift });
  // =====================================================================================================================
  // 저평가 후속 VB1F(314)·DS14(315): 시장 필터 / 코어 40% + 모멘텀 위성(RM1) 30% + 가치 위성(VB1) 30%, 하위 계좌 간 월 1회 재조정
  // =====================================================================================================================
  const d14Of = (cV: number, Wx: Windows) => {
    const from = Wx.FULL.from, W0 = V2_W, rmP0 = RM1.P0, vb = mkVB("VB1", VB1_P0, VB1_NB);
    const sigSet = new Set(monthEndIdx.filter((c) => c > cV).map((c) => CAL[c]));
    const coreSlOf = (lag: number): { run: CoreRun; sl: Sl } => { const x = coreOf(2, undefined, lag, {}); return { run: x.run, sl: sliceSl(x.sl, from) }; };
    const build = (o: { w?: Alloc3; vP?: Partial<VbP>; lag: number; repl?: { rm: Set<string>; va: Set<string> } }) => {
      const rm = runS(RM1, rmP0, cV, null, { lag: o.lag, detail: true, replace: o.repl?.rm });
      const va = runS(vb, { ...VB1_P0, ...o.vP }, cV, null, { lag: o.lag, detail: true, replace: o.repl?.va });
      const cx = coreSlOf(o.lag), sls = [cx.sl, slFromRun(rm), slFromRun(va)];
      return { res: combineN(sls, o.w ?? W0, CS_MOVE_COST, sigSet), rm, va, core: cx.run, sls };
    };
    type D14Parts = ReturnType<typeof build>;
    const merge = (b: D14Parts, w: Alloc3 = W0): SimRun => {
      const r: SimRun = { ...b.res.run };
      r.trades = [...b.rm.trades.map((x) => ({ ...x, vAtEntry: x.vAtEntry / w[1] })), ...b.va.trades.map((x) => ({ ...x, vAtEntry: x.vAtEntry / w[2] })), ...b.core.trades.map((x) => ({ ...x, vAtEntry: x.vAtEntry / w[0] }))];
      r.entryCs = [...b.rm.entryCs, ...b.va.entryCs, ...b.core.entryCs];
      r.haltSkip = b.rm.haltSkip + b.va.haltSkip + b.core.haltSkip; r.exitDefer = b.rm.exitDefer + b.va.exitDefer + b.core.exitDefer;
      return r;
    };
    return { from, W0, rmP0, vb, sigSet, coreSlOf, build, merge, base: build({ lag: 1 }) };
  };
  const d14Handles = new Map<string, ReturnType<typeof d14Of>>();
  const mkD14 = (id: string, trial: number, cV: number, Wx: Windows, title: string): CandSpec => {
    const d = d14Of(cV, Wx), { from, W0, rmP0, vb, sigSet } = d;
    d14Handles.set(id, d);
    const baseRm = d.base.rm, baseVa = d.base.va;
    if (baseRm.dates[0] !== from || baseVa.dates[0] !== from || d.base.res.run.dates[0] !== from) throw new Error(`${id}: 하위 계좌 시작일이 ${from}과 다르다`);
    const rmHold = holdSamplesOf(RM1, false, cV, baseRm), vaHold = holdSamplesOf(vb, false, cV, baseVa);
    const rmOrders = new Map<number, number>(), vaOrders = new Map<number, number>();
    for (const c of baseRm.entryCs) rmOrders.set(c - 1, (rmOrders.get(c - 1) ?? 0) + 1);
    for (const c of baseVa.entryCs) vaOrders.set(c - 1, (vaOrders.get(c - 1) ?? 0) + 1);
    const coreFixed = d.coreSlOf(1).sl;
    const topRepl2 = (): { rm: Set<string>; va: Set<string> } => {
      const arr: { sl: "rm" | "va"; key: string; pnl: number }[] = [];
      for (const t of baseRm.trades) if (CAL[t.exitC] >= from) arr.push({ sl: "rm", key: `${t.code}|${t.entryC}`, pnl: pnlS(t) * W0[1] });
      for (const t of baseVa.trades) if (CAL[t.exitC] >= from) arr.push({ sl: "va", key: `${t.code}|${t.entryC}`, pnl: pnlS(t) * W0[2] });
      arr.sort((a, b) => b.pnl - a.pnl);
      const top = arr.slice(0, F_E_TOP_TRADES);
      return { rm: new Set(top.filter((x) => x.sl === "rm").map((x) => x.key)), va: new Set(top.filter((x) => x.sl === "va").map((x) => x.key)) };
    };
    const nbs: { label: string; run: () => SimRun }[] = [
      ...V2_NB_W.map(([lb, w]) => ({ label: lb, run: () => d.build({ w, lag: 1 }).res.run })),
      ...VB_EQ_AGE_NB.map((a) => ({ label: `PBR 보고서 최대 경과일 ${a}`, run: () => d.build({ vP: { maxAge: a }, lag: 1 }).res.run })),
    ];
    return {
      id, trial, title, defense: false, capFrac: 0.015, fDenominator: V2_F_DENOMINATOR, ref: { id: "069500", run: bhAll },
      hRule: (full, rb) => { const a = hVs(full, rb); return { ok: a.ok, note: `[사전등록: 069500만 판정] 069500 ${f2(rb.cagr)} / ${f2(rb.mdd)} → ${a.ok ? "O" : "X"} (${a.text})` }; },
      run: (o) => (o.replace ? d.merge(d.build({ lag: 1, repl: topRepl2() })) : d.merge(d.build({ lag: o.lag }))),
      neighbors: nbs,
      random: (rng) => {
        const rmR = randomS(RM1, rmP0, cV, null, rng, rmOrders, rmHold), vaR = randomS(vb, VB1_P0, cV, null, rng, vaOrders, vaHold);
        return combineN([coreFixed, slFromRun(rmR), slFromRun(vaR)], W0, CS_MOVE_COST, sigSet).run;
      },
      reasons: ["순위 밖", "목표 0", "폐지", "폐지(전액 손실)"], label,
      extra: (run) => {
        gateNotes(id, trial, nbs.length);
        console.log(`${id} 게이트 E 해석(사전등록): 두 위성(모멘텀 + 가치)의 닫힌 거래 중 계좌 기준 손익 상위 3개를 069500 수익률로 바꾸고 코어는 실제 그대로 돌린 연속 전체 CAGR ≥ 069500(출력의 상위 거래 목록은 코어 포함 참고용). F: 위성별 무작위 대조(모멘텀: RM1 무작위, 가치: 같은 유니버스에서 PBR 있는 종목 무작위, 신호 건수·보유 기간 분포 같음)를 실제 코어와 40/30/30으로 합성, 시드 ${KSS_R3_SEED} ${KSS_R3_DRAWS}회, 백분위 ≥ 95. G: 코어 + 두 위성 진입 합.`);
        const b = d.base, contrib = new Map<string, { pct: number; days: number }>();
        for (const [code, v] of baseRm.contrib) contrib.set(code, { pct: v.pct * W0[1], days: v.days });
        for (const [code, v] of baseVa.contrib) { const o = contrib.get(code); contrib.set(code, { pct: (o?.pct ?? 0) + v.pct * W0[2], days: (o?.days ?? 0) + v.days }); }
        reportCommon({ id, trial, cS: cV, Wx, sleeveW: 1, contrib, trades: [...baseRm.trades, ...baseVa.trades], open: [...baseRm.open, ...baseVa.open], extraLines: (r) => ds6GateLine(id, Wx, r) }, run);
        // I6 손익 분해(하위 계좌 비중 × 일별 수익률 단순 합 %p), 재조정 이동·비용
        const names = ["코어(DS6 코어)", "모멘텀 위성(RM1)", "가치 위성(VB1)"];
        const win = (a: string, z: string): number[] => names.map((_, j) => b.res.run.dates.reduce((acc, dd, i) => (dd >= a && dd <= z ? acc + b.res.contribDaily[j][i] : acc), 0));
        const yrs = Math.max((Date.parse(h.dataEnd) - Date.parse(from)) / 86_400_000 / 365.25, 1e-9);
        const fullC = win(from, h.dataEnd), w2C = win(DS13_WIN2.from, DS13_WIN2.to), totC = fullC.reduce((x, y) => x + y, 0), totW2 = w2C.reduce((x, y) => x + y, 0);
        console.log(`\n[I6] ${id} 손익 분해(하위 계좌 비중 × 일별 수익률의 단순 합 %p; 비용은 각 하위 계좌 수익률에 이미 반영, 재조정 비용 별도)`);
        console.log("| 하위 계좌 | 연속 전체 기여 %p (비중) | 구간 2 기여 %p | 평균 비중(종가, 이동 후) % | 단독(같은 구간) CAGR / MDD |\n|---|---|---|---|---|");
        names.forEach((nm, j) => console.log(`| ${nm} | ${f2(fullC[j])} (${f2(totC ? (fullC[j] / totC) * 100 : 0)}%) | ${f2(w2C[j])} (${f2(totW2 ? (w2C[j] / totW2) * 100 : 0)}%) | ${f2(avg(b.res.wEnd.map((w) => w[j])) * 100)} | ${cellS(b.sls[j], Wx.FULL)} |`));
        console.log(`재조정(월 1회) 이동 금액 연 ${f2(b.res.moved.reduce((x, y) => x + y, 0) * 100 / yrs)}%(계좌 대비), 이동 비용 합계 ${f2(b.res.cost.reduce((x, y) => x + y, 0) * 100)}%p(연 ${f2(b.res.cost.reduce((x, y) => x + y, 0) * 100 / yrs)}%p) | 하위 계좌 비중 종가 기준 최대 이탈 %p: ${names.map((nm, j) => `${nm.split("(")[0]} ${f2(Math.max(...b.res.wEnd.map((w) => Math.abs(w[j] - W0[j]))) * 100)}`).join(", ")}`);
        // I7 삼성전자·SK하이닉스 평균 목표 비중(코어 + 모멘텀 + 가치, 월말 신호일 목표 기준 근사)
        const ptRm = pathTgG(RM1, cV), ptVa = pathTgG(vb, cV);
        for (const code of V2_WATCH) {
          let sc = 0, sr = 0, sv = 0;
          const nSig = ptRm.length;
          for (let jj = 0; jj < nSig; jj++) {
            const c = ptRm[jj].c, ev = [...b.core.events].filter((e) => e.c <= c + 1).pop();
            sc += ev ? (ev.w[ev.set.indexOf(code)] ?? 0) : 0; sr += ptRm[jj].t.get(code) ?? 0; sv += ptVa[jj]?.t.get(code) ?? 0;
          }
          console.log(`[I7] ${label(code)} 평균 목표 비중(월말 신호일 ${nSig}개 평균, 계좌 기준 %): 코어 ${f2((sc / nSig) * W0[0] * 100)} + 모멘텀 위성 ${f2((sr / nSig) * W0[1] * 100)} + 가치 위성 ${f2((sv / nSig) * W0[2] * 100)} = ${f2(((sc / nSig) * W0[0] + (sr / nSig) * W0[1] + (sv / nSig) * W0[2]) * 100)}% (코어는 교체 이벤트 시점 비중, 모멘텀·가치 위성은 목표 비중)`);
        }
      },
    };
  };
  if (MODE === "kcorr") {
    // K200P 가격 오류 17건 보정값 수집(KRX Open API 일별매매정보 공식 등락률), 사전등록 docs/research/k200p-correction-prereg.md.
    if (PRICE_CORRECTION_ON) throw new Error("kcorr는 보정 미적용으로만 실행한다");
    if (blockedNow()) throw new Error(`호출 금지 시간대(KST 14:00~15:40, 03:50~06:20)라 실행하지 않는다 (KST ${kst()})`);
    const key = (process.env.KRX_API_KEY ?? "").trim();
    if (!key) throw new Error("KRX_API_KEY가 없다");
    let calls = 0;
    type Rw = Record<string, string>;
    const dayCache = new Map<string, { rows: Rw[]; note: string }>();
    const krx = async (endpoint: string, date8: string): Promise<{ rows: Rw[]; note: string }> => {
      const ck = `${endpoint}|${date8}`, hit = dayCache.get(ck);
      if (hit) return hit;
      if (calls >= K200P_CORR_MAX_CALLS) throw new Error(`KRX 호출 상한 ${K200P_CORR_MAX_CALLS}회 도달`);
      calls++;
      await sleep(K200P_CORR_SLEEP_MS);
      let out: { rows: Rw[]; note: string };
      try {
        const res = await fetch(`${KRX_API_BASE}/${endpoint}?basDd=${date8}`, { headers: { AUTH_KEY: key } });
        const text = await res.text();
        let j: Record<string, unknown> | null = null;
        try { j = JSON.parse(text) as Record<string, unknown>; } catch { j = null; }
        out = { rows: (j?.OutBlock_1 as Rw[] | undefined) ?? [], note: `HTTP ${res.status} ${String(j?.respCode ?? "-")} ${String(j?.respMsg ?? "").slice(0, 40)}` };
      } catch (e) { out = { rows: [], note: `fetch 실패 ${e instanceof Error ? e.message.slice(0, 60) : ""}` }; }
      dayCache.set(ck, out);
      return out;
    };
    const codeOf = (r: Rw): string => { const c = r.ISU_SRT_CD ?? r.ISU_CD ?? ""; return c.length === 12 ? c.slice(3, 9) : c; };
    const flucOf = (r: Rw | undefined): number | null => { if (!r) return null; const n = Number(String(r.FLUC_RT ?? "").replace(/,/g, "")); return Number.isFinite(n) ? n : null; };
    const ourRet = (code: string, d: string): number | null => { const s2 = byCode.get(code); if (!s2) return null; const i = s2.dates.indexOf(d); return i >= 1 && s2.close[i - 1] > 0 ? s2.close[i] / s2.close[i - 1] - 1 : null; };
    const find = async (code: string, d: string): Promise<{ fl: number | null; mkt: string; note: string }> => {
      const d8 = d.replace(/-/g, "");
      for (const [ep, nm] of [["sto/stk_bydd_trd", "유가증권"], ["sto/ksq_bydd_trd", "코스닥"]] as const) {
        const r = await krx(ep, d8), row = r.rows.find((x) => codeOf(x) === code);
        if (row) return { fl: flucOf(row), mkt: nm, note: r.note };
        if (ep === "sto/stk_bydd_trd" && r.rows.length === 0) return { fl: null, mkt: "-", note: `${r.note} (응답 행 없음)` };
      }
      return { fl: null, mkt: "-", note: "종목 없음" };
    };
    console.log(`\n=== KRX 보정값 수집(KST ${kst()}; 호출 상한 ${K200P_CORR_MAX_CALLS}회) ===`);
    // (c) 대조용 정상일 5건
    console.log("| 대조 종목 | 대조 날짜(미룬 경우 실제) | 기존 수정 수익률 % | KRX 등락률 % | 차이 %p | 판정 |\n|---|---|---|---|---|---|");
    let controlFail = 0;
    for (const c0 of K200P_CORR_CONTROLS) {
      let d = c0.date, res: { fl: number | null; mkt: string; note: string } = { fl: null, mkt: "-", note: "" }, mine: number | null = null;
      for (let shift = 0; shift <= K200P_CORR_CONTROL_MAX_SHIFT_DAYS; shift++) {
        if (shift > 0) { let t = new Date(Date.parse(d) + 86_400_000); while (t.getUTCDay() === 0 || t.getUTCDay() === 6) t = new Date(t.getTime() + 86_400_000); d = t.toISOString().slice(0, 10); }
        mine = ourRet(c0.code, d);
        if (mine === null) continue;
        res = await find(c0.code, d);
        if (res.fl !== null) break;
      }
      const diff = res.fl !== null && mine !== null ? res.fl - mine * 100 : Number.NaN, ok = Number.isFinite(diff) && Math.abs(diff) <= K200P_CORR_CONTROL_MAX_DIFF_PP + 1e-9;
      if (!ok) controlFail++;
      console.log(`| ${label(c0.code)} | ${d}${d !== c0.date ? ` (원 ${c0.date})` : ""} | ${mine === null ? "-" : f2(mine * 100)} | ${res.fl === null ? "-" : f2(res.fl)} | ${Number.isFinite(diff) ? f2(diff) : "-"} | ${ok ? "일치(≤0.1%p)" : "불일치·대조 불가 → 중단 조건"} |`);
    }
    // 17건
    const rows: PriceOverride[] = [];
    console.log("\n| # | 종목 | 날짜 | 기존 수정 수익률 % | KRX 등락률 % | 적용값 % | 구분 | 제한폭 | 시장 |\n|---|---|---|---|---|---|---|---|---|");
    let n17 = 0;
    for (const t of K200P_CORR_TARGETS) {
      n17++;
      const old = ourRet(t.code, t.date);
      if (old === null) throw new Error(`기존 수익률을 계산할 수 없다: ${t.code} ${t.date}`);
      const r = await find(t.code, t.date), lim = (t.date <= DQ_LIMIT_CHANGE_DATE ? DQ_LIMIT_BEFORE : DQ_LIMIT_AFTER) + DQ_LIMIT_TOL;
      const okK = r.fl !== null && Math.abs(r.fl / 100) <= lim;
      const row: PriceOverride = { code: t.code, date: t.date, ret: okK ? (r.fl as number) / 100 : 0, kind: okK ? "확인" : "미확인", krxFluc: r.fl, oldRet: old };
      rows.push(row);
      console.log(`| ${n17} | ${label(t.code)} | ${t.date} | ${f2(old * 100)} | ${r.fl === null ? "-" : f2(r.fl)} | ${f2(row.ret * 100)} | ${row.kind} | ±${f2(lim * 100)}% | ${r.mkt} |`);
    }
    // 이벤트일 교차 대조(무료: 같은 응답 안의 다른 종목, 정보용)
    {
      let nb = 0, nok = 0;
      for (const t of K200P_CORR_TARGETS) {
        const r = dayCache.get(`sto/stk_bydd_trd|${t.date.replace(/-/g, "")}`);
        if (!r) continue;
        for (const x of r.rows) { const code = codeOf(x), mine = ourRet(code, t.date), fl = flucOf(x); if (mine === null || fl === null || K200P_CORR_TARGETS.some((q) => q.code === code && q.date === t.date)) continue; nb++; if (Math.abs(fl - mine * 100) <= 0.1) nok++; }
      }
      console.log(`이벤트일 응답 교차 대조(정보용): 보정 대상이 아닌 종목-일 ${nb}개 중 |KRX 등락률 − 기존 수정 수익률| ≤ 0.1%p ${nok}개(${nb ? f2((nok / nb) * 100) : "-"}%)`);
    }
    console.log(`확인 ${rows.filter((x) => x.kind === "확인").length}건 / 미확인(0% 처리) ${rows.filter((x) => x.kind === "미확인").length}건 | KRX 호출 ${calls}회(상한 ${K200P_CORR_MAX_CALLS}) | 대조 불일치·불가 ${controlFail}건`);
    if (controlFail > 0) { console.log("대조용 정상일에서 0.1%p 넘게 다르거나 대조가 안 됨 — 보정을 중단하고 보고한다(덮어쓰기 표를 저장하지 않음)"); throw new Error("보정 중단: 대조 실패"); }
    const body: PriceOverrideFile = { version: 1, createdAt: new Date().toISOString(), rows };
    const bytes = new TextEncoder().encode(JSON.stringify(body, null, 1));
    const up = await supabaseAdmin.storage.from(INVESTOR_FLOW_STOCK_STORE_BUCKET).upload(PRICE_CORRECTION_PATH, bytes, { contentType: "application/json", upsert: true });
    if (up.error) throw new Error(`덮어쓰기 표 저장 실패: ${up.error.message}`);
    console.log(`덮어쓰기 표 저장: Storage ${PRICE_CORRECTION_PATH} (${bytes.byteLength} B, SHA-256 ${createHash("sha256").update(bytes).digest("hex").slice(0, 16)}…) | Supabase 쓴 행 0 | KIS 호출 0 | DART 0 | ${storageLine()}`);
    return;
  }
  if (MODE === "kcov") {
    // 17건이 각 전략의 보유와 겹쳤는가(보정 미적용 보유 경로 + 보정값으로 영향 추정, 시험 아님).
    if (PRICE_CORRECTION_ON) throw new Error("kcov는 보정 미적용으로만 실행한다");
    const ov = await loadPriceOverrides();
    const pathTg = <P,>(def: Strat<P>, F: boolean, c0: number): { c: number; t: Map<string, number> }[] => {
      const out: { c: number; t: Map<string, number> }[] = [];
      let held: ReadonlySet<string> = new Set();
      for (const c of sigDays(def, F).filter((x) => x >= c0)) { const t = def.targets(c, held, def.P0, F ? filterMult(c, B5_MA_DAYS) : 1, true); out.push({ c, t }); held = new Set(t.keys()); }
      return out;
    };
    const wAt = (pt: { c: number; t: Map<string, number> }[], code: string, k: number): number => { let w = 0; for (const x of pt) { if (x.c + 1 < k) w = x.t.get(code) ?? 0; else break; } return w; };
    const cRm = startOf(RM1, false), cMv = startOf(MV1, false), cRt = startOf(RT1, false);
    const ptRm = pathTg(RM1, false, cRm), ptMv = pathTg(MV1, false, cMv), ptRt = pathTg(RT1, false, cRt), ptRtF = pathTg(RT1, true, cRt);
    const spell = (r: { trades: { code: string; entryC: number; exitC: number }[]; open?: { code: string; entryC: number }[] }, code: string, k: number): boolean => r.trades.some((t) => t.code === code && t.entryC < k && k <= t.exitC) || (r.open ?? []).some((t) => t.code === code && t.entryC < k);
    const ds6 = b6.satX.run, ds8 = build(DS6D, { smooth: DS8_SMOOTH_WIN }).satX.run;
    const names = ["DS6(위성 LV1 6%)", "DS8(위성 LV1 평활 6%)", "RM1C(위성 RM1 3%)", "MV1C(위성 MV1 비중×0.6)", "RT1(시총 비중)", "RT1F(시총 비중×필터)"] as const;
    const tot = new Map<string, { n: number; sum: number }>(names.map((n) => [n, { n: 0, sum: 0 }]));
    console.log(`\n=== 17건 보유 겹침(보정 미적용 경로; 영향 추정 = 비중 × (보정 수익률 − 기존 수익률), 단순 합 %p) ===`);
    console.log("| # | 종목 | 날짜 | 기존 → 보정 수익률 % | 겹친 전략: 비중 → 영향 %p |\n|---|---|---|---|---|");
    let idx = 0;
    for (const o of ov) {
      idx++;
      const k = h.calIdx.get(o.date) as number, d = (o.ret - o.oldRet) * 100, hits: string[] = [];
      const add = (nm: typeof names[number], w: number): void => { if (w > 0) { hits.push(`${nm}: ${f2(w * 100)}% → ${f2(w * d)}`); const t = tot.get(nm) as { n: number; sum: number }; t.n++; t.sum += w * d; } };
      if (spell(ds6, o.code, k)) add(names[0], 0.06);
      if (spell(ds8, o.code, k)) add(names[1], 0.06);
      add(names[2], 0.6 * wAt(ptRm, o.code, k)); add(names[3], 0.6 * wAt(ptMv, o.code, k)); add(names[4], wAt(ptRt, o.code, k)); add(names[5], wAt(ptRtF, o.code, k));
      console.log(`| ${idx} | ${label(o.code)} | ${o.date} | ${f2(o.oldRet * 100)} → ${f2(o.ret * 100)}(${o.kind}) | ${hits.length ? hits.join(" ; ") : "겹침 없음"} |`);
    }
    console.log("\n| 전략 | 겹친 건수 | 영향 추정 합(%p, 단순) |\n|---|---|---|");
    for (const nm of names) { const t = tot.get(nm) as { n: number; sum: number }; console.log(`| ${nm} | ${t.n} | ${f2(t.sum)} |`); }
    console.log(`\n겹침 점검 종료 | ${storageLine()} | Supabase 쓴 행 0 | Storage 쓰기 0 | 외부 요청 0 | DART 0 | 소요 ${((Date.now() - T0) / 60000).toFixed(1)}분`);
    return;
  }
  if (MODE === "ds13pre") {
    // DS13 사전 점검(성과 미계산): 하위 계좌 날짜 축·시작일, 3계좌 합성 회계(일별 설정에서 combine2와 동일, 값 기반 독립 재계산), 월말 재조정 후 비중 이탈.
    const fails: string[] = [];
    const cS13 = startOf(RM1, false), W13 = windowsFor(cS13);
    console.log(`\n=== DS13 사전 점검 (데이터 표준: ${PRICE_CORRECTION_ON ? "K200P 17건 보정 적용" : "보정 미적용(재현 확인용)"}) ===`);
    console.log(`DS6 재현 값은 위 "DS6 재현(환경 확인)" 줄 참고(보정 ${PRICE_CORRECTION_ON ? "적용" : "미적용"}). 첫 신호일 ${CAL[cS13]}(RM1), MV1 첫 신호일 ${CAL[startOf(MV1, false)]}, 수익 집계 시작 ${W13.FULL.from}`);
    if (startOf(MV1, false) !== cS13) fails.push("RM1과 MV1의 첫 신호일이 다르다");
    for (const kind of ["MV1", "LV1"] as const) {
      const d = d13Of(kind, cS13, W13), b = d.base, n = b.res.run.dates.length;
      console.log(`${kind}: 하위 계좌 ${b.sls.map((x) => `${x.dates[0]}~${x.dates[x.dates.length - 1]}(${x.dates.length}일)`).join(" | ")} | 월말 재조정 신호일 ${d.sigSet.size}개(첫 ${[...d.sigSet][0]})`);
      if (b.sls.some((x) => x.dates.length !== n)) fails.push(`${kind} 날짜 축 길이`);
      // 1) 일별 재조정·2계좌에서 combine2와 비트 동일
      const c2 = combine2(b.sls[0], b.sls[1], 0.4, CS_MOVE_COST), cn = combineN([b.sls[0], b.sls[1]], [0.4, 0.6], CS_MOVE_COST, null);
      const dev = Math.max(...c2.run.ret.map((x, i) => Math.abs(x - cn.run.ret[i])), ...c2.run.costFrac.map((x, i) => Math.abs(x - cn.run.costFrac[i])));
      console.log(`  ${kind} 합성 회계 1) combineN(일별, 코어+RM1 40:60) vs combine2: 일수익률·비용 최대 편차 ${dev.toExponential(2)} ${dev <= 1e-12 ? "통과" : "불일치"}`);
      if (!(dev <= 1e-12)) fails.push(`${kind} combineN ≠ combine2`);
      // 2) 값 기반 독립 재계산(단위·지수 수준 방식), 월말 재조정 설정
      {
        const w0 = DS13_W, m = 3, L = new Array<number>(m).fill(1), u = [...w0];
        const q: number[][] = [], ret: number[] = [];
        for (let i = 0; i < n; i++) {
          const vPrev = u.reduce((a, x, j) => a + x * L[j], 0);
          for (let j = 0; j < m; j++) L[j] *= 1 + b.sls[j].ret[i] / 100;
          const pend = q.length ? (q.shift() as number[]) : [0, 0, 0];
          const mv = pend.reduce((a, x) => a + Math.max(x, 0), 0), cs = CS_MOVE_COST * mv;
          if (mv > 0) for (let j = 0; j < m; j++) { u[j] += pend[j] / L[j]; if (pend[j] > 0) u[j] -= (cs * pend[j]) / mv / L[j]; }
          else for (let j = 0; j < m; j++) u[j] += pend[j] / L[j];
          const V = u.reduce((a, x, j) => a + x * L[j], 0);
          ret.push((V / vPrev - 1) * 100);
          q.push(d.sigSet.has(b.sls[0].dates[i]) ? w0.map((w, j) => w * V - u[j] * L[j]) : [0, 0, 0]);
        }
        const dv = Math.max(...ret.map((x, i) => Math.abs(x - b.res.run.ret[i])));
        console.log(`  ${kind} 합성 회계 2) 단위·지수 수준 방식 독립 재계산 vs combineN(월말 재조정, 40/30/30): 일수익률 최대 편차 ${dv.toExponential(2)} ${dv <= 1e-9 ? "통과" : "불일치"}`);
        if (!(dv <= 1e-9)) fails.push(`${kind} 독립 재계산 불일치`);
      }
      // 3) 월말 재조정 효과: 이동 후 비중 이탈
      const wDev = [0, 1, 2].map((j) => Math.max(...b.res.wEnd.map((w) => Math.abs(w[j] - DS13_W[j]))) * 100), wAvg = [0, 1, 2].map((j) => avg(b.res.wEnd.map((w) => w[j])) * 100);
      console.log(`  ${kind} 하위 계좌 평균 비중(종가) 코어 ${f2(wAvg[0])}% / 모멘텀 ${f2(wAvg[1])}% / 저위험 ${f2(wAvg[2])}% | 목표 대비 최대 이탈 ${wDev.map((x) => f2(x)).join(" / ")}%p | 월 재조정 이동 금액 연 ${f2(b.res.moved.reduce((x, y) => x + y, 0) * 100 / Math.max((Date.parse(h.dataEnd) - Date.parse(d.from)) / 86_400_000 / 365.25, 1e-9))}%`);
      if (b.res.wEnd.some((w) => !w.every(Number.isFinite) || Math.abs(w.reduce((a, x) => a + x, 0) - 1) > 1e-9)) fails.push(`${kind} 비중 합 ≠ 1`);
      // 4) lag 2 구조
      const b2 = d.build({ lag: 2 });
      console.log(`  ${kind} lag 2 구조: 하위 계좌 날짜 축 일치, 진입 RM1 ${b2.rm.entryCs.length}건·저위험 ${b2.low.entryCs.length}건·코어 ${b2.core.entryCs.length}건 (lag 1: ${b.rm.entryCs.length} / ${b.low.entryCs.length} / ${b.core.entryCs.length})`);
    }
    console.log(`\nDS13 사전 점검 종료: 날짜 축·합성 회계(독립 재계산 포함)·비중 이탈 ${fails.length === 0 ? "통과" : `— 실패 ${fails.length}건`}. DS13M·DS13L 성과는 계산·출력하지 않았다 | ${storageLine()} | Supabase 쓴 행 0 | Storage 쓰기 0 | 외부 요청 0 | DART 호출 0 | 소요 ${((Date.now() - T0) / 60000).toFixed(1)}분`);
    for (const f of fails) console.log(`  실패: ${f}`);
    if (fails.length) throw new Error("DS13 사전 점검 실패 — 시험을 시작하지 않고 중단해 보고한다");
    return;
  }
  if (MODE === "vdata") {
    // 정보용 데이터 확인(시험 아님, 시험 번호·게이트 없음, 외부 호출 0, 성과 미계산): 이미 받아 둔 재무·공시일 자료의 항목·기간·종목 수·접수일·정정 처리·폐지 종목 포함 여부와 PBR용 자본 커버리지.
    const iso = (d: unknown): string => { const x = String(d ?? ""); return /^\d{8}$/.test(x) ? `${x.slice(0, 4)}-${x.slice(4, 6)}-${x.slice(6)}` : x.slice(0, 10); };
    const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
    interface ER { rcept: string; eq: number; src: string }
    const bySrc = new Map<string, Map<string, ER[]>>();
    const addRec = (src: string, stock: string, rcept: string, eq: number | null): void => { if (eq === null || !rcept) return; let m = bySrc.get(src); if (!m) { m = new Map(); bySrc.set(src, m); } const a = m.get(stock) ?? []; a.push({ rcept, eq, src }); m.set(stock, a); };
    const tableLine = (label: string, rows: { fy: string; has: boolean; stock: string; extra?: string }[]): void => {
      const by = new Map<string, { n: number; has: number; st: Set<string> }>();
      for (const r of rows) { const x = by.get(r.fy) ?? { n: 0, has: 0, st: new Set<string>() }; x.n++; if (r.has) { x.has++; x.st.add(r.stock); } by.set(r.fy, x); }
      console.log(`${label}: ` + [...by].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([fy, x]) => `${fy} ${x.n}행/자본 있음 ${x.has}행/종목 ${x.st.size}`).join(" | "));
    };
    console.log(`\n=== V1. research/r_allcap/fin.parquet (연구 R, DART 주요계정 다중회사 API 전 종목) ===`);
    const finBuf = await cachedBytes(`${R_STORE_PREFIX}/fin.parquet`, () => downloadBuf(`${R_STORE_PREFIX}/fin.parquet`)), filBuf = await cachedBytes(`${R_STORE_PREFIX}/filings.parquet`, () => downloadBuf(`${R_STORE_PREFIX}/filings.parquet`));
    if (!finBuf || !filBuf) throw new Error("fin.parquet 또는 filings.parquet이 Storage에 없다 — 중단");
    const fin = await decodeTable(finBuf), fil = await decodeTable(filBuf);
    console.log(`fin 행 ${fin.length} | 열: ${Object.keys(fin[0] ?? {}).join(",")}`);
    const stC = new Map<string, number>(), fsC = new Map<string, number>();
    for (const r of fin) { stC.set(String(r.status), (stC.get(String(r.status)) ?? 0) + 1); fsC.set(String(r.fs_div), (fsC.get(String(r.fs_div)) ?? 0) + 1); }
    console.log(`상태별(orig=최초 접수본 값, corr=정정본 값, unk=판정불가): ${[...stC].map(([k, v]) => `${k} ${v}`).join(", ")} | 연결/별도: ${[...fsC].map(([k, v]) => `${k} ${v}`).join(", ")}`);
    tableLine("사업연도별 행·자본(eq_c) 있음·종목", fin.map((r) => ({ fy: `${String(r.bsns_year)}`, has: num(r.eq_c) !== null, stock: String(r.stock_code) })));
    const repC = new Map<string, number>();
    for (const r of fin) if (num(r.eq_c) !== null) { const k = `${String(r.bsns_year)}-${String(r.reprt_code)}`; repC.set(k, (repC.get(k) ?? 0) + 1); }
    console.log(`사업연도·보고서(11013 1분기·11012 반기·11014 3분기·11011 사업)별 자본 있는 행: ${[...repC].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([k, v]) => `${k} ${v}`).join(" | ")}`);
    const eqRows = fin.filter((r) => num(r.eq_c) !== null);
    const rd = eqRows.map((r) => iso(r.rcept_dt)).filter(Boolean).sort();
    console.log(`자본 있는 행 ${eqRows.length}/${fin.length}, 접수일 범위 ${rd[0] ?? "-"}~${rd[rd.length - 1] ?? "-"} | 접수번호 앞 8자리와 접수일 불일치 ${fin.filter((r) => String(r.rcept_no).length >= 8 && String(r.rcept_no).slice(0, 8) !== String(r.rcept_dt).replace(/-/g, "").slice(0, 8)).length}행`);
    console.log(`계정: 매출액(rev_*)·영업이익(oi_*)·당기순이익(ni_*; 당기·누적·전기·전기누적)·자산총계(assets_c)·부채총계(liab_c)·자본총계(eq_c 당기, eq_p 전기). **지배주주지분 항목 없음**(자본총계만; 비지배지분 포함).`);
    for (const r of fin) addRec("R", String(r.stock_code), iso(r.rcept_dt), num(r.eq_c));
    const fyC = new Map<string, number>(), corrC = { y: 0, n: 0 };
    for (const r of fil) { const y = iso(r.rcept_dt).slice(0, 4); fyC.set(y, (fyC.get(y) ?? 0) + 1); if (String(r.correction) === "Y") corrC.y++; else corrC.n++; }
    const frd = fil.map((r) => iso(r.rcept_dt)).filter(Boolean).sort();
    console.log(`\nfilings.parquet(정기공시 목록): ${fil.length}건(정정 ${corrC.y}), 접수일 ${frd[0]}~${frd[frd.length - 1]} | 연도별 ${[...fyC].sort().map(([y, n]) => `${y} ${n}`).join(" ")}`);

    console.log(`\n=== V2. Supabase 표(읽기만) ===`);
    const xb = await selectAll<Record<string, unknown>>("dart_xbrl_fundamentals", (f, t) => supabaseAdmin.from("dart_xbrl_fundamentals").select("stock_code, fiscal_year, source, rcept_dt, equity_parent, status").range(f, t));
    tableLine("dart_xbrl_fundamentals(FY2010~2014, 지배주주 자본, 사업보고서)", xb.map((r) => ({ fy: String(r.fiscal_year), has: num(r.equity_parent) !== null, stock: String(r.stock_code) })));
    const xbSt = new Map<string, number>(); for (const r of xb) xbSt.set(String(r.status), (xbSt.get(String(r.status)) ?? 0) + 1);
    console.log(`  상태별: ${[...xbSt].map(([k, v]) => `${k} ${v}`).join(", ")} (amended_only = 정정본만 있어 값 없음)`);
    for (const r of xb) addRec("DB", String(r.stock_code), iso(r.rcept_dt), num(r.equity_parent));
    const af = await selectAll<Record<string, unknown>>("stock_annual_fundamentals", (f, t) => supabaseAdmin.from("stock_annual_fundamentals").select("stock_code, fiscal_year, rcept_date, equity_parent").range(f, t));
    tableLine("stock_annual_fundamentals(FY2015~, 사업보고서)", af.map((r) => ({ fy: String(r.fiscal_year), has: num(r.equity_parent) !== null, stock: String(r.stock_code) })));
    for (const r of af) addRec("DB", String(r.stock_code), iso(r.rcept_date), num(r.equity_parent));
    const aff = await selectAll<Record<string, unknown>>("stock_annual_fundamentals_fill", (f, t) => supabaseAdmin.from("stock_annual_fundamentals_fill").select("stock_code, fiscal_year, rcept_date, equity_parent, status").range(f, t));
    tableLine("stock_annual_fundamentals_fill(보완)", aff.map((r) => ({ fy: String(r.fiscal_year), has: num(r.equity_parent) !== null, stock: String(r.stock_code) })));
    for (const r of aff) addRec("DB", String(r.stock_code), iso(r.rcept_date), num(r.equity_parent));
    const qf = await selectAll<Record<string, unknown>>("dart_quarterly_fundamentals", (f, t) => supabaseAdmin.from("dart_quarterly_fundamentals").select("stock_code, fiscal_year, quarter, rcept_date, equity_parent, status").range(f, t));
    tableLine("dart_quarterly_fundamentals(1~3분기, 지배주주 자본)", qf.map((r) => ({ fy: String(r.fiscal_year), has: num(r.equity_parent) !== null, stock: String(r.stock_code) })));
    for (const r of qf) addRec("DB", String(r.stock_code), iso(r.rcept_date), num(r.equity_parent));

    console.log(`\n=== V3. 월말 신호일 기준 PBR용 자본 커버리지(보고서 접수일 < 신호일, 접수 후 400일 이내, 정보용) — 연도별 월말 평균 % ===`);
    const latest = (m: Map<string, ER[]> | undefined, code: string, d: string): ER | undefined => { const a = m?.get(code); if (!a) return undefined; let best: ER | undefined; for (const x of a) if (x.rcept < d && (!best || x.rcept > best.rcept)) best = x; return best; };
    const allMap = new Map<string, ER[]>();
    for (const m of bySrc.values()) for (const [c, a] of m) allMap.set(c, [...(allMap.get(c) ?? []), ...a]);
    const dayDiffS = (a: string, b: string): number => (Date.parse(b) - Date.parse(a)) / 86_400_000;
    type Acc = { n: number; mc: number; rN: number; rMc: number; dN: number; dMc: number; aN: number; aMc: number; neg: number; months: number };
    const accA = new Map<string, Acc>(), accB = new Map<string, Acc>();
    const mk = (): Acc => ({ n: 0, mc: 0, rN: 0, rMc: 0, dN: 0, dMc: 0, aN: 0, aMc: 0, neg: 0, months: 0 });
    const firstOver: Record<string, string> = {};
    for (const d of h.monthEnds) {
      if (d < "2010-01-01") continue;
      const m = membAt(d), y = d.slice(0, 4);
      const cur = { A: { n: 0, mc: 0, r: 0, rm: 0, db: 0, dm: 0, al: 0, am: 0, neg: 0 }, B: { n: 0, mc: 0, r: 0, rm: 0, db: 0, dm: 0, al: 0, am: 0, neg: 0 } };
      for (const s of h.stocks) {
        const i = s.idx.get(d);
        if (i === undefined || excluded.has(s.code) || !m || !m.has(s.code) || !(s.mcapRow[i] > 0)) continue;
        const mc = s.mcapRow[i], liquid = s.avgTvRow[i] >= 3e8 && s.raw[i] >= 1000;
        const ok = (e: ER | undefined): boolean => !!e && dayDiffS(e.rcept, d) <= 400;
        const eR = latest(bySrc.get("R"), s.code, d), eD = latest(bySrc.get("DB"), s.code, d), eA = latest(allMap, s.code, d);
        for (const [k, on] of [["A", true], ["B", liquid]] as const) {
          if (!on) continue;
          const c = cur[k]; c.n++; c.mc += mc;
          if (ok(eR)) { c.r++; c.rm += mc; }
          if (ok(eD)) { c.db++; c.dm += mc; }
          if (ok(eA)) { c.al++; c.am += mc; if ((eA as ER).eq <= 0) c.neg++; }
        }
      }
      for (const [k, acc] of [["A", accA], ["B", accB]] as const) {
        const c = cur[k], a = acc.get(y) ?? mk();
        if (c.n > 0) { a.n += c.n; a.mc += c.mc; a.rN += c.r; a.rMc += c.rm; a.dN += c.db; a.dMc += c.dm; a.aN += c.al; a.aMc += c.am; a.neg += c.neg; a.months++; acc.set(y, a); if (k === "A" && !firstOver.all && c.al / c.n >= 0.7) firstOver.all = d; if (k === "A" && !firstOver.r && c.r / c.n >= 0.7) firstOver.r = d; if (k === "A" && !firstOver.db && c.db / c.n >= 0.7) firstOver.db = d; }
      }
    }
    for (const [lbl, acc] of [["A. 전 종목(코스피·코스닥, 제외 규칙 적용, 월말 시총>0)", accA], ["B. BS1 적격(20일 평균 거래대금 ≥3억·종가 ≥1,000원)", accB]] as const) {
      console.log(`\n${lbl}\n| 연도 | 월수 | 월평균 종목 수 | R 전체시장 재무(자본총계) 종목% / 시총% | Supabase 표(지배주주) 종목% / 시총% | 합집합 종목% / 시총% | 합집합 중 자본≤0 % |\n|---|---|---|---|---|---|---|`);
      for (const [y, a] of [...acc].sort()) console.log(`| ${y} | ${a.months} | ${(a.n / a.months).toFixed(0)} | ${f2((a.rN / a.n) * 100)} / ${f2((a.rMc / a.mc) * 100)} | ${f2((a.dN / a.n) * 100)} / ${f2((a.dMc / a.mc) * 100)} | ${f2((a.aN / a.n) * 100)} / ${f2((a.aMc / a.mc) * 100)} | ${f2(a.aN ? (a.neg / a.aN) * 100 : 0)} |`);
    }
    console.log(`\n전 종목 기준 월말 커버리지(종목 수) 70% 이상이 처음 되는 월말: R ${firstOver.r ?? "없음"} | Supabase 표 ${firstOver.db ?? "없음"} | 합집합 ${firstOver.all ?? "없음"}`);

    console.log(`\n=== V4. 상장폐지 종목 포함 여부 ===`);
    const endD = CAL[nCal - 1], gone = h.stocks.filter((s) => s.last < endD && dayDiffS(s.last, endD) > 20);
    const gy = new Map<string, { n: number; r: number; any: number }>();
    for (const s of gone) { const y = s.last.slice(0, 4), g = gy.get(y) ?? { n: 0, r: 0, any: 0 }; g.n++; if (bySrc.get("R")?.has(s.code)) g.r++; if (allMap.has(s.code)) g.any++; gy.set(y, g); }
    console.log(`가격 Parquet의 소멸 종목 ${gone.length}개 중 R 재무 있음 ${gone.filter((s) => bySrc.get("R")?.has(s.code)).length}, 어느 표든 있음 ${gone.filter((s) => allMap.has(s.code)).length}`);
    console.log(`소멸 연도별(종목 수 / R 재무 있음 / 어느 표든): ${[...gy].sort().map(([y, g]) => `${y} ${g.n}/${g.r}/${g.any}`).join(" | ")}`);
    console.log(`\n=== V5. 새 수집 계획용 대상 수(2011-03~2016-04 월말, R 자료 이전 구간) ===`);
    const corpRows = await selectAll<Record<string, unknown>>("dart_corp_codes", (f, t) => supabaseAdmin.from("dart_corp_codes").select("stock_code, corp_code").range(f, t));
    const corpOf = new Map(corpRows.map((r) => [String(r.stock_code), String(r.corp_code)]));
    const monthsOf = new Map<string, { a: number; b: number; goneBefore2016: boolean }>();
    for (const d of h.monthEnds) {
      if (d < "2011-03-01" || d > "2016-04-30") continue;
      const m = membAt(d);
      for (const s of h.stocks) {
        const i = s.idx.get(d);
        if (i === undefined || excluded.has(s.code) || !m || !m.has(s.code) || !(s.mcapRow[i] > 0)) continue;
        const x = monthsOf.get(s.code) ?? { a: 0, b: 0, goneBefore2016: s.last < "2016-05-01" };
        x.a++; if (s.avgTvRow[i] >= 3e8 && s.raw[i] >= 1000) x.b++;
        monthsOf.set(s.code, x);
      }
    }
    const stocksA = [...monthsOf.keys()], stocksB = [...monthsOf].filter(([, x]) => x.b > 0).map(([c]) => c);
    const noRecA = stocksA.filter((c) => !allMap.has(c)), noRecB = stocksB.filter((c) => !allMap.has(c));
    const mapped = (arr: string[]): number => arr.filter((c) => corpOf.has(c)).length;
    const mm = (arr: string[], k: "a" | "b"): number => arr.reduce((acc, c) => acc + (monthsOf.get(c) as { a: number; b: number })[k], 0);
    console.log(`구간 안에 한 번이라도 월말 목록·가격 행·제외 규칙 통과: 전 종목 A ${stocksA.length}개(corp_code 매핑 ${mapped(stocksA)}개), BS1 적격 한 번이라도 B ${stocksB.length}개(매핑 ${mapped(stocksB)}개)`);
    console.log(`그중 기존 자료(R·Supabase 표)에 자본 기록이 전혀 없는 종목: A ${noRecA.length}개(매핑 ${mapped(noRecA)}), B ${noRecB.length}개(매핑 ${mapped(noRecB)}) | 구간 안에 소멸(2016-05 전 마지막 행): A ${stocksA.filter((c) => (monthsOf.get(c) as { goneBefore2016: boolean }).goneBefore2016).length}개`);
    console.log(`종목-월 합계: A ${mm(stocksA, "a")}, B ${mm(stocksB, "b")} → 분기보고서 수 추정(종목-월 ÷ 3) A ${Math.round(mm(stocksA, "a") / 3)}, B ${Math.round(mm(stocksB, "b") / 3)} / 사업보고서만(÷ 12) A ${Math.round(mm(stocksA, "a") / 12)}, B ${Math.round(mm(stocksB, "b") / 12)}`);
    console.log(`\n읽기: fin·filings 파일 ${((finBuf.byteLength + filBuf.byteLength) / 1048576).toFixed(2)} MiB | ${storageLine()} | Supabase 쓴 행 0 | 외부 요청 0 | DART 호출 0 | 소요 ${((Date.now() - T0) / 60000).toFixed(1)}분`);
    return;
  }
  if (MODE === "vcov") {
    // 정보용(시험 아님): 합친 자본 커버리지(월말, BS1 적격 종목 기준 종목 수·시총) — 70% 이상이 되는 첫 월말(그 뒤 모든 월말도 70% 이상)을 시험 시작일로 확정한다.
    await loadEqTables();
    const accY = new Map<string, { n: number; ok: number; mc: number; okMc: number; why: Record<string, number>; months: number }>();
    const perMonth: { d: string; cov: number }[] = [];
    for (const c of monthEndIdx) {
      const d = CAL[c];
      if (d < "2011-01-01") continue;
      const el = bsElig(c, B5_BS_P0);
      if (!el.length) continue;
      let ok = 0, mc = 0, okMc = 0;
      const why: Record<string, number> = { no_report: 0, stale: 0, neg: 0 };
      for (const code of el) { const s = h.byCode.get(code) as S, i = s.idx.get(d) as number, x = pbrAt(c, s, VB1_P0.maxAge); mc += s.mcapRow[i]; if (x.why === "ok") { ok++; okMc += s.mcapRow[i]; } else why[x.why]++; }
      perMonth.push({ d, cov: ok / el.length });
      const y = d.slice(0, 4), a = accY.get(y) ?? { n: 0, ok: 0, mc: 0, okMc: 0, why: { no_report: 0, stale: 0, neg: 0 }, months: 0 };
      a.n += el.length; a.ok += ok; a.mc += mc; a.okMc += okMc; a.months++; for (const k of Object.keys(why)) a.why[k] += why[k]; accY.set(y, a);
    }
    console.log(`\n=== 자본 커버리지(월말 평균 %, BS1 적격 종목 기준, PBR 가능 = 접수일 < 신호일 ∧ 경과 ≤ ${VB1_P0.maxAge}일 ∧ 자본 > 0) ===\n| 연도 | 월수 | 월평균 적격 종목 | 종목 수 % | 시총 % | 제외: 보고서 없음 % | 제외: 경과 초과 % | 제외: 자본 ≤ 0 % |\n|---|---|---|---|---|---|---|---|`);
    for (const [y, a] of [...accY].sort()) console.log(`| ${y} | ${a.months} | ${(a.n / a.months).toFixed(0)} | ${f2((a.ok / a.n) * 100)} | ${f2((a.okMc / a.mc) * 100)} | ${f2((a.why.no_report / a.n) * 100)} | ${f2((a.why.stale / a.n) * 100)} | ${f2((a.why.neg / a.n) * 100)} |`);
    let first = "";
    for (let k = perMonth.length - 1; k >= 0; k--) { if (perMonth[k].cov >= VB_COVERAGE_MIN) first = perMonth[k].d; else break; }
    const firstEver = perMonth.find((x) => x.cov >= VB_COVERAGE_MIN)?.d ?? "없음";
    console.log(`\n시험 시작일 확정: 종목 수 커버리지 ${VB_COVERAGE_MIN * 100}% 이상이 처음 되는 월말 = ${firstEver}, 그 뒤 모든 월말도 ${VB_COVERAGE_MIN * 100}% 이상인 첫 월말 = **${first || "없음"}** | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "vpre") {
    // 사전 점검(성과 미계산): 자본·PBR 독립 재계산, 소멸 규칙, 의심 종목-일 건수, 시작일·구간·체결 타이밍, DS6 재현(위 DS6 재현 줄, 불일치면 중단).
    await loadEqTables();
    requireStart();
    const fails: string[] = [];
    const rngV = mulberry32(20261120);
    // PBR 독립 재계산: 선형 탐색으로 접수일 < 신호일인 가장 최근 보고서를 찾아 비교
    let nChk = 0;
    for (let t = 0; t < 40; t++) {
      const c = monthEndIdx.filter((x) => x >= cStartV)[Math.floor(rngV() * monthEndIdx.filter((x) => x >= cStartV).length)], el = bsElig(c, B5_BS_P0);
      if (!el.length) continue;
      const code = el[Math.floor(rngV() * el.length)], s = h.byCode.get(code) as S, d = CAL[c], i = s.idx.get(d) as number;
      let best: EqRec | undefined;
      for (const e of eqBy.get(code) ?? []) if (e.rcept < d && (!best || e.rcept > best.rcept || (e.rcept === best.rcept && e.cfs))) best = e;
      const x = pbrAt(c, s, 400);
      const exp = !best ? Number.NaN : dayDiffV(best.rcept, d) > 400 || !(best.eq > 0) ? Number.NaN : (s.mcapRow[i] * 1e8) / best.eq;
      nChk++;
      if (!(Number.isNaN(exp) && Number.isNaN(x.pbr)) && !(Math.abs(exp - x.pbr) <= 1e-9 * Math.abs(exp))) fails.push(`PBR 불일치 ${code} ${d}: 모듈 ${x.pbr} 독립 ${exp}`);
      if (best && best.rcept >= d) fails.push(`미래 접수일 사용 ${code} ${d}`);
    }
    console.log(`PBR 독립 재계산 ${nChk}건 일치 확인(접수일 < 신호일 규칙 포함)`);
    // 소멸 규칙 표본
    const gone = h.stocks.filter((s) => s.last < "2026-09-01").slice(0, 400);
    const lossN = gone.filter((s) => vbVanishLoss(s.code)).length;
    console.log(`소멸 종목 표본 ${gone.length}개 중 전액 손실 처리 ${lossN}개(${f2((lossN / Math.max(gone.length, 1)) * 100)}%), 마지막 종가 청산 ${gone.length - lossN}개`);
    // 구조: VB1 첫 신호일·종목 수·시작 구간
    const defs: [string, VbP, [string, Partial<VbP>][]][] = [["VB1", VB1_P0, VB1_NB], ["VB2", VB2_P0, VB2_NB]];
    for (const [id, P0, nb] of defs) {
      const def = mkVB(id, P0, nb), cS = startOf(def, false), Wx = windowsV(cS);
      const run = runS(def, P0, cS, null, { lag: 1, detail: true });
      const hmax = Math.max(...run.nPos.map((x, k) => x - (run.nDefer[k] ?? 0)));
      console.log(`${id}: 시작 첫 신호일 ${CAL[cS]}, 수익률 집계 ${Wx.FULL.from}~${h.dataEnd}, 구간 ${Wx.NW.map(([n, w]) => `${n}`).join(" / ")} | 보유 종목 수 최대(순연 제외) ${hmax} (목표 ${P0.n}) | 진입 ${run.entryCs.length}건 | 폐지 청산 ${run.trades.filter((t) => t.reason === "폐지").length}건, 폐지(전액 손실) ${run.trades.filter((t) => t.reason === "폐지(전액 손실)").length}건`);
      if (hmax > P0.n) fails.push(`${id}: 보유 종목 수 ${hmax} > 목표 ${P0.n}`);
      const first = run.entryCs[0];
      if (first !== undefined && first !== cS + 1) fails.push(`${id}: 첫 체결일 ${CAL[first]}이 첫 신호일 다음 거래일 ${CAL[cS + 1]}과 다르다`);
    }
    console.log(`의심 종목-일 0% 처리(ZERO_SUSPECT): ${ZERO_SUSPECT_ON ? `적용 ${suspectLog.length}건` : "미적용"}`);
    if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.join("\n")}`); throw new Error("저평가 사전 점검 실패 — 시험을 시작하지 않고 중단해 보고한다"); }
    console.log(`\n저평가 사전 점검 통과(성과는 계산·출력하지 않았다) | ${storageLine()}`);
    return;
  }
  if (MODE === "vinfo") {
    // 정보용(시험 아님, 시험 번호·게이트 없음): VB1·VB2·VB1C 기준 실행의 구간별 CAGR/MDD만 — 데이터 처리(810건 0% 처리 유무) 비교용.
    await loadEqTables();
    requireStart();
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [];
    let Wx: Windows | null = null;
    for (const [id, P0, nb] of [["VB1", VB1_P0, VB1_NB], ["VB2", VB2_P0, VB2_NB]] as [string, VbP, [string, Partial<VbP>][]][]) {
      const def = mkVB(id, P0, nb), cS = startOf(def, false);
      Wx = windowsV(cS);
      rows.push({ nm: id, run: runS(def, P0, cS, null, { lag: 1, detail: true }) });
      if (id === "VB1") rows.push({ nm: "VB1C", run: combine2(sliceSl(coreOf(2, undefined, 1, {}).sl, Wx.FULL.from), slFromRun(rows[0].run as RebalRun), B5_CORE_W, CS_MOVE_COST).run });
    }
    rows.push({ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run });
    console.log(`\n=== 정보용: ${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 적용(${suspectLog.length}건)` : "의심 종목-일 처리 없음"} — CAGR % / MDD % (같은 구간 ${(Wx as Windows).FULL.from}~) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of (Wx as Windows).ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "v2pre") {
    // 저평가 후속 사전 점검(성과 미계산): DS6 재현(위 줄, 불일치면 중단), PBR 독립 재계산, 시장 필터 독립 재계산, VB1F 구조, DS14 구조·합성 회계, 정보용 항목 목록.
    await loadEqTables();
    requireStart();
    if (V_START !== V2_START) throw new Error(`V_START=${V_START}이 사전등록 시작일 ${V2_START}과 다르다 — 중단`);
    const fails: string[] = [];
    const rngV = mulberry32(20261121);
    const vb1 = mkVB("VB1", VB1_P0, VB1_NB), vb1f = mkVB1F();
    const cV = startOf(vb1, false), Wd = windowsV(cV);
    let nChk = 0;
    for (let t = 0; t < 40; t++) {
      const days = monthEndIdx.filter((x) => x >= cStartV), c = days[Math.floor(rngV() * days.length)], el = bsElig(c, B5_BS_P0);
      if (!el.length) continue;
      const code = el[Math.floor(rngV() * el.length)], s = h.byCode.get(code) as S, d = CAL[c], i = s.idx.get(d) as number;
      let best: EqRec | undefined;
      for (const e of eqBy.get(code) ?? []) if (e.rcept < d && (!best || e.rcept > best.rcept || (e.rcept === best.rcept && e.cfs))) best = e;
      const x = pbrAt(c, s, VB1_P0.maxAge);
      const exp = !best ? Number.NaN : dayDiffV(best.rcept, d) > VB1_P0.maxAge || !(best.eq > 0) ? Number.NaN : (s.mcapRow[i] * 1e8) / best.eq;
      nChk++;
      if (!(Number.isNaN(exp) && Number.isNaN(x.pbr)) && !(Math.abs(exp - x.pbr) <= 1e-9 * Math.abs(exp))) fails.push(`PBR 불일치 ${code} ${d}: 모듈 ${x.pbr} 독립 ${exp}`);
      if (best && best.rcept >= d) fails.push(`미래 접수일 사용 ${code} ${d}`);
    }
    console.log(`[점검 1] PBR 독립 재계산 ${nChk}건 일치 확인(접수일 < 신호일 규칙 포함)`);
    // 시장 필터 독립 재계산: 069500 원주가 일수익률로 지수 수준을 따로 만들고 누적합으로 이동평균(당일 포함)을 구해 filterMult와 대조
    {
      const lv: number[] = [];
      let x = 1;
      for (let k = 0; k < nCal; k++) { const r = h.bhRet.get(CAL[k]); if (r !== undefined && Number.isFinite(r)) x *= 1 + r; lv.push(x); }
      const pre: number[] = [0];
      for (let k = 0; k < nCal; k++) pre.push(pre[k] + lv[k]);
      let n = 0, nSig = 0, nLow = 0, skipped = 0;
      for (const c of monthEndIdx.filter((k) => k >= cStartV)) {
        for (const ma of [B5_MA_DAYS, ...B5_MA_NB]) {
          const sma = (pre[c + 1] - pre[c - ma + 1]) / ma, exp = lv[c] < sma ? B5_FILTER_LOW : 1, got = filterMult(c, ma);
          if (Math.abs(lv[c] - sma) < 1e-9 * sma) { skipped++; continue; }
          n++;
          if (exp !== got) fails.push(`시장 필터 불일치 ${CAL[c]} MA${ma}: 모듈 ${got} 독립 ${exp}`);
          if (ma === B5_MA_DAYS) { nSig++; if (exp < 1) nLow++; }
        }
      }
      console.log(`[점검 2] 시장 필터 독립 재계산 ${n}건(월말 신호일 × 이동평균 ${[B5_MA_DAYS, ...B5_MA_NB].join("·")}일) 일치 확인${skipped ? `(경계 동률 ${skipped}건 제외)` : ""} | 200일 기준 필터 가동(주식 50%) 신호일 ${nLow}/${nSig}(${f2((nLow / Math.max(nSig, 1)) * 100)}%) | 지수 수준 첫 ${lv[0].toFixed(4)} 마지막 ${lv[nCal - 1].toFixed(4)}`);
    }
    // VB1F 구조
    {
      const cS = startOf(vb1f, true);
      if (cS !== cV) fails.push(`VB1F 첫 신호일 ${CAL[cS]} ≠ VB1 첫 신호일 ${CAL[cV]}`);
      const run = runS(vb1f, VB1_P0, cS, { ma: B5_MA_DAYS }, { lag: 1, detail: true });
      const hmax = Math.max(...run.nPos.map((x, k) => x - (run.nDefer[k] ?? 0)));
      let held: ReadonlySet<string> = new Set(), nT = 0;
      for (const c of vb1f.signalDays.filter((x) => x >= cS)) {
        const m = filterMult(c, B5_MA_DAYS), t = vb1f.targets(c, held, VB1_P0, m, true), sum = [...t.values()].reduce((a, x) => a + x, 0);
        nT++;
        if (t.size > VB1_P0.n) fails.push(`VB1F ${CAL[c]} 목표 종목 ${t.size} > ${VB1_P0.n}`);
        if (Math.abs(sum - (t.size / VB1_P0.n) * m) > 1e-12) fails.push(`VB1F ${CAL[c]} 목표 비중 합 ${sum} ≠ ${(t.size / VB1_P0.n) * m}`);
        held = new Set(t.keys());
      }
      console.log(`[점검 3] VB1F: 첫 신호일 ${CAL[cS]}, 수익률 집계 ${Wd.FULL.from}~${h.dataEnd}, 구간 ${Wd.NW.map(([nm]) => nm).join(" / ")} | 신호일 ${nT}개 목표 비중 합 = 종목 수/30 × 필터 배수 확인 | 보유 종목 수 최대(순연 제외) ${hmax} (목표 ${VB1_P0.n}) | 진입 ${run.entryCs.length}건`);
      if (hmax > VB1_P0.n) fails.push(`VB1F 보유 종목 수 ${hmax} > ${VB1_P0.n}`);
      if (run.entryCs[0] !== undefined && run.entryCs[0] !== cS + 1) fails.push(`VB1F 첫 체결일 ${CAL[run.entryCs[0]]} ≠ 첫 신호일 다음 거래일 ${CAL[cS + 1]}`);
    }
    // DS14 구조·합성 회계
    {
      const d = d14Of(cV, Wd), b = d.base, n = b.res.run.dates.length;
      console.log(`[점검 4] DS14: 하위 계좌 ${b.sls.map((x) => `${x.dates[0]}~${x.dates[x.dates.length - 1]}(${x.dates.length}일)`).join(" | ")} | 월말 재조정 신호일 ${d.sigSet.size}개(첫 ${[...d.sigSet][0]}) | 진입 코어 ${b.core.entryCs.length}·모멘텀 ${b.rm.entryCs.length}·가치 ${b.va.entryCs.length}건`);
      if (b.sls.some((x) => x.dates.length !== n || x.dates[0] !== d.from)) fails.push("DS14 하위 계좌 날짜 축·시작일");
      if (b.rm.entryCs[0] !== cV + 1) fails.push(`DS14 모멘텀 첫 체결일 ${CAL[b.rm.entryCs[0]]} ≠ ${CAL[cV + 1]}`);
      if (b.va.entryCs[0] !== cV + 1) fails.push(`DS14 가치 첫 체결일 ${CAL[b.va.entryCs[0]]} ≠ ${CAL[cV + 1]}`);
      const ptRm = pathTgG(RM1, cV), ptVa = pathTgG(d.vb, cV);
      console.log(`  월말 신호일 수 모멘텀 ${ptRm.length} · 가치 ${ptVa.length}`);
      if (ptRm.length !== ptVa.length || ptRm.some((x, k) => x.c !== ptVa[k].c)) fails.push("DS14 모멘텀·가치 신호일 불일치");
      // 가치 위성이 VB1 단독 실행과 일치(정의 그대로)
      const solo = runS(vb1, VB1_P0, cV, null, { lag: 1, detail: true });
      const dv0 = Math.max(...solo.ret.map((x, i) => Math.abs(x - b.va.ret[i])), solo.ret.length === b.va.ret.length ? 0 : Number.POSITIVE_INFINITY);
      console.log(`  가치 위성 = VB1 단독 일수익률 최대 편차 ${dv0.toExponential(2)} ${dv0 <= 1e-12 ? "통과" : "불일치"}`);
      if (!(dv0 <= 1e-12)) fails.push("가치 위성 ≠ VB1");
      // 값 기반 독립 재계산(단위·지수 수준 방식), 월말 재조정 설정
      const w0 = V2_W, m = 3, L = new Array<number>(m).fill(1), u = [...w0], q: number[][] = [], ret: number[] = [];
      for (let i = 0; i < n; i++) {
        const vPrev = u.reduce((a, x, j) => a + x * L[j], 0);
        for (let j = 0; j < m; j++) L[j] *= 1 + b.sls[j].ret[i] / 100;
        const pend = q.length ? (q.shift() as number[]) : [0, 0, 0];
        const mv = pend.reduce((a, x) => a + Math.max(x, 0), 0), cs = CS_MOVE_COST * mv;
        if (mv > 0) for (let j = 0; j < m; j++) { u[j] += pend[j] / L[j]; if (pend[j] > 0) u[j] -= (cs * pend[j]) / mv / L[j]; }
        else for (let j = 0; j < m; j++) u[j] += pend[j] / L[j];
        const V = u.reduce((a, x, j) => a + x * L[j], 0);
        ret.push((V / vPrev - 1) * 100);
        q.push(d.sigSet.has(b.sls[0].dates[i]) ? w0.map((w, j) => w * V - u[j] * L[j]) : [0, 0, 0]);
      }
      const dv = Math.max(...ret.map((x, i) => Math.abs(x - b.res.run.ret[i])));
      console.log(`  합성 회계 독립 재계산(단위·지수 수준 방식) vs combineN(월말 재조정, 40/30/30): 일수익률 최대 편차 ${dv.toExponential(2)} ${dv <= 1e-9 ? "통과" : "불일치"}`);
      if (!(dv <= 1e-9)) fails.push("DS14 합성 회계 불일치");
      const wDev = [0, 1, 2].map((j) => Math.max(...b.res.wEnd.map((w) => Math.abs(w[j] - w0[j]))) * 100);
      console.log(`  월말 재조정 후 하위 계좌 비중 목표 대비 최대 이탈 ${wDev.map((x) => f2(x)).join(" / ")}%p`);
      if (b.res.wEnd.some((w) => !w.every(Number.isFinite) || Math.abs(w.reduce((a, x) => a + x, 0) - 1) > 1e-9)) fails.push("DS14 비중 합 ≠ 1");
    }
    console.log(`의심 종목-일 0% 처리(ZERO_SUSPECT): ${ZERO_SUSPECT_ON ? `적용 ${suspectLog.length}건` : "미적용"}`);
    console.log(`\n정보용 항목 구현 목록(시험 출력에서 이 머리표로 대조): [I1] 일간 수익률 상관계수 · [I2] VB1 MDD 구간과 069500·KOSPI·KOSDAQ 등락 · [I3] VB1 삼성전자·SK하이닉스 보유 · [I4] VB1 2025~2026 손실 업종·시장 · [I5] VB1F 필터 가동 비율·기여(공통 보고의 "필터 보고") · [I6] DS14 손익 분해 · [I7] DS14 삼성전자·SK하이닉스 평균 비중 · [I8] 하루 지연(C) 줄 · [I9] 처리 없음 비교(v2info) · [I10] 누적 시험·우연 통과 기대(요약) + [R3] 연도별 DS13L 대비 · [R5] 나란히 비교 표`);
    if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.join("\n")}`); throw new Error("저평가 후속 사전 점검 실패 — 시험을 시작하지 않고 중단해 보고한다"); }
    console.log(`\n저평가 후속 사전 점검 통과(성과는 계산·출력하지 않았다) | ${storageLine()}`);
    return;
  }
  if (MODE === "v2info") {
    // 정보용(시험 아님, 시험 번호·게이트 없음): VB1·VB1F·DS14·DS13L 기준 실행의 구간별 CAGR/MDD — 데이터 처리(810건 0% 처리 유무) 비교용.
    await loadEqTables();
    requireStart();
    if (V_START !== V2_START) throw new Error(`V_START=${V_START}이 사전등록 시작일 ${V2_START}과 다르다 — 중단`);
    const vb1 = mkVB("VB1", VB1_P0, VB1_NB), vb1f = mkVB1F(), cV = startOf(vb1, false), Wx = windowsV(cV);
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [
      { nm: "VB1", run: runS(vb1, VB1_P0, cV, null, { lag: 1, detail: true }) },
      { nm: "VB1F", run: runS(vb1f, VB1_P0, cV, { ma: B5_MA_DAYS }, { lag: 1, detail: true }) },
      { nm: "DS14", run: d14Of(cV, Wx).base.res.run },
      { nm: "DS13L", run: d13Of("LV1", cV, Wx).base.res.run },
      { nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run },
    ];
    console.log(`\n=== [I9] 정보용: ${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 적용(${suspectLog.length}건)` : "의심 종목-일 처리 없음"} — CAGR % / MDD % (같은 구간 ${Wx.FULL.from}~) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "intpre") {
    await intradayPre(h, label);
    console.log(`\n${storageLine()} | 연구 DB 쓰기 0 | 외부 요청 0 | DART·KIS 호출 0`);
    return;
  }
  if (MODE === "inttest") {
    await intradayTest(h, label, { dates: h.bhP.dates, ret: h.bhP.ret }, Number(process.env.B5_TRIAL ?? "318"));
    console.log(`\n${storageLine()} | 연구 DB 쓰기 0 | 외부 요청 0 | DART·KIS 호출 0`);
    return;
  }
  if (MODE === "r9data") {
    // 회차 9 시작일·해석 점검(집계만, 성과 계산 없음): DART 수집본으로 BBK1·HIR1·MSC1 기본 파라미터 신호를 K200P(PIT) 월말에 계산할 수 있는 비율, 60% 유지 시작 월말, 자기주식 YTD 가정 점검.
    const hs = (AX9_IDS as readonly string[]).map((id) => AX9_HYPS[id]);
    await axPrep4(hs[0]);
    const mes9 = h.monthEnds.filter((d) => d >= "2016-01-01").map((d) => h.calIdx.get(d) as number);
    console.log(`\n=== [R9-1] K200P(PIT) 월말 계산 가능 비율(연도별 %, 기본 파라미터 maxAge ${hs[0].P0.a}) ===\n| 연도 | 월수 | ${hs.map((x) => x.id).join(" | ")} |\n|---|---|${hs.map(() => "---").join("|")}|`);
    const months: { d: string; n: number; ok: number[]; nz: number[] }[] = [];
    for (const c of mes9) {
      const rk = rank200(c).list, ok = hs.map(() => 0), nz = hs.map(() => 0);
      for (const st of rk) hs.forEach((hy, k) => { const x = axScore(hy, st, c, hy.P0); if (Number.isFinite(x)) { ok[k]++; if (x !== 0) nz[k]++; } });
      months.push({ d: CAL[c], n: rk.length, ok, nz });
    }
    for (const y of [...new Set(months.map((m) => m.d.slice(0, 4)))].sort()) { const ms = months.filter((m) => m.d.startsWith(y)), n = ms.reduce((a, m) => a + m.n, 0); console.log(`| ${y} | ${ms.length} | ${hs.map((_, k) => f2((ms.reduce((a, m) => a + m.ok[k], 0) / n) * 100)).join(" | ")} |`); }
    console.log(`\n신호값 0이 아닌 비율(계산 가능 중 %, 동점 → 시총 순 영향): ${hs.map((hy, k) => `${hy.id} ${f2((months.reduce((a, m) => a + m.nz[k], 0) / Math.max(1, months.reduce((a, m) => a + m.ok[k], 0))) * 100)}`).join(" · ")} | 월별 0 아닌 종목 수 최소: ${hs.map((hy, k) => `${hy.id} ${Math.min(...months.filter((m) => m.ok[k] / m.n >= 0.6).map((m) => m.nz[k]))}`).join(" · ")}`);
    hs.forEach((hy, k) => { let first = "없음", mn = 0; for (let i = 0; i < months.length; i++) if (months.slice(i).every((m) => m.ok[k] / m.n >= 0.6)) { first = months[i].d; mn = Math.min(...months.slice(i).map((m) => m.ok[k])); break; } console.log(`${hy.id} 시작 가능 월말(60% 이상 유지) ${first}(최소 ${mn}종목)`); });
    // 자기주식 YTD 가정: 같은 사업연도 보고서들의 보통주 총계 행 기초 수량(bsis_qy)이 같으면 분기 변동이 사업연도 초부터 누적이라는 뜻.
    const raw9 = axR9Raw as unknown as { tre: Map<string, Record<string, unknown>[]> } | null;
    if (raw9) {
      let same = 0, diff = 0; const ex: string[] = [];
      for (const [code, rows] of raw9.tre) {
        const m = new Map<string, Set<string>>();
        for (const r of rows) if (String(r.status) === "000" && String(r.acqs_mth1 ?? "").replace(/\s+/g, "") === "총계" && /보통/.test(String(r.stock_knd ?? ""))) { const k = String(r.bsns_year); const st = m.get(k) ?? new Set<string>(); st.add(String(r.bsis_qy ?? "")); m.set(k, st); }
        for (const [fy, st] of m) { if (st.size === 1) same++; else { diff++; if (ex.length < 8) ex.push(`${code} FY${fy} ${[...st].join("/")}`); } }
      }
      console.log(`\n[R9-2] 자기주식 YTD 가정: 같은 사업연도 보고서 간 보통주 총계 기초 수량 일치 ${same} · 불일치 ${diff}(${f2((diff / Math.max(1, same + diff)) * 100)}%) 예: ${ex.join(", ")}`);
    }
    console.log(`\n${storageLine()} | 연구 DB 쓰기 0 | 외부 요청 0 | DART·KRX·KIS 호출 0 | 성과 계산 없음`);
    return;
  }
  if (MODE === "r10data") {
    // 회차 10 시작일 점검(집계만, 성과 계산 없음): DART 수집본으로 BBK1·HIR1·MSC1 기본 파라미터 신호를 K200P(PIT) 월말에 계산할 수 있는 비율, 60% 유지 시작 월말, 자기주식 YTD 가정 점검.
    const hs = (AX10_IDS as readonly string[]).map((id) => AX10_HYPS[id]);
    await axPrep4(hs[0]);
    const mes10 = h.monthEnds.filter((d) => d >= "2016-01-01").map((d) => h.calIdx.get(d) as number);
    console.log(`\n=== [R10-1] K200P(PIT) 월말 계산 가능 비율(연도별 %, 기본 파라미터 maxAge ${hs[0].P0.a}) ===\n| 연도 | 월수 | ${hs.map((x) => x.id).join(" | ")} |\n|---|---|${hs.map(() => "---").join("|")}|`);
    const months: { d: string; n: number; ok: number[]; nz: number[] }[] = [];
    for (const c of mes10) {
      const rk = rank200(c).list, ok = hs.map(() => 0), nz = hs.map(() => 0);
      for (const st of rk) hs.forEach((hy, k) => { const x = axScore(hy, st, c, hy.P0); if (Number.isFinite(x)) { ok[k]++; if (x !== 0) nz[k]++; } });
      months.push({ d: CAL[c], n: rk.length, ok, nz });
    }
    for (const y of [...new Set(months.map((m) => m.d.slice(0, 4)))].sort()) { const ms = months.filter((m) => m.d.startsWith(y)), n = ms.reduce((a, m) => a + m.n, 0); console.log(`| ${y} | ${ms.length} | ${hs.map((_, k) => f2((ms.reduce((a, m) => a + m.ok[k], 0) / n) * 100)).join(" | ")} |`); }
    console.log(`\n신호값 0이 아닌 비율(계산 가능 중 %, 동점 → 시총 순 영향): ${hs.map((hy, k) => `${hy.id} ${f2((months.reduce((a, m) => a + m.nz[k], 0) / Math.max(1, months.reduce((a, m) => a + m.ok[k], 0))) * 100)}`).join(" · ")} | 월별 0 아닌 종목 수 최소: ${hs.map((hy, k) => `${hy.id} ${Math.min(...months.filter((m) => m.ok[k] / m.n >= 0.6).map((m) => m.nz[k]))}`).join(" · ")}`);
    hs.forEach((hy, k) => { let first = "없음", mn = 0; for (let i = 0; i < months.length; i++) if (months.slice(i).every((m) => m.ok[k] / m.n >= 0.6)) { first = months[i].d; mn = Math.min(...months.slice(i).map((m) => m.ok[k])); break; } console.log(`${hy.id} 시작 가능 월말(60% 이상 유지) ${first}(최소 ${mn}종목)`); });
    console.log(`\n${storageLine()} | 연구 DB 쓰기 0 | 외부 요청 0 | DART·KRX·KIS 호출 0 | 성과 계산 없음`);
    return;
  }
  if (MODE === "r15pre" || MODE === "r15info") {
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("correct=k200p17 zero=1 필요 — 중단");
    const { fip, sat, cS, Wx, sigSet, specs } = r15Specs(() => 0), from = Wx.FULL.from;
    const coreS = sliceSl(coreOf(2, undefined, 1).sl, from), satRun = runS(sat, fip.P0, cS, null, { lag: 1, detail: true }), satS = slFromRun(satRun);
    const fipc = combineN([coreS, satS], [R15_CORE_W, 1 - R15_CORE_W], CS_MOVE_COST, sigSet).run;
    if (MODE === "r15pre") {
      // 사전 점검(성과 새로 보지 않음 — FIP1C·DS13L·RM1SC 재현값은 이미 기록된 값과 대조만)
      const fails: string[] = [];
      const fv = combineV([coreS, satS], [R15_CORE_W, 1 - R15_CORE_W], CS_MOVE_COST, sigSet, (_i, _p, isSig) => (isSig ? [R15_CORE_W, 1 - R15_CORE_W] : null)).run;
      const md = Math.max(...fv.ret.map((x, k) => Math.abs(x - fipc.ret[k])));
      console.log(`[점검 1] combineV(고정 40:60 규칙) ↔ combineN(FIP1C) 일간 수익률 최대 차이 ${md.toExponential(2)} | FIP1C 재현 ${f2(h.st(fipc, Wx.FULL).cagr)} / ${f2(h.st(fipc, Wx.FULL).mdd)}(기록 13.49 / 38.00)`);
      if (!(md < 1e-10)) fails.push("combineV 재현 불일치");
      const d13 = d13Of("LV1", cS, Wx), rm = rm1scOf(cS, Wx);
      console.log(`[점검 2] 재현: DS6 ${f2(h.st(b6.res.run, Wx.FULL).cagr)} / ${f2(h.st(b6.res.run, Wx.FULL).mdd)} · DS13L ${f2(h.st(d13.base.res.run, Wx.FULL).cagr)} / ${f2(h.st(d13.base.res.run, Wx.FULL).mdd)} · RM1SC ${f2(h.st(rm.res.run, Wx.FULL).cagr)} / ${f2(h.st(rm.res.run, Wx.FULL).mdd)} (기록 DS6 11.70/39.15 전역·DS13L 12.47/37.91·RM1SC 13.48/34.87)`);
      // [점검 3] 미래 누수: i일 결정이 i일 뒤 자료에 영향을 받지 않는지 — 하위 계좌를 i일까지 자른 계열로 같은 규칙을 다시 돌려 i일 결정을 비교
      const lvS = sliceSl(lv1Of(1).sl, from);
      const cutSl = (x: Sl, i: number): Sl => ({ dates: x.dates.slice(0, i + 1), ret: x.ret.slice(0, i + 1), costFrac: x.costFrac.slice(0, i + 1), nPos: x.nPos.slice(0, i + 1), inv: x.inv.slice(0, i + 1), turn: x.turn.slice(0, i + 1), wMax: x.wMax.slice(0, i + 1) });
      const rng = mulberry32(20261217), n = coreS.dates.length;
      let leak = 0, chk = 0;
      for (let t = 0; t < 20; t++) {
        const i = 200 + Math.floor(rng() * (n - 201));
        for (const [nm, parts, dec] of [["CRP1", [coreS, satS], () => crpDecide(CRP_P0, newFwStat())], ["SDL1", [coreS, satS, lvS], () => sdlDecide(SDL_P0, newFwStat())]] as [string, Sl[], () => FwDecide][]) {
          const full = dec(), cut = dec(), cp = parts.map((x) => cutSl(x, i));
          let a: number[] | null = null, b: number[] | null = null;
          for (let k = 0; k <= i; k++) { a = full(k, parts, sigSet.has(parts[0].dates[k])); b = cut(k, cp, sigSet.has(cp[0].dates[k])); }
          chk++; if (JSON.stringify(a) !== JSON.stringify(b)) { leak++; fails.push(`${nm} 미래 누수 의심 ${parts[0].dates[i]}`); }
        }
      }
      console.log(`[점검 3] 규칙 미래 누수(무작위 20일 × 2규칙, i일까지 자른 계열로 다시 결정): ${chk}건 중 달라진 것 ${leak}건`);
      // [점검 4] 규칙 불변식
      const stC = newFwStat(), rc = combineV([coreS, satS], [R15_CORE_W, 1 - R15_CORE_W], CS_MOVE_COST, sigSet, crpDecide(CRP_P0, stC));
      const badW = stC.wc.filter((w) => w < CRP_P0.lo - 1e-12 || w > CRP_P0.hi + 1e-12).length, wsum = Math.max(...rc.wEnd.map((w) => Math.abs(w.reduce((u, v) => u + v, 0) - 1)));
      const stS = newFwStat(); combineV([coreS, satS, lvS], [R15_CORE_W, 1 - R15_CORE_W, 0], CS_MOVE_COST, sigSet, sdlDecide(SDL_P0, stS));
      console.log(`[점검 4] CRP1 월말 결정 ${stC.wc.length}회, 범위 밖 ${badW}, 하위 계좌 비중 합 최대 오차 ${wsum.toExponential(1)} | SDL1 전환 ${stS.episodes}회·전환 상태 ${stS.onDays}일(성과 미출력)`);
      if (badW) fails.push("CRP1 비중 범위 밖");
      // [점검 5] WKS1: 신호일·목표표 규칙
      const wks = mkWKS(fip), me = new Set(monthEndIdx), wd = wks.signalDays.filter((c) => !me.has(c));
      const wr = runS(wks, WKS_P0, cS, null, { lag: 1, detail: true }) as RebalRun;
      let tgtBad = 0;
      const rng2 = mulberry32(20261218), held = new Set<string>(axList(fip, wd[10], fip.P0).slice(0, 30).map((x) => x.code));
      for (let t = 0; t < 20; t++) {
        const c = wd[Math.floor(rng2() * wd.length)], tg = wks.targets(c, held, WKS_P0, 1, true), ordr = axList(fip, c, fip.P0).map((x) => x.code), rk = new Map(ordr.map((x, k) => [x, k + 1]));
        for (const [code, w] of tg) { if (held.has(code) ? !(w === -1 && (rk.get(code) ?? 1e9) <= WKS_P0.keep) : !(Math.abs(w - 1 / WKS_P0.n) < 1e-12)) tgtBad++; }
        for (const code of held) if ((rk.get(code) ?? 1e9) <= WKS_P0.keep && !tg.has(code)) tgtBad++;
        if (tg.size > WKS_P0.n) tgtBad++;
      }
      const nMax = Math.max(...wr.nPos.map((x, k) => x - (wr.nDefer?.[k] ?? 0)));
      console.log(`[점검 5] WKS1 신호일 ${wks.signalDays.length}개(월말 ${wks.signalDays.filter((c) => me.has(c)).length} · 주말 ${wd.length}), 무작위 주중 20일 목표표 규칙 위반 ${tgtBad}건, 보유 종목 최대(순연 제외) ${nMax} ≤ ${WKS_P0.n}`);
      if (tgtBad) fails.push("WKS1 목표표 규칙 위반");
      if (nMax > WKS_P0.n) fails.push("WKS1 보유 종목 수 초과");
      for (const id of Object.keys(specs)) specs[id](); // 명세 생성 오류 점검(실행만)
      console.log(fails.length ? `회차 15 사전 점검 실패: ${fails.join(" / ")}` : `회차 15 사전 점검 통과(새 성과 계산·출력 없음; 재현값만 대조) | ${storageLine()} | 외부 요청 0`);
      if (fails.length) throw new Error("사전 점검 실패");
      return;
    }
    // r15info: 정보용 표(zero·neutralize 설정에 따른 값) — 판정에 쓰지 않음
    const d13 = d13Of("LV1", cS, Wx), rm = rm1scOf(cS, Wx);
    const rows: [string, { dates: string[]; ret: number[] }][] = [["069500", { dates: h.bhP.dates, ret: h.bhP.ret }], ["DS6", b6.res.run], ["DS13L", d13.base.res.run], ["RM1SC", rm.res.run], ["FIP1C", fipc]];
    for (const id of Object.keys(specs)) rows.push([id, specs[id]().run({ lag: 1 } as never)]);
    console.log(`\n=== [R15-INFO] 정보용(설정: zero=${ZERO_SUSPECT_ON ? 1 : 0}, neutralize=${NEUTRALIZE_ON ? "005930,000660 수익 0" : "없음"}; CAGR % / MDD %) ===\n| 구간 | ${rows.map((r) => r[0]).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map(([, r]) => `${f2(h.st(r, w).cagr)} / ${f2(h.st(r, w).mdd)}`).join(" | ")} |`);
    console.log(`\n${storageLine()} | 외부 요청 0 | 시험 번호 없음`);
    return;
  }
  if (MODE === "r18sat") {
    // 정보용(시험 아님): 회차 15~17 통과 8건을 새 ⓒ(위성끼리 일간 상관)로 다시 따짐. 판정·포워드 변경 없음.
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("correct=k200p17 zero=1 필요 — 중단");
    const { fip, sat, cS, Wx, sigSet } = r15Specs(() => 0), from = Wx.FULL.from;
    const fs = runS(sat, fip.P0, cS, null, { lag: 1, detail: true }), refs = satRefs(cS, Wx);
    const coreS = sliceSl(coreOf(2, undefined, 1).sl, from), lvS = sliceSl(lv1Of(1).sl, from);
    const sdl = combineV([coreS, slFromRun(fs), lvS], [R15_CORE_W, 1 - R15_CORE_W, 0], CS_MOVE_COST, sigSet, sdlDecide(SDL_P0, newFwStat()));
    const fsS = slFromRun(fs);
    const sdlSat = { dates: coreS.dates, ret: coreS.dates.map((_, i) => { const w = i === 0 ? [R15_CORE_W, 1 - R15_CORE_W, 0] : sdl.wEnd[i - 1], t = w[1] + w[2]; return t > 0 ? (w[1] * fsS.ret[i] + w[2] * lvS.ret[i]) / t : Number.NaN; }) };
    const sats: { id: string; note: string; run: { dates: string[]; ret: number[] } }[] = [
      { id: "CRP1", note: "위성 = FIP1 그대로(코어 비중 규칙만 다름)", run: fs }, { id: "WKS1", note: "주간 갱신 FIP1 위성", run: runS(mkWKS(fip), WKS_P0, cS, null, { lag: 1, detail: true }) },
      { id: "SDL1", note: "위성 계좌 = FIP1 + LV1 전환(전날 비중으로 합성, 위성 안 이동 비용 제외 근사)", run: sdlSat }, { id: "RBB1", note: "위성 = FIP1 그대로", run: fs },
      { id: "STG1", note: "세 묶음 FIP1 위성", run: runS(mkSTG(fip), STG_P0, cS, null, { lag: 1, detail: true }) }, { id: "OVX1", note: "시총 상위 2 제외 FIP1 위성", run: runS(mkOVX(fip), OVX_P0, cS, null, { lag: 1, detail: true }) },
      { id: "SLM1", note: "위성 = FIP1 그대로(코어 비중 규칙만 다름)", run: fs }, { id: "OPN1", note: "시가 체결 FIP1 위성", run: runS({ ...mkAX(fip, "OPN1", fip.P0, []), atOpen: true }, fip.P0, cS, null, { lag: 1, detail: true }) },
    ];
    console.log(`\n=== [R18-SAT] 회차 15~17 통과 8건의 위성 일간 상관(새 멈춤 조건 ⓒ, 정보용 — 판정·포워드 변경 없음; 같은 시작 ${from}~) ===\n| 통과 건 | 위성 | ${refs.map((x) => x.nm).join(" | ")} | 새 ⓒ |\n|---|---|${refs.map(() => "---").join("|")}|---|`);
    for (const x of sats) { const cs = refs.map((y) => corrRuns(x.run, y.run, from).r); console.log(`| ${x.id} | ${x.note} | ${cs.map(f2).join(" | ")} | ${cs.every((r) => r < 0.9) ? "충족" : "미충족"} |`); }
    console.log(`(참고) 기존 후보 위성끼리: FIP1↔RM1S ${f2(corrRuns(refs[0].run, refs[1].run, from).r)} · FIP1↔DS13L위성 ${f2(corrRuns(refs[0].run, refs[2].run, from).r)} · RM1S↔DS13L위성 ${f2(corrRuns(refs[1].run, refs[2].run, from).r)}`);
    console.log(`\n${storageLine()} | 외부 요청 0 | 시험 번호 없음`);
    return;
  }
  if (MODE === "r19data" || MODE === "r19pre" || MODE === "r19info") {
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("correct=k200p17 zero=1 필요 — 중단");
    const hs = (AX19_IDS as readonly string[]).map((id) => AX19_HYPS[id]);
    await axPrep4(hs[0]);
    const D = axR19 as unknown as R19Data, mes = monthEndIdx.filter((c) => CAL[c] >= "2014-01-29");
    if (MODE === "r19data") {
      console.log(`\n=== [R19-1] 월말 K200P(PIT) 중 신호 계산 가능 비율 %(연도 평균; 기본 파라미터) ===\n| 연도 | ${hs.map((x) => x.id).join(" | ")} |\n|---|${hs.map(() => "---").join("|")}|`);
      const yr = new Map<string, number[][]>(), cov = new Map<string, number[]>(), gone = new Map<string, number[]>();
      for (const c of mes) {
        const L = rank200(c).list, y = CAL[c].slice(0, 4), e = yr.get(y) ?? hs.map(() => [] as number[]);
        hs.forEach((hy, j) => { const okL = L.filter((st) => Number.isFinite(axScore(hy, st, c, hy.P0))), ok = (okL.length / Math.max(1, L.length)) * 100; e[j].push(ok); (cov.get(hy.id) ?? (cov.set(hy.id, []), cov.get(hy.id) as number[])).push(ok); const gL = L.filter((st) => st.last < h.dataEnd); if (gL.length) (gone.get(`${hy.id}|${y}`) ?? (gone.set(`${hy.id}|${y}`, []), gone.get(`${hy.id}|${y}`) as number[])).push((gL.filter((st) => Number.isFinite(axScore(hy, st, c, hy.P0))).length / gL.length) * 100); });
        yr.set(y, e);
      }
      for (const [y, e] of [...yr].sort()) console.log(`| ${y} | ${e.map((a) => f2(avg(a))).join(" | ")} |`);
      for (const hy of hs) { const a = cov.get(hy.id) as number[]; let k0 = -1; for (let k = a.length - 1; k >= 0; k--) { if (a[k] < 60) { k0 = k + 1; break; } if (k === 0) k0 = 0; } console.log(`[R19-2] ${hy.id} "계산 가능 ≥ 60%가 이후 유지되는 첫 월말": ${k0 >= 0 && k0 < mes.length ? CAL[mes[k0]] : "없음"} | 나중에 소멸하는 종목의 계산 가능 %(연도 평균): ${[...new Set(mes.map((c) => CAL[c].slice(0, 4)))].map((y) => { const g = gone.get(`${hy.id}|${y}`); return g ? `${y} ${f2(avg(g))}` : ""; }).filter(Boolean).join(" · ")}`); }
      for (const hy of hs) {
        const vals: number[] = []; for (const c of mes.filter((_, k) => k % 6 === 0)) for (const st of rank200(c).list) { const v = axScore(hy, st, c, hy.P0); if (Number.isFinite(v)) vals.push(v); }
        vals.sort((a, b) => a - b); const q = (p2: number): string => (vals.length ? vals[Math.floor(p2 * (vals.length - 1))].toPrecision(4) : "-");
        console.log(`[R19-3] ${hy.id} 값 분포(반기 표본 ${vals.length}): p1 ${q(0.01)} · p10 ${q(0.1)} · p50 ${q(0.5)} · p90 ${q(0.9)} · p99 ${q(0.99)} · 같은 값 ${f2((1 - new Set(vals).size / Math.max(1, vals.length)) * 100)}%`);
      }
      console.log(`[R19-4] 적재 통계 ${Object.entries(D.stat).map(([k, v]) => `${k} ${v}`).join(", ")}`);
      console.log(`\n${storageLine()} | 외부 요청 0 | 성과 계산 없음`);
      return;
    }
    if (MODE === "r19pre") {
      const fails: string[] = [], rng = mulberry32(20261214);
      const cutMap = (m: Map<string, R19Rec[]>, sig: string): Map<string, R19Rec[]> => new Map([...m].map(([k, a]) => [k, a.filter((r) => r.rcept < sig)]));
      for (const hy of hs) {
        let chk = 0, bad = 0; const cs = mes.filter((c) => CAL[c] >= hy.startSignal);
        for (let t = 0; t < 12; t++) { const c = cs[Math.floor(rng() * cs.length)], Dc: R19Data = { holders: cutMap(D.holders, CAL[c]), salary: cutMap(D.salary, CAL[c]), revenue: cutMap(D.revenue, CAL[c]), stat: D.stat }, L = rank200(c).list; for (let q = 0; q < 5; q++) { const st = L[Math.floor(rng() * L.length)]; for (const P of [hy.P0, ...hy.nbs.map(([, ch]) => ({ ...hy.P0, ...ch }))]) { const a = r19Score(D, hy.id, st, c, P), b = r19Score(Dc, hy.id, st, c, P); chk++; if (!(Number.isNaN(a) && Number.isNaN(b)) && a !== b) { bad++; if (bad <= 5) console.log(`  불일치 ${hy.id} ${st.code} ${CAL[c]}: 전체 ${a} 잘림 ${b}`); } } } }
        console.log(`[점검 1] ${hy.id} 미래 누수(무작위 60 종목-신호일 × 파라미터 ${hy.nbs.length + 1}): ${chk}건 중 불일치 ${bad}`);
        if (bad) fails.push(`${hy.id} 미래 누수`);
      }
      // [점검 2] 독립 재계산: 원 행에서 직접(단순 반복문) — SHB1 전년비, LBR1 비율
      let chk2 = 0, bad2 = 0;
      for (let t = 0; t < 40; t++) {
        const c = mes[24 + Math.floor(rng() * (mes.length - 24))], L = rank200(c).list, st = L[Math.floor(rng() * L.length)], sig = CAL[c];
        const hr = (D.holders.get(st.code) ?? []).filter((r) => r.rcept < sig);
        if (hr.length) { const r = hr.reduce((u, v) => (v.rcept > u.rcept ? v : u)); const p = hr.find((x) => x.fy === r.fy - 1); const ind = (Date.parse(sig) - Date.parse(r.rcept)) / 86_400_000 <= 400 && p ? r.v / p.v - 1 : Number.NaN, a = r19Score(D, "SHB1", st, c, AX19_HYPS.SHB1.P0); chk2++; if (!(Number.isNaN(a) && Number.isNaN(ind)) && Math.abs(a - ind) > 1e-12) { bad2++; if (bad2 <= 5) console.log(`  SHB1 독립 불일치 ${st.code} ${sig}: ${a} vs ${ind}`); } }
        const sr = (D.salary.get(st.code) ?? []).filter((r) => r.rcept < sig);
        if (sr.length) { const r = sr.reduce((u, v) => (v.rcept > u.rcept ? v : u)); const rv = (D.revenue.get(st.code) ?? []).find((x) => x.fy === r.fy && x.rcept < sig); const ind = (Date.parse(sig) - Date.parse(r.rcept)) / 86_400_000 <= 400 && rv ? r.v / rv.v : Number.NaN, a = r19Score(D, "LBR1", st, c, AX19_HYPS.LBR1.P0); chk2++; if (!(Number.isNaN(a) && Number.isNaN(ind)) && Math.abs(a - ind) > 1e-12) { bad2++; if (bad2 <= 5) console.log(`  LBR1 독립 불일치 ${st.code} ${sig}: ${a} vs ${ind}`); } }
      }
      console.log(`[점검 2] 독립 재계산 ${chk2}건 중 불일치 ${bad2}`);
      if (bad2) fails.push("독립 재계산 불일치");
      for (const hy of hs) { const short = mes.filter((c) => CAL[c] >= hy.startSignal && axList(hy, c, hy.P0).length < hy.P0.n).length; console.log(`[점검 3] ${hy.id} 시작 ${hy.startSignal}, 순위표 30 미만 신호일 ${short}`); if (short) fails.push(`${hy.id} 순위표 부족`); }
      for (const hy of hs) { const def = mkAX(hy, hy.id, hy.P0, hy.nbs), c0 = startOf(def, false); if (CAL[c0] !== hy.startSignal) fails.push(`${hy.id} 첫 신호일 ${CAL[c0]} ≠ ${hy.startSignal}`); mkS(def, hy.id, 0, false, c0, axWindows(c0), hy.id); }
      console.log(fails.length ? `회차 19 사전 점검 실패: ${fails.join(" / ")}` : `회차 19 사전 점검 통과(성과 계산·출력 없음) | ${storageLine()} | 외부 요청 0`);
      if (fails.length) throw new Error("사전 점검 실패");
      return;
    }
    console.log(`\n=== [R19-INFO] 정보용(설정: zero=${ZERO_SUSPECT_ON ? 1 : 0}, neutralize=${NEUTRALIZE_ON ? "005930,000660 수익 0" : "없음"}; 연속 전체 CAGR % / MDD %, 각 가설 자기 시작일) ===\n| 가설 | 시작 | 위성 단독 | 코어 버전 | 같은 시작 FIP1C | 같은 시작 069500 |\n|---|---|---|---|---|---|`);
    const fip = AX2_HYPS.FIP1, fsat = mkAX(fip, "FIP1", fip.P0, []);
    for (const hy of hs) {
      const def = mkAX(hy, hy.id, hy.P0, hy.nbs), c0 = startOf(def, false), W2 = axWindows(c0), f0 = W2.FULL.from, sig0 = new Set(monthEndIdx.filter((c) => c > c0).map((c) => CAL[c]));
      const r = runS(def, hy.P0, c0, null, { lag: 1 }), core = sliceSl(coreOf(2, undefined, 1).sl, f0);
      const rc = combineN([core, slFromRun(r)], [R15_CORE_W, 1 - R15_CORE_W], CS_MOVE_COST, sig0).run, fc = combineN([core, slFromRun(runS(fsat, fip.P0, c0, null, { lag: 1 }))], [R15_CORE_W, 1 - R15_CORE_W], CS_MOVE_COST, sig0).run;
      const x = h.st(r, W2.FULL), xc = h.st(rc, W2.FULL), y = h.st(fc, W2.FULL), z = h.st({ dates: h.bhP.dates, ret: h.bhP.ret }, W2.FULL);
      console.log(`| ${hy.id} | ${f0} | ${f2(x.cagr)} / ${f2(x.mdd)} | ${f2(xc.cagr)} / ${f2(xc.mdd)} | ${f2(y.cagr)} / ${f2(y.mdd)} | ${f2(z.cagr)} / ${f2(z.mdd)} |`);
    }
    console.log(`\n${storageLine()} | 외부 요청 0 | 시험 번호 없음`);
    return;
  }
  if (MODE === "r18data" || MODE === "r18pre" || MODE === "r18info") {
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("correct=k200p17 zero=1 필요 — 중단");
    const hs = (AX18_IDS as readonly string[]).map((id) => AX18_HYPS[id]);
    await axPrep4(hs[0]);
    const D = axR18 as unknown as R18Data, mes = monthEndIdx.filter((c) => CAL[c] >= "2011-01-31");
    if (MODE === "r18data") {
      // 성과 계산 없음: 월말 K200P 계산 가능 비율(연도별)·값 분포·수출 공표 시차
      console.log(`\n=== [R18-1] 월말 K200P(PIT) 중 신호 계산 가능 비율 %(연도 평균; 기본 파라미터) ===\n| 연도 | ${hs.map((x) => x.id).join(" | ")} | (참고) EXM1 제조업 매핑 % |\n|---|${hs.map(() => "---").join("|")}|---|`);
      const yr = new Map<string, number[][]>(), firstOk = new Map<string, string>();
      for (const c of mes) {
        const L = rank200(c).list, y = CAL[c].slice(0, 4), e = yr.get(y) ?? hs.map(() => [] as number[]).concat([[]]);
        hs.forEach((hy, j) => { const ok = L.filter((st) => Number.isFinite(axScore(hy, st, c, hy.P0))).length / Math.max(1, L.length) * 100; e[j].push(ok); if (ok >= 90 && !firstOk.has(hy.id)) firstOk.set(hy.id, CAL[c]); });
        e[hs.length].push(L.filter((st) => exportItemOf(indAllIM.get(st.code) ?? "") !== null).length / Math.max(1, L.length) * 100);
        yr.set(y, e);
      }
      for (const [y, e] of [...yr].sort()) console.log(`| ${y} | ${e.map((a) => f2(avg(a))).join(" | ")} |`);
      console.log(`계산 가능 ≥ 90%인 첫 월말: ${hs.map((x) => `${x.id} ${firstOk.get(x.id) ?? "없음"}`).join(" · ")}`);
      for (const hy of hs) {
        const vals: number[] = []; for (const c of mes.filter((_, k) => k % 6 === 0)) for (const st of rank200(c).list) { const v = axScore(hy, st, c, hy.P0); if (Number.isFinite(v)) vals.push(v); }
        vals.sort((a, b) => a - b); const q = (p2: number): string => (vals.length ? vals[Math.floor(p2 * (vals.length - 1))].toPrecision(4) : "-");
        console.log(`[R18-2] ${hy.id} 값 분포(반기 표본 ${vals.length}): p1 ${q(0.01)} · p10 ${q(0.1)} · p50 ${q(0.5)} · p90 ${q(0.9)} · p99 ${q(0.99)} · 같은 값 비율 ${f2((1 - new Set(vals).size / Math.max(1, vals.length)) * 100)}%`);
      }
      const lags = mes.map((c) => { const ym = latestYm(D, CAL[c]); return ym ? `${CAL[c].slice(0, 7)}→${ym}` : `${CAL[c].slice(0, 7)}→없음`; });
      console.log(`[R18-3] 수출: 공표일 표 ${D.rel.size}개월(${[...D.rel.keys()].sort()[0]}~), 신호일별 최신 공표 대상 월(예: ${lags.filter((_, k) => k % 24 === 0).join(", ")}) | 대체 공표일 쓰는 대상 월 ${mes.map((c) => latestYm(D, CAL[c])).filter((ym) => ym && !D.rel.has(ym)).length}개 신호일`);
      console.log(`\n${storageLine()} | 외부 요청 0 | 성과 계산 없음`);
      return;
    }
    if (MODE === "r18pre") {
      const fails: string[] = [];
      // [점검 1] 미래 누수: 잘린 자료(신용 결제일 ≤ 신호일, 대차 일자 ≤ 신호일−1, 수출 공표일 < 신호일 달만)로 다시 계산해도 같아야 함
      const rng = mulberry32(20261220);
      const cut = (c: number): R18Data => {
        const cr = new Map([...D.cr].map(([k, v]) => { const n = v.d.filter((d) => d <= CAL[c]).length; return [k, { d: v.d.slice(0, n), v: v.v.slice(0, n) }]; }));
        const ln = new Map([...D.ln].map(([k, v]) => { const n = v.d.filter((d) => d <= CAL[c - 1]).length; return [k, { d: v.d.slice(0, n), v: v.v.slice(0, n) }]; }));
        const ex = new Map([...D.ex].map(([it, m]) => [it, new Map([...m].filter(([ym]) => releaseOf(D, ym) < CAL[c]))]));
        return { cr, ln, ex, parent: D.parent, rel: D.rel };
      };
      for (const hy of hs) {
        let chk = 0, bad = 0;
        const cs = mes.filter((c) => CAL[c] >= hy.startSignal);
        for (let t = 0; t < 12; t++) { const c = cs[Math.floor(rng() * cs.length)], Dc = cut(c), L = rank200(c).list; for (let q = 0; q < 5; q++) { const st = L[Math.floor(rng() * L.length)]; for (const P of [hy.P0, ...hy.nbs.map(([, ch]) => ({ ...hy.P0, ...ch }))]) { const a = r18Score(D, hy.id, st, c, P), b = r18Score(Dc, hy.id, st, c, P); chk++; if (!(Number.isNaN(a) && Number.isNaN(b)) && a !== b) { bad++; if (bad <= 5) console.log(`  불일치 ${hy.id} ${st.code} ${CAL[c]} a=${P.a}: 전체 ${a} 잘림 ${b}`); } } } }
        console.log(`[점검 1] ${hy.id} 미래 누수(무작위 60 종목-신호일 × 파라미터 ${hy.nbs.length + 1}): ${chk}건 중 불일치 ${bad}`);
        if (bad) fails.push(`${hy.id} 미래 누수`);
      }
      // [점검 2] 독립 재계산(단순 반복문): CRB1·LNB1 창 평균, EXM1 수동 합
      let chk2 = 0, bad2 = 0;
      for (let t = 0; t < 30; t++) {
        const c = mes[12 + Math.floor(rng() * (mes.length - 12))], L = rank200(c).list, st = L[Math.floor(rng() * L.length)];
        const cr = D.cr.get(st.code); if (cr) { const xs: number[] = []; for (let k = 0; k < cr.d.length; k++) if (cr.d[k] > CAL[c - 20] && cr.d[k] <= CAL[c]) xs.push(cr.v[k]); const ind = xs.length >= 15 ? xs.reduce((u, v) => u + v, 0) / xs.length : Number.NaN, a = r18Score(D, "CRB1", st, c, AX18_HYPS.CRB1.P0); chk2++; if (!(Number.isNaN(a) && Number.isNaN(ind)) && Math.abs(a - ind) > 1e-12) bad2++; }
        const it = exportItemOf(indAllIM.get(st.code) ?? "");
        if (it && D.ex.get(it)) { const ym = latestYm(D, CAL[c]); if (ym) { const m = D.ex.get(it) as Map<string, number>, y = Number(ym.slice(0, 4)), mo = Number(ym.slice(4)); const g = (yy: number, mm: number): number | undefined => { while (mm <= 0) { mm += 12; yy--; } return m.get(`${yy}${String(mm).padStart(2, "0")}`); }; let s1 = 0, s0 = 0, ok = true; for (let k = 0; k < 3; k++) { const x = g(y, mo - k), z = g(y - 1, mo - k); if (x === undefined || z === undefined) ok = false; else { s1 += x; s0 += z; } } if (ok) { const a = r18Score(D, "EXM1", st, c, AX18_HYPS.EXM1.P0); chk2++; if (Math.abs(a - (s1 / s0 - 1)) > 1e-12) bad2++; } } }
      }
      console.log(`[점검 2] 독립 재계산(CRB1 창 평균·EXM1 3개월 합 비율) ${chk2}건 중 불일치 ${bad2}`);
      if (bad2) fails.push("독립 재계산 불일치");
      // [점검 3] 순위표 크기: 신호일마다 계산 가능 종목 ≥ 30
      for (const hy of hs) { const short = mes.filter((c) => CAL[c] >= hy.startSignal && axList(hy, c, hy.P0).length < hy.P0.n).length; console.log(`[점검 3] ${hy.id} 시작 ${hy.startSignal}, 순위표 30 미만 신호일 ${short}`); if (short) fails.push(`${hy.id} 순위표 부족`); }
      for (const hy of hs) { const def = mkAX(hy, hy.id, hy.P0, hy.nbs), c0 = startOf(def, false); if (CAL[c0] !== hy.startSignal) fails.push(`${hy.id} 첫 신호일 ${CAL[c0]} ≠ ${hy.startSignal}`); mkS(def, hy.id, 0, false, c0, axWindows(c0), hy.id); }
      console.log(fails.length ? `회차 18 사전 점검 실패: ${fails.join(" / ")}` : `회차 18 사전 점검 통과(성과 계산·출력 없음) | ${storageLine()} | 외부 요청 0`);
      if (fails.length) throw new Error("사전 점검 실패");
      return;
    }
    console.log(`\n=== [R18-INFO] 정보용(설정: zero=${ZERO_SUSPECT_ON ? 1 : 0}, neutralize=${NEUTRALIZE_ON ? "005930,000660 수익 0" : "없음"}; 연속 전체 CAGR % / MDD %, 각 가설 자기 시작일) ===\n| 가설 | 시작 | 가설(위성 단독) | 같은 시작 FIP1C | 같은 시작 069500 |\n|---|---|---|---|---|`);
    const fip = AX2_HYPS.FIP1, fsat = mkAX(fip, "FIP1", fip.P0, []);
    for (const hy of hs) {
      const def = mkAX(hy, hy.id, hy.P0, hy.nbs), c0 = startOf(def, false), W2 = axWindows(c0), f0 = W2.FULL.from, sig0 = new Set(monthEndIdx.filter((c) => c > c0).map((c) => CAL[c]));
      const r = runS(def, hy.P0, c0, null, { lag: 1 }), fc = combineN([sliceSl(coreOf(2, undefined, 1).sl, f0), slFromRun(runS(fsat, fip.P0, c0, null, { lag: 1 }))], [R15_CORE_W, 1 - R15_CORE_W], CS_MOVE_COST, sig0).run;
      const x = h.st(r, W2.FULL), y = h.st(fc, W2.FULL), z = h.st({ dates: h.bhP.dates, ret: h.bhP.ret }, W2.FULL);
      console.log(`| ${hy.id} | ${f0} | ${f2(x.cagr)} / ${f2(x.mdd)} | ${f2(y.cagr)} / ${f2(y.mdd)} | ${f2(z.cagr)} / ${f2(z.mdd)} |`);
    }
    console.log(`\n${storageLine()} | 외부 요청 0 | 시험 번호 없음`);
    return;
  }
  if (MODE === "r17pre" || MODE === "r17info") {
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("correct=k200p17 zero=1 필요 — 중단");
    for (const sid of R17_UNIV_SIGNALS) await axPrep(r13Hy(sid));
    const { fip, sat, cS, Wx, sigSet, specs, uni } = r17Specs(() => 0), from = Wx.FULL.from;
    const coreS = sliceSl(coreOf(2, undefined, 1).sl, from), satRun = runS(sat, fip.P0, cS, null, { lag: 1, detail: true }), satS = slFromRun(satRun);
    const fipc = combineN([coreS, satS], [R15_CORE_W, 1 - R15_CORE_W], CS_MOVE_COST, sigSet).run;
    if (MODE === "r17pre") {
      const fails: string[] = [];
      console.log(`[점검 0] FIP1C 재현 ${f2(h.st(fipc, Wx.FULL).cagr)} / ${f2(h.st(fipc, Wx.FULL).mdd)}(기록 13.49 / 38.00)`);
      // [점검 1] 유니버스 6가설: 신호일 목표표가 중형주군 ⊂, K200P와 겹침 0, 거래대금 하한 충족, 순위표 30 미만 신호일 수, 시작일
      for (const [id, u] of uni) {
        let outU = 0, inK = 0, lowLiq = 0, short = 0, sizes: number[] = [];
        for (const c of sigDays(u.def, false).filter((c) => c >= u.cS)) {
          const U = midUniv(c, "MID", R17_LIQ_WON), K = rank200(c).rank, lst = u.def.pool(c, u.hy.P0);
          sizes.push(U.list.length); if (lst.length < u.hy.P0.n) short++;
          for (const code of u.def.targets(c, new Set(), u.hy.P0, 1, true).keys()) { if (!U.rank.has(code)) outU++; if (K.has(code)) inK++; const st = h.byCode.get(code), i = st?.idx.get(CAL[c]); if (!st || i === undefined || !(st.avgTvRow[i] >= R17_LIQ_WON)) lowLiq++; }
        }
        sizes = sizes.sort((a, b) => a - b);
        console.log(`[점검 1] ${id}: 첫 신호일 ${CAL[u.cS]}(사전등록 ${u.hy.startSignal}) | 중형주군(하한 뒤) 크기 최소 ${sizes[0]} · 중앙 ${sizes[sizes.length >> 1]} · 최대 ${sizes[sizes.length - 1]} | 목표표 밖 ${outU} · K200P 겹침 ${inK} · 하한 미달 ${lowLiq}(모두 0이어야 함) | 순위표 30 미만 신호일 ${short}`);
        if (outU || inK || lowLiq) fails.push(`${id} 유니버스 위반`);
        if (CAL[u.cS] < u.hy.startSignal) fails.push(`${id} 시작일이 사전등록보다 이름`);
      }
      // [점검 2] SLM1: 고정 40:60 decide ↔ FIP1C, 미래 누수(자른 계열), 비중 값 집합
      const fv = combineV([coreS, satS], [R15_CORE_W, 1 - R15_CORE_W], CS_MOVE_COST, sigSet, (_i, _p, isSig) => (isSig ? [R15_CORE_W, 1 - R15_CORE_W] : null)).run;
      const md = Math.max(...fv.ret.map((x, k) => Math.abs(x - fipc.ret[k])));
      const cutSl = (x: Sl, i: number): Sl => ({ dates: x.dates.slice(0, i + 1), ret: x.ret.slice(0, i + 1), costFrac: x.costFrac.slice(0, i + 1), nPos: x.nPos.slice(0, i + 1), inv: x.inv.slice(0, i + 1), turn: x.turn.slice(0, i + 1), wMax: x.wMax.slice(0, i + 1) });
      const rng = mulberry32(20261219), n = coreS.dates.length, st0 = newFwStat();
      const full = combineV([coreS, satS], [R15_CORE_W, 1 - R15_CORE_W], CS_MOVE_COST, sigSet, slmDecide(SLM_P0, st0));
      let leak = 0;
      for (let t = 0; t < 20; t++) { const i = 200 + Math.floor(rng() * (n - 201)); const cut = combineV([cutSl(coreS, i), cutSl(satS, i)], [R15_CORE_W, 1 - R15_CORE_W], CS_MOVE_COST, sigSet, slmDecide(SLM_P0, newFwStat())); if (Math.abs(cut.wEnd[i][0] - full.wEnd[i][0]) > 1e-12) leak++; }
      const badW = st0.wc.filter((x) => x !== SLM_P0.lo && x !== SLM_P0.hi && x !== R15_CORE_W).length;
      console.log(`[점검 2] SLM1: combineV(고정) ↔ FIP1C 최대 차이 ${md.toExponential(2)} | 미래 누수(무작위 20일) ${leak}건 | 월말 결정 ${st0.wc.length}회 중 허용 밖 비중 ${badW}건`);
      if (!(md < 1e-10)) fails.push("combineV 재현 불일치");
      if (leak) fails.push("SLM1 미래 누수 의심");
      if (badW) fails.push("SLM1 비중 값 이상");
      // [점검 3] OPN1: 시가 = 종가로 바꾼 종목표로 시가 체결 경로를 돌리면 종가 체결과 정확히 같아야 함
      const sd = new Set(sigDays(sat, false).filter((c) => c >= cS));
      const go = (atOpen: boolean, fake: boolean): RebalRun => rebalSim(env(cS), { slipOf: (code, c) => sat.slip(code, c, 1), vanish: sat.vanish, vanishLoss: sat.vanishLoss }, { isSignal: (c) => sd.has(c), targetsAt: (c, held) => sat.targets(c, held, fip.P0, 1, true), stockOf: (code) => { const s0 = h.byCode.get(code); return s0 && fake ? { ...s0, open: s0.close } : s0; } }, { lag: 1, atOpen, openMaxGap: OPN_MAX_GAP });
      const g1 = go(true, true), od = Math.max(...g1.ret.map((x, k) => Math.abs(x - satRun.ret[k])));
      const g2 = go(true, false);
      const fills = g2.entryCs.length;
      console.log(`[점검 3] OPN1: 시가 := 종가 종목표의 시가 체결 ↔ 종가 체결 일간 최대 차이 ${od.toExponential(2)}(같아야 함) | 실제 시가 체결 진입 ${fills}건, 날짜 수 ${g2.dates.length} = ${satRun.dates.length}`);
      if (!(od < 1e-10)) fails.push("OPN1 시가 경로 재현 불일치");
      if (g2.dates.length !== satRun.dates.length) fails.push("OPN1 날짜 축 불일치");
      for (const id of Object.keys(specs)) specs[id]();
      console.log(fails.length ? `회차 17 사전 점검 실패: ${fails.join(" / ")}` : `회차 17 사전 점검 통과(새 성과 계산·출력 없음; 재현값만 대조) | ${storageLine()} | 외부 요청 0`);
      if (fails.length) throw new Error("사전 점검 실패");
      return;
    }
    console.log(`\n=== [R17-INFO] 정보용(설정: zero=${ZERO_SUSPECT_ON ? 1 : 0}, neutralize=${NEUTRALIZE_ON ? "005930,000660 수익 0" : "없음"}; 연속 전체 CAGR % / MDD %, 각 가설 자기 시작일) ===\n| 가설 | 시작 | 가설 | 같은 시작 FIP1C | 같은 시작 069500 |\n|---|---|---|---|---|`);
    for (const id of Object.keys(specs)) {
      const u = uni.get(id), W2 = u ? u.Wx : Wx, c0 = u ? u.cS : cS, f0 = W2.FULL.from, sig0 = u ? u.sigSet : sigSet;
      const fc = c0 === cS ? fipc : combineN([sliceSl(coreOf(2, undefined, 1).sl, f0), slFromRun(runS(sat, fip.P0, c0, null, { lag: 1 }))], [R15_CORE_W, 1 - R15_CORE_W], CS_MOVE_COST, sig0).run;
      const r = specs[id]().run({ lag: 1 } as never), x = h.st(r, W2.FULL), y = h.st(fc, W2.FULL), z = h.st({ dates: h.bhP.dates, ret: h.bhP.ret }, W2.FULL);
      console.log(`| ${id} | ${f0} | ${f2(x.cagr)} / ${f2(x.mdd)} | ${f2(y.cagr)} / ${f2(y.mdd)} | ${f2(z.cagr)} / ${f2(z.mdd)} |`);
    }
    console.log(`\n${storageLine()} | 외부 요청 0 | 시험 번호 없음`);
    return;
  }
  if (MODE === "r16pre" || MODE === "r16info") {
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("correct=k200p17 zero=1 필요 — 중단");
    const { fip, sat, cS, Wx, sigSet, specs } = r16Specs(() => 0), from = Wx.FULL.from;
    const coreS = sliceSl(coreOf(2, undefined, 1).sl, from), satRun = runS(sat, fip.P0, cS, null, { lag: 1, detail: true }), satS = slFromRun(satRun);
    const fipc = combineN([coreS, satS], [R15_CORE_W, 1 - R15_CORE_W], CS_MOVE_COST, sigSet).run;
    if (MODE === "r16pre") {
      const fails: string[] = [];
      const fv = combineV([coreS, satS], [R15_CORE_W, 1 - R15_CORE_W], CS_MOVE_COST, sigSet, (_i, _p, isSig) => (isSig ? [R15_CORE_W, 1 - R15_CORE_W] : null)).run;
      const md = Math.max(...fv.ret.map((x, k) => Math.abs(x - fipc.ret[k])));
      console.log(`[점검 1] combineV(고정 40:60, wNow 전달 추가 뒤) ↔ FIP1C 일간 최대 차이 ${md.toExponential(2)} | FIP1C 재현 ${f2(h.st(fipc, Wx.FULL).cagr)} / ${f2(h.st(fipc, Wx.FULL).mdd)}(기록 13.49 / 38.00)`);
      if (!(md < 1e-10)) fails.push("combineV 재현 불일치");
      // [점검 2] RBB1 미래 누수(i일까지 자른 계열로 다시 결정)·재조정 뒤 비중
      const cutSl = (x: Sl, i: number): Sl => ({ dates: x.dates.slice(0, i + 1), ret: x.ret.slice(0, i + 1), costFrac: x.costFrac.slice(0, i + 1), nPos: x.nPos.slice(0, i + 1), inv: x.inv.slice(0, i + 1), turn: x.turn.slice(0, i + 1), wMax: x.wMax.slice(0, i + 1) });
      const rng = mulberry32(20261218), n = coreS.dates.length, never = new Set<string>();
      let leak = 0;
      const full = combineV([coreS, satS], [R15_CORE_W, 1 - R15_CORE_W], CS_MOVE_COST, never, rbbDecide(RBB_P0, newFwStat()));
      for (let t = 0; t < 20; t++) { const i = 200 + Math.floor(rng() * (n - 201)); const cut = combineV([cutSl(coreS, i), cutSl(satS, i)], [R15_CORE_W, 1 - R15_CORE_W], CS_MOVE_COST, never, rbbDecide(RBB_P0, newFwStat())); if (Math.abs(cut.wEnd[i][0] - full.wEnd[i][0]) > 1e-12) leak++; }
      const maxDev = Math.max(...full.wEnd.map((w) => Math.abs(w[0] - R15_CORE_W)));
      console.log(`[점검 2] RBB1 미래 누수(무작위 20일, i일까지 자른 계열의 i일 비중 비교) 달라진 것 ${leak}건 | 코어 비중 이탈 최대 ${f2(maxDev * 100)}%p(폭 ${RBB_P0.band * 100}%p + 하루 수익 변동만큼 넘을 수 있음)`);
      if (leak) fails.push("RBB1 미래 누수 의심");
      // [점검 3] STG1 k=1 ↔ FIP1 위성 정확 재현, 기본 k=3 불변식
      const s1 = runS(mkSTG(fip, { ...STG_P0, k: 1 }), { ...STG_P0, k: 1 }, cS, null, { lag: 1, detail: true });
      const sd = Math.max(...s1.ret.map((x, k) => Math.abs(x - satRun.ret[k])));
      const s3 = mkSTG(fip), r3 = runS(s3, STG_P0, cS, null, { lag: 1, detail: true }) as RebalRun;
      const tdays = s3.signalDays.length, nMax3 = Math.max(...r3.nPos.map((x, k) => x - (r3.nDefer?.[k] ?? 0)));
      console.log(`[점검 3] STG1 k=1 ↔ FIP1 위성 일간 최대 차이 ${sd.toExponential(2)}(같아야 함) | 기본 k=3 신호일 ${tdays}개(k=2·3·4 묶음 날 합집합), 보유 최대 ${nMax3} ≤ k×n ${STG_P0.k * STG_P0.n}`);
      if (!(sd < 1e-10)) fails.push("STG1 k=1 재현 불일치");
      if (nMax3 > STG_P0.k * STG_P0.n) fails.push("STG1 보유 수 초과");
      // [점검 4] OVX1 m=0 ↔ FIP1 위성 정확 재현, 기본 m=2 목표표에 제외 종목 없음
      const ov = mkOVX(fip), o0 = runS(ov, { ...OVX_P0, m: 0 }, cS, null, { lag: 1, detail: true });
      const od = Math.max(...o0.ret.map((x, k) => Math.abs(x - satRun.ret[k])));
      let exBad = 0;
      for (const c of monthEndIdx.filter((c) => c >= cS).slice(0, 60)) { const ex = new Set(rank200(c).list.slice(0, 2).map((x) => x.code)); for (const code of ov.targets(c, new Set(), OVX_P0, 1, true).keys()) if (ex.has(code)) exBad++; }
      console.log(`[점검 4] OVX1 m=0 ↔ FIP1 위성 일간 최대 차이 ${od.toExponential(2)}(같아야 함) | m=2 목표표에 시총 상위 2 포함 ${exBad}건(0이어야 함)`);
      if (!(od < 1e-10)) fails.push("OVX1 m=0 재현 불일치");
      if (exBad) fails.push("OVX1 제외 종목 포함");
      for (const id of Object.keys(specs)) specs[id]();
      console.log(fails.length ? `회차 16 사전 점검 실패: ${fails.join(" / ")}` : `회차 16 사전 점검 통과(새 성과 계산·출력 없음; 재현값만 대조) | ${storageLine()} | 외부 요청 0`);
      if (fails.length) throw new Error("사전 점검 실패");
      return;
    }
    const d13 = d13Of("LV1", cS, Wx), rm = rm1scOf(cS, Wx);
    const rows: [string, { dates: string[]; ret: number[] }][] = [["069500", { dates: h.bhP.dates, ret: h.bhP.ret }], ["DS6", b6.res.run], ["DS13L", d13.base.res.run], ["RM1SC", rm.res.run], ["FIP1C", fipc]];
    for (const id of Object.keys(specs)) rows.push([id, specs[id]().run({ lag: 1 } as never)]);
    console.log(`\n=== [R16-INFO] 정보용(설정: zero=${ZERO_SUSPECT_ON ? 1 : 0}, neutralize=${NEUTRALIZE_ON ? "005930,000660 수익 0" : "없음"}; CAGR % / MDD %) ===\n| 구간 | ${rows.map((r) => r[0]).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map(([, r]) => `${f2(h.st(r, w).cagr)} / ${f2(h.st(r, w).mdd)}`).join(" | ")} |`);
    console.log(`\n${storageLine()} | 외부 요청 0 | 시험 번호 없음`);
    return;
  }
  if (MODE === "r17data") {
    // 회차 17 데이터 점검(집계만, 성과 계산 없음): 중형주군 크기·유동성 분포, 생존 편향(소멸 종목 포함), 재료 신호 계산 가능 비율, 시가 조정·소멸 종목 시가.
    const mes = h.monthEnds.filter((d) => d >= "2011-01-01").map((d) => h.calIdx.get(d) as number);
    const mkt = new Map<string, number>(); { const m = membAt(CAL[mes[mes.length - 1]]); if (m) for (const v of m.values()) mkt.set(v, (mkt.get(v) ?? 0) + 1); }
    console.log(`\n=== [R17-0] 월말 시장 구분 값(마지막 월말) === ${[...mkt].map(([k, v]) => `${k} ${v}`).join(" · ")}`);
    console.log(`\n=== [R17-1] 중형주군 크기(하한 없음)·직전 20행 평균 거래대금 분포(억원, 연도별 월말 평균) ===\n| 연도 | KSP 수 | KSQ 수 | MID p10 | p25 | p50 | ≥5억 % | ≥10억 % | ≥20억 % |\n|---|---|---|---|---|---|---|---|---|`);
    const yr = new Map<string, { ksp: number[]; ksq: number[]; tv: number[] }>();
    for (const c of mes) { const y = CAL[c].slice(0, 4), e = yr.get(y) ?? { ksp: [], ksq: [], tv: [] }; e.ksp.push(midUniv(c, "KSP", 0).list.length); e.ksq.push(midUniv(c, "KSQ", 0).list.length); for (const st of midUniv(c, "MID", 0).list) { const t = tvAvg20(st, c); if (Number.isFinite(t)) e.tv.push(t / 1e8); } yr.set(y, e); }
    for (const [y, e] of [...yr].sort()) { const t = [...e.tv].sort((a, b) => a - b), q = (p: number): number => t[Math.floor(p * (t.length - 1))]; console.log(`| ${y} | ${f2(avg(e.ksp))} | ${f2(avg(e.ksq))} | ${f2(q(0.1))} | ${f2(q(0.25))} | ${f2(q(0.5))} | ${f2((t.filter((x) => x >= 5).length / t.length) * 100)} | ${f2((t.filter((x) => x >= 10).length / t.length) * 100)} | ${f2((t.filter((x) => x >= 20).length / t.length) * 100)} |`); }
    // 생존 편향: 한 번이라도 중형주군에 든 종목 중 가격 자료가 데이터 끝 전에 끝난 종목(소멸)
    const ever = new Set<string>(); for (const c of mes) for (const st of midUniv(c, "MID", 0).list) ever.add(st.code);
    const gone = [...ever].filter((code) => (h.byCode.get(code)?.last ?? "") < h.dataEnd);
    console.log(`\n=== [R17-2] 생존 편향 점검 === 2011~ 월말 중형주군에 한 번이라도 든 종목 ${ever.size}개 중 가격 자료가 ${h.dataEnd} 전에 끝난(소멸) 종목 ${gone.length}개 — 가격 Parquet에 소멸 종목 행이 들어 있다(예: ${gone.slice(0, 8).map((c) => `${c}(~${h.byCode.get(c)?.last})`).join(", ")})`);
    // 재료 신호 계산 가능 비율(중형주군, 하한 없음): r15-selection 단일 신호만(묶음 SBA1·SBF1·SBS1은 K200P 백분위 정의라 제외)
    const sigIds = ["FIP1", "SRT1", "CGO1", "SVD1", "SVX1", "RWM1", "SPC1", "TLN1", "BBK1", "BND1", "TEN1", "IRM1"];
    for (const id of sigIds) await axPrep(r13Hy(id));
    console.log(`\n=== [R17-3] 재료 신호의 중형주군 계산 가능 비율(연도별 %, 각 신호 사전등록 시작일 이후 월말, 기본 파라미터) ===\n| 연도 | ${sigIds.join(" | ")} |\n|---|${sigIds.map(() => "---").join("|")}|`);
    const cov = new Map<string, Map<string, [number, number]>>();
    for (const c of mes) { const y = CAL[c].slice(0, 4), U = midUniv(c, "MID", 0).list; for (const id of sigIds) { const hy = r13Hy(id); if (CAL[c] < hy.startSignal) continue; let ok = 0; for (const st of U) if (Number.isFinite(axScore(hy, st, c, axEff(hy, c, hy.P0)))) ok++; const m2 = cov.get(id) ?? new Map(); const e = m2.get(y) ?? [0, 0]; e[0] += ok; e[1] += U.length; m2.set(y, e); cov.set(id, m2); } }
    for (const y of [...yr.keys()].sort()) console.log(`| ${y} | ${sigIds.map((id) => { const e = cov.get(id)?.get(y); return e ? f2((e[0] / Math.max(1, e[1])) * 100) : "-"; }).join(" | ")} |`);
    // 시가 점검: 조정 이벤트일(원 종가 대비 수정 계수 변화) 전후 수정 시가 연속성, 소멸 종목 마지막 20행 시가
    let evN = 0, evBad = 0, allBad = 0, allN = 0, zeroOpen = 0; const badEx: string[] = [];
    for (const st of h.stocks) {
      for (let i = 1; i < st.dates.length; i++) {
        const fr = st.raw[i] > 0 && st.close[i] > 0 && st.raw[i - 1] > 0 && st.close[i - 1] > 0 ? (st.close[i] / st.raw[i]) / (st.close[i - 1] / st.raw[i - 1]) : 1;
        const gap = st.open[i] > 0 && st.close[i - 1] > 0 ? st.open[i] / st.close[i - 1] - 1 : Number.NaN;
        if (!(st.open[i] > 0)) { zeroOpen++; continue; }
        allN++; if (Math.abs(gap) > 0.31) allBad++;
        if (Math.abs(fr - 1) > 0.02) { evN++; if (!(Math.abs(gap) <= 0.31)) { evBad++; if (badEx.length < 8) badEx.push(`${st.code} ${st.dates[i]} 갭 ${f2(gap * 100)}%`); } }
      }
    }
    const goneAll = h.stocks.filter((st) => st.last < h.dataEnd);
    const goneOpen = goneAll.filter((st) => { const n = st.dates.length; let ok = 0; for (let i = Math.max(0, n - 20); i < n; i++) if (st.open[i] > 0) ok++; return ok >= Math.min(20, n) - 2; }).length;
    console.log(`\n=== [R17-4] 시가 점검 === 전 종목 일 행 ${allN}(시가 0·없음 ${zeroOpen}) 중 |수정 시가 ÷ 전일 수정 종가 − 1| > 31%(제한폭 초과) ${allBad}건 | 분할·병합 등 조정 이벤트일 ${evN}일 중 같은 조건 ${evBad}건(예: ${badEx.join(", ")}) | 소멸 종목 ${goneAll.length}개 중 마지막 20행에 시가가 있는 종목 ${goneOpen}개`);
    // [R17-5] 중형주군 축소 원인: 월말 시장 구분 파일의 종목 수 vs 가격 자료 보유·당일 행 보유
    console.log(`\n=== [R17-5] 월말 시장 구분 파일 범위(연말 월말) ===\n| 월말 | 구분 KOSPI | 구분 KOSDAQ | 가격 종목 있음 K/Q | 당일 행 있음 K/Q | 가격 자료 당일 행 전체(구분 없음 포함) |\n|---|---|---|---|---|---|`);
    const byCode = new Map(h.stocks.map((st) => [st.code, st]));
    for (const c of mes.filter((c, k) => k === mes.length - 1 || CAL[mes[k + 1]].slice(0, 4) !== CAL[c].slice(0, 4))) {
      const d = CAL[c], m = membAt(d), cnt = { K: [0, 0, 0], Q: [0, 0, 0] };
      if (m) for (const [code, mk] of m) { const e = mk === "KOSPI" ? cnt.K : mk === "KOSDAQ" ? cnt.Q : null; if (!e) continue; e[0]++; const st = byCode.get(code); if (st) { e[1]++; if (st.idx.has(d)) e[2]++; } }
      const rows = h.stocks.filter((st) => st.idx.has(d)).length;
      console.log(`| ${d} | ${cnt.K[0]} | ${cnt.Q[0]} | ${cnt.K[1]}/${cnt.Q[1]} | ${cnt.K[2]}/${cnt.Q[2]} | ${rows} |`);
    }
    console.log(`\n${storageLine()} | 연구 DB 쓰기 0 | 외부 요청 0 | 성과 계산 없음`);
    return;
  }
  if (MODE === "r14data") {
    // 회차 14 데이터 점검(집계만, 성과 계산 없음): K200P(PIT) 월말 계산 가능 비율·시작 월말·값 분포, 주 구현 ↔ 독립 재계산 대조.
    const hs = (AX14_IDS as readonly string[]).map((id) => AX14_HYPS[id]);
    for (const hy of hs) await axPrep4(hy);
    const mes = h.monthEnds.filter((d) => d >= "2015-01-01").map((d) => h.calIdx.get(d) as number);
    console.log(`\n=== [R14-1] K200P(PIT) 월말 계산 가능 비율(연도별 %, 기본 파라미터) ===\n| 연도 | 월수 | ${hs.map((x) => x.id).join(" | ")} |\n|---|---|${hs.map(() => "---").join("|")}|`);
    const months: { d: string; n: number; ok: number[]; nz: number[]; uq: number[] }[] = [];
    for (const c of mes) { const rk = rank200(c).list, ok = hs.map(() => 0), nz = hs.map(() => 0), vs = hs.map(() => new Set<number>()); for (const st of rk) hs.forEach((hy, k) => { const x = axScore(hy, st, c, hy.P0); if (Number.isFinite(x)) { ok[k]++; if (x !== 0) nz[k]++; vs[k].add(x); } }); months.push({ d: CAL[c], n: rk.length, ok, nz, uq: vs.map((v) => v.size) }); }
    for (const y of [...new Set(months.map((m) => m.d.slice(0, 4)))].sort()) { const ms = months.filter((m) => m.d.startsWith(y)), n = ms.reduce((u, m) => u + m.n, 0); console.log(`| ${y} | ${ms.length} | ${hs.map((_, k) => f2((ms.reduce((u, m) => u + m.ok[k], 0) / n) * 100)).join(" | ")} |`); }
    console.log(`\n신호값 0이 아닌 비율(계산 가능 중 %): ${hs.map((hy, k) => `${hy.id} ${f2((months.reduce((u, m) => u + m.nz[k], 0) / Math.max(1, months.reduce((u, m) => u + m.ok[k], 0))) * 100)}`).join(" · ")} | 월별 서로 다른 값 수 최소(60% 이상 월): ${hs.map((hy, k) => `${hy.id} ${Math.min(...months.filter((m) => m.ok[k] / m.n >= 0.6).map((m) => m.uq[k]))}`).join(" · ")}`);
    hs.forEach((hy, k) => { let first = "없음", mn = 0; for (let i = 0; i < months.length; i++) if (months.slice(i).every((m) => m.ok[k] / m.n >= 0.6)) { first = months[i].d; mn = Math.min(...months.slice(i).map((m) => m.ok[k])); break; } console.log(`${hy.id} 시작 가능 월말(60% 이상 유지) ${first}(최소 ${mn}종목)`); });
    let chk = 0, bad = 0;
    for (const c of mes.filter((_, i) => i % 7 === 0).slice(-20)) for (const st of rank200(c).list.slice(0, 40)) for (const hy of hs) { const a = axScore(hy, st, c, hy.P0), b = axIndep(hy, st, c, hy.P0); chk++; if (!(Number.isNaN(a) && Number.isNaN(b)) && !(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a)))) { bad++; if (bad <= 12) console.log(`  불일치 ${hy.id} ${st.code} ${CAL[c]}: 주 ${a} 독립 ${b}`); } }
    console.log(`\n주 구현 ↔ 독립 재계산 대조(월말 20개 × 상위 40종목 × 3가설): ${chk}건 중 불일치 ${bad}건`);
    console.log(`\n${storageLine()} | 연구 DB 쓰기 0 | 외부 요청 0 | DART·KRX·KIS 호출 0 | 성과 계산 없음`);
    return;
  }
  if (MODE === "r13data") {
    // 회차 13 데이터 점검(집계만, 성과 계산 없음): 구성 신호 활성(계산 가능 ≥ 60%) 월 비율, 묶음 계산 가능 비율·시작 월말, 주 구현 ↔ 독립 재계산 대조.
    const hs = (AX13_IDS as readonly string[]).map((id) => AX13_HYPS[id]);
    await axPrep(AX13_HYPS.SBA1);
    const comps = R13_COMPS_OF.SBA1, mes = h.monthEnds.filter((d) => d >= "2016-01-01").map((d) => h.calIdx.get(d) as number);
    console.log(`\n=== [R13-1] 구성 신호 활성 월 비율(연도별 %, 활성 = 계산 가능 종목 ≥ K200P × ${R13_ACTIVE_FRAC}) ===\n| 연도 | 월수 | ${comps.join(" | ")} |\n|---|---|${comps.map(() => "---").join("|")}|`);
    const act = new Map<string, boolean[]>();
    for (const id of comps) act.set(id, mes.map((c) => r13PctOf(id, c) !== null));
    for (const y of [...new Set(mes.map((c) => CAL[c].slice(0, 4)))].sort()) { const ix = mes.map((c, i) => (CAL[c].startsWith(y) ? i : -1)).filter((i) => i >= 0); console.log(`| ${y} | ${ix.length} | ${comps.map((id) => f2((ix.filter((i) => (act.get(id) as boolean[])[i]).length / ix.length) * 100)).join(" | ")} |`); }
    for (const hy of hs) { const c0 = h.calIdx.get(hy.startSignal) as number, off = R13_COMPS_OF[hy.id].map((id) => `${id} ${mes.filter((c, i) => c >= c0 && !(act.get(id) as boolean[])[i]).length}`); console.log(`${hy.id} 시작 ${hy.startSignal} 이후 구성 신호 비활성 월 수: ${off.join(" · ")}`); }
    console.log(`\n=== [R13-2] K200P(PIT) 월말 묶음 계산 가능 비율(연도별 %, 기본 파라미터) ===\n| 연도 | 월수 | ${hs.map((x) => x.id).join(" | ")} |\n|---|---|${hs.map(() => "---").join("|")}|`);
    const months: { d: string; n: number; ok: number[] }[] = [];
    for (const c of mes) { const rk = rank200(c).list, ok = hs.map(() => 0); for (const st of rk) hs.forEach((hy, k) => { if (Number.isFinite(axScore(hy, st, c, hy.P0))) ok[k]++; }); months.push({ d: CAL[c], n: rk.length, ok }); }
    for (const y of [...new Set(months.map((m) => m.d.slice(0, 4)))].sort()) { const ms = months.filter((m) => m.d.startsWith(y)), n = ms.reduce((u, m) => u + m.n, 0); console.log(`| ${y} | ${ms.length} | ${hs.map((_, k) => f2((ms.reduce((u, m) => u + m.ok[k], 0) / n) * 100)).join(" | ")} |`); }
    hs.forEach((hy, k) => { let first = "없음", mn = 0; for (let i = 0; i < months.length; i++) if (months.slice(i).every((m) => m.ok[k] / m.n >= 0.6)) { first = months[i].d; mn = Math.min(...months.slice(i).map((m) => m.ok[k])); break; } const after = months.filter((m) => m.d >= hy.startSignal); console.log(`${hy.id} 60% 유지 시작 가능 월말 ${first}(최소 ${mn}종목) | 사전 규칙 시작 ${hy.startSignal} 이후 최소 계산 가능 ${Math.min(...after.map((m) => m.ok[k]))}종목`); });
    let chk = 0, bad = 0;
    for (const c of mes.filter((c) => CAL[c] >= "2018-06-29").filter((_, i) => i % 5 === 0).slice(-20)) for (const st of rank200(c).list.slice(0, 40)) for (const hy of hs) for (const P of [hy.P0, ...hy.nbs.filter(([, ch]) => ch.a !== undefined).map(([, ch]) => ({ ...hy.P0, ...ch }))]) { const a = axScore(hy, st, c, P), b = axIndep(hy, st, c, P); chk++; if (!(Number.isNaN(a) && Number.isNaN(b)) && !(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a)))) { bad++; if (bad <= 10) console.log(`  불일치 ${hy.id} a=${P.a} ${st.code} ${CAL[c]}: 주 ${a} 독립 ${b}`); } }
    console.log(`\n주 구현 ↔ 독립 재계산 대조(점검 준비용, 월말 20개 × 상위 40종목 × 3가설 × 기본·비율 이웃): ${chk}건 중 불일치 ${bad}건`);
    console.log(`\n${storageLine()} | 연구 DB 쓰기 0 | 외부 요청 0 | DART·KRX·KIS 호출 0 | 성과 계산 없음`);
    return;
  }
  if (MODE === "r13info") {
    // 회차 13 정보용(판정에 쓰지 않음, 사용자 지시): 계열 간 일간 상관, 묶음 위성 단독 MDD vs 구성 신호 단독 MDD(같은 시작일로 다시 계산).
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("correct=k200p17 zero=1 필요 — 중단");
    await axPrep(AX13_HYPS.SBA1);
    const st2 = (r: { dates: string[]; ret: number[] }, W: Parameters<typeof h.st>[1]): { cagr: number; mdd: number } => h.st(r, W);
    const corrRun = (x: { dates: string[]; ret: number[] }, y: { dates: string[]; ret: number[] }): number => { const my = new Map(y.dates.map((d, i) => [d, y.ret[i]])), xs: number[] = [], ys: number[] = []; x.dates.forEach((d, i) => { const v = my.get(d); if (v !== undefined) { xs.push(x.ret[i]); ys.push(v); } }); const ax = avg(xs), ay = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - ax) * (ys[i] - ay); sxx += (xs[i] - ax) ** 2; syy += (ys[i] - ay) ** 2; } return sxy / Math.sqrt(sxx * syy); };
    const famRuns: { nm: string; run: { dates: string[]; ret: number[] } }[] = [];
    for (const hy of (AX13_IDS as readonly string[]).map((id) => AX13_HYPS[id])) {
      const def = mkAX(hy, hy.id, hy.P0, []), cB = startOf(def, false), Wx = axWindows(cB), run = runS(def, hy.P0, cB, null, { lag: 1, detail: true }), sb = st2(run, Wx.FULL);
      famRuns.push({ nm: hy.id, run });
      const rows: { id: string; cagr: number; mdd: number }[] = [];
      for (const id of R13_COMPS_OF[hy.id]) { const ch = r13Hy(id), r = runS(mkAX(ch, `${id}-r13`, ch.P0, []), ch.P0, cB, null, { lag: 1, detail: true }), x = st2(r, Wx.FULL); rows.push({ id, cagr: x.cagr, mdd: x.mdd }); }
      const mMean = avg(rows.map((x) => x.mdd)), mMin = Math.min(...rows.map((x) => x.mdd)), mMax = Math.max(...rows.map((x) => x.mdd));
      console.log(`\n=== [R13-I1] ${hy.id} 단독 vs 구성 신호 단독(같은 시작 ${CAL[cB]}, 연속 전체 CAGR % / MDD %) ===\n| 위성 | CAGR | MDD |\n|---|---|---|\n${rows.map((x) => `| ${x.id} | ${f2(x.cagr)} | ${f2(x.mdd)} |`).join("\n")}\n| **${hy.id}(묶음)** | ${f2(sb.cagr)} | ${f2(sb.mdd)} |`);
      console.log(`${hy.id} MDD 감소: 구성 평균 ${f2(mMean)} → ${f2(sb.mdd)}(${sg(sb.mdd - mMean)}%p), 구성 최소 ${f2(mMin)} 대비 ${sg(sb.mdd - mMin)}%p, 구성 최대 ${f2(mMax)} 대비 ${sg(sb.mdd - mMax)}%p`);
    }
    // 계열별 순위 평균 상위 30 단독 위성(정보용 정의: 계열 안 구성 신호 백분위 평균, 순위 보유 ≥ ceil(50% × 활성 수), 높은 순·같으면 시총 큰 순)
    const base = AX13_HYPS.SBA1;
    for (const [fam, ids] of R13_FAMILIES) {
      const order = (c: number, P: AxP): string[] => { const rk = rank200(c), pms = ids.map((id) => r13PctOf(id, c)), e: { code: string; v: number; r: number }[] = []; for (const st of rk.list) { const v = r13Avg(pms, st.code, P.a); if (Number.isFinite(v)) e.push({ code: st.code, v, r: rk.rank.get(st.code) as number }); } return e.sort((x, y) => y.v - x.v || x.r - y.r).map((x) => x.code); };
      const def: Strat<AxP> = { ...mkAX(base, `FAM-${fam}`, base.P0, []), targets: (c, held, P, m) => equalW(pickKeep(order(c, P), held, P.n, P.keepRank), 1 / P.n, m), pool: (c, P) => order(c, P) };
      const cB = startOf(def, false);
      famRuns.push({ nm: `계열:${fam}`, run: runS(def, base.P0, cB, null, { lag: 1, detail: true }) });
    }
    const Wf = axWindows(startOf(mkAX(base, "SBA1-w", base.P0, []), false));
    console.log(`\n=== [R13-I2] 계열 위성·묶음 위성 단독 일간 상관(공통 구간, 정보용) — 연속 CAGR/MDD는 ${Wf.FULL.from}~ ===\n| | ${famRuns.map((x) => x.nm).join(" | ")} |\n|---|${famRuns.map(() => "---").join("|")}|`);
    for (const x of famRuns) console.log(`| ${x.nm} | ${famRuns.map((y) => f2(corrRun(x.run, y.run))).join(" | ")} |`);
    console.log(famRuns.map((x) => `${x.nm} ${f2(st2(x.run, Wf.FULL).cagr)} / ${f2(st2(x.run, Wf.FULL).mdd)}`).join(" · "));
    console.log(`\n${storageLine()} | 연구 DB 쓰기 0 | 외부 요청 0 | DART·KRX·KIS 호출 0 | 시험 번호 없음`);
    return;
  }
  if (MODE === "r13sn") {
    // 정보용(2026-12-09 사용자 결정, §9-4 예외로 기록 — 시험 번호 없음, 판정·포워드 변경 없음): 관문 통과 시험의 위성 신호를 회차 12 점-시점 업종(r12Sec) 안 순위로 바꿔 다시 계산.
    // 업종 안 순위: 원래 순위표(좋은 순)를 업종별로 나눠 업종 안 백분위 1 − i/(k−1)(업종 안 계산 가능 종목 k ≥ 3만), 백분위 높은 순·같으면 시총 큰 순으로 다시 줄 세움. 업종 없음·업종 안 3종목 미만은 제외.
    await axPrep4(AX12_HYPS.IRM1);
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("correct=k200p17 zero=1 필요 — 중단");
    const SN_MIN = 3;
    const snOrder = (c: number, codes: string[]): string[] => {
      const rk = rank200(c), by = new Map<string, string[]>();
      for (const code of codes) { const st = h.byCode.get(code); if (!st) continue; const sec = r12Sec(st, c); if (sec === null) continue; const l = by.get(sec) ?? []; l.push(code); by.set(sec, l); }
      const e: { code: string; p: number; r: number }[] = [];
      for (const l of by.values()) { if (l.length < SN_MIN) continue; l.forEach((code, i) => e.push({ code, p: 1 - i / (l.length - 1), r: rk.rank.get(code) ?? 1e9 })); }
      e.sort((x, y) => y.p - x.p || x.r - y.r);
      return e.map((x) => x.code);
    };
    const maxSecShare = <P,>(def: Strat<P>, c0: number): number => { const pt = pathTgG(def, c0); let s2 = 0; for (const { c, t } of pt) { const m = new Map<string, number>(); for (const [code, w] of t) { const st = h.byCode.get(code); const sec = st ? r12Sec(st, c) ?? "업종 없음" : "업종 없음"; m.set(sec, (m.get(sec) ?? 0) + w); } s2 += Math.max(0, ...m.values()); } return pt.length ? (s2 / pt.length) * 100 : Number.NaN; };
    const corrRun = (x: { dates: string[]; ret: number[] }, y: { dates: string[]; ret: number[] }): number => { const my = new Map(y.dates.map((d, i) => [d, y.ret[i]])), xs: number[] = [], ys: number[] = []; x.dates.forEach((d, i) => { const v = my.get(d); if (v !== undefined) { xs.push(x.ret[i]); ys.push(v); } }); const ax = avg(xs), ay = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - ax) * (ys[i] - ay); sxx += (xs[i] - ax) ** 2; syy += (ys[i] - ay) ** 2; } return sxy / Math.sqrt(sxx * syy); };
    const rows: string[] = [];
    const cs = (r: { dates: string[]; ret: number[] }, W: Parameters<typeof h.st>[1]): string => `${f2(h.st(r, W).cagr)} / ${f2(h.st(r, W).mdd)}`;
    const coreMix = (sat: Parameters<typeof slFromRun>[0], from: string, sigSet: Set<string>): SimRun => combineN([sliceSl(coreOf(2, undefined, 1, {}).sl, from), slFromRun(sat)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run as SimRun;
    for (const id of ["FIP1", "SKW1", "RSB1", "RWM1", "BBK1"]) {
      const hy = r13Hy(id);
      await axPrep(hy);
      const orig = mkAX(hy, id, hy.P0, []), cN = startOf(orig, false), Wx = axWindows(cN), from = Wx.FULL.from, sigSet = new Set(monthEndIdx.filter((c) => c > cN).map((c) => CAL[c]));
      const sn: Strat<AxP> = { ...orig, id: `${id}-SN`, targets: (c, held, P, m) => equalW(pickKeep(snOrder(c, axList(hy, c, P).map((x) => x.code)), held, P.n, P.keepRank), 1 / P.n, m), pool: (c, P) => snOrder(c, axList(hy, c, P).map((x) => x.code)) };
      const o1 = runS(orig, hy.P0, cN, null, { lag: 1, detail: true }), s1 = runS(sn, hy.P0, cN, null, { lag: 1, detail: true });
      const oc = coreMix(o1, from, sigSet), sc = coreMix(s1, from, sigSet);
      rows.push(`| ${id}C | ${CAL[cN]} | ${cs(o1, Wx.FULL)} | ${cs(s1, Wx.FULL)} | ${cs(oc, Wx.FULL)} | ${cs(sc, Wx.FULL)} | ${f2(corrRun(o1, s1))} | ${f2(corrRun(oc, sc))} | ${f2(maxSecShare(orig, cN))} → ${f2(maxSecShare(sn, cN))} |`);
      console.log(`${id} 완료(${CAL[cN]}~)`);
    }
    {
      const cS = startOf(RM1, false), Wx = windowsFor(cS), from = Wx.FULL.from;
      const rmSN: Strat<RmP> = { ...RM1, id: "RM1-SN", targets: (c, held, P, m) => equalW(pickKeep(snOrder(c, rmSorted(c, P).map((x) => x.code)), held, P.n, P.n * P.keepMult), 1 / P.n, m), pool: (c, P) => snOrder(c, rmSorted(c, P).map((x) => x.code)) };
      // RM1SC: 같은 손절 함수(makeStopper)에 업종 안 순위만 넣는다.
      const r0 = rm1scOf(cS, Wx), cFirst = monthEndIdx.find((x) => x >= 253) as number;
      const rmsSN = makeStopper().mk<RmsP>("RM1S-SN", RM1 as unknown as Strat<RmsP>, (c, P) => snOrder(c, rmSorted(c, P).map((x) => x.code)), RM1S_P0, [], { firstC: cFirst });
      const satSN = runS(rmsSN, RM1S_P0, cS, null, { lag: 1, detail: true }), scSN = combineN([sliceSl(coreOf(2, undefined, 1, {}).sl, from), slFromRun(satSN)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, r0.sigSet).run as SimRun;
      rows.push(`| RM1SC | ${CAL[cS]} | ${cs(r0.sat, Wx.FULL)} | ${cs(satSN, Wx.FULL)} | ${cs(r0.res.run, Wx.FULL)} | ${cs(scSN, Wx.FULL)} | ${f2(corrRun(r0.sat, satSN))} | ${f2(corrRun(r0.res.run, scSN))} | ${f2(maxSecShare(RM1 as unknown as Strat<RmP>, cS))} → ${f2(maxSecShare(rmSN, cS))}(RM1 기준) |`);
      // DS13L: 코어 + RM1 + LV1 세 계좌 중 RM1 부분만 업종 안 순위로(LV1은 슬롯 엔진이라 원래대로). 원래 값은 같은 조립으로 다시 만들어 d13Of 결과와 일치하는지 함께 적는다.
      const d = d13Of("LV1", cS, Wx), rmO = runS(RM1, d.rmP0, cS, null, { lag: 1, detail: true }), rmS = runS(rmSN, d.rmP0, cS, null, { lag: 1, detail: true }), lo = d.lowOf(1), cx = d.coreSlOf(1);
      const reO = combineN([cx.sl, slFromRun(rmO), lo.sl], d.W0, CS_MOVE_COST, d.sigSet).run as SimRun, reS = combineN([cx.sl, slFromRun(rmS), lo.sl], d.W0, CS_MOVE_COST, d.sigSet).run as SimRun;
      rows.push(`| DS13L(RM1 부분만) | ${CAL[cS]} | ${cs(rmO, Wx.FULL)} | ${cs(rmS, Wx.FULL)} | ${cs(reO, Wx.FULL)} | ${cs(reS, Wx.FULL)} | ${f2(corrRun(rmO, rmS))} | ${f2(corrRun(reO, reS))} | (RM1과 같음) |`);
      console.log(`DS13L 재조립 확인: d13Of ${cs(d.base.res.run, Wx.FULL)} vs 재조립 ${cs(reO, Wx.FULL)}`);
    }
    console.log(`\n=== [R13-SN] 업종 중립화 재평가(정보용, 시험 아님; 연속 전체 CAGR % / MDD %, 같은 시작일·같은 비용·보정) ===\n| 시험 | 시작 신호일 | 위성 원래 | 위성 업종 안 순위 | 코어 버전 원래 | 코어 버전 업종 안 순위 | 위성 일간 상관 | 코어 일간 상관 | 위성 최대 업종 비중 평균 % 원래 → 업종 안 |\n|---|---|---|---|---|---|---|---|---|`);
    for (const r of rows) console.log(r);
    console.log(`\n${storageLine()} | 연구 DB 쓰기 0 | 외부 요청 0 | DART·KRX·KIS 호출 0 | 시험 번호 없음`);
    return;
  }
  if (MODE === "r12data") {
    // 회차 12 데이터 점검(집계만, 성과 계산 없음): 점-시점 업종 배정 검증(알려진 종목·월간 안정성·상관 분포)과 K200P(PIT) 월말 계산 가능 비율·시작 월말.
    const hs = (AX12_IDS as readonly string[]).map((id) => AX12_HYPS[id]);
    await axPrep4(AX12_HYPS.IRV1);
    const R = axR12 as unknown as R12Data;
    if (!R) throw new Error("회차 12 자료 없음 — 중단");
    const mes = h.monthEnds.filter((d) => d >= "2010-06-01").map((d) => h.calIdx.get(d) as number);
    const secRho = (st: S, c: number): { nm: string; rho: number } | null => { const cl = mxClose(st); return r12SectorAt(R, (k) => { const i = st.idx.get(CAL[k]), j = st.idx.get(CAL[k - 1]); return i !== undefined && j !== undefined && cl[i] > 0 && cl[j] > 0 ? cl[i] / cl[j] - 1 : Number.NaN; }, c); };
    console.log(`\n=== [R12-0] 업종 지수 자료 ===`);
    for (const nm of Object.keys(R12_US_OF_SECTOR)) { const a = R.idx.get(nm); if (!a) { console.log(`${nm}: 자료 없음`); continue; } let f = -1, l = -1, n = 0; for (let k = 0; k < a.length; k++) if (a[k] > 0) { n++; if (f < 0) f = k; l = k; } console.log(`${nm} → ${R12_US_OF_SECTOR[nm]}: ${n}일 ${f >= 0 ? CAL[f] : "-"}~${l >= 0 ? CAL[l] : "-"} (빈 거래일 ${f >= 0 ? l - f + 1 - n : 0})`); }
    for (const [sym, u] of R.us) console.log(`미국 ${sym}: ${u.d.length}일 ${u.d[0]}~${u.d[u.d.length - 1]}`);
    const known = ["005930", "000660", "005380", "000270", "051910", "105560", "055550", "035420", "015760", "017670", "068270", "010950", "005490", "028260", "000810"];
    console.log(`\n=== [R12-1] 알려진 종목의 배정 업종(상관) — 시점별 ===\n| 종목 | ${["2012-06-29", "2016-06-30", "2020-06-30", "2024-06-28", "2026-09-30"].join(" | ")} |\n|---|---|---|---|---|---|`);
    for (const code of known) { const st = h.byCode.get(code); if (!st) { console.log(`| ${code} | 가격 없음 |`); continue; } const cells = ["2012-06-29", "2016-06-30", "2020-06-30", "2024-06-28", "2026-09-30"].map((d) => { const c = h.calIdx.get(d); if (c === undefined) return "달력 없음"; const x = secRho(st, c); return x ? `${x.nm} ${f2(x.rho)}` : "없음"; }); console.log(`| ${code} | ${cells.join(" | ")} |`); }
    console.log(`\n=== [R12-2] K200P(PIT) 배정 통계(연도별): 배정 가능 %, 전월과 같은 업종 %(두 달 모두 배정된 종목 중), 상관 중앙값, 업종 수 ===\n| 연도 | 월수 | 배정 % | 전월 동일 % | 상관 중앙값 | 업종 수(평균) |\n|---|---|---|---|---|---|`);
    const per = new Map<string, { m: number; n: number; ok: number; same: number; both: number; rh: number[]; ns: number }>();
    let prev = new Map<string, string>();
    for (const c of mes) {
      const y = CAL[c].slice(0, 4), e = per.get(y) ?? { m: 0, n: 0, ok: 0, same: 0, both: 0, rh: [], ns: 0 }, cur = new Map<string, string>(), secs = new Set<string>();
      e.m++;
      for (const st of rank200(c).list) { e.n++; const x = secRho(st, c); if (!x) continue; e.ok++; e.rh.push(x.rho); cur.set(st.code, x.nm); secs.add(x.nm); const p0 = prev.get(st.code); if (p0 !== undefined) { e.both++; if (p0 === x.nm) e.same++; } }
      e.ns += secs.size; per.set(y, e); prev = cur;
    }
    for (const [y, e] of [...per].sort()) { const r = [...e.rh].sort((a, b) => a - b); console.log(`| ${y} | ${e.m} | ${f2((e.ok / Math.max(1, e.n)) * 100)} | ${f2((e.same / Math.max(1, e.both)) * 100)} | ${f2(r[r.length >> 1] ?? Number.NaN)} | ${f2(e.ns / e.m)} |`); }
    const cL = mes[mes.length - 1], cnt = new Map<string, number>();
    for (const st of rank200(cL).list) { const nm = r12Sec(st, cL); if (nm !== null) cnt.set(nm, (cnt.get(nm) ?? 0) + 1); }
    console.log(`\n마지막 월말 ${CAL[cL]} 업종별 K200P 종목 수: ${[...cnt].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(" · ")}`);
    console.log(`\n=== [R12-3] K200P(PIT) 월말 계산 가능 비율(연도별 %, 기본 파라미터) ===\n| 연도 | 월수 | ${hs.map((x) => x.id).join(" | ")} |\n|---|---|${hs.map(() => "---").join("|")}|`);
    const months: { d: string; n: number; ok: number[]; uniq: number[] }[] = [];
    for (const c of mes) {
      const rk = rank200(c).list, ok = hs.map(() => 0), vals = hs.map(() => new Set<number>());
      for (const st of rk) hs.forEach((hy, k) => { const x = axScore(hy, st, c, axEff(hy, c, hy.P0)); if (Number.isFinite(x)) { ok[k]++; vals[k].add(x); } });
      months.push({ d: CAL[c], n: rk.length, ok, uniq: vals.map((v) => v.size) });
    }
    for (const y of [...new Set(months.map((m) => m.d.slice(0, 4)))].sort()) { const ms = months.filter((m) => m.d.startsWith(y)), n = ms.reduce((a, m) => a + m.n, 0); console.log(`| ${y} | ${ms.length} | ${hs.map((_, k) => f2((ms.reduce((a, m) => a + m.ok[k], 0) / n) * 100)).join(" | ")} |`); }
    console.log(`\n월별 서로 다른 신호값 수 최소(동점 → 시총 순 영향): ${hs.map((hy, k) => `${hy.id} ${Math.min(...months.filter((m) => m.ok[k] / m.n >= 0.6).map((m) => m.uniq[k]))}`).join(" · ")}`);
    hs.forEach((hy, k) => { let first = "없음", mn = 0; for (let i = 0; i < months.length; i++) if (months.slice(i).every((m) => m.ok[k] / m.n >= 0.6)) { first = months[i].d; mn = Math.min(...months.slice(i).map((m) => m.ok[k])); break; } console.log(`${hy.id} 시작 가능 월말(60% 이상 유지) ${first}(최소 ${mn}종목)`); });
    let chk = 0, bad = 0;
    for (const c of mes.filter((_, i) => i % 9 === 0).slice(-20)) for (const st of rank200(c).list.slice(0, 40)) for (const hy of hs) { const a = axScore(hy, st, c, hy.P0), b = axIndep(hy, st, c, hy.P0); chk++; if (!(Number.isNaN(a) && Number.isNaN(b)) && !(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a)))) { bad++; if (bad <= 10) console.log(`  불일치 ${hy.id} ${st.code} ${CAL[c]}: 주 ${a} 독립 ${b}`); } }
    console.log(`\n주 구현 ↔ 독립 재계산 대조(점검 준비용, 월말 20개 × 상위 40종목 × 3가설): ${chk}건 중 불일치 ${bad}건`);
    console.log(`\n${storageLine()} | 연구 DB 쓰기 0 | 외부 요청 0 | DART·KRX·KIS 호출 0 | 성과 계산 없음`);
    return;
  }
  if (MODE === "r11data") {
    // 회차 11 시작일 점검(집계만, 성과 계산 없음): DART 수집본으로 BBK1·HIR1·MSC1 기본 파라미터 신호를 K200P(PIT) 월말에 계산할 수 있는 비율, 60% 유지 시작 월말, 자기주식 YTD 가정 점검.
    const hs = (AX11_IDS as readonly string[]).map((id) => AX11_HYPS[id]);
    await axPrep4(hs[0]);
    const mes11 = h.monthEnds.filter((d) => d >= "2016-01-01").map((d) => h.calIdx.get(d) as number);
    console.log(`\n=== [R11-1] K200P(PIT) 월말 계산 가능 비율(연도별 %, 기본 파라미터 maxAge ${hs[0].P0.a}) ===\n| 연도 | 월수 | ${hs.map((x) => x.id).join(" | ")} |\n|---|---|${hs.map(() => "---").join("|")}|`);
    const months: { d: string; n: number; ok: number[]; nz: number[] }[] = [];
    for (const c of mes11) {
      const rk = rank200(c).list, ok = hs.map(() => 0), nz = hs.map(() => 0);
      for (const st of rk) hs.forEach((hy, k) => { const x = axScore(hy, st, c, hy.P0); if (Number.isFinite(x)) { ok[k]++; if (x !== 0) nz[k]++; } });
      months.push({ d: CAL[c], n: rk.length, ok, nz });
    }
    for (const y of [...new Set(months.map((m) => m.d.slice(0, 4)))].sort()) { const ms = months.filter((m) => m.d.startsWith(y)), n = ms.reduce((a, m) => a + m.n, 0); console.log(`| ${y} | ${ms.length} | ${hs.map((_, k) => f2((ms.reduce((a, m) => a + m.ok[k], 0) / n) * 100)).join(" | ")} |`); }
    console.log(`\n신호값 0이 아닌 비율(계산 가능 중 %, 동점 → 시총 순 영향): ${hs.map((hy, k) => `${hy.id} ${f2((months.reduce((a, m) => a + m.nz[k], 0) / Math.max(1, months.reduce((a, m) => a + m.ok[k], 0))) * 100)}`).join(" · ")} | 월별 0 아닌 종목 수 최소: ${hs.map((hy, k) => `${hy.id} ${Math.min(...months.filter((m) => m.ok[k] / m.n >= 0.6).map((m) => m.nz[k]))}`).join(" · ")}`);
    hs.forEach((hy, k) => { let first = "없음", mn = 0; for (let i = 0; i < months.length; i++) if (months.slice(i).every((m) => m.ok[k] / m.n >= 0.6)) { first = months[i].d; mn = Math.min(...months.slice(i).map((m) => m.ok[k])); break; } console.log(`${hy.id} 시작 가능 월말(60% 이상 유지) ${first}(최소 ${mn}종목)`); });
    console.log(`\n${storageLine()} | 연구 DB 쓰기 0 | 외부 요청 0 | DART·KRX·KIS 호출 0 | 성과 계산 없음`);
    return;
  }
  if (MODE === "axdata") {
    // 회차 3 재무 데이터 확인(집계만, 수익·신호 성과 계산 없음): docs/research/r3-fin-data-check.md. R fin.parquet의 매출액(rev_*)·자산총계(assets_c) 확보율과 K200P(PIT) 월말 계산 가능 비율.
    await loadEqTables();
    const { fin } = await loadRoeReps();
    const isoD = (d: unknown): string => { const x = String(d ?? ""); return /^\d{8}$/.test(x) ? `${x.slice(0, 4)}-${x.slice(4, 6)}-${x.slice(6)}` : x.slice(0, 10); };
    const nn = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
    console.log(`\n=== [A0] R fin.parquet 구성 ===\n${fin.length}행, 열 ${Object.keys(fin[0]).join(",")}`);
    const yrs = [...new Set(fin.map((r) => String(r.bsns_year)))].sort();
    console.log(`사업연도 범위 ${yrs[0]}~${yrs[yrs.length - 1]} | 접수일 범위 ${fin.map((r) => isoD(r.rcept_dt)).filter((x) => x).sort()[0]}~${fin.map((r) => isoD(r.rcept_dt)).sort().pop()}`);
    console.log(`\n=== [A1] 사업연도 × 보고서 종류별 값 확보율(%, 그 보고서 종류 안 행 기준; 매출 당기 rev_c · 매출 누적 rev_a · 매출 전기 rev_p · 매출 전기누적 rev_pa · 자산총계 assets_c) ===\n| 사업연도 | 보고서 | 행 | rev_c | rev_a | rev_p | rev_pa | assets_c |\n|---|---|---|---|---|---|---|---|`);
    for (const y of yrs) for (const rc of ["11013", "11012", "11014", "11011"]) {
      const rows = fin.filter((r) => String(r.bsns_year) === y && String(r.reprt_code) === rc);
      if (!rows.length) continue;
      const pc = (k: string): string => f2((rows.filter((r) => nn(r[k]) !== null).length / rows.length) * 100);
      console.log(`| ${y} | ${rc} | ${rows.length} | ${pc("rev_c")} | ${pc("rev_a")} | ${pc("rev_p")} | ${pc("rev_pa")} | ${pc("assets_c")} |`);
    }
    const ordOf: Record<string, number> = { "11013": 1, "11012": 2, "11014": 3, "11011": 4 };
    const byCode = new Map<string, FinRp[]>();
    for (const r of fin) {
      const rc = String(r.reprt_code), add = rc === "11012" || rc === "11014";
      const x: FinRp = { fs: String(r.fs_div), y: Number(r.bsns_year), ord: ordOf[rc] ?? 0, rcept: isoD(r.rcept_dt), rev: nn(add ? r.rev_a : r.rev_c), revPrev: nn(add ? r.rev_pa : r.rev_p), oi: nn(add ? r.oi_a : r.oi_c), oiPrev: nn(add ? r.oi_pa : r.oi_p), assets: nn(r.assets_c), liab: nn(r.liab_c) };
      const k = String(r.stock_code);
      (byCode.get(k) ?? byCode.set(k, []).get(k) as FinRp[]).push(x);
    }
    const MAXAGE = 400;
    const metrics: [string, (code: string, d: string, mc: number) => number | null][] = [
      ["SGR", (code, d) => sgrAt(byCode.get(code) ?? [], d, MAXAGE)], ["AGR", (code, d) => agrAt(byCode.get(code) ?? [], d, MAXAGE)], ["LEV", (code, d) => levAt(byCode.get(code) ?? [], d, MAXAGE)],
      ["OPM", (code, d) => opmAt(byCode.get(code) ?? [], d, MAXAGE)], ["ATO", (code, d) => atoAt(byCode.get(code) ?? [], d, MAXAGE)], ["SP", (code, d, mc) => spAt(byCode.get(code) ?? [], d, MAXAGE, mc)],
    ];
    const mes = monthEndIdx.filter((c) => CAL[c] >= "2011-01-31");
    const months: { d: string; n: number; ok: number[] }[] = [];
    for (const c of mes) {
      const d = CAL[c], rk = rank200(c).list, ok = metrics.map(() => 0);
      for (const s2 of rk) { const i2 = s2.idx.get(d), mc = i2 === undefined ? 0 : s2.mcapRow[i2] * 1e8; metrics.forEach(([, f], k) => { if (f(s2.code, d, mc) !== null) ok[k]++; }); }
      months.push({ d, n: rk.length, ok });
    }
    console.log(`\n=== [A2] K200P(PIT) 월말 계산 가능 비율(연도별 월말 평균 %, 신호일 이전 접수·${MAXAGE}일 이내 보고서만; lib/autoRound3Fin.ts) ===\n| 연도 | 월수 | ${metrics.map(([n]) => n).join(" | ")} |\n|---|---|${metrics.map(() => "---").join("|")}|`);
    for (const y of [...new Set(months.map((m) => m.d.slice(0, 4)))].sort()) { const ms = months.filter((m) => m.d.startsWith(y)); console.log(`| ${y} | ${ms.length} | ${metrics.map((_, k) => f2((ms.reduce((a, m) => a + m.ok[k], 0) / ms.reduce((a, m) => a + m.n, 0)) * 100)).join(" | ")} |`); }
    console.log(`\n=== [A3] 시작 가능 월말(계산 가능 비율 60% 이상이 처음 되고 이후 계속 유지되는 첫 월말) · 그 뒤 월별 최소 계산 가능 종목 수 ===`);
    metrics.forEach(([nm], k) => {
      let first = "없음", mn = 0;
      for (let i = 0; i < months.length; i++) if (months.slice(i).every((m) => m.ok[k] / m.n >= 0.6)) { first = months[i].d; mn = Math.min(...months.slice(i).map((m) => m.ok[k])); break; }
      console.log(`${nm} ${first}(최소 ${mn}종목)`);
    });
    // 회차 7 DPG1 시작일 점검(집계만, 성과 계산 없음): 배당 수집본(research/dividend/dividend.parquet)에서 보통주 주당 배당금(당기)·전기가 모두 > 0인 K200P(PIT) 월말 비율.
    await loadDiv();
    const dpgMonths: { d: string; n: number; ok: number }[] = [];
    for (const c of mes) {
      const d = CAL[c], rk = rank200(c).list; let ok = 0;
      for (const s2 of rk) { const r = divAt(s2.code, d, 400); if (r.why === "ok" && r.dps !== undefined && r.dps > 0 && r.d1 !== undefined && r.d1 !== null && r.d1 > 0) ok++; }
      dpgMonths.push({ d, n: rk.length, ok });
    }
    console.log(`\n=== [A4] DPG1 K200P(PIT) 월말 계산 가능 비율(연도별 월말 평균 %, 접수일 < 신호일·400일 이내 보고서, 당기·전기 보통주 주당 배당금 모두 > 0) ===\n| 연도 | 월수 | DPG |\n|---|---|---|`);
    for (const y of [...new Set(dpgMonths.map((m) => m.d.slice(0, 4)))].sort()) { const ms = dpgMonths.filter((m) => m.d.startsWith(y)); console.log(`| ${y} | ${ms.length} | ${f2((ms.reduce((a, m) => a + m.ok, 0) / ms.reduce((a, m) => a + m.n, 0)) * 100)} |`); }
    { let first = "없음", mn = 0; for (let i = 0; i < dpgMonths.length; i++) if (dpgMonths.slice(i).every((m) => m.ok / m.n >= 0.6)) { first = dpgMonths[i].d; mn = Math.min(...dpgMonths.slice(i).map((m) => m.ok)); break; } console.log(`DPG1 시작 가능 월말(60% 이상 유지) ${first}(최소 ${mn}종목)`); const low = dpgMonths.filter((m) => m.d >= "2016-01-01" && m.ok / m.n < 0.6); console.log(`  2016-01 이후 60% 미만인 월 ${low.length}개: ${low.slice(0, 30).map((m) => `${m.d.slice(0, 7)}(${f2((m.ok / m.n) * 100)})`).join(", ")}`); }
    console.log(`\n${storageLine()} | 연구 DB 쓰기 0 | 외부 요청 0 | DART·KRX·KIS 호출 0`);
    return;
  }
  if (MODE === "qdata") {
    // 재무 품질(ROE) 데이터 확인(집계만, 수익·신호 계산 없음): docs/research/quality-data-check.md. 연구 R fin.parquet(2015~)과 2011~2015 백필(fin_pre2016.parquet)의 당기순이익·자본총계 확보율.
    await loadEqTables();
    const { fin, pre, repsR, repsPre } = await loadRoeReps();
    const isoD = (d: unknown): string => { const x = String(d ?? ""); return /^\d{8}$/.test(x) ? `${x.slice(0, 4)}-${x.slice(4, 6)}-${x.slice(6)}` : x.slice(0, 10); };
    const reps: FinRep[] = [...repsR, ...repsPre];
    const useBoth = process.env.Q_PRE !== "0";
    console.log(`\n=== [Q0] 재무 자료 구성 ===\nR fin.parquet(2015~): ${fin.length}행, 열 ${Object.keys(fin[0]).join(",")}`);
    console.log(`2011~2015 백필 fin_pre2016.parquet: ${pre.length}행, 열 ${Object.keys(pre[0]).join(",")} → **당기순이익 열 ${Object.keys(pre[0]).some((k) => /^ni|net/i.test(k)) ? "있음" : "없음(자본총계·지배주주지분만 수집)"}**`);
    const cnt = (f: (r: FinRep) => boolean): number => repsR.filter(f).length;
    console.log(`R fin 보고서 종류: ${["11013", "11012", "11014", "11011"].map((rc) => `${rc} ${cnt((r) => r.rc === rc)}`).join(" · ")} | 연결 ${cnt((r) => r.fs === "CFS")} · 별도 ${cnt((r) => r.fs === "OFS")} | 상태 orig ${cnt((r) => r.status === "orig")} · 정정 ${cnt((r) => r.status !== "orig")} | 사업연도 ${[...new Set(reps.map((r) => r.year))].sort().join(",")}`);
    console.log(`백필 보고서 종류(kind): ${[...pre.reduce((m2, r) => m2.set(String(r.kind), (m2.get(String(r.kind)) ?? 0) + 1), new Map<string, number>()).entries()].map(([k, v]) => `${k} ${v}`).join(" · ")} | 백필 기준일 범위 ${pre.map((r) => isoD(r.rcept_dt)).sort()[0]}~${pre.map((r) => isoD(r.rcept_dt)).sort().pop()}`);
    // 누적치 확인: 반기·3분기의 당기누적(ni_a)이 (당기 3개월 + 직전 분기 누적)과 일치하는가
    {
      const byK = new Map<string, FinRep>();
      for (const r of repsR) byK.set(`${r.code}|${r.year}|${r.rc}|${r.fs}`, r);
      let nQ2 = 0, okQ2 = 0, nQ3 = 0, okQ3 = 0, nA = 0, nC = 0, q1same = 0, nQ1 = 0;
      for (const r of repsR) {
        if (r.rc === "11012" && r.niA !== null && r.niC !== null) { const q1 = byK.get(`${r.code}|${r.year}|11013|${r.fs}`); if (q1 && q1.niC !== null) { nQ2++; if (Math.abs(r.niA - (r.niC + q1.niC)) <= 1e-6 * Math.max(Math.abs(r.niA), 1)) okQ2++; } if (r.niA !== r.niC) nA++; nC++; }
        if (r.rc === "11014" && r.niA !== null && r.niC !== null) { const q2 = byK.get(`${r.code}|${r.year}|11012|${r.fs}`); if (q2 && q2.niA !== null) { nQ3++; if (Math.abs(r.niA - (q2.niA + r.niC)) <= 1e-6 * Math.max(Math.abs(r.niA), 1)) okQ3++; } if (r.niA !== r.niC) nA++; nC++; }
        if (r.rc === "11013" && r.niA !== null && r.niC !== null) { nQ1++; if (r.niA === r.niC) q1same++; }
      }
      const have = (rc: string, f: (r: FinRep) => number | null): string => `${f2((repsR.filter((r) => r.rc === rc && f(r) !== null).length / Math.max(cnt((r) => r.rc === rc), 1)) * 100)}%`;
      console.log(`\n=== [Q1] 분기 보고서 누적치 확인 ===`);
      console.log(`반기(11012): 당기누적 ≠ 당기(3개월)인 비율 ${f2((nA / Math.max(nC, 1)) * 100)}%(반기·3분기 합산 ${nC}건) | 반기 누적 = 당기 + 1분기 당기: ${okQ2}/${nQ2} 일치 | 3분기(11014) 누적 = 당기 + 반기 누적: ${okQ3}/${nQ3} 일치 | 1분기(11013) 당기 = 당기누적: ${q1same}/${nQ1}`);
      console.log(`값 확보율(그 보고서 종류 안): 당기순이익 당기 ni_c — 1분기 ${have("11013", (r) => r.niC)} 반기 ${have("11012", (r) => r.niC)} 3분기 ${have("11014", (r) => r.niC)} 사업 ${have("11011", (r) => r.niC)} | 당기누적 ni_a — 반기 ${have("11012", (r) => r.niA)} 3분기 ${have("11014", (r) => r.niA)} | 전기 ni_p — 1분기 ${have("11013", (r) => r.niP)} 사업 ${have("11011", (r) => r.niP)} | 전기누적 ni_pa — 반기 ${have("11012", (r) => r.niPA)} 3분기 ${have("11014", (r) => r.niPA)} | 자본총계 eq_c — 전체 ${f2((repsR.filter((r) => r.eqC !== null).length / repsR.length) * 100)}%`);
    }
    // 월말 커버리지(BS1 적격 종목 기준 종목 수): 자본(PBR 가능) · 당기순이익 TTM 계산 가능 · ROE 대상(자본>0 ∧ TTM>0)
    const idx = makeRoeIndex(useBoth ? reps : repsR), cV0 = monthEndIdx.find((c) => CAL[c] >= "2011-05-31") as number, mes = monthEndIdx.filter((c) => c >= cV0);
    const per = new Map<string, { n: number; el: number; pbr: number; ttm: number; roe: number; why: Map<RoeWhy, number> }>(), monthly: string[] = [];
    let firstOk = "";
    const covByMonth: { d: string; c: number }[] = [];
    for (const c of mes) {
      const d = CAL[c], el = bsElig(c, B5_BS_P0), w = new Map<RoeWhy, number>();
      let pbrN = 0, ttmN = 0, roeN = 0;
      for (const code of el) {
        const s = h.byCode.get(code) as S;
        if (pbrAt(c, s, 400).why === "ok") pbrN++;
        const r = idx.roeAt(code, d, 400);
        w.set(r.why, (w.get(r.why) ?? 0) + 1);
        if (r.why === "ok" || r.why === "ttm_nonpos" || r.why === "eq_nonpos") { if (r.ttm !== undefined) ttmN++; }
        if (r.why === "ok") roeN++;
      }
      const y = d.slice(0, 4), e = per.get(y) ?? { n: 0, el: 0, pbr: 0, ttm: 0, roe: 0, why: new Map<RoeWhy, number>() };
      e.n++; e.el += el.length; e.pbr += pbrN; e.ttm += ttmN; e.roe += roeN; for (const [k, v] of w) e.why.set(k, (e.why.get(k) ?? 0) + v);
      per.set(y, e);
      covByMonth.push({ d, c: ttmN / Math.max(el.length, 1) });
      if (y >= "2016" && y <= "2017") monthly.push(`${d} 적격 ${el.length} 자본 ${f2((pbrN / el.length) * 100)}% TTM 가능 ${f2((ttmN / el.length) * 100)}% ROE 대상 ${f2((roeN / el.length) * 100)}%`);
    }
    for (let i = 0; i < covByMonth.length; i++) if (covByMonth.slice(i).every((x) => x.c >= 0.6)) { firstOk = covByMonth[i].d; break; }
    console.log(`\n=== [Q2] 월말 커버리지(BS1 적격 종목 수 기준, 연도별 월말 평균 %): 자본총계(PBR 가능) · 당기순이익 TTM 계산 가능(자본·TTM 부호 무관) · ROE 대상(자본 > 0 ∧ TTM > 0) ===\n| 연도 | 월수 | 월평균 적격 종목 | 자본 확보 % | TTM 계산 가능 % | ROE 대상 % | 제외 사유 %(보고서 없음 / 경과 400일 초과 / 직전 사업보고서 없음 / 순이익 값 없음 / 자본 값 없음 / 자본 ≤ 0 / TTM ≤ 0) |\n|---|---|---|---|---|---|---|`);
    for (const [y, e] of [...per.entries()].sort()) {
      const w = (k: RoeWhy): string => f2(((e.why.get(k) ?? 0) / Math.max(e.el, 1)) * 100);
      console.log(`| ${y} | ${e.n} | ${f2(e.el / e.n)} | ${f2((e.pbr / e.el) * 100)} | ${f2((e.ttm / e.el) * 100)} | ${f2((e.roe / e.el) * 100)} | ${w("no_report")} / ${w("stale")} / ${w("no_annual")} / ${w("null_ni")} / ${w("null_eq")} / ${w("eq_nonpos")} / ${w("ttm_nonpos")} |`);
    }
    console.log(`\n2016~2017 월별: ${monthly.join(" | ")}`);
    const at0 = covByMonth[0];
    console.log(`\n=== [Q3] 중단 조건 판정(TTM 계산 가능 종목이 월말 종목 수의 60% 미만이면 시험하지 않는다) ===\n사전 시작일 ${at0.d} 월말 TTM 계산 가능 ${f2(at0.c * 100)}% (< 60%) | 60% 이상이 처음 되고 이후 계속 유지되는 첫 월말: ${firstOk || "없음"} | 2011~2015 월말 중 60% 이상인 달 ${covByMonth.filter((x) => x.d < "2016-01-01" && x.c >= 0.6).length}/${covByMonth.filter((x) => x.d < "2016-01-01").length}개`);
    const nPre = pre.length, nPreKind = pre.reduce((m2, r) => m2.set(String(r.kind), (m2.get(String(r.kind)) ?? 0) + 1), new Map<string, number>());
    console.log(`\n=== [Q4] 필요한 수집(보고만) ===\n백필 보고서 ${nPre}건(자본 있음 ${pre.filter((r) => typeof r.eq_total === "number").length}건) 종류별 ${[...nPreKind.entries()].map(([k, v]) => `${k} ${v}`).join(" · ")}. 당기순이익은 수집하지 않았으므로 2011~2015 TTM 계산에는 같은 보고서(XBRL 재무제표)에서 당기순이익·분기·반기 당기누적·전년 같은 기간 값을 다시 파싱해야 한다(원문은 저장하지 않았다).`);
    console.log(`\n${storageLine()} | 연구 DB 쓰기 0 | 외부 요청 0 | DART·KIS 호출 0`);
    return;
  }
  if (MODE === "mininsp2") {
    await intradayStats(h, label);
    console.log(`\n${storageLine()} | 연구 DB 쓰기 0 | 외부 요청 0 | DART·KIS 호출 0`);
    return;
  }
  if (MODE === "mininsp") {
    // 분봉 데이터 점검 1단계(집계만, 수익·신호·성과 계산 없음). docs/research/intraday-design.md 1절.
    await intradayInspect(h, label, { dates: h.bhP.dates, ret: h.bhP.ret });
    console.log(`\n${storageLine()} | 연구 DB 쓰기 0 | 외부 요청 0 | DART·KIS 호출 0`);
    return;
  }
  if (MODE === "v3pre") {
    // 저PBR 대형주 사전 점검(성과 미계산): DS6 재현(위 줄), PBR 독립 재계산, K200P(PIT)·유니버스 독립 재계산, VL1 구조, VL1C 날짜 축, 후보 수, 정보용 항목 목록.
    await loadEqTables();
    requireStart();
    if (V_START !== V2_START) throw new Error(`V_START=${V_START}이 사전등록 시작일 ${V2_START}과 다르다 — 중단`);
    const fails: string[] = [];
    const rngV = mulberry32(20261122);
    const vl1 = mkVL("VL1", VL1_P0, VL1_NB), cV = startOf(vl1, false), Wd = windowsV(cV), days = monthEndIdx.filter((x) => x >= cStartV);
    let nChk = 0;
    for (let t = 0; t < 40; t++) {
      const c = days[Math.floor(rngV() * days.length)], el = bsElig(c, B5_BS_P0);
      if (!el.length) continue;
      const code = el[Math.floor(rngV() * el.length)], s = h.byCode.get(code) as S, d = CAL[c], i = s.idx.get(d) as number;
      let best: EqRec | undefined;
      for (const e of eqBy.get(code) ?? []) if (e.rcept < d && (!best || e.rcept > best.rcept || (e.rcept === best.rcept && e.cfs))) best = e;
      const x = pbrAt(c, s, VB1_P0.maxAge);
      const exp = !best ? Number.NaN : dayDiffV(best.rcept, d) > VB1_P0.maxAge || !(best.eq > 0) ? Number.NaN : (s.mcapRow[i] * 1e8) / best.eq;
      nChk++;
      if (!(Number.isNaN(exp) && Number.isNaN(x.pbr)) && !(Math.abs(exp - x.pbr) <= 1e-9 * Math.abs(exp))) fails.push(`PBR 불일치 ${code} ${d}: 모듈 ${x.pbr} 독립 ${exp}`);
      if (best && best.rcept >= d) fails.push(`미래 접수일 사용 ${code} ${d}`);
    }
    console.log(`[점검 1] PBR 독립 재계산 ${nChk}건 일치 확인(접수일 < 신호일 규칙 포함)`);
    // K200P(PIT)·유니버스 독립 재계산: 모든 종목을 직접 훑어 코스피 시총 상위 200을 만들고 VL1·시총 상위 300 후보 정렬을 따로 만들어 대조
    {
      let nU = 0;
      for (let t = 0; t < 30; t++) {
        const c = days[Math.floor(rngV() * days.length)], d = CAL[c], m = membAt(d);
        const e: { code: string; mc: number }[] = [];
        if (m) for (const s of h.stocks) { const i = s.idx.get(d); if (i === undefined || excluded.has(s.code) || m.get(s.code) !== "KOSPI") continue; e.push({ code: s.code, mc: s.mcapRow[i] }); }
        e.sort((a, b) => b.mc - a.mc || (a.code < b.code ? -1 : 1));
        const k = new Set(e.slice(0, 200).map((x) => x.code)), mod = rank200(c).list.map((s) => s.code);
        if (mod.length !== Math.min(200, e.length) || mod.some((code, j) => code !== e[j].code)) fails.push(`K200P(PIT) 불일치 ${d}`);
        const el = bsElig(c, B5_BS_P0), pb = (code: string): number => pbrAt(c, h.byCode.get(code) as S, VB1_P0.maxAge).pbr;
        const brute = el.filter((code) => k.has(code) && Number.isFinite(pb(code))).sort((a, b) => pb(a) - pb(b) || (a < b ? -1 : 1));
        const got = vlSorted(c, VL1_P0);
        if (brute.length !== got.length || brute.some((code, j) => code !== got[j])) fails.push(`VL1 후보 불일치 ${d}: 모듈 ${got.length} 독립 ${brute.length}`);
        const top = [...el].map((code) => ({ code, mc: (h.byCode.get(code) as S).mcapRow[(h.byCode.get(code) as S).idx.get(d) as number] })).sort((a, b) => b.mc - a.mc || (a.code < b.code ? -1 : 1)).slice(0, V3_TOP_N).map((x) => x.code);
        const topSet = new Set(top), brute3 = [...topSet].filter((code) => Number.isFinite(pb(code))).sort((a, b) => pb(a) - pb(b) || (a < b ? -1 : 1)), got3 = vlSorted(c, { ...VL1_P0, univ: "top300" });
        if (brute3.length !== got3.length || brute3.some((code, j) => code !== got3[j])) fails.push(`시총 상위 ${V3_TOP_N} 후보 불일치 ${d}`);
        nU++;
      }
      console.log(`[점검 2] K200P(PIT)·VL1 후보·시총 상위 ${V3_TOP_N} 후보 독립 재계산(전 종목 직접 훑기) ${nU}개 월말 일치 확인`);
    }
    // VL1 구조·후보 수
    {
      const cS = startOf(vl1, false);
      if (cS !== cV) fails.push("VL1 첫 신호일 불일치");
      const run = runS(vl1, VL1_P0, cS, null, { lag: 1, detail: true });
      const hmax = Math.max(...run.nPos.map((x, k) => x - (run.nDefer[k] ?? 0)));
      const cnt = vl1.signalDays.filter((x) => x >= cS).map((c) => vlSorted(c, VL1_P0).length);
      console.log(`[점검 3] VL1: 첫 신호일 ${CAL[cS]}, 수익률 집계 ${Wd.FULL.from}~${h.dataEnd}, 구간 ${Wd.NW.map(([nm]) => nm).join(" / ")} | 보유 종목 수 최대(순연 제외) ${hmax} (목표 ${VL1_P0.n}) | 진입 ${run.entryCs.length}건 | 신호일 ${cnt.length}개, 후보 수 최소 ${Math.min(...cnt)} 평균 ${f2(avg(cnt))} 최대 ${Math.max(...cnt)}, 후보 ${VL1_P0.n}개 미만인 월 ${cnt.filter((x) => x < VL1_P0.n).length}개`);
      if (hmax > VL1_P0.n) fails.push(`VL1 보유 종목 수 ${hmax} > ${VL1_P0.n}`);
      if (run.entryCs[0] !== undefined && run.entryCs[0] !== cS + 1) fails.push(`VL1 첫 체결일 ${CAL[run.entryCs[0]]} ≠ ${CAL[cS + 1]}`);
      const inK = run.trades.concat(run.open).every((t) => { const s = h.byCode.get(t.code) as S; return rank200(Math.max(t.entryC - 1, 0)).rank.has(t.code) || !s; });
      if (!inK) fails.push("VL1 진입 종목이 진입 신호일 K200P(PIT)가 아니다");
      const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, Wd.FULL.from), sat = slFromRun(run);
      console.log(`[점검 4] VL1C: 코어 ${coreFull.dates[0]}~${coreFull.dates[coreFull.dates.length - 1]}(${coreFull.dates.length}일) · 위성 ${sat.dates[0]}~${sat.dates[sat.dates.length - 1]}(${sat.dates.length}일) 날짜 축 ${coreFull.dates.length === sat.dates.length && coreFull.dates.every((x, k) => x === sat.dates[k]) ? "일치" : "불일치"}`);
      if (coreFull.dates.length !== sat.dates.length || coreFull.dates.some((x, k) => x !== sat.dates[k])) fails.push("VL1C 날짜 축");
    }
    console.log(`의심 종목-일 0% 처리(ZERO_SUSPECT): ${ZERO_SUSPECT_ON ? `적용 ${suspectLog.length}건` : "미적용"}`);
    console.log(`\n정보용 항목 구현 목록(시험 출력에서 이 머리표로 대조): [J1] VB1 MDD 구간 시총 3분위 손익 분해 · [J2] 일간 수익률 상관계수 · [J3] 평균 PBR · [J4] 삼성전자·SK하이닉스 보유·평균 비중 · [J5] 하루 지연(C) 줄 · [J6] 후보 수·30개 미만 월 · [J7] 처리 없음 비교(v3info) · [J8] 누적 시험·우연 통과 기대(요약) + [R3] 연도별 DS13L 대비 · [R5] 나란히 비교 표`);
    if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.join("\n")}`); throw new Error("저PBR 대형주 사전 점검 실패 — 시험을 시작하지 않고 중단해 보고한다"); }
    console.log(`\n저PBR 대형주 사전 점검 통과(성과는 계산·출력하지 않았다) | ${storageLine()}`);
    return;
  }
  if (MODE === "qpre") {
    // 재무 품질(ROE) 사전 점검(성과 미계산): DS6 재현(위 줄), ROE 독립 재계산, 보유 수·첫 체결일, QV1 점수 독립 재계산, 후보 수, VB1 재현, 정보용 항목 목록.
    await loadEqTables();
    await loadRoe();
    requireStart();
    const fails: string[] = [];
    const rngQ = mulberry32(20261123);
    const q1 = mkQ("Q1", Q1_P0, Q1_NB), qv1 = mkQ("QV1", QV1_P0, QV1_NB), cQ = startOf(q1, false), Wd = windowsV(cQ), days = monthEndIdx.filter((x) => x >= cStartV);
    console.log(`시험 설정: ${V_CASE}, 시작 월말 ${V_START}(사전등록 계획 ${Q_PLANNED_START}${V_START === Q_PLANNED_START ? "과 같음" : "에서 완화됨 — quality-prereg.md에 사유 기록"}), 구간 ${Wd.NW.map(([nm]) => nm).join(" / ")}`);
    // [점검 1] ROE 독립 재계산: 같은 보고서 자료에서 따로 짠 직접 계산과 비교 + 접수일 < 신호일
    {
      const all = await loadRoeReps(), flat = [...all.repsR, ...all.repsPre], byC = new Map<string, FinRep[]>();
      for (const r of flat) { const a = byC.get(r.code) ?? []; a.push(r); byC.set(r.code, a); }
      const ord: Record<string, number> = { "11013": 1, "11012": 2, "11014": 3, "11011": 4 };
      const brute = (code: string, d: string, maxAge: number): { why: string; roe?: number } => {
        const rs = byC.get(code) ?? [], best = new Map<string, FinRep>();
        for (const r of rs) { const k = `${r.year}|${r.rc}`, o = best.get(k); if (!o || (r.fs === "CFS" && o.fs !== "CFS")) best.set(k, r); }
        const avail = [...best.values()].filter((r) => r.rcept < d).sort((a, b) => a.year * 10 + ord[a.rc] - (b.year * 10 + ord[b.rc]) || (a.rceptNo < b.rceptNo ? -1 : 1));
        const F = avail[avail.length - 1];
        if (!F) return { why: "no_report" };
        if ((Date.parse(d) - Date.parse(F.rcept)) / 86_400_000 > maxAge) return { why: "stale" };
        let ttm: number;
        if (F.rc === "11011") { if (F.niC === null) return { why: "null_ni" }; ttm = F.niC; }
        else {
          const an = avail.find((r) => r.rc === "11011" && r.year === F.year - 1 && r.rcept < F.rcept);
          if (!an) return { why: "no_annual" };
          const ytd = F.rc === "11013" ? F.niC : F.niA, pv = F.rc === "11013" ? F.niP : F.niPA;
          if (an.niC === null || ytd === null || pv === null) return { why: "null_ni" };
          ttm = an.niC + ytd - pv;
        }
        if (F.eqC === null) return { why: "null_eq" };
        if (!(F.eqC > 0)) return { why: "eq_nonpos" };
        if (!(ttm > 0)) return { why: "ttm_nonpos" };
        return { why: "ok", roe: ttm / F.eqC };
      };
      let nChk = 0, nOk = 0;
      const whyCnt = new Map<string, number>();
      for (let t = 0; t < 400; t++) {
        const c = days[Math.floor(rngQ() * days.length)], el = bsElig(c, B5_BS_P0);
        if (!el.length) continue;
        const code = el[Math.floor(rngQ() * el.length)], d = CAL[c], a = roeOf(code, d, 400), b = brute(code, d, 400);
        nChk++; whyCnt.set(a.why, (whyCnt.get(a.why) ?? 0) + 1);
        if (a.why !== b.why) fails.push(`ROE 사유 불일치 ${code} ${d}: 모듈 ${a.why} 독립 ${b.why}`);
        else if (a.why === "ok") { nOk++; if (!(Math.abs((a.roe as number) - (b.roe as number)) <= 1e-9 * Math.abs(b.roe as number))) fails.push(`ROE 값 불일치 ${code} ${d}: ${a.roe} vs ${b.roe}`); }
      }
      console.log(`[점검 1] ROE 독립 재계산 ${nChk}건(값 비교 ${nOk}건) 일치 확인(접수일 < 신호일 규칙 포함) | 사유 분포 ${[...whyCnt.entries()].map(([k, v]) => `${k} ${v}`).join(" · ")}`);
    }
    // [점검 2] 구조: 보유 수·첫 체결일·진입 종목의 ROE 유효성
    for (const [id, def, P0] of [["Q1", q1, Q1_P0], ["QV1", qv1, QV1_P0]] as [string, Strat<QP>, QP][]) {
      const run = runS(def, P0, cQ, null, { lag: 1, detail: true });
      const hmax = Math.max(...run.nPos.map((x, k) => x - (run.nDefer[k] ?? 0)));
      const cnt = def.signalDays.filter((x) => x >= cQ).map((c) => qSorted(c, P0).length);
      console.log(`[점검 2] ${id}: 첫 신호일 ${CAL[cQ]}, 수익률 집계 ${Wd.FULL.from}~${h.dataEnd} | 보유 종목 수 최대(순연 제외) ${hmax} (목표 ${P0.n}) | 첫 체결일 ${CAL[run.entryCs[0]]} (신호일 다음 거래일 ${CAL[cQ + 1]}) | 진입 ${run.entryCs.length}건 | 신호일 ${cnt.length}개, 후보 수 최소 ${Math.min(...cnt)} 평균 ${f2(avg(cnt))} 최대 ${Math.max(...cnt)}, 후보 ${P0.n}개 미만인 월 ${cnt.filter((x) => x < P0.n).length}개`);
      if (hmax > P0.n) fails.push(`${id} 보유 종목 수 ${hmax} > ${P0.n}`);
      if (run.entryCs[0] !== undefined && run.entryCs[0] !== cQ + 1) fails.push(`${id} 첫 체결일 ${CAL[run.entryCs[0]]} ≠ ${CAL[cQ + 1]}`);
      const bad = run.trades.concat(run.open).filter((t) => roeOf(t.code, CAL[t.entryC - 1], P0.maxAge).why !== "ok").length;
      if (bad) fails.push(`${id} 진입 종목 중 신호일 ROE가 없는 경우 ${bad}건`);
      if (id === "QV1") {
        const bad2 = run.trades.concat(run.open).filter((t) => pbrAt(t.entryC - 1, h.byCode.get(t.code) as S, P0.maxAge).why !== "ok").length;
        if (bad2) fails.push(`QV1 진입 종목 중 신호일 PBR이 없는 경우 ${bad2}건`);
      }
      const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, Wd.FULL.from), sat = slFromRun(run);
      if (coreFull.dates.length !== sat.dates.length || coreFull.dates.some((x, k) => x !== sat.dates[k])) fails.push(`${id}C 날짜 축`);
      else console.log(`[점검 2] ${id}C 날짜 축: 코어 ${coreFull.dates[0]}~${coreFull.dates[coreFull.dates.length - 1]}(${coreFull.dates.length}일) = 위성 일치`);
    }
    // [점검 3] QV1 점수 독립 재계산: 전 종목을 직접 훑어 백분위를 세어 상위 목록 대조
    {
      let nU = 0;
      for (let t = 0; t < 20; t++) {
        const c = days[Math.floor(rngQ() * days.length)], d = CAL[c], P = QV1_P0, rows: { code: string; pbr: number; roe: number }[] = [];
        for (const code of bsElig(c, B5_BS_P0)) { const r = roeOf(code, d, P.maxAge), x = pbrAt(c, h.byCode.get(code) as S, P.maxAge); if (r.why === "ok" && x.why === "ok") rows.push({ code, pbr: x.pbr, roe: r.roe as number }); }
        const pct = (vals: number[], v: number): number => { let lt = 0, eq = 0; for (const u of vals) { if (u < v) lt++; else if (u === v) eq++; } return rows.length > 1 ? (lt + (eq - 1) / 2) / (rows.length - 1) : 0; };
        const pv = rows.map((x) => x.pbr), rv = rows.map((x) => x.roe);
        const exp = rows.map((x) => ({ code: x.code, sc: ((1 - pct(pv, x.pbr)) + pct(rv, x.roe)) / 2 })).sort((a, b) => b.sc - a.sc || (a.code < b.code ? -1 : 1)).map((x) => x.code), got = qSorted(c, P);
        if (exp.length !== got.length || exp.some((code, j) => code !== got[j])) fails.push(`QV1 점수 정렬 불일치 ${d}: 모듈 ${got.length} 독립 ${exp.length}`);
        const rg = qSorted(c, Q1_P0), er = bsElig(c, B5_BS_P0).map((code) => ({ code, r: roeOf(code, d, Q1_P0.maxAge) })).filter((x) => x.r.why === "ok").sort((a, b) => (b.r.roe as number) - (a.r.roe as number) || (a.code < b.code ? -1 : 1)).map((x) => x.code);
        if (er.length !== rg.length || er.some((code, j) => code !== rg[j])) fails.push(`Q1 ROE 정렬 불일치 ${d}`);
        nU++;
      }
      console.log(`[점검 3] Q1 ROE 정렬·QV1 점수(PBR 하위 백분위 + ROE 상위 백분위 ÷ 2) 독립 재계산(전 종목 직접 훑기) ${nU}개 월말 일치 확인`);
    }
    // [점검 4] VB1 재현(순이익 열 추가 뒤에도 자본 입력이 같은지): 기록 연속 10.07 / 64.17(시작 ${V2_START})
    {
      const vbRep: Strat<VbP> = { ...mkVB("VB1", VB1_P0, VB1_NB), signalDays: monthEndIdx.filter((c) => CAL[c] >= V2_START) };
      const cR = startOf(vbRep, false), run = runS(vbRep, VB1_P0, cR, null, { lag: 1, detail: true }), st = h.st(run, { from: CAL[cR + 1], to: "9999-12-31" });
      const ok = f2(st.cagr) === "10.07" && f2(st.mdd) === "64.17";
      console.log(`[점검 4] VB1 재현(시작 ${CAL[cR]}, 집계 ${CAL[cR + 1]}~): 연속 ${f2(st.cagr)} / ${f2(st.mdd)} (기록 10.07 / 64.17) → ${ok ? "일치" : "불일치"}`);
      if (!ok) fails.push("VB1 재현 불일치(자본 입력이 달라졌을 가능성)");
    }
    // [점검 5] TTM 커버리지(시작일 이후 매 월말, BS1 적격 기준)
    {
      const rows = days.map((c) => { const el = bsElig(c, B5_BS_P0), d = CAL[c]; let ttm = 0; for (const code of el) { const r = roeOf(code, d, 400); if (r.ttm !== undefined) ttm++; } return { d, v: ttm / Math.max(el.length, 1) }; });
      const mn = rows.reduce((a, x) => (x.v < a.v ? x : a), rows[0]);
      console.log(`[점검 5] TTM 계산 가능 비율(BS1 적격 종목 수 기준) 시작일 이후 ${rows.length}개 월말: 최소 ${f2(mn.v * 100)}%(${mn.d}) 평균 ${f2(avg(rows.map((x) => x.v)) * 100)}% | 60% 미만 월 ${rows.filter((x) => x.v < 0.6).length}개`);
      if (rows.some((x) => x.v < 0.6)) fails.push("시작일 이후 TTM 커버리지 60% 미만인 월이 있다");
    }
    console.log(`의심 종목-일 0% 처리(ZERO_SUSPECT): ${ZERO_SUSPECT_ON ? `적용 ${suspectLog.length}건` : "미적용"}`);
    console.log(`\n정보용 항목 구현 목록(시험 출력에서 이 머리표로 대조): [Q1] VB1 MDD 구간(2018-01-29~2020-03-23) Q1·QV1 구간 수익·낙폭 · [Q2] 보유 종목 평균 ROE·PBR · [Q3] 금융주 비중 · [Q4] 삼성전자·SK하이닉스 보유·평균 비중 · [Q5] 일간 수익률 상관계수(Q1·QV1·VB1·RM1·DS13L) · [Q6] 하루 지연(C) CAGR·MDD 변화(평가 출력의 "지연 버전" 줄 + 요약 표) · [Q7] TTM 계산 불가 제외 종목-월 비율 · [Q8] 누적 시험·우연 통과 기대(요약) + [R3] 연도별 069500·DS6·DS13L 대비 승패 · [R4] 승률·손익비·기대값(평가 출력의 "요약" 줄) · [R5] VB1·VB1C·DS13L 나란히 비교 표 · [R6] 연 회전율`);
    if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.join("\n")}`); throw new Error("재무 품질 사전 점검 실패 — 시험을 시작하지 않고 중단해 보고한다"); }
    console.log(`\n재무 품질 사전 점검 통과(성과는 계산·출력하지 않았다; 단 점검 4는 VB1 재현값, DS6 재현 줄은 환경 확인용) | ${storageLine()}`);
    return;
  }
  if (MODE === "qinfo") {
    // 정보용(시험 아님, 시험 번호·게이트 없음): Q1·QV1·QV1C·VB1·VB1C·DS13L 기준 실행의 구간별 CAGR/MDD — 데이터 처리(의심 종목-일 0% 처리 유무) 비교용.
    await loadEqTables();
    await loadRoe();
    requireStart();
    const q1 = mkQ("Q1", Q1_P0, Q1_NB), qv1 = mkQ("QV1", QV1_P0, QV1_NB), vb1 = mkVB("VB1", VB1_P0, VB1_NB), cQ = startOf(q1, false), Wx = windowsV(cQ);
    const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, Wx.FULL.from);
    const q1Run = runS(q1, Q1_P0, cQ, null, { lag: 1, detail: true }), qvRun = runS(qv1, QV1_P0, cQ, null, { lag: 1, detail: true }), vbRun = runS(vb1, VB1_P0, cQ, null, { lag: 1, detail: true });
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [
      { nm: "Q1", run: q1Run }, { nm: "QV1", run: qvRun }, { nm: "QV1C", run: combine2(coreFull, slFromRun(qvRun), B5_CORE_W, CS_MOVE_COST).run },
      { nm: "VB1", run: vbRun }, { nm: "VB1C", run: combine2(coreFull, slFromRun(vbRun), B5_CORE_W, CS_MOVE_COST).run },
      { nm: "DS13L", run: d13Of("LV1", cQ, Wx).base.res.run }, { nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run },
    ];
    console.log(`\n=== [Q9] 정보용: ${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 적용(${suspectLog.length}건)` : "의심 종목-일 처리 없음"} — CAGR % / MDD % (같은 구간 ${Wx.FULL.from}~) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "hpre") {
    // 52주 신고가 근접 사전 점검(성과 미계산): DS6 재현(위 줄, 불일치면 중단), 데이터 표준, 첫 신호일 정합, 점수·정렬 독립 재계산, 보유 수·첫 체결일, 날짜 축, 월 재조정 경로, 이웃값 후보 수, 소멸 관례, 정보용 항목 목록.
    const fails: string[] = [];
    const rngH = mulberry32(20261125);
    const hm1 = mkHM("HM1", HM1_P0, HM1_NB), cH = startOf(hm1, false), cR = startOf(RM1, false), Wd = windowsFor(cH), days = monthEndIdx.filter((x) => x >= cH);
    console.log(`[점검 1] 데이터 표준: 가격 보정 ${PRICE_CORRECTION_ON ? "k200p17 적용" : "미적용"} · 의심 종목-일 0% 처리 ${ZERO_SUSPECT_ON ? `적용 ${suspectLog.length}건` : "미적용"} | 소멸 관례: 마지막 종가 청산하되 직전 20거래일 중 거래정지 5일 이상이거나 마지막 종가 1,000원 미만이면 전액 손실(VB·VL·Q와 같은 vbVanishLoss) | 슬리피지 신호일 K200P 구성원 ${B5_BS_SLIP_K200 * 100}%·그 밖 ${B5_BS_SLIP_OTHER * 100}%`);
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) fails.push("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요)");
    console.log(`[점검 2] 첫 신호일: HM1 ${CAL[cH]} / RM1 ${CAL[cR]} | 수익률 집계 ${Wd.FULL.from}~${h.dataEnd} | 구간 ${Wd.NW.map(([nm, w]) => `${nm} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    if (cH !== cR) fails.push(`HM1 첫 신호일 ${CAL[cH]} ≠ RM1 첫 신호일 ${CAL[cR]}(DS13L 비교 구간이 어긋난다)`);
    // [점검 3] 점수·정렬 독립 재계산: 달력 인덱스·캐시를 쓰지 않고 종목의 종가 행을 날짜 문자열로 직접 훑는다(K200P(PIT) 목록은 앞선 repro·v3pre에서 독립 검증된 rank200 사용)
    {
      let nCk = 0, nCmp = 0;
      const sets: HmP[] = [HM1_P0, ...HM1_NB.map(([, ch]) => ({ ...HM1_P0, ...ch }))];
      for (let t = 0; t < 20; t++) {
        const c = days[Math.floor(rngH() * days.length)];
        for (const P of sets) {
          nCk++;
          const got = hmSorted(c, P);
          if (c - P.lookback < 0) { if (got.length) fails.push(`HM1 룩백 ${P.lookback} 신호일 ${CAL[c]}: 기간 부족인데 후보 ${got.length}개`); continue; }
          const rk = rank200(c), d0 = CAL[c - P.lookback], d1 = CAL[c - 1], dc = CAL[c], exp: { code: string; sc: number }[] = [];
          for (const s of rk.list) {
            let mx = Number.NEGATIVE_INFINITY, n = 0;
            for (const [d, i] of s.idx) if (d >= d0 && d <= d1) { n++; if (s.close[i] > mx) mx = s.close[i]; }
            const ic = s.idx.get(dc);
            if (ic === undefined || n < Math.ceil(P.lookback * P.minValidFrac) || !(mx > 0) || !Number.isFinite(s.close[ic])) continue;
            exp.push({ code: s.code, sc: s.close[ic] / mx });
          }
          exp.sort((x, y) => y.sc - x.sc || (rk.rank.get(x.code) as number) - (rk.rank.get(y.code) as number));
          if (exp.length !== got.length || exp.some((x, j) => x.code !== got[j].code || !(Math.abs(x.sc - got[j].sc) <= 1e-12))) fails.push(`HM1 점수·정렬 불일치 ${dc} 룩백 ${P.lookback}: 모듈 ${got.length} 독립 ${exp.length}`);
          else nCmp++;
        }
      }
      console.log(`[점검 3] HM1 점수(종가 ÷ 직전 lookback거래일 최고 종가, 당일 제외)·정렬 독립 재계산: ${nCk}건(기본 + 이웃 4개 × 월말 20개) 중 일치 ${nCmp}건(나머지는 룩백이 달력보다 길어 후보 없음 확인)`);
    }
    // [점검 4] 구조: 보유 수·첫 체결일·진입 종목의 후보 포함·소멸 처리
    {
      const run = runS(hm1, HM1_P0, cH, null, { lag: 1, detail: true });
      const hmax = Math.max(...run.nPos.map((x, k) => x - (run.nDefer[k] ?? 0)));
      const cnt = hm1.signalDays.filter((x) => x >= cH).map((c) => hmSorted(c, HM1_P0).length);
      console.log(`[점검 4] HM1: 보유 종목 수 최대(순연 제외) ${hmax} (목표 ${HM1_P0.n}) | 첫 체결일 ${CAL[run.entryCs[0]]} (신호일 다음 거래일 ${CAL[cH + 1]}) | 진입 ${run.entryCs.length}건 | 신호일 ${cnt.length}개, 후보 수 최소 ${Math.min(...cnt)} 평균 ${f2(avg(cnt))} 최대 ${Math.max(...cnt)}, 후보 ${HM1_P0.n}개 미만인 월 ${cnt.filter((x) => x < HM1_P0.n).length}개 | 평균 투자 비중 ${f2(avg(run.inv) * 100)}%`);
      if (hmax > HM1_P0.n) fails.push(`HM1 보유 종목 수 ${hmax} > ${HM1_P0.n}`);
      if (run.entryCs[0] !== undefined && run.entryCs[0] !== cH + 1) fails.push(`HM1 첫 체결일 ${CAL[run.entryCs[0]]} ≠ ${CAL[cH + 1]}`);
      const bad = run.trades.concat(run.open).filter((t) => !hmSorted(t.entryC - 1, HM1_P0).some((x) => x.code === t.code)).length;
      if (bad) fails.push(`HM1 진입 종목 중 신호일 후보가 아닌 경우 ${bad}건`);
      const closed = run.trades, vl = closed.filter((t) => t.reason === "폐지(전액 손실)").length, vs = closed.filter((t) => t.reason === "폐지").length;
      console.log(`[점검 4] HM1 소멸 종목 청산: 마지막 종가 청산 ${vs}건 · 전액 손실 ${vl}건(닫힌 거래 ${closed.length}건 중)`);
      const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, Wd.FULL.from), sat = slFromRun(run);
      if (coreFull.dates.length !== sat.dates.length || coreFull.dates.some((x, k) => x !== sat.dates[k])) fails.push("HM1C 날짜 축");
      else console.log(`[점검 4] HM1C 날짜 축: 코어 ${coreFull.dates[0]}~${coreFull.dates[coreFull.dates.length - 1]}(${coreFull.dates.length}일) = 위성 일치`);
      // [점검 5] 월 리밸런스 경로: combineN을 매일 재조정(null)으로 돌린 결과가 combine2와 같은지, 월 신호일 집합이 HM1 월말 신호일과 같은지
      const a = combineN([coreFull, sat], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, null).run.ret, b = combine2(coreFull, sat, B5_CORE_W, CS_MOVE_COST).run.ret;
      let mxd = 0;
      for (let k = 0; k < a.length; k++) mxd = Math.max(mxd, Math.abs(a[k] - b[k]));
      const sig = [...new Set(monthEndIdx.filter((c) => c > cH).map((c) => CAL[c]))], sg1 = hm1.signalDays.filter((c) => c > cH).map((c) => CAL[c]);
      console.log(`[점검 5] 월 리밸런스 경로: combineN(매일) ↔ combine2 일수익률 최대 차이 ${mxd.toExponential(2)}%p | 월 재조정 신호일 ${sig.length}개(${sig[0]}~${sig[sig.length - 1]}), HM1 월말 신호일(첫 신호일 제외)과 ${sig.length === sg1.length && sig.every((d, k) => d === sg1[k]) ? "일치" : "불일치"}`);
      if (!(mxd < 1e-9)) fails.push(`combineN(매일) ≠ combine2 (최대 차이 ${mxd})`);
      if (!(sig.length === sg1.length && sig.every((d, k) => d === sg1[k]))) fails.push("월 재조정 신호일 ≠ HM1 월말 신호일");
      const mm = combineN([coreFull, sat], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, new Set(sig)), yrs = (Date.parse(h.dataEnd) - Date.parse(Wd.FULL.from)) / 86_400_000 / 365.25;
      console.log(`[점검 5] HM1C 월 리밸런스 이동 금액 연 ${f2((mm.moved.reduce((s2, x) => s2 + x, 0) * 100) / yrs)}% (이동 비용 ${CS_MOVE_COST * 100}%)`);
    }
    // [점검 6] 이웃값 후보 수
    for (const [lb, ch] of HM1_NB) {
      const P = { ...HM1_P0, ...ch }, cnt = days.filter((c) => c - P.lookback >= 0).map((c) => hmSorted(c, P).length);
      console.log(`[점검 6] 이웃 ${lb}: 후보 수 최소 ${Math.min(...cnt)} 평균 ${f2(avg(cnt))} 최대 ${Math.max(...cnt)} (룩백을 채우는 신호일 ${cnt.length}/${days.length}개; 후보 ${P.n}개 미만인 월 ${cnt.filter((x) => x < P.n).length}개)`);
    }
    console.log(`\n정보용 항목 구현 목록(시험 출력에서 이 머리표로 대조): [R3] 연도별 069500·DS6·DS13L 대비 승패 · [R4] 승률·손익비·기대값(평가 출력의 "요약" 줄) · [R5] 나란히 비교 표 · [R6] 연 회전율·비용 · [R7] 상위 10개 거래 손익 비중(평가 출력의 "상위 10개 거래" 줄) · [H1] 삼성전자·SK하이닉스 보유·평균 비중 · [H2] 일간 상관(RM1 포함) · [H3] VB1 MDD 구간(2018-01-29~2020-03-23) 구간 수익 · [H4] 하루 지연(C) · [H5] 의심 종목-일 처리 없음 비교(hinfo) · [H6] 누적 시험·우연 통과 기대(요약)`);
    if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.map((x) => `  - ${x}`).join("\n")}`); throw new Error("사전 점검 실패 — 시험하지 않고 중단해 보고한다"); }
    console.log(`\n52주 신고가 사전 점검 통과(성과는 계산·출력하지 않았다; DS6 재현 줄은 환경 확인용) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "hinfo") {
    // 정보용(시험 아님, 시험 번호·게이트 없음): HM1·HM1C·RM1C·DS13L 기준 실행의 구간별 CAGR/MDD — 의심 종목-일 0% 처리 유무 비교용.
    const hm1 = mkHM("HM1", HM1_P0, HM1_NB), cH = startOf(hm1, false), Wx = windowsFor(cH), from = Wx.FULL.from;
    if (cH !== startOf(RM1, false)) throw new Error("HM1 첫 신호일 ≠ RM1 첫 신호일 — 중단");
    const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, from), sigSet = new Set(monthEndIdx.filter((c) => c > cH).map((c) => CAL[c]));
    const hmRun = runS(hm1, HM1_P0, cH, null, { lag: 1, detail: true }), rm1Run = runS(RM1, RM1.P0, cH, null, { lag: 1, detail: true });
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [
      { nm: "HM1", run: hmRun }, { nm: "HM1C", run: combineN([coreFull, slFromRun(hmRun)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run },
      { nm: "RM1C", run: combine2(coreFull, slFromRun(rm1Run), B5_CORE_W, CS_MOVE_COST).run }, { nm: "DS13L", run: d13Of("LV1", cH, Wx).base.res.run }, { nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run },
    ];
    console.log(`\n=== [H5] 정보용: ${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 적용(${suspectLog.length}건)` : "의심 종목-일 처리 없음"} — CAGR % / MDD % (같은 구간 ${from}~) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "mpre") {
    // 시총 상위 5종목 사전 점검(성과 미계산): DS6 재현(위 줄, 불일치면 중단), 데이터 표준, 첫 신호일 정합, 시총 상위 목록·이동평균 독립 재계산, 보유 수·첫 체결일, TC2 거래일 구조, RT0 재현, 소멸 관례, 정보용 항목 목록.
    const fails: string[] = [];
    const rngM = mulberry32(20261126);
    const tc1 = mkTC("TC1", TC1_P0, TC1_NB, false), tc2 = mkTC("TC2", TC2_P0, TC2_NB, true);
    const cT1 = startOf(tc1, false), cT2 = startOf(tc2, false), cR = startOf(RM1, false), Wd = windowsFor(cT1), days = monthEndIdx.filter((x) => x >= cT1);
    console.log(`[점검 1] 데이터 표준: 가격 보정 ${PRICE_CORRECTION_ON ? "k200p17 적용" : "미적용"} · 의심 종목-일 0% 처리 ${ZERO_SUSPECT_ON ? `적용 ${suspectLog.length}건` : "미적용"} | 소멸 관례: vbVanishLoss(VB·VL·Q·HM과 같음) | 슬리피지 신호일 K200P 구성원 ${B5_BS_SLIP_K200 * 100}%·그 밖 ${B5_BS_SLIP_OTHER * 100}%`);
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) fails.push("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요)");
    console.log(`[점검 2] 첫 신호일: TC1 ${CAL[cT1]} / TC2 ${CAL[cT2]} / RM1 ${CAL[cR]} | 수익률 집계 ${Wd.FULL.from}~${h.dataEnd} | 구간 ${Wd.NW.map(([nm, w]) => `${nm} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    if (cT1 !== cT2 || cT1 !== cR) fails.push(`첫 신호일 불일치: TC1 ${CAL[cT1]} TC2 ${CAL[cT2]} RM1 ${CAL[cR]}`);
    // [점검 3] K200P(PIT) 시총 상위 10종목 독립 재계산(시장 구분·제외 규칙·시총 직접 정렬)
    {
      let nOk = 0;
      for (let t = 0; t < 20; t++) {
        const c = days[Math.floor(rngM() * days.length)], got = rank200(c).list.slice(0, 10).map((s) => s.code), exp = bruteRank(c).slice(0, 10).map((s) => s.code);
        if (got.length !== exp.length || got.some((x, k) => x !== exp[k])) fails.push(`시총 상위 10 불일치 ${CAL[c]}`); else nOk++;
        const g5 = tcGroup(c, TC1_P0).map((s) => s.code);
        if (g5.join() !== exp.slice(0, 5).join()) fails.push(`TC 그룹(월말) ≠ 독립 상위 5 ${CAL[c]}`);
      }
      console.log(`[점검 3] K200P(PIT) 시총 상위 10종목 독립 재계산 월말 20개 중 일치 ${nOk}개, TC 그룹 = 상위 5종목`);
    }
    // [점검 4] 이동평균 조건 독립 재계산(종목의 종가 행을 날짜 문자열로 직접 합산)
    {
      let nCk = 0, nTrue = 0;
      for (let t = 0; t < 300; t++) {
        const c = cT1 + Math.floor(rngM() * (CAL.length - cT1)), ma = [200, 150, 250][t % 3], P: TcP = { ...TC2_P0, ma };
        for (const s of tcGroup(c, P)) {
          const got = tcCond(s, c, P), ic = s.idx.get(CAL[c]);
          if (ic === undefined) { if (got !== undefined) fails.push(`MA 행 없음인데 ${got} ${s.code} ${CAL[c]}`); continue; }
          let sum = 0, n = 0;
          const d0 = CAL[c - ma + 1];
          for (const [d, i] of s.idx) if (d >= d0 && d <= CAL[c]) { sum += s.close[i]; n++; }
          const exp = n >= Math.ceil(ma * P.minValidFrac) && s.close[ic] > sum / n;
          nCk++; if (exp) nTrue++;
          if (got !== exp) fails.push(`MA${ma} 조건 불일치 ${s.code} ${CAL[c]}: 모듈 ${got} 독립 ${exp}`);
        }
      }
      console.log(`[점검 4] 이동평균 조건(200·150·250일) 독립 재계산 ${nCk}건 일치 확인(그중 조건 충족 ${nTrue}건)`);
    }
    // [점검 5] 구조
    {
      const r1 = runS(tc1, TC1_P0, cT1, null, { lag: 1, detail: true }), r2 = runS(tc2, TC2_P0, cT2, null, { lag: 1, detail: true });
      for (const [id, run, P0, cS] of [["TC1", r1, TC1_P0, cT1], ["TC2", r2, TC2_P0, cT2]] as [string, RebalRun, TcP, number][]) {
        const hmax = Math.max(...run.nPos.map((x, k) => x - (run.nDefer[k] ?? 0)));
        console.log(`[점검 5] ${id}: 보유 종목 수 최대(순연 제외) ${hmax} (상한 ${P0.n}) | 첫 체결일 ${CAL[run.entryCs[0]]} (신호일 다음 거래일 ${CAL[cS + 1]}) | 진입 ${run.entryCs.length}건 | 평균 투자 비중 ${f2(avg(run.inv) * 100)}% | 체결이 있는 날 ${run.turn.length}일`);
        if (hmax > P0.n) fails.push(`${id} 보유 종목 수 ${hmax} > ${P0.n}`);
        if (run.entryCs[0] !== undefined && run.entryCs[0] !== cS + 1) fails.push(`${id} 첫 체결일 ${CAL[run.entryCs[0]]} ≠ ${CAL[cS + 1]}`);
      }
      // TC2: 월말·조건 변화 이후가 아닌 날의 체결이 없는지(월 중 매일 재균형 안 함)
      const flips = new Set<number>();
      for (let c = cT2 + 1; c < CAL.length; c++) for (const s of tcGroup(c, TC2_P0)) { const a = tcCond(s, c, TC2_P0), b = tcCond(s, c - 1, TC2_P0); if (a !== b) { flips.add(c + 1); flips.add(c + 2); } }
      const idxOf = new Map(CAL.map((d, k) => [d, k] as [string, number]));
      const tradeDays = r2.turn.map((x) => idxOf.get(x.d) as number), meNext = new Set([...meSet].flatMap((x) => [x + 1, x + 2]));
      const unexplained = tradeDays.filter((c) => !flips.has(c) && !meNext.has(c));
      console.log(`[점검 5] TC2 체결일 ${tradeDays.length}일 중 월말 다음 거래일·조건 변화(이탈·재진입) 다음 거래일이 아닌 날 ${unexplained.length}일(거래정지로 밀린 체결·소멸 청산 등)${unexplained.length ? ` 예: ${unexplained.slice(0, 5).map((c) => CAL[c]).join(", ")}` : ""}`);
      if (unexplained.length > Math.max(5, tradeDays.length * 0.03)) fails.push(`TC2 월 중 설명되지 않는 체결 ${unexplained.length}일`);
      console.log(`[점검 5] 닫힌 거래: TC1 ${r1.trades.length}건(소멸 청산 ${r1.trades.filter((t) => t.reason.startsWith("폐지")).length}건) · TC2 ${r2.trades.length}건(소멸 청산 ${r2.trades.filter((t) => t.reason.startsWith("폐지")).length}건)`);
    }
    // [점검 6] 비교 기준 K200P 시총 비중(RT0) 재현
    {
      const r0 = runS(RT0, RT0.P0, cT1, null, { lag: 1 }), s0 = h.st(r0, Wd.FULL);
      const ok = f2(s0.cagr) === f2(M_REF_CAPW.cagr) && f2(s0.mdd) === f2(M_REF_CAPW.mdd);
      console.log(`[점검 6] K200P 시총 비중(RT0, 종목당 상한 ${RT1_P0.cap * 100}%) 재현: 연속 ${f2(s0.cagr)} / ${f2(s0.mdd)} (시험과 같은 데이터 기준 기록 ${M_REF_CAPW.cagr} / ${M_REF_CAPW.mdd}; 사용자 참고값 ${M_REF_CAPW_USER.cagr} / ${M_REF_CAPW_USER.mdd}와 차이 있음 — 보정 적용 전 기록으로 추정) → ${ok ? "일치" : "불일치"}`);
      if (!ok) fails.push(`RT0 재현 ${f2(s0.cagr)} / ${f2(s0.mdd)} ≠ ${M_REF_CAPW.cagr} / ${M_REF_CAPW.mdd}`);
    }
    console.log(`\n정보용 항목 구현 목록(시험 출력에서 이 머리표로 대조): [R3] 연도별 069500·DS6·DS13L 대비 승패 · [R4] 승률·손익비·기대값 · [R5] 나란히 비교 표(DS6·DS13L·K200P 시총 비중) · [R6] 연 회전율·비용 · [R7] 상위 10개 거래 손익 비중 · [M1] 삼성전자·SK하이닉스 평균 목표 비중 · [M2] 현금 비중 평균(평가 출력의 "평균 투자 비중" 줄, TC2) · [M3] VB1 MDD 구간 수익 · [M4] 하루 지연(C) · [M5] 삼성전자·SK하이닉스 수익을 0으로 한 경우(mneut) · [M6] 의심 종목-일 처리 없음 비교(minfo) · [M7] 누적 시험·우연 통과 기대(요약)`);
    if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.map((x) => `  - ${x}`).join("\n")}`); throw new Error("사전 점검 실패 — 시험하지 않고 중단해 보고한다"); }
    console.log(`\n시총 상위 5종목 사전 점검 통과(성과는 계산·출력하지 않았다; DS6·RT0 재현 줄은 환경 확인용) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "minfo") {
    // 정보용(시험 아님, 시험 번호·게이트 없음): TC1·TC2·K200P 시총 비중·DS13L·DS6 기준 실행의 구간별 CAGR/MDD — 의심 종목-일 0% 처리 유무 또는 두 종목(NEUTRALIZE_CODES) 수익 0 비교용.
    const tc1 = mkTC("TC1", TC1_P0, TC1_NB, false), tc2 = mkTC("TC2", TC2_P0, TC2_NB, true), cT = startOf(tc1, false), Wx = windowsFor(cT);
    if (cT !== startOf(tc2, false) || cT !== startOf(RM1, false)) throw new Error("TC1·TC2·RM1 첫 신호일 불일치 — 중단");
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [
      { nm: "TC1", run: runS(tc1, TC1_P0, cT, null, { lag: 1, detail: true }) }, { nm: "TC2", run: runS(tc2, TC2_P0, cT, null, { lag: 1, detail: true }) },
      { nm: "K200P 시총 비중", run: runS(RT0, RT0.P0, cT, null, { lag: 1 }) }, { nm: "DS13L", run: d13Of("LV1", cT, Wx).base.res.run }, { nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run },
    ];
    console.log(`\n=== [${NEUTRALIZE_ON ? "M5" : "M6"}] 정보용: ${NEUTRALIZE_ON ? `수정 수익률을 0으로 둔 종목 ${process.env.NEUTRALIZE_CODES}(069500 기준선은 그대로, DS6·DS13L 코어도 영향을 받음) · ` : ""}${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 적용(${suspectLog.length}건)` : "의심 종목-일 처리 없음"} — CAGR % / MDD % (같은 구간 ${Wx.FULL.from}~) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "epre") {
    // 이익수익률 사전 점검(성과 미계산): DS6 재현(위 줄, 불일치면 중단), 데이터 표준, TTM·이익수익률 독립 재계산, 보유 수·첫 체결일, EY1C 날짜 축·월 재조정 경로, VB1 재현, TTM 커버리지, 소멸 관례, 정보용 항목 목록.
    await loadEqTables();
    await loadRoe();
    requireStart();
    const fails: string[] = [];
    const rngQ = mulberry32(20261127);
    const ey1 = mkEY("EY1", EY1_P0, EY1_NB), cE = startOf(ey1, false), Wd = windowsV(cE), days = monthEndIdx.filter((x) => x >= cStartV);
    console.log(`시험 설정: ${V_CASE}, 시작 월말 ${V_START}(사전등록 ${E_PLANNED_START}${V_START === E_PLANNED_START ? "과 같음" : "와 다름"}), 구간 ${Wd.NW.map(([nm]) => nm).join(" / ")}`);
    console.log(`[점검 0] 데이터 표준: 가격 보정 ${PRICE_CORRECTION_ON ? "k200p17 적용" : "미적용"} · 의심 종목-일 0% 처리 ${ZERO_SUSPECT_ON ? `적용 ${suspectLog.length}건` : "미적용"} | 소멸 관례: vbVanishLoss | 슬리피지 신호일 K200P 구성원 ${B5_BS_SLIP_K200 * 100}%·그 밖 ${B5_BS_SLIP_OTHER * 100}%`);
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) fails.push("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요)");
    if (V_START !== E_PLANNED_START) fails.push(`V_START ${V_START} ≠ 사전등록 ${E_PLANNED_START}`);
    // [점검 1] ROE 독립 재계산: 같은 보고서 자료에서 따로 짠 직접 계산과 비교 + 접수일 < 신호일
    {
      const all = await loadRoeReps(), flat = [...all.repsR, ...all.repsPre], byC = new Map<string, FinRep[]>();
      for (const r of flat) { const a = byC.get(r.code) ?? []; a.push(r); byC.set(r.code, a); }
      const ord: Record<string, number> = { "11013": 1, "11012": 2, "11014": 3, "11011": 4 };
      const brute = (code: string, d: string, maxAge: number): { why: string; roe?: number; ttm?: number } => {
        const rs = byC.get(code) ?? [], best = new Map<string, FinRep>();
        for (const r of rs) { const k = `${r.year}|${r.rc}`, o = best.get(k); if (!o || (r.fs === "CFS" && o.fs !== "CFS")) best.set(k, r); }
        const avail = [...best.values()].filter((r) => r.rcept < d).sort((a, b) => a.year * 10 + ord[a.rc] - (b.year * 10 + ord[b.rc]) || (a.rceptNo < b.rceptNo ? -1 : 1));
        const F = avail[avail.length - 1];
        if (!F) return { why: "no_report" };
        if ((Date.parse(d) - Date.parse(F.rcept)) / 86_400_000 > maxAge) return { why: "stale" };
        let ttm: number;
        if (F.rc === "11011") { if (F.niC === null) return { why: "null_ni" }; ttm = F.niC; }
        else {
          const an = avail.find((r) => r.rc === "11011" && r.year === F.year - 1 && r.rcept < F.rcept);
          if (!an) return { why: "no_annual" };
          const ytd = F.rc === "11013" ? F.niC : F.niA, pv = F.rc === "11013" ? F.niP : F.niPA;
          if (an.niC === null || ytd === null || pv === null) return { why: "null_ni" };
          ttm = an.niC + ytd - pv;
        }
        if (F.eqC === null) return { why: "null_eq" };
        if (!(F.eqC > 0)) return { why: "eq_nonpos" };
        if (!(ttm > 0)) return { why: "ttm_nonpos" };
        return { why: "ok", roe: ttm / F.eqC, ttm };
      };
      let nChk = 0, nOk = 0;
      const whyCnt = new Map<string, number>();
      for (let t = 0; t < 400; t++) {
        const c = days[Math.floor(rngQ() * days.length)], el = bsElig(c, B5_BS_P0);
        if (!el.length) continue;
        const code = el[Math.floor(rngQ() * el.length)], d = CAL[c], a = roeOf(code, d, 400), b = brute(code, d, 400);
        nChk++; whyCnt.set(a.why, (whyCnt.get(a.why) ?? 0) + 1);
        if (a.why !== b.why) fails.push(`ROE 사유 불일치 ${code} ${d}: 모듈 ${a.why} 독립 ${b.why}`);
        else if (a.why === "ok") { nOk++; if (!(Math.abs((a.roe as number) - (b.roe as number)) <= 1e-9 * Math.abs(b.roe as number))) fails.push(`ROE 값 불일치 ${code} ${d}: ${a.roe} vs ${b.roe}`); }
      }
      console.log(`[점검 1] ROE 독립 재계산 ${nChk}건(값 비교 ${nOk}건) 일치 확인(접수일 < 신호일 규칙 포함) | 사유 분포 ${[...whyCnt.entries()].map(([k, v]) => `${k} ${v}`).join(" · ")}`);
      // [점검 2] 이익수익률 정렬 독립 재계산: 직접 계산한 TTM·자본과 신호일 시가총액으로 전 종목을 다시 정렬해 대조
      {
        let nU = 0, nMax = 0;
        for (let t2 = 0; t2 < 20; t2++) {
          const c = days[Math.floor(rngQ() * days.length)], d = CAL[c], exp: { code: string; ey: number }[] = [];
          for (const code of bsElig(c, B5_BS_P0)) {
            const b = brute(code, d, EY1_P0.maxAge), s = h.byCode.get(code) as S, i2 = s.idx.get(d);
            if (b.why !== "ok" || i2 === undefined) continue;
            exp.push({ code, ey: (b.ttm as number) / (s.mcapRow[i2] * 1e8) });
          }
          exp.sort((x, y) => y.ey - x.ey || (x.code < y.code ? -1 : 1));
          const got = eySorted(c, EY1_P0);
          if (exp.length !== got.length || exp.some((x, j) => x.code !== got[j].code || !(Math.abs(x.ey - got[j].ey) <= 1e-12 * Math.max(1, Math.abs(x.ey))))) fails.push(`EY 정렬 불일치 ${d}: 모듈 ${got.length} 독립 ${exp.length}`);
          nU++; nMax = Math.max(nMax, exp.length);
        }
        console.log(`[점검 2] 이익수익률(TTM 순이익 ÷ 시가총액) 정렬 독립 재계산(전 종목 직접 훑기) ${nU}개 월말 일치 확인(월별 후보 최대 ${nMax}개)`);
      }
    }
    // [점검 3] 구조: 보유 수·첫 체결일·진입 종목 유효성·EY1C 날짜 축·월 재조정 경로
    {
      const run = runS(ey1, EY1_P0, cE, null, { lag: 1, detail: true });
      const hmax = Math.max(...run.nPos.map((x, k) => x - (run.nDefer[k] ?? 0)));
      const cnt = ey1.signalDays.filter((x) => x >= cE).map((c) => eySorted(c, EY1_P0).length);
      console.log(`[점검 3] EY1: 첫 신호일 ${CAL[cE]}, 수익률 집계 ${Wd.FULL.from}~${h.dataEnd} | 보유 종목 수 최대(순연 제외) ${hmax} (목표 ${EY1_P0.n}) | 첫 체결일 ${CAL[run.entryCs[0]]} (신호일 다음 거래일 ${CAL[cE + 1]}) | 진입 ${run.entryCs.length}건 | 신호일 ${cnt.length}개, 후보 수 최소 ${Math.min(...cnt)} 평균 ${f2(avg(cnt))} 최대 ${Math.max(...cnt)}, 후보 ${EY1_P0.n}개 미만인 월 ${cnt.filter((x) => x < EY1_P0.n).length}개 | 평균 투자 비중 ${f2(avg(run.inv) * 100)}%`);
      if (hmax > EY1_P0.n) fails.push(`EY1 보유 종목 수 ${hmax} > ${EY1_P0.n}`);
      if (run.entryCs[0] !== undefined && run.entryCs[0] !== cE + 1) fails.push(`EY1 첫 체결일 ${CAL[run.entryCs[0]]} ≠ ${CAL[cE + 1]}`);
      const bad = run.trades.concat(run.open).filter((t3) => !eySorted(t3.entryC - 1, EY1_P0).some((x) => x.code === t3.code)).length;
      if (bad) fails.push(`EY1 진입 종목 중 신호일 후보가 아닌 경우 ${bad}건`);
      for (const [lb, ch] of EY1_NB) { const P = { ...EY1_P0, ...ch }, cn = days.map((c) => eySorted(c, P).length); console.log(`[점검 3] 이웃 ${lb}: 목표 종목 ${P.n}, 유지 순위 ${P.n * P.keepMult} | 후보 수 최소 ${Math.min(...cn)}(${cn.filter((x) => x < P.n).length}개 월이 ${P.n}개 미만)`); }
      const closed = run.trades, vl = closed.filter((t3) => t3.reason === "폐지(전액 손실)").length, vs = closed.filter((t3) => t3.reason === "폐지").length;
      console.log(`[점검 3] EY1 소멸 종목 청산: 마지막 종가 청산 ${vs}건 · 전액 손실 ${vl}건(닫힌 거래 ${closed.length}건 중)`);
      const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, Wd.FULL.from), sat = slFromRun(run);
      if (coreFull.dates.length !== sat.dates.length || coreFull.dates.some((x, k) => x !== sat.dates[k])) fails.push("EY1C 날짜 축");
      else console.log(`[점검 3] EY1C 날짜 축: 코어 ${coreFull.dates[0]}~${coreFull.dates[coreFull.dates.length - 1]}(${coreFull.dates.length}일) = 위성 일치`);
      const a = combineN([coreFull, sat], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, null).run.ret, b = combine2(coreFull, sat, B5_CORE_W, CS_MOVE_COST).run.ret;
      let mxd = 0;
      for (let k = 0; k < a.length; k++) mxd = Math.max(mxd, Math.abs(a[k] - b[k]));
      const sig = [...new Set(monthEndIdx.filter((c) => c > cE).map((c) => CAL[c]))], sg1 = ey1.signalDays.filter((c) => c > cE).map((c) => CAL[c]);
      console.log(`[점검 3] 월 리밸런스 경로: combineN(매일) ↔ combine2 일수익률 최대 차이 ${mxd.toExponential(2)}%p | 월 재조정 신호일 ${sig.length}개(${sig[0]}~${sig[sig.length - 1]}), EY1 월말 신호일(첫 신호일 제외)과 ${sig.length === sg1.length && sig.every((d, k) => d === sg1[k]) ? "일치" : "불일치"}`);
      if (!(mxd < 1e-9)) fails.push(`combineN(매일) ≠ combine2 (최대 차이 ${mxd})`);
      if (!(sig.length === sg1.length && sig.every((d, k) => d === sg1[k]))) fails.push("월 재조정 신호일 ≠ EY1 월말 신호일");
    }
    // [점검 4] VB1 재현(순이익 열 추가 뒤에도 자본 입력이 같은지): 기록 연속 10.07 / 64.17(시작 ${V2_START})
    {
      const vbRep: Strat<VbP> = { ...mkVB("VB1", VB1_P0, VB1_NB), signalDays: monthEndIdx.filter((c) => CAL[c] >= V2_START) };
      const cR = startOf(vbRep, false), run = runS(vbRep, VB1_P0, cR, null, { lag: 1, detail: true }), st = h.st(run, { from: CAL[cR + 1], to: "9999-12-31" });
      const ok = f2(st.cagr) === "10.07" && f2(st.mdd) === "64.17";
      console.log(`[점검 4] VB1 재현(시작 ${CAL[cR]}, 집계 ${CAL[cR + 1]}~): 연속 ${f2(st.cagr)} / ${f2(st.mdd)} (기록 10.07 / 64.17) → ${ok ? "일치" : "불일치"}`);
      if (!ok) fails.push("VB1 재현 불일치(자본 입력이 달라졌을 가능성)");
    }
    // [점검 5] TTM 커버리지(시작일 이후 매 월말, BS1 적격 기준)
    {
      const rows = days.map((c) => { const el = bsElig(c, B5_BS_P0), d = CAL[c]; let ttm = 0; for (const code of el) { const r = roeOf(code, d, 400); if (r.ttm !== undefined) ttm++; } return { d, v: ttm / Math.max(el.length, 1) }; });
      const mn = rows.reduce((a, x) => (x.v < a.v ? x : a), rows[0]);
      console.log(`[점검 5] TTM 계산 가능 비율(BS1 적격 종목 수 기준) 시작일 이후 ${rows.length}개 월말: 최소 ${f2(mn.v * 100)}%(${mn.d}) 평균 ${f2(avg(rows.map((x) => x.v)) * 100)}% | 60% 미만 월 ${rows.filter((x) => x.v < 0.6).length}개`);
      if (rows.some((x) => x.v < 0.6)) fails.push("시작일 이후 TTM 커버리지 60% 미만인 월이 있다");
    }
    console.log(`\n정보용 항목 구현 목록(시험 출력에서 이 머리표로 대조): [R3] 연도별 069500·DS6·DS13L 대비 승패 · [R4] 승률·손익비·기대값 · [R5] 나란히 비교 표(DS6·DS13L·VB1·QV1) · [R6] 연 회전율·비용 · [R7] 상위 10개 거래 손익 비중 · [E1] 보유 종목 평균 PER·PBR · [E2] 금융주 비중 · [E3] 삼성전자·SK하이닉스 평균 비중 · [E4] VB1·QV1 등 일간 상관 · [E5] VB1 MDD 구간(2018-01-29~2020-03-23) 구간 수익 · [E6] 하루 지연(C) · [E7] TTM 계산 불가 제외 종목-월 비율 · [E8] 의심 종목-일 처리 없음 비교(einfo) · [E9] 누적 시험·우연 통과 기대(요약)`);
    if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.map((x) => `  - ${x}`).join("\n")}`); throw new Error("사전 점검 실패 — 시험하지 않고 중단해 보고한다"); }
    console.log(`\n이익수익률 사전 점검 통과(성과는 계산·출력하지 않았다; 점검 4는 VB1 재현값, DS6 재현 줄은 환경 확인용) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "einfo") {
    // 정보용(시험 아님, 시험 번호·게이트 없음): EY1·EY1C·VB1·QV1·DS13L 기준 실행의 구간별 CAGR/MDD — 의심 종목-일 0% 처리 유무 비교용.
    await loadEqTables();
    await loadRoe();
    requireStart();
    const ey1 = mkEY("EY1", EY1_P0, EY1_NB), qv1 = mkQ("QV1", QV1_P0, QV1_NB), vb1 = mkVB("VB1", VB1_P0, VB1_NB), cE = startOf(ey1, false), Wx = windowsV(cE);
    const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, Wx.FULL.from), sigSet = new Set(monthEndIdx.filter((c) => c > cE).map((c) => CAL[c]));
    const eyRun = runS(ey1, EY1_P0, cE, null, { lag: 1, detail: true });
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [
      { nm: "EY1", run: eyRun }, { nm: "EY1C", run: combineN([coreFull, slFromRun(eyRun)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run },
      { nm: "VB1", run: runS(vb1, VB1_P0, cE, null, { lag: 1, detail: true }) }, { nm: "QV1", run: runS(qv1, QV1_P0, cE, null, { lag: 1, detail: true }) },
      { nm: "DS13L", run: d13Of("LV1", cE, Wx).base.res.run }, { nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run },
    ];
    console.log(`\n=== [E8] 정보용: ${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 적용(${suspectLog.length}건)` : "의심 종목-일 처리 없음"} — CAGR % / MDD % (같은 구간 ${Wx.FULL.from}~) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "spre") {
    // 잔차 모멘텀 손절 사전 점검(RM1S·RM1SC 성과 미계산): DS6 재현(위 줄), RM1 재현, 손절 없는 RM1S = RM1, 손절 조건 독립 재계산, 보유 수·첫 체결일, RM1SC 월 재조정 경로, 손절 발동 건수.
    const fails: string[] = [];
    const rms = mkRMS("RM1S", RM1S_P0, RM1S_NB), cS = startOf(rms, false), cR = startOf(RM1, false), Wd = windowsFor(cS);
    const std = PRICE_CORRECTION_ON && ZERO_SUSPECT_ON ? "correctZero" : PRICE_CORRECTION_ON ? "correct" : "none";
    console.log(`[점검 1] 데이터 표준: 가격 보정 ${PRICE_CORRECTION_ON ? "k200p17 적용" : "미적용"} · 의심 종목-일 0% 처리 ${ZERO_SUSPECT_ON ? `적용 ${suspectLog.length}건` : "미적용"} → ${std === "correctZero" ? "시험 표준(공식)" : std === "none" ? "원 설정(RM1 재현 전용 실행)" : "보정만(재현 전용)"} | 소멸 관례: RM1과 같음(마지막 종가 청산), 슬리피지 L_SLIPPAGE`);
    console.log(`[점검 2] 첫 신호일: RM1S ${CAL[cS]} / RM1 ${CAL[cR]} | 수익률 집계 ${Wd.FULL.from}~${h.dataEnd} | 구간 ${Wd.NW.map(([nm, w]) => `${nm} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    if (cS !== cR) fails.push(`RM1S 첫 신호일 ${CAL[cS]} ≠ RM1 ${CAL[cR]}`);
    // [점검 3] RM1 재현
    const rm1 = runS(RM1, RM1.P0, cS, null, { lag: 1, detail: true }), coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, Wd.FULL.from);
    {
      const s1 = h.st(rm1, Wd.FULL), c1 = h.st(combine2(coreFull, slFromRun(rm1), B5_CORE_W, CS_MOVE_COST).run, Wd.FULL);
      const ref = S_REF[std as keyof typeof S_REF] as { rm1?: readonly number[]; rm1c: readonly number[] };
      const okC = f2(c1.cagr) === f2(ref.rm1c[0]) && f2(c1.mdd) === f2(ref.rm1c[1]), okR = ref.rm1 ? f2(s1.cagr) === f2(ref.rm1[0]) && f2(s1.mdd) === f2(ref.rm1[1]) : true;
      console.log(`[점검 3] RM1 재현(${std}): RM1C 연속 ${f2(c1.cagr)} / ${f2(c1.mdd)} (기록 ${ref.rm1c.join(" / ")}) → ${okC ? "일치" : "불일치"}${ref.rm1 ? ` | RM1 단독 ${f2(s1.cagr)} / ${f2(s1.mdd)} (기록 ${ref.rm1.join(" / ")}) → ${okR ? "일치" : "불일치"}` : ` | RM1 단독 ${f2(s1.cagr)} / ${f2(s1.mdd)}(이 데이터 표준의 기록 없음)`}`);
      if (!okC) fails.push(`RM1C 재현 불일치(${std})`);
      if (!okR) fails.push(`RM1 재현 불일치(${std})`);
    }
    // [점검 4] 손절 100%(발동 불가) RM1S = RM1(일별 수익률까지)
    {
      const never = runS(rms, { ...RM1S_P0, stop: 1 }, cS, null, { lag: 1, detail: true });
      let mx = 0;
      if (never.dates.length !== rm1.dates.length) fails.push("RM1S(손절 없음)와 RM1의 날짜 축이 다르다");
      else for (let k = 0; k < never.ret.length; k++) mx = Math.max(mx, Math.abs(never.ret[k] - rm1.ret[k]));
      console.log(`[점검 4] 손절 없는 RM1S(손절 100%) ↔ RM1 일수익률 최대 차이 ${mx.toExponential(2)}%p, 손절 발동 ${rmsLog.length}건, 체결 있는 날 ${never.turn.length} vs ${rm1.turn.length}일`);
      if (!(mx < 1e-9)) fails.push(`RM1S(손절 없음) ≠ RM1 (최대 차이 ${mx})`);
      if (rmsLog.length) fails.push(`손절 100%인데 발동 ${rmsLog.length}건`);
      // 하루 지연(lag 2)에서도 손절 없는 RM1S는 지연된 RM1과 같아야 한다(월 중 신호·유지 표지가 지연 경로에서 RM1을 바꾸지 않는지)
      const never2 = runS(rms, { ...RM1S_P0, stop: 1 }, cS, null, { lag: 2, detail: true }), rm1d = runS(RM1, RM1.P0, cS, null, { lag: 2, detail: true });
      let mx2 = 0;
      if (never2.dates.length !== rm1d.dates.length) fails.push("지연 RM1S(손절 없음)와 지연 RM1의 날짜 축이 다르다");
      else for (let k = 0; k < never2.ret.length; k++) mx2 = Math.max(mx2, Math.abs(never2.ret[k] - rm1d.ret[k]));
      console.log(`[점검 4b] 하루 지연(lag 2): 손절 없는 RM1S ↔ RM1 일수익률 최대 차이 ${mx2.toExponential(2)}%p, 진입 ${never2.entryCs.length} vs ${rm1d.entryCs.length}건, 닫힌 거래 ${never2.trades.length} vs ${rm1d.trades.length}건, 보유일 1일 거래 ${never2.trades.filter((x) => x.exitC - x.entryC <= 1).length} vs ${rm1d.trades.filter((x) => x.exitC - x.entryC <= 1).length}건`);
      if (!(mx2 < 1e-9)) fails.push(`지연(lag 2) RM1S(손절 없음) ≠ RM1 (최대 차이 ${mx2})`);
    }
    // [점검 5] 손절 조건 독립 재계산 + 구조
    {
      const run = runS(rms, RM1S_P0, cS, null, { lag: 1, detail: true }), log = [...rmsLog];
      const hmax = Math.max(...run.nPos.map((x, k) => x - (run.nDefer[k] ?? 0)));
      console.log(`[점검 5] RM1S: 보유 종목 수 최대(순연 제외) ${hmax} (목표 ${RM1S_P0.n}) | 첫 체결일 ${CAL[run.entryCs[0]]} (신호일 다음 거래일 ${CAL[cS + 1]}) | 진입 ${run.entryCs.length}건 | 손절 발동 ${log.length}건`);
      if (hmax > RM1S_P0.n) fails.push(`RM1S 보유 종목 수 ${hmax} > ${RM1S_P0.n}`);
      if (run.entryCs[0] !== undefined && run.entryCs[0] !== cS + 1) fails.push(`RM1S 첫 체결일 ${CAL[run.entryCs[0]]} ≠ ${CAL[cS + 1]}`);
      const all = [...run.trades, ...run.open];
      let nOk = 0, nNoTrade = 0, nBad = 0;
      for (const ev of log) {
        const t = all.find((x) => x.code === ev.code && x.entryC <= ev.c && ev.c <= x.exitC);
        if (!t) { nNoTrade++; continue; }
        const s = h.byCode.get(ev.code) as S;
        let pk = Number.NEGATIVE_INFINITY, early = false;
        for (let k = t.entryC; k <= ev.c; k++) {
          const i = s.idx.get(CAL[k]);
          if (i === undefined) continue;
          pk = Math.max(pk, s.close[i]);
          if (k < ev.c && s.close[i] <= pk * (1 - RM1S_P0.stop)) early = true;
        }
        const ie = s.idx.get(CAL[ev.c]);
        if (ie !== undefined && s.close[ie] <= pk * (1 - RM1S_P0.stop) && !early) nOk++; else nBad++;
      }
      console.log(`[점검 5] 손절 조건 독립 재계산: 발동 ${log.length}건 중 일치 ${nOk}건 · 불일치 ${nBad}건 · 거래 구간을 못 찾음 ${nNoTrade}건`);
      if (nBad || nNoTrade) fails.push(`손절 독립 재계산 불일치 ${nBad}건·거래 없음 ${nNoTrade}건`);
      // 월 중 체결은 손절 다음 거래일뿐인지
      const stopDays = new Set(log.map((e) => e.c + 1)), idxOf = new Map(CAL.map((d, k) => [d, k] as [string, number])), meNext = new Set([...meSet].flatMap((x) => [x + 1, x + 2]));
      const unexplained = run.turn.map((x) => idxOf.get(x.d) as number).filter((c) => !stopDays.has(c) && !stopDays.has(c - 1) && !meNext.has(c));
      console.log(`[점검 5] RM1S 체결일 ${run.turn.length}일 중 월말 다음 거래일·손절 다음 거래일이 아닌 날 ${unexplained.length}일(거래정지로 밀린 체결 등)`);
      if (unexplained.length > Math.max(5, run.turn.length * 0.03)) fails.push(`RM1S 월 중 설명되지 않는 체결 ${unexplained.length}일`);
      // RM1SC 월 재조정 경로
      const sat = slFromRun(run);
      if (coreFull.dates.length !== sat.dates.length || coreFull.dates.some((x, k) => x !== sat.dates[k])) fails.push("RM1SC 날짜 축");
      else console.log(`[점검 5] RM1SC 날짜 축: 코어 ${coreFull.dates[0]}~${coreFull.dates[coreFull.dates.length - 1]}(${coreFull.dates.length}일) = 위성 일치`);
      const a = combineN([coreFull, sat], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, null).run.ret, b = combine2(coreFull, sat, B5_CORE_W, CS_MOVE_COST).run.ret;
      let mxd = 0;
      for (let k = 0; k < a.length; k++) mxd = Math.max(mxd, Math.abs(a[k] - b[k]));
      const sig = [...new Set(monthEndIdx.filter((c) => c > cS).map((c) => CAL[c]))];
      console.log(`[점검 5] 월 리밸런스 경로: combineN(매일) ↔ combine2 일수익률 최대 차이 ${mxd.toExponential(2)}%p | 월 재조정 신호일 ${sig.length}개(${sig[0]}~${sig[sig.length - 1]})`);
      if (!(mxd < 1e-9)) fails.push(`combineN(매일) ≠ combine2 (최대 차이 ${mxd})`);
    }
    // [점검 6] 손절 수준별 발동 건수(성과 아님)
    for (const [lb, ch] of [["손절 -20%(기본)", {}], ...RM1S_NB] as [string, Partial<RmsP>][]) { runS(rms, { ...RM1S_P0, ...ch }, cS, null, { lag: 1 }); console.log(`[점검 6] ${lb}: 손절 발동 ${rmsLog.length}건`); }
    console.log(`\n정보용 항목 구현 목록(시험 출력에서 이 머리표로 대조): [R3] 연도별 069500·DS6·DS13L 대비 승패 · [R4] 승률·손익비·기대값 · [R5] 나란히 비교 표(DS6·DS13L·RM1·RM1C) · [R6] 연 회전율·비용 · [R7] 상위 10개 거래 손익 비중 · [S1] 손절 발동 횟수와 손절 후 다음 달 수익 · [S2] 평균 현금 비중(평가 출력의 "평균 투자 비중" 줄) · [S3] 삼성전자·SK하이닉스 평균 비중 · [S4] VB1 MDD 구간(2018-01-29~2020-03-23) 구간 수익 · [S5] 하루 지연(C) · [S6] 의심 종목-일 처리 없음 비교(sinfo) · [S7] 누적 시험·우연 통과 기대(요약)`);
    if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.map((x) => `  - ${x}`).join("\n")}`); throw new Error("사전 점검 실패 — 시험하지 않고 중단해 보고한다"); }
    console.log(`\n잔차 모멘텀 손절 사전 점검 통과(RM1S·RM1SC 성과는 계산·출력하지 않았다; DS6·RM1 재현 줄은 환경 확인용) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "sinfo") {
    // 정보용(시험 아님, 시험 번호·게이트 없음): RM1S·RM1SC·RM1·RM1C·DS13L 기준 실행의 구간별 CAGR/MDD — 의심 종목-일 0% 처리 유무 비교용.
    const rms = mkRMS("RM1S", RM1S_P0, RM1S_NB), cS = startOf(rms, false), Wx = windowsFor(cS), coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, Wx.FULL.from), sigSet = new Set(monthEndIdx.filter((c) => c > cS).map((c) => CAL[c]));
    if (cS !== startOf(RM1, false)) throw new Error("RM1S 첫 신호일 ≠ RM1 — 중단");
    const rmsRun = runS(rms, RM1S_P0, cS, null, { lag: 1, detail: true }), rm1 = runS(RM1, RM1.P0, cS, null, { lag: 1, detail: true });
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [
      { nm: "RM1", run: rm1 }, { nm: "RM1C", run: combine2(coreFull, slFromRun(rm1), B5_CORE_W, CS_MOVE_COST).run }, { nm: "RM1S", run: rmsRun },
      { nm: "RM1SC", run: combineN([coreFull, slFromRun(rmsRun)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run },
      { nm: "DS13L", run: d13Of("LV1", cS, Wx).base.res.run }, { nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run },
    ];
    console.log(`\n=== [S6] 정보용: ${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 적용(${suspectLog.length}건)` : "의심 종목-일 처리 없음"} — CAGR % / MDD % (같은 구간 ${Wx.FULL.from}~) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "sinfo2") {
    // 정보용(시험 아님, 판정 변경 없음, RM1SC 후속 점검): ① 월 신호일 5·10거래일 앞당김 ② RM1SC·DS13L·DS13M 일간 상관과 연도별 승패표 ③ 손절 발동이 몰린 연도와 그때 현금 비중. (삼성전자·SK하이닉스 수익 0은 sinfo + NEUTRALIZE_CODES.)
    const rms0 = mkRMS("RM1S", RM1S_P0, RM1S_NB), cS = startOf(rms0, false), Wx = windowsFor(cS), from = Wx.FULL.from;
    if (cS !== startOf(RM1, false)) throw new Error("RM1S 첫 신호일 ≠ RM1 — 중단");
    const base = rm1scOf(cS, Wx), events = [...rmsLog];
    const bRun = { dates: h.bhP.dates, ret: h.bhP.ret };
    // [F1] 월 신호일 앞당김
    const shifts = [0, 5, 10].map((sh) => ({ sh, run: sh === 0 ? base.res.run : rm1scOf(cS, Wx, { shift: sh }).res.run }));
    console.log(`\n=== [F1] 정보용 견고성 점검: 월 신호일(RM1 신호·월말 손절 겹침 처리·하위 계좌 간 재조정 신호)을 마지막 거래일에서 5·10거래일 앞당김 — CAGR % / MDD % (같은 구간 ${from}~, 보정 + 0% 처리 데이터; 첫 신호일 ${CAL[cS]}과 코어(일별 규칙)·손절(일별 규칙)은 그대로) ===`);
    console.log(`| 구간 | 069500 | RM1SC 0 | −5일 | −10일 |\n|---|---|---|---|---|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${f2(h.st(bRun, w).cagr)} / ${f2(h.st(bRun, w).mdd)} | ${shifts.map((x) => `${f2(h.st(x.run, w).cagr)} / ${f2(h.st(x.run, w).mdd)}`).join(" | ")} |`);
    const f0 = h.st(shifts[0].run, Wx.FULL);
    console.log(`연속 CAGR 차이(기준 대비 %p): ${shifts.slice(1).map((x) => `−${x.sh}일 ${sg(h.st(x.run, Wx.FULL).cagr - f0.cagr)}(MDD ${sg(h.st(x.run, Wx.FULL).mdd - f0.mdd)}%p)`).join(" · ")} | CAGR 차이 1.5%p 초과 ${shifts.slice(1).some((x) => Math.abs(h.st(x.run, Wx.FULL).cagr - f0.cagr) > 1.5) ? "있음" : "없음"}`);
    // [F2] 상관·연도별 승패
    const dL = d13Of("LV1", cS, Wx).base.res.run, dM = d13Of("MV1", cS, Wx).base.res.run, rm1 = runS(RM1, RM1.P0, cS, null, { lag: 1, detail: true });
    const rm1c = combine2(sliceSl(coreOf(2, undefined, 1, {}).sl, from), slFromRun(rm1), B5_CORE_W, CS_MOVE_COST).run;
    console.log(`\n=== [F2] RM1SC·DS13L·DS13M 등 일간 수익률 상관계수(공통 구간 ${from}~${h.dataEnd}, 정보용) ===`);
    {
      const mkSer = (name: string, r: { dates: string[]; ret: number[] }): { name: string; m: Map<string, number> } => ({ name, m: new Map(r.dates.map((d, i2) => [d, r.ret[i2]])) });
      const ser = [mkSer("RM1SC", base.res.run), mkSer("DS13L", dL), mkSer("DS13M", dM), mkSer("DS6", b6.res.run), mkSer("RM1C", rm1c), mkSer("RM1", rm1), mkSer("069500", bRun)];
      const dd = base.res.run.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), n = xs.length, mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i2 = 0; i2 < n; i2++) { sxy += (xs[i2] - mx) * (ys[i2] - my); sxx += (xs[i2] - mx) ** 2; syy += (ys[i2] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      console.log(`공통 ${dd.length}일\n| | ${ser.map((x) => x.name).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
      for (const x of ser) console.log(`| ${x.name} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
    }
    console.log(`\n=== [F2] RM1SC 연도별 수익률 % (069500·DS6·DS13L·DS13M 대비 승패) ===\n| 연도 | 069500 | DS6 | DS13L | DS13M | RM1SC | RM1SC − 069500 %p | − DS6 %p | − DS13L %p | − DS13M %p |\n|---|---|---|---|---|---|---|---|---|---|`);
    {
      const bh = BH_FROM(from), ex: number[][] = [[], [], [], []], d6 = { dates: b6.res.run.dates.filter((d) => d >= from), ret: b6.res.run.ret.filter((_, k) => b6.res.run.dates[k] >= from) };
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const a = h.yearRet(bh, y), c6 = h.yearRet(d6, y), cl = h.yearRet(dL, y), cm = h.yearRet(dM, y), cc = h.yearRet(base.res.run, y);
        ex[0].push(cc - a); ex[1].push(cc - c6); ex[2].push(cc - cl); ex[3].push(cc - cm);
        console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cl)} | ${f2(cm)} | ${f2(cc)} | ${sg(cc - a)} | ${sg(cc - c6)} | ${sg(cc - cl)} | ${sg(cc - cm)} |`);
      }
      console.log(`RM1SC 승·패 연수: 069500 대비 승 ${ex[0].filter((x) => x > 0).length} / 패 ${ex[0].filter((x) => x < 0).length}(평균 ${sg(avg(ex[0]))}%p) | DS6 대비 승 ${ex[1].filter((x) => x > 0).length} / 패 ${ex[1].filter((x) => x < 0).length}(평균 ${sg(avg(ex[1]))}%p) | DS13L 대비 승 ${ex[2].filter((x) => x > 0).length} / 패 ${ex[2].filter((x) => x < 0).length}(평균 ${sg(avg(ex[2]))}%p) | DS13M 대비 승 ${ex[3].filter((x) => x > 0).length} / 패 ${ex[3].filter((x) => x < 0).length}(평균 ${sg(avg(ex[3]))}%p)`);
    }
    // [F3] 손절이 몰린 연도와 현금 비중
    console.log(`\n=== [F3] 연도별 손절 발동 건수와 현금 비중(RM1S 위성 계좌 안·RM1SC 계좌 기준, 일 평균 %; 손절 -20%) ===\n| 연도 | 손절 발동 | 발동 비율(연 보유 종목-일 대비 ‰) | RM1S 현금 % | RM1SC 현금 % | RM1SC 연 수익 % | 069500 연 수익 % |\n|---|---|---|---|---|---|---|`);
    {
      const byY = new Map<string, number>(), cashS = new Map<string, number[]>(), cashC = new Map<string, number[]>(), posD = new Map<string, number>();
      for (const e of events) byY.set(CAL[e.c].slice(0, 4), (byY.get(CAL[e.c].slice(0, 4)) ?? 0) + 1);
      base.sat.dates.forEach((d, i2) => { const y = d.slice(0, 4); (cashS.get(y) ?? cashS.set(y, []).get(y) as number[]).push((1 - base.sat.inv[i2]) * 100); (cashC.get(y) ?? cashC.set(y, []).get(y) as number[]).push((1 - base.res.run.inv[i2]) * 100); posD.set(y, (posD.get(y) ?? 0) + base.sat.nPos[i2]); });
      const bh = BH_FROM(from);
      let tot = 0;
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const ys = String(y), n = byY.get(ys) ?? 0;
        tot += n;
        console.log(`| ${y} | ${n} | ${f2((n / Math.max(posD.get(ys) ?? 1, 1)) * 1000)} | ${f2(avg(cashS.get(ys) ?? [0]))} | ${f2(avg(cashC.get(ys) ?? [0]))} | ${f2(h.yearRet(base.res.run, y))} | ${f2(h.yearRet(bh, y))} |`);
      }
      const top = [...byY.entries()].sort((x, y2) => y2[1] - x[1]).slice(0, 4);
      console.log(`합계 ${tot}건, 발동이 많았던 해 ${top.map(([y, n]) => `${y} ${n}건`).join(" · ")} | 평균 현금 비중(전체 평균) RM1S ${f2(avg([...cashS.values()].flat()))}% · RM1SC ${f2(avg([...cashC.values()].flat()))}%`);
    }
    console.log(`\n정보용 실행 종료(시험 아님, 판정 변경 없음) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "egcov") {
    // ROE 변화 데이터 점검(집계만, 수익·신호 성과 계산 없음): 월말마다 BS1 적격 종목 중 ROE(지금)·ROE(1년 전)가 모두 "계산됨"인 비율 → 시작일 규칙(EG_COVERAGE_MIN) 적용.
    await loadEqTables();
    await loadRoe();
    const mes = monthEndIdx.filter((c) => egPrevC(c) >= 0);
    const rows = mes.map((c) => {
      const d = CAL[c], dp = CAL[egPrevC(c)], el = bsElig(c, B5_BS_P0), whyNow = new Map<RoeWhy, number>(), whyPrev = new Map<RoeWhy, number>();
      let nowOk = 0, prevOk = 0, both = 0;
      for (const code of el) {
        const a = roeOf(code, d, EG1_P0.maxAge), b = roeOf(code, dp, EG1_P0.maxAge);
        if (a.why === "ok") nowOk++; else whyNow.set(a.why, (whyNow.get(a.why) ?? 0) + 1);
        if (b.why === "ok") prevOk++; else whyPrev.set(b.why, (whyPrev.get(b.why) ?? 0) + 1);
        if (a.why === "ok" && b.why === "ok") both++;
      }
      const n = Math.max(el.length, 1);
      return { d, dp, n: el.length, nowOk, prevOk, both, rNow: nowOk / n, rPrev: prevOk / n, rBoth: both / n, whyNow, whyPrev };
    });
    console.log(`\n=== [E0] 월말별 ROE(지금)·ROE(1년 전) 계산 비율(BS1 적격 종목 수 기준; 계산됨 = Q1 roeAt "ok": 경과 ${EG1_P0.maxAge}일 이내 ∧ TTM 계산 가능 ∧ 자본 > 0 ∧ 순이익 TTM > 0) — 연도별 월평균과 처음 60% 근처 월 ===`);
    const byY = new Map<string, typeof rows>();
    for (const r of rows) { const y = r.d.slice(0, 4), a = byY.get(y) ?? []; a.push(r); byY.set(y, a); }
    for (const [y, a] of [...byY.entries()].sort()) console.log(`${y}: 월말 ${a.length}개 | 지금 ${f2(avg(a.map((x) => x.rNow)) * 100)}% · 1년 전 ${f2(avg(a.map((x) => x.rPrev)) * 100)}% · 둘 다 ${f2(avg(a.map((x) => x.rBoth)) * 100)}% | 둘 다 60% 이상 ${a.filter((x) => x.rBoth >= EG_COVERAGE_MIN).length}/${a.length}개월`);
    const first = rows.find((r) => r.rBoth >= EG_COVERAGE_MIN);
    console.log(`\n월별(2011~2014): 월말 | BS1 적격 | 지금 계산 | 1년 전 계산 | 둘 다 | 둘 다 비율`);
    for (const r of rows.filter((x) => x.d < "2014-01-01")) console.log(`${r.d} | ${r.n} | ${r.nowOk} | ${r.prevOk} | ${r.both} | ${f2(r.rBoth * 100)}%${first && r.d === first.d ? "  ← 처음 60% 이상" : ""}`);
    if (!first) { console.log(`\n시작일 규칙(둘 다 계산 비율 ≥ ${EG_COVERAGE_MIN * 100}%인 첫 월말) 충족 월 없음 — 시험하지 않고 멈춰 보고한다`); throw new Error("ROE 변화 시작일 규칙 충족 월 없음 — 중단"); }
    const after = rows.filter((x) => x.d >= first.d), dips = after.filter((x) => x.rBoth < EG_COVERAGE_MIN);
    const fmtWhy = (m: Map<RoeWhy, number>): string => [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(" · ");
    console.log(`\n시작일(규칙 적용 결과): **${first.d}**(1년 전 기준일 ${first.dp}) | BS1 적격 ${first.n}, 지금 계산 ${first.nowOk}, 1년 전 계산 ${first.prevOk}, 둘 다 ${first.both}(${f2(first.rBoth * 100)}%) | 지금 불가 사유 ${fmtWhy(first.whyNow)} | 1년 전 불가 사유 ${fmtWhy(first.whyPrev)}`);
    console.log(`시작일 이후 월말 ${after.length}개: 둘 다 비율 최소 ${f2(Math.min(...after.map((x) => x.rBoth)) * 100)}% 평균 ${f2(avg(after.map((x) => x.rBoth)) * 100)}% | 60% 미만으로 다시 떨어진 월 ${dips.length}개${dips.length ? `(${dips.slice(0, 12).map((x) => `${x.d} ${f2(x.rBoth * 100)}%`).join(", ")})` : ""}`);
    const cands = after.map((x) => egRowsAt(monthEndIdx.find((c) => CAL[c] === x.d) as number, egPrevC(monthEndIdx.find((c) => CAL[c] === x.d) as number)).length);
    console.log(`EG1 후보 수(시작일 이후 월말): 최소 ${Math.min(...cands)} · 평균 ${f2(avg(cands))} · 최대 ${Math.max(...cands)} | 30개 미만 월 ${cands.filter((x) => x < EG1_P0.n).length}개`);
    console.log(`\nROE 변화 데이터 점검 종료(성과 미계산) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "wrpre") {
    // 신고가 보유 사전 점검(WR1·WR1C 성과 미계산): 데이터 표준, 시작·구간, DS6·HM1·RM1SC 재현, 신호·진입·청산 독립 재계산(전수), 우선순위, 설명 안 되는 체결일, 보유 수·소멸 관례, WR1C 합성 경로.
    const fails: string[] = [];
    const P0 = WR1_P0, Wd = windowsFor(cW), E = env(cW), nCal = CAL.length, idxOf = new Map(CAL.map((d, k) => [d, k] as [string, number]));
    const hm1 = mkHM("HM1", HM1_P0, HM1_NB), cH = startOf(hm1, false), cR = startOf(RM1, false);
    console.log(`[점검 1] 데이터 표준: 가격 보정 ${PRICE_CORRECTION_ON ? "k200p17 적용" : "미적용"} · 의심 종목-일 0% 처리 ${ZERO_SUSPECT_ON ? `적용 ${suspectLog.length}건` : "미적용"} | 소멸 관례: TS1과 같은 슬롯 시뮬레이터(마지막 종가 청산, 거래정지·무행 청산 순연), 슬리피지 L_SLIPPAGE ${L_SLIPPAGE * 100}%`);
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) fails.push("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요)");
    console.log(`[점검 2] 신호 시작일 ${CAL[cW]}(기대 ${WR_START_SIGNAL}) | HM1 첫 신호일 ${CAL[cH]} · RM1 ${CAL[cR]} | 수익률 집계 ${Wd.FULL.from}~${h.dataEnd}(기대 시작 ${WR_START_FIRST_FILL}) | 구간 ${Wd.NW.map(([nm, w]) => `${nm} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")} | 신호 창 ${P0.win}거래일 앞 ${CAL[cW - P0.win]}(달력 인덱스 ${cW - P0.win}), 첫 평가일 이전 가격 이력으로 창이 채워져 평가 구간에 대기 현금 기간 없음`);
    if (cW < 0 || CAL[cW] !== WR_START_SIGNAL) fails.push(`신호 시작일 ${CAL[cW]} ≠ ${WR_START_SIGNAL}`);
    if (Wd.FULL.from !== WR_START_FIRST_FILL) fails.push(`수익률 집계 시작 ${Wd.FULL.from} ≠ ${WR_START_FIRST_FILL}`);
    if (cH !== cW || cR !== cW) fails.push(`HM1·RM1 첫 신호일(${CAL[cH]}·${CAL[cR]}) ≠ WR 신호 시작일 ${CAL[cW]}`);
    if (Wd.NW.length !== 3) fails.push(`구간 수 ${Wd.NW.length} ≠ 3`);
    if (cW - P0.win < 0) fails.push("신호 창이 달력 시작보다 길다");
    // [점검 3] 재현: DS6·HM1·069500·RM1SC (같은 2011-02-01 틀)
    {
      const s6 = h.st(b6.res.run, Wd.FULL), hr = runS(hm1, HM1_P0, cH, null, { lag: 1, detail: true }), sH = h.st(hr, Wd.FULL), sB = h.st(bhAll, Wd.FULL), sR = h.st(rm1scOf(cW, Wd).res.run, Wd.FULL);
      const eq = (s: { cagr: number; mdd: number }, r: readonly number[]): boolean => f2(s.cagr) === f2(r[0]) && f2(s.mdd) === f2(r[1]);
      const ok6 = true, okH = eq(sH, WR_REF.hm1), okB = eq(sB, WR_REF.bench), okR = eq(sR, WR_REF.rm1sc);
      console.log(`[점검 3] 재현(2011-02-01 틀): DS6(참고: 2011-02-01 틀 ${f2(s6.cagr)} / ${f2(s6.mdd)}; 기록 ${WR_REF.ds6.join(" / ")}는 2011-01-04 틀 값이라 이 틀과 다르다 — DS6 재현 판정은 위 "DS6 재현(환경 확인)" 줄, 불일치면 시작 전에 중단) | HM1 ${f2(sH.cagr)} / ${f2(sH.mdd)} (기록 ${WR_REF.hm1.join(" / ")}) → ${okH ? "일치" : "불일치"} | 069500 ${f2(sB.cagr)} / ${f2(sB.mdd)} (기록 ${WR_REF.bench.join(" / ")}) → ${okB ? "일치" : "불일치"} | RM1SC ${f2(sR.cagr)} / ${f2(sR.mdd)} (기록 ${WR_REF.rm1sc.join(" / ")}) → ${okR ? "일치" : "불일치"}`);
      if (!ok6) fails.push("DS6 재현 불일치");
      if (!okH) fails.push("HM1 재현 불일치");
      if (!okB) fails.push("069500 재현 불일치");
      if (!okR) fails.push("RM1SC 재현 불일치");
    }
    // [점검 4] 독립 재계산: 따로 짠 코드(달력 인덱스·al()·rank200 캐시 없이 종목 원행 날짜 문자열을 이진 탐색해 직접 훑음, K200P는 bruteRank)
    const lbDate = (a: string[], d: string): number => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < d) lo = m + 1; else hi = m; } return lo; };
    const indepSig = (c: number): string[] => {
      const out: string[] = [];
      if (c - P0.win < 0) return out;
      const d0 = CAL[c - P0.win], d1 = CAL[c - 1];
      for (const s of bruteRank(c)) {
        const ic = bsExact(s, c);
        if (ic < 0) continue;
        let n = 0, mx = Number.NEGATIVE_INFINITY;
        for (let j = lbDate(s.dates, d0); j < s.dates.length && s.dates[j] <= d1; j++) { n++; if (s.close[j] > mx) mx = s.close[j]; }
        if (n >= P0.minValid && s.close[ic] > mx) out.push(s.code);
      }
      return out;
    };
    const heldDay: Map<string, number>[] = [], Vd: number[] = [], none = new Map<string, number>();
    const run = simSlots(env(cW), wrCfg(P0), { candsOf: (c) => wrSignals(c, P0).map((s) => ({ s, code: s.code })), exitReason: wrExit(P0) }, { lag: 1, detail: true, onDay: (c, V, held) => { heldDay[c] = new Map(held); Vd[c] = V; } });
    // 4a 신호·진입(전 거래일 전수): 신호 목록(순서 포함) 독립 재계산 ↔ 모듈, 진입 종목 집합 ↔ (신호 중 보유 아닌 것을 시총 큰 순으로 빈 자리만큼, 다음 거래일 행·거래량 있는 것만)
    const proceedsAt = new Map<number, number>(), vEntryAt = new Map<number, number>();
    for (const t of run.trades) { proceedsAt.set(t.exitC, (proceedsAt.get(t.exitC) ?? 0) + t.proceeds); vEntryAt.set(t.entryC, t.vAtEntry); }
    let nCashSkip = 0, nVeApprox = 0;
    let nSigDays = 0, nSig = 0, nSigBad = 0, nEntBad = 0, nEntCashLtd = 0, nPrio = 0, nPrioOk = 0, nHaltSkip = 0, nNoRowSkip = 0, nEntCheck = 0, firstBad = "";
    const entries: { code: string; e: number }[] = [], expEntryDays = new Set<number>();
    for (let c = cW; c <= nCal - 2; c++) {
      const held = heldDay[c] ?? none, V = c === cW ? 1 : Vd[c];
      const mod = wrSignals(c, P0).map((s) => s.code), ind = indepSig(c);
      if (mod.length !== ind.length || mod.some((x, k) => x !== ind[k])) {
        nSigBad++; firstBad ||= `${CAL[c]} 신호 모듈 ${mod.length}개 ≠ 독립 ${ind.length}개`;
        if (nSigBad <= 6) {
          const diff = [...mod.filter((x) => !ind.includes(x)).map((x) => ["모듈에만", x] as const), ...ind.filter((x) => !mod.includes(x)).map((x) => ["독립에만", x] as const)];
          for (const [side, code] of diff) {
            const s = h.byCode.get(code) as S, a = al(s);
            let mxA = Number.NEGATIVE_INFINITY, n = 0, mxR = Number.NEGATIVE_INFINITY;
            for (let k = c - P0.win; k <= c - 1; k++) if (a[k] > mxA) mxA = a[k];
            for (let j = lbDate(s.dates, CAL[c - P0.win]); j < s.dates.length && s.dates[j] <= CAL[c - 1]; j++) { n++; if (s.close[j] > mxR) mxR = s.close[j]; }
            console.log(`[점검 4a 진단] ${CAL[c]} ${side} ${label(code)}: 오늘 종가 ${f2(s.close[bsExact(s, c)] ?? Number.NaN)} | 실제 행만 창 최고 ${f2(mxR)}(행 ${n}) | 앞채움 달력 값 창 최고 ${f2(mxA)}(nRows ${nRows(s, c - P0.win, c - 1)}) | K200P: 모듈 ${rank200(c).rank.has(code)} 독립 ${bruteRank(c).some((x) => x.code === code)}`);
          }
        }
      }
      if (ind.length) { nSigDays++; nSig += ind.length; }
      const cands = ind.filter((x) => !held.has(x)), free = P0.slots - held.size, exp: string[] = [];
      for (const code of cands) {
        if (exp.length >= free) break;
        const s = h.byCode.get(code) as S, j = bsExact(s, c + 1);
        if (j < 0) { nNoRowSkip++; continue; }
        if (s.vol[j] === 0) { nHaltSkip++; continue; }
        exp.push(code);
      }
      const after = heldDay[c + 1] ?? none, act = [...after.keys()].filter((x) => !held.has(x));
      for (const x of act) entries.push({ code: x, e: c + 1 });
      // 현금 반영: 체결일 시작 현금 = 판단일 종가 현금 + 그날 체결된 청산 대금, 1건당 min(5% × 진입 시 평가액, 남은 현금), 현금이 0이면 건너뜀(진입 시 평가액은 그날 닫힌/열린 거래의 vAtEntry, 없으면 그날 종가 평가액으로 근사)
      const cash0 = V - [...held.values()].reduce((a, x) => a + x, 0) + (proceedsAt.get(c + 1) ?? 0), Ve = vEntryAt.get(c + 1) ?? (Vd[c + 1] ?? V);
      if (!vEntryAt.has(c + 1) && act.length) nVeApprox++;
      let cashRem = cash0;
      const expC: string[] = [];
      for (const code of exp) { const amt = Math.min(WR_CAP * Ve, cashRem); if (!(amt > 1e-9 * Ve)) { nCashSkip++; continue; } expC.push(code); cashRem -= amt; }
      if (expC.length < exp.length) nEntCashLtd++;
      if (expC.length) expEntryDays.add(c + 1);
      const eqSet = expC.length === act.length && expC.every((x) => act.includes(x));
      if (cands.length > free) { nPrio++; if (eqSet) nPrioOk++; }
      nEntCheck += act.length;
      if (!eqSet) { nEntBad++; firstBad ||= `${CAL[c + 1]} 진입 모듈 [${act.join(",")}] ≠ 독립(현금 반영) [${expC.join(",")}] (보유 ${held.size}, 후보 ${cands.length}, 빈 자리 ${free}, 현금 ${f2((cash0 / Ve) * 100)}%)`; }
    }
    console.log(`[점검 4a] 신호·진입 독립 재계산(전 거래일 ${nCal - 1 - cW}일 전수): 신호 있는 날 ${nSigDays}일(신호 ${nSig}건) 중 신호 목록(순서 포함) 불일치 ${nSigBad}일 | 진입 ${entries.length}건(진입 검사 ${nEntCheck}건) 중 진입 집합 불일치 ${nEntBad}일(현금 반영: 현금 부족으로 후보 일부를 못 채운 날 ${nEntCashLtd}일·건너뜀 ${nCashSkip}건, 진입 시 평가액 근사 사용 ${nVeApprox}일) | 순연: 다음 거래일 행 없음 ${nNoRowSkip}건 · 거래량 0 ${nHaltSkip}건 | 시총 순서 우선순위가 실제로 작동한 날(신호 > 빈 자리) ${nPrio}일 중 일치 ${nPrioOk}일`);
    if (entries.length !== run.entryCs.length) fails.push(`진입 건수 ${entries.length} ≠ 시뮬레이터 진입 ${run.entryCs.length}`);
    if (nSigBad) fails.push(`신호 독립 재계산 불일치 ${nSigBad}일`);
    if (nEntBad) fails.push(`진입 독립 재계산 불일치 ${nEntBad}일`);
    if (entries.length < WR_RECALC_ENTRIES) fails.push(`진입 ${entries.length}건 < 요구 ${WR_RECALC_ENTRIES}건`);
    if (nPrio < WR_RECALC_PRIORITY_DAYS) fails.push(`우선순위 점검 가능일 ${nPrio}일 < 요구 ${WR_RECALC_PRIORITY_DAYS}일`);
    else if (nPrioOk !== nPrio) fails.push(`우선순위 불일치 ${nPrio - nPrioOk}일`);
    // 4b 진입 1건씩(200건 표본): 신호일 종가 > 직전 252거래일 최고 종가, 창 안 행 ≥ minValid, 체결일 행·거래량, 체결가·비중
    {
      const rngW = mulberry32(20261129), pool = [...entries], samp: { code: string; e: number }[] = [];
      while (samp.length < Math.min(WR_RECALC_ENTRIES, pool.length)) samp.push(pool.splice(Math.floor(rngW() * pool.length), 1)[0]);
      let okN = 0;
      const closedBy = new Map(run.trades.map((t) => [`${t.code}|${t.entryC}`, t]));
      const lines: string[] = [];
      for (const { code, e } of samp) {
        const s = h.byCode.get(code) as S, c = e - 1, ic = bsExact(s, c), ie = bsExact(s, e), d0 = CAL[c - P0.win], d1 = CAL[c - 1];
        let n = 0, mx = Number.NEGATIVE_INFINITY;
        for (let j = lbDate(s.dates, d0); j < s.dates.length && s.dates[j] <= d1; j++) { n++; if (s.close[j] > mx) mx = s.close[j]; }
        const t = closedBy.get(`${code}|${e}`);
        const ok = ic >= 0 && ie >= 0 && s.vol[ie] > 0 && n >= P0.minValid && s.close[ic] > mx && bruteRank(c).some((x) => x.code === code) && (!t || (Math.abs(t.entryAdj - s.close[ie]) <= 1e-9 * Math.max(1, s.close[ie]) && t.spend <= WR_CAP * t.vAtEntry * (1 + 1e-9)));
        if (ok) okN++; else fails.push(`진입 표본 불일치 ${code} ${CAL[e]}`);
        if (lines.length < 4) lines.push(`${label(code)} 신호 ${CAL[c]} 종가 ${f2(s.close[ic])} > 직전 ${P0.win}거래일 최고 ${f2(mx)}(창 안 행 ${n}) → 체결 ${CAL[e]}`);
      }
      console.log(`[점검 4b] 진입 표본 ${samp.length}건(전체 ${entries.length}건 중 무작위, 시드 20261129) 일치 ${okN}건 | 예: ${lines.join(" | ")}`);
    }
    // 4c 청산(보유 구간별 독립 재계산): 진입 체결일 종가부터 최고 종가를 추적해 최고 대비 −25% 이하가 되는 첫 판단일 → 다음 이후 첫 행·거래량>0 일 = 체결일, 소멸이면 마지막 행 다음 첫 거래일 폐지
    const ivs: { code: string; e: number; x: number | undefined }[] = [], openE = new Map<string, number>();
    for (let c = cW + 1; c < nCal; c++) {
      const prev = heldDay[c - 1] ?? none, cur = heldDay[c] ?? none;
      for (const code of prev.keys()) if (!cur.has(code)) { ivs.push({ code, e: openE.get(code) as number, x: c }); openE.delete(code); }
      for (const code of cur.keys()) if (!prev.has(code)) openE.set(code, c);
    }
    for (const [code, e] of openE) ivs.push({ code, e, x: undefined });
    const expExit = (code: string, e: number): { kind: "stop" | "delist" | "open"; day?: number; dec?: number } => {
      const s = h.byCode.get(code) as S, j0 = bsExact(s, e), lastD = s.dates[s.dates.length - 1], vanished = lastD < E.endedBefore;
      let pk = Number.NEGATIVE_INFINITY, kDec = -1;
      for (let r = j0; r < s.dates.length; r++) {
        pk = Math.max(pk, s.close[r]);
        const kc = idxOf.get(s.dates[r]);
        if (kc !== undefined && kc + 1 < nCal && s.close[r] <= pk * (1 - P0.stop)) { kDec = kc; break; }
      }
      if (kDec >= 0) {
        for (let cc = kDec + 1; cc < nCal; cc++) {
          const rr = bsExact(s, cc);
          if (rr >= 0 && s.vol[rr] > 0) return { kind: "stop", day: cc, dec: kDec };
          if (rr < 0 && CAL[cc] > lastD && vanished) return { kind: "delist", day: cc };
        }
        return { kind: "open" };
      }
      if (vanished) { for (let cc = e + 1; cc < nCal; cc++) if (CAL[cc] > lastD) return { kind: "delist", day: cc }; }
      return { kind: "open" };
    };
    {
      const tradeBy = new Map(run.trades.map((t) => [`${t.code}|${t.entryC}|${t.exitC}`, t]));
      let nStop = 0, nDel = 0, nOpen = 0, bad = 0, nDefer = 0;
      const expExitDays = new Set<number>(), lines: string[] = [];
      for (const iv of ivs) {
        const ex = expExit(iv.code, iv.e);
        if (ex.day !== undefined) expExitDays.add(ex.day);
        const okKind = iv.x === undefined ? ex.kind === "open" : ex.kind !== "open" && ex.day === iv.x;
        let okTr = true;
        if (iv.x !== undefined) {
          const t = tradeBy.get(`${iv.code}|${iv.e}|${iv.x}`), s = h.byCode.get(iv.code) as S;
          if (!t) okTr = false;
          else if (ex.kind === "stop") { okTr = t.reason.startsWith("손절") && Math.abs(t.exitAdj - s.close[bsExact(s, iv.x)]) <= 1e-9 * Math.max(1, t.exitAdj); if (ex.dec !== undefined && iv.x - ex.dec > 1) nDefer++; }
          else okTr = t.reason === "폐지" && Math.abs(t.exitAdj - s.close[s.close.length - 1]) <= 1e-9 * Math.max(1, t.exitAdj);
        }
        if (iv.x === undefined) nOpen++; else if (ex.kind === "stop") nStop++; else nDel++;
        if (!okKind || !okTr) { bad++; if (bad <= 5) fails.push(`청산 독립 재계산 불일치 ${iv.code} 진입 ${CAL[iv.e]} 모듈 ${iv.x === undefined ? "보유 중" : CAL[iv.x]} 독립 ${ex.kind}${ex.day !== undefined ? ` ${CAL[ex.day]}` : ""}`); }
        else if (lines.length < 4 && ex.kind === "stop") lines.push(`${label(iv.code)} 진입 ${CAL[iv.e]} → 체결 ${CAL[iv.x as number]}`);
      }
      const reasons = new Map<string, number>();
      for (const t of run.trades) { const k = t.reason.startsWith("손절") ? "손절" : t.reason; reasons.set(k, (reasons.get(k) ?? 0) + 1); }
      console.log(`[점검 4c] 청산 독립 재계산: 보유 구간 ${ivs.length}건(닫힌 ${nStop + nDel}건: 손절 ${nStop} · 폐지 ${nDel} / 보유 중 ${nOpen}건) 전수 중 불일치 ${bad}건 | 손절 체결이 판단 다음 거래일이 아닌(거래정지·무행 순연) 건 ${nDefer}건 | 청산 사유 ${[...reasons.entries()].map(([k, v]) => `${k} ${v}`).join(" · ")}(손절·폐지 외 사유 없어야 함) | 예: ${lines.join(" | ")}`);
      if (ivs.length - nOpen < WR_RECALC_EXITS) fails.push(`청산 ${ivs.length - nOpen}건 < 요구 ${WR_RECALC_EXITS}건`);
      if ([...reasons.keys()].some((k) => k !== "손절" && k !== "폐지")) fails.push("손절·폐지 외 청산 사유 발견");
      if (run.trades.length !== nStop + nDel) fails.push(`닫힌 거래 ${run.trades.length} ≠ 구간 ${nStop + nDel}`);
      // 설명 안 되는 체결일: 시뮬레이터가 체결한 날 ↔ 독립 계산의 진입 체결일(신호 다음 거래일) ∪ 청산 체결일. HM1·RM1SC 자체의 거래정지 체결 지연은 이 점검에서 제외(사전등록 6-4).
      const turnDays = new Set(run.turn.map((x) => idxOf.get(x.d) as number)), exp = new Set([...expEntryDays, ...expExitDays]);
      const unexplained = [...turnDays].filter((x) => !exp.has(x)), missing = [...exp].filter((x) => !turnDays.has(x));
      console.log(`[점검 4d] 체결일: 시뮬레이터 체결 ${turnDays.size}일 중 독립 계산(신호 다음 거래일 ∪ 손절·폐지 체결일)으로 설명 안 되는 날 ${unexplained.length}일 · 독립 계산에만 있는 날 ${missing.length}일 (HM1·RM1SC 자체 거래정지 체결 지연은 제외)`);
      if (unexplained.length) fails.push(`설명 안 되는 체결일 ${unexplained.length}일 (예 ${unexplained.slice(0, 3).map((x) => CAL[x]).join(", ")})`);
      if (missing.length) fails.push(`독립 계산에만 있는 체결일 ${missing.length}일 (예 ${missing.slice(0, 3).map((x) => CAL[x]).join(", ")})`);
    }
    // 4e 구조: 보유 수·비중·첫 체결일·소멸 관례
    {
      const hmax = Math.max(...[...heldDay.keys()].filter((k) => heldDay[k]).map((k) => heldDay[k].size)), firstE = entries.length ? Math.min(...entries.map((x) => x.e)) : -1;
      const sp = run.trades.map((t) => t.spend / t.vAtEntry), full = sp.filter((x) => x >= WR_CAP * (1 - 1e-9)).length;
      console.log(`[점검 4e] 보유 종목 수 최대 ${hmax}(상한 ${P0.slots}) | 첫 체결일 ${CAL[firstE]}(신호일 다음 거래일 ${CAL[cW + 1]}) | 닫힌 거래의 진입 금액 ÷ 진입 시 평가액: 최대 ${f2(Math.max(...sp) * 100)}%(상한 ${WR_CAP * 100}%, 매수 비용 별도) · 5% 전액 배정 ${full}건/${sp.length}건 | 평균 투자 비중 ${f2(avg(run.inv) * 100)}%(현금 ${f2((1 - avg(run.inv)) * 100)}%) | 소멸 관례: 폐지 ${run.trades.filter((t) => t.reason === "폐지").length}건은 마지막 종가로 청산(TS1·슬롯 시뮬레이터 관례, 추가 전액 손실 가정 없음)`);
      if (hmax > P0.slots) fails.push(`보유 종목 수 ${hmax} > ${P0.slots}`);
      if (firstE !== cW + 1) fails.push(`첫 체결일 ${CAL[firstE]} ≠ ${CAL[cW + 1]}`);
      if (!(Math.max(...sp) <= WR_CAP * (1 + 1e-9))) fails.push("진입 금액이 5%를 넘는 거래가 있다");
    }
    // [점검 5] WR1C 합성 경로
    {
      const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, Wd.FULL.from), sat = slFromRun(run as unknown as RebalRun);
      if (coreFull.dates.length !== sat.dates.length || coreFull.dates.some((x, k) => x !== sat.dates[k])) fails.push("WR1C 날짜 축");
      else console.log(`[점검 5] WR1C 날짜 축: 코어 ${coreFull.dates[0]}~${coreFull.dates[coreFull.dates.length - 1]}(${coreFull.dates.length}일) = 위성 일치`);
      if (WR1C_W[0] !== B5_CORE_W || WR1C_W[0] + WR1C_W[1] !== 1) fails.push(`WR1C 비중 ${WR1C_W.join("/")} ≠ 코어 ${B5_CORE_W}`);
      const a = combineN([coreFull, sat], [WR1C_W[0], WR1C_W[1]], CS_MOVE_COST, null).run.ret, b = combine2(coreFull, sat, WR1C_W[0], CS_MOVE_COST).run.ret;
      let mxd = 0;
      for (let k = 0; k < a.length; k++) mxd = Math.max(mxd, Math.abs(a[k] - b[k]));
      const sig = [...new Set(monthEndIdx.filter((c) => c > cW).map((c) => CAL[c]))], mm = combineN([coreFull, sat], [WR1C_W[0], WR1C_W[1]], CS_MOVE_COST, new Set(sig)), yrs = (Date.parse(h.dataEnd) - Date.parse(Wd.FULL.from)) / 86_400_000 / 365.25;
      console.log(`[점검 5] 월 리밸런스 경로: combineN(매일) ↔ combine2 일수익률 최대 차이 ${mxd.toExponential(2)}%p | 월 재조정 신호일 ${sig.length}개(${sig[0]}~${sig[sig.length - 1]}) | 월 리밸런스 이동 금액 연 ${f2((mm.moved.reduce((s2, x) => s2 + x, 0) * 100) / yrs)}%(이동 비용 ${CS_MOVE_COST * 100}%) | 위성(WR1)은 slFromRun 일수익률 그대로 쓰며 월 리밸에서 위성 내부 종목을 건드리지 않음(코어:위성 비율만 이동)`);
      if (!(mxd < 1e-9)) fails.push(`combineN(매일) ≠ combine2 (최대 차이 ${mxd})`);
      if (mm.wEnd.length && Math.abs(mm.wEnd[0].reduce((x, y) => x + y, 0) - 1) > 1e-9) fails.push("WR1C 첫날 비중 합 ≠ 1");
    }
    // [점검 6] 이웃값 신호·진입 수(성과 아님)
    for (const [lb, ch] of WR_NB) { const r = runWR({ ...P0, ...ch }, { lag: 1 }); console.log(`[점검 6] 이웃 ${lb}: 진입 ${r.entryCs.length}건 · 닫힌 거래 ${r.trades.length}건 · 손절 ${r.trades.filter((t) => t.reason.startsWith("손절")).length}건`); if (r.entryCs.length < 1) fails.push(`이웃 ${lb} 진입 0건`); }
    console.log(`\n정보용 항목 구현 목록(시험 출력에서 이 머리표로 대조): [R3] 연도별 069500·DS6·DS13L 대비 승패 · [R4] 승률·손익비·기대값 · [R5] 나란히 비교 표(069500·DS6·DS13L·RM1SC·HM1·WR1·WR1C) · [R6] 연 회전율·비용 · [R7] 상위 10개 거래 손익 비중 · [W1] 손절 수·손절 시 고점 대비 반납 폭·평균 보유 일수(평가 출력의 "WR1 보고" 줄) · [W2] 평균 보유 종목 수·현금 비중(같은 줄) · [W3] 삼성전자·SK하이닉스 보유·평균 비중 · [W4] VB1 MDD 구간 구간 수익 · [W5] 하루 지연(C) · [W6] 일간 상관 · [W7] 의심 종목-일 처리 없음 비교(wrinfo) · [W8] 삼성전자·SK하이닉스 수익 0 비교(wrinfo + NEUTRALIZE_CODES) · [W9] 누적 시험·우연 통과 기대(요약)`);
    if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.slice(0, 40).map((x) => `  - ${x}`).join("\n")}${firstBad ? `\n  (첫 불일치: ${firstBad})` : ""}`); throw new Error("사전 점검 실패 — 시험하지 않고 중단해 보고한다"); }
    console.log(`\n신고가 보유 사전 점검 통과(WR1·WR1C 성과는 계산·출력하지 않았다; DS6·HM1·RM1SC 재현 줄은 환경 확인용) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "wrinfo") {
    // 정보용(시험 아님): WR1·WR1C·HM1·RM1SC·DS13L·DS6·069500 기준 실행의 구간별 CAGR/MDD — 의심 종목-일 0% 처리 유무(zero=0) 또는 삼성전자·SK하이닉스 수익 0(neutralize) 비교용.
    const Wx = windowsFor(cW), from = Wx.FULL.from, hm1 = mkHM("HM1", HM1_P0, HM1_NB);
    const wrRun = runWR(WR1_P0, { lag: 1, detail: true });
    const sigSet = new Set(monthEndIdx.filter((c) => c > cW).map((c) => CAL[c]));
    const wrc = combineN([sliceSl(coreOf(2, undefined, 1, {}).sl, from), slFromRun(wrRun as unknown as RebalRun)], [WR1C_W[0], WR1C_W[1]], CS_MOVE_COST, sigSet).run;
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [
      { nm: "WR1", run: wrRun }, { nm: "WR1C", run: wrc }, { nm: "HM1", run: runS(hm1, HM1_P0, cW, null, { lag: 1, detail: true }) }, { nm: "RM1SC", run: rm1scOf(cW, Wx).res.run },
      { nm: "DS13L", run: d13Of("LV1", cW, Wx).base.res.run }, { nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run },
    ];
    console.log(`\n=== [W7·W8] 정보용: ${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 적용(${suspectLog.length}건)` : "의심 종목-일 처리 없음"}${NEUTRALIZE_ON ? ` · 수익 0 처리 종목 ${process.env.NEUTRALIZE_CODES ?? ""}(가격 수익만 0으로 둔 중립화)` : ""} — CAGR % / MDD % (같은 구간 ${from}~) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "cfpre") {
    // 코어 필터 사전 점검(CF1·CF2 성과 미계산): 데이터 표준·시작·재현(DS6·DS13L·RM1SC), 필터 끔 불변식(기본·하루 지연), 필터 상태·전환 독립 재계산, 구조(노출 일치·보유 수·필터 이전 구간 동일·이웃 전환 수).
    const fails: string[] = [];
    const Wd = windowsFor(cW), P0 = CF_P0, f0 = cfOpt(P0), fHold = cfOpt(P0, { forceHold: true });
    console.log(`[점검 1] 데이터 표준: 가격 보정 ${PRICE_CORRECTION_ON ? "k200p17 적용" : "미적용"} · 의심 종목-일 0% 처리 ${ZERO_SUSPECT_ON ? `적용 ${suspectLog.length}건` : "미적용"} | 소멸 관례: 코어·위성 모두 기존과 같음(코어 소멸 종목은 마지막 종가 청산, 현금 몫은 코어 현금)`);
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) fails.push("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요)");
    console.log(`[점검 2] 신호 시작일 ${CAL[cW]}(기대 ${CF_START_SIGNAL}) | 수익률 집계 ${Wd.FULL.from}~${h.dataEnd}(기대 시작 ${CF_START_FIRST_FILL}) | 구간 ${Wd.NW.map(([nm, w]) => `${nm} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    if (CAL[cW] !== CF_START_SIGNAL) fails.push(`신호 시작일 ${CAL[cW]} ≠ ${CF_START_SIGNAL}`);
    if (Wd.FULL.from !== CF_START_FIRST_FILL) fails.push(`수익률 집계 시작 ${Wd.FULL.from} ≠ ${CF_START_FIRST_FILL}`);
    // [점검 3] 재현
    const d13 = d13Of("LV1", cW, Wd), rm1sc = rm1scOf(cW, Wd);
    {
      const s6 = h.st(b6.res.run, Wd.FULL), sD = h.st(d13.base.res.run, Wd.FULL), sR = h.st(rm1sc.res.run, Wd.FULL);
      const eq = (s: { cagr: number; mdd: number }, r: readonly number[]): boolean => f2(s.cagr) === f2(r[0]) && f2(s.mdd) === f2(r[1]);
      const okD = eq(sD, CF_REF.ds13l), okR = eq(sR, CF_REF.rm1sc);
      console.log(`[점검 3] 재현(2011-02-01 틀, 시험 표준): DS13L ${f2(sD.cagr)} / ${f2(sD.mdd)} (기록 ${CF_REF.ds13l.join(" / ")}) → ${okD ? "일치" : "불일치"} | RM1SC ${f2(sR.cagr)} / ${f2(sR.mdd)} (기록 ${CF_REF.rm1sc.join(" / ")}) → ${okR ? "일치" : "불일치"} | DS6(2011-02-01 틀 참고 ${f2(s6.cagr)} / ${f2(s6.mdd)}; 기록 ${CF_REF.ds6Full.join(" / ")}는 2011-01-04 틀 값 — 판정은 위 "DS6 재현(환경 확인)" 줄, 불일치면 시작 전에 중단)`);
      if (!okD) fails.push("DS13L 재현 불일치");
      if (!okR) fails.push("RM1SC 재현 불일치");
    }
    // [점검 4] 불변식: 필터를 끄면(필터 옵션 없음 = 위 재현으로 대체, 그리고 필터 기구는 거치되 항상 "보유") 기본·하루 지연 경로 모두 일별 수익률까지 같다
    {
      const mx = (a: number[], b: number[]): number => { if (a.length !== b.length) return Number.POSITIVE_INFINITY; let m = 0; for (let k = 0; k < a.length; k++) m = Math.max(m, Math.abs(a[k] - b[k])); return m; };
      const dH = d13Of("LV1", cW, Wd, 0, fHold);
      for (const lag of [1, 2]) {
        const ref = lag === 1 ? d13.base : d13.build({ lag }), got = lag === 1 ? dH.base : dH.build({ lag });
        const m1 = mx(got.res.run.ret, ref.res.run.ret), mc = Math.max(mx(got.sls[0].ret, ref.sls[0].ret), mx(got.sls[0].costFrac, ref.sls[0].costFrac), mx(got.sls[0].nPos, ref.sls[0].nPos), mx(got.sls[0].turn, ref.sls[0].turn));
        const rRef = rm1scOf(cW, Wd, { lag }), rGot = rm1scOf(cW, Wd, { lag, coreFilter: fHold }), m2 = mx(rGot.res.run.ret, rRef.res.run.ret);
        console.log(`[점검 4] 불변식(${lag === 1 ? "기본 경로" : "하루 지연 경로"}): CF1(필터 항상 보유) ↔ DS13L 일수익률 최대 차이 ${m1.toExponential(2)}%p(코어 단독 일수익·비용·보유 수·회전 ${mc.toExponential(2)}) | CF2(필터 항상 보유) ↔ RM1SC ${m2.toExponential(2)}%p`);
        if (!(m1 < CF_INVARIANT_TOL) || !(mc < CF_INVARIANT_TOL)) fails.push(`CF1(필터 끔) ≠ DS13L (lag ${lag}, 최대 차이 ${m1}·코어 ${mc})`);
        if (!(m2 < CF_INVARIANT_TOL)) fails.push(`CF2(필터 끔) ≠ RM1SC (lag ${lag}, 최대 차이 ${m2})`);
      }
    }
    // [점검 5] 코어 필터 상태·전환 독립 재계산(따로 짠 코드: 종가 행을 날짜 문자열로 이진 탐색해 직접 훑음) + 노출 일치(onDay)
    const lbD = (a: string[], d: string): number => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < d) lo = m + 1; else hi = m; } return lo; };
    const indepMa = (s: S, c: number, P: CfP): number => {
      if (c - P.win + 1 < 0) return Number.NaN;
      const d0 = CAL[c - P.win + 1], d1 = CAL[c];
      let sum = 0, n = 0;
      for (let j = lbD(s.dates, d0); j < s.dates.length && s.dates[j] <= d1; j++) { sum += s.close[j]; n++; }
      return n >= Math.ceil(P.win * P.minValidFrac) ? sum / n : Number.NaN;
    };
    const indepStates = (code: string, from: number, len: number, P: CfP): boolean[] => {
      const s = h.byCode.get(code) as S, out: boolean[] = [];
      let prev: boolean | undefined;
      for (let k = 0; k < len; k++) {
        const c = from + k, ic = bsExact(s, c);
        let st: boolean;
        if (ic < 0) st = prev ?? true;
        else {
          const ma = indepMa(s, c, P);
          if (!Number.isFinite(ma)) st = prev ?? true;
          else { const px = s.close[ic]; st = prev === undefined ? px > ma : px > ma * (1 + P.buf) ? true : px < ma * (1 - P.buf) ? false : prev; }
        }
        out.push(st); prev = st;
      }
      return out;
    };
    const verify = (P: CfP, lag: number, tag: string, detail: boolean): void => {
      const held = new Map<number, Set<string>>();
      const run = E.simCore(2, { lag, filter: cfOpt(P), onDay: (c, _V, hl) => { held.set(c, new Set(hl.map((x) => x[0]))); } });
      let nSpan = 0, nDays = 0, nBad = 0;
      for (const sp of run.spans) {
        nSpan++;
        const ind = indepStates(sp.code, sp.from, sp.states.length, P);
        for (let k = 0; k < ind.length; k++) { nDays++; if ((sp.states[k] === 1) !== ind[k]) { nBad++; if (nBad <= 3) fails.push(`[${tag}] 필터 상태 불일치 ${sp.code} ${CAL[sp.from + k]}`); } }
      }
      const spanOf = (code: string, c: number): { from: number; states: Uint8Array } | undefined => run.spans.find((sp) => sp.code === code && c - lag >= sp.from && c - lag < sp.from + sp.states.length);
      let nFlipBad = 0;
      for (const f of run.flips) { const sp = spanOf(f.code, f.c); const tgt = sp ? sp.states[f.c - lag - sp.from] === 1 : undefined; if (tgt === undefined || tgt !== (f.to === "hold")) { nFlipBad++; if (nFlipBad <= 3) fails.push(`[${tag}] 전환 체결 목표 불일치 ${f.code} ${CAL[f.c]}`); } }
      // 편입 구간(이벤트 체결일 기준)의 노출 일치: 노출 = 판단일 c − lag의 상태, 거래정지(행 없음·거래량 0)인 날의 불일치만 허용
      const open = new Map<string, number>(), ivs: { code: string; a: number; b: number }[] = [];
      for (const ev of run.events) {
        for (const code of ev.sells) { const a = open.get(code); if (a !== undefined) { ivs.push({ code, a, b: ev.c }); open.delete(code); } }
        for (const code of ev.buys) open.set(code, ev.c);
      }
      for (const [code, a] of open) ivs.push({ code, a, b: nCal });
      let nChk = 0, nHalt = 0, nExpBad = 0, mxHeld = 0;
      for (const iv of ivs) {
        const s = h.byCode.get(iv.code) as S;
        for (let c = iv.a; c < iv.b && c < nCal; c++) {
          const hs = held.get(c); if (!hs) continue;
          const sp = spanOf(iv.code, c); if (!sp) continue;
          nChk++;
          const exp = sp.states[c - lag - sp.from] === 1, got = hs.has(iv.code);
          if (exp !== got) { const i = bsExact(s, c); if (i < 0 || s.vol[i] === 0 || s.last < CAL[c]) nHalt++; else { nExpBad++; if (nExpBad <= 3) fails.push(`[${tag}] 노출 불일치 ${iv.code} ${CAL[c]} 기대 ${exp ? "보유" : "현금"}`); } }
        }
      }
      for (const hs of held.values()) mxHeld = Math.max(mxHeld, hs.size);
      const firstCash = run.fLog.filter((x) => !x.hold).map((x) => x.c);
      const refCore = coreOf(2, undefined, lag, {}).run, c0 = firstCash.length ? Math.min(...firstCash) + lag : nCal;
      let mxPre = 0, nPre = 0;
      for (let k = 0; k < run.dates.length && k < refCore.dates.length; k++) { if (run.dates[k] >= CAL[Math.min(c0, nCal - 1)]) break; nPre++; mxPre = Math.max(mxPre, Math.abs(run.ret[k] - refCore.ret[k])); }
      console.log(`[점검 5·${tag}] 코어 필터(윈도 ${P.win}·완충 ${P.buf * 100}%, lag ${lag}): 편입 구간 ${nSpan}개·판단일 ${nDays}일의 상태 독립 재계산 불일치 ${nBad}일 | 전환 체결 ${run.flips.length}회(보유→현금 ${run.flips.filter((x) => x.to === "cash").length}) 목표 상태 불일치 ${nFlipBad}회 | 편입 구간 노출 점검 ${nChk}종목-일 중 거래정지 순연 ${nHalt}일·그 밖 불일치 ${nExpBad}일 | 동시 보유 최대 ${mxHeld}종목 | 첫 현금 판단 이전 ${nPre}일 일별 수익이 필터 없는 코어와 최대 ${mxPre.toExponential(2)}%p 차이`);
      if (nBad) fails.push(`[${tag}] 필터 상태 독립 재계산 불일치 ${nBad}일`);
      if (nFlipBad) fails.push(`[${tag}] 전환 체결 목표 불일치 ${nFlipBad}건`);
      if (nExpBad) fails.push(`[${tag}] 노출 불일치 ${nExpBad}일`);
      if (mxHeld > 2) fails.push(`[${tag}] 동시 보유 ${mxHeld} > 2`);
      if (!(mxPre < CF_INVARIANT_TOL)) fails.push(`[${tag}] 첫 현금 판단 이전 구간이 필터 없는 코어와 다름(${mxPre})`);
      if (detail) console.log(`  판단일 상태 전환 기록(기본) 처음 6건: ${run.fLog.slice(0, 6).map((x) => `${label(x.code)} ${CAL[x.c]} ${x.kind === "start" ? "시작" : "전환"}→${x.hold ? "보유" : "현금"}`).join(" | ")}`);
    };
    verify(P0, 1, "기본", true);
    verify(P0, 2, "하루 지연", false);
    for (const [lb, ch] of CF_NB) { const P = { ...P0, ...ch }; const r = coreOf(2, undefined, 1, { filter: cfOpt(P) }).run as CoreRun; console.log(`[점검 6] 이웃 ${lb}: 코어 전환 체결 ${r.flips.length}회 · 코어 레그 진입 ${r.entryCs.length}건`); if (!r.flips.length) fails.push(`이웃 ${lb} 전환 0회`); }
    console.log(`\n정보용 항목 구현 목록(시험 출력에서 이 머리표로 대조): [R3] 연도별 승패 · [R5] 나란히 비교 표(069500·DS6·DS13L·RM1SC·CF1·CF2) · [R6] 연 회전율·비용 합계 · [C1] 코어 필터 전환 횟수(연평균)·평균 코어 현금 비중(평가 출력의 "코어 필터" 줄) · [C2] 삼성전자·SK하이닉스 평균 비중(코어 노출 기준)과 두 종목 수익 0일 때 CAGR(cfinfo + NEUTRALIZE_CODES) · [C3] 월 신호일 5·10거래일 앞당김(cfinfo2) · [C4] VB1 MDD 구간 수익 · [C5] 2025·2026년 069500 대비 · [C6] DS13L·RM1SC와 일간 상관 · [C7] 의심 종목-일 처리 없음 비교(cfinfo) · [C8] 누적 시험·우연 통과 기대(요약)`);
    if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.slice(0, 40).map((x) => `  - ${x}`).join("\n")}`); throw new Error("사전 점검 실패 — 시험하지 않고 중단해 보고한다"); }
    console.log(`\n코어 필터 사전 점검 통과(CF1·CF2 성과는 계산·출력하지 않았다; DS6·DS13L·RM1SC 재현 줄은 환경 확인용) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "cfinfo") {
    // 정보용(시험 아님): CF1·CF2·DS13L·RM1SC·DS6·069500 기준 실행의 구간별 CAGR/MDD — 의심 종목-일 0% 처리 유무(zero=0) 또는 삼성전자·SK하이닉스 수익 0(neutralize) 비교용.
    const Wx = windowsFor(cW), f0 = cfOpt(CF_P0);
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [
      { nm: "CF1", run: d13Of("LV1", cW, Wx, 0, f0).base.res.run }, { nm: "CF2", run: rm1scOf(cW, Wx, { coreFilter: f0 }).res.run }, { nm: "DS13L", run: d13Of("LV1", cW, Wx).base.res.run }, { nm: "RM1SC", run: rm1scOf(cW, Wx).res.run },
      { nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run },
    ];
    console.log(`\n=== [C2·C7] 정보용: ${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 적용(${suspectLog.length}건)` : "의심 종목-일 처리 없음"}${NEUTRALIZE_ON ? ` · 수익 0 처리 종목 ${process.env.NEUTRALIZE_CODES ?? ""}(가격 수익만 0으로 둔 중립화)` : ""} — CAGR % / MDD % (같은 구간 ${Wx.FULL.from}~) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "cfinfo2") {
    // 정보용(시험 아님, 판정 변경 없음): 월 신호일(RM1·RM1S 신호, 하위 계좌 재조정 신호)을 마지막 거래일에서 5·10거래일 앞당긴 CF1·CF2·DS13L·RM1SC — 코어 필터는 그대로.
    const Wx = windowsFor(cW), f0 = cfOpt(CF_P0);
    const cell = (r: { dates: string[]; ret: number[] }): string => { const s = h.st(r, Wx.FULL); return `${f2(s.cagr)} / ${f2(s.mdd)}`; };
    console.log(`\n=== [C3] 월 신호일 앞당김 민감도(연속 전체 CAGR % / MDD %, 기준 = 앞당김 0) ===\n| 앞당김 | CF1 | DS13L | CF2 | RM1SC |\n|---|---|---|---|---|`);
    for (const sh of [0, ...CF_SHIFTS]) console.log(`| ${sh}일 | ${cell(d13Of("LV1", cW, Wx, sh, f0).base.res.run)} | ${cell(d13Of("LV1", cW, Wx, sh).base.res.run)} | ${cell(rm1scOf(cW, Wx, { shift: sh, coreFilter: f0 }).res.run)} | ${cell(rm1scOf(cW, Wx, { shift: sh }).res.run)} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "nsdata") {
    // 순발행 1단계 데이터 점검(시험 아님, 성과 미계산): 대리 주식 수(시총 ÷ 수정 종가)가 분할에는 변화 0, 증자·소각에는 올바른 방향인지, 수정주가 조정·가격 보정이 대리값을 왜곡하는지, 월말 K200P 계산 가능 비율과 0(동률) 비중.
    const pct = (x: number): string => `${x >= 0 ? "+" : ""}${f2(x * 100)}%`;
    const meNs = h.monthEnds.filter((d) => d >= NS_START_SIGNAL);
    const k200Ever = new Set<string>();
    for (const d of meNs) for (const s of rank200(h.calIdx.get(d) as number).list) k200Ever.add(s.code);
    const inK200At = (code: string, date: string): boolean => { const me = h.monthEnds.filter((d) => d <= date).pop(); return me !== undefined && rank200(h.calIdx.get(me) as number).rank.has(code); };
    console.log(`K200P(PIT) 이력 종목 ${k200Ever.size}개(신호일 ${meNs.length}개, ${meNs[0]}~${meNs[meNs.length - 1]}) | 적용된 분할·병합 조정 이벤트 ${[...h.adjustments.values()].reduce((a, l) => a + l.length, 0)}건(종목 ${h.adjustments.size}개)`);
    let wrong = 0, nCase = 0;
    // [D1] 분할 사례: 주식 수 증가(계수 < 1) 이벤트 중 직전 행 시총 상위 NS_CHK_SPLIT_CASES건
    {
      const cands: { code: string; date: string; factor: number; mc: number }[] = [];
      for (const [code, list] of h.adjustments) {
        const s = h.byCode.get(code);
        if (!s) continue;
        for (const e of list) { const i = s.idx.get(e.eventDate); if (e.factor < 1 && i !== undefined && i >= 1) cands.push({ code, date: e.eventDate, factor: e.factor, mc: s.mcapRow[i - 1] }); }
      }
      cands.sort((a, b) => b.mc - a.mc);
      const pick = cands.slice(0, NS_CHK_SPLIT_CASES);
      console.log(`\n=== [D1] 액면분할 사례: 주식 수 증가 조정 이벤트 ${cands.length}건 중 직전 행 시총 상위 ${pick.length}건(규칙: 시총 큰 순 — 삼성전자 2018-05 ${pick.some((x) => x.code === "005930" && x.date.startsWith("2018-05")) ? "포함" : "미포함(시총 순위 밖 — 별도 표시)"}) ===`);
      console.log(`| 종목 | 이벤트일 | 분할 비율(1/계수) | 직전 행 시총(억) | 대리값 변화(이벤트일 vs 직전 행) | +${NS_CHK_SPLIT_AFTER_ROWS[0]}행 | +${NS_CHK_SPLIT_AFTER_ROWS[1]}행 | ±${NS_CHK_SPLIT_TOL * 100}% 이내(이벤트일) |\n|---|---|---|---|---|---|---|---|`);
      const sam = cands.find((x) => x.code === "005930" && x.date.startsWith("2018-05"));
      const list = pick.some((x) => x === sam) || !sam ? pick : [...pick.slice(0, NS_CHK_SPLIT_CASES - 1), sam];
      for (const x of list) {
        const s = h.byCode.get(x.code) as S, i = s.idx.get(x.date) as number, sh = nsShares(s);
        const ch = (k: number): number => (i + k < s.dates.length ? sh[i + k] / sh[i - 1] - 1 : Number.NaN);
        const ok = Math.abs(ch(0)) <= NS_CHK_SPLIT_TOL;
        nCase++; if (!ok) wrong++;
        console.log(`| ${label(x.code)} | ${x.date} | ${f2(1 / x.factor)} | ${Math.round(x.mc).toLocaleString("en-US")} | ${pct(ch(0))} | ${pct(ch(NS_CHK_SPLIT_AFTER_ROWS[0]))} | ${pct(ch(NS_CHK_SPLIT_AFTER_ROWS[1]))} | ${ok ? "O" : "X"} |`);
      }
    }
    // [D2] 유상증자·무상증자(DART 결정 공시, research/n_book/dart_b001.parquet 보유본): 공시 후 NS_CHK_WINDOW_DAYS일 안에 대리값 증가
    {
      const path = nPath("dart_b001.parquet"), b = await cachedBytes(path, () => downloadBuf(path));
      if (!b) throw new Error(`${path} 없음 — 증자 공시 이력 없이 점검할 수 없어 중단`);
      const rows = (await decodeTable(b)).filter((r) => (r.kind === "EQ" || r.kind === "BONUS") && r.correction === "N");
      console.log(`\n=== [D2] 증자 결정 공시(보유본 ${rows.length}건: 유상 EQ·무상 BONUS, 정정 제외) 후 ${NS_CHK_WINDOW_DAYS}일 안 대리값 변화 ===`);
      interface Ev { code: string; kind: string; dt: string; mc: number; chg: number; adj: boolean }
      const evs: Ev[] = [];
      for (const r of rows) {
        const code = String(r.stock_code), dt = String(r.rcept_dt).slice(0, 10), s = h.byCode.get(code);
        if (!s || dt < "2011-01-01" || dt > addDays(h.dataEnd, -(NS_CHK_WINDOW_DAYS + 10)) || !inK200At(code, dt)) continue;
        const i0 = nsRowLE(s, dt), i1 = nsRowLE(s, addDays(dt, NS_CHK_WINDOW_DAYS));
        if (i0 < 0 || i1 <= i0) continue;
        const sh = nsShares(s), adj = (h.adjustments.get(code) ?? []).some((e) => e.eventDate >= addDays(dt, -10) && e.eventDate <= addDays(dt, NS_CHK_WINDOW_DAYS + 30));
        evs.push({ code, kind: String(r.kind), dt, mc: s.mcapRow[i0], chg: sh[i1] / sh[i0] - 1, adj });
      }
      for (const kind of ["EQ", "BONUS"]) {
        const all = evs.filter((e) => e.kind === kind), up = all.filter((e) => e.chg >= NS_CHK_DIR_MIN), hid = all.filter((e) => e.adj), flat = all.filter((e) => Math.abs(e.chg) < NS_CHK_DIR_MIN), down = all.filter((e) => e.chg <= -NS_CHK_DIR_MIN);
        console.log(`${kind === "EQ" ? "유상증자" : "무상증자"} 전체(K200P 소속 시점·2011 이후 ${all.length}건): 대리값 증가(≥ +${NS_CHK_DIR_MIN * 100}%) ${up.length}건(${f2((up.length / Math.max(all.length, 1)) * 100)}%) · 변화 없음 ${flat.length}건 · 감소 ${down.length}건 | 같은 기간(−10일~+${NS_CHK_WINDOW_DAYS + 30}일) 분할·병합 가격 조정 이벤트 동반 ${hid.length}건(${f2((hid.length / Math.max(all.length, 1)) * 100)}%)`);
        if (kind === "EQ") {
          const flatYrs = new Map<string, number>(), allYrs = new Map<string, number>();
          let late = 0;
          for (const e of all) {
            const y = e.dt.slice(0, 4); allYrs.set(y, (allYrs.get(y) ?? 0) + 1);
            if (Math.abs(e.chg) >= NS_CHK_DIR_MIN) continue;
            flatYrs.set(y, (flatYrs.get(y) ?? 0) + 1);
            const s2 = h.byCode.get(e.code) as S, i0 = nsRowLE(s2, e.dt), i1 = nsRowLE(s2, addDays(e.dt, 365)), sh2 = nsShares(s2);
            if (i1 > i0 && sh2[i1] / sh2[i0] - 1 >= NS_CHK_DIR_MIN) late++;
          }
          console.log(`[보강] 유상증자 120일 변화 없음 ${all.filter((e) => Math.abs(e.chg) < NS_CHK_DIR_MIN).length}건 중 365일 안에 대리값이 증가한 건 ${late}건 | 연도별 변화 없음/전체: ${[...allYrs.entries()].sort().map(([y, n]) => `${y} ${flatYrs.get(y) ?? 0}/${n}`).join(" · ")}`);
          for (const e of all.filter((x) => Math.abs(x.chg) < NS_CHK_DIR_MIN && x.mc > 100_000).sort((a, b) => b.mc - a.mc).slice(0, 8)) {
            const s2 = h.byCode.get(e.code) as S, i0 = nsRowLE(s2, e.dt), sh2 = nsShares(s2), at = (n: number): string => { const i = nsRowLE(s2, addDays(e.dt, n)); return i > i0 ? pct(sh2[i] / sh2[i0] - 1) : "-"; };
            console.log(`  [보강] 변화 없음(시총 상위): ${label(e.code)} 공시 ${e.dt} | 대리값 +120일 ${at(120)} · +240일 ${at(240)} · +365일 ${at(365)} · +730일 ${at(730)} | 원 상장주식수 공시일 ${f2(s2.mcapRow[i0] * 1e8 / s2.raw[i0] / 1e6)}백만주`);
          }
        }
        const pick: Ev[] = [], seen = new Set<string>();
        for (const e of all.slice().sort((a, b) => b.mc - a.mc)) { if (seen.has(e.code)) continue; seen.add(e.code); pick.push(e); if (pick.length >= NS_CHK_EVENT_CASES) break; }
        console.log(`| 종류 | 종목 | 공시일 | 공시일 시총(억) | ${NS_CHK_WINDOW_DAYS}일 뒤 대리값 변화 | 가격 조정 이벤트 동반 | 방향(증가) |\n|---|---|---|---|---|---|---|`);
        for (const e of pick) {
          const ok = e.chg >= NS_CHK_DIR_MIN;
          nCase++; if (!ok) wrong++;
          console.log(`| ${kind === "EQ" ? "유상" : "무상"} | ${label(e.code)} | ${e.dt} | ${Math.round(e.mc).toLocaleString("en-US")} | ${pct(e.chg)} | ${e.adj ? "예" : "아니오"} | ${ok ? "O" : "X"} |`);
        }
      }
    }
    // [D3] 자사주 소각 사례: 원 상장주식수(시총 ÷ 원 종가) 1% 이상 감소 + 직전 540일 안 자기주식 취득 결정 공시(dart_buyback_events) + 가격 조정 이벤트와 무관
    {
      const bb = await selectAll<{ stock_code: string | null; rcept_dt: string }>("dart_buyback_events", (f, t) => supabaseAdmin.from("dart_buyback_events").select("stock_code, rcept_dt").order("rcept_no").range(f, t));
      const bbBy = new Map<string, string[]>();
      for (const r of bb) if (r.stock_code) (bbBy.get(r.stock_code) ?? (bbBy.set(r.stock_code, []), bbBy.get(r.stock_code)!)).push(r.rcept_dt.slice(0, 10));
      console.log(`\n=== [D3] 자사주 소각 사례(자기주식 취득 결정 ${bb.length}건 보유본, 종목 ${bbBy.size}개) ===`);
      interface Cut { code: string; date: string; drop: number; mc: number; i: number }
      const cuts: Cut[] = [];
      for (const code of k200Ever) {
        const s = h.byCode.get(code) as S, dts = bbBy.get(code);
        if (!dts) continue;
        const adjD = (h.adjustments.get(code) ?? []).map((e) => e.eventDate);
        let last: Cut | undefined;
        for (let i = 1; i < s.dates.length; i++) {
          const d = s.dates[i];
          if (d < "2011-02-01" || !(s.raw[i] > 0) || !(s.raw[i - 1] > 0)) continue;
          const a = s.mcapRow[i] / s.raw[i], b = s.mcapRow[i - 1] / s.raw[i - 1], drop = a / b - 1;
          if (drop > -0.01 || adjD.some((e) => Math.abs(Date.parse(e) - Date.parse(d)) < 15 * 86_400_000)) continue;
          if (!dts.some((x) => x <= d && x >= addDays(d, -540))) continue;
          if (last && Date.parse(d) - Date.parse(last.date) < 30 * 86_400_000) continue;
          last = { code, date: d, drop, mc: s.mcapRow[i - 1], i }; cuts.push(last);
        }
      }
      const pick: Cut[] = [], seen = new Set<string>();
      for (const c of cuts.slice().sort((a, b) => b.mc - a.mc)) { if (seen.has(c.code)) continue; seen.add(c.code); pick.push(c); if (pick.length >= NS_CHK_EVENT_CASES) break; }
      console.log(`원 상장주식수 1% 이상 감소(소각 후보) ${cuts.length}건(종목 ${new Set(cuts.map((c) => c.code)).size}개) 중 시총 상위 ${pick.length}종목:`);
      console.log(`| 종목 | 감소일 | 원 상장주식수 변화 | 시총(억) | 대리값 변화(같은 날) | 방향(감소) |\n|---|---|---|---|---|---|`);
      for (const c of pick) {
        const s = h.byCode.get(c.code) as S, sh = nsShares(s), ch = sh[c.i] / sh[c.i - 1] - 1, ok = ch <= -NS_CHK_DIR_MIN;
        nCase++; if (!ok) wrong++;
        console.log(`| ${label(c.code)} | ${c.date} | ${pct(c.drop)} | ${Math.round(c.mc).toLocaleString("en-US")} | ${pct(ch)} | ${ok ? "O" : "X"} |`);
      }
    }
    console.log(`\n[판정] 방향·연속성 점검 ${nCase}건 중 틀림 ${wrong}건(${f2((wrong / Math.max(nCase, 1)) * 100)}%) → 정지 기준 ${NS_CHK_STOP_WRONG_FRAC * 100}% 초과 ${wrong / Math.max(nCase, 1) > NS_CHK_STOP_WRONG_FRAC ? "예(멈추고 보고)" : "아니오"}`);
    // [D4] 수정주가 조정이 대리값을 왜곡하는지: 조정 이벤트의 분류(분할 대표 비율 / 그 밖 비율), 대리값 연속성
    {
      const snap = [2, 3, 4, 5, 10, 20, 25, 50, 100];
      const isSnap = (f: number): boolean => snap.some((t) => Math.abs(f * t - 1) <= 0.01 || Math.abs(f / t - 1) <= 0.01);
      const all: { code: string; date: string; factor: number }[] = [];
      for (const code of k200Ever) for (const e of h.adjustments.get(code) ?? []) all.push({ code, date: e.eventDate, factor: e.factor });
      const non = all.filter((e) => !isSnap(e.factor)), spl = all.length - non.length;
      console.log(`\n=== [D4] 수정주가 조정과 대리값: K200P 이력 종목의 조정 이벤트 ${all.length}건 = 분할·병합 대표 비율 ${spl}건 + 그 밖 비율(무상증자·감자 등으로 추정) ${non.length}건 ===`);
      console.log(`조정 규칙: 직전 종가 대비 ±30% 이상 변동 ∧ 상장주식수 1.4배 이상(또는 역수 이하) 변화 ∧ 시총 연속인 날만 조정한다. 따라서 가격 변동이 ±30% 미만인 일반 유상증자 권리락·소규모 무상증자·자사주 소각은 가격을 조정하지 않아 대리값에 그대로 나타나고, ±30% 이상 가격 조정과 함께 주식 수가 1.4배 이상 바뀌는 무상증자·감자는 조정돼 대리값이 연속(변화 0)이다.`);
      for (const e of non.slice(0, 20)) {
        const s = h.byCode.get(e.code) as S, i = s.idx.get(e.date) as number, sh = nsShares(s);
        console.log(`  그 밖 비율 이벤트: ${label(e.code)} ${e.date} 주식 수비 ${f2(1 / e.factor)}배 | 대리값 변화(이벤트일 vs 직전 행) ${i >= 1 ? pct(sh[i] / sh[i - 1] - 1) : "-"}`);
      }
    }
    // [D5] 가격 보정(k200p17) 이벤트: 보정된 수정 종가(S.close)로 대리값을 만들면 보정일에서 왜곡되는지
    {
      const ov = PRICE_CORRECTION_ON ? await loadPriceOverrides() : [];
      console.log(`\n=== [D5] 가격 보정 이벤트 ${ov.length}건: 대리값 변화(보정일 vs 직전 행) — 분할·병합 조정만 쓴 값(채택) vs 보정된 수정 종가(S.close) 사용 ===`);
      let badA = 0, badB = 0;
      for (const o of ov) {
        const s = h.byCode.get(o.code);
        if (!s) continue;
        const i = s.idx.get(o.date);
        if (i === undefined || i < 1) continue;
        const a = nsShares(s)[i] / nsShares(s)[i - 1] - 1, b = (s.mcapRow[i] / s.close[i]) / (s.mcapRow[i - 1] / s.close[i - 1]) - 1;
        if (Math.abs(a) > NS_CHK_SPLIT_TOL) badA++;
        if (Math.abs(b) > NS_CHK_SPLIT_TOL) badB++;
        console.log(`  ${label(o.code)} ${o.date}: 채택 ${pct(a)} | 보정 종가 사용 ${pct(b)}`);
      }
      console.log(`±${NS_CHK_SPLIT_TOL * 100}% 초과: 채택 ${badA}건 · 보정 종가 사용 ${badB}건`);
    }
    // [D6] 월말 K200P 계산 가능 비율·순발행 분포(창 252)
    {
      console.log(`\n=== [D6] 월말 K200P 구성원 중 순발행 계산 가능 비율(창 ${NS1_P0.win}거래일 이력 필요, 신호일 ${meNs.length}개) ===`);
      const byYr = new Map<string, { n: number; ok: number; mo: number; minOk: number; neg: number; zero: number; pos: number }>();
      const pooled: number[] = [];
      let minOk = 999, lt30 = 0, noise = 0, nAll = 0, negMin = 999, negMax = 0, negSum = 0, fullByNeg = 0;
      for (const d of meNs) {
        const c = h.calIdx.get(d) as number, rk = rank200(c).list, y = d.slice(0, 4);
        let ok = 0, neg = 0, zero = 0, pos = 0;
        for (const s of rk) {
          const x = nsX(s, c, NS1_P0.win);
          if (!Number.isFinite(x)) continue;
          ok++; pooled.push(x);
          if (Math.abs(x) < NS_TIE_EPS) { zero++; if (x !== 0) noise++; } else if (x < 0) neg++; else pos++;
        }
        const e = byYr.get(y) ?? { n: 0, ok: 0, mo: 0, minOk: 999, neg: 0, zero: 0, pos: 0 };
        e.n += rk.length; e.ok += ok; e.mo++; e.minOk = Math.min(e.minOk, ok); e.neg += neg; e.zero += zero; e.pos += pos; byYr.set(y, e);
        minOk = Math.min(minOk, ok); if (ok < NS1_P0.n) lt30++;
        nAll += rk.length; negMin = Math.min(negMin, neg); negMax = Math.max(negMax, neg); negSum += neg; if (neg >= NS1_P0.n) fullByNeg++;
      }
      console.log(`| 연도 | 월 수 | 구성원-월 | 계산 가능 % | 월별 계산 가능 최소 | 월평균 음수(주식 수 감소) | 월평균 0(동률) | 월평균 양수 |\n|---|---|---|---|---|---|---|---|`);
      for (const [y, e] of [...byYr.entries()].sort()) console.log(`| ${y} | ${e.mo} | ${e.n} | ${f2((e.ok / e.n) * 100)} | ${e.minOk} | ${f2(e.neg / e.mo)} | ${f2(e.zero / e.mo)} | ${f2(e.pos / e.mo)} |`);
      pooled.sort((a, b) => a - b);
      const q = (p: number): number => pooled[Math.min(pooled.length - 1, Math.floor(p * pooled.length))];
      console.log(`전체: 계산 가능 ${f2((pooled.length / nAll) * 100)}%(${pooled.length}/${nAll}), 월별 계산 가능 최소 ${minOk}, ${NS1_P0.n}종목 미만인 월 ${lt30}개 | 음수 월평균 ${f2(negSum / meNs.length)}(최소 ${negMin} 최대 ${negMax}, 음수만으로 ${NS1_P0.n}종목이 차는 월 ${fullByNeg}개/${meNs.length}개) | 0(|x| < ${NS_TIE_EPS}) 비중 ${f2((pooled.filter((x) => Math.abs(x) < NS_TIE_EPS).length / pooled.length) * 100)}%(그중 정확히 0이 아닌 부동소수 잡음 ${noise}건) | 분포 ln 변화 p5 ${f2(q(0.05) * 100)}% · p25 ${f2(q(0.25) * 100)}% · 중앙 ${f2(q(0.5) * 100)}% · p75 ${f2(q(0.75) * 100)}% · p95 ${f2(q(0.95) * 100)}% (최소 ${f2(pooled[0] * 100)}% 최대 ${f2(pooled[pooled.length - 1] * 100)}%)`);
    }
    console.log(`\n점검 종료(시험 아님, 성과 미계산) | ${storageLine()} | 외부 요청 0 | DART·KRX 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "mxpre") {
    // MAX 사전 점검(MX1·MX1C 성과 미계산): 데이터 표준·시작·재현(DS13L·RM1SC), 계산 가능 비율·불연속 제외, MAX·순위·선정 독립 재계산(월말 20개 × 기본·이웃 4개), 구조·불변식, 체결·소멸, MX1C 날짜 축·월 재조정 경로.
    const fails: string[] = [];
    const ns1 = mkMX("MX1", MX1_P0, MX1_NB), cN = startOf(ns1, false), cR = startOf(RM1, false), Wd = windowsFor(cN), days = monthEndIdx.filter((x) => x >= cN);
    console.log(`[점검 1] 데이터 표준: 가격 보정 ${PRICE_CORRECTION_ON ? "k200p17 적용" : "미적용"} · 의심 종목-일 0% 처리 ${ZERO_SUSPECT_ON ? `적용 ${suspectLog.length}건` : "미적용"} | 소멸 관례: 마지막 종가 청산하되 직전 20거래일 중 거래정지 5일 이상이거나 마지막 종가 1,000원 미만이면 전액 손실(vbVanishLoss) | 슬리피지 신호일 K200P 구성원 ${B5_BS_SLIP_K200 * 100}%·그 밖 ${B5_BS_SLIP_OTHER * 100}% | 일간 수익률 = 보정·0% 처리된 수정 종가(S.close, 중립화 종목은 분할·병합 조정만 적용한 종가)의 연속 거래일 수익률`);
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) fails.push("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요)");
    console.log(`[점검 2] 첫 신호일: MX1 ${CAL[cN]} / RM1 ${CAL[cR]} (기대 ${MX_START_SIGNAL}) | 수익률 집계 ${Wd.FULL.from}~${h.dataEnd}(기대 시작 ${MX_START_FIRST_FILL}) | 구간 ${Wd.NW.map(([nm, w]) => `${nm} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    if (cN !== cR) fails.push(`MX1 첫 신호일 ${CAL[cN]} ≠ RM1 첫 신호일 ${CAL[cR]}`);
    if (CAL[cN] !== MX_START_SIGNAL) fails.push(`신호 시작일 ${CAL[cN]} ≠ ${MX_START_SIGNAL}`);
    if (Wd.FULL.from !== MX_START_FIRST_FILL) fails.push(`수익률 집계 시작 ${Wd.FULL.from} ≠ ${MX_START_FIRST_FILL}`);
    {
      const d13 = d13Of("LV1", cN, Wd), rm1sc = rm1scOf(cN, Wd);
      const sD = h.st(d13.base.res.run, Wd.FULL), sR = h.st(rm1sc.res.run, Wd.FULL);
      const eq = (s: { cagr: number; mdd: number }, r: readonly number[]): boolean => f2(s.cagr) === f2(r[0]) && f2(s.mdd) === f2(r[1]);
      const okD = eq(sD, MX_REF.ds13l), okR = eq(sR, MX_REF.rm1sc);
      console.log(`[점검 3] 재현(2011-02-01 틀, 시험 표준): DS13L ${f2(sD.cagr)} / ${f2(sD.mdd)} (기록 ${MX_REF.ds13l.join(" / ")}) → ${okD ? "일치" : "불일치"} | RM1SC ${f2(sR.cagr)} / ${f2(sR.mdd)} (기록 ${MX_REF.rm1sc.join(" / ")}) → ${okR ? "일치" : "불일치"} | DS6 전역 재현선은 위 "DS6 재현" 줄(11.70 / 39.15, 2011-01-04 틀; 2011-02-01 틀 ${(() => { const s6 = h.st(b6.res.run, Wd.FULL); return `${f2(s6.cagr)} / ${f2(s6.mdd)}`; })()})`);
      if (!okD) fails.push("DS13L 재현 불일치");
      if (!okR) fails.push("RM1SC 재현 불일치");
    }
    // [점검 4] 계산 가능 비율·이웃별 계산 가능 수
    {
      const byYr = new Map<string, { n: number; ok: number; mo: number; minOk: number }>();
      let minOk = 999, lt30 = 0, nAll = 0, okAll = 0;
      for (const c of days) {
        const rk = rank200(c).list, y = CAL[c].slice(0, 4);
        let ok = 0;
        for (const s of rk) if (Number.isFinite(mxVal(s, c, MX1_P0))) ok++;
        const e = byYr.get(y) ?? { n: 0, ok: 0, mo: 0, minOk: 999 };
        e.n += rk.length; e.ok += ok; e.mo++; e.minOk = Math.min(e.minOk, ok); byYr.set(y, e);
        minOk = Math.min(minOk, ok); if (ok < MX1_P0.n) lt30++; nAll += rk.length; okAll += ok;
      }
      console.log(`[점검 4] 계산 가능 비율(창 ${MX1_P0.win}, 최소 행 ${MX1_P0.minRows}, 상위 ${MX1_P0.top}개 평균, 신호일 ${days.length}개): 전체 ${f2((okAll / nAll) * 100)}%(${okAll}/${nAll}), 월별 최소 ${minOk}종목, ${MX1_P0.n}종목 미만인 월 ${lt30}개 | 연도별 계산 가능 %: ${[...byYr.entries()].sort().map(([y, e]) => `${y} ${f2((e.ok / e.n) * 100)}`).join(" · ")}`);
      if (lt30) fails.push(`계산 가능 종목이 ${MX1_P0.n}개 미만인 월 ${lt30}개(멈추고 보고)`);
      for (const [lb, ch] of MX1_NB) {
        const P = { ...MX1_P0, ...ch }, cnt = days.map((c) => mxList(c, P).length);
        console.log(`[점검 4] 이웃 ${lb}: 계산 가능 종목 수 최소 ${Math.min(...cnt)} 평균 ${f2(avg(cnt))} 최대 ${Math.max(...cnt)}`);
        if (Math.min(...cnt) < P.n) fails.push(`이웃 ${lb} 계산 가능 종목 최소 ${Math.min(...cnt)} < ${P.n}`);
      }
    }
    // [점검 4b] 의심 종목-일 0% 처리가 MAX 창에서 반영되는지: 처리된 날이 K200P 구성원의 창에 들어가고 전 거래일 행이 있으면 그날 일간 수익률이 0이어야 한다
    {
      const byDate = new Map<string, string[]>();
      for (const sl of suspectLog) (byDate.get(sl.code) ?? (byDate.set(sl.code, []), byDate.get(sl.code)!)).push(sl.date);
      let inWin = 0, consec = 0, zeroOk = 0, gap = 0;
      const bad: string[] = [];
      for (const c of days) {
        for (const s of rank200(c).list) {
          const ds = byDate.get(s.code);
          if (!ds) continue;
          for (const d of ds) {
            const k = h.calIdx.get(d) as number;
            if (k < c - MX1_P0.win + 1 || k > c) continue;
            inWin++;
            const i = s.idx.get(d), j = s.idx.get(CAL[k - 1]);
            if (i === undefined || j === undefined) { gap++; continue; }
            consec++;
            const r = s.close[i] / s.close[j] - 1;
            if (Math.abs(r) < 1e-9) zeroOk++; else bad.push(`${s.code} ${d} ${r}`);
          }
        }
      }
      console.log(`[점검 4b] 의심 종목-일 0% 처리(${suspectLog.length}건)가 K200P 구성원의 MAX 창(21거래일)에 들어간 (신호일, 종목, 날짜) ${inWin}건: 전 거래일 행이 있어 MAX 계산에 쓰이는 ${consec}건 중 수익률 0 확인 ${zeroOk}건, 전 거래일 행이 없어 일간 수익률에서 제외 ${gap}건${bad.length ? ` | 0 아님 ${bad.length}건: ${bad.slice(0, 5).join(", ")}` : ""}`);
      if (bad.length) fails.push(`0% 처리일 수익률이 0이 아닌 경우 ${bad.length}건`);
    }
    // [점검 4c] 0% 처리 전체 확인: K200P 창에 들어가지 않은 사례까지 포함해 794건 전부에서 MAX가 쓰는 종가 계열(mxClose)의 그날 일간 수익률이 0인지(연속 거래일 행이 있는 경우)
    {
      let consec = 0, zeroOk = 0, gapN = 0, k200N = 0;
      const bad: string[] = [];
      const k200EverM = new Set<string>();
      for (const c of days) for (const s of rank200(c).list) k200EverM.add(s.code);
      for (const sl of suspectLog) {
        const s = h.byCode.get(sl.code) as S, i = s.idx.get(sl.date), k = h.calIdx.get(sl.date) as number, j = s.idx.get(CAL[k - 1]);
        if (k200EverM.has(sl.code)) k200N++;
        if (i === undefined || j === undefined) { gapN++; continue; }
        consec++;
        const cl = mxClose(s), r = cl[i] / cl[j] - 1;
        if (Math.abs(r) < 1e-9) zeroOk++; else bad.push(`${sl.code} ${sl.date} ${r}`);
      }
      console.log(`[점검 4c] 의심 종목-일 0% 처리 ${suspectLog.length}건 전체(K200P 이력 종목 ${k200N}건): 전 거래일 행이 있는 ${consec}건 중 MAX 종가 계열의 그날 수익률 0 확인 ${zeroOk}건, 전 거래일 행이 없어 MAX 일간 수익률에서 제외되는 ${gapN}건${bad.length ? ` | 0 아님 ${bad.length}건: ${bad.slice(0, 5).join(", ")}` : ""}`);
      if (bad.length) fails.push(`0% 처리일 수익률이 0이 아닌 경우 ${bad.length}건(전체 점검)`);
    }
    // [점검 5] 독립 재계산: 달력 인덱스·캐시를 쓰지 않고 창의 거래일 날짜 문자열·행·수익률·MAX·순위·선정을 다시 계산해 모듈과 대조
    {
      const rngM = mulberry32(MX_RECALC_SEED);
      const indep = (c: number, P: MxP, held: ReadonlySet<string>, rev = false): { list: { code: string; x: number }[]; tg: Map<string, number> } => {
        const rk = rank200(c), dc = CAL[c], e: { code: string; x: number; mc: number }[] = [];
        const wdates = CAL.slice(c - P.win + 1, c + 1), prevOf = new Map(wdates.map((d, t) => [d, CAL[c - P.win + t]]));
        for (const s of rk.list) {
          const rowOf = new Map<string, number>();
          for (let i = 0; i < s.dates.length; i++) rowOf.set(s.dates[i], i);
          let rows = 0;
          const rets: number[] = [];
          for (const d of wdates) {
            const i = rowOf.get(d);
            if (i === undefined) continue;
            rows++;
            const j = rowOf.get(prevOf.get(d) as string);
            if (j !== undefined && s.close[i] > 0 && s.close[j] > 0) rets.push(s.close[i] / s.close[j] - 1);
          }
          if (rows < P.minRows || rets.length < P.top) continue;
          rets.sort((a, b) => b - a);
          e.push({ code: s.code, x: rets.slice(0, P.top).reduce((a, b) => a + b, 0) / P.top, mc: s.mcapRow[rowOf.get(dc) as number] });
        }
        e.sort((a, b) => (rev ? b.x - a.x : a.x - b.x) || b.mc - a.mc || (a.code < b.code ? -1 : 1));
        const rankOf = new Map(e.map((x, k) => [x.code, k + 1])), chosen: string[] = [];
        for (const code of [...held].filter((code) => (rankOf.get(code) ?? Infinity) <= P.keepRank).sort((a, b) => (rankOf.get(a) as number) - (rankOf.get(b) as number))) if (chosen.length < P.n) chosen.push(code);
        for (const x of e) { if (chosen.length >= P.n) break; if (!chosen.includes(x.code)) chosen.push(x.code); }
        return { list: e.map(({ code, x }) => ({ code, x })), tg: new Map(chosen.map((code) => [code, 1 / P.n] as [string, number])) };
      };
      let nCk = 0, nOk = 0;
      const sets: [string, MxP][] = [["기본", MX1_P0], ...MX1_NB.map(([lb, ch]) => [lb, { ...MX1_P0, ...ch }] as [string, MxP])];
      for (const [lb, P] of sets) {
        const pt = pathTgG(mkMX(`MX1-${lb}`, P, []), cN), picks = new Set<number>();
        while (picks.size < Math.min(MX_RECALC_MONTHS, pt.length)) picks.add(Math.floor(rngM() * pt.length));
        for (const j of [...picks].sort((a, b) => a - b)) {
          const { c, t } = pt[j], held: ReadonlySet<string> = j > 0 ? new Set(pt[j - 1].t.keys()) : new Set(), exp = indep(c, P, held), got = mxList(c, P);
          nCk++;
          const lsOk = exp.list.length === got.length && exp.list.every((x, k) => x.code === got[k].code && Math.abs(x.x - got[k].x) <= 1e-12);
          const tgOk = exp.tg.size === t.size && [...exp.tg.keys()].every((code) => t.has(code));
          if (!lsOk) fails.push(`MAX·순위 불일치 ${CAL[c]} [${lb}]: 모듈 ${got.length}개 독립 ${exp.list.length}개`);
          if (!tgOk) fails.push(`목표표 불일치 ${CAL[c]} [${lb}]: 모듈 ${t.size}종목 독립 ${exp.tg.size}종목`);
          if (lsOk && tgOk) nOk++;
        }
      }
      console.log(`[점검 5] MAX·순위·선정 독립 재계산: ${nCk}건(기본 + 이웃 3개 × 무작위 월말 ${MX_RECALC_MONTHS}개, 시드 ${MX_RECALC_SEED}, 목표표는 pathTgG 경로 기준; 창의 거래일·행·일간 수익률은 날짜 문자열로 따로 계산) 중 일치 ${nOk}건`);
    }
    // [점검 6] 불변식: 전 신호일 경로(기본·이웃 3개)
    {
      const sets: [string, MxP][] = [["기본", MX1_P0], ...MX1_NB.map(([lb, ch]) => [lb, { ...MX1_P0, ...ch }] as [string, MxP])];
      for (const [lb, P] of sets) {
        const pt = pathTgG(mkMX(`MX1-${lb}`, P, []), cN);
        let bad = 0, wBad = 0, nMin = 999, nMax = 0, nSum = 0;
        let prev = new Set<string>();
        for (const { c, t } of pt) {
          const lst = mxList(c, P), rankOf = new Map(lst.map((x, k) => [x.code, k + 1])), sumW = [...t.values()].reduce((a, x) => a + x, 0);
          if (Math.abs(sumW - 1) > MX_INVARIANT_TOL) wBad++;
          for (const code of t.keys()) {
            const r = rankOf.get(code);
            if (r === undefined) bad++;
            else if (r > P.n && !(prev.has(code) && r <= P.keepRank)) bad++;
          }
          if (t.size > P.n) bad++;
          nMin = Math.min(nMin, t.size); nMax = Math.max(nMax, t.size); nSum += t.size; prev = new Set(t.keys());
        }
        console.log(`[점검 6] 불변식 [${lb}]: 신호일 ${pt.length}개 | 목표 종목 수 최소 ${nMin} 평균 ${f2(nSum / pt.length)} 최대 ${nMax}(상한 ${P.n}) | 비중 합 ≠ 1 ${wBad}개월 · 규칙 위반(계산 불가 종목 선택·순위 밖 유지) ${bad}건`);
        if (wBad || bad) fails.push(`불변식 위반 [${lb}]: 비중합 ${wBad} · 규칙 ${bad}`);
      }
    }
    // [점검 7] 체결·소멸·진입 정합, [점검 8] MX1C
    {
      const run = runS(ns1, MX1_P0, cN, null, { lag: 1, detail: true });
      const hmax = Math.max(...run.nPos.map((x, k) => x - (run.nDefer[k] ?? 0)));
      const sigAt = (c: number): number => monthEndIdx.filter((x) => x <= c).pop() as number;
      const bad = run.trades.concat(run.open).filter((t) => !mxList(sigAt(t.entryC - 1), MX1_P0).some((x) => x.code === t.code)).length;
      console.log(`[점검 7] MX1: 보유 종목 수 최대(순연 제외) ${hmax}(목표 ${MX1_P0.n}) | 첫 체결일 ${CAL[run.entryCs[0]]}(신호일 다음 거래일 ${CAL[cN + 1]}) | 진입 ${run.entryCs.length}건 | 평균 투자 비중 ${f2(avg(run.inv) * 100)}% | 진입 종목 중 직전 월말 계산 가능 목록 밖 ${bad}건`);
      if (hmax > MX1_P0.n) fails.push(`보유 종목 수 ${hmax} > ${MX1_P0.n}`);
      if (run.entryCs[0] !== cN + 1) fails.push(`첫 체결일 ${CAL[run.entryCs[0]]} ≠ ${CAL[cN + 1]}`);
      if (bad) fails.push(`진입 종목 중 계산 가능 목록 밖 ${bad}건`);
      const vl = run.trades.filter((t) => t.reason === "폐지(전액 손실)").length, vs = run.trades.filter((t) => t.reason === "폐지").length;
      console.log(`[점검 7] MX1 소멸 종목 청산: 마지막 종가 청산 ${vs}건 · 전액 손실 ${vl}건(닫힌 거래 ${run.trades.length}건 중)`);
      const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, Wd.FULL.from), sat = slFromRun(run);
      if (coreFull.dates.length !== sat.dates.length || coreFull.dates.some((x, k) => x !== sat.dates[k])) fails.push("MX1C 날짜 축");
      else console.log(`[점검 8] MX1C 날짜 축: 코어 ${coreFull.dates[0]}~${coreFull.dates[coreFull.dates.length - 1]}(${coreFull.dates.length}일) = 위성 일치`);
      const a = combineN([coreFull, sat], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, null).run.ret, b = combine2(coreFull, sat, B5_CORE_W, CS_MOVE_COST).run.ret;
      let mxd = 0;
      for (let k = 0; k < a.length; k++) mxd = Math.max(mxd, Math.abs(a[k] - b[k]));
      const sig = [...new Set(monthEndIdx.filter((c) => c > cN).map((c) => CAL[c]))], sg1 = ns1.signalDays.filter((c) => c > cN).map((c) => CAL[c]);
      const okSig = sig.length === sg1.length && sig.every((d, k) => d === sg1[k]);
      console.log(`[점검 8] 월 리밸런스 경로: combineN(매일) ↔ combine2 일수익률 최대 차이 ${mxd.toExponential(2)}%p | 월 재조정 신호일 ${sig.length}개(${sig[0]}~${sig[sig.length - 1]}), MX1 월말 신호일(첫 신호일 제외)과 ${okSig ? "일치" : "불일치"}`);
      if (!(mxd < 1e-9)) fails.push(`combineN(매일) ≠ combine2 (최대 차이 ${mxd})`);
      if (!okSig) fails.push("월 재조정 신호일 ≠ MX1 월말 신호일");
      const mm = combineN([coreFull, sat], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, new Set(sig)), yrs = (Date.parse(h.dataEnd) - Date.parse(Wd.FULL.from)) / 86_400_000 / 365.25;
      console.log(`[점검 8] MX1C 월 리밸런스 이동 금액 연 ${f2((mm.moved.reduce((s2, x) => s2 + x, 0) * 100) / yrs)}% (이동 비용 ${CS_MOVE_COST * 100}%)`);
    }
    console.log(`\n정보용 항목 구현 목록(시험 출력에서 이 머리표로 대조): [R3] 연도별 069500·DS6·DS13L·RM1SC 대비 승패 · [R4] 승률·손익비·기대값 · [R5] 나란히 비교 · [R6] 연 회전율·비용 · [R7] 상위 10개 거래 손익 비중 · [N1] MAX 음수 종목 비중 평균 · [H1] 삼성전자·SK하이닉스 평균 비중 · [H2] 일간 상관(VB1 포함) · [H3] VB1 MDD 구간 · [H4] 하루 지연 요약 · [W4] 월 신호일 앞당김(mxinfo2) · [W8] 두 종목 수익 0 처리 CAGR(mxinfo, neutralize=005930,000660) · [W9] 의심 종목-일 처리 없음 비교(mxinfo, zero 비움) · [W10] 반대 포트폴리오 MXR1·MXR1C(mxinfo)`);
    if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.map((x) => `  - ${x}`).join("\n")}`); throw new Error("사전 점검 실패 — 시험하지 않고 중단해 보고한다"); }
    console.log(`\nMAX 사전 점검 통과(성과는 계산·출력하지 않았다; DS6 재현 줄은 환경 확인용) | ${storageLine()} | 외부 요청 0 | DART·KRX 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "mxinfo") {
    // 정보용(시험 아님, 시험 번호·게이트 없음): MX1·MX1C·반대 포트폴리오 MXR1·MXR1C·DS13L·RM1SC·069500·DS6 구간별 CAGR/MDD — 의심 종목-일 처리 유무(zero)·두 종목 수익 0 처리(neutralize) 비교용.
    const ns1 = mkMX("MX1", MX1_P0, MX1_NB), nsr = mkMX("MXR1", MX1_P0, [], { rev: true }), cN = startOf(ns1, false), Wx = windowsFor(cN), from = Wx.FULL.from, sigSet = new Set(monthEndIdx.filter((c) => c > cN).map((c) => CAL[c]));
    const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, from), comb = (r: RebalRun): { dates: string[]; ret: number[] } => combineN([coreFull, slFromRun(r)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run;
    const sat = runS(ns1, MX1_P0, cN, null, { lag: 1, detail: true }), satR = runS(nsr, MX1_P0, cN, null, { lag: 1, detail: true });
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [
      { nm: "MX1", run: sat }, { nm: "MX1C", run: comb(sat) }, { nm: "MXR1", run: satR }, { nm: "MXR1C", run: comb(satR) }, { nm: "DS13L", run: d13Of("LV1", cN, Wx).base.res.run }, { nm: "RM1SC", run: rm1scOf(cN, Wx).res.run },
      { nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run },
    ];
    console.log(`\n=== 정보용: ${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 적용(${suspectLog.length}건)` : "의심 종목-일 처리 없음"}${NEUTRALIZE_ON ? ` · 수익 0 처리 종목 ${process.env.NEUTRALIZE_CODES ?? ""}` : ""} (CAGR % / MDD %; 시작 ${CAL[cN]} 신호; MXR1·MXR1C = MAX 높은 순(가장 많이 발행한 종목) 반대 포트폴리오) ===`);
    console.log(`| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART·KRX 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "mxinfo2") {
    // 정보용 [W4]: 월 신호일 앞당김 민감도(MX1·MX1C는 위성 신호일만 앞당김·코어는 그대로, DS13L·RM1SC는 d13Of·rm1scOf의 shift).
    const ns1 = mkMX("MX1", MX1_P0, MX1_NB), cN = startOf(ns1, false), Wx = windowsFor(cN), from = Wx.FULL.from;
    const cell = (r: { dates: string[]; ret: number[] }): string => { const s = h.st(r, Wx.FULL); return `${f2(s.cagr)} / ${f2(s.mdd)}`; };
    console.log(`\n=== [W4] 월 신호일 앞당김 민감도(연속 전체 CAGR % / MDD %, 기준 = 앞당김 0) ===\n| 앞당김 | MX1 | MX1C | DS13L | RM1SC |\n|---|---|---|---|---|`);
    for (const sh of [0, ...MX_SHIFTS]) {
      const nsS = mkMX("MX1", MX1_P0, MX1_NB, { shift: sh }), run = runS(nsS, MX1_P0, cN, null, { lag: 1, detail: true });
      const sigSet = new Set(monthEndIdx.filter((c) => c > cN).map((c) => CAL[c - sh]));
      const nsc = combineN([sliceSl(coreOf(2, undefined, 1, {}).sl, from), slFromRun(run)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run;
      console.log(`| ${sh}일 | ${cell(run)} | ${cell(nsc)} | ${cell(d13Of("LV1", cN, Wx, sh).base.res.run)} | ${cell(rm1scOf(cN, Wx, { shift: sh }).res.run)} |`);
    }
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART·KRX 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "axpre") {
    // 가설 사전 점검(${HY.id}·${HY.id}C 성과 미계산): 데이터 표준·시작·재현(DS13L·RM1SC), 계산 가능 비율, 신호값·순위·선정 독립 재계산(월말 20개 × 기본·이웃 4개), 구조·불변식, 체결·소멸, ${HY.id}C 날짜 축·월 재조정 경로.
    const HY = axHyp(), fails: string[] = [];
    await axPrep(HY);
    const ns1 = mkAX(HY, HY.id, HY.P0, HY.nbs), cN = startOf(ns1, false), cR = startOf(RM1, false), Wd = axWindows(cN), days = monthEndIdx.filter((x) => x >= cN);
    const cStd = CAL.indexOf(AX_STD_START_SIGNAL), WdStd = windowsFor(cStd), isStd = HY.startSignal === AX_STD_START_SIGNAL;
    console.log(`[점검 1] 데이터 표준: 가격 보정 ${PRICE_CORRECTION_ON ? "k200p17 적용" : "미적용"} · 의심 종목-일 0% 처리 ${ZERO_SUSPECT_ON ? `적용 ${suspectLog.length}건` : "미적용"} | 소멸 관례: 마지막 종가 청산하되 직전 20거래일 중 거래정지 5일 이상이거나 마지막 종가 1,000원 미만이면 전액 손실(vbVanishLoss) | 슬리피지 신호일 K200P 구성원 ${B5_BS_SLIP_K200 * 100}%·그 밖 ${B5_BS_SLIP_OTHER * 100}% | 일간 수익률 = 보정·0% 처리된 수정 종가(S.close, 중립화 종목은 분할·병합 조정만 적용한 종가)의 연속 거래일 수익률`);
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) fails.push("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요)");
    console.log(`[점검 2] 첫 신호일: ${HY.id} ${CAL[cN]} / RM1 ${CAL[cR]} (기대 ${HY.startSignal}) | 수익률 집계 ${Wd.FULL.from}~${h.dataEnd}(기대 시작 ${CAL[CAL.indexOf(HY.startSignal) + 1]}) | 구간 ${Wd.NW.map(([nm, w]) => `${nm} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    if (isStd && cN !== cR) fails.push(`${HY.id} 첫 신호일 ${CAL[cN]} ≠ RM1 첫 신호일 ${CAL[cR]}`);
    if (CAL[cN] !== HY.startSignal) fails.push(`신호 시작일 ${CAL[cN]} ≠ ${HY.startSignal}`);
    if (Wd.FULL.from !== CAL[CAL.indexOf(HY.startSignal) + 1]) fails.push(`수익률 집계 시작 ${Wd.FULL.from} ≠ ${CAL[CAL.indexOf(HY.startSignal) + 1]}`);
    {
      const d13 = d13Of("LV1", cStd, WdStd), rm1sc = rm1scOf(cStd, WdStd);
      const sD = h.st(d13.base.res.run, WdStd.FULL), sR = h.st(rm1sc.res.run, WdStd.FULL);
      const eq = (s: { cagr: number; mdd: number }, r: readonly number[]): boolean => f2(s.cagr) === f2(r[0]) && f2(s.mdd) === f2(r[1]);
      const okD = eq(sD, AX_REF.ds13l), okR = eq(sR, AX_REF.rm1sc);
      console.log(`[점검 3] 재현(2011-02-01 틀, 시험 표준): DS13L ${f2(sD.cagr)} / ${f2(sD.mdd)} (기록 ${AX_REF.ds13l.join(" / ")}) → ${okD ? "일치" : "불일치"} | RM1SC ${f2(sR.cagr)} / ${f2(sR.mdd)} (기록 ${AX_REF.rm1sc.join(" / ")}) → ${okR ? "일치" : "불일치"} | DS6 전역 재현선은 위 "DS6 재현" 줄(11.70 / 39.15, 2011-01-04 틀; 2011-02-01 틀 ${(() => { const s6 = h.st(b6.res.run, WdStd.FULL); return `${f2(s6.cagr)} / ${f2(s6.mdd)}`; })()})`);
      if (!okD) fails.push("DS13L 재현 불일치");
      if (!okR) fails.push("RM1SC 재현 불일치");
    }
    // [점검 4] 계산 가능 비율·이웃별 계산 가능 수
    {
      const byYr = new Map<string, { n: number; ok: number; mo: number; minOk: number }>();
      let minOk = 999, lt30 = 0, nAll = 0, okAll = 0;
      for (const c of days) {
        const rk = rank200(c).list, y = CAL[c].slice(0, 4);
        let ok = 0;
        for (const s of rk) if (Number.isFinite(axScore(HY, s, c, HY.P0))) ok++;
        const e = byYr.get(y) ?? { n: 0, ok: 0, mo: 0, minOk: 999 };
        e.n += rk.length; e.ok += ok; e.mo++; e.minOk = Math.min(e.minOk, ok); byYr.set(y, e);
        minOk = Math.min(minOk, ok); if (ok < HY.P0.n) lt30++; nAll += rk.length; okAll += ok;
      }
      console.log(`[점검 4] 계산 가능 비율(${HY.id}, 신호일 ${days.length}개): 전체 ${f2((okAll / nAll) * 100)}%(${okAll}/${nAll}), 월별 최소 ${minOk}종목, ${HY.P0.n}종목 미만인 월 ${lt30}개 | 연도별 계산 가능 %: ${[...byYr.entries()].sort().map(([y, e]) => `${y} ${f2((e.ok / e.n) * 100)}`).join(" · ")}`);
      if (lt30) fails.push(`계산 가능 종목이 ${HY.P0.n}개 미만인 월 ${lt30}개(데이터 문제 — 이 가설은 시험하지 않고 건너뜀)`);
      for (const [lb, ch] of HY.nbs.filter(([, c2]) => c2.n === undefined)) {
        const P = { ...HY.P0, ...ch }, cnt = days.map((c) => axList(HY, c, P).length);
        console.log(`[점검 4] 이웃 ${lb}: 계산 가능 종목 수 최소 ${Math.min(...cnt)} 평균 ${f2(avg(cnt))} 최대 ${Math.max(...cnt)}`);
        { const lows = days.map((c, k2) => [CAL[c], cnt[k2]] as [string, number]).filter(([, n]) => n < P.n); if (lows.length) console.log(`[점검 4] 이웃 ${lb}: 계산 가능 종목이 ${P.n}개 미만인 월 ${lows.length}개: ${lows.slice(0, 12).map(([d, n]) => `${d}(${n})`).join(", ")}`); }
        if (Math.min(...cnt) < P.n) fails.push(`이웃 ${lb} 계산 가능 종목 최소 ${Math.min(...cnt)} < ${P.n}`);
      }
    }
    // [점검 4c] 의심 종목-일 0% 처리 전체 확인: 신호가 일간 수익률을 쓰므로 처리된 날의 일간 수익률이 0인지(연속 거래일 행이 있는 경우)
    {
      let consec = 0, zeroOk = 0, gapN = 0;
      const bad: string[] = [];
      for (const sl of suspectLog) {
        const s = h.byCode.get(sl.code) as S, i = s.idx.get(sl.date), k = h.calIdx.get(sl.date) as number, j = s.idx.get(CAL[k - 1]);
        if (i === undefined || j === undefined) { gapN++; continue; }
        consec++;
        const cl = mxClose(s), r = cl[i] / cl[j] - 1;
        if (Math.abs(r) < 1e-9) zeroOk++; else bad.push(`${sl.code} ${sl.date} ${r}`);
      }
      console.log(`[점검 4c] 의심 종목-일 0% 처리 ${suspectLog.length}건 전체: 전 거래일 행이 있는 ${consec}건 중 수익률 0 확인 ${zeroOk}건, 행이 없어 일간 수익률에서 제외되는 ${gapN}건${bad.length ? ` | 0 아님 ${bad.length}건: ${bad.slice(0, 5).join(", ")}` : ""}`);
      if (bad.length) fails.push(`0% 처리일 수익률이 0이 아닌 경우 ${bad.length}건`);
    }
    // [점검 4d] 수급 미래 누수: 신호일 c 뒤(c+1 이후)의 수급을 모두 지워도(NaN) 기본·이웃 신호값이 같아야 한다(수급은 신호일 c 장 마감 후 확정, 체결은 c 다음 거래일 종가 — queue-20261206.md §1)
    if ((AX4_FLOW_IDS as readonly string[]).includes(HY.id)) {
      const fm = axFlow as unknown as Map<string, { f: Float64Array; o: Float64Array; p: Float64Array }> | null;
      if (!fm) throw new Error("수급 파일이 로딩되지 않았다 — 중단");
      const rngL = mulberry32(AX_RECALC_SEED + 4), pickD: number[] = [];
      while (pickD.length < Math.min(AX_RECALC_MONTHS, days.length)) { const c = days[Math.floor(rngL() * days.length)]; if (!pickD.includes(c)) pickD.push(c); }
      let nChk = 0, nBad = 0, nFutureDays = 0;
      for (const [, ch] of [["기본", {}] as [string, Partial<AxP>], ...HY.nbs.filter(([, c2]) => c2.n === undefined)]) {
        const P = { ...HY.P0, ...ch };
        for (const c of pickD) {
          const Pe = axEff(HY, c, P), members = rank200(c).list;
          fpdMemo.clear();
          const before = members.map((s) => axScore(HY, s, c, Pe));
          const saved = new Map<string, { f: Float64Array; o: Float64Array; p: Float64Array }>();
          for (const s of members) {
            const fl = fm.get(s.code);
            if (!fl) continue;
            saved.set(s.code, fl);
            for (let k = c + 1; k < nCal; k++) if (Number.isFinite(fl.f[k]) || Number.isFinite(fl.o[k]) || Number.isFinite(fl.p[k])) nFutureDays++;
            const m = { f: fl.f.slice(), o: fl.o.slice(), p: fl.p.slice() };
            m.f.fill(Number.NaN, c + 1); m.o.fill(Number.NaN, c + 1); m.p.fill(Number.NaN, c + 1);
            fm.set(s.code, m);
          }
          fpdMemo.clear();
          const after = members.map((s) => axScore(HY, s, c, Pe));
          for (const [code, fl] of saved) fm.set(code, fl);
          fpdMemo.clear();
          members.forEach((_, k) => { nChk++; if (!(Object.is(before[k], after[k]) || before[k] === after[k])) nBad++; });
        }
      }
      console.log(`[점검 4d] 수급 미래 누수(${HY.id}): 무작위 월말 ${pickD.length}개 × (기본 + 창 이웃) 종목 ${nChk}건 비교(신호일 뒤 수급 ${nFutureDays}종목-일을 지우고 다시 계산) → 값이 달라진 것 ${nBad}건`);
      if (nBad) fails.push(`수급 미래 누수 의심 ${nBad}건`);
    }
    // [점검 5] 독립 재계산: 신호값·순위·선정을 별도 구현(날짜 문자열·행 맵·월말 날짜를 CAL에서 다시 도출)으로 계산해 모듈과 대조
    {
      const rngA = mulberry32(AX_RECALC_SEED);
      const indep = (c: number, P: AxP, held: ReadonlySet<string>, rev = false): { list: { code: string; x: number }[]; tg: Map<string, number> } => {
        const rk = rank200(c), dc = CAL[c], e: { code: string; x: number; mc: number }[] = [], asc = HY.asc !== rev, Pe = axEff(HY, c, P);
        const fill = (Pp: AxP): void => { e.length = 0; for (const s of rk.list) { const x = axIndep(HY, s, c, Pp); if (Number.isFinite(x)) e.push({ code: s.code, x, mc: s.mcapRow[s.idx.get(dc) as number] }); } };
        fill(Pe);
        if (e.length < P.n && (Pe.a !== HY.P0.a || Pe.minA !== HY.P0.minA || Pe.b !== HY.P0.b || Pe.minB !== HY.P0.minB)) fill({ ...Pe, a: HY.P0.a, minA: HY.P0.minA, b: HY.P0.b, minB: HY.P0.minB });
        e.sort((a, b) => (asc ? a.x - b.x : b.x - a.x) || b.mc - a.mc || (a.code < b.code ? -1 : 1));
        const rankOf = new Map(e.map((x, k) => [x.code, k + 1])), chosen: string[] = [];
        for (const code of [...held].filter((code) => (rankOf.get(code) ?? Infinity) <= P.keepRank).sort((a, b) => (rankOf.get(a) as number) - (rankOf.get(b) as number))) if (chosen.length < P.n) chosen.push(code);
        for (const x of e) { if (chosen.length >= P.n) break; if (!chosen.includes(x.code)) chosen.push(x.code); }
        return { list: e.map(({ code, x }) => ({ code, x })), tg: new Map(chosen.map((code) => [code, 1 / P.n] as [string, number])) };
      };
      let nCk = 0, nOk = 0;
      const sets: [string, AxP][] = [["기본", HY.P0], ...HY.nbs.map(([lb, ch]) => [lb, { ...HY.P0, ...ch }] as [string, AxP])];
      for (const [lb, P] of sets) {
        const pt = pathTgG(mkAX(HY, `${HY.id}-${lb}`, P, []), cN), picks = new Set<number>();
        while (picks.size < Math.min(AX_RECALC_MONTHS, pt.length)) picks.add(Math.floor(rngA() * pt.length));
        for (const j of [...picks].sort((a, b) => a - b)) {
          const { c, t } = pt[j], held: ReadonlySet<string> = j > 0 ? new Set(pt[j - 1].t.keys()) : new Set(), exp = indep(c, P, held), got = axList(HY, c, P);
          nCk++;
          const lsOk = exp.list.length === got.length && exp.list.every((x, k) => x.code === got[k].code && Math.abs(x.x - got[k].x) <= (AX2_HYPS[HY.id] || AX3_HYPS[HY.id] || AX4_HYPS[HY.id] || AX5_HYPS[HY.id] || AX6_HYPS[HY.id] || AX7_HYPS[HY.id] || AX8_HYPS[HY.id] || AX9_HYPS[HY.id] || AX10_HYPS[HY.id] || AX11_HYPS[HY.id] || AX12_HYPS[HY.id] || AX13_HYPS[HY.id] || AX14_HYPS[HY.id] ? AX2_RECALC_REL_TOL : 1e-12) * Math.max(1, Math.abs(x.x)));
          const tgOk = exp.tg.size === t.size && [...exp.tg.keys()].every((code) => t.has(code));
          if (!lsOk) fails.push(`신호값·순위 불일치 ${CAL[c]} [${lb}]: 모듈 ${got.length}개 독립 ${exp.list.length}개`);
          if (!tgOk) fails.push(`목표표 불일치 ${CAL[c]} [${lb}]: 모듈 ${t.size}종목 독립 ${exp.tg.size}종목`);
          if (lsOk && tgOk) nOk++;
        }
      }
      console.log(`[점검 5] 신호값·순위·선정 독립 재계산(${HY.id}): ${nCk}건(기본 + 이웃 4개 × 무작위 월말 ${AX_RECALC_MONTHS}개, 시드 ${AX_RECALC_SEED}, 목표표는 pathTgG 경로 기준) 중 일치 ${nOk}건`);
    }
    // [점검 6] 불변식: 전 신호일 경로(기본·이웃 4개)
    {
      const sets: [string, AxP][] = [["기본", HY.P0], ...HY.nbs.map(([lb, ch]) => [lb, { ...HY.P0, ...ch }] as [string, AxP])];
      for (const [lb, P] of sets) {
        const pt = pathTgG(mkAX(HY, `${HY.id}-${lb}`, P, []), cN);
        let bad = 0, wBad = 0, nMin = 999, nMax = 0, nSum = 0;
        let prev = new Set<string>();
        for (const { c, t } of pt) {
          const lst = axList(HY, c, P), rankOf = new Map(lst.map((x, k) => [x.code, k + 1])), sumW = [...t.values()].reduce((a, x) => a + x, 0);
          if (Math.abs(sumW - 1) > AX_INVARIANT_TOL) wBad++;
          for (const code of t.keys()) {
            const r = rankOf.get(code);
            if (r === undefined) bad++;
            else if (r > P.n && !(prev.has(code) && r <= P.keepRank)) bad++;
          }
          if (t.size > P.n) bad++;
          nMin = Math.min(nMin, t.size); nMax = Math.max(nMax, t.size); nSum += t.size; prev = new Set(t.keys());
        }
        console.log(`[점검 6] 불변식 [${lb}]: 신호일 ${pt.length}개 | 목표 종목 수 최소 ${nMin} 평균 ${f2(nSum / pt.length)} 최대 ${nMax}(상한 ${P.n}) | 비중 합 ≠ 1 ${wBad}개월 · 규칙 위반(계산 불가 종목 선택·순위 밖 유지) ${bad}건`);
        if (wBad || bad) fails.push(`불변식 위반 [${lb}]: 비중합 ${wBad} · 규칙 ${bad}`);
      }
    }
    // [점검 7] 체결·소멸·진입 정합, [점검 8] ${HY.id}C
    {
      const run = runS(ns1, HY.P0, cN, null, { lag: 1, detail: true });
      const hmax = Math.max(...run.nPos.map((x, k) => x - (run.nDefer[k] ?? 0)));
      const sigAt = (c: number): number => monthEndIdx.filter((x) => x <= c).pop() as number;
      const bad = run.trades.concat(run.open).filter((t) => !axList(HY, sigAt(t.entryC - 1), HY.P0).some((x) => x.code === t.code)).length;
      console.log(`[점검 7] ${HY.id}: 보유 종목 수 최대(순연 제외) ${hmax}(목표 ${HY.P0.n}) | 첫 체결일 ${CAL[run.entryCs[0]]}(신호일 다음 거래일 ${CAL[cN + 1]}) | 진입 ${run.entryCs.length}건 | 평균 투자 비중 ${f2(avg(run.inv) * 100)}% | 진입 종목 중 직전 월말 계산 가능 목록 밖 ${bad}건`);
      if (hmax > HY.P0.n) fails.push(`보유 종목 수 ${hmax} > ${HY.P0.n}`);
      if (run.entryCs[0] !== cN + 1) fails.push(`첫 체결일 ${CAL[run.entryCs[0]]} ≠ ${CAL[cN + 1]}`);
      if (bad) fails.push(`진입 종목 중 계산 가능 목록 밖 ${bad}건`);
      const vl = run.trades.filter((t) => t.reason === "폐지(전액 손실)").length, vs = run.trades.filter((t) => t.reason === "폐지").length;
      console.log(`[점검 7] ${HY.id} 소멸 종목 청산: 마지막 종가 청산 ${vs}건 · 전액 손실 ${vl}건(닫힌 거래 ${run.trades.length}건 중)`);
      const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, Wd.FULL.from), sat = slFromRun(run);
      if (coreFull.dates.length !== sat.dates.length || coreFull.dates.some((x, k) => x !== sat.dates[k])) fails.push(`${HY.id}C 날짜 축`);
      else console.log(`[점검 8] ${HY.id}C 날짜 축: 코어 ${coreFull.dates[0]}~${coreFull.dates[coreFull.dates.length - 1]}(${coreFull.dates.length}일) = 위성 일치`);
      const a = combineN([coreFull, sat], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, null).run.ret, b = combine2(coreFull, sat, B5_CORE_W, CS_MOVE_COST).run.ret;
      let mxd = 0;
      for (let k = 0; k < a.length; k++) mxd = Math.max(mxd, Math.abs(a[k] - b[k]));
      const sig = [...new Set(monthEndIdx.filter((c) => c > cN).map((c) => CAL[c]))], sg1 = ns1.signalDays.filter((c) => c > cN).map((c) => CAL[c]);
      const okSig = sig.length === sg1.length && sig.every((d, k) => d === sg1[k]);
      console.log(`[점검 8] 월 리밸런스 경로: combineN(매일) ↔ combine2 일수익률 최대 차이 ${mxd.toExponential(2)}%p | 월 재조정 신호일 ${sig.length}개(${sig[0]}~${sig[sig.length - 1]}), ${HY.id} 월말 신호일(첫 신호일 제외)과 ${okSig ? "일치" : "불일치"}`);
      if (!(mxd < 1e-9)) fails.push(`combineN(매일) ≠ combine2 (최대 차이 ${mxd})`);
      if (!okSig) fails.push(`월 재조정 신호일 ≠ ${HY.id} 월말 신호일`);
      const mm = combineN([coreFull, sat], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, new Set(sig)), yrs = (Date.parse(h.dataEnd) - Date.parse(Wd.FULL.from)) / 86_400_000 / 365.25;
      if (HY.id === "FIP1") { // 포워드 도구용 엔진 구현(lib/ds13Engine.ts fip1cOf)이 시험 코드의 FIP1C와 같은 일수익을 내는지(fip1c-forward-freeze.md §4)
        const ef = E.fip1cOf(cN, Wd).res.run, sameDates = ef.dates.length === mm.run.dates.length && ef.dates.every((d, k) => d === mm.run.dates[k]);
        let mxe = 0;
        if (sameDates) for (let k = 0; k < ef.ret.length; k++) mxe = Math.max(mxe, Math.abs(ef.ret[k] - mm.run.ret[k]));
        console.log(`[점검 9] FIP1C 엔진 구현(lib/ds13Engine.ts) ↔ 시험 코드: 날짜 ${sameDates ? "일치" : "불일치"}(${ef.dates.length}일), 일수익률 최대 차이 ${mxe.toExponential(2)}%p`);
        if (!sameDates || !(mxe === 0)) fails.push(`FIP1C 엔진 구현 ≠ 시험 코드 (날짜 ${sameDates}, 최대 차이 ${mxe})`);
      }
      console.log(`[점검 8] ${HY.id}C 월 리밸런스 이동 금액 연 ${f2((mm.moved.reduce((s2, x) => s2 + x, 0) * 100) / yrs)}% (이동 비용 ${CS_MOVE_COST * 100}%)`);
    }
    console.log(`\n정보용 항목 구현 목록(시험 출력에서 이 머리표로 대조): [R3] 연도별 069500·DS6·DS13L·RM1SC 대비 승패 · [R4] 승률·손익비·기대값 · [R5] 나란히 비교 · [R6] 연 회전율·비용 · [R7] 상위 10개 거래 손익 비중 · [N1] MAX 음수 종목 비중 평균 · [H1] 삼성전자·SK하이닉스 평균 비중 · [H2] 일간 상관(VB1 포함) · [H3] VB1 MDD 구간 · [H4] 하루 지연 요약 · [W4] 월 신호일 앞당김(mxinfo2) · [W8] 두 종목 수익 0 처리 CAGR(mxinfo, neutralize=005930,000660) · [W9] 의심 종목-일 처리 없음 비교(mxinfo, zero 비움) · [W10] 반대 포트폴리오 ${HY.id}R·${HY.id}RC(mxinfo)`);
    if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.map((x) => `  - ${x}`).join("\n")}`); throw new Error("사전 점검 실패 — 시험하지 않고 중단해 보고한다"); }
    console.log(`\n가설 사전 점검 통과(성과는 계산·출력하지 않았다; DS6 재현 줄은 환경 확인용) | ${storageLine()} | 외부 요청 0 | DART·KRX 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "axinfo") {
    const HY = axHyp();
    await axPrep(HY);
    // 정보용(시험 아님, 시험 번호·게이트 없음): ${HY.id}·${HY.id}C·반대 포트폴리오 ${HY.id}R·${HY.id}RC·DS13L·RM1SC·069500·DS6 구간별 CAGR/MDD — 의심 종목-일 처리 유무(zero)·두 종목 수익 0 처리(neutralize) 비교용.
    const ns1 = mkAX(HY, HY.id, HY.P0, HY.nbs), nsr = mkAX(HY, HY.id + "R", HY.P0, [], { rev: true }), cN = startOf(ns1, false), Wx = axWindows(cN), from = Wx.FULL.from, sigSet = new Set(monthEndIdx.filter((c) => c > cN).map((c) => CAL[c]));
    const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, from), comb = (r: RebalRun): { dates: string[]; ret: number[] } => combineN([coreFull, slFromRun(r)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run;
    const sat = runS(ns1, HY.P0, cN, null, { lag: 1, detail: true }), satR = runS(nsr, HY.P0, cN, null, { lag: 1, detail: true });
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [
      { nm: HY.id, run: sat }, { nm: (HY.id + "C"), run: comb(sat) }, { nm: (HY.id + "R"), run: satR }, { nm: (HY.id + "RC"), run: comb(satR) }, { nm: "DS13L", run: d13Of("LV1", cN, Wx).base.res.run }, { nm: "RM1SC", run: rm1scOf(cN, Wx).res.run },
      { nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run },
    ];
    console.log(`\n=== 정보용: ${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 적용(${suspectLog.length}건)` : "의심 종목-일 처리 없음"}${NEUTRALIZE_ON ? ` · 수익 0 처리 종목 ${process.env.NEUTRALIZE_CODES ?? ""}` : ""} (CAGR % / MDD %; 시작 ${CAL[cN]} 신호; ${HY.id}R·${HY.id}RC = 신호 반대 방향 상위 30 포트폴리오) ===`);
    console.log(`| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART·KRX 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "axinfo2") {
    const HY = axHyp();
    await axPrep(HY);
    // 정보용 [W4]: 월 신호일 앞당김 민감도(${HY.id}·${HY.id}C는 위성 신호일만 앞당김·코어는 그대로, DS13L·RM1SC는 d13Of·rm1scOf의 shift).
    const ns1 = mkAX(HY, HY.id, HY.P0, HY.nbs), cN = startOf(ns1, false), Wx = axWindows(cN), from = Wx.FULL.from;
    const cell = (r: { dates: string[]; ret: number[] }): string => { const s = h.st(r, Wx.FULL); return `${f2(s.cagr)} / ${f2(s.mdd)}`; };
    console.log(`\n=== [W4] 월 신호일 앞당김 민감도(연속 전체 CAGR % / MDD %, 기준 = 앞당김 0) ===\n| 앞당김 | ${HY.id} | ${HY.id}C | DS13L | RM1SC |\n|---|---|---|---|---|`);
    for (const sh of [0, ...AX_SHIFTS]) {
      const nsS = mkAX(HY, HY.id, HY.P0, HY.nbs, { shift: sh }), run = runS(nsS, HY.P0, cN, null, { lag: 1, detail: true });
      const sigSet = new Set(monthEndIdx.filter((c) => c > cN).map((c) => CAL[c - sh]));
      const nsc = combineN([sliceSl(coreOf(2, undefined, 1, {}).sl, from), slFromRun(run)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run;
      console.log(`| ${sh}일 | ${cell(run)} | ${cell(nsc)} | ${cell(d13Of("LV1", cN, Wx, sh).base.res.run)} | ${cell(rm1scOf(cN, Wx, { shift: sh }).res.run)} |`);
    }
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART·KRX 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "nspre") {
    // 순발행 사전 점검(NS1·NS1C 성과 미계산): 데이터 표준·시작·재현(DS13L·RM1SC), 계산 가능 비율·불연속 제외, 순발행·순위·선정 독립 재계산(월말 20개 × 기본·이웃 4개), 구조·불변식, 체결·소멸, NS1C 날짜 축·월 재조정 경로.
    const fails: string[] = [];
    const ns1 = mkNS("NS1", NS1_P0, NS1_NB), cN = startOf(ns1, false), cR = startOf(RM1, false), Wd = windowsFor(cN), days = monthEndIdx.filter((x) => x >= cN);
    console.log(`[점검 1] 데이터 표준: 가격 보정 ${PRICE_CORRECTION_ON ? "k200p17 적용" : "미적용"} · 의심 종목-일 0% 처리 ${ZERO_SUSPECT_ON ? `적용 ${suspectLog.length}건` : "미적용"} | 소멸 관례: 마지막 종가 청산하되 직전 20거래일 중 거래정지 5일 이상이거나 마지막 종가 1,000원 미만이면 전액 손실(vbVanishLoss) | 슬리피지 신호일 K200P 구성원 ${B5_BS_SLIP_K200 * 100}%·그 밖 ${B5_BS_SLIP_OTHER * 100}% | 대리 주식 수 = 시총 ÷ (원 종가 × 분할·병합 누적 계수), 가격 보정·중립화 제외`);
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) fails.push("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요)");
    console.log(`[점검 2] 첫 신호일: NS1 ${CAL[cN]} / RM1 ${CAL[cR]} (기대 ${NS_START_SIGNAL}) | 수익률 집계 ${Wd.FULL.from}~${h.dataEnd}(기대 시작 ${NS_START_FIRST_FILL}) | 구간 ${Wd.NW.map(([nm, w]) => `${nm} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    if (cN !== cR) fails.push(`NS1 첫 신호일 ${CAL[cN]} ≠ RM1 첫 신호일 ${CAL[cR]}`);
    if (CAL[cN] !== NS_START_SIGNAL) fails.push(`신호 시작일 ${CAL[cN]} ≠ ${NS_START_SIGNAL}`);
    if (Wd.FULL.from !== NS_START_FIRST_FILL) fails.push(`수익률 집계 시작 ${Wd.FULL.from} ≠ ${NS_START_FIRST_FILL}`);
    {
      const d13 = d13Of("LV1", cN, Wd), rm1sc = rm1scOf(cN, Wd);
      const sD = h.st(d13.base.res.run, Wd.FULL), sR = h.st(rm1sc.res.run, Wd.FULL);
      const eq = (s: { cagr: number; mdd: number }, r: readonly number[]): boolean => f2(s.cagr) === f2(r[0]) && f2(s.mdd) === f2(r[1]);
      const okD = eq(sD, NS_REF.ds13l), okR = eq(sR, NS_REF.rm1sc);
      console.log(`[점검 3] 재현(2011-02-01 틀, 시험 표준): DS13L ${f2(sD.cagr)} / ${f2(sD.mdd)} (기록 ${NS_REF.ds13l.join(" / ")}) → ${okD ? "일치" : "불일치"} | RM1SC ${f2(sR.cagr)} / ${f2(sR.mdd)} (기록 ${NS_REF.rm1sc.join(" / ")}) → ${okR ? "일치" : "불일치"} | DS6 전역 재현선은 위 "DS6 재현" 줄(11.70 / 39.15, 2011-01-04 틀; 2011-02-01 틀 ${(() => { const s6 = h.st(b6.res.run, Wd.FULL); return `${f2(s6.cagr)} / ${f2(s6.mdd)}`; })()})`);
      if (!okD) fails.push("DS13L 재현 불일치");
      if (!okR) fails.push("RM1SC 재현 불일치");
    }
    // [점검 4] 계산 가능 비율·불연속 제외
    {
      const k200Ever = new Set<string>();
      for (const d of monthEndIdx.filter((x) => x >= cN)) for (const s of rank200(d).list) k200Ever.add(s.code);
      let nGl = 0, nBadEv = 0;
      const glList: string[] = [];
      for (const code of k200Ever) { const s = h.byCode.get(code) as S, g = nsGlitch(s); nGl += g.length; for (const d of g) glList.push(`${label(code)} ${d}`); nBadEv += (h.adjustments.get(code) ?? []).length; }
      console.log(`[점검 4] 조정 이벤트 연속성: K200P 이력 종목 ${k200Ever.size}개의 조정 이벤트 ${nBadEv}건 중 이벤트일 대리값 변화 ±${NS_GLITCH_TOL * 100}% 초과(불연속) ${nGl}건${nGl ? `: ${glList.slice(0, 12).join(", ")}` : ""}`);
      const byYr = new Map<string, { n: number; ok: number; mo: number; minOk: number; gl: number }>();
      let minOk = 999, lt30 = 0, glAll = 0, nAll = 0, okAll = 0;
      for (const c of days) {
        const rk = rank200(c).list, y = CAL[c].slice(0, 4);
        let ok = 0, gl = 0;
        for (const s of rk) { const x = nsX(s, c, NS1_P0.win), xr = nsX(s, c, NS1_P0.win, false); if (Number.isFinite(x)) ok++; else if (Number.isFinite(xr)) gl++; }
        const e = byYr.get(y) ?? { n: 0, ok: 0, mo: 0, minOk: 999, gl: 0 };
        e.n += rk.length; e.ok += ok; e.mo++; e.minOk = Math.min(e.minOk, ok); e.gl += gl; byYr.set(y, e);
        minOk = Math.min(minOk, ok); if (ok < NS1_P0.n) lt30++; glAll += gl; nAll += rk.length; okAll += ok;
      }
      console.log(`[점검 4] 계산 가능 비율(창 ${NS1_P0.win}, 신호일 ${days.length}개): 전체 ${f2((okAll / nAll) * 100)}%(${okAll}/${nAll}), 월별 최소 ${minOk}종목, ${NS1_P0.n}종목 미만인 월 ${lt30}개, 불연속 제외 종목-월 ${glAll}건 | 연도별 계산 가능 %: ${[...byYr.entries()].sort().map(([y, e]) => `${y} ${f2((e.ok / e.n) * 100)}`).join(" · ")}`);
      if (lt30) fails.push(`계산 가능 종목이 ${NS1_P0.n}개 미만인 월 ${lt30}개(멈추고 보고)`);
      // 창 126·504 이웃의 계산 가능 수
      for (const [lb, ch] of NS1_NB.filter(([, c2]) => c2.win !== undefined)) {
        const P = { ...NS1_P0, ...ch }, cnt = days.map((c) => nsList(c, P).length);
        console.log(`[점검 4] 이웃 ${lb}: 계산 가능 종목 수 최소 ${Math.min(...cnt)} 평균 ${f2(avg(cnt))} 최대 ${Math.max(...cnt)}${P.win > NS1_P0.win ? ` (c − ${P.win} < 0인 신호일 ${days.filter((c) => c - P.win < 0).length}개는 창 ${NS1_P0.win}로 대신)` : ""}`);
        if (Math.min(...cnt) < P.n) fails.push(`이웃 ${lb} 계산 가능 종목 최소 ${Math.min(...cnt)} < ${P.n}`);
      }
    }
    // [점검 5] 독립 재계산: 달력 인덱스·캐시·누적 배열을 쓰지 않고 날짜 문자열·조정 이벤트 곱으로 대리 주식 수·순발행·순위·선정을 다시 계산
    {
      const rngN = mulberry32(NS_RECALC_SEED);
      const sharesAt = (s: S, i: number): number => {
        let f = 1;
        for (const e of h.adjustments.get(s.code) ?? []) if (e.eventDate > s.dates[i]) f *= e.factor;
        return s.raw[i] > 0 && s.mcapRow[i] > 0 ? (s.mcapRow[i] * 1e8) / (s.raw[i] * f) : Number.NaN;
      };
      const rowBeforeStr = (s: S, k: number): number | undefined => {
        const d = CAL[k], dMin = CAL[Math.max(k - NS_ROW_LOOKBACK, 0)];
        let best: string | undefined;
        for (const dd of s.dates) if (dd <= d && dd >= dMin && (best === undefined || dd > best)) best = dd;
        return best === undefined ? undefined : s.idx.get(best);
      };
      const indep = (c: number, P: NsP, held: ReadonlySet<string>, rev = false): { list: { code: string; x: number }[]; tg: Map<string, number> } => {
        const win = c - P.win < 0 ? NS1_P0.win : P.win, rk = rank200(c), dc = CAL[c], e: { code: string; x: number; mc: number }[] = [];
        for (const s of rk.list) {
          if (c - win < 0) continue;
          const i1 = rowBeforeStr(s, c), i0 = rowBeforeStr(s, c - win);
          if (i1 === undefined || i0 === undefined) continue;
          let glitch = false;
          for (const ev of h.adjustments.get(s.code) ?? []) {
            const ie = s.dates.indexOf(ev.eventDate);
            if (ie >= 1 && Math.abs(sharesAt(s, ie) / sharesAt(s, ie - 1) - 1) > NS_GLITCH_TOL && ev.eventDate > s.dates[i0] && ev.eventDate <= s.dates[i1]) glitch = true;
          }
          if (glitch) continue;
          const a = sharesAt(s, i1), b = sharesAt(s, i0);
          if (!(a > 0 && b > 0)) continue;
          const x = Math.log(a) - Math.log(b);
          e.push({ code: s.code, x: Math.abs(x) < NS_TIE_EPS ? 0 : x, mc: s.mcapRow[s.idx.get(dc) as number] });
        }
        e.sort((a, b) => (rev ? b.x - a.x : a.x - b.x) || b.mc - a.mc || (a.code < b.code ? -1 : 1));
        const rankOf = new Map(e.map((x, k) => [x.code, k + 1])), chosen: string[] = [];
        for (const code of [...held].filter((code) => (rankOf.get(code) ?? Infinity) <= P.keepRank).sort((a, b) => (rankOf.get(a) as number) - (rankOf.get(b) as number))) if (chosen.length < P.n) chosen.push(code);
        for (const x of e) { if (chosen.length >= P.n) break; if (!chosen.includes(x.code)) chosen.push(x.code); }
        return { list: e.map(({ code, x }) => ({ code, x })), tg: new Map(chosen.map((code) => [code, 1 / P.n] as [string, number])) };
      };
      let nCk = 0, nOk = 0;
      const sets: [string, NsP][] = [["기본", NS1_P0], ...NS1_NB.map(([lb, ch]) => [lb, { ...NS1_P0, ...ch }] as [string, NsP])];
      for (const [lb, P] of sets) {
        const pt = pathTgG(mkNS(`NS1-${lb}`, P, []), cN), picks = new Set<number>();
        while (picks.size < Math.min(NS_RECALC_MONTHS, pt.length)) picks.add(Math.floor(rngN() * pt.length));
        for (const j of [...picks].sort((a, b) => a - b)) {
          const { c, t } = pt[j], held: ReadonlySet<string> = j > 0 ? new Set(pt[j - 1].t.keys()) : new Set(), exp = indep(c, P, held), got = nsList(c, P);
          nCk++;
          const lsOk = exp.list.length === got.length && exp.list.every((x, k) => x.code === got[k].code && Math.abs(x.x - got[k].x) <= 1e-12);
          const tgOk = exp.tg.size === t.size && [...exp.tg.keys()].every((code) => t.has(code));
          if (!lsOk) fails.push(`순발행·순위 불일치 ${CAL[c]} [${lb}]: 모듈 ${got.length}개 독립 ${exp.list.length}개`);
          if (!tgOk) fails.push(`목표표 불일치 ${CAL[c]} [${lb}]: 모듈 ${t.size}종목 독립 ${exp.tg.size}종목`);
          if (lsOk && tgOk) nOk++;
        }
      }
      console.log(`[점검 5] 순발행·순위·선정 독립 재계산: ${nCk}건(기본 + 이웃 4개 × 무작위 월말 ${NS_RECALC_MONTHS}개, 시드 ${NS_RECALC_SEED}, 목표표는 pathTgG 경로 기준; 대리 주식 수는 날짜 문자열·조정 이벤트 곱으로 따로 계산) 중 일치 ${nOk}건`);
    }
    // [점검 6] 불변식: 전 신호일 경로(기본·이웃 4개)
    {
      const sets: [string, NsP][] = [["기본", NS1_P0], ...NS1_NB.map(([lb, ch]) => [lb, { ...NS1_P0, ...ch }] as [string, NsP])];
      for (const [lb, P] of sets) {
        const pt = pathTgG(mkNS(`NS1-${lb}`, P, []), cN);
        let bad = 0, wBad = 0, nMin = 999, nMax = 0, nSum = 0, negSum = 0, zeroSum = 0;
        let prev = new Set<string>();
        for (const { c, t } of pt) {
          const lst = nsList(c, P), rankOf = new Map(lst.map((x, k) => [x.code, k + 1])), xOf = new Map(lst.map((x) => [x.code, x.x]));
          const sumW = [...t.values()].reduce((a, x) => a + x, 0);
          if (Math.abs(sumW - 1) > NS_INVARIANT_TOL) wBad++;
          for (const code of t.keys()) {
            const r = rankOf.get(code);
            if (r === undefined) bad++;
            else if (r > P.n && !(prev.has(code) && r <= P.keepRank)) bad++;
            const x = xOf.get(code) ?? 0;
            if (x < 0) negSum++; else if (x === 0) zeroSum++;
          }
          if (t.size > P.n) bad++;
          nMin = Math.min(nMin, t.size); nMax = Math.max(nMax, t.size); nSum += t.size; prev = new Set(t.keys());
        }
        console.log(`[점검 6] 불변식 [${lb}]: 신호일 ${pt.length}개 | 목표 종목 수 최소 ${nMin} 평균 ${f2(nSum / pt.length)} 최대 ${nMax}(상한 ${P.n}) | 비중 합 ≠ 1 ${wBad}개월 · 규칙 위반(계산 불가 종목 선택·순위 밖 유지) ${bad}건 | 선정 중 음수 ${f2((negSum / nSum) * 100)}% · 동률 0 ${f2((zeroSum / nSum) * 100)}%`);
        if (wBad || bad) fails.push(`불변식 위반 [${lb}]: 비중합 ${wBad} · 규칙 ${bad}`);
      }
    }
    // [점검 7] 체결·소멸·진입 정합, [점검 8] NS1C
    {
      const run = runS(ns1, NS1_P0, cN, null, { lag: 1, detail: true });
      const hmax = Math.max(...run.nPos.map((x, k) => x - (run.nDefer[k] ?? 0)));
      const sigAt = (c: number): number => monthEndIdx.filter((x) => x <= c).pop() as number;
      const bad = run.trades.concat(run.open).filter((t) => !nsList(sigAt(t.entryC - 1), NS1_P0).some((x) => x.code === t.code)).length;
      console.log(`[점검 7] NS1: 보유 종목 수 최대(순연 제외) ${hmax}(목표 ${NS1_P0.n}) | 첫 체결일 ${CAL[run.entryCs[0]]}(신호일 다음 거래일 ${CAL[cN + 1]}) | 진입 ${run.entryCs.length}건 | 평균 투자 비중 ${f2(avg(run.inv) * 100)}% | 진입 종목 중 직전 월말 계산 가능 목록 밖 ${bad}건`);
      if (hmax > NS1_P0.n) fails.push(`보유 종목 수 ${hmax} > ${NS1_P0.n}`);
      if (run.entryCs[0] !== cN + 1) fails.push(`첫 체결일 ${CAL[run.entryCs[0]]} ≠ ${CAL[cN + 1]}`);
      if (bad) fails.push(`진입 종목 중 계산 가능 목록 밖 ${bad}건`);
      const vl = run.trades.filter((t) => t.reason === "폐지(전액 손실)").length, vs = run.trades.filter((t) => t.reason === "폐지").length;
      console.log(`[점검 7] NS1 소멸 종목 청산: 마지막 종가 청산 ${vs}건 · 전액 손실 ${vl}건(닫힌 거래 ${run.trades.length}건 중)`);
      const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, Wd.FULL.from), sat = slFromRun(run);
      if (coreFull.dates.length !== sat.dates.length || coreFull.dates.some((x, k) => x !== sat.dates[k])) fails.push("NS1C 날짜 축");
      else console.log(`[점검 8] NS1C 날짜 축: 코어 ${coreFull.dates[0]}~${coreFull.dates[coreFull.dates.length - 1]}(${coreFull.dates.length}일) = 위성 일치`);
      const a = combineN([coreFull, sat], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, null).run.ret, b = combine2(coreFull, sat, B5_CORE_W, CS_MOVE_COST).run.ret;
      let mxd = 0;
      for (let k = 0; k < a.length; k++) mxd = Math.max(mxd, Math.abs(a[k] - b[k]));
      const sig = [...new Set(monthEndIdx.filter((c) => c > cN).map((c) => CAL[c]))], sg1 = ns1.signalDays.filter((c) => c > cN).map((c) => CAL[c]);
      const okSig = sig.length === sg1.length && sig.every((d, k) => d === sg1[k]);
      console.log(`[점검 8] 월 리밸런스 경로: combineN(매일) ↔ combine2 일수익률 최대 차이 ${mxd.toExponential(2)}%p | 월 재조정 신호일 ${sig.length}개(${sig[0]}~${sig[sig.length - 1]}), NS1 월말 신호일(첫 신호일 제외)과 ${okSig ? "일치" : "불일치"}`);
      if (!(mxd < 1e-9)) fails.push(`combineN(매일) ≠ combine2 (최대 차이 ${mxd})`);
      if (!okSig) fails.push("월 재조정 신호일 ≠ NS1 월말 신호일");
      const mm = combineN([coreFull, sat], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, new Set(sig)), yrs = (Date.parse(h.dataEnd) - Date.parse(Wd.FULL.from)) / 86_400_000 / 365.25;
      console.log(`[점검 8] NS1C 월 리밸런스 이동 금액 연 ${f2((mm.moved.reduce((s2, x) => s2 + x, 0) * 100) / yrs)}% (이동 비용 ${CS_MOVE_COST * 100}%)`);
    }
    console.log(`\n정보용 항목 구현 목록(시험 출력에서 이 머리표로 대조): [R3] 연도별 069500·DS6·DS13L·RM1SC 대비 승패 · [R4] 승률·손익비·기대값 · [R5] 나란히 비교 · [R6] 연 회전율·비용 · [R7] 상위 10개 거래 손익 비중 · [N1] 순발행 음수 종목 비중 평균 · [H1] 삼성전자·SK하이닉스 평균 비중 · [H2] 일간 상관(VB1 포함) · [H3] VB1 MDD 구간 · [H4] 하루 지연 요약 · [W4] 월 신호일 앞당김(nsinfo2) · [W8] 두 종목 수익 0 처리 CAGR(nsinfo, neutralize=005930,000660) · [W9] 의심 종목-일 처리 없음 비교(nsinfo, zero 비움) · [W10] 반대 포트폴리오 NSR1·NSR1C(nsinfo)`);
    if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.map((x) => `  - ${x}`).join("\n")}`); throw new Error("사전 점검 실패 — 시험하지 않고 중단해 보고한다"); }
    console.log(`\n순발행 사전 점검 통과(성과는 계산·출력하지 않았다; DS6 재현 줄은 환경 확인용) | ${storageLine()} | 외부 요청 0 | DART·KRX 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "nsinfo") {
    // 정보용(시험 아님, 시험 번호·게이트 없음): NS1·NS1C·반대 포트폴리오 NSR1·NSR1C·DS13L·RM1SC·069500·DS6 구간별 CAGR/MDD — 의심 종목-일 처리 유무(zero)·두 종목 수익 0 처리(neutralize) 비교용.
    const ns1 = mkNS("NS1", NS1_P0, NS1_NB), nsr = mkNS("NSR1", NS1_P0, [], { rev: true }), cN = startOf(ns1, false), Wx = windowsFor(cN), from = Wx.FULL.from, sigSet = new Set(monthEndIdx.filter((c) => c > cN).map((c) => CAL[c]));
    const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, from), comb = (r: RebalRun): { dates: string[]; ret: number[] } => combineN([coreFull, slFromRun(r)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run;
    const sat = runS(ns1, NS1_P0, cN, null, { lag: 1, detail: true }), satR = runS(nsr, NS1_P0, cN, null, { lag: 1, detail: true });
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [
      { nm: "NS1", run: sat }, { nm: "NS1C", run: comb(sat) }, { nm: "NSR1", run: satR }, { nm: "NSR1C", run: comb(satR) }, { nm: "DS13L", run: d13Of("LV1", cN, Wx).base.res.run }, { nm: "RM1SC", run: rm1scOf(cN, Wx).res.run },
      { nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run },
    ];
    console.log(`\n=== 정보용: ${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 적용(${suspectLog.length}건)` : "의심 종목-일 처리 없음"}${NEUTRALIZE_ON ? ` · 수익 0 처리 종목 ${process.env.NEUTRALIZE_CODES ?? ""}` : ""} (CAGR % / MDD %; 시작 ${CAL[cN]} 신호; NSR1·NSR1C = 순발행 높은 순(가장 많이 발행한 종목) 반대 포트폴리오) ===`);
    console.log(`| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART·KRX 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "nsinfo2") {
    // 정보용 [W4]: 월 신호일 앞당김 민감도(NS1·NS1C는 위성 신호일만 앞당김·코어는 그대로, DS13L·RM1SC는 d13Of·rm1scOf의 shift).
    const ns1 = mkNS("NS1", NS1_P0, NS1_NB), cN = startOf(ns1, false), Wx = windowsFor(cN), from = Wx.FULL.from;
    const cell = (r: { dates: string[]; ret: number[] }): string => { const s = h.st(r, Wx.FULL); return `${f2(s.cagr)} / ${f2(s.mdd)}`; };
    console.log(`\n=== [W4] 월 신호일 앞당김 민감도(연속 전체 CAGR % / MDD %, 기준 = 앞당김 0) ===\n| 앞당김 | NS1 | NS1C | DS13L | RM1SC |\n|---|---|---|---|---|`);
    for (const sh of [0, ...NS_SHIFTS]) {
      const nsS = mkNS("NS1", NS1_P0, NS1_NB, { shift: sh }), run = runS(nsS, NS1_P0, cN, null, { lag: 1, detail: true });
      const sigSet = new Set(monthEndIdx.filter((c) => c > cN).map((c) => CAL[c - sh]));
      const nsc = combineN([sliceSl(coreOf(2, undefined, 1, {}).sl, from), slFromRun(run)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run;
      console.log(`| ${sh}일 | ${cell(run)} | ${cell(nsc)} | ${cell(d13Of("LV1", cN, Wx, sh).base.res.run)} | ${cell(rm1scOf(cN, Wx, { shift: sh }).res.run)} |`);
    }
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART·KRX 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "impre") {
    // 업종 모멘텀 사전 점검(IM1·IM1C 성과 미계산): 데이터 표준·시작·재현(DS6·DS13L·RM1SC), 업종 분포(rank200 기준, 정지 조건 재확인), 업종 수익률·선정 독립 재계산(월말 20개 × 기본·이웃 3개), 구조·불변식, 체결·소멸, IM1C 날짜 축·월 재조정 경로.
    const fails: string[] = [];
    const im1 = mkIM("IM1", IM1_P0, IM1_NB), cI = startOf(im1, false), cR = startOf(RM1, false), Wd = windowsFor(cI), days = monthEndIdx.filter((x) => x >= cI);
    console.log(`[점검 1] 데이터 표준: 가격 보정 ${PRICE_CORRECTION_ON ? "k200p17 적용" : "미적용"} · 의심 종목-일 0% 처리 ${ZERO_SUSPECT_ON ? `적용 ${suspectLog.length}건` : "미적용"} | 소멸 관례: 마지막 종가 청산하되 직전 20거래일 중 거래정지 5일 이상이거나 마지막 종가 1,000원 미만이면 전액 손실(vbVanishLoss) | 슬리피지 신호일 K200P 구성원 ${B5_BS_SLIP_K200 * 100}%·그 밖 ${B5_BS_SLIP_OTHER * 100}% | 업종 분류: DART induty_code 현재값 하나(DB 표 ${indOf.size} + 보완 ${indAllIM.size - indOf.size} = ${indAllIM.size}종목)`);
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) fails.push("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요)");
    console.log(`[점검 2] 첫 신호일: IM1 ${CAL[cI]} / RM1 ${CAL[cR]} (기대 ${IM_START_SIGNAL}) | 수익률 집계 ${Wd.FULL.from}~${h.dataEnd}(기대 시작 ${IM_START_FIRST_FILL}) | 구간 ${Wd.NW.map(([nm, w]) => `${nm} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    if (cI !== cR) fails.push(`IM1 첫 신호일 ${CAL[cI]} ≠ RM1 첫 신호일 ${CAL[cR]}`);
    if (CAL[cI] !== IM_START_SIGNAL) fails.push(`신호 시작일 ${CAL[cI]} ≠ ${IM_START_SIGNAL}`);
    if (Wd.FULL.from !== IM_START_FIRST_FILL) fails.push(`수익률 집계 시작 ${Wd.FULL.from} ≠ ${IM_START_FIRST_FILL}`);
    {
      const d13 = d13Of("LV1", cI, Wd), rm1sc = rm1scOf(cI, Wd);
      const sD = h.st(d13.base.res.run, Wd.FULL), sR = h.st(rm1sc.res.run, Wd.FULL);
      const eq = (s: { cagr: number; mdd: number }, r: readonly number[]): boolean => f2(s.cagr) === f2(r[0]) && f2(s.mdd) === f2(r[1]);
      const okD = eq(sD, IM_REF.ds13l), okR = eq(sR, IM_REF.rm1sc);
      console.log(`[점검 3] 재현(2011-02-01 틀, 시험 표준): DS13L ${f2(sD.cagr)} / ${f2(sD.mdd)} (기록 ${IM_REF.ds13l.join(" / ")}) → ${okD ? "일치" : "불일치"} | RM1SC ${f2(sR.cagr)} / ${f2(sR.mdd)} (기록 ${IM_REF.rm1sc.join(" / ")}) → ${okR ? "일치" : "불일치"} | DS6 전역 재현선은 위 "DS6 재현" 줄(11.70 / 39.15, 2011-01-04 틀; 2011-02-01 틀 ${(() => { const s6 = h.st(b6.res.run, Wd.FULL); return `${f2(s6.cagr)} / ${f2(s6.mdd)}`; })()})`);
      if (!okD) fails.push("DS13L 재현 불일치");
      if (!okR) fails.push("RM1SC 재현 불일치");
    }
    // [점검 4] 업종 분포(rank200 기준; 1단계 점검은 유동성 하한 포함 목록 기준이었다): 분류 보유율, 업종 수, 3종목 미만 업종-월, 유효 업종(3개 이상) 수
    {
      let nMem = 0, nCls = 0, small = 0, secM = 0, minEl = 999, sumEl = 0, minSec = 999, sumSec = 0;
      const byYr = new Map<string, { s: number; t: number }>();
      for (const c of days) {
        const rk = rank200(c).list, cnt = new Map<string, number>();
        for (const s of rk) { nMem++; const g = secOfIM(s.code); if (g) { nCls++; cnt.set(g, (cnt.get(g) ?? 0) + 1); } }
        for (const v of cnt.values()) { secM++; const y = CAL[c].slice(0, 4), e = byYr.get(y) ?? { s: 0, t: 0 }; e.t++; if (v < 3) { small++; e.s++; } byYr.set(y, e); }
        const el = imTable(c, IM1_P0).secs.length;
        minEl = Math.min(minEl, el); sumEl += el; minSec = Math.min(minSec, cnt.size); sumSec += cnt.size;
      }
      const frac = small / secM, avgSec = sumSec / days.length;
      console.log(`[점검 4] 업종 분포(rank200, 신호일 ${days.length}개): 분류 보유율 ${f2((nCls / nMem) * 100)}%(${nCls}/${nMem}) | 업종 수 평균 ${f2(avgSec)}(최소 ${minSec}) | 3종목 미만 업종-월 ${small}/${secM} = ${f2(frac * 100)}%(연도별 ${[...byYr.entries()].sort().map(([y, e]) => `${y} ${f2((e.s / e.t) * 100)}`).join(" · ")}) | 유효 업종(수익률 계산 가능 종목 ${IM1_P0.minSec}개 이상) 수 최소 ${minEl} 평균 ${f2(sumEl / days.length)}`);
      if (avgSec < IM_STOP_MIN_SECTORS) fails.push(`업종 수 평균 ${f2(avgSec)} < ${IM_STOP_MIN_SECTORS} (정지 조건)`);
      if (frac > IM_STOP_SMALL_SECTOR_MONTH_FRAC) fails.push(`3종목 미만 업종-월 ${f2(frac * 100)}% > ${IM_STOP_SMALL_SECTOR_MONTH_FRAC * 100}% (정지 조건, 멈추고 보고)`);
      if (nCls / nMem < 0.9) fails.push(`분류 보유율 ${f2((nCls / nMem) * 100)}% < 90%`);
      if (minEl < IM1_P0.nSec) fails.push(`유효 업종 수 최소 ${minEl} < ${IM1_P0.nSec}(전량 투자 불가 월 있음)`);
    }
    // [점검 5] 독립 재계산: 달력 인덱스·캐시를 쓰지 않고 날짜 문자열로 종목 수익률·가중·업종 수익률·순위·선정을 다시 계산해 모듈(imTable·imTargets, pathTgG 목표표)과 대조
    {
      const rngI = mulberry32(IM_RECALC_SEED);
      const rowBeforeStr = (s: S, k: number): number | undefined => {
        const d = CAL[k], dMin = CAL[Math.max(k - IM_ROW_LOOKBACK, 0)];
        let best: string | undefined;
        for (const dd of s.dates) if (dd <= d && dd >= dMin && (best === undefined || dd > best)) best = dd;
        return best === undefined ? undefined : s.idx.get(best);
      };
      const indep = (c: number, P: ImP, held: ReadonlySet<string>): { secs: { sec: string; ret: number }[]; tg: Map<string, number> } => {
        const rk = rank200(c), bySec = new Map<string, S[]>();
        for (const s of rk.list) { const g = (indAllIM.get(s.code) ?? "").slice(0, 2); if (!g) continue; (bySec.get(g) ?? (bySec.set(g, []), bySec.get(g)!)).push(s); }
        const secs: { sec: string; ret: number }[] = [];
        for (const [g, ss] of bySec) {
          let sw = 0, swr = 0, n = 0;
          for (const s of ss) {
            if (c - P.from < 0) continue;
            const iS = rowBeforeStr(s, c - P.from), iE = rowBeforeStr(s, c - P.skip);
            if (iS === undefined || iE === undefined) continue;
            const w = s.mcapRow[iS], r = s.close[iE] / s.close[iS] - 1;
            if (!(w > 0) || !Number.isFinite(r)) continue;
            n++; sw += w; swr += w * r;
          }
          if (n >= P.minSec) secs.push({ sec: g, ret: swr / sw });
        }
        secs.sort((x, y) => y.ret - x.ret || (x.sec < y.sec ? -1 : 1));
        const heldSec = new Set<string>();
        for (const code of held) { const g = (indAllIM.get(code) ?? "").slice(0, 2); if (g) heldSec.add(g); }
        const rankOf = new Map(secs.map((x, k) => [x.sec, k + 1])), chosen: string[] = [];
        for (const g of [...heldSec].filter((g) => (rankOf.get(g) ?? Infinity) <= P.keepRank).sort((a, b) => (rankOf.get(a) as number) - (rankOf.get(b) as number))) if (chosen.length < P.nSec) chosen.push(g);
        for (const x of secs) { if (chosen.length >= P.nSec) break; if (!chosen.includes(x.sec)) chosen.push(x.sec); }
        const tg = new Map<string, number>(), dc = CAL[c];
        for (const g of chosen) {
          const ss = (bySec.get(g) as S[]).slice().sort((a, b) => (b.mcapRow[b.idx.get(dc) as number] - a.mcapRow[a.idx.get(dc) as number]) || (a.code < b.code ? -1 : 1)).slice(0, P.nStock);
          for (const s of ss) tg.set(s.code, 1 / P.nSec / ss.length);
        }
        return { secs, tg };
      };
      let nCk = 0, nOk = 0;
      const sets: [string, ImP][] = [["기본", IM1_P0], ...IM1_NB.map(([lb, ch]) => [lb, { ...IM1_P0, ...ch }] as [string, ImP])];
      for (const [lb, P] of sets) {
        const def = mkIM(`IM1-${lb}`, P, []), pt = pathTgG(def, cI), picks = new Set<number>();
        while (picks.size < Math.min(IM_RECALC_MONTHS, pt.length)) picks.add(Math.floor(rngI() * pt.length));
        for (const j of [...picks].sort((a, b) => a - b)) {
          const { c, t } = pt[j], held: ReadonlySet<string> = j > 0 ? new Set(pt[j - 1].t.keys()) : new Set(), exp = indep(c, P, held), tb = imTable(c, P);
          nCk++;
          const secOk = exp.secs.length === tb.secs.length && exp.secs.every((x, k) => x.sec === tb.secs[k].sec && Math.abs(x.ret - tb.secs[k].ret) <= 1e-12);
          const tgOk = exp.tg.size === t.size && [...exp.tg].every(([code, w]) => Math.abs((t.get(code) ?? -1) - w) <= 1e-12);
          if (!secOk) fails.push(`업종 수익률·순위 불일치 ${CAL[c]} [${lb}]: 모듈 ${tb.secs.length}개 독립 ${exp.secs.length}개`);
          if (!tgOk) fails.push(`목표표 불일치 ${CAL[c]} [${lb}]: 모듈 ${t.size}종목 독립 ${exp.tg.size}종목`);
          if (secOk && tgOk) nOk++;
        }
      }
      console.log(`[점검 5] 업종 수익률·순위·선정(종목·비중) 독립 재계산: ${nCk}건(기본 + 이웃 3개 × 무작위 월말 ${IM_RECALC_MONTHS}개, 시드 ${IM_RECALC_SEED}, 목표표는 pathTgG 경로 기준) 중 일치 ${nOk}건`);
    }
    // [점검 6] 불변식: 전 신호일 경로(기본·이웃 3개)
    {
      const sets: [string, ImP][] = [["기본", IM1_P0], ...IM1_NB.map(([lb, ch]) => [lb, { ...IM1_P0, ...ch }] as [string, ImP])];
      for (const [lb, P] of sets) {
        const pt = pathTgG(mkIM(`IM1-${lb}`, P, []), cI);
        let bad = 0, nMin = 999, nMax = 0, nSum = 0, secMax = 0, secSum = 0, wBad = 0, stk = 0;
        let prevSecs = new Set<string>();
        for (const { c, t } of pt) {
          const tb = imTable(c, P), rankOf = new Map(tb.secs.map((x, k) => [x.sec, k + 1])), by = new Map<string, number>(), sumW = [...t.values()].reduce((a, x) => a + x, 0);
          for (const code of t.keys()) { const g = secOfIM(code); by.set(g, (by.get(g) ?? 0) + 1); }
          if (Math.abs(sumW - 1) > IM_INVARIANT_TOL) wBad++;
          for (const [g, n] of by) {
            if (n > P.nStock) stk++;
            const r = rankOf.get(g);
            if (r === undefined) bad++;
            else if (r > P.nSec && !(prevSecs.has(g) && r <= P.keepRank)) bad++;
          }
          if (by.size > P.nSec) bad++;
          nMin = Math.min(nMin, t.size); nMax = Math.max(nMax, t.size); nSum += t.size; secMax = Math.max(secMax, by.size); secSum += by.size;
          prevSecs = new Set(by.keys());
        }
        console.log(`[점검 6] 불변식 [${lb}]: 신호일 ${pt.length}개 | 목표 종목 수 최소 ${nMin} 평균 ${f2(nSum / pt.length)} 최대 ${nMax}(상한 ${P.nSec * P.nStock}) | 선택 업종 수 평균 ${f2(secSum / pt.length)} 최대 ${secMax} | 비중 합 ≠ 1 ${wBad}개월 · 업종 안 종목 수 > ${P.nStock} ${stk}건 · 규칙 위반(비유효 업종 선택·순위 밖 유지) ${bad}건`);
        if (wBad || stk || bad) fails.push(`불변식 위반 [${lb}]: 비중합 ${wBad} · 종목수 ${stk} · 규칙 ${bad}`);
        if (nMax > P.nSec * P.nStock) fails.push(`목표 종목 수 최대 ${nMax} > ${P.nSec * P.nStock} [${lb}]`);
      }
    }
    // [점검 7] 체결·소멸·진입 정합
    {
      const run = runS(im1, IM1_P0, cI, null, { lag: 1, detail: true });
      const hmax = Math.max(...run.nPos.map((x, k) => x - (run.nDefer[k] ?? 0)));
      const sigAt = (c: number): number => monthEndIdx.filter((x) => x <= c).pop() as number;
      const bad = run.trades.concat(run.open).filter((t) => { const sc = sigAt(t.entryC - 1); return !imPool(sc, IM1_P0).includes(t.code); }).length;
      console.log(`[점검 7] IM1: 보유 종목 수 최대(순연 제외) ${hmax}(목표 ${IM1_P0.nSec * IM1_P0.nStock}) | 첫 체결일 ${CAL[run.entryCs[0]]}(신호일 다음 거래일 ${CAL[cI + 1]}) | 진입 ${run.entryCs.length}건 | 평균 투자 비중 ${f2(avg(run.inv) * 100)}% | 진입 종목 중 직전 월말 업종 후보 밖 ${bad}건`);
      if (hmax > IM1_P0.nSec * IM1_P0.nStock) fails.push(`보유 종목 수 ${hmax} > ${IM1_P0.nSec * IM1_P0.nStock}`);
      if (run.entryCs[0] !== cI + 1) fails.push(`첫 체결일 ${CAL[run.entryCs[0]]} ≠ ${CAL[cI + 1]}`);
      if (bad) fails.push(`진입 종목 중 업종 후보 밖 ${bad}건`);
      const vl = run.trades.filter((t) => t.reason === "폐지(전액 손실)").length, vs = run.trades.filter((t) => t.reason === "폐지").length;
      console.log(`[점검 7] IM1 소멸 종목 청산: 마지막 종가 청산 ${vs}건 · 전액 손실 ${vl}건(닫힌 거래 ${run.trades.length}건 중)`);
      const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, Wd.FULL.from), sat = slFromRun(run);
      if (coreFull.dates.length !== sat.dates.length || coreFull.dates.some((x, k) => x !== sat.dates[k])) fails.push("IM1C 날짜 축");
      else console.log(`[점검 8] IM1C 날짜 축: 코어 ${coreFull.dates[0]}~${coreFull.dates[coreFull.dates.length - 1]}(${coreFull.dates.length}일) = 위성 일치`);
      const a = combineN([coreFull, sat], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, null).run.ret, b = combine2(coreFull, sat, B5_CORE_W, CS_MOVE_COST).run.ret;
      let mxd = 0;
      for (let k = 0; k < a.length; k++) mxd = Math.max(mxd, Math.abs(a[k] - b[k]));
      const sig = [...new Set(monthEndIdx.filter((c) => c > cI).map((c) => CAL[c]))], sg1 = im1.signalDays.filter((c) => c > cI).map((c) => CAL[c]);
      const okSig = sig.length === sg1.length && sig.every((d, k) => d === sg1[k]);
      console.log(`[점검 8] 월 리밸런스 경로: combineN(매일) ↔ combine2 일수익률 최대 차이 ${mxd.toExponential(2)}%p | 월 재조정 신호일 ${sig.length}개(${sig[0]}~${sig[sig.length - 1]}), IM1 월말 신호일(첫 신호일 제외)과 ${okSig ? "일치" : "불일치"}`);
      if (!(mxd < 1e-9)) fails.push(`combineN(매일) ≠ combine2 (최대 차이 ${mxd})`);
      if (!okSig) fails.push("월 재조정 신호일 ≠ IM1 월말 신호일");
      const mm = combineN([coreFull, sat], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, new Set(sig)), yrs = (Date.parse(h.dataEnd) - Date.parse(Wd.FULL.from)) / 86_400_000 / 365.25;
      console.log(`[점검 8] IM1C 월 리밸런스 이동 금액 연 ${f2((mm.moved.reduce((s2, x) => s2 + x, 0) * 100) / yrs)}% (이동 비용 ${CS_MOVE_COST * 100}%)`);
    }
    console.log(`\n정보용 항목 구현 목록(시험 출력에서 이 머리표로 대조): [R3] 연도별 069500·DS6·DS13L·RM1SC 대비 승패 · [R4] 승률·손익비·기대값 · [R5] 나란히 비교 · [R6] 연 회전율·비용 · [R7] 상위 10개 거래 손익 비중 · [I1] 선택 업종 빈도 상위 5 · [H1] 삼성전자·SK하이닉스 평균 비중 · [H2] 일간 상관 · [H3] VB1 MDD 구간 · [H4] 하루 지연 요약 · [W4] 월 신호일 앞당김(iminfo2) · [W8] 두 종목 수익 0 처리 CAGR(iminfo, neutralize=005930,000660) · [W9] 의심 종목-일 처리 없음 비교(iminfo, zero 비움)`);
    if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.map((x) => `  - ${x}`).join("\n")}`); throw new Error("사전 점검 실패 — 시험하지 않고 중단해 보고한다"); }
    console.log(`\n업종 모멘텀 사전 점검 통과(성과는 계산·출력하지 않았다; DS6 재현 줄은 환경 확인용) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "iminfo") {
    // 정보용(시험 아님, 시험 번호·게이트 없음): IM1·IM1C·DS13L·RM1SC·069500·DS6 구간별 CAGR/MDD — 의심 종목-일 처리 유무(zero)·두 종목 수익 0 처리(neutralize) 비교용.
    const im1 = mkIM("IM1", IM1_P0, IM1_NB), cI = startOf(im1, false), Wx = windowsFor(cI), from = Wx.FULL.from, sigSet = new Set(monthEndIdx.filter((c) => c > cI).map((c) => CAL[c]));
    const sat = runS(im1, IM1_P0, cI, null, { lag: 1, detail: true }), coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, from);
    const imc = combineN([coreFull, slFromRun(sat)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run;
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [
      { nm: "IM1", run: sat }, { nm: "IM1C", run: imc }, { nm: "DS13L", run: d13Of("LV1", cI, Wx).base.res.run }, { nm: "RM1SC", run: rm1scOf(cI, Wx).res.run },
      { nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run },
    ];
    console.log(`\n=== 정보용: ${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 적용(${suspectLog.length}건)` : "의심 종목-일 처리 없음"}${NEUTRALIZE_ON ? ` · 수익 0 처리 종목 ${process.env.NEUTRALIZE_CODES ?? ""}` : ""} (CAGR % / MDD %; 시작 ${CAL[cI]} 신호) ===`);
    console.log(`| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "iminfo2") {
    // 정보용 [W4]: 월 신호일 앞당김 민감도(IM1·IM1C는 위성 신호일만 앞당김·코어는 그대로(RV·DV와 같음), DS13L·RM1SC는 d13Of·rm1scOf의 shift).
    const im1 = mkIM("IM1", IM1_P0, IM1_NB), cI = startOf(im1, false), Wx = windowsFor(cI), from = Wx.FULL.from;
    const cell = (r: { dates: string[]; ret: number[] }): string => { const s = h.st(r, Wx.FULL); return `${f2(s.cagr)} / ${f2(s.mdd)}`; };
    console.log(`\n=== [W4] 월 신호일 앞당김 민감도(연속 전체 CAGR % / MDD %, 기준 = 앞당김 0) ===\n| 앞당김 | IM1 | IM1C | DS13L | RM1SC |\n|---|---|---|---|---|`);
    for (const sh of [0, ...IM_SHIFTS]) {
      const imS = mkIM("IM1", IM1_P0, IM1_NB, { shift: sh }), run = runS(imS, IM1_P0, cI, null, { lag: 1, detail: true });
      const sigSet = new Set(monthEndIdx.filter((c) => c > cI).map((c) => CAL[c - sh]));
      const imc = combineN([sliceSl(coreOf(2, undefined, 1, {}).sl, from), slFromRun(run)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run;
      console.log(`| ${sh}일 | ${cell(run)} | ${cell(imc)} | ${cell(d13Of("LV1", cI, Wx, sh).base.res.run)} | ${cell(rm1scOf(cI, Wx, { shift: sh }).res.run)} |`);
    }
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "imdata") {
    // 업종 모멘텀 1단계 데이터 점검(시험 아님, 성과 미계산): 보유 업종 분류(DART induty_code 현재값)가 K200P(PIT) 월별 구성을 얼마나 덮는지, 업종 수·업종별 종목 수, 소멸 종목 누락 비율.
    const IM_FROM = "2011-01-31";
    const ldFill = async (path: string, label: string): Promise<Map<string, string>> => {
      const b = await cachedBytes(path, () => downloadBuf(path));
      const m = new Map<string, string>();
      if (!b) { console.log(`${label}: 파일 없음(${path})`); return m; }
      let tot = 0;
      for (const r of await decodeTable(b)) { tot++; if (r.status === "ok" && r.induty_code) m.set(String(r.stock_code), String(r.induty_code)); }
      console.log(`${label}(${path}): 행 ${tot}, 분류 있는 종목 ${m.size}`);
      return m;
    };
    const q2 = await ldFill(Q2F_STORE_PATH, "Q2 보완 파일"), rf = await ldFill(`${R_STORE_PREFIX}/induty_fill.parquet`, "R 보완 파일");
    const all = new Map(indOf); let confl = 0, ovl = 0;
    for (const [c, v] of [...q2, ...rf]) { if (all.has(c)) { ovl++; if (all.get(c)!.slice(0, 2) !== v.slice(0, 2)) confl++; } else all.set(c, v); }
    console.log(`분류 합집합 ${all.size}종목(DB 표 ${indOf.size} + 보완 ${all.size - indOf.size}); 출처 간 겹침 ${ovl}건 중 2자리 불일치 ${confl}건`);
    const sec2 = (c: string): string => (all.get(c) ?? "").slice(0, 2);
    const secL = (c: string): string => { const d = Number(sec2(c)); if (!d) return ""; return d <= 3 ? "A" : d <= 9 ? "B" : d <= 34 ? "C" : d === 35 ? "D" : d <= 39 ? "E" : d <= 42 ? "F" : d <= 47 ? "G" : d <= 52 ? "H" : d <= 56 ? "I" : d <= 63 ? "J" : d <= 66 ? "K" : d === 68 ? "L" : d <= 73 ? "M" : d <= 76 ? "N" : d === 84 ? "O" : d === 85 ? "P" : d <= 87 ? "Q" : d <= 91 ? "R" : d <= 96 ? "S" : d <= 98 ? "T" : "U"; };
    const yrs = new Map<string, { n: number; mem: number; clsDb: number; clsAll: number; mc: number; mcDb: number; mcAll: number; nSec2: number; nSecL: number; small2: number; sec2m: number; smallL: number; secLm: number; ge3: number }>();
    const seen = new Set<string>(); const memMonths = new Map<string, number>(); let nMonths = 0, small2 = 0, sec2m = 0, smallL = 0, secLm = 0, minSec2 = 999, minSecL = 999, ge3Months = 0;
    const per2: number[] = [], perL: number[] = [];
    for (const d of h.monthEnds) {
      if (d < IM_FROM) continue;
      const mem = k200pInfo.kAt(d); nMonths++;
      const y = d.slice(0, 4); let e = yrs.get(y); if (!e) { e = { n: 0, mem: 0, clsDb: 0, clsAll: 0, mc: 0, mcDb: 0, mcAll: 0, nSec2: 0, nSecL: 0, small2: 0, sec2m: 0, smallL: 0, secLm: 0, ge3: 0 }; yrs.set(y, e); }
      const c2 = new Map<string, number>(), cL = new Map<string, number>();
      e.n++;
      for (const s of mem) {
        const i = s.idx.get(d) as number, mc = s.mcapRow[i]; e.mem++; e.mc += mc; seen.add(s.code); memMonths.set(s.code, (memMonths.get(s.code) ?? 0) + 1);
        if (indOf.has(s.code)) { e.clsDb++; e.mcDb += mc; }
        if (all.has(s.code)) { e.clsAll++; e.mcAll += mc; c2.set(sec2(s.code), (c2.get(sec2(s.code)) ?? 0) + 1); cL.set(secL(s.code), (cL.get(secL(s.code)) ?? 0) + 1); }
      }
      e.nSec2 += c2.size; e.nSecL += cL.size; per2.push(c2.size); perL.push(cL.size); minSec2 = Math.min(minSec2, c2.size); minSecL = Math.min(minSecL, cL.size);
      const g2 = [...c2.values()].filter((v) => v >= 3).length; if (g2 >= 3) ge3Months++; e.ge3 += g2 >= 3 ? 1 : 0;
      for (const v of c2.values()) { e.sec2m++; sec2m++; if (v < 3) { e.small2++; small2++; } }
      for (const v of cL.values()) { e.secLm++; secLm++; if (v < 3) { e.smallL++; smallL++; } }
    }
    console.log(`\n=== [D1] K200P(PIT) 월말 구성의 업종 분류 보유율과 업종 수 (신호일 ${IM_FROM} 이후 ${nMonths}개 월말; 분류 = DART induty_code 현재값, 앞 2자리 = repo 관례 "대분류"(KSIC 중분류), 영문 섹션 = KSIC 대분류 21개) ===`);
    console.log(`| 연도 | 월 수 | 종목-월 | DB 표만 보유율 %(수) | 합집합 보유율 %(수) | 합집합 보유율 %(시총) | 2자리 업종 수 평균 | 섹션 수 평균 | 3종목 미만 2자리 업종-월 % | 3종목 미만 섹션-월 % | 3종목 이상 2자리 업종 3개 이상인 월 % |\n|---|---|---|---|---|---|---|---|---|---|---|`);
    for (const [y, e] of [...yrs.entries()].sort()) console.log(`| ${y} | ${e.n} | ${e.mem} | ${f2((e.clsDb / e.mem) * 100)} | ${f2((e.clsAll / e.mem) * 100)} | ${f2((e.mcAll / e.mc) * 100)} | ${f2(e.nSec2 / e.n)} | ${f2(e.nSecL / e.n)} | ${f2((e.small2 / (e.sec2m || 1)) * 100)} | ${f2((e.smallL / (e.secLm || 1)) * 100)} | ${f2((e.ge3 / e.n) * 100)} |`);
    const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / (a.length || 1);
    console.log(`전체: 2자리 업종 수 평균 ${f2(mean(per2))}(최소 ${minSec2}), 섹션 수 평균 ${f2(mean(perL))}(최소 ${minSecL}) | 3종목 미만 2자리 업종-월 ${small2}/${sec2m} = ${f2((small2 / (sec2m || 1)) * 100)}%, 섹션-월 ${smallL}/${secLm} = ${f2((smallL / (secLm || 1)) * 100)}% | 3종목 이상 2자리 업종이 3개 이상인 월 ${ge3Months}/${nMonths}`);
    // 업종별 월말 종목 수 분포(2자리, 전 기간 평균 종목 수 상위)
    const avgBy = new Map<string, number>(); for (const d of h.monthEnds) { if (d < IM_FROM) continue; for (const s of k200pInfo.kAt(d)) { const k = sec2(s.code); if (k) avgBy.set(k, (avgBy.get(k) ?? 0) + 1); } }
    console.log(`2자리 업종별 월평균 K200P 종목 수(상위 12): ${[...avgBy.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `${k} ${f2(v / nMonths)}`).join(", ")} | 업종 총 ${avgBy.size}개, 월평균 1종목 미만 업종 ${[...avgBy.values()].filter((v) => v / nMonths < 1).length}개`);
    // 소멸 종목 누락
    const endCut = (() => { const t = new Date(h.dataEnd); t.setUTCDate(t.getUTCDate() - 60); return t.toISOString().slice(0, 10); })();
    const stk = new Map(h.stocks.map((s) => [s.code, s]));
    const dead = [...seen].filter((c) => (stk.get(c) as S).last < endCut), live = [...seen].filter((c) => !dead.includes(c));
    const deadNo = dead.filter((c) => !all.has(c)), deadNoDb = dead.filter((c) => !indOf.has(c)), liveNo = live.filter((c) => !all.has(c));
    const mm = (cs: string[]): number => cs.reduce((a, c) => a + (memMonths.get(c) ?? 0), 0);
    console.log(`\n=== [D2] 소멸 종목(2011-01 이후 K200P에 든 종목 중 마지막 가격일 < ${endCut}) 분류 누락 ===`);
    console.log(`K200P 이력 종목 ${seen.size}개: 소멸 ${dead.length}개, 현존 ${live.length}개 | 소멸 중 분류 없음(합집합) ${deadNo.length}개 = ${f2((deadNo.length / (dead.length || 1)) * 100)}% (DB 표만: ${deadNoDb.length}개 ${f2((deadNoDb.length / (dead.length || 1)) * 100)}%) | 소멸 종목-월 기준 누락 ${mm(deadNo)}/${mm(dead)} = ${f2((mm(deadNo) / (mm(dead) || 1)) * 100)}% | 현존 중 분류 없음 ${liveNo.length}개 ${f2((liveNo.length / (live.length || 1)) * 100)}%`);
    console.log(`전체 이력 종목 중 분류 없음 ${deadNo.length + liveNo.length}개 = ${f2(((deadNo.length + liveNo.length) / seen.size) * 100)}% | 종목-월 기준 ${f2((([...seen].filter((c) => !all.has(c)).reduce((a, c) => a + (memMonths.get(c) ?? 0), 0)) / ([...memMonths.values()].reduce((a, b) => a + b, 0))) * 100)}%`);
    console.log(`분류 없는 소멸 종목 예(상위 12, 종목-월 순): ${deadNo.sort((a, b) => (memMonths.get(b) ?? 0) - (memMonths.get(a) ?? 0)).slice(0, 12).map((c) => `${nameOf.get(c) ?? c}(${c}, ${memMonths.get(c)}개월)`).join(", ")}`);
    // 업종 변경 종목 수: 과거 이력이 없어 직접 셀 수 없다. 합집합 안에서 같은 종목의 출처 간 2자리 불일치만 측정(위 한 줄), 종목 코드 자릿수 분포(정보).
    const lenDist = new Map<number, number>(); for (const v of all.values()) lenDist.set(v.length, (lenDist.get(v.length) ?? 0) + 1);
    console.log(`업종 변경 종목 수: 과거 시점 분류(PIT)가 저장돼 있지 않아 셀 수 없음(현재값 하나). 출처 간 2자리 불일치 ${confl}건 | induty_code 자릿수 분포 ${[...lenDist.entries()].sort().map(([k, v]) => `${k}자리 ${v}`).join(", ")}`);
    console.log(`\n점검 종료(시험 아님, 성과 미계산) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "cwpre") {
    // 코어 확장 사전 점검(CW1·CW2 성과 미계산): 데이터 표준·시작·재현(DS6·DS13L·RM1SC), 코어를 2종목(상한 없음·상한 100%)으로 되돌리는 불변식(기본·하루 지연), 코어 구성(월말 시총 순위)·목표 비중(상한) 독립 재계산, 구조.
    const fails: string[] = [];
    const Wd = windowsFor(cW), P0 = CW_P0, spec0 = cwSpec(P0);
    console.log(`[점검 1] 데이터 표준: 가격 보정 ${PRICE_CORRECTION_ON ? "k200p17 적용" : "미적용"} · 의심 종목-일 0% 처리 ${ZERO_SUSPECT_ON ? `적용 ${suspectLog.length}건` : "미적용"} | 소멸 관례: 코어·위성 모두 기존과 같음`);
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) fails.push("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요)");
    console.log(`[점검 2] 신호 시작일 ${CAL[cW]}(기대 ${CW_START_SIGNAL}) | 수익률 집계 ${Wd.FULL.from}~${h.dataEnd}(기대 시작 ${CW_START_FIRST_FILL}) | 구간 ${Wd.NW.map(([nm, w]) => `${nm} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    if (CAL[cW] !== CW_START_SIGNAL) fails.push(`신호 시작일 ${CAL[cW]} ≠ ${CW_START_SIGNAL}`);
    if (Wd.FULL.from !== CW_START_FIRST_FILL) fails.push(`수익률 집계 시작 ${Wd.FULL.from} ≠ ${CW_START_FIRST_FILL}`);
    const d13 = d13Of("LV1", cW, Wd), rm1sc = rm1scOf(cW, Wd);
    {
      const s6 = h.st(b6.res.run, Wd.FULL), sD = h.st(d13.base.res.run, Wd.FULL), sR = h.st(rm1sc.res.run, Wd.FULL);
      const eq = (s: { cagr: number; mdd: number }, r: readonly number[]): boolean => f2(s.cagr) === f2(r[0]) && f2(s.mdd) === f2(r[1]);
      const okD = eq(sD, CW_REF.ds13l), okR = eq(sR, CW_REF.rm1sc);
      console.log(`[점검 3] 재현(2011-02-01 틀, 시험 표준): DS13L ${f2(sD.cagr)} / ${f2(sD.mdd)} (기록 ${CW_REF.ds13l.join(" / ")}) → ${okD ? "일치" : "불일치"} | RM1SC ${f2(sR.cagr)} / ${f2(sR.mdd)} (기록 ${CW_REF.rm1sc.join(" / ")}) → ${okR ? "일치" : "불일치"} | DS6(2011-02-01 틀 참고 ${f2(s6.cagr)} / ${f2(s6.mdd)}; 기록 ${CW_REF.ds6Full.join(" / ")}는 2011-01-04 틀 값 — 판정은 위 "DS6 재현(환경 확인)" 줄)`);
      if (!okD) fails.push("DS13L 재현 불일치");
      if (!okR) fails.push("RM1SC 재현 불일치");
    }
    // [점검 4] 불변식: 코어를 상위 2종목으로 되돌리면(상한 없음, 그리고 상한 100%) 기본·하루 지연 경로 모두 일별 수익률까지 같다
    {
      const mx = (a: number[], b: number[]): number => { if (a.length !== b.length) return Number.POSITIVE_INFINITY; let m = 0; for (let k = 0; k < a.length; k++) m = Math.max(m, Math.abs(a[k] - b[k])); return m; };
      for (const [tag, sp] of [["상한 없음", { N: 2 }], ["상한 100%", { N: 2, capW: 1 }]] as [string, CoreSpec][]) {
        const dS = d13Of("LV1", cW, Wd, 0, undefined, sp);
        for (const lag of [1, 2]) {
          const ref = lag === 1 ? d13.base : d13.build({ lag }), got = lag === 1 ? dS.base : dS.build({ lag });
          const m1 = mx(got.res.run.ret, ref.res.run.ret), mc = Math.max(mx(got.sls[0].ret, ref.sls[0].ret), mx(got.sls[0].costFrac, ref.sls[0].costFrac), mx(got.sls[0].nPos, ref.sls[0].nPos), mx(got.sls[0].turn, ref.sls[0].turn));
          const rRef = rm1scOf(cW, Wd, { lag }), rGot = rm1scOf(cW, Wd, { lag, coreSpec: sp }), m2 = mx(rGot.res.run.ret, rRef.res.run.ret);
          console.log(`[점검 4] 불변식(코어 2종목·${tag}, ${lag === 1 ? "기본 경로" : "하루 지연 경로"}): CW1 ↔ DS13L 일수익률 최대 차이 ${m1.toExponential(2)}%p(코어 단독 ${mc.toExponential(2)}) | CW2 ↔ RM1SC ${m2.toExponential(2)}%p`);
          if (!(m1 < CW_INVARIANT_TOL) || !(mc < CW_INVARIANT_TOL)) fails.push(`CW1(코어 2종목·${tag}) ≠ DS13L (lag ${lag}, ${m1}·코어 ${mc})`);
          if (!(m2 < CW_INVARIANT_TOL)) fails.push(`CW2(코어 2종목·${tag}) ≠ RM1SC (lag ${lag}, ${m2})`);
        }
      }
    }
    // [점검 5] 코어 구성·비중 독립 재계산(따로 짠 코드: bruteRank = 모든 종목 직접 훑기, 상한 비중은 물 채우기 방식)
    const indepCap = (mc: number[], cap: number): number[] => {
      const n = mc.length, fix = new Array<boolean>(n).fill(false);
      for (let it = 0; it <= n; it++) {
        const room = 1 - cap * fix.filter(Boolean).length, tot = mc.reduce((a, x, i) => a + (fix[i] ? 0 : x), 0);
        const w = mc.map((x, i) => (fix[i] ? cap : (room * x) / tot));
        const over = w.map((x, i) => (!fix[i] && x > cap + 1e-15 ? i : -1)).filter((i) => i >= 0);
        if (!over.length) return w;
        for (const i of over) fix[i] = true;
      }
      throw new Error("독립 상한 비중 수렴 실패");
    };
    {
      const rngC = mulberry32(20261202), days = monthEndIdx.filter((c) => c >= cW), picks: number[] = [];
      while (picks.length < CW_RECALC_MONTHS) picks.push(days[Math.floor(rngC() * days.length)]);
      let nOk = 0;
      for (const c of picks) {
        const got = E.megaAt(c, 60).list.slice(0, P0.n).map((s) => s.code), exp = bruteRank(c).slice(0, P0.n).map((s) => s.code);
        if (got.length === exp.length && got.every((x, k) => x === exp[k])) nOk++; else fails.push(`월말 ${CAL[c]} 시총 상위 ${P0.n} 불일치: 엔진 [${got}] 독립 [${exp}]`);
      }
      console.log(`[점검 5a] 월말 시총 상위 ${P0.n}종목 독립 재계산: 무작위 월말 ${picks.length}개 중 일치 ${nOk}개(순서 포함)`);
      for (const [tag, sp] of [["기본(5종목·상한 50%)", spec0] as [string, CoreSpec], ...CW_NB.map(([lb, ch]) => [lb, cwSpec({ ...P0, ...ch })] as [string, CoreSpec])]) {
        const run = coreOf(sp.N, sp.capW, 1, {}).run as CoreRun;
        let nW = 0, nBuy = 0, nBuyBad = 0, mxHeld = 0, nDelayed = 0, mxDelay = 0, nDelayBad = 0;
        for (const ev of run.events) {
          const tw = indepCap(ev.mcv, sp.capW as number);
          if (tw.length !== ev.tw.length || tw.some((x, k) => !(Math.abs(x - ev.tw[k]) < 1e-12))) fails.push(`[${tag}] 목표 비중 불일치 ${CAL[ev.c]}`); else nW++;
          for (const code of ev.buys) {
            nBuy++;
            // 판단일 = 체결일 직전 거래일(거래정지로 체결이 순연되면 더 앞): 체결 전 1~90거래일 중 가장 가까운 상위 n위 안 날을 찾고, 1일보다 앞이면 그 사이 매일 관련 종목(매도·보유·편입) 중 거래정지(행 없음·거래량 0)가 있어야 한다
            let ok = false, dd = 1;
            for (; dd <= 90 && !ok; dd++) ok = bruteRank(ev.c - dd).slice(0, sp.N).some((s) => s.code === code);
            dd--;
            if (!ok) { nBuyBad++; fails.push(`[${tag}] 신규 편입 ${code} ${CAL[ev.c]}: 체결 전 90거래일 안 상위 ${sp.N}위 밖`); continue; }
            if (dd > 1) {
              nDelayed++; mxDelay = Math.max(mxDelay, dd);
              for (let e2 = ev.c - dd + 1; e2 < ev.c; e2++) {
                const inv = [...new Set([...ev.sells, ...ev.set])], hit = inv.some((x) => { const s = h.byCode.get(x) as S, i = bsExact(s, e2); return i < 0 || s.vol[i] === 0; });
                if (!hit) { nDelayBad++; fails.push(`[${tag}] 체결 순연 ${code} ${CAL[ev.c]}: ${CAL[e2]}에 거래정지 종목이 없는데 체결이 미뤄짐`); break; }
              }
            }
          }
          mxHeld = Math.max(mxHeld, ev.set.length);
        }
        const cap = sp.capW as number, over = run.events.filter((ev) => ev.tw.some((x) => x > cap + 1e-12)).length;
        console.log(`[점검 5b] 코어 ${tag}: 편입·교체 이벤트 ${run.events.length}회 중 목표 비중(상한 반복 재배분) 독립 재계산 일치 ${nW}회 | 신규 편입 ${nBuy}건 중 판단일(체결 전 1~90거래일) 상위 ${sp.N}위 밖 ${nBuyBad}건 · 거래정지로 체결이 순연된 편입 ${nDelayed}건(최대 ${mxDelay}거래일, 순연 설명 안 되는 건 ${nDelayBad}건) | 이벤트 후 최대 보유 ${mxHeld}종목 | 상한 초과 목표 ${over}회 | 첫 체결일 ${CAL[run.entryCs[0]]} | 코어 레그 진입 ${run.entryCs.length}건`);
        if (mxHeld > sp.N) fails.push(`[${tag}] 코어 보유 ${mxHeld} > ${sp.N}`);
        if (over) fails.push(`[${tag}] 상한 초과 목표 ${over}회`);
      }
    }
    console.log(`\n정보용 항목 구현 목록(시험 출력에서 이 머리표로 대조): [R3] 연도별 승패 · [R5] 나란히 비교 표(069500·DS6·DS13L·RM1SC·CW1·CW2) · [R6] 연 회전율·비용 합계 · [W1] 코어 내 삼성전자·SK하이닉스 평균 비중과 계좌 전체 비중 · [W2] 두 종목 수익 0일 때 CAGR(cwinfo + NEUTRALIZE_CODES; 기존 DS13L 3.63·RM1SC 4.83과 비교) · [W3] 코어 종목별 기여 상위 5 · [W4] 월 신호일 5·10거래일 앞당김(cwinfo2) · [W5] VB1 MDD 구간 수익 · [W6] 2025·2026년 069500 대비 · [W7] DS13L·RM1SC와 일간 상관 · [W8] 의심 종목-일 처리 없음 비교(cwinfo) · [W9] 누적 시험·우연 통과 기대(요약)`);
    if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.slice(0, 40).map((x) => `  - ${x}`).join("\n")}`); throw new Error("사전 점검 실패 — 시험하지 않고 중단해 보고한다"); }
    console.log(`\n코어 확장 사전 점검 통과(CW1·CW2 성과는 계산·출력하지 않았다; DS6·DS13L·RM1SC 재현 줄은 환경 확인용) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "cwinfo" || MODE === "iminfo" || MODE === "nsinfo" || MODE === "mxinfo" || MODE === "axinfo") {
    const Wx = windowsFor(cW), sp = cwSpec(CW_P0);
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [
      { nm: "CW1", run: d13Of("LV1", cW, Wx, 0, undefined, sp).base.res.run }, { nm: "CW2", run: rm1scOf(cW, Wx, { coreSpec: sp }).res.run }, { nm: "DS13L", run: d13Of("LV1", cW, Wx).base.res.run }, { nm: "RM1SC", run: rm1scOf(cW, Wx).res.run },
      { nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run },
    ];
    console.log(`\n=== [W2·W8] 정보용: ${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 적용(${suspectLog.length}건)` : "의심 종목-일 처리 없음"}${NEUTRALIZE_ON ? ` · 수익 0 처리 종목 ${process.env.NEUTRALIZE_CODES ?? ""}(가격 수익만 0으로 둔 중립화)` : ""} — CAGR % / MDD % (같은 구간 ${Wx.FULL.from}~) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "cwinfo2") {
    const Wx = windowsFor(cW), sp = cwSpec(CW_P0);
    const cell = (r: { dates: string[]; ret: number[] }): string => { const s = h.st(r, Wx.FULL); return `${f2(s.cagr)} / ${f2(s.mdd)}`; };
    console.log(`\n=== [W4] 월 신호일 앞당김 민감도(연속 전체 CAGR % / MDD %, 기준 = 앞당김 0) ===\n| 앞당김 | CW1 | DS13L | CW2 | RM1SC |\n|---|---|---|---|---|`);
    for (const sh of [0, ...CW_SHIFTS]) console.log(`| ${sh}일 | ${cell(d13Of("LV1", cW, Wx, sh, undefined, sp).base.res.run)} | ${cell(d13Of("LV1", cW, Wx, sh).base.res.run)} | ${cell(rm1scOf(cW, Wx, { shift: sh, coreSpec: sp }).res.run)} | ${cell(rm1scOf(cW, Wx, { shift: sh }).res.run)} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "dvraw") {
    // 배당 원행 형태 점검(집계만, 성과·신호 계산 없음): 보통주 행 판별 불가 행의 원행 패턴을 세고, 우선주 표기가 있는 행에서 "첫 행 = 보통주" 관례를 검증한다. 파서 규칙을 사전등록에 적기 위한 자료 형식 확인.
    await loadDiv();
    type PR = { knd: string; v: (number | null)[]; raw: string[] };
    const parse = (rows: string): PR[] => rows.split(";").filter((x) => x !== "").map((x) => { const a = x.split("|"), nm = (t: string | undefined): number | null => { const u = (t ?? "").trim().replace(/,/g, ""); if (u === "" || u === "-") return null; const v = Number(u); return Number.isFinite(v) ? v : null; }; return { knd: a[0], v: [nm(a[1]), nm(a[2]), nm(a[3])], raw: [a[1] ?? "", a[2] ?? "", a[3] ?? ""] }; });
    const cls = (k: string): string => (/보통/.test(k) ? "C" : /우선|종류/.test(k) ? "P" : k === "-" ? "-" : "U");
    const lab = new Map<string, number>(), pat = new Map<string, number>(), pat000 = new Map<string, number>();
    let nAll = 0, nNo = 0, nBothLab = 0, cFirst = 0, cOther = 0;
    for (const r of divRaw) {
      if (r.status !== "000" || r.rows === "") continue;
      const ps = parse(r.rows); nAll++;
      for (const x of ps) lab.set(x.knd, (lab.get(x.knd) ?? 0) + 1);
      const key = ps.map((x) => cls(x.knd)).join("");
      pat.set(key, (pat.get(key) ?? 0) + 1);
      if (r.d0 === null && r.raw !== "-") { nNo++; const k2 = `${key} | 첫 행 당기 ${ps[0] ? (ps[0].v[0] === null ? (ps[0].raw[0] === "-" ? "대시" : "빈값") : ps[0].v[0] > 0 ? "숫자>0" : "숫자0") : "없음"} · 둘째 행 당기 ${ps[1] ? (ps[1].v[0] === null ? (ps[1].raw[0] === "-" ? "대시" : "빈값") : ps[1].v[0] > 0 ? "숫자>0" : "숫자0") : "없음"}`; pat000.set(k2, (pat000.get(k2) ?? 0) + 1); }
      const iC = ps.findIndex((x) => cls(x.knd) === "C"), hasP = ps.some((x) => cls(x.knd) === "P");
      if (iC >= 0 && hasP) { nBothLab++; if (iC === 0) cFirst++; else cOther++; }
    }
    const top = (m: Map<string, number>, n: number): string => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${v}`).join(" · ");
    console.log(`\n=== [W1] 배당 항목(주당 현금배당금 행)이 있는 status 000 행 ${nAll}건 | 종류 표기(stock_knd) 빈도: ${top(lab, 14)} ===`);
    console.log(`행 구성 패턴(C=보통, P=우선·종류, -=표기 "-", U=그 밖; 왼쪽부터 원행 순서): ${top(pat, 14)}`);
    console.log(`\n=== [W2] 보통주 행 판별 불가 ${nNo}건의 패턴(첫 행·둘째 행 당기 값 유형 포함) ===\n${top(pat000, 20)}`);
    console.log(`\n=== [W3] 관례 검증: 보통 표기와 우선 표기가 같이 있는 ${nBothLab}건에서 보통주 행이 첫 행인 경우 ${cFirst}건(${f2((cFirst / Math.max(nBothLab, 1)) * 100)}%) · 둘째 이후 ${cOther}건 ===`);
    // [W4] 표기 없는 행의 첫 행 vs 둘째 행: 사업연도 간 일관성(FY y의 전기값 = FY y−1의 당기값)으로 어느 쪽이 연속 시계열인지 본다
    {
      const byKey = new Map<string, (typeof divRaw)[number]>();
      for (const r of divRaw) if (r.status === "000" && r.rows !== "") byKey.set(`${r.code}|${r.fy}`, r);
      let nPair = 0, firstSame = 0, secondSame = 0, firstOnlyNum = 0;
      for (const r of divRaw) {
        if (r.status !== "000" || r.rows === "" || r.d0 !== null || r.raw === "-") continue;
        const prev = byKey.get(`${r.code}|${r.fy - 1}`);
        if (!prev) continue;
        const a = parse(r.rows), b = parse(prev.rows);
        if (a.length < 2 || b.length < 2 || a.some((x) => cls(x.knd) !== "-") || b.some((x) => cls(x.knd) !== "-")) continue;
        nPair++;
        const f = a[0].v[1] !== null && b[0].v[0] !== null && a[0].v[1] === b[0].v[0], s2 = a[1].v[1] !== null && b[1].v[0] !== null && a[1].v[1] === b[1].v[0];
        if (f) firstSame++; if (s2) secondSame++;
        if (a[0].v[0] !== null && a[1].v[0] === null) firstOnlyNum++;
      }
      console.log(`\n=== [W4] 표기가 모두 "-"이고 행이 2개 이상인 연속 두 해 ${nPair}쌍: 첫 행 전기값 = 전해 당기값 ${firstSame}쌍 · 둘째 행 ${secondSame}쌍 | 첫 행만 숫자(둘째 행은 숫자 아님) ${firstOnlyNum}건 ===`);
    }
    console.log(`\n배당 원행 점검 종료(성과 미계산) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "dvcov") {
    // 배당 데이터 점검(집계만, 수익·신호 성과 계산 없음): ① 사업연도별 수집 커버리지 ② 월말마다 배당수익률 계산 가능 비율 → 시작일 규칙(DV_COVERAGE_MIN) 적용.
    await loadDiv();
    await loadRoe();
    console.log(`\n=== [V0] 사업연도별 수집 커버리지(종목 × 사업연도 행; status 000 = 자료 있음, 013 = 자료 없음) ===`);
    const fyRows = new Map<number, { n: number; s000: number; s013: number; pos: number; zero: number; dash: number; nocommon: number; none: number; other: number }>();
    for (const r of divRaw) {
      const o = fyRows.get(r.fy) ?? { n: 0, s000: 0, s013: 0, pos: 0, zero: 0, dash: 0, nocommon: 0, none: 0, other: 0 };
      o.n++;
      if (r.status === "013") o.s013++;
      else if (r.status !== "000") o.other++;
      else {
        o.s000++;
        if (r.d0 !== null) { if (r.d0 > 0) o.pos++; else o.zero++; }
        else if (r.raw === "-") o.dash++;
        else if (r.rows === "") o.none++;
        else o.nocommon++;
      }
      fyRows.set(r.fy, o);
    }
    console.log(`| 사업연도 | 행 | status 000 | 013 | 기타 | 보통주 숫자 > 0 | 숫자 0 | "-"(무배당) | 보통주 행 판별 불가 | 배당 항목 없음 | 값 확보(숫자+대시)/행 |\n|---|---|---|---|---|---|---|---|---|---|---|`);
    let tot = { n: 0, ok: 0 };
    for (const [fy, o] of [...fyRows.entries()].sort((a, b) => a[0] - b[0])) { tot.n += o.n; tot.ok += o.pos + o.zero + o.dash; console.log(`| ${fy} | ${o.n} | ${o.s000} | ${o.s013} | ${o.other} | ${o.pos} | ${o.zero} | ${o.dash} | ${o.nocommon} | ${o.none} | ${f2(((o.pos + o.zero + o.dash) / Math.max(o.n, 1)) * 100)}% |`); }
    console.log(`합계: 행 ${tot.n}, 값 확보 ${tot.ok}(${f2((tot.ok / Math.max(tot.n, 1)) * 100)}%) | 종목 ${divBy.size}개가 status 000 행을 가짐`);
    const nocommonSamples = divRaw.filter((r) => r.status === "000" && r.d0 === null && r.raw !== "-" && r.rows !== "").slice(0, 12);
    console.log(`보통주 행 판별 불가 표본(원행 종류|당기|전기|전전기, 최대 12개): ${nocommonSamples.map((r) => `${r.code}/${r.fy}: ${r.rows.slice(0, 90)}`).join(" || ")}`);
    const rowByCode = new Map<string, number>(); for (const r of divRaw) rowByCode.set(r.code, (rowByCode.get(r.code) ?? 0) + 1);

    const mes = monthEndIdx.filter((c) => CAL[c] >= "2015-06-01");
    const rows = mes.map((c) => {
      const d = CAL[c], el = bsElig(c, B5_BS_P0), why = new Map<DivWhy, number>();
      let ok = 0, cont = 0, pos = 0;
      for (const code of el) {
        const o = divAt(code, d, DV1_P0.maxAge);
        if (o.why === "ok") {
          ok++; if ((o.dps as number) > 0) pos++;
          const rr = roeOf(code, d, DV1_P0.maxAge);
          if ((o.dps as number) > 0 && (o.d1 ?? 0) > 0 && (o.d2 ?? 0) > 0 && rr.why === "ok") cont++;
        } else why.set(o.why, (why.get(o.why) ?? 0) + 1);
      }
      // 참고(정보용): 시장(KOSPI·KOSDAQ) 가격 행이 있는 비제외 전 종목 대비 비율
      const m = membAt(d); let all = 0, allOk = 0;
      if (m) for (const st of h.stocks) { const i = st.idx.get(d); if (i === undefined || excluded.has(st.code)) continue; const mk = m.get(st.code); if (mk !== "KOSPI" && mk !== "KOSDAQ") continue; all++; if (divAt(st.code, d, DV1_P0.maxAge).why === "ok") allOk++; }
      return { d, n: el.length, ok, pos, cont, r: ok / Math.max(el.length, 1), why, all, allOk, rAll: allOk / Math.max(all, 1) };
    });
    console.log(`\n=== [V1] 월말별 배당수익률 계산 비율(분모 = BS1 적격 종목 수; 계산됨 = 접수일 < 월말 ∧ 경과 ${DV1_P0.maxAge}일 이내 ∧ 보통주 당기 값이 숫자 또는 "-"(0)) — 연도별 월평균 ===`);
    const byY = new Map<string, typeof rows>();
    for (const r of rows) { const y = r.d.slice(0, 4), a = byY.get(y) ?? []; a.push(r); byY.set(y, a); }
    for (const [y, a] of [...byY.entries()].sort()) console.log(`${y}: 월말 ${a.length}개 | 계산 비율(BS1 적격) ${f2(avg(a.map((x) => x.r)) * 100)}% · (참고: 시장 전 종목) ${f2(avg(a.map((x) => x.rAll)) * 100)}% | 60% 이상 ${a.filter((x) => x.r >= DV_COVERAGE_MIN).length}/${a.length}개월 | 배당수익률 > 0 평균 ${f2(avg(a.map((x) => x.pos)))}개 | 연속성 만족 평균 ${f2(avg(a.map((x) => x.cont)))}개`);
    const fmtWhy = (m: Map<DivWhy, number>): string => [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(" · ");
    console.log(`\n월별(2015-06 ~ 2017-12): 월말 | BS1 적격 | 계산 | 비율 | 연속성 만족 | 불가 사유`);
    const first = rows.find((x) => x.r >= DV_COVERAGE_MIN);
    for (const r of rows.filter((x) => x.d < "2018-01-01")) console.log(`${r.d} | ${r.n} | ${r.ok} | ${f2(r.r * 100)}% | ${r.cont} | ${fmtWhy(r.why)}${first && r.d === first.d ? "  ← 처음 60% 이상" : ""}`);
    if (!first) { console.log(`\n시작일 규칙(계산 비율 ≥ ${DV_COVERAGE_MIN * 100}%인 첫 월말) 충족 월 없음 — 시험하지 않고 멈춰 보고한다`); throw new Error("배당 시작일 규칙 충족 월 없음 — 중단"); }
    const after = rows.filter((x) => x.d >= first.d), dips = after.filter((x) => x.r < DV_COVERAGE_MIN);
    console.log(`\n시작일(규칙 적용 결과): **${first.d}** | BS1 적격 ${first.n}, 계산 ${first.ok}(${f2(first.r * 100)}%), 연속성 만족 ${first.cont} | 불가 사유 ${fmtWhy(first.why)}`);
    console.log(`시작일 이후 월말 ${after.length}개: 계산 비율 최소 ${f2(Math.min(...after.map((x) => x.r)) * 100)}% 평균 ${f2(avg(after.map((x) => x.r)) * 100)}% | 60% 미만으로 다시 떨어진 월 ${dips.length}개${dips.length ? `(${dips.slice(0, 12).map((x) => `${x.d} ${f2(x.r * 100)}%`).join(", ")})` : ""}`);
    const cands = after.map((x) => x.cont);
    console.log(`DV1 후보 수(연속성 만족, 시작일 이후 월말): 최소 ${Math.min(...cands)} · 평균 ${f2(avg(cands))} · 최대 ${Math.max(...cands)} | ${DV1_P0.n}개 미만 월 ${cands.filter((x) => x < DV1_P0.n).length}개 | 20개 미만 월 ${cands.filter((x) => x < 20).length}개`);
    console.log(`\n배당 데이터 점검 종료(성과 미계산) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "dvpre") {
    // 배당 사전 점검(DV1·DV1C 성과 미계산): DS6 재현(위 줄), 배당 값·후보 독립 재계산(400건 + 월말 20개 전 종목 직접 훑기), 접수일 다음 거래일 반영 경계, 보유 수·첫 체결일, 월 리밸런스 경로, 시작일 커버리지, 후보 수, 소멸 관례.
    await loadDiv();
    await loadRoe();
    requireStart();
    const fails: string[] = [];
    const rngD = mulberry32(20261128);
    const dv1 = mkDV("DV1", DV1_P0, DV_NB), cD = startOf(dv1, false), Wd = windowsV(cD), days = monthEndIdx.filter((x) => x >= cStartV);
    console.log(`[점검 1] 데이터 표준: 가격 보정 ${PRICE_CORRECTION_ON ? "k200p17 적용" : "미적용"} · 의심 종목-일 0% 처리 ${ZERO_SUSPECT_ON ? `적용 ${suspectLog.length}건` : "미적용"} | 소멸 관례: 저PBR·ROE 시험과 같음(vbVanishLoss), 슬리피지 신호일 K200P 구성원 ${B5_BS_SLIP_K200 * 100}%·그 밖 ${B5_BS_SLIP_OTHER * 100}%`);
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) fails.push("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요)");
    console.log(`[점검 2] 시작: V_START ${V_START}(DV_START ${DV_START}) | 첫 신호일 ${CAL[cD]} | 케이스 ${V_CASE} | 수익률 집계 ${Wd.FULL.from}~${h.dataEnd} | 구간 ${Wd.NW.map(([nm, w]) => `${nm} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")} | DS6 재현 기록 ${DV_DS6_REF.join(" / ")}(위 "DS6 재현" 줄과 같은 값이어야 함)`);
    if (!DV_START || V_START !== DV_START || V_CASE !== "C2") fails.push(`시작·구간 불일치: V_START ${V_START} (사전등록 ${DV_START || "미확정"}), 케이스 ${V_CASE}`);
    if (DV1C_W[0] !== B5_CORE_W || DV1C_W[0] + DV1C_W[1] !== 1) fails.push(`DV1C 비중 ${DV1C_W.join("/")} ≠ 코어 ${B5_CORE_W}`);
    // [점검 3] 배당 독립 재계산: 원행(divRaw)만 쓰는 따로 짠 코드(접수일 문자열 비교·Date.parse 경과일·원문 "-" 처리)
    const rawBy = new Map<string, typeof divRaw>();
    for (const r of divRaw) { const a = rawBy.get(r.code) ?? []; a.push(r); rawBy.set(r.code, a); }
    // 보통주 행 해석도 따로 짠다(includes·인덱스 순회; 모듈은 정규식 find)
    const bruteCommon = (rows: string): { t0: string; t1: string; t2: string } | null => {
      const ps = rows.split(";").filter((x) => x.length > 0).map((x) => x.split("|"));
      let idx = -1;
      for (let i = 0; i < ps.length; i++) if ((ps[i][0] ?? "").includes("보통")) { idx = i; break; }
      if (idx < 0) { if (ps.length === 0) return null; const k = ps[0][0] ?? ""; if (k.includes("우선") || k.includes("종류")) return null; idx = 0; }
      return { t0: (ps[idx][1] ?? "").trim(), t1: (ps[idx][2] ?? "").trim(), t2: (ps[idx][3] ?? "").trim() };
    };
    const bruteNum = (t: string): number | null => { if (t === "" || t === "-") return null; const v = Number(t.split(",").join("")); return Number.isNaN(v) ? null : v; };
    const bruteDiv = (code: string, d: string, maxAge: number): { why: string; dps?: number; d1?: number | null; d2?: number | null } => {
      const rs = (rawBy.get(code) ?? []).filter((r) => r.status === "000" && r.rcept !== "" && r.rcept < d).sort((a, b) => a.fy - b.fy || (a.rcept < b.rcept ? -1 : 1));
      if (!rs.length) return { why: "no_report" };
      const F = rs[rs.length - 1];
      if ((Date.parse(d) - Date.parse(F.rcept)) / 86_400_000 > maxAge) return { why: "stale" };
      const c = bruteCommon(F.rows);
      if (c === null) return { why: "no_common" };
      const v0 = bruteNum(c.t0);
      if (v0 !== null) return { why: "ok", dps: v0, d1: bruteNum(c.t1), d2: bruteNum(c.t2) };
      if (c.t0 === "-") return { why: "ok", dps: 0, d1: null, d2: null };
      return { why: "no_common" };
    };
    {
      const marchDays = days.filter((x) => CAL[x].slice(5, 7) === "03");
      let nChk = 0, nOk = 0, nCand = 0, nBoundary = 0;
      const whyCnt = new Map<string, number>();
      for (let t = 0; t < DV_RECALC_N; t++) {
        // 400건 중 앞 1/4은 3월 월말(사업보고서 접수 집중 시기, 접수일 = 신호일인 경계 사례 포함)에서 뽑는다
        const c = (t < DV_RECALC_N / 4 && marchDays.length ? marchDays : days)[Math.floor(rngD() * (t < DV_RECALC_N / 4 && marchDays.length ? marchDays.length : days.length))], el = bsElig(c, B5_BS_P0);
        if (!el.length) continue;
        const code = el[Math.floor(rngD() * el.length)], d = CAL[c], a = divAt(code, d, DV1_P0.maxAge), b = bruteDiv(code, d, DV1_P0.maxAge);
        nChk++;
        const sameDay = (rawBy.get(code) ?? []).some((r) => r.status === "000" && r.rcept === d); if (sameDay) nBoundary++;
        const mapped = a.why === "ok" ? "ok" : a.why === "no_value" ? "no_common" : a.why;
        whyCnt.set(`${a.why}/${b.why}`, (whyCnt.get(`${a.why}/${b.why}`) ?? 0) + 1);
        if (mapped !== b.why) { fails.push(`배당 사유 불일치 ${code} ${d}: 모듈 ${a.why} 독립 ${b.why}`); continue; }
        const inRows = dvRowsAt(c, DV1_P0).find((x) => x.code === code);
        if (b.why === "ok") {
          nOk++;
          if (a.dps !== b.dps) fails.push(`주당 배당금 불일치 ${code} ${d}: ${a.dps} vs ${b.dps}`);
          const roe = roeOf(code, d, DV1_P0.maxAge), s = h.byCode.get(code) as S, px = s.raw[s.idx.get(d) as number];
          const cand = (b.dps as number) > 0 && ((b.d1 ?? 0) > 0) && ((b.d2 ?? 0) > 0) && roe.why === "ok" && px > 0;
          if (cand) { nCand++; if (!inRows || Math.abs(inRows.yld - (b.dps as number) / px) > 1e-12 * Math.max(Math.abs(inRows.yld), 1e-12)) fails.push(`배당수익률 불일치 ${code} ${d}: 모듈 ${inRows?.yld} 독립 ${(b.dps as number) / px}`); }
          else if (inRows) fails.push(`후보 조건 불충족인데 후보에 있음 ${code} ${d}`);
        } else if (inRows) fails.push(`배당 계산 불가인데 후보에 있음 ${code} ${d}`);
      }
      console.log(`[점검 3] 배당 독립 재계산 ${nChk}건(앞 ${DV_RECALC_N / 4}건은 3월 월말; 계산됨 ${nOk}건, 그중 후보 ${nCand}건 값 대조; 접수일 = 신호일인 경계 사례 ${nBoundary}건 포함) | 모듈/독립 사유 분포 ${[...whyCnt.entries()].sort((x, y) => y[1] - x[1]).slice(0, 8).map(([k, v]) => `${k} ${v}`).join(" · ")}`);
      if (nChk < DV_RECALC_N * 0.9) fails.push(`독립 재계산 건수 부족 ${nChk}/${DV_RECALC_N}`);
      if (nBoundary === 0) console.log(`  (참고: 접수일 = 신호일 경계 사례가 표본에 0건 — 경계 규칙은 독립 코드에서 접수일 < 신호일 문자열 비교로 같게 적용됨)`);
    }
    // [점검 4] 후보 집합·순위 독립 재계산(월말 20개): 전 종목을 직접 훑어 연속성 조건·배당수익률 순서 비교
    {
      const picks = Array.from({ length: 20 }, (_, k) => days[Math.floor((k * (days.length - 1)) / 19)]);
      let nOk = 0;
      const rowsOut: string[] = [];
      for (const c of picks) {
        const d = CAL[c], el = bruteBs(c, B5_BS_P0).map((x) => x.code), br: { code: string; yld: number }[] = [];
        for (const code of el) {
          const b = bruteDiv(code, d, DV1_P0.maxAge);
          if (b.why !== "ok" || !((b.dps as number) > 0 && (b.d1 ?? 0) > 0 && (b.d2 ?? 0) > 0)) continue;
          if (roeOf(code, d, DV1_P0.maxAge).why !== "ok") continue;
          const s = h.byCode.get(code) as S, px = s.raw[s.idx.get(d) as number];
          if (!(px > 0)) continue;
          br.push({ code, yld: (b.dps as number) / px });
        }
        br.sort((x, y) => y.yld - x.yld || (x.code < y.code ? -1 : 1));
        const mod = dvRowsAt(c, DV1_P0);
        const ok = mod.length === br.length && mod.every((x, k) => x.code === br[k].code && Math.abs(x.yld - br[k].yld) <= 1e-12 * Math.max(Math.abs(br[k].yld), 1e-12));
        if (ok) nOk++; else fails.push(`DV1 후보·순서 불일치 ${d}: 모듈 ${mod.length} 독립 ${br.length}`);
        rowsOut.push(`${d} 적격 ${el.length} → 후보 ${br.length}(모듈 ${mod.length}) | 상위 3 ${mod.slice(0, 3).map((x) => `${label(x.code)}(${f2(x.yld * 100)}%, FY${x.fy})`).join(", ")}`);
      }
      console.log(`[점검 4] 후보 집합·순서 독립 재계산(전 종목 직접 훑기) 월말 ${picks.length}개: 일치 ${nOk}개\n${rowsOut.map((x) => `  ${x}`).join("\n")}`);
    }
    // [점검 5] 구조: 보유 수·첫 체결일·진입 종목의 후보 여부, 후보 수, 소멸 관례, DV1C 날짜 축·월 리밸런스 경로
    {
      const run = runS(dv1, DV1_P0, cD, null, { lag: 1, detail: true });
      const hmax = Math.max(...run.nPos.map((x, k) => x - (run.nDefer[k] ?? 0))), cnt = days.map((c) => dvRowsAt(c, DV1_P0).length);
      console.log(`[점검 5] DV1: 보유 종목 수 최대(순연 제외) ${hmax} (목표 ${DV1_P0.n}) | 첫 체결일 ${CAL[run.entryCs[0]]} (신호일 다음 거래일 ${CAL[cD + 1]}) | 진입 ${run.entryCs.length}건 | 후보 수(월말 ${cnt.length}개) 최소 ${Math.min(...cnt)} 평균 ${f2(avg(cnt))} 최대 ${Math.max(...cnt)}, ${DV1_P0.n}개 미만 월 ${cnt.filter((x) => x < DV1_P0.n).length}개`);
      if (hmax > DV1_P0.n) fails.push(`DV1 보유 종목 수 ${hmax} > ${DV1_P0.n}`);
      if (run.entryCs[0] !== cD + 1) fails.push(`DV1 첫 체결일 ${CAL[run.entryCs[0]]} ≠ ${CAL[cD + 1]}`);
      if (cnt.some((x) => x < DV1_P0.n)) fails.push(`DV1 후보 ${DV1_P0.n}개 미만인 월 ${cnt.filter((x) => x < DV1_P0.n).length}개`);
      const bad = run.trades.concat(run.open).filter((t) => !dvRowsAt(t.entryC - 1, DV1_P0).some((x) => x.code === t.code)).length;
      if (bad) fails.push(`DV1 진입 종목 중 신호일 후보가 아닌 경우 ${bad}건`);
      const closed = run.trades;
      console.log(`[점검 5] DV1 소멸 종목 청산: 마지막 종가 청산 ${closed.filter((x) => x.reason === "폐지").length}건 · 전액 손실 ${closed.filter((x) => x.reason === "폐지(전액 손실)").length}건(닫힌 거래 ${closed.length}건 중)`);
      for (const [lb, ch] of DV_NB) { const P = { ...DV1_P0, ...ch }, c2 = days.map((c) => dvRowsAt(c, P).length); console.log(`[점검 5] 이웃 ${lb}: 후보 수 최소 ${Math.min(...c2)} 평균 ${f2(avg(c2))} (목표 ${P.n}개 미만 월 ${c2.filter((x) => x < P.n).length}개)`); if (c2.some((x) => x < P.n)) fails.push(`이웃 ${lb} 후보 부족`); }
      const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, Wd.FULL.from), sat = slFromRun(run);
      if (coreFull.dates.length !== sat.dates.length || coreFull.dates.some((x, k) => x !== sat.dates[k])) fails.push("DV1C 날짜 축");
      else console.log(`[점검 5] DV1C 날짜 축: 코어 ${coreFull.dates[0]}~${coreFull.dates[coreFull.dates.length - 1]}(${coreFull.dates.length}일) = 위성 일치`);
      const a = combineN([coreFull, sat], [DV1C_W[0], DV1C_W[1]], CS_MOVE_COST, null).run.ret, b = combine2(coreFull, sat, DV1C_W[0], CS_MOVE_COST).run.ret;
      let mxd = 0;
      for (let k = 0; k < a.length; k++) mxd = Math.max(mxd, Math.abs(a[k] - b[k]));
      const sig = [...new Set(monthEndIdx.filter((c) => c > cD).map((c) => CAL[c]))], sg1 = dv1.signalDays.filter((c) => c > cD).map((c) => CAL[c]);
      console.log(`[점검 5] 월 리밸런스 경로: combineN(매일) ↔ combine2 일수익률 최대 차이 ${mxd.toExponential(2)}%p | 월 재조정 신호일 ${sig.length}개(${sig[0]}~${sig[sig.length - 1]}), DV1 월말 신호일(첫 신호일 제외)과 ${sig.length === sg1.length && sig.every((d, k) => d === sg1[k]) ? "일치" : "불일치"}`);
      if (!(mxd < 1e-9)) fails.push(`combineN(매일) ≠ combine2 (최대 차이 ${mxd})`);
      if (!(sig.length === sg1.length && sig.every((d, k) => d === sg1[k]))) fails.push("월 재조정 신호일 ≠ DV1 월말 신호일");
      const mm = combineN([coreFull, sat], [DV1C_W[0], DV1C_W[1]], CS_MOVE_COST, new Set(sig)), yrs = (Date.parse(h.dataEnd) - Date.parse(Wd.FULL.from)) / 86_400_000 / 365.25;
      console.log(`[점검 5] DV1C 월 리밸런스 이동 금액 연 ${f2((mm.moved.reduce((s2, x) => s2 + x, 0) * 100) / yrs)}% (이동 비용 ${CS_MOVE_COST * 100}%)`);
    }
    {
      const el = bsElig(cD, B5_BS_P0), ok = el.filter((code) => divAt(code, CAL[cD], DV1_P0.maxAge).why === "ok").length, r = ok / Math.max(el.length, 1);
      console.log(`[점검 6] 시작일 ${CAL[cD]} 배당수익률 계산 비율: BS1 적격 ${el.length}, 계산 ${ok} = ${f2(r * 100)}%(기준 ${DV_COVERAGE_MIN * 100}% 이상) | 연속성 직전 ${DV_HIST_YEARS}개 사업연도`);
      if (r < DV_COVERAGE_MIN) fails.push(`시작일 커버리지 ${f2(r * 100)}% < ${DV_COVERAGE_MIN * 100}%`);
    }
    console.log(`\n정보용 항목 구현 목록(시험 출력에서 이 머리표로 대조): [R3] 연도별 069500·DS6·DS13L 대비 승패 · [R4] 승률·손익비·기대값(평가 출력의 "요약" 줄) · [R5] 나란히 비교 표(DS6·DS13L·RM1SC·VB1·QV1) · [R6] 연 회전율·비용 · [R7] 상위 10개 거래 손익 비중 · [V3] 삼성전자·SK하이닉스 평균 비중 · [V4] VB1 MDD 구간 수익 · [V5] 하루 지연 · [V6] VB1·QV1·RM1 등 일간 상관 · [V7] 월 신호일 앞당김 민감도(dvinfo2) · [V8] 의심 종목-일 처리 없음 비교(dvinfo) · [D1] 평균 배당수익률·PBR·금융주·지주사 비중 · [D2] 후보 집합 크기 · [D3] 제외 종목-월 비율 · [V9] 누적 시험·우연 통과 기대(요약)`);
    if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.slice(0, 40).map((x) => `  - ${x}`).join("\n")}`); throw new Error("사전 점검 실패 — 시험하지 않고 중단해 보고한다"); }
    console.log(`\n배당 사전 점검 통과(DV1·DV1C 성과는 계산·출력하지 않았다; DS6 재현 줄은 환경 확인용) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "dvinfo") {
    // 정보용(시험 아님): DV1·DV1C·QV1·VB1·RM1·RM1SC·DS13L·DS6·069500 기준 실행의 구간별 CAGR/MDD — 의심 종목-일 0% 처리 유무(zero=0) 또는 삼성전자·SK하이닉스 수익 0(neutralize) 비교용.
    await loadEqTables();
    await loadDiv();
    await loadRoe();
    requireStart();
    const dv1 = mkDV("DV1", DV1_P0, DV_NB), vb1 = mkVB("VB1", VB1_P0, VB1_NB), qv1 = mkQ("QV1", QV1_P0, QV1_NB), cV = startOf(dv1, false), Wx = windowsV(cV);
    const dvRun = runS(dv1, DV1_P0, cV, null, { lag: 1, detail: true });
    const sigSet = new Set(monthEndIdx.filter((c) => c > cV).map((c) => CAL[c]));
    const dvc = combineN([sliceSl(coreOf(2, undefined, 1, {}).sl, Wx.FULL.from), slFromRun(dvRun)], [DV1C_W[0], DV1C_W[1]], CS_MOVE_COST, sigSet).run;
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [
      { nm: "DV1", run: dvRun }, { nm: "DV1C", run: dvc }, { nm: "QV1", run: runS(qv1, QV1_P0, cV, null, { lag: 1, detail: true }) },
      { nm: "VB1", run: runS(vb1, VB1_P0, cV, null, { lag: 1, detail: true }) }, { nm: "RM1", run: runS(RM1, RM1.P0, cV, null, { lag: 1, detail: true }) }, { nm: "RM1SC", run: rm1scOf(cV, Wx).res.run },
      { nm: "DS13L", run: d13Of("LV1", cV, Wx).base.res.run }, { nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run },
    ];
    console.log(`\n=== [V8] 정보용: ${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 적용(${suspectLog.length}건)` : "의심 종목-일 처리 없음"}${NEUTRALIZE_ON ? ` · 수익 0 처리 종목 ${process.env.NEUTRALIZE_CODES ?? ""}(가격 수익만 0으로 둔 중립화)` : ""} — CAGR % / MDD % (같은 구간 ${Wx.FULL.from}~) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "dvinfo2") {
    // 정보용(시험 아님, 판정 변경 없음): 월 신호일을 마지막 거래일에서 5·10거래일 앞당긴 민감도(DV1·DV1C). 배당·ROE 조건은 앞당긴 신호일 기준으로 다시 계산한다.
    await loadEqTables();
    await loadDiv();
    await loadRoe();
    requireStart();
    const dv0 = mkDV("DV1", DV1_P0, DV_NB), cV = startOf(dv0, false), Wx = windowsV(cV), from = Wx.FULL.from, bRun = { dates: h.bhP.dates, ret: h.bhP.ret };
    const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, from);
    const shifts = [0, 5, 10].map((sh) => {
      const def = mkDV("DV1", DV1_P0, DV_NB, { shift: sh }), run = runS(def, DV1_P0, cV, null, { lag: 1, detail: true });
      const sig = new Set(def.signalDays.filter((c) => c > cV).map((c) => CAL[c]));
      return { sh, dv1: run, dvc: combineN([coreFull, slFromRun(run)], [DV1C_W[0], DV1C_W[1]], CS_MOVE_COST, sig).run };
    });
    console.log(`\n=== [V7] 정보용 견고성 점검: 월 신호일을 마지막 거래일에서 5·10거래일 앞당김 — CAGR % / MDD % (같은 구간 ${from}~, 보정 + 0% 처리 데이터) ===`);
    for (const [lb, pick] of [["DV1", (x: (typeof shifts)[number]) => x.dv1], ["DV1C", (x: (typeof shifts)[number]) => x.dvc]] as [string, (x: (typeof shifts)[number]) => { dates: string[]; ret: number[] }][]) {
      console.log(`${lb}\n| 구간 | 069500 | 기준(0일) | −5일 | −10일 |\n|---|---|---|---|---|`);
      for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${f2(h.st(bRun, w).cagr)} / ${f2(h.st(bRun, w).mdd)} | ${shifts.map((x) => `${f2(h.st(pick(x), w).cagr)} / ${f2(h.st(pick(x), w).mdd)}`).join(" | ")} |`);
      const f0 = h.st(pick(shifts[0]), Wx.FULL);
      console.log(`${lb} 연속 CAGR 차이(기준 대비 %p): ${shifts.slice(1).map((x) => `−${x.sh}일 ${sg(h.st(pick(x), Wx.FULL).cagr - f0.cagr)}(MDD ${sg(h.st(pick(x), Wx.FULL).mdd - f0.mdd)}%p)`).join(" · ")} | CAGR 차이 1.5%p 초과 ${shifts.slice(1).some((x) => Math.abs(h.st(pick(x), Wx.FULL).cagr - f0.cagr) > 1.5) ? "있음" : "없음"}`);
    }
    console.log(`\n정보용 실행 종료(시험 아님, 판정 변경 없음) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "egpre") {
    // ROE 변화 사전 점검(EG1·EGM1 성과 미계산): DS6 재현(위 줄), Q1·QV1 재현, ROE 변화 독립 재계산 400건, 후보 집합·순위 독립 재계산, 보유 수·첫 체결일, 시작일 커버리지, 후보 수, 소멸 관례.
    await loadEqTables();
    await loadRoe();
    requireStart();
    const fails: string[] = [];
    const rngE = mulberry32(20261127);
    const eg1 = mkEG("EG1", EG1_P0, EG_NB, false), egm1 = mkEG("EGM1", EGM1_P0, EG_NB, true), cE = startOf(eg1, false), cM = startOf(egm1, false), Wd = windowsV(cE), days = monthEndIdx.filter((x) => x >= cStartV);
    console.log(`[점검 1] 데이터 표준: 가격 보정 ${PRICE_CORRECTION_ON ? "k200p17 적용" : "미적용"} · 의심 종목-일 0% 처리 ${ZERO_SUSPECT_ON ? `적용 ${suspectLog.length}건` : "미적용"} | 소멸 관례: 저PBR·ROE 시험과 같음(vbVanishLoss), 슬리피지 신호일 K200P 구성원 ${B5_BS_SLIP_K200 * 100}%·그 밖 ${B5_BS_SLIP_OTHER * 100}%`);
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) fails.push("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요)");
    console.log(`[점검 2] 시작: V_START ${V_START}(EG_START ${EG_START}) | 첫 신호일 EG1 ${CAL[cE]} / EGM1 ${CAL[cM]} | 케이스 ${V_CASE} | 수익률 집계 ${Wd.FULL.from}~${h.dataEnd} | 구간 ${Wd.NW.map(([nm, w]) => `${nm} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    if (!EG_START || V_START !== EG_START || cE !== cM || V_CASE !== "C2") fails.push(`시작·구간 불일치: V_START ${V_START} (사전등록 ${EG_START || "미확정"}), EG1 ${CAL[cE]} EGM1 ${CAL[cM]}, 케이스 ${V_CASE}`);
    // [점검 3] Q1·QV1 재현(ROE 시험 시작 2012-04-30)
    {
      const cQ = monthEndIdx.find((x) => CAL[x] === EG_REF.qStart) as number;
      for (const [id, P0, ref] of [["Q1", Q1_P0, EG_REF.q1], ["QV1", QV1_P0, EG_REF.qv1]] as [string, QP, readonly number[]][]) {
        const def: Strat<QP> = { ...mkQ(id, P0, []), signalDays: monthEndIdx.filter((x) => x >= cQ) }, run = runS(def, P0, cQ, null, { lag: 1, detail: true }), st = h.st(run, { from: CAL[cQ + 1], to: "9999-12-31" });
        const ok = f2(st.cagr) === f2(ref[0]) && f2(st.mdd) === f2(ref[1]);
        console.log(`[점검 3] ${id} 재현(시작 ${CAL[cQ]}, 집계 ${CAL[cQ + 1]}~): 연속 ${f2(st.cagr)} / ${f2(st.mdd)} (ROE 시험 기록 ${ref.join(" / ")}) → ${ok ? "일치" : "불일치"}`);
        if (!ok) fails.push(`${id} 재현 불일치`);
      }
    }
    // [점검 4] ROE 변화 독립 재계산 400건(같은 보고서 자료에서 따로 짠 직접 계산, 1년 전 기준일도 CAL 문자열 스캔으로 따로 구함)
    {
      const all = await loadRoeReps(), flat = [...all.repsR, ...all.repsPre], byC = new Map<string, FinRep[]>();
      for (const r of flat) { const a = byC.get(r.code) ?? []; a.push(r); byC.set(r.code, a); }
      const ord: Record<string, number> = { "11013": 1, "11012": 2, "11014": 3, "11011": 4 };
      const brute = (code: string, d: string, maxAge: number): { why: string; roe?: number } => {
        const rs = byC.get(code) ?? [], best = new Map<string, FinRep>();
        for (const r of rs) { const k = `${r.year}|${r.rc}`, o = best.get(k); if (!o || (r.fs === "CFS" && o.fs !== "CFS")) best.set(k, r); }
        const avail = [...best.values()].filter((r) => r.rcept < d).sort((a, b) => a.year * 10 + ord[a.rc] - (b.year * 10 + ord[b.rc]) || (a.rceptNo < b.rceptNo ? -1 : 1));
        const F = avail[avail.length - 1];
        if (!F) return { why: "no_report" };
        if ((Date.parse(d) - Date.parse(F.rcept)) / 86_400_000 > maxAge) return { why: "stale" };
        let ttm: number;
        if (F.rc === "11011") { if (F.niC === null) return { why: "null_ni" }; ttm = F.niC; }
        else {
          const an = avail.find((r) => r.rc === "11011" && r.year === F.year - 1 && r.rcept < F.rcept);
          if (!an) return { why: "no_annual" };
          const ytd = F.rc === "11013" ? F.niC : F.niA, pv = F.rc === "11013" ? F.niP : F.niPA;
          if (an.niC === null || ytd === null || pv === null) return { why: "null_ni" };
          ttm = an.niC + ytd - pv;
        }
        if (F.eqC === null) return { why: "null_eq" };
        if (!(F.eqC > 0)) return { why: "eq_nonpos" };
        if (!(ttm > 0)) return { why: "ttm_nonpos" };
        return { why: "ok", roe: ttm / F.eqC };
      };
      // 1년 전 월말 거래일: (연도 − 1, 같은 월)의 마지막 거래일(CAL 문자열 스캔)
      const prevMonthEnd = (d: string): string => { const pre = `${Number(d.slice(0, 4)) - 1}-${d.slice(5, 7)}`; let last = ""; for (const x of CAL) { if (x.startsWith(pre)) last = x; else if (x > `${pre}-31`) break; } return last; };
      let nChk = 0, nBoth = 0, nPrevDateBad = 0;
      const whyCnt = new Map<string, number>();
      for (let t = 0; t < 400; t++) {
        const c = days[Math.floor(rngE() * days.length)], el = bsElig(c, B5_BS_P0);
        if (!el.length) continue;
        const code = el[Math.floor(rngE() * el.length)], d = CAL[c], dpB = prevMonthEnd(d), cp = egPrevC(c);
        if (CAL[cp] !== dpB) { nPrevDateBad++; fails.push(`1년 전 기준일 불일치 ${d}: 모듈 ${CAL[cp]} 독립 ${dpB}`); continue; }
        const a = roeOf(code, d, EG1_P0.maxAge), b = roeOf(code, dpB, EG1_P0.maxAge), ba = brute(code, d, EG1_P0.maxAge), bb = brute(code, dpB, EG1_P0.maxAge);
        nChk++;
        const wk = `${a.why}/${b.why}`; whyCnt.set(wk, (whyCnt.get(wk) ?? 0) + 1);
        if (a.why !== ba.why || b.why !== bb.why) { fails.push(`ROE 사유 불일치 ${code} ${d}: 모듈 ${a.why}/${b.why} 독립 ${ba.why}/${bb.why}`); continue; }
        if (a.why === "ok" && b.why === "ok") {
          nBoth++;
          const chgM = (a.roe as number) - (b.roe as number), chgB = (ba.roe as number) - (bb.roe as number), inRows = egRowsAt(c, cp).find((x) => x.code === code);
          if (!(Math.abs(chgM - chgB) <= 1e-9 * Math.max(Math.abs(chgB), 1e-9))) fails.push(`ROE 변화 값 불일치 ${code} ${d}: ${chgM} vs ${chgB}`);
          if (!inRows || Math.abs(inRows.chg - chgB) > 1e-9 * Math.max(Math.abs(chgB), 1e-9)) fails.push(`후보 행의 ROE 변화 불일치 ${code} ${d}`);
        } else if (egRowsAt(c, cp).some((x) => x.code === code)) fails.push(`계산 불가인데 후보에 있음 ${code} ${d}`);
      }
      console.log(`[점검 4] ROE 변화 독립 재계산 ${nChk}건(둘 다 계산돼 값·후보 행 비교 ${nBoth}건) 일치 확인(접수일 < 기준일 규칙, 1년 전 기준일 독립 계산 포함, 기준일 불일치 ${nPrevDateBad}건) | 지금/1년 전 사유 분포 ${[...whyCnt.entries()].sort((x, y) => y[1] - x[1]).slice(0, 8).map(([k, v]) => `${k} ${v}`).join(" · ")}`);
    }
    // [점검 5] 후보 집합·순위 독립 재계산(월말 20개): 전 종목을 직접 훑어 ROE 변화·모멘텀 순위·평균 순위 상위 30 비교
    {
      const picks = Array.from({ length: 20 }, (_, k) => days[Math.floor((k * (days.length - 1)) / 19)]);
      const brRm = (s: S, c: number, P: RmP): number => {
        const xs: number[] = [], ys: number[] = [];
        if (c - P.start >= 1) for (let k = c - P.start; k <= c - P.skip; k++) {
          const jd = bsExact(s, k), jp = bsExact(s, k - 1), x = bRetBrute(k);
          if (jd < 0 || jp < 0 || !Number.isFinite(x)) continue;
          xs.push(x); ys.push(s.close[jd] / s.close[jp] - 1);
        }
        const n = xs.length;
        if (n < P.minValid) return Number.NaN;
        const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
        let sxx = 0, sxy = 0;
        for (let i = 0; i < n; i++) { sxx += (xs[i] - mx) ** 2; sxy += (xs[i] - mx) * (ys[i] - my); }
        if (!(sxx > 0)) return Number.NaN;
        const beta = sxy / sxx, alpha = my - beta * mx;
        let sse = 0, sumRes = 0;
        for (let i = 0; i < n; i++) { const e = ys[i] - alpha - beta * xs[i]; sse += e * e; sumRes += ys[i] - beta * xs[i]; }
        const sd = Math.sqrt(sse / (n - 1));
        return sd > 0 ? sumRes / (sd * Math.sqrt(n)) : Number.NaN;
      };
      let nOk1 = 0, nOk2 = 0;
      const rowsOut: string[] = [];
      for (const c of picks) {
        const d = CAL[c], cp = egPrevC(c), el = bruteBs(c, B5_BS_P0).map((x) => x.code), br: { code: string; chg: number; sc: number }[] = [];
        for (const code of el) {
          const a = roeOf(code, d, EG1_P0.maxAge), b = roeOf(code, CAL[cp], EG1_P0.maxAge);
          if (a.why !== "ok" || b.why !== "ok") continue;
          br.push({ code, chg: (a.roe as number) - (b.roe as number), sc: brRm(h.byCode.get(code) as S, c, EGM1_P0.rm) });
        }
        const e1 = [...br].sort((a, b) => b.chg - a.chg || (a.code < b.code ? -1 : 1)), m1 = e1.filter((x) => Number.isFinite(x.sc));
        const rC = new Map(m1.map((x, k) => [x.code, k + 1] as [string, number])), rM = new Map([...m1].sort((a, b) => b.sc - a.sc || (a.code < b.code ? -1 : 1)).map((x, k) => [x.code, k + 1] as [string, number]));
        const avgSorted = m1.map((x) => ({ code: x.code, rC: rC.get(x.code) as number, rM: rM.get(x.code) as number, avg: ((rC.get(x.code) as number) + (rM.get(x.code) as number)) / 2 })).sort((a, b) => a.avg - b.avg || a.rC - b.rC || (a.code < b.code ? -1 : 1));
        const mod1 = egRowsAt(c, cp), mod2 = egmRowsAt(c, cp);
        const ok1 = mod1.length === e1.length && mod1.every((x, k) => x.code === e1[k].code && Math.abs(x.chg - e1[k].chg) <= 1e-9 * Math.max(Math.abs(e1[k].chg), 1e-9));
        const ok2 = mod2.length === avgSorted.length && mod2.every((x, k) => x.code === avgSorted[k].code && x.rC === avgSorted[k].rC && x.rM === avgSorted[k].rM && Math.abs(x.avg - avgSorted[k].avg) < 1e-12);
        if (ok1) nOk1++; else fails.push(`EG1 후보·순서 불일치 ${d}: 모듈 ${mod1.length} 독립 ${e1.length}`);
        if (ok2) nOk2++; else fails.push(`EGM1 후보·순위 불일치 ${d}: 모듈 ${mod2.length} 독립 ${avgSorted.length}`);
        rowsOut.push(`${d}(1년 전 ${CAL[cp]}) 적격 ${el.length} → ROE 변화 계산 ${e1.length}(모듈 ${mod1.length}) → 모멘텀도 가능 ${avgSorted.length}(모듈 ${mod2.length}) | EG1 상위 3 ${mod1.slice(0, 3).map((x) => `${label(x.code)}(${f2(x.chg * 100)}%p)`).join(", ")}`);
      }
      console.log(`[점검 5] 후보 집합·순서·평균 순위 독립 재계산(전 종목 직접 훑기) 월말 ${picks.length}개: EG1 일치 ${nOk1}개 · EGM1 일치 ${nOk2}개\n${rowsOut.map((x) => `  ${x}`).join("\n")}`);
    }
    // [점검 6] 구조: 보유 수·첫 체결일·진입 종목의 ROE 변화 유효성, 후보 수, 시작일 커버리지
    for (const [id, def, P0, rows] of [["EG1", eg1, EG1_P0, (c: number) => egRowsAt(c, egPrevC(c)).length], ["EGM1", egm1, EGM1_P0, (c: number) => egmRowsAt(c, egPrevC(c)).length]] as [string, Strat<EgP>, EgP, (c: number) => number][]) {
      const run = runS(def, P0, cE, null, { lag: 1, detail: true });
      const hmax = Math.max(...run.nPos.map((x, k) => x - (run.nDefer[k] ?? 0))), cnt = days.map(rows);
      console.log(`[점검 6] ${id}: 보유 종목 수 최대(순연 제외) ${hmax} (목표 ${P0.n}) | 첫 체결일 ${CAL[run.entryCs[0]]} (신호일 다음 거래일 ${CAL[cE + 1]}) | 진입 ${run.entryCs.length}건 | 후보 수(월말 ${cnt.length}개) 최소 ${Math.min(...cnt)} 평균 ${f2(avg(cnt))} 최대 ${Math.max(...cnt)}, ${P0.n}개 미만 월 ${cnt.filter((x) => x < P0.n).length}개`);
      if (hmax > P0.n) fails.push(`${id} 보유 종목 수 ${hmax} > ${P0.n}`);
      if (run.entryCs[0] !== cE + 1) fails.push(`${id} 첫 체결일 ${CAL[run.entryCs[0]]} ≠ ${CAL[cE + 1]}`);
      if (cnt.some((x) => x < P0.n)) fails.push(`${id} 후보 ${P0.n}개 미만인 월 ${cnt.filter((x) => x < P0.n).length}개`);
      const bad = run.trades.concat(run.open).filter((t) => { const cs = t.entryC - 1; return !egRowsAt(cs, egPrevC(cs)).some((x) => x.code === t.code); }).length;
      if (bad && id === "EG1") fails.push(`EG1 진입 종목 중 신호일 ROE 변화가 없는 경우 ${bad}건`);
      if (id === "EGM1") { const bad2 = run.trades.concat(run.open).filter((t) => { const cs = t.entryC - 1; return !egmRowsAt(cs, egPrevC(cs)).some((x) => x.code === t.code); }).length; if (bad2) fails.push(`EGM1 진입 종목 중 신호일 후보가 아닌 경우 ${bad2}건`); }
      const closed = run.trades;
      console.log(`[점검 6] ${id} 소멸 종목 청산: 마지막 종가 청산 ${closed.filter((x) => x.reason === "폐지").length}건 · 전액 손실 ${closed.filter((x) => x.reason === "폐지(전액 손실)").length}건(닫힌 거래 ${closed.length}건 중)`);
    }
    {
      const el = bsElig(cE, B5_BS_P0).length, both = egRowsAt(cE, egPrevC(cE)).length, r = both / Math.max(el, 1);
      console.log(`[점검 7] 시작일 ${CAL[cE]} 두 값 계산 비율: BS1 적격 ${el}, 둘 다 계산 ${both} = ${f2(r * 100)}%(기준 ${EG_COVERAGE_MIN * 100}% 이상)`);
      if (r < EG_COVERAGE_MIN) fails.push(`시작일 커버리지 ${f2(r * 100)}% < ${EG_COVERAGE_MIN * 100}%`);
    }
    console.log(`\n정보용 항목 구현 목록(시험 출력에서 이 머리표로 대조): [R3] 연도별 승패 · [R4] 승률·손익비·기대값 · [R5] 나란히 비교 표(DS6·DS13L·RM1SC·VB1·RM1·QV1) · [R6] 연 회전율·비용 · [R7] 상위 10개 거래 손익 비중 · [V2] 평균 현금 비중 · [V3] 삼성전자·SK하이닉스 평균 비중 · [V4] VB1 MDD 구간 구간 수익 · [V5] 하루 지연(C) · [V6] VB1·RM1·CM1·QV1 등 일간 상관 · [V7] 월 신호일 앞당김 민감도(eginfo2) · [V8] 의심 종목-일 처리 없음 비교(eginfo) · [E1] 평균 ROE·PBR·금융주 비중 · [E2] 후보 집합 크기 · [E3] 제외 종목-월 비율 · [V9] 누적 시험·우연 통과 기대(요약)`);
    if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.slice(0, 40).map((x) => `  - ${x}`).join("\n")}`); throw new Error("사전 점검 실패 — 시험하지 않고 중단해 보고한다"); }
    console.log(`\nROE 변화 사전 점검 통과(EG1·EGM1 성과는 계산·출력하지 않았다; DS6·Q1·QV1 재현 줄은 환경 확인용) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "eginfo") {
    // 정보용(시험 아님): EG1·EGM1·QV1·VB1·RM1·RM1SC·DS13L·DS6·069500 기준 실행의 구간별 CAGR/MDD — 의심 종목-일 0% 처리 유무 비교용.
    await loadEqTables();
    await loadRoe();
    requireStart();
    const eg1 = mkEG("EG1", EG1_P0, EG_NB, false), egm1 = mkEG("EGM1", EGM1_P0, EG_NB, true), vb1 = mkVB("VB1", VB1_P0, VB1_NB), qv1 = mkQ("QV1", QV1_P0, QV1_NB), cV = startOf(eg1, false), Wx = windowsV(cV);
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [
      { nm: "EG1", run: runS(eg1, EG1_P0, cV, null, { lag: 1, detail: true }) }, { nm: "EGM1", run: runS(egm1, EGM1_P0, cV, null, { lag: 1, detail: true }) }, { nm: "QV1", run: runS(qv1, QV1_P0, cV, null, { lag: 1, detail: true }) },
      { nm: "VB1", run: runS(vb1, VB1_P0, cV, null, { lag: 1, detail: true }) }, { nm: "RM1", run: runS(RM1, RM1.P0, cV, null, { lag: 1, detail: true }) }, { nm: "RM1SC", run: rm1scOf(cV, Wx).res.run },
      { nm: "DS13L", run: d13Of("LV1", cV, Wx).base.res.run }, { nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run },
    ];
    console.log(`\n=== [V8] 정보용: ${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 적용(${suspectLog.length}건)` : "의심 종목-일 처리 없음"} — CAGR % / MDD % (같은 구간 ${Wx.FULL.from}~) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "eginfo2") {
    // 정보용(시험 아님, 판정 변경 없음): 월 신호일을 마지막 거래일에서 5·10거래일 앞당긴 민감도(EG1·EGM1). ROE 두 시점(지금·1년 전)도 같은 만큼 앞당긴다.
    await loadEqTables();
    await loadRoe();
    requireStart();
    const eg0 = mkEG("EG1", EG1_P0, EG_NB, false), cV = startOf(eg0, false), Wx = windowsV(cV), from = Wx.FULL.from, bRun = { dates: h.bhP.dates, ret: h.bhP.ret };
    const shifts = [0, 5, 10].map((sh) => ({ sh, eg1: runS(mkEG("EG1", EG1_P0, EG_NB, false, { shift: sh }), EG1_P0, cV, null, { lag: 1, detail: true }), egm1: runS(mkEG("EGM1", EGM1_P0, EG_NB, true, { shift: sh }), EGM1_P0, cV, null, { lag: 1, detail: true }) }));
    console.log(`\n=== [V7] 정보용 견고성 점검: 월 신호일(ROE 두 시점 포함)을 마지막 거래일에서 5·10거래일 앞당김 — CAGR % / MDD % (같은 구간 ${from}~, 보정 + 0% 처리 데이터) ===`);
    for (const [lb, pick] of [["EG1", (x: (typeof shifts)[number]) => x.eg1], ["EGM1", (x: (typeof shifts)[number]) => x.egm1]] as [string, (x: (typeof shifts)[number]) => { dates: string[]; ret: number[] }][]) {
      console.log(`${lb}\n| 구간 | 069500 | 기준(0일) | −5일 | −10일 |\n|---|---|---|---|---|`);
      for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${f2(h.st(bRun, w).cagr)} / ${f2(h.st(bRun, w).mdd)} | ${shifts.map((x) => `${f2(h.st(pick(x), w).cagr)} / ${f2(h.st(pick(x), w).mdd)}`).join(" | ")} |`);
      const f0 = h.st(pick(shifts[0]), Wx.FULL);
      console.log(`${lb} 연속 CAGR 차이(기준 대비 %p): ${shifts.slice(1).map((x) => `−${x.sh}일 ${sg(h.st(pick(x), Wx.FULL).cagr - f0.cagr)}(MDD ${sg(h.st(pick(x), Wx.FULL).mdd - f0.mdd)}%p)`).join(" · ")} | CAGR 차이 1.5%p 초과 ${shifts.slice(1).some((x) => Math.abs(h.st(pick(x), Wx.FULL).cagr - f0.cagr) > 1.5) ? "있음" : "없음"}`);
    }
    console.log(`\n정보용 실행 종료(시험 아님, 판정 변경 없음) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "rvpre") {
    // 역변동성 비중 사전 점검(RM1V·RM1VC 성과 미계산, 하루 지연 경로 포함): DS6 재현(위 줄), RM1·RM1C 재현, 상한 1/n이면 RM1V = RM1(기본·지연), 변동성·비중 독립 재계산, 보유 수·첫 체결일, 날짜 축, 월 중 체결.
    const fails: string[] = [];
    const std = PRICE_CORRECTION_ON && ZERO_SUSPECT_ON ? "correctZero" : PRICE_CORRECTION_ON ? "correct" : "none";
    const rv = mkRV("RM1V", RV1_P0, RV1_NB), cS = startOf(rv, false), cR = startOf(RM1, false), Wd = windowsFor(cS);
    console.log(`[점검 1] 데이터 표준: 가격 보정 ${PRICE_CORRECTION_ON ? "k200p17 적용" : "미적용"} · 의심 종목-일 0% 처리 ${ZERO_SUSPECT_ON ? `적용 ${suspectLog.length}건` : "미적용"} → ${std === "correctZero" ? "시험 표준(공식)" : std === "none" ? "원 설정(RM1 재현 전용 실행)" : "보정만(재현 전용)"} | 소멸 관례·슬리피지: RM1과 같음(마지막 종가 청산, L_SLIPPAGE)`);
    console.log(`[점검 2] 첫 신호일: RM1V ${CAL[cS]} / RM1 ${CAL[cR]} | 수익률 집계 ${Wd.FULL.from}~${h.dataEnd} | 구간 ${Wd.NW.map(([nm, w]) => `${nm} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    if (cS !== cR) fails.push(`RM1V 첫 신호일 ${CAL[cS]} ≠ RM1 ${CAL[cR]}`);
    // [점검 3] RM1·RM1C 재현
    const rm1Run = runS(RM1, RM1.P0, cR, null, { lag: 1, detail: true }), coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, Wd.FULL.from);
    {
      const s1 = h.st(rm1Run, Wd.FULL), c1 = h.st(combine2(coreFull, slFromRun(rm1Run), B5_CORE_W, CS_MOVE_COST).run, Wd.FULL);
      const ref = (std === "none" ? RV_REF.none : RV_REF.std) as { rm1: readonly number[]; rm1c: readonly number[] };
      const okR = f2(s1.cagr) === f2(ref.rm1[0]) && f2(s1.mdd) === f2(ref.rm1[1]), okC = f2(c1.cagr) === f2(ref.rm1c[0]) && f2(c1.mdd) === f2(ref.rm1c[1]);
      console.log(`[점검 3] RM1 재현(${std}): RM1 단독 ${f2(s1.cagr)} / ${f2(s1.mdd)} (기록 ${ref.rm1.join(" / ")}) → ${okR ? "일치" : "불일치"} | RM1C 연속 ${f2(c1.cagr)} / ${f2(c1.mdd)} (기록 ${ref.rm1c.join(" / ")}) → ${okC ? "일치" : "불일치"}`);
      if (!okR) fails.push(`RM1 재현 불일치(${std})`);
      if (!okC) fails.push(`RM1C 재현 불일치(${std})`);
    }
    if (std !== "correctZero" && std !== "none") fails.push("보정만 적용된 실행은 지원하지 않는다");
    if (std === "none") {
      console.log(`\n(이 실행은 RM1 재현 전용이다: 보정·0% 처리가 모두 적용된 시험 표준 실행에서만 RM1V 점검을 한다)`);
      if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.map((x) => `  - ${x}`).join("\n")}`); throw new Error("사전 점검 실패 — 시험하지 않고 중단해 보고한다"); }
      console.log(`\nRM1 재현 점검 통과(${std}) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
      return;
    }
    // [점검 4] 불변식: 종목당 상한 1/n이면 RM1V = RM1 (기본 경로 lag 1, 하루 지연 경로 lag 2)
    const Peq: RvP = { ...RV1_P0, cap: 1 / RV1_P0.n };
    for (const lag of [1, 2]) {
      const ref = lag === 1 ? rm1Run : runS(RM1, RM1.P0, cS, null, { lag, detail: true }), eq = runS(rv, Peq, cS, null, { lag, detail: true });
      let mx = 0;
      if (eq.dates.length !== ref.dates.length) fails.push(`RM1V(상한 1/n)와 RM1의 날짜 축이 다르다(lag ${lag})`);
      else for (let k = 0; k < eq.ret.length; k++) mx = Math.max(mx, Math.abs(eq.ret[k] - ref.ret[k]));
      console.log(`[점검 4] ${lag === 1 ? "기본 경로(lag 1)" : "하루 지연(lag 2)"}: 상한 ${f2(Peq.cap * 100)}%(= 동일 비중) RM1V ↔ RM1 일수익률 최대 차이 ${mx.toExponential(2)}%p, 진입 ${eq.entryCs.length} vs ${ref.entryCs.length}건, 닫힌 거래 ${eq.trades.length} vs ${ref.trades.length}건, 체결 있는 날 ${eq.turn.length} vs ${ref.turn.length}일`);
      if (!(mx < 1e-9)) fails.push(`상한 1/n RM1V ≠ RM1 (lag ${lag}, 최대 차이 ${mx})`);
      if (eq.entryCs.length !== ref.entryCs.length || eq.trades.length !== ref.trades.length || eq.turn.length !== ref.turn.length) fails.push(`상한 1/n RM1V와 RM1의 진입·거래·체결일 수가 다르다(lag ${lag})`);
    }
    // [점검 5] 변동성·비중 독립 재계산(월말 20개 × 파라미터 5세트)
    {
      const pt = pathTgG(RM1, cS), picks = Array.from({ length: 20 }, (_, k) => 1 + Math.floor((k * (pt.length - 2)) / 19));
      const brVol = (code: string, c: number, win: number): number => {
        const s = h.byCode.get(code) as S;
        let rows = 0;
        for (let k = c - win + 1; k <= c; k++) if (bsExact(s, k) >= 0) rows++;
        if (c - win + 1 < 1 || rows < Math.ceil(RV_MIN_VALID_FRAC * win - 1e-9)) return Number.NaN;
        const r: number[] = [];
        for (let k = c - win + 1; k <= c; k++) { const a = bpx(s, k - 1), b = bpx(s, k); r.push(a > 0 && b > 0 ? b / a - 1 : 0); }
        const mu = r.reduce((x, y) => x + y, 0) / win, sd = Math.sqrt(r.reduce((x, y) => x + (y - mu) ** 2, 0) / (win - 1));
        return sd > 0 && Number.isFinite(sd) ? sd : Number.NaN;
      };
      const brWeights = (vols: number[], cap: number): number[] => {
        const fin = vols.filter((v) => Number.isFinite(v)).sort((a, b) => a - b), med = fin.length ? (fin.length % 2 ? fin[(fin.length - 1) / 2] : (fin[fin.length / 2 - 1] + fin[fin.length / 2]) / 2) : Number.NaN;
        const inv = vols.map((v) => (fin.length ? 1 / (Number.isFinite(v) ? v : med) : 1)), n = inv.length, order = inv.map((_, i) => i).sort((a, b) => inv[b] - inv[a]), w = new Array<number>(n).fill(0);
        for (let k = 0; k <= n; k++) {
          const rest = order.slice(k), sr = rest.reduce((x, i) => x + inv[i], 0);
          if (!rest.length) { for (const i of order) w[i] = cap; return w; }
          const lam = (1 - k * cap) / sr;
          if (lam * inv[rest[0]] <= cap) { for (let q = 0; q < k; q++) w[order[q]] = cap; for (const i of rest) w[i] = lam * inv[i]; return w; }
        }
        return w;
      };
      let nOk = 0, nBad = 0, nSel = 0, nFb = 0, maxDiff = 0;
      const sets: [string, RvP][] = [["기본", RV1_P0], ...RV1_NB.map(([lb, ch]) => [lb, { ...RV1_P0, ...ch }] as [string, RvP])];
      for (const j of picks) {
        const c = pt[j].c, held = new Set(pt[j - 1].t.keys()), selR = [...RM1.targets(c, held, RM1.P0, 1, true).keys()];
        for (const [lb, P] of sets) {
          const t = rv.targets(c, held, P, 1, true), names = [...t.keys()];
          if (names.length !== selR.length || !names.every((x) => selR.includes(x))) { nBad++; fails.push(`선정 집합이 RM1과 다르다 ${CAL[c]} (${lb})`); continue; }
          const vols = names.map((x) => brVol(x, c, P.volWin)), vm = names.map((x) => rvVol(x, c, P.volWin)), bw = brWeights(vols, P.cap);
          const volOk = vols.every((v, i) => (Number.isNaN(v) && Number.isNaN(vm[i])) || Math.abs(v - vm[i]) <= 1e-12 * Math.max(Math.abs(v), 1e-12));
          let wd = 0, sum = 0, mxw = 0;
          names.forEach((x, i) => { const d = Math.abs((t.get(x) as number) - bw[i]); wd = Math.max(wd, d); sum += t.get(x) as number; mxw = Math.max(mxw, t.get(x) as number); });
          maxDiff = Math.max(maxDiff, wd);
          if (lb === "기본") { nSel++; nFb += vols.filter((v) => !Number.isFinite(v)).length; }
          const ok = volOk && wd < 1e-12 && Math.abs(sum - 1) < 1e-9 && mxw <= P.cap + 1e-12;
          if (ok) nOk++; else { nBad++; fails.push(`변동성·비중 불일치 ${CAL[c]} (${lb}): σ ${volOk ? "일치" : "불일치"}, 비중 최대 차이 ${wd.toExponential(2)}, 합 ${sum}, 최대 ${mxw}`); }
        }
      }
      console.log(`[점검 5] 변동성·비중 독립 재계산(전 종목 직접 훑기 σ, 정렬 기반 다른 풀이로 비중) 월말 ${picks.length}개 × 파라미터 ${sets.length}세트 = ${picks.length * sets.length}건: 일치 ${nOk}건 · 불일치 ${nBad}건 | 비중 최대 차이 ${maxDiff.toExponential(2)} | 합 100%·상한 준수·선정 집합 = RM1 확인 | 기본 세트 선정 ${nSel}회 중 변동성 불가(대체 σ 사용) 종목 ${nFb}건`);
      const pt2 = pathTgG(rv, cS);
      let nFbAll = 0, nAll = 0;
      for (const { c, t } of pt2) for (const code of t.keys()) { nAll++; if (!Number.isFinite(rvVol(code, c, RV1_P0.volWin))) nFbAll++; }
      console.log(`[점검 5] 전체 월말 ${pt2.length}개 목표 종목-월 ${nAll}건 중 변동성 불가 ${nFbAll}건(${f2((nFbAll / Math.max(nAll, 1)) * 100)}%)`);
    }
    // [점검 6] 구조: 보유 수·첫 체결일·월 중 체결·RM1VC 날짜 축
    {
      const run = runS(rv, RV1_P0, cS, null, { lag: 1, detail: true }), hmax = Math.max(...run.nPos.map((x, k) => x - (run.nDefer[k] ?? 0)));
      console.log(`[점검 6] RM1V: 보유 종목 수 최대(순연 제외) ${hmax} (목표 ${RV1_P0.n}) | 첫 체결일 ${CAL[run.entryCs[0]]} (신호일 다음 거래일 ${CAL[cS + 1]}) | 진입 ${run.entryCs.length}건 | 체결 있는 날 ${run.turn.length}일`);
      if (hmax > RV1_P0.n) fails.push(`RM1V 보유 종목 수 ${hmax} > ${RV1_P0.n}`);
      if (run.entryCs[0] !== cS + 1) fails.push(`RM1V 첫 체결일 ${CAL[run.entryCs[0]]} ≠ ${CAL[cS + 1]}`);
      const idxOf = new Map(CAL.map((d, k) => [d, k] as [string, number])), meNext = new Set([...monthEndIdx].flatMap((x) => [x + 1, x + 2]));
      const unexplained = run.turn.map((x) => idxOf.get(x.d) as number).filter((c) => !meNext.has(c)), unexpRef = rm1Run.turn.map((x) => idxOf.get(x.d) as number).filter((c) => !meNext.has(c));
      console.log(`[점검 6] RM1V 체결일 ${run.turn.length}일 중 월말 다음 거래일이 아닌 날 ${unexplained.length}일(거래정지로 밀린 체결·소멸 청산 등): ${unexplained.map((c) => CAL[c]).join(", ")} | 같은 기준 RM1(동일 비중) ${rm1Run.turn.length}일 중 ${unexpRef.length}일: ${unexpRef.map((c) => CAL[c]).join(", ")} | RM1V에만 있는 날 ${unexplained.filter((c) => !unexpRef.includes(c)).length}일`);
      // 기준 구현(RM1)에도 거래정지로 밀린 체결이 있으므로, 월 중 체결이 RM1보다 눈에 띄게 많을 때만 실패로 본다(첫 실행의 고정 임계 3%는 RM1 자체의 밀린 체결 수를 고려하지 않은 점검 결함, rm1v-prereg.md §7)
      if (unexplained.length > unexpRef.length + 5) fails.push(`RM1V 월 중 설명되지 않는 체결 ${unexplained.length}일 > RM1 ${unexpRef.length}일 + 5`);
      console.log(`[점검 6] RM1V 소멸 종목 청산: 마지막 종가 청산 ${run.trades.filter((x) => x.reason === "폐지").length}건 · 전액 손실 ${run.trades.filter((x) => x.reason === "폐지(전액 손실)").length}건(닫힌 거래 ${run.trades.length}건 중)`);
      const sat = slFromRun(run);
      if (coreFull.dates.length !== sat.dates.length || coreFull.dates.some((x, k) => x !== sat.dates[k])) fails.push("RM1VC 날짜 축");
      else console.log(`[점검 6] RM1VC 날짜 축: 코어 ${coreFull.dates[0]}~${coreFull.dates[coreFull.dates.length - 1]}(${coreFull.dates.length}일) = 위성 일치`);
      const a = combineN([coreFull, sat], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, null).run.ret, b = combine2(coreFull, sat, B5_CORE_W, CS_MOVE_COST).run.ret;
      let mxd = 0;
      for (let k = 0; k < a.length; k++) mxd = Math.max(mxd, Math.abs(a[k] - b[k]));
      console.log(`[점검 6] 월 리밸런스 경로: combineN(매일) ↔ combine2 일수익률 최대 차이 ${mxd.toExponential(2)}%p`);
      if (!(mxd < 1e-9)) fails.push(`combineN(매일) ≠ combine2 (최대 차이 ${mxd})`);
    }
    console.log(`\n정보용 항목 구현 목록(시험 출력에서 이 머리표로 대조): [R3] 연도별 승패 · [R4] 승률·손익비·기대값 · [R5] 나란히 비교 표(DS6·DS13L·RM1·RM1C·RM1SC) · [R6] 연 회전율·비용 · [R7] 상위 10개 거래 손익 비중 · [V3] 삼성전자·SK하이닉스 평균 비중(두 종목 수익 0 = rvinfo + NEUTRALIZE_CODES) · [V4] VB1 MDD 구간 구간 수익 · [V5] 하루 지연(C) · [V6] RM1·RM1SC·DS13L 등 일간 상관 · [V7] 월 신호일 앞당김 민감도(rvinfo2) · [V8] 의심 종목-일 처리 없음 비교(rvinfo) · [RV1] 평균 상한 도달 종목 수·비중 범위 · [RV2] 변동성 불가 종목 발생 · [V9] 누적 시험·우연 통과 기대(요약)`);
    if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.slice(0, 40).map((x) => `  - ${x}`).join("\n")}`); throw new Error("사전 점검 실패 — 시험하지 않고 중단해 보고한다"); }
    console.log(`\n역변동성 비중 사전 점검 통과(RM1V·RM1VC 성과는 계산·출력하지 않았다; DS6·RM1·RM1C 재현 줄은 환경 확인용) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "rvinfo") {
    // 정보용(시험 아님): RM1V·RM1VC·RM1·RM1C·RM1SC·DS13L·DS6·069500 기준 실행의 구간별 CAGR/MDD — 의심 종목-일 0% 처리 유무 비교 또는 두 종목(NEUTRALIZE_CODES) 수익 0 비교용.
    const rv = mkRV("RM1V", RV1_P0, RV1_NB), cS = startOf(rv, false), Wx = windowsFor(cS), coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, Wx.FULL.from);
    const rm1Run = runS(RM1, RM1.P0, cS, null, { lag: 1, detail: true }), rvc = rvcOf(cS, Wx);
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [
      { nm: "RM1", run: rm1Run }, { nm: "RM1C", run: combine2(coreFull, slFromRun(rm1Run), B5_CORE_W, CS_MOVE_COST).run }, { nm: "RM1SC", run: rm1scOf(cS, Wx).res.run }, { nm: "RM1V", run: rvc.sat }, { nm: "RM1VC", run: rvc.res.run },
      { nm: "DS13L", run: d13Of("LV1", cS, Wx).base.res.run }, { nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run },
    ];
    console.log(`\n=== [V8] 정보용: ${NEUTRALIZE_ON ? `수정 수익률을 0으로 둔 종목 ${process.env.NEUTRALIZE_CODES}(069500 기준선은 그대로, DS6·DS13L 코어도 영향을 받음) · ` : ""}${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 적용(${suspectLog.length}건)` : "의심 종목-일 처리 없음"} — CAGR % / MDD % (같은 구간 ${Wx.FULL.from}~) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "rvinfo2") {
    // 정보용(시험 아님, 판정 변경 없음): 월 신호일을 마지막 거래일에서 5·10거래일 앞당긴 민감도(RM1V·RM1VC). 첫 신호일·코어(일별 규칙)는 그대로.
    const rv0 = mkRV("RM1V", RV1_P0, RV1_NB), cS = startOf(rv0, false), Wx = windowsFor(cS), from = Wx.FULL.from, bRun = { dates: h.bhP.dates, ret: h.bhP.ret };
    const shifts = [0, 5, 10].map((sh) => ({ sh, x: rvcOf(cS, Wx, { shift: sh }) }));
    console.log(`\n=== [V7] 정보용 견고성 점검: 월 신호일(순위 선정·변동성·하위 계좌 간 재조정 신호)을 마지막 거래일에서 5·10거래일 앞당김 — CAGR % / MDD % (같은 구간 ${from}~, 보정 + 0% 처리 데이터) ===`);
    for (const [lb, pick] of [["RM1VC", (x: (typeof shifts)[number]["x"]) => x.res.run], ["RM1V(위성 단독)", (x: (typeof shifts)[number]["x"]) => x.sat]] as [string, (x: (typeof shifts)[number]["x"]) => { dates: string[]; ret: number[] }][]) {
      console.log(`${lb}\n| 구간 | 069500 | 기준(0일) | −5일 | −10일 |\n|---|---|---|---|---|`);
      for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${f2(h.st(bRun, w).cagr)} / ${f2(h.st(bRun, w).mdd)} | ${shifts.map((x) => `${f2(h.st(pick(x.x), w).cagr)} / ${f2(h.st(pick(x.x), w).mdd)}`).join(" | ")} |`);
      const f0 = h.st(pick(shifts[0].x), Wx.FULL);
      console.log(`${lb} 연속 CAGR 차이(기준 대비 %p): ${shifts.slice(1).map((x) => `−${x.sh}일 ${sg(h.st(pick(x.x), Wx.FULL).cagr - f0.cagr)}(MDD ${sg(h.st(pick(x.x), Wx.FULL).mdd - f0.mdd)}%p)`).join(" · ")} | CAGR 차이 1.5%p 초과 ${shifts.slice(1).some((x) => Math.abs(h.st(pick(x.x), Wx.FULL).cagr - f0.cagr) > 1.5) ? "있음" : "없음"}`);
    }
    console.log(`\n정보용 실행 종료(시험 아님, 판정 변경 없음) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "ds15pre") {
    // DS15 사전 점검(DS15L·DS15M 성과 미계산, 하루 지연 경로 포함): DS6 재현(위 줄), DS13L·DS13M·RM1SC 재현, 손절 없는 RM1S = RM1, 손절 없는 DS15 = DS13(기본·지연), 하위 계좌 동일성, 손절 건수, 날짜 축·첫날 비중.
    const fails: string[] = [];
    const std = PRICE_CORRECTION_ON && ZERO_SUSPECT_ON ? "std" : PRICE_CORRECTION_ON ? "correct" : "none";
    const cS = startOf(RM1, false), Wd = windowsFor(cS);
    console.log(`[점검 1] 데이터 표준: 가격 보정 ${PRICE_CORRECTION_ON ? "k200p17 적용" : "미적용"} · 의심 종목-일 0% 처리 ${ZERO_SUSPECT_ON ? `적용 ${suspectLog.length}건` : "미적용"} → ${std === "std" ? "시험 표준(공식)" : std === "correct" ? "보정만(DS13 시험 기록 대조용)" : "미지원"}`);
    if (std === "none") fails.push("보정 미적용 실행은 지원하지 않는다(correct=k200p17 필요)");
    console.log(`[점검 2] 첫 신호일 ${CAL[cS]} | 수익률 집계 ${Wd.FULL.from}~${h.dataEnd} | 구간 ${Wd.NW.map(([nm, w]) => `${nm} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    if (Wd.FULL.from !== "2011-02-01") fails.push(`수익률 집계 시작 ${Wd.FULL.from} ≠ 2011-02-01`);
    // [점검 3] DS13L·DS13M·RM1SC 재현
    const dL = d13Of("LV1", cS, Wd), dM = d13Of("MV1", cS, Wd), rmsc = rm1scOf(cS, Wd);
    {
      const sL = h.st(dL.base.res.run, Wd.FULL), sM = h.st(dM.base.res.run, Wd.FULL), sR = h.st(rmsc.res.run, Wd.FULL);
      const ref = (std === "std" ? DS15_REF.std : DS15_REF.correct) as { rm1sc: readonly number[]; ds13l: readonly number[]; ds13m?: readonly number[] };
      const okL = f2(sL.cagr) === f2(ref.ds13l[0]) && f2(sL.mdd) === f2(ref.ds13l[1]), okR = f2(sR.cagr) === f2(ref.rm1sc[0]) && f2(sR.mdd) === f2(ref.rm1sc[1]), okM = ref.ds13m ? f2(sM.cagr) === f2(ref.ds13m[0]) && f2(sM.mdd) === f2(ref.ds13m[1]) : true;
      console.log(`[점검 3] 재현(${std}): DS13L ${f2(sL.cagr)} / ${f2(sL.mdd)} (기록 ${ref.ds13l.join(" / ")}) → ${okL ? "일치" : "불일치"} | DS13M ${f2(sM.cagr)} / ${f2(sM.mdd)} (${ref.ds13m ? `기록 ${ref.ds13m.join(" / ")}) → ${okM ? "일치" : "불일치"}` : "이 데이터 표준의 기록 없음, 값만 보고)"} | RM1SC ${f2(sR.cagr)} / ${f2(sR.mdd)} (기록 ${ref.rm1sc.join(" / ")}) → ${okR ? "일치" : "불일치"} | 손절 발동(RM1SC 위성) ${rmsLog.length}건`);
      if (!okL) fails.push(`DS13L 재현 불일치(${std})`);
      if (!okM) fails.push(`DS13M 재현 불일치(${std})`);
      if (!okR) fails.push(`RM1SC 재현 불일치(${std})`);
    }
    if (std === "correct") {
      console.log(`\n(이 실행은 DS13L·DS13M·RM1SC 재현(보정만 적용 표준) 전용이다: 보정 + 0% 처리가 모두 적용된 시험 표준 실행에서만 DS15 점검을 한다)`);
      if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.map((x) => `  - ${x}`).join("\n")}`); throw new Error("사전 점검 실패 — 시험하지 않고 중단해 보고한다"); }
      console.log(`\nDS13·RM1SC 재현 점검 통과(${std}) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
      return;
    }
    // [점검 4] 손절 없는 RM1S = RM1 (기본·하루 지연)
    const rms = mkRMS("RM1S", RM1S_P0, RM1S_NB);
    for (const lag of [1, 2]) {
      const ref = runS(RM1, RM1.P0, cS, null, { lag, detail: true }), never = runS(rms, { ...RM1S_P0, stop: 1 }, cS, null, { lag, detail: true }), nStop = rmsLog.length;
      let mx = 0;
      if (never.dates.length !== ref.dates.length) fails.push(`RM1S(손절 없음)와 RM1의 날짜 축이 다르다(lag ${lag})`);
      else for (let k = 0; k < never.ret.length; k++) mx = Math.max(mx, Math.abs(never.ret[k] - ref.ret[k]));
      console.log(`[점검 4] ${lag === 1 ? "기본 경로(lag 1)" : "하루 지연(lag 2)"}: 손절 없는 RM1S ↔ RM1 일수익률 최대 차이 ${mx.toExponential(2)}%p, 손절 발동 ${nStop}건, 진입 ${never.entryCs.length} vs ${ref.entryCs.length}건, 닫힌 거래 ${never.trades.length} vs ${ref.trades.length}건, 체결 있는 날 ${never.turn.length} vs ${ref.turn.length}일`);
      if (!(mx < 1e-9)) fails.push(`손절 없는 RM1S ≠ RM1 (lag ${lag}, 최대 차이 ${mx})`);
      if (nStop) fails.push(`손절 100%인데 발동 ${nStop}건 (lag ${lag})`);
    }
    // [점검 5] 손절 없는 DS15 = DS13 (L·M × 기본·하루 지연)
    for (const [kind, d13] of [["LV1", dL], ["MV1", dM]] as const) {
      const d15 = d15Of(kind, cS, Wd);
      for (const lag of [1, 2]) {
        const ref = lag === 1 ? d13.base : d13.build({ lag }), got = d15.build({ stopP: { stop: 1 }, lag }), nStop = rmsLog.length;
        let mx = 0;
        if (got.res.run.dates.length !== ref.res.run.dates.length) fails.push(`손절 없는 DS15(${kind})와 DS13의 날짜 축이 다르다(lag ${lag})`);
        else for (let k = 0; k < got.res.run.ret.length; k++) mx = Math.max(mx, Math.abs(got.res.run.ret[k] - ref.res.run.ret[k]));
        console.log(`[점검 5] ${kind === "LV1" ? "DS15L ↔ DS13L" : "DS15M ↔ DS13M"} ${lag === 1 ? "기본 경로(lag 1)" : "하루 지연(lag 2)"}: 손절을 끈 DS15 일수익률 최대 차이 ${mx.toExponential(2)}%p, 손절 발동 ${nStop}건, 이동 금액 합 ${f2(got.res.moved.reduce((a, x) => a + x, 0))} vs ${f2(ref.res.moved.reduce((a, x) => a + x, 0))}`);
        if (!(mx < 1e-9)) fails.push(`손절 없는 DS15(${kind}) ≠ DS13 (lag ${lag}, 최대 차이 ${mx})`);
        if (nStop) fails.push(`손절 100%인데 DS15 발동 ${nStop}건 (${kind}, lag ${lag})`);
      }
    }
    // [점검 6] 하위 계좌 동일성·손절 건수·날짜 축·첫날 비중
    for (const [kind, d13] of [["LV1", dL], ["MV1", dM]] as const) {
      const d15 = d15Of(kind, cS, Wd), b = d15.base, id = kind === "LV1" ? "DS15L" : "DS15M";
      const cmp = (a: number[], c: number[]): number => { let mx = a.length === c.length ? 0 : Number.POSITIVE_INFINITY; for (let k = 0; k < Math.min(a.length, c.length); k++) mx = Math.max(mx, Math.abs(a[k] - c[k])); return mx; };
      const dSat = cmp(b.sls[1].ret, rmsc.sat.ret), dLow = cmp(b.sls[2].ret, d13.base.sls[2].ret), dCore = cmp(b.sls[0].ret, d13.base.sls[0].ret);
      console.log(`[점검 6] ${id}: 모멘텀 위성 ↔ RM1SC의 RM1S 위성 일수익률 최대 차이 ${dSat.toExponential(2)}%p · 저위험 위성 ↔ DS13 ${dLow.toExponential(2)}%p · 코어 ↔ DS13 ${dCore.toExponential(2)}%p | 손절 발동 ${d15.stopsBase.length}건 | 하위 계좌 날짜 축 ${b.sls.every((s) => s.dates.length === b.sls[0].dates.length && s.dates.every((x, k) => x === b.sls[0].dates[k])) ? "일치" : "불일치"}(${b.sls[0].dates[0]}~${b.sls[0].dates[b.sls[0].dates.length - 1]}, ${b.sls[0].dates.length}일) | 첫 신호일 다음 거래일 모멘텀 위성 첫 체결 ${CAL[b.rm.entryCs[0]]}(기대 ${CAL[cS + 1]})`);
      if (!(dSat < 1e-9)) fails.push(`${id} 모멘텀 위성 ≠ RM1SC 위성(${dSat})`);
      if (!(dLow < 1e-9)) fails.push(`${id} 저위험 위성 ≠ DS13(${dLow})`);
      if (!(dCore < 1e-9)) fails.push(`${id} 코어 ≠ DS13(${dCore})`);
      if (b.rm.entryCs[0] !== cS + 1) fails.push(`${id} 모멘텀 위성 첫 체결일 ${CAL[b.rm.entryCs[0]]} ≠ ${CAL[cS + 1]}`);
      if (!b.sls.every((s) => s.dates.length === b.sls[0].dates.length && s.dates.every((x, k) => x === b.sls[0].dates[k]))) fails.push(`${id} 하위 계좌 날짜 축`);
      if (b.res.wEnd.length && Math.abs(b.res.wEnd[0].reduce((x, y) => x + y, 0) - 1) > 1e-9) fails.push(`${id} 첫날 하위 계좌 비중 합 ≠ 1`);
      console.log(`[점검 6] ${id}: 첫날 종가 하위 계좌 비중 ${b.res.wEnd[0].map((x) => f2(x * 100)).join(" / ")}% (목표 ${d15.W0.map((x) => f2(x * 100)).join(" / ")}%) | 월 재조정 신호일 ${d15.sigSet.size}개 | 이웃 코어 비중 목표 ${DS15_NB_W.map(([, w]) => w.map((x) => f2(x * 100)).join("/")).join(" · ")}`);
    }
    {
      const nStops = new Map<string, number>();
      for (const [lb, ch] of [["손절 -20%(기본)", {}], ...RM1S_NB] as [string, Partial<RmsP>][]) { runS(rms, { ...RM1S_P0, ...ch }, cS, null, { lag: 1 }); nStops.set(lb, rmsLog.length); }
      console.log(`[점검 6] 모멘텀 위성(RM1S) 단독 손절 발동: ${[...nStops.entries()].map(([k, v]) => `${k} ${v}건`).join(" · ")} (앞선 RM1S 사전 점검: −20% 739건)`);
      if (nStops.get("손절 -20%(기본)") !== 739) fails.push(`RM1S 손절 발동 ${nStops.get("손절 -20%(기본)")}건 ≠ 앞선 기록 739건`);
    }
    console.log(`\n정보용 항목 구현 목록(시험 출력에서 이 머리표로 대조): [R3] 연도별 승패(2025·2026 069500 대비 포함) · [R4] 승률·손익비·기대값 · [R5] 나란히 비교 표(DS6·DS13L·DS13M·RM1SC) · [R6] 연 회전율·비용 · [R7] 상위 10개 거래 손익 비중 · [V1] 손절 발동 횟수와 손절 후 21거래일 수익 · [V3] 삼성전자·SK하이닉스 평균 비중(두 종목 수익 0 = ds15info + NEUTRALIZE_CODES) · [V4] VB1 MDD 구간 구간 수익 · [V5] 하루 지연(C) · [V6] DS13L·RM1SC 등 일간 상관 · [V7] 월 신호일 앞당김 민감도(ds15info2, RM1SC·DS13L·DS13M 비교) · [V8] 의심 종목-일 처리 없음 비교(ds15info) · [V9] 누적 시험·우연 통과 기대(요약) · 손익 분해(평가 출력)`);
    if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.slice(0, 40).map((x) => `  - ${x}`).join("\n")}`); throw new Error("사전 점검 실패 — 시험하지 않고 중단해 보고한다"); }
    console.log(`\nDS15 사전 점검 통과(DS15L·DS15M 성과는 계산·출력하지 않았다; DS6·DS13·RM1SC 재현 줄은 환경 확인용) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "ds15info") {
    // 정보용(시험 아님): DS15L·DS15M·DS13L·DS13M·RM1SC·DS6·069500 기준 실행의 구간별 CAGR/MDD — 의심 종목-일 0% 처리 유무 비교 또는 두 종목(NEUTRALIZE_CODES) 수익 0 비교용.
    const cS = startOf(RM1, false), Wx = windowsFor(cS);
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [
      { nm: "DS15L", run: d15Of("LV1", cS, Wx).base.res.run }, { nm: "DS15M", run: d15Of("MV1", cS, Wx).base.res.run }, { nm: "DS13L", run: d13Of("LV1", cS, Wx).base.res.run }, { nm: "DS13M", run: d13Of("MV1", cS, Wx).base.res.run },
      { nm: "RM1SC", run: rm1scOf(cS, Wx).res.run }, { nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run },
    ];
    console.log(`\n=== [V8] 정보용: ${NEUTRALIZE_ON ? `수정 수익률을 0으로 둔 종목 ${process.env.NEUTRALIZE_CODES}(069500 기준선은 그대로, DS6·DS13 코어도 영향을 받음) · ` : ""}${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 적용(${suspectLog.length}건)` : "의심 종목-일 처리 없음"} — CAGR % / MDD % (같은 구간 ${Wx.FULL.from}~) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "ds15info2") {
    // 정보용(시험 아님, 판정 변경 없음): 월 신호일을 마지막 거래일에서 5·10거래일 앞당긴 민감도 — DS15L·DS15M을 RM1SC·DS13L·DS13M과 나란히. 첫 신호일·코어(일별 규칙)·LV1(일별 규칙)은 그대로.
    const cS = startOf(RM1, false), Wx = windowsFor(cS), from = Wx.FULL.from, bRun = { dates: h.bhP.dates, ret: h.bhP.ret };
    const SH = [0, 5, 10];
    const sets: { nm: string; runs: { dates: string[]; ret: number[] }[] }[] = [
      { nm: "DS15L", runs: SH.map((sh) => d15Of("LV1", cS, Wx, sh).base.res.run) }, { nm: "DS15M", runs: SH.map((sh) => d15Of("MV1", cS, Wx, sh).base.res.run) },
      { nm: "RM1SC", runs: SH.map((sh) => rm1scOf(cS, Wx, { shift: sh }).res.run) }, { nm: "DS13L", runs: SH.map((sh) => d13Of("LV1", cS, Wx, sh).base.res.run) }, { nm: "DS13M", runs: SH.map((sh) => d13Of("MV1", cS, Wx, sh).base.res.run) },
    ];
    console.log(`\n=== [V7] 정보용 견고성 점검: 월 신호일(모멘텀 선정·손절 겹침 처리·MV1·하위 계좌 간 재조정 신호)을 마지막 거래일에서 5·10거래일 앞당김 — CAGR % / MDD % (같은 구간 ${from}~, 보정 + 0% 처리 데이터) ===`);
    for (const s of sets) {
      console.log(`${s.nm}\n| 구간 | 069500 | 기준(0일) | −5일 | −10일 |\n|---|---|---|---|---|`);
      for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${f2(h.st(bRun, w).cagr)} / ${f2(h.st(bRun, w).mdd)} | ${s.runs.map((r) => `${f2(h.st(r, w).cagr)} / ${f2(h.st(r, w).mdd)}`).join(" | ")} |`);
      const f0 = h.st(s.runs[0], Wx.FULL);
      console.log(`${s.nm} 연속 CAGR 차이(기준 대비 %p): ${[1, 2].map((k) => `−${SH[k]}일 ${sg(h.st(s.runs[k], Wx.FULL).cagr - f0.cagr)}(MDD ${sg(h.st(s.runs[k], Wx.FULL).mdd - f0.mdd)}%p)`).join(" · ")} | CAGR 차이 1.5%p 초과 ${[1, 2].some((k) => Math.abs(h.st(s.runs[k], Wx.FULL).cagr - f0.cagr) > 1.5) ? "있음" : "없음"} | 앞당김 모두 MDD ≤ 069500(${f2(h.st(bRun, Wx.FULL).mdd)}) ${[0, 1, 2].every((k) => h.st(s.runs[k], Wx.FULL).mdd <= h.st(bRun, Wx.FULL).mdd) ? "예" : "아니오"}`);
    }
    console.log(`\n정보용 실행 종료(시험 아님, 판정 변경 없음) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "cmpre") {
    // 복합 사전 점검(CM1·CM1S 성과 미계산, 하루 지연 경로 포함): DS6 재현(위 줄), VB1 재현, RM1 재현, 후보 집합·PBR 순위·RM1 순위 독립 재계산, 손절 없는 CM1S = CM1(기본·지연), 손절 독립 재계산, 보유 수·첫 체결일, 후보 수.
    await loadEqTables();
    const fails: string[] = [];
    const std = PRICE_CORRECTION_ON && ZERO_SUSPECT_ON ? "correctZero" : PRICE_CORRECTION_ON ? "correct" : "none";
    console.log(`[점검 1] 데이터 표준: 가격 보정 ${PRICE_CORRECTION_ON ? "k200p17 적용" : "미적용"} · 의심 종목-일 0% 처리 ${ZERO_SUSPECT_ON ? `적용 ${suspectLog.length}건` : "미적용"} → ${std === "correctZero" ? "시험 표준(공식)" : std === "none" ? "원 설정(RM1 재현 전용 실행)" : "보정만(재현 전용)"} | 소멸 관례: 저PBR 시험(VB1)과 같음(vbVanishLoss), 슬리피지 신호일 K200P 구성원 ${B5_BS_SLIP_K200 * 100}%·그 밖 ${B5_BS_SLIP_OTHER * 100}%`);
    // [점검 3] RM1 재현(RM1 자신의 시작, 앞선 RM1S 사전 점검과 같은 기준)
    {
      const cR = startOf(RM1, false), Wr = windowsFor(cR), rm1 = runS(RM1, RM1.P0, cR, null, { lag: 1, detail: true }), coreR = sliceSl(coreOf(2, undefined, 1, {}).sl, Wr.FULL.from);
      const s1 = h.st(rm1, Wr.FULL), c1 = h.st(combine2(coreR, slFromRun(rm1), B5_CORE_W, CS_MOVE_COST).run, Wr.FULL);
      const ref = S_REF[std as keyof typeof S_REF] as { rm1?: readonly number[]; rm1c: readonly number[] };
      const okC = f2(c1.cagr) === f2(ref.rm1c[0]) && f2(c1.mdd) === f2(ref.rm1c[1]), okR = ref.rm1 ? f2(s1.cagr) === f2(ref.rm1[0]) && f2(s1.mdd) === f2(ref.rm1[1]) : true;
      console.log(`[점검 3] RM1 재현(${std}, 시작 ${CAL[cR]}): RM1C 연속 ${f2(c1.cagr)} / ${f2(c1.mdd)} (기록 ${ref.rm1c.join(" / ")}) → ${okC ? "일치" : "불일치"}${ref.rm1 ? ` | RM1 단독 ${f2(s1.cagr)} / ${f2(s1.mdd)} (기록 ${ref.rm1.join(" / ")}) → ${okR ? "일치" : "불일치"}` : ` | RM1 단독 ${f2(s1.cagr)} / ${f2(s1.mdd)}(이 데이터 표준의 기록 없음)`}`);
      if (!okC) fails.push(`RM1C 재현 불일치(${std})`);
      if (!okR) fails.push(`RM1 재현 불일치(${std})`);
    }
    if (std !== "correctZero") {
      console.log(`\n(이 실행은 RM1 재현 전용이다: 보정·0% 처리가 모두 적용된 시험 표준 실행에서만 CM1 점검을 한다)`);
      if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.map((x) => `  - ${x}`).join("\n")}`); throw new Error("사전 점검 실패 — 시험하지 않고 중단해 보고한다"); }
      console.log(`\nRM1 재현 점검 통과(${std}) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
      return;
    }
    requireStart();
    const vb1 = mkVB("VB1", VB1_P0, VB1_NB), cm1 = mkCM("CM1", CM1_P0, CM1_NB), cms = mkCMS("CM1S", CM1S_P0, CM1S_NB), cV = startOf(vb1, false), cC = startOf(cm1, false), cSS = startOf(cms, false), Wd = windowsV(cV);
    console.log(`[점검 2] 시작: V_START ${V_START}(CM_START ${CM_START}) | 첫 신호일 VB1 ${CAL[cV]} / CM1 ${CAL[cC]} / CM1S ${CAL[cSS]} | 수익률 집계 ${Wd.FULL.from}~${h.dataEnd} | 구간 ${Wd.NW.map(([nm, w]) => `${nm} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    if (V_START !== CM_START || cV !== cC || cV !== cSS) fails.push(`시작 불일치: V_START ${V_START} (사전등록 ${CM_START}), VB1 ${CAL[cV]} CM1 ${CAL[cC]} CM1S ${CAL[cSS]}`);
    // VB1 재현
    const vb1Run = runS(vb1, VB1_P0, cV, null, { lag: 1, detail: true });
    {
      const s1 = h.st(vb1Run, Wd.FULL), ok1 = f2(s1.cagr) === f2(CM_REF.vb1[0]) && f2(s1.mdd) === f2(CM_REF.vb1[1]);
      console.log(`[점검 3] VB1 재현: 연속 ${f2(s1.cagr)} / ${f2(s1.mdd)} (기록 ${CM_REF.vb1.join(" / ")}) → ${ok1 ? "일치" : "불일치"}`);
      if (!ok1) fails.push("VB1 재현 불일치");
    }
    // [점검 4] 손절 없는 CM1S = CM1 (기본 경로 lag 1, 하루 지연 경로 lag 2)
    for (const lag of [1, 2]) {
      const ref = runS(cm1, CM1_P0, cV, null, { lag, detail: true }), never = runS(cms, { ...CM1S_P0, stop: 1 }, cV, null, { lag, detail: true }), nStop = cmsLog.length;
      let mx = 0;
      if (never.dates.length !== ref.dates.length) fails.push(`CM1S(손절 없음)와 CM1의 날짜 축이 다르다(lag ${lag})`);
      else for (let k = 0; k < never.ret.length; k++) mx = Math.max(mx, Math.abs(never.ret[k] - ref.ret[k]));
      console.log(`[점검 4] ${lag === 1 ? "기본 경로(lag 1)" : "하루 지연(lag 2)"}: 손절 없는 CM1S ↔ CM1 일수익률 최대 차이 ${mx.toExponential(2)}%p, 손절 발동 ${nStop}건, 진입 ${never.entryCs.length} vs ${ref.entryCs.length}건, 닫힌 거래 ${never.trades.length} vs ${ref.trades.length}건, 보유일 1일 거래 ${never.trades.filter((x) => x.exitC - x.entryC <= 1).length} vs ${ref.trades.filter((x) => x.exitC - x.entryC <= 1).length}건, 체결 있는 날 ${never.turn.length} vs ${ref.turn.length}일`);
      if (!(mx < 1e-9)) fails.push(`손절 없는 CM1S ≠ CM1 (lag ${lag}, 최대 차이 ${mx})`);
      if (nStop) fails.push(`손절 100%인데 발동 ${nStop}건 (lag ${lag})`);
    }
    // [점검 5] 후보 집합·PBR 순위·RM1 순위 독립 재계산(전 종목 직접 훑기, 월말 20개)
    {
      const mes = monthEndIdx.filter((x) => x >= cV), picks = Array.from({ length: 20 }, (_, k) => mes[Math.floor((k * (mes.length - 1)) / 19)]);
      const brRm = (s: S, c: number, P: RmP): number => {
        const xs: number[] = [], ys: number[] = [];
        if (c - P.start >= 1) for (let k = c - P.start; k <= c - P.skip; k++) {
          const jd = bsExact(s, k), jp = bsExact(s, k - 1), x = bRetBrute(k);
          if (jd < 0 || jp < 0 || !Number.isFinite(x)) continue;
          xs.push(x); ys.push(s.close[jd] / s.close[jp] - 1);
        }
        const n = xs.length;
        if (n < P.minValid) return Number.NaN;
        const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
        let sxx = 0, sxy = 0;
        for (let i = 0; i < n; i++) { sxx += (xs[i] - mx) ** 2; sxy += (xs[i] - mx) * (ys[i] - my); }
        if (!(sxx > 0)) return Number.NaN;
        const beta = sxy / sxx, alpha = my - beta * mx;
        let sse = 0, sumRes = 0;
        for (let i = 0; i < n; i++) { const e = ys[i] - alpha - beta * xs[i]; sse += e * e; sumRes += ys[i] - beta * xs[i]; }
        const sd = Math.sqrt(sse / (n - 1));
        return sd > 0 ? sumRes / (sd * Math.sqrt(n)) : Number.NaN;
      };
      let nOkAll = 0, nSetBad = 0, nRankBad = 0, nTopBad = 0, minC = 1e9, maxC = 0, sumC = 0, nLt = 0;
      let nCandChk = 0, nDupDiff = 0;
      const dupEx: string[] = [];
      const rows: string[] = [];
      for (const c of picks) {
        const d = CAL[c], el = bruteBs(c, B5_BS_P0).map((x) => x.code), br: { code: string; pbr: number; sc: number }[] = [];
        let nPbr = 0, nRm = 0;
        for (const code of el) {
          const s = h.byCode.get(code) as S, i = bsExact(s, c);
          if (i < 0) continue;
          // 접수일 < 신호일 중 가장 늦은 접수일, 같은 접수일이면 연결 우선, 접수일·구분이 같은 중복 행은 자료 파일 순서상 마지막 행(VB1 모듈 latestEq와 같은 규칙; 첫 실행의 독립 계산은 이 마지막 규칙이 없어 불일치했다)
          let best: EqRec | undefined;
          for (const e of eqBy.get(code) ?? []) if (e.rcept < d && (!best || e.rcept > best.rcept || (e.rcept === best.rcept && Number(e.cfs) >= Number(best.cfs)))) best = e;
          if (best) { const dp = (eqBy.get(code) ?? []).filter((e) => e.rcept === best?.rcept && e.cfs === best?.cfs && e.eq !== best?.eq); nCandChk++; if (dp.length) { nDupDiff++; if (dupEx.length < 6) dupEx.push(`${code} 접수일 ${best.rcept} ${best.cfs ? "연결" : "별도"} 선택 ${best.eq} · 같은 접수일·구분 다른 자본값 ${dp.map((x) => x.eq).join("/")}`); } }
          const pbr = !best ? Number.NaN : dayDiffV(best.rcept, d) > CM1_P0.maxAge || !(best.eq > 0) ? Number.NaN : (s.mcapRow[i] * 1e8) / best.eq;
          if (Number.isFinite(pbr)) nPbr++;
          const sc = brRm(s, c, CM1_P0.rm);
          if (Number.isFinite(sc)) nRm++;
          if (Number.isFinite(pbr) && Number.isFinite(sc)) br.push({ code, pbr, sc });
        }
        const bP = [...br].sort((a, b) => a.pbr - b.pbr || (a.code < b.code ? -1 : 1)).map((x, k) => [x.code, k + 1] as [string, number]), bM = [...br].sort((a, b) => b.sc - a.sc || (a.code < b.code ? -1 : 1)).map((x, k) => [x.code, k + 1] as [string, number]);
        const mP = new Map(bP), mM = new Map(bM);
        const bAvg = br.map((x) => ({ code: x.code, rP: mP.get(x.code) as number, rM: mM.get(x.code) as number, avg: ((mP.get(x.code) as number) + (mM.get(x.code) as number)) / 2 })).sort((a, b) => a.avg - b.avg || a.rP - b.rP || (a.code < b.code ? -1 : 1));
        const md = cmRows(c);
        const setOk = md.length === bAvg.length && new Set(md.map((x) => x.code)).size === new Set(bAvg.map((x) => x.code)).size && md.every((x) => mP.has(x.code));
        const rankOk = md.length === bAvg.length && md.every((x, k) => x.rP === bAvg[k].rP && x.rM === bAvg[k].rM && x.code === bAvg[k].code && Math.abs(x.avg - bAvg[k].avg) < 1e-12);
        const topOk = md.slice(0, 30).map((x) => x.code).join() === bAvg.slice(0, 30).map((x) => x.code).join();
        if (!rankOk) {
          // 진단 출력(성과 아님): 어느 순위가 어떻게 다른지
          const bSc = new Map(br.map((x) => [x.code, x.sc] as [string, number])), bPb = new Map(br.map((x) => [x.code, x.pbr] as [string, number]));
          const rPbad = md.filter((x) => mP.get(x.code) !== x.rP).length, rMbad = md.filter((x) => mM.get(x.code) !== x.rM).length, ordBad = md.filter((x, k) => x.code !== bAvg[k]?.code).length;
          let dSc = 0, dPb = 0;
          for (const x of md) { dSc = Math.max(dSc, Math.abs(x.sc - (bSc.get(x.code) as number))); dPb = Math.max(dPb, Math.abs(x.pbr - (bPb.get(x.code) as number)) / Math.abs(x.pbr)); }
          const firstBad = md.map((x, k) => ({ x, k })).filter(({ x, k }) => x.code !== bAvg[k]?.code || x.rP !== bAvg[k]?.rP || x.rM !== bAvg[k]?.rM).slice(0, 3);
          console.log(`  [진단] ${d}: PBR 순위 다른 종목 ${rPbad}개 · 모멘텀 순위 다른 종목 ${rMbad}개 · 평균 순위 순서 다른 위치 ${ordBad}개 | 점수 최대 차이 ${dSc.toExponential(2)} · PBR 최대 상대 차이 ${dPb.toExponential(2)} | 처음 다른 위치 ${firstBad.map(({ x, k }) => `#${k + 1} 모듈 ${x.code}(${x.rP}·${x.rM}·${x.avg}) vs 독립 ${bAvg[k]?.code}(${bAvg[k]?.rP}·${bAvg[k]?.rM}·${bAvg[k]?.avg})`).join(" ; ")}`);
        }
        if (!setOk) nSetBad++;
        if (!rankOk) nRankBad++;
        if (!topOk) nTopBad++;
        if (setOk && rankOk && topOk) nOkAll++;
        minC = Math.min(minC, md.length); maxC = Math.max(maxC, md.length); sumC += md.length; if (md.length < CM1_P0.n) nLt++;
        rows.push(`${d} 적격 ${el.length} → PBR 있음 ${nPbr} → 모멘텀 점수 있음 ${nRm} → 후보 ${bAvg.length}(모듈 ${md.length}) | 상위 3 ${md.slice(0, 3).map((x) => `${label(x.code)}(${x.rP}·${x.rM})`).join(", ")}`);
      }
      console.log(`[점검 5] 후보 집합·PBR 순위·RM1 순위·평균 순위 상위 30 독립 재계산(전 종목 직접 훑기) 월말 ${picks.length}개: 전부 일치 ${nOkAll}개 | 후보 집합 불일치 ${nSetBad} · 순위 불일치 ${nRankBad} · 상위 30 불일치 ${nTopBad}\n${rows.map((x) => `  ${x}`).join("\n")}`);
      console.log(`[점검 5] 참고: 독립 재계산 대상 적격 종목-월 ${nCandChk}건 중 접수일·구분이 같은데 자본값이 다른 중복 행이 있는 경우 ${nDupDiff}건(VB1과 같은 규칙: 자료 파일 순서상 마지막 행 사용)${dupEx.length ? ` | 예: ${dupEx.join(" ; ")}` : ""}`);
      if (nOkAll !== picks.length) fails.push(`독립 재계산 불일치(집합 ${nSetBad}·순위 ${nRankBad}·상위 30 ${nTopBad})`);
      const all = mes.map((c) => cmRows(c).length);
      console.log(`[점검 5] 후보 집합 크기(월말 ${mes.length}개 전체): 최소 ${Math.min(...all)} · 평균 ${f2(avg(all))} · 최대 ${Math.max(...all)} | 30개 미만 월 ${all.filter((x) => x < CM1_P0.n).length}개 | 첫 신호일 후보 ${all[0]}개`);
      if (all[0] < CM1_P0.n) fails.push(`첫 신호일 후보 ${all[0]} < ${CM1_P0.n}`);
      if (all.some((x) => x < CM1_P0.n)) fails.push(`후보 30개 미만 월 ${all.filter((x) => x < CM1_P0.n).length}개`);
    }
    // [점검 6] 구조·손절 독립 재계산
    {
      const run = runS(cms, CM1S_P0, cV, null, { lag: 1, detail: true }), log = [...cmsLog], base = runS(cm1, CM1_P0, cV, null, { lag: 1, detail: true });
      const hmax = Math.max(...run.nPos.map((x, k) => x - (run.nDefer[k] ?? 0))), hmaxB = Math.max(...base.nPos.map((x, k) => x - (base.nDefer[k] ?? 0)));
      console.log(`[점검 6] 보유 종목 수 최대(순연 제외): CM1 ${hmaxB} · CM1S ${hmax} (목표 ${CM1_P0.n}) | 첫 체결일 CM1S ${CAL[run.entryCs[0]]} / CM1 ${CAL[base.entryCs[0]]} (신호일 다음 거래일 ${CAL[cV + 1]}) | 진입 CM1 ${base.entryCs.length}건 · CM1S ${run.entryCs.length}건 | 손절 발동 ${log.length}건`);
      if (hmax > CM1_P0.n || hmaxB > CM1_P0.n) fails.push(`보유 종목 수 초과 CM1 ${hmaxB} CM1S ${hmax}`);
      if (run.entryCs[0] !== cV + 1 || base.entryCs[0] !== cV + 1) fails.push(`첫 체결일 ${CAL[run.entryCs[0]]}·${CAL[base.entryCs[0]]} ≠ ${CAL[cV + 1]}`);
      const all = [...run.trades, ...run.open];
      let nOk = 0, nNoTrade = 0, nBad = 0;
      for (const ev of log) {
        const t = all.find((x) => x.code === ev.code && x.entryC <= ev.c && ev.c <= x.exitC);
        if (!t) { nNoTrade++; continue; }
        const s = h.byCode.get(ev.code) as S;
        let pk = Number.NEGATIVE_INFINITY, early = false;
        for (let k = t.entryC; k <= ev.c; k++) {
          const i = s.idx.get(CAL[k]);
          if (i === undefined) continue;
          pk = Math.max(pk, s.close[i]);
          if (k < ev.c && s.close[i] <= pk * (1 - CM1S_P0.stop)) early = true;
        }
        const ie = s.idx.get(CAL[ev.c]);
        if (ie !== undefined && s.close[ie] <= pk * (1 - CM1S_P0.stop) && !early) nOk++; else nBad++;
      }
      console.log(`[점검 6] 손절 조건 독립 재계산: 발동 ${log.length}건 중 일치 ${nOk}건 · 불일치 ${nBad}건 · 거래 구간을 못 찾음 ${nNoTrade}건`);
      if (nBad || nNoTrade) fails.push(`손절 독립 재계산 불일치 ${nBad}건·거래 없음 ${nNoTrade}건`);
      const stopDays = new Set(log.map((e) => e.c + 1)), idxOf = new Map(CAL.map((d, k) => [d, k] as [string, number])), meNext = new Set([...monthEndIdx].flatMap((x) => [x + 1, x + 2]));
      for (const [nm, r] of [["CM1", base], ["CM1S", run]] as [string, RebalRun][]) {
        const unexplained = r.turn.map((x) => idxOf.get(x.d) as number).filter((c) => !stopDays.has(c) && !stopDays.has(c - 1) && !meNext.has(c));
        console.log(`[점검 6] ${nm} 체결일 ${r.turn.length}일 중 월말 다음 거래일·손절 다음 거래일이 아닌 날 ${unexplained.length}일(거래정지로 밀린 체결·소멸 청산 등)`);
        if (nm === "CM1S" && unexplained.length > Math.max(5, r.turn.length * 0.03)) fails.push(`CM1S 월 중 설명되지 않는 체결 ${unexplained.length}일`);
      }
      console.log(`[점검 6] 소멸 종목 청산(CM1S): 마지막 종가 청산 ${run.trades.filter((x) => x.reason === "폐지").length}건 · 전액 손실 ${run.trades.filter((x) => x.reason === "폐지(전액 손실)").length}건(닫힌 거래 ${run.trades.length}건 중)`);
    }
    // [점검 7] 손절 수준별 발동 건수(성과 아님)
    for (const [lb, ch] of [["손절 -20%(기본)", {}], ...CM1S_NB] as [string, Partial<CmP>][]) { runS(cms, { ...CM1S_P0, ...ch }, cV, null, { lag: 1 }); console.log(`[점검 7] ${lb}: 손절 발동 ${cmsLog.length}건`); }
    console.log(`\n정보용 항목 구현 목록(시험 출력에서 이 머리표로 대조): [R3] 연도별 승패 · [R4] 승률·손익비·기대값 · [R5] 나란히 비교 표(DS6·DS13L·RM1SC·VB1·RM1) · [R6] 연 회전율·비용 · [R7] 상위 10개 거래 손익 비중 · [V1] 손절 발동 횟수와 손절 후 21거래일 수익 · [V2] 평균 현금 비중(평가 출력의 "평균 투자 비중" 줄) · [V3] 삼성전자·SK하이닉스 평균 비중(두 종목 수익 0 = cminfo + NEUTRALIZE_CODES) · [V4] VB1 MDD 구간(2018-01-29~2020-03-23) 구간 수익 · [V5] 하루 지연(C) · [V6] VB1·RM1·RM1SC 등 일간 상관 · [V7] 월 신호일 앞당김 민감도(cminfo2) · [V8] 의심 종목-일 처리 없음 비교(cminfo) · [C1] 평균 PBR·금융주 비중 · [C2] 월별 후보 집합 크기 · [V9] 누적 시험·우연 통과 기대(요약)`);
    if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.map((x) => `  - ${x}`).join("\n")}`); throw new Error("사전 점검 실패 — 시험하지 않고 중단해 보고한다"); }
    console.log(`\n복합 사전 점검 통과(CM1·CM1S 성과는 계산·출력하지 않았다; DS6·VB1·RM1 재현 줄은 환경 확인용) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "cminfo") {
    // 정보용(시험 아님): CM1·CM1S·VB1·RM1·RM1SC·DS13L·DS6·069500 기준 실행의 구간별 CAGR/MDD — 의심 종목-일 0% 처리 유무 비교 또는 두 종목(NEUTRALIZE_CODES) 수익 0 비교용.
    await loadEqTables();
    requireStart();
    const vb1 = mkVB("VB1", VB1_P0, VB1_NB), cm1 = mkCM("CM1", CM1_P0, CM1_NB), cms = mkCMS("CM1S", CM1S_P0, CM1S_NB), cV = startOf(vb1, false), Wx = windowsV(cV);
    const vb1Run = runS(vb1, VB1_P0, cV, null, { lag: 1, detail: true }), rm1Run = runS(RM1, RM1.P0, cV, null, { lag: 1, detail: true }), cm1Run = runS(cm1, CM1_P0, cV, null, { lag: 1, detail: true }), cmsRun = runS(cms, CM1S_P0, cV, null, { lag: 1, detail: true }), rmsc = rm1scOf(cV, Wx);
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [
      { nm: "VB1", run: vb1Run }, { nm: "RM1", run: rm1Run }, { nm: "CM1", run: cm1Run }, { nm: "CM1S", run: cmsRun }, { nm: "RM1SC", run: rmsc.res.run },
      { nm: "DS13L", run: d13Of("LV1", cV, Wx).base.res.run }, { nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run },
    ];
    console.log(`\n=== [V8] 정보용: ${NEUTRALIZE_ON ? `수정 수익률을 0으로 둔 종목 ${process.env.NEUTRALIZE_CODES}(069500 기준선은 그대로, DS6·DS13L 코어도 영향을 받음) · ` : ""}${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 적용(${suspectLog.length}건)` : "의심 종목-일 처리 없음"} — CAGR % / MDD % (같은 구간 ${Wx.FULL.from}~) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "cminfo2") {
    // 정보용(시험 아님, 판정 변경 없음): 월 신호일을 마지막 거래일에서 5·10거래일 앞당긴 민감도(CM1·CM1S). CM1은 손절 100%(발동 불가)의 CM1S로 계산(사전 점검에서 CM1과 일수익률까지 같음을 확인).
    await loadEqTables();
    requireStart();
    const vb1 = mkVB("VB1", VB1_P0, VB1_NB), cV = startOf(vb1, false), Wx = windowsV(cV), from = Wx.FULL.from, bRun = { dates: h.bhP.dates, ret: h.bhP.ret };
    const shifts = [0, 5, 10].map((sh) => { const def = mkCMS("CM1S", CM1S_P0, CM1S_NB, { shift: sh }); return { sh, cm1: runS(def, { ...CM1S_P0, stop: 1 }, cV, null, { lag: 1, detail: true }), cms: runS(def, CM1S_P0, cV, null, { lag: 1, detail: true }) }; });
    console.log(`\n=== [V7] 정보용 견고성 점검: 월 신호일(순위 선정·월말 손절 겹침 처리)을 마지막 거래일에서 5·10거래일 앞당김 — CAGR % / MDD % (같은 구간 ${from}~, 보정 + 0% 처리 데이터) ===`);
    for (const [lb, pick] of [["CM1", (x: (typeof shifts)[number]) => x.cm1], ["CM1S", (x: (typeof shifts)[number]) => x.cms]] as [string, (x: (typeof shifts)[number]) => { dates: string[]; ret: number[] }][]) {
      console.log(`${lb}\n| 구간 | 069500 | 기준(0일) | −5일 | −10일 |\n|---|---|---|---|---|`);
      for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${f2(h.st(bRun, w).cagr)} / ${f2(h.st(bRun, w).mdd)} | ${shifts.map((x) => `${f2(h.st(pick(x), w).cagr)} / ${f2(h.st(pick(x), w).mdd)}`).join(" | ")} |`);
      const f0 = h.st(pick(shifts[0]), Wx.FULL);
      console.log(`${lb} 연속 CAGR 차이(기준 대비 %p): ${shifts.slice(1).map((x) => `−${x.sh}일 ${sg(h.st(pick(x), Wx.FULL).cagr - f0.cagr)}(MDD ${sg(h.st(pick(x), Wx.FULL).mdd - f0.mdd)}%p)`).join(" · ")} | CAGR 차이 1.5%p 초과 ${shifts.slice(1).some((x) => Math.abs(h.st(pick(x), Wx.FULL).cagr - f0.cagr) > 1.5) ? "있음" : "없음"}`);
    }
    console.log(`\n정보용 실행 종료(시험 아님, 판정 변경 없음) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "vbspre") {
    // 저PBR 손절 사전 점검(VB1S·VB1SC 성과 미계산, 하루 지연 경로 포함): DS6 재현(위 줄), VB1·VB1C 재현, 손절 없는 VB1S = VB1(기본·지연), 손절 독립 재계산, 보유 수·첫 체결일, VB1SC 월 재조정 경로, 손절 발동 건수.
    await loadEqTables();
    requireStart();
    const fails: string[] = [];
    const vb1 = mkVB("VB1", VB1_P0, VB1_NB), vbs = mkVBS("VB1S", VB1S_P0, VB1S_NB), cV = startOf(vb1, false), cSS = startOf(vbs, false), Wd = windowsV(cV);
    console.log(`[점검 1] 데이터 표준: 가격 보정 ${PRICE_CORRECTION_ON ? "k200p17 적용" : "미적용"} · 의심 종목-일 0% 처리 ${ZERO_SUSPECT_ON ? `적용 ${suspectLog.length}건` : "미적용"} | 소멸 관례: 저PBR 시험(VB1)과 같음(vbVanishLoss), 슬리피지 신호일 K200P 구성원 ${B5_BS_SLIP_K200 * 100}%·그 밖 ${B5_BS_SLIP_OTHER * 100}%`);
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) fails.push("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요)");
    console.log(`[점검 2] 시작: V_START ${V_START}(VS_START ${VS_START}) | 첫 신호일 VB1 ${CAL[cV]} / VB1S ${CAL[cSS]} | 수익률 집계 ${Wd.FULL.from}~${h.dataEnd} | 구간 ${Wd.NW.map(([nm, w]) => `${nm} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    if (V_START !== VS_START || cV !== cSS) fails.push(`시작 불일치: V_START ${V_START} (사전등록 ${VS_START}), VB1 ${CAL[cV]} VB1S ${CAL[cSS]}`);
    // [점검 3] VB1·VB1C 재현
    const vb1Run = runS(vb1, VB1_P0, cV, null, { lag: 1, detail: true }), coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, Wd.FULL.from);
    {
      const s1 = h.st(vb1Run, Wd.FULL), c1 = h.st(combine2(coreFull, slFromRun(vb1Run), B5_CORE_W, CS_MOVE_COST).run, Wd.FULL);
      const ok1 = f2(s1.cagr) === f2(VS_REF.vb1[0]) && f2(s1.mdd) === f2(VS_REF.vb1[1]), okc = f2(c1.cagr) === f2(VS_REF.vb1c[0]) && f2(c1.mdd) === f2(VS_REF.vb1c[1]);
      console.log(`[점검 3] VB1 재현: 연속 ${f2(s1.cagr)} / ${f2(s1.mdd)} (기록 ${VS_REF.vb1.join(" / ")}) → ${ok1 ? "일치" : "불일치"} | VB1C 재현(일별 40:60): ${f2(c1.cagr)} / ${f2(c1.mdd)} (기록 ${VS_REF.vb1c.join(" / ")}) → ${okc ? "일치" : "불일치"}`);
      if (!ok1) fails.push("VB1 재현 불일치");
      if (!okc) fails.push("VB1C 재현 불일치");
    }
    // [점검 4] 손절 없는 VB1S = VB1 (기본 경로 lag 1, 하루 지연 경로 lag 2)
    for (const lag of [1, 2]) {
      const ref = lag === 1 ? vb1Run : runS(vb1, VB1_P0, cV, null, { lag, detail: true }), never = runS(vbs, { ...VB1S_P0, stop: 1 }, cV, null, { lag, detail: true }), nStop = vbsLog.length;
      let mx = 0;
      if (never.dates.length !== ref.dates.length) fails.push(`VB1S(손절 없음)와 VB1의 날짜 축이 다르다(lag ${lag})`);
      else for (let k = 0; k < never.ret.length; k++) mx = Math.max(mx, Math.abs(never.ret[k] - ref.ret[k]));
      console.log(`[점검 4] ${lag === 1 ? "기본 경로(lag 1)" : "하루 지연(lag 2)"}: 손절 없는 VB1S ↔ VB1 일수익률 최대 차이 ${mx.toExponential(2)}%p, 손절 발동 ${nStop}건, 진입 ${never.entryCs.length} vs ${ref.entryCs.length}건, 닫힌 거래 ${never.trades.length} vs ${ref.trades.length}건, 보유일 1일 거래 ${never.trades.filter((x) => x.exitC - x.entryC <= 1).length} vs ${ref.trades.filter((x) => x.exitC - x.entryC <= 1).length}건, 체결 있는 날 ${never.turn.length} vs ${ref.turn.length}일`);
      if (!(mx < 1e-9)) fails.push(`손절 없는 VB1S ≠ VB1 (lag ${lag}, 최대 차이 ${mx})`);
      if (nStop) fails.push(`손절 100%인데 발동 ${nStop}건 (lag ${lag})`);
    }
    // [점검 5] 손절 조건 독립 재계산 + 구조
    {
      const run = runS(vbs, VB1S_P0, cV, null, { lag: 1, detail: true }), log = [...vbsLog];
      const hmax = Math.max(...run.nPos.map((x, k) => x - (run.nDefer[k] ?? 0)));
      console.log(`[점검 5] VB1S: 보유 종목 수 최대(순연 제외) ${hmax} (목표 ${VB1S_P0.n}) | 첫 체결일 ${CAL[run.entryCs[0]]} (신호일 다음 거래일 ${CAL[cV + 1]}) | 진입 ${run.entryCs.length}건 | 손절 발동 ${log.length}건`);
      if (hmax > VB1S_P0.n) fails.push(`VB1S 보유 종목 수 ${hmax} > ${VB1S_P0.n}`);
      if (run.entryCs[0] !== undefined && run.entryCs[0] !== cV + 1) fails.push(`VB1S 첫 체결일 ${CAL[run.entryCs[0]]} ≠ ${CAL[cV + 1]}`);
      const all = [...run.trades, ...run.open];
      let nOk = 0, nNoTrade = 0, nBad = 0;
      for (const ev of log) {
        const t = all.find((x) => x.code === ev.code && x.entryC <= ev.c && ev.c <= x.exitC);
        if (!t) { nNoTrade++; continue; }
        const s = h.byCode.get(ev.code) as S;
        let pk = Number.NEGATIVE_INFINITY, early = false;
        for (let k = t.entryC; k <= ev.c; k++) {
          const i = s.idx.get(CAL[k]);
          if (i === undefined) continue;
          pk = Math.max(pk, s.close[i]);
          if (k < ev.c && s.close[i] <= pk * (1 - VB1S_P0.stop)) early = true;
        }
        const ie = s.idx.get(CAL[ev.c]);
        if (ie !== undefined && s.close[ie] <= pk * (1 - VB1S_P0.stop) && !early) nOk++; else nBad++;
      }
      console.log(`[점검 5] 손절 조건 독립 재계산: 발동 ${log.length}건 중 일치 ${nOk}건 · 불일치 ${nBad}건 · 거래 구간을 못 찾음 ${nNoTrade}건`);
      if (nBad || nNoTrade) fails.push(`손절 독립 재계산 불일치 ${nBad}건·거래 없음 ${nNoTrade}건`);
      const stopDays = new Set(log.map((e) => e.c + 1)), idxOf = new Map(CAL.map((d, k) => [d, k] as [string, number])), meNext = new Set([...monthEndIdx].flatMap((x) => [x + 1, x + 2]));
      const unexplained = run.turn.map((x) => idxOf.get(x.d) as number).filter((c) => !stopDays.has(c) && !stopDays.has(c - 1) && !meNext.has(c));
      console.log(`[점검 5] VB1S 체결일 ${run.turn.length}일 중 월말 다음 거래일·손절 다음 거래일이 아닌 날 ${unexplained.length}일(거래정지로 밀린 체결·소멸 청산 등)`);
      if (unexplained.length > Math.max(5, run.turn.length * 0.03)) fails.push(`VB1S 월 중 설명되지 않는 체결 ${unexplained.length}일`);
      const closed = run.trades;
      console.log(`[점검 5] VB1S 소멸 종목 청산: 마지막 종가 청산 ${closed.filter((x) => x.reason === "폐지").length}건 · 전액 손실 ${closed.filter((x) => x.reason === "폐지(전액 손실)").length}건(닫힌 거래 ${closed.length}건 중)`);
      const sat = slFromRun(run);
      if (coreFull.dates.length !== sat.dates.length || coreFull.dates.some((x, k) => x !== sat.dates[k])) fails.push("VB1SC 날짜 축");
      else console.log(`[점검 5] VB1SC 날짜 축: 코어 ${coreFull.dates[0]}~${coreFull.dates[coreFull.dates.length - 1]}(${coreFull.dates.length}일) = 위성 일치`);
      const a = combineN([coreFull, sat], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, null).run.ret, b = combine2(coreFull, sat, B5_CORE_W, CS_MOVE_COST).run.ret;
      let mxd = 0;
      for (let k = 0; k < a.length; k++) mxd = Math.max(mxd, Math.abs(a[k] - b[k]));
      const sig = [...new Set(monthEndIdx.filter((c) => c > cV).map((c) => CAL[c]))];
      console.log(`[점검 5] 월 리밸런스 경로: combineN(매일) ↔ combine2 일수익률 최대 차이 ${mxd.toExponential(2)}%p | 월 재조정 신호일 ${sig.length}개(${sig[0]}~${sig[sig.length - 1]})`);
      if (!(mxd < 1e-9)) fails.push(`combineN(매일) ≠ combine2 (최대 차이 ${mxd})`);
    }
    // [점검 6] 손절 수준별 발동 건수(성과 아님)
    for (const [lb, ch] of [["손절 -20%(기본)", {}], ...VB1S_NB] as [string, Partial<VbsP>][]) { runS(vbs, { ...VB1S_P0, ...ch }, cV, null, { lag: 1 }); console.log(`[점검 6] ${lb}: 손절 발동 ${vbsLog.length}건`); }
    console.log(`\n정보용 항목 구현 목록(시험 출력에서 이 머리표로 대조): [R3] 연도별 승패 · [R4] 승률·손익비·기대값 · [R5] 나란히 비교 표(DS6·DS13L·VB1·VB1C·RM1SC) · [R6] 연 회전율·비용 · [R7] 상위 10개 거래 손익 비중 · [V1] 손절 발동 횟수와 손절 후 21거래일 수익 · [V2] 평균 현금 비중(평가 출력의 "평균 투자 비중" 줄) · [V3] 삼성전자·SK하이닉스 평균 비중(두 종목 수익 0 = vbsinfo + NEUTRALIZE_CODES) · [V4] VB1 MDD 구간(2018-01-29~2020-03-23) 구간 수익 · [V5] 하루 지연(C) · [V6] RM1SC·DS13L 등 일간 상관 · [V7] 월 신호일 앞당김 민감도(vbsinfo2) · [V8] 의심 종목-일 처리 없음 비교(vbsinfo) · [V9] 누적 시험·우연 통과 기대(요약)`);
    if (fails.length) { console.log(`\n사전 점검 실패 ${fails.length}건:\n${fails.map((x) => `  - ${x}`).join("\n")}`); throw new Error("사전 점검 실패 — 시험하지 않고 중단해 보고한다"); }
    console.log(`\n저PBR 손절 사전 점검 통과(VB1S·VB1SC 성과는 계산·출력하지 않았다; DS6·VB1·VB1C 재현 줄은 환경 확인용) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "vbsinfo") {
    // 정보용(시험 아님): VB1S·VB1SC·VB1·VB1C·RM1SC·DS13L 기준 실행의 구간별 CAGR/MDD — 의심 종목-일 0% 처리 유무 비교 또는 두 종목(NEUTRALIZE_CODES) 수익 0 비교용.
    await loadEqTables();
    requireStart();
    const vb1 = mkVB("VB1", VB1_P0, VB1_NB), cV = startOf(vb1, false), Wx = windowsV(cV), coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, Wx.FULL.from);
    const vb1Run = runS(vb1, VB1_P0, cV, null, { lag: 1, detail: true }), vbsc = vbscOf(cV, Wx), rmsc = rm1scOf(cV, Wx);
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [
      { nm: "VB1", run: vb1Run }, { nm: "VB1C", run: combine2(coreFull, slFromRun(vb1Run), B5_CORE_W, CS_MOVE_COST).run }, { nm: "VB1S", run: vbsc.sat }, { nm: "VB1SC", run: vbsc.res.run }, { nm: "RM1SC", run: rmsc.res.run },
      { nm: "DS13L", run: d13Of("LV1", cV, Wx).base.res.run }, { nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run },
    ];
    console.log(`\n=== [V8] 정보용: ${NEUTRALIZE_ON ? `수정 수익률을 0으로 둔 종목 ${process.env.NEUTRALIZE_CODES}(069500 기준선은 그대로, DS6·DS13L 코어도 영향을 받음) · ` : ""}${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 적용(${suspectLog.length}건)` : "의심 종목-일 처리 없음"} — CAGR % / MDD % (같은 구간 ${Wx.FULL.from}~) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "vbsinfo2") {
    // 정보용(시험 아님, 판정 변경 없음): 월 신호일을 마지막 거래일에서 5·10거래일 앞당긴 민감도(VB1S·VB1SC). 첫 신호일·코어(일별 규칙)·손절(일별 규칙)은 그대로.
    await loadEqTables();
    requireStart();
    const vb1 = mkVB("VB1", VB1_P0, VB1_NB), cV = startOf(vb1, false), Wx = windowsV(cV), from = Wx.FULL.from, bRun = { dates: h.bhP.dates, ret: h.bhP.ret };
    const shifts = [0, 5, 10].map((sh) => ({ sh, x: vbscOf(cV, Wx, { shift: sh }) }));
    console.log(`\n=== [V7] 정보용 견고성 점검: 월 신호일(VB1 신호·월말 손절 겹침 처리·하위 계좌 간 재조정 신호)을 마지막 거래일에서 5·10거래일 앞당김 — CAGR % / MDD % (같은 구간 ${from}~, 보정 + 0% 처리 데이터) ===`);
    for (const [lb, pick] of [["VB1SC", (x: (typeof shifts)[number]["x"]) => x.res.run], ["VB1S(위성 단독)", (x: (typeof shifts)[number]["x"]) => x.sat]] as [string, (x: (typeof shifts)[number]["x"]) => { dates: string[]; ret: number[] }][]) {
      console.log(`${lb}\n| 구간 | 069500 | 기준(0일) | −5일 | −10일 |\n|---|---|---|---|---|`);
      for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${f2(h.st(bRun, w).cagr)} / ${f2(h.st(bRun, w).mdd)} | ${shifts.map((x) => `${f2(h.st(pick(x.x), w).cagr)} / ${f2(h.st(pick(x.x), w).mdd)}`).join(" | ")} |`);
      const f0 = h.st(pick(shifts[0].x), Wx.FULL);
      console.log(`${lb} 연속 CAGR 차이(기준 대비 %p): ${shifts.slice(1).map((x) => `−${x.sh}일 ${sg(h.st(pick(x.x), Wx.FULL).cagr - f0.cagr)}(MDD ${sg(h.st(pick(x.x), Wx.FULL).mdd - f0.mdd)}%p)`).join(" · ")} | CAGR 차이 1.5%p 초과 ${shifts.slice(1).some((x) => Math.abs(h.st(pick(x.x), Wx.FULL).cagr - f0.cagr) > 1.5) ? "있음" : "없음"}`);
    }
    console.log(`\n정보용 실행 종료(시험 아님, 판정 변경 없음) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "v3info") {
    // 정보용(시험 아님, 시험 번호·게이트 없음): VL1·VL1C·VB1·VB1C·DS13L 기준 실행의 구간별 CAGR/MDD — 데이터 처리(810건 0% 처리 유무) 비교용.
    await loadEqTables();
    requireStart();
    if (V_START !== V2_START) throw new Error(`V_START=${V_START}이 사전등록 시작일 ${V2_START}과 다르다 — 중단`);
    const vl1 = mkVL("VL1", VL1_P0, VL1_NB), vb1 = mkVB("VB1", VB1_P0, VB1_NB), cV = startOf(vl1, false), Wx = windowsV(cV);
    const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, Wx.FULL.from);
    const vlRun = runS(vl1, VL1_P0, cV, null, { lag: 1, detail: true }), vbRun = runS(vb1, VB1_P0, cV, null, { lag: 1, detail: true });
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [
      { nm: "VL1", run: vlRun }, { nm: "VL1C", run: combine2(coreFull, slFromRun(vlRun), B5_CORE_W, CS_MOVE_COST).run },
      { nm: "VB1", run: vbRun }, { nm: "VB1C", run: combine2(coreFull, slFromRun(vbRun), B5_CORE_W, CS_MOVE_COST).run },
      { nm: "DS13L", run: d13Of("LV1", cV, Wx).base.res.run }, { nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run },
    ];
    console.log(`\n=== [J7] 정보용: ${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 적용(${suspectLog.length}건)` : "의심 종목-일 처리 없음"} — CAGR % / MDD % (같은 구간 ${Wx.FULL.from}~) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n정보용 실행 종료(시험 아님) | ${storageLine()} | 외부 요청 0 | DART 호출 0 | 연구 DB 쓰기 0`);
    return;
  }
  if (MODE === "ds13rob") {
    // 정보용 견고성 점검(시험 번호·게이트 없음, 판정에 쓰지 않음): 월 신호일(RM1·MV1 신호, 하위 계좌 간 재조정 신호)을 마지막 거래일에서 5·10거래일 앞당긴다. 코어·LV1은 월 신호가 아닌 일별 규칙이라 그대로. 첫 신호일(2011-01-31)은 같게 둬 평가 구간을 맞춘다.
    const cS13 = startOf(RM1, false), W13 = windowsFor(cS13), from13 = W13.FULL.from;
    const SHIFTS = [0, 5, 10];
    const res: { id: string; shift: number; run: { dates: string[]; ret: number[] } }[] = [];
    for (const [id, kind] of [["DS13L", "LV1"], ["DS13M", "MV1"]] as const) for (const sh of SHIFTS) res.push({ id, shift: sh, run: d13Of(kind, cS13, W13, sh).base.res.run });
    console.log(`\n=== 정보용 견고성 점검: 월 신호일 앞당김(마지막 거래일 − N거래일) — CAGR % / MDD % (같은 구간 ${from13}~, 보정 적용 데이터) ===`);
    console.log(`| 구간 | 069500 | ${res.map((r) => `${r.id} −${r.shift}일`).join(" | ")} |\n|---|---|${res.map(() => "---").join("|")}|`);
    for (const [nm, w] of W13.ALL) console.log(`| ${nm} | ${cell({ dates: h.bhP.dates, ret: h.bhP.ret }, w)} | ${res.map((r) => cell(r.run, w)).join(" | ")} |`);
    const fullOf = (r: { run: { dates: string[]; ret: number[] } }): { cagr: number; mdd: number } => h.st(r.run, W13.FULL);
    console.log(`\n| 전략 | 앞당김 | 연속 CAGR | MDD | CAGR − 기준(0일) %p | MDD − 기준 %p | CAGR 차이 1.5%p 초과 |\n|---|---|---|---|---|---|---|`);
    for (const r of res) { const b0 = fullOf(res.find((x) => x.id === r.id && x.shift === 0) as (typeof res)[number]), f = fullOf(r), dc = f.cagr - b0.cagr, dm = f.mdd - b0.mdd; console.log(`| ${r.id} | −${r.shift}일 | ${f2(f.cagr)} | ${f2(f.mdd)} | ${sg(dc)} | ${sg(dm)} | ${Math.abs(dc) > 1.5 ? "예" : "아니오"} |`); }
    const big = res.filter((r) => r.shift > 0).some((r) => Math.abs(fullOf(r).cagr - fullOf(res.find((x) => x.id === r.id && x.shift === 0) as (typeof res)[number]).cagr) > 1.5);
    console.log(`\n견고성 점검 요약: 연속 CAGR 차이가 1.5%p를 넘는 경우 ${big ? "있음(위 표 참고)" : "없음"} | 시험 아님, 시험 번호 쓰지 않음, 판정 불사용 | ${storageLine()} | Supabase 쓴 행 0 | Storage 쓰기 0 | 외부 요청 0 | DART 호출 0 | 소요 ${((Date.now() - T0) / 60000).toFixed(1)}분`);
    return;
  }
  if (MODE === "ds13ex") {
    // 정보용: 환경 변수 NEUTRALIZE_CODES(삼성전자·SK하이닉스)의 수정 수익률을 0으로 둔 별도 실행(시험 아님, 시험 번호·게이트 없음).
    if (!NEUTRALIZE_ON) throw new Error("ds13ex는 NEUTRALIZE_CODES가 있어야 한다");
    const cS13 = startOf(RM1, false), W13 = windowsFor(cS13), from13 = W13.FULL.from;
    const cF = <P,>(def: Strat<P>): SimRun => combine2(sliceSl(coreOf(2, undefined, 1, {}).sl, from13), slFromRun(runS(def, def.P0, cS13, null, { lag: 1, detail: true })), B5_CORE_W, CS_MOVE_COST).run;
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "RM1C", run: cF(RM1) }, { nm: "MV1C", run: cF(MV1) }, { nm: "DS13M", run: d13Of("MV1", cS13, W13).base.res.run }, { nm: "DS13L", run: d13Of("LV1", cS13, W13).base.res.run }];
    console.log(`\n=== 정보용: 삼성전자·SK하이닉스 수익률 0 처리(${process.env.NEUTRALIZE_CODES}) 실행 — CAGR % / MDD % (같은 구간 ${from13}~) ===`);
    console.log(`| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of W13.ALL) console.log(`| ${nm} | ${rows.map((r) => cellS({ dates: r.run.dates, ret: r.run.ret, costFrac: [], nPos: [], inv: [], turn: [], wMax: [] }, w)).join(" | ")} |`);
    console.log(`\n중립화 실행 종료 | ${storageLine()} | Supabase 쓴 행 0 | Storage 쓰기 0 | 외부 요청 0 | DART 호출 0 | 소요 ${((Date.now() - T0) / 60000).toFixed(1)}분`);
    return;
  }
  if (MODE === "rtpre") {
    // RT 사전 점검(성과 미계산): 기준선 RT0 vs 069500(±RT_BASELINE_MAX_GAP_PP %p 넘으면 중단), 목표 비중표 독립 대조(모든 신호일), 체결 타이밍.
    const fails: string[] = [];
    const cT = startOf(RT1, false), WT = windowsFor(cT);
    console.log(`\n=== RT-0. 기준선 RT0: K200P 전 종목 시총 비중(상한 ${RT1_P0.cap * 100}%), 월말 신호·다음 거래일 종가 체결, 항상 100%, 정보용(시험 아님) — 첫 신호일 ${CAL[cT]}, 수익 집계 ${WT.FULL.from}~${h.dataEnd} ===`);
    const r0 = runS(RT0, RT1.P0, cT, null, { lag: 1, detail: true });
    console.log("| 구간 | 069500 | RT0 | RT0 − 069500 CAGR %p | RT0 − 069500 MDD %p |\n|---|---|---|---|---|");
    let fullGap = Number.NaN;
    for (const [nm, w] of WT.ALL) { const a = h.st(h.bhP, w), b = h.st(r0, w); if (nm.startsWith("연속")) fullGap = b.cagr - a.cagr; console.log(`| ${nm} | ${f2(a.cagr)} / ${f2(a.mdd)} | ${f2(b.cagr)} / ${f2(b.mdd)} | ${b.cagr - a.cagr >= 0 ? "+" : ""}${f2(b.cagr - a.cagr)} | ${b.mdd - a.mdd >= 0 ? "+" : ""}${f2(b.mdd - a.mdd)} |`); }
    const sF = h.st(r0, WT.FULL);
    console.log(`RT0 연속 전체: 평균 보유 종목 ${f2(sF.avgN)}, 평균 투자 비중 ${f2(sF.avgInv)}%, 연 회전율 ${f2(sF.turnover)}%, 비용 합계 ${f2(sF.cost)}%`);
    if (!(Math.abs(fullGap) <= RT_BASELINE_MAX_GAP_PP)) { console.log(`기준선 연속 CAGR 차이 ${f2(fullGap)}%p — 허용 ${RT_BASELINE_MAX_GAP_PP}%p 초과: 원인 조사 정보 출력`); fails.push(`기준선 RT0 연속 CAGR 차이 ${f2(fullGap)}%p`); }
    else console.log(`기준선 연속 CAGR 차이 ${f2(fullGap)}%p — 허용 ${RT_BASELINE_MAX_GAP_PP}%p 이내`);
    // 원인 조사용(차이가 클 때만 의미): 비용 없는 순수 가격 지수형, 삼성전자·SK하이닉스 평균 비중
    {
      const sigs = sigDays(RT0, false).filter((c) => c >= cT);
      let sam = 0, sk = 0, nn = 0, top1 = 0;
      for (const c of sigs) { const t = RT0.targets(c, new Set(), RT1.P0, 1, true); sam += t.get("005930") ?? 0; sk += t.get("000660") ?? 0; top1 += Math.max(...t.values()); nn++; }
      console.log(`RT0 신호일 평균: 삼성전자 비중 ${f2((sam / nn) * 100)}%, SK하이닉스 ${f2((sk / nn) * 100)}%, 최대 단일 비중 평균 ${f2((top1 / nn) * 100)}%, K200P 종목 수 평균 ${f2(sigs.reduce((a, c) => a + RT0.targets(c, new Set(), RT1.P0, 1, true).size, 0) / sigs.length)}`);
    }

    // 목표 비중표 독립 대조: 브루트포스 점수(bruteRm) + 선정(bruteSelect) + 정렬 기반 상한 비중(bruteCapW), 실제 보유 경로 위에서
    const bruteCapW = (mcs: number[], cap: number): number[] => {
      const n = mcs.length;
      if (cap * n < 1 - 1e-12) return mcs.map(() => 1 / n);
      const order = mcs.map((_, i) => i).sort((a, b) => mcs[b] - mcs[a]);
      for (let k = 0; k <= n; k++) {
        if (k === n) return mcs.map(() => cap);
        const restSum = order.slice(k).reduce((a, i) => a + mcs[i], 0), rest = 1 - cap * k;
        if (rest * mcs[order[k]] / restSum <= cap + 1e-15) { const w = new Array<number>(n).fill(cap); for (let q = k; q < n; q++) w[order[q]] = (rest * mcs[order[q]]) / restSum; return w; }
      }
      throw new Error("상한 비중 계산 실패");
    };
    const checkRt = (tag: string, def: Strat<RtP>, F: boolean, step: number): void => {
      const variants: [string, RtP, number][] = [["기본", def.P0, 1], ...def.nbs.map(([lb, ch]) => [lb, { ...def.P0, ...ch }, step] as [string, RtP, number])];
      for (const [lb, Pv, st2] of variants) {
        let nBad = 0, nDays = 0, nChk = 0, first = "";
        const wrap: Strat<RtP> = { ...def, targets: (c, held, Pp, m, swap) => {
          const t = def.targets(c, held, Pp, m, swap);
          if (nDays++ % st2 !== 0) return t;
          const rp = { ...B5_RM_P0, start: Pp.start, skip: Pp.skip, minValid: Pp.minValid };
          const a = rtSorted(c, Pp).map((x) => ({ code: x.code, v: x.sc })), b = bruteRm(c, rp), msg = cmpLists("순위", a, b, 1e-9);
          if (msg) { nBad++; first ||= `${CAL[c]} ${msg}`; return t; }
          const nS = b.length, sel = bruteSelect(b.map((x) => x.code), held, Math.ceil(Pp.share * nS), Math.ceil((Pp.share + Pp.keepOff) * nS));
          const rk = new Map(bruteRank(c).map((s2) => [s2.code, s2])), mcs = sel.map((code) => { const s2 = rk.get(code) as S, j = bsExact(s2, c); return s2.mcapRow[j]; });
          const w = bruteCapW(mcs, Pp.cap);
          nChk++;
          let ok = sel.length === t.size, sum = 0, mx = 0;
          for (let k = 0; k < sel.length && ok; k++) { const mv = t.get(sel[k]); if (mv === undefined || Math.abs(mv - w[k] * m) > 1e-12) ok = false; }
          for (const v of t.values()) { sum += v; mx = Math.max(mx, v); }
          if (!ok) { nBad++; first ||= `${CAL[c]} 선정 ${sel.length}개 ≠ 모듈 ${t.size}개 또는 비중 불일치`; }
          else if (Math.abs(sum - m) > 1e-9 || mx > Pp.cap * m + 1e-12) { nBad++; first ||= `${CAL[c]} 비중 합 ${sum} 또는 최대 ${mx} 위반`; }
          return t;
        } };
        runS(wrap, Pv, cT, F ? { ma: B5_MA_DAYS } : null, { lag: 1 });
        console.log(`  ${tag} ${lb}${F ? "(필터 형태)" : ""}: 신호일 ${nDays}일 중 대조 ${nChk}일, 불일치 ${nBad}건 ${nBad === 0 ? "통과" : `불일치 (${first})`}`);
        if (nBad > 0) fails.push(`${tag} ${lb}: ${first}`);
      }
    };
    console.log(`\n=== RT-1. 목표 비중표 독립 대조 (모듈 vs 브루트포스, 실제 보유 경로 위에서; 기본은 모든 신호일, 이웃은 6일마다) ===`);
    checkRt("RT1", RT1, false, 6); checkRt("RT1", RT1, true, 1000000); checkRt("RT2", RT2, false, 6);
    console.log(`\n=== RT-2. 체결 타이밍·구조 (lag 1·2) ===`);
    for (const [tag, def, F] of [["RT1", RT1, false], ["RT1", RT1, true], ["RT2", RT2, false]] as [string, Strat<RtP>, boolean][]) {
      const sd = new Set(sigDays(def, F).filter((c) => c >= cT));
      for (const lag of [1, 2]) {
        const r = runS(def, def.P0, cT, F ? { ma: B5_MA_DAYS } : null, { lag, detail: true });
        const badEntry = r.entryCs.filter((c) => !sd.has(c - lag)).length, negCost = r.costFrac.filter((x) => x < -1e-12).length, nanRet = r.ret.filter((x) => !Number.isFinite(x)).length;
        const wMaxAll = Math.max(...r.wMax.filter(Number.isFinite)), over = r.nPos.some((n, i) => n - r.nDefer[i] > Math.ceil(0.6 * 200));
        console.log(`  ${tag}${F ? "(필터)" : ""} lag ${lag}: 진입 ${r.entryCs.length}건, 보유 구간 닫힘 ${r.trades.length}건·열림 ${r.open.length}건 | 신호일 + ${lag}이 아닌 진입 ${badEntry}건 | 보유 종목 평균 ${f2(avg(r.nPos))} 최대 ${Math.max(...r.nPos)} | 단일 종목 최대 비중 ${f2(wMaxAll * 100)}% | 음수 비용 ${negCost}일, 비정상 수익률 ${nanRet}일 | 폐지 청산 ${r.trades.filter((t) => t.reason.startsWith("폐지")).length}건, 거래정지 매수 건너뜀 ${r.haltSkip}건, 청산 순연 ${r.exitDefer}건`);
        if (badEntry > 0 || negCost > 0 || nanRet > 0 || over) fails.push(`${tag} lag ${lag} 체결 타이밍`);
      }
    }
    console.log(`\nRT 사전 점검 종료: DS6 재현(위), 기준선, 목표 비중표 독립 대조, 체결 타이밍 ${fails.length === 0 ? "통과" : `— 실패 ${fails.length}건`}. RT1·RT1F·RT2 성과는 계산·출력하지 않았다 | ${storageLine()} | Supabase 쓴 행 0 | Storage 쓰기 0 | 외부 요청 0 | DART 호출 0 | 소요 ${((Date.now() - T0) / 60000).toFixed(1)}분`);
    for (const f of fails) console.log(`  실패: ${f}`);
    if (fails.length) throw new Error("RT 사전 점검 실패 — 시험을 시작하지 않고 중단해 보고한다");
    return;
  }
  if (MODE === "dq") {
    // 전 종목 가격 데이터 품질 점검(시험 아님, 시험 번호·게이트 없음, 읽기 전용, 가격 데이터만 사용).
    const dataEnd = CAL[nCal - 1];
    const evBy = new Map<string, string[]>();
    for (const [code, list] of h.adjustments) evBy.set(code, list.map((e) => e.eventDate).sort());
    const hasEv = (code: string, a: string, b: string): boolean => (evBy.get(code) ?? []).some((d) => d > a && d <= b);
    const meIdx = monthEndIdx;
    const lastMeBefore = (k: number): number => { let lo = 0, hi = meIdx.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (meIdx[m] <= k - 1) { r = meIdx[m]; lo = m + 1; } else hi = m - 1; } return r; };
    interface Ex { code: string; d: string; adjR: number; rawR: number; mcR: number; shR: number; vol: number; gap: number; ev: boolean; listing: boolean; resume: boolean; liq: boolean; cls: "가" | "나" | "다"; ex: boolean; k200: number; rec: number; recJ: number }
    const exs: Ex[] = [];
    let rowsAll = 0, daysAll = 0;
    for (const s2 of h.stocks) {
      const n = s2.dates.length, vanished = s2.last < dataEnd;
      for (let i = 1; i < n; i++) {
        rowsAll++;
        const d = s2.dates[i], pi = i - 1;
        if (!(s2.close[pi] > 0 && s2.close[i] > 0)) continue;
        daysAll++;
        const adjR = s2.close[i] / s2.close[pi] - 1, lim = d <= DQ_LIMIT_CHANGE_DATE ? DQ_LIMIT_BEFORE : DQ_LIMIT_AFTER;
        if (Math.abs(adjR) <= lim + DQ_LIMIT_TOL) continue;
        const rawR = s2.raw[i] / s2.raw[pi] - 1, gap = (h.calIdx.get(d) as number) - (h.calIdx.get(s2.dates[pi]) as number);
        const mcOk = s2.mcapRow[i] > 0 && s2.mcapRow[pi] > 0 && s2.raw[i] > 0 && s2.raw[pi] > 0;
        const mcR = mcOk ? s2.mcapRow[i] / s2.mcapRow[pi] - 1 : Number.NaN, shR = mcOk ? s2.mcapRow[i] / s2.raw[i] / (s2.mcapRow[pi] / s2.raw[pi]) : Number.NaN;
        const cls: "가" | "나" | "다" = !mcOk ? "다" : Math.abs(mcR - adjR) > DQ_MCAP_DIFF_FRAC * Math.abs(adjR) ? "가" : "나";
        const c = lastMeBefore(h.calIdx.get(d) as number), rk = c >= 0 ? rank200(c).rank.get(s2.code) : undefined;
        exs.push({ code: s2.code, d, adjR, rawR, mcR, shR, vol: s2.vol[i], gap, ev: hasEv(s2.code, s2.dates[pi], d), listing: i <= DQ_LISTING_MAX_ROW, resume: gap >= DQ_RESUME_MIN_GAP, liq: vanished && i >= n - DQ_LIQUIDATION_ROWS, cls, ex: excluded.has(s2.code), k200: rk === undefined ? -1 : rk, ...(() => { let best = Number.POSITIVE_INFINITY, bj = 0; for (let j = 1; j <= DQ_RECOVER_ROWS && i + j < n; j++) { if (!(s2.mcapRow[i + j] > 0 && s2.mcapRow[pi] > 0)) continue; const v = Math.abs(s2.mcapRow[i + j] / s2.mcapRow[pi] - 1); if (v < best) { best = v; bj = j; } } return { rec: best, recJ: bj }; })() });
      }
    }
    console.log(`\n=== Q1. 제한폭 초과 종목-일 (전 종목 ${h.stocks.length}개, 수익률 계산 가능한 종목-일 ${daysAll.toLocaleString()}개, ${CAL[0]}~${dataEnd}) ===`);
    console.log(`기준: 수정주가 일간 수익률 절댓값 > 제한폭(${DQ_LIMIT_CHANGE_DATE}까지 ±${DQ_LIMIT_BEFORE * 100}%, 이후 ±${DQ_LIMIT_AFTER * 100}%) + 허용 ${DQ_LIMIT_TOL * 100}%p. 직전 행 대비(행 없는 날 = 거래정지·미상장).`);
    const special = (e: Ex): boolean => e.listing || e.resume || e.liq;
    const tot = exs.length, spc = exs.filter(special).length;
    console.log(`초과 ${tot}건(ETF 등 제외 대상 ${exs.filter((e) => e.ex).length}건 포함): 신규상장 직후 표시 ${exs.filter((e) => e.listing).length} | 거래 재개(직전 행과 ${DQ_RESUME_MIN_GAP}거래일 이상 간격) 표시 ${exs.filter((e) => e.resume).length} | 정리매매 기간(소멸 종목 마지막 ${DQ_LIQUIDATION_ROWS}행) 표시 ${exs.filter((e) => e.liq).length} | 위 셋 중 하나 이상 ${spc}건, 아무 표시 없음 ${tot - spc}건 | 조정 이벤트 있는 날 ${exs.filter((e) => e.ev).length}건`);
    console.log("| 분류 | 전체 | 표시(상장·재개·정리매매) 아님 | 표시 아님 + 조정 이벤트 없음 | 그중 K200P 월말 순위 안(코스피 시총 상위 200) |\n|---|---|---|---|---|");
    for (const cl of ["가", "나", "다"] as const) {
      const a = exs.filter((e) => e.cls === cl), b = a.filter((e) => !special(e)), c2 = b.filter((e) => !e.ev);
      console.log(`| (${cl}) ${cl === "가" ? "주가는 제한폭을 넘게 변했는데 시총 변동이 가격 변동과 크게 어긋남 → 미조정 분할·무상증자·감자 의심" : cl === "나" ? "시총도 같이 변함 → 실제 변동·거래 재개(또는 시총이 가격 × 이전 주식 수로 계산된 경우)" : "시총 값 없음 → 판단 불가"} | ${a.length} | ${b.length} | ${c2.length} | ${c2.filter((e) => e.k200 >= 0).length} |`);
    }
    const A = exs.filter((e) => e.cls === "가");
    console.log(`\n=== Q2. 분류 (가) ${A.length}건 — 연도별 분포 ===`);
    console.log("| 연도 | (가) 전체 | (가) 표시 아님 | (가) 표시 아님 + 이벤트 없음 | (나) 전체 |\n|---|---|---|---|---|");
    for (let y = 2010; y <= 2026; y++) {
      const ys = `${y}-`, a = A.filter((e) => e.d.startsWith(ys)), b = a.filter((e) => !special(e)), c2 = b.filter((e) => !e.ev), nn = exs.filter((e) => e.cls === "나" && e.d.startsWith(ys)).length;
      console.log(`| ${y} | ${a.length} | ${b.length} | ${c2.length} | ${nn} |`);
    }
    const fmt = (e: Ex): string => `| ${label(e.code)}${e.ex ? "(제외 대상)" : ""} | ${e.d} | ${f2(e.adjR * 100)} | ${f2(e.rawR * 100)} | ${f2(e.mcR * 100)} | ${f2(e.shR)} | ${e.vol} | ${e.gap} | ${[e.ev ? "이벤트 있음" : "", e.listing ? "상장직후" : "", e.resume ? "재개" : "", e.liq ? "정리매매" : ""].filter(Boolean).join("·") || "-"} | ${e.k200 >= 0 ? `K200P ${e.k200}위` : "-"} |`;
    const head = "| 종목 | 날짜 | 수정 수익률 % | 원 종가 수익률 % | 시총 변동 % | 시총÷가격 비 | 거래량 | 직전 행 간격 | 표시 | K200P |\n|---|---|---|---|---|---|---|---|---|---|";
    const k2 = A.filter((e) => e.k200 >= 0);
    console.log(`\n=== Q3. (가) 중 K200P(월말 코스피 시총 상위 200) 해당 ${k2.length}건 ===`);
    console.log(head); for (const e of k2.sort((x, y) => (x.d < y.d ? -1 : 1))) console.log(fmt(e));
    const main = A.filter((e) => !special(e) && !e.ev && !e.ex).sort((x, y) => Math.abs(y.adjR) - Math.abs(x.adjR));
    console.log(`\n=== Q4. (가) 중 표시 아님·이벤트 없음·제외 대상 아님 ${main.length}건 (|수정 수익률| 큰 순, 상위 ${Math.min(main.length, DQ_LIST_MAX)}건) ===`);
    console.log(head); for (const e of main.slice(0, DQ_LIST_MAX)) console.log(fmt(e));
    const rest = A.filter((e) => special(e) || e.ev || e.ex);
    console.log(`\n(가) 중 표시 있음·이벤트 있음·제외 대상 ${rest.length}건 — 표시별: 상장직후 ${rest.filter((e) => e.listing).length}, 재개 ${rest.filter((e) => e.resume).length}, 정리매매 ${rest.filter((e) => e.liq).length}, 이벤트 있음 ${rest.filter((e) => e.ev).length}, 제외 대상 ${rest.filter((e) => e.ex).length}`);
    console.log(`BS1 의심 3일(동서 2012-11-28·2013-11-27, 싸이토젠 2022-09-28)의 분류: ${exs.filter((e) => (e.code === "026960" && (e.d === "2012-11-28" || e.d === "2013-11-27")) || (e.code === "217330" && e.d === "2022-09-28")).map((e) => `${label(e.code)} ${e.d} → (${e.cls}) 시총 ${f2(e.mcR * 100)}% 시총÷가격 ${f2(e.shR)}`).join(" | ")}`);

    // ---- Q6. 시총 회복형(주식 수가 뒤따라 바뀌는 형태) 보조 탐지 ----
    {
      const flagged = (e: Ex): boolean => Number.isFinite(e.rec) && e.rec <= DQ_RECOVER_TOL;
      const B = exs.filter((e) => e.cls === "나" && !special(e) && !e.ev && !e.ex);
      console.log(`\n=== Q6. 보조 탐지: 가격이 제한폭을 넘어 변한 뒤 ${DQ_RECOVER_ROWS}행 안에 시총이 직전(변동 전 행) 수준 ±${DQ_RECOVER_TOL * 100}% 안으로 돌아오는가(상장주식수가 며칠 뒤 갱신되는 분할·무상증자·감자 패턴) ===`);
      console.log(`(나) 표시 아님·이벤트 없음·제외 대상 아님 ${B.length}건 중 회복형 ${B.filter(flagged).length}건, 비회복형 ${B.length - B.filter(flagged).length}건 | K200P 해당 ${B.filter((e) => e.k200 >= 0).length}건 중 회복형 ${B.filter((e) => e.k200 >= 0 && flagged(e)).length}건`);
      console.log("| 연도 | (나) 표시 아님·이벤트 없음 | 그중 회복형 |\n|---|---|---|");
      for (let y = 2010; y <= 2026; y++) { const a = B.filter((e) => e.d.startsWith(`${y}-`)); console.log(`| ${y} | ${a.length} | ${a.filter(flagged).length} |`); }
      const fm = (e: Ex): string => `| ${label(e.code)} | ${e.d} | ${f2(e.adjR * 100)} | ${f2(e.mcR * 100)} | ${e.vol} | ${Number.isFinite(e.rec) ? `${f2(e.rec * 100)}% (${e.recJ}행 뒤)` : "-"} | ${flagged(e) ? "회복형" : "비회복형"} | ${e.k200 >= 0 ? `K200P ${e.k200}위` : "-"} |`;
      const hd = "| 종목 | 날짜 | 수정 수익률 % | 시총 변동 % | 거래량 | 시총이 직전 수준에 가장 가까워진 거리(시점) | 판정 | K200P |\n|---|---|---|---|---|---|---|---|";
      console.log("\nK200P 해당 (나) 표시 아님·이벤트 없음:"); console.log(hd); for (const e of B.filter((x) => x.k200 >= 0).sort((a, b) => (a.d < b.d ? -1 : 1))) console.log(fm(e));
      console.log("\n회복형 중 제한폭 초과 크기 상위 " + Math.min(DQ_LIST_MAX, B.filter(flagged).length) + "건:"); console.log(hd);
      for (const e of B.filter(flagged).sort((a, b) => Math.abs(b.adjR) - Math.abs(a.adjR)).slice(0, DQ_LIST_MAX)) console.log(fm(e));
      console.log("\nBS1 의심 3일: " + exs.filter((e) => (e.code === "026960" && (e.d === "2012-11-28" || e.d === "2013-11-27")) || (e.code === "217330" && e.d === "2022-09-28")).map((e) => fm(e)).join(" ||"));
    }
    // ---- Q7. K200P 해당 미조정 의심일이 과거 K200P 시험의 보유와 겹쳤는가(가늠) ----
    {
      const K = exs.filter((e) => e.cls === "나" && !special(e) && !e.ev && !e.ex && e.k200 >= 0).sort((x, y) => (x.d < y.d ? -1 : 1));
      const cRm = startOf(RM1, false), cLr = startOf(LR1, false), cMv = startOf(MV1, false);
      const runsK: { nm: string; w: number; spells: { code: string; a: number; b: number }[] }[] = [];
      const addR = (nm: string, w: number, r: { trades: { code: string; entryC: number; exitC: number }[]; open?: { code: string; entryC: number }[] }): void => { runsK.push({ nm, w, spells: [...r.trades.map((t) => ({ code: t.code, a: t.entryC, b: t.exitC })), ...(r.open ?? []).map((t) => ({ code: t.code, a: t.entryC, b: nCal }))] }); };
      addR("RM1(5%)", 0.05, runS(RM1, RM1.P0, cRm, null, { lag: 1 })); addR("LR1(5%)", 0.05, runS(LR1, LR1.P0, cLr, null, { lag: 1 })); addR("MV1(상한 5%)", 0.05, runS(MV1, MV1.P0, cMv, null, { lag: 1 }));
      addR("TS1(5%)", 0.05, runTS(B5_TS_P0, { lag: 1 })); addR("DS6 위성 LV1(10% × 위성 60% = 6%)", 0.06, b6.satX.run);
      console.log(`\n=== Q7. 미조정 의심 K200P 해당 ${K.length}건(위 (나) 표시 아님·이벤트 없음)이 묶음 5·DS6 위성 보유와 겹쳤는가 ===`);
      console.log("| 종목 | 날짜 | 수정 수익률 % | 겹친 시험(비중 가정) | 계좌 영향 추정 %p (= 비중 × 수익률) |\n|---|---|---|---|---|");
      let any = 0;
      for (const e of K) {
        const k = h.calIdx.get(e.d) as number, hit = runsK.filter((r) => r.spells.some((sp) => sp.code === e.code && sp.a < k && k <= sp.b));
        if (hit.length) any++;
        console.log(`| ${label(e.code)} | ${e.d} | ${f2(e.adjR * 100)} | ${hit.length ? hit.map((r) => r.nm).join(", ") : "겹침 없음"} | ${hit.length ? hit.map((r) => f2(r.w * e.adjR * 100)).join(" / ") : "-"} |`);
      }
      console.log(`겹친 의심일 ${any}건 / ${K.length}건. DS6 코어(K200P 시총 상위 2종목)는 의심 종목의 당시 순위가 모두 3위 밖이라 영향 없음(가장 높은 순위 ${K.map((e) => e.k200).sort((a, b) => a - b)[0]}위).`);
    }
    {
      const L = exs.filter((e) => e.cls === "나" && !special(e) && !e.ev && !e.ex);
      const mk = (e: Ex): string => membAt(e.d)?.get(e.code) ?? "?";
      const dates = new Set(L.map((e) => e.d)), dm = new Set(L.map((e) => `${e.d}|${mk(e)}`));
      const byM = new Map<string, number>(); for (const e of L) byM.set(mk(e), (byM.get(mk(e)) ?? 0) + 1);
      console.log(`\n=== Q8. 의심 ${L.length}건을 KRX 공식 등락률로 보정할 때의 호출 수 ===`);
      console.log(`시장 구분(월말 시장표 기준): ${[...byM].map(([k2, v]) => `${k2} ${v}건`).join(", ")} | 서로 다른 날짜 ${dates.size}개 | (날짜, 시장) 조합 ${dm.size}개 → 일별매매정보는 날짜·시장당 1회 호출(전 종목 응답)이므로 **최소 ${dm.size}회**(시장을 모르면 날짜당 2회 시도 시 최대 ${dates.size * 2}회). K200P 17건과 같은 날짜가 겹치는 것은 이미 호출했으므로 제외 가능.`);
    }
    // ---- Q5. 소멸 종목 처리 관례 제안 집계 ----
    console.log(`\n=== Q5. 소멸 종목 집계 (마지막 행이 데이터 끝 ${dataEnd}보다 앞인 종목) ===`);
    interface Va { code: string; last: string; lastIdx: number; close: number; halts: number; r7: number; r20: number; volRatio: number; ex: boolean; recent: boolean }
    const vas: Va[] = [];
    for (const s2 of h.stocks) {
      if (!(s2.last < dataEnd)) continue;
      const n = s2.dates.length, li = h.calIdx.get(s2.last) as number, fi = h.calIdx.get(s2.dates[0]) as number;
      let halts = 0;
      for (let k = Math.max(li - DQ_VANISH_WINDOW_DAYS + 1, fi); k <= li; k++) if (!s2.idx.has(CAL[k])) halts++;
      const back = (m: number): number => (n - 1 - m >= 0 && s2.close[n - 1 - m] > 0 ? s2.close[n - 1] / s2.close[n - 1 - m] - 1 : Number.NaN);
      let vs = 0, vc = 0;
      for (let q = Math.max(n - 61, 0); q < n - 1; q++) { vs += s2.vol[q]; vc++; }
      vas.push({ code: s2.code, last: s2.last, lastIdx: li, close: s2.raw[n - 1], halts, r7: back(DQ_ALT_LAST_ROWS), r20: back(DQ_VANISH_WINDOW_DAYS), volRatio: vc && vs > 0 ? s2.vol[n - 1] / (vs / vc) : Number.NaN, ex: excluded.has(s2.code), recent: nCal - 1 - li < DQ_RECENT_VANISH_DAYS });
    }
    const lossP = (v: Va): { halt: boolean; px: boolean } => ({ halt: v.halts >= DQ_VANISH_HALT_DAYS, px: v.close < DQ_VANISH_MIN_CLOSE });
    const cnt = (list: Va[]): { clear: number; haltOnly: number; pxOnly: number; both: number } => ({ clear: list.filter((v) => !lossP(v).halt && !lossP(v).px).length, haltOnly: list.filter((v) => lossP(v).halt && !lossP(v).px).length, pxOnly: list.filter((v) => !lossP(v).halt && lossP(v).px).length, both: list.filter((v) => lossP(v).halt && lossP(v).px).length });
    const row = (nm: string, list: Va[]): string => { const c2 = cnt(list); return `| ${nm} | ${list.length} | ${c2.clear} | ${c2.haltOnly} | ${c2.pxOnly} | ${c2.both} | ${list.length - c2.clear} |`; };
    console.log(`전체 ${vas.length}개(ETF 등 제외 대상 ${vas.filter((v) => v.ex).length}개, 최근 ${DQ_RECENT_VANISH_DAYS}거래일 안 소멸·미확정 ${vas.filter((v) => v.recent).length}개 포함). 제안 규칙: 마지막 종가로 청산하되, 소멸 직전 ${DQ_VANISH_WINDOW_DAYS}거래일 안 거래정지(행 없는 날) ${DQ_VANISH_HALT_DAYS}일 이상이거나 마지막 종가 ${DQ_VANISH_MIN_CLOSE}원 미만이면 전액 손실.`);
    console.log("| 구분 | 종목 수 | 마지막 종가 청산 | 전액 손실(정지만) | 전액 손실(종가만) | 전액 손실(둘 다) | 전액 손실 합 |\n|---|---|---|---|---|---|---|");
    console.log(row("전체", vas)); console.log(row("제외 대상(ETF 등) 뺀 나머지", vas.filter((v) => !v.ex)));
    console.log(row("그중 최근 소멸(미확정) 뺀 나머지", vas.filter((v) => !v.ex && !v.recent)));
    for (let y = 2010; y <= 2026; y++) { const l = vas.filter((v) => !v.ex && v.last.startsWith(`${y}-`)); if (l.length) console.log(row(`${y}년 소멸`, l)); }
    const med = (arr: number[]): number => { const b = arr.filter((x) => Number.isFinite(x)).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : Number.NaN; };
    const grp = (nm: string, l: Va[]): string => `| ${nm} | ${l.length} | ${f2(med(l.map((v) => v.r7)) * 100)} | ${f2(med(l.map((v) => v.r20)) * 100)} | ${f2(med(l.map((v) => v.close)))} | ${f2(med(l.map((v) => v.halts)))} | ${f2(med(l.map((v) => v.volRatio)))} |`;
    const nonEx = vas.filter((v) => !v.ex && !v.recent), clearL = nonEx.filter((v) => !lossP(v).halt && !lossP(v).px), lossL = nonEx.filter((v) => lossP(v).halt || lossP(v).px);
    const bs7 = ["004010", "004940", "192530", "000030", "005190", "002270", "003410"];
    console.log("\n가격 기반 구분 신호(중앙값): 마지막 7행 수익률 % / 마지막 20행 수익률 % / 마지막 원 종가 / 직전 20거래일 정지일수 / 마지막 날 거래량 ÷ 직전 60행 평균");
    console.log("| 집단 | 종목 수 | r7 % | r20 % | 마지막 종가 | 정지일수 | 거래량 배수 |\n|---|---|---|---|---|---|---|");
    console.log(grp("제안 규칙: 마지막 종가 청산 집단", clearL)); console.log(grp("제안 규칙: 전액 손실 집단", lossL)); console.log(grp("BS1 소멸 7건(합병·교환·이전 추정)", vas.filter((v) => bs7.includes(v.code))));
    const alt = (v: Va): boolean => (Number.isFinite(v.r7) && v.r7 <= DQ_ALT_LAST_RETURN) || (Number.isFinite(v.r20) && v.r20 <= DQ_ALT_LAST_RETURN);
    const altLoss = nonEx.filter((v) => lossP(v).halt || lossP(v).px || alt(v));
    {
      const stable = (v: Va): boolean => Number.isFinite(v.r7) && Number.isFinite(v.r20) && v.r7 >= -0.1 && v.r20 >= -0.2;
      const sub = (nm: string, l: Va[]): string => `${nm} ${l.length}개 중 가격 안정형(마지막 7행 수익률 ≥ −10% ∧ 20행 ≥ −20%) ${l.filter(stable).length}개, 마지막 종가 중앙값 ${f2(med(l.map((v) => v.close)))}, 정지일수 중앙값 ${f2(med(l.map((v) => v.halts)))}`;
      console.log("\n전액 손실 집단 세부(제외 대상·최근 소멸 뺀 나머지): " + [sub("정지만 걸림", nonEx.filter((v) => lossP(v).halt && !lossP(v).px)), sub("종가 1,000원 미만만 걸림", nonEx.filter((v) => !lossP(v).halt && lossP(v).px)), sub("둘 다 걸림", nonEx.filter((v) => lossP(v).halt && lossP(v).px))].join(" | "));
    }
    console.log(`\n대안 신호(제안만): 제안 규칙 OR 마지막 ${DQ_ALT_LAST_ROWS}행 또는 ${DQ_VANISH_WINDOW_DAYS}행 수익률 ≤ ${DQ_ALT_LAST_RETURN * 100}% → 전액 손실 ${altLoss.length}개 / 청산 ${nonEx.length - altLoss.length}개(제안 규칙 단독은 손실 ${lossL.length} / 청산 ${clearL.length}). 제안 규칙에는 안 걸리고 대안에만 걸린 종목 ${altLoss.length - lossL.length}개.`);
    console.log("BS1 소멸 7건의 제안 규칙 적용: " + vas.filter((v) => bs7.includes(v.code)).map((v) => `${label(v.code)} 마지막 종가 ${v.close} 정지일수 ${v.halts} r7 ${f2(v.r7 * 100)}% r20 ${f2(v.r20 * 100)}% → ${lossP(v).halt || lossP(v).px ? "전액 손실" : "마지막 종가 청산"}`).join(" | "));
    console.log(`\n전 종목 점검 종료 | ${storageLine()} | Supabase 쓴 행 0 | Storage 쓰기 0 | 외부 요청 0 | DART 호출 0 | 소요 ${((Date.now() - T0) / 60000).toFixed(1)}분`);
    return;
  }
  if (MODE === "bsv") {
    // BS1 데이터·구현 검증(시험 아님, 시험 번호·게이트 없음, 읽기 전용).
    const cB = startOf(BS1, false), WB = windowsFor(cB), bs = runS(BS1, BS1.P0, cB, null, { lag: 1, detail: true });
    const dataEndIdx = nCal - 1;
    console.log(`\n=== V1. 데이터 출처·기간·종목 수 ===`);
    console.log(`출처: 고정 스냅샷 연도별 가격 Parquet(2010~2026, Supabase Storage → Actions 캐시, 매니페스트 SHA-256 일치) + 적용된 조정 이벤트 ${[...h.adjustments.values()].reduce((a, l) => a + l.length, 0)}건 | 거래일 ${nCal}일 ${CAL[0]}~${CAL[dataEndIdx]} | 월말 시장 구분(KOSPI/KOSDAQ) 목록: KRX Open API 월말 스냅샷(저장본)`);
    console.log("| 연도 | 그 해 행이 있는 종목 | 마지막 월말 시장표 코스피 | 코스닥 | BS1 적격 유니버스(코스피 / 코스닥) | 그 해 마지막 행으로 사라진 종목(상장폐지 포함 소멸) |\n|---|---|---|---|---|---|");
    for (let y = 2011; y <= 2026; y++) {
      const ys = `${y}-`, endsY = monthEndIdx.filter((c) => CAL[c].startsWith(ys)), cL = endsY.length ? endsY[endsY.length - 1] : -1;
      let present = 0, gone = 0, kp = 0, kq = 0, ekp = 0, ekq = 0;
      for (const s2 of h.stocks) { if (s2.dates.some((d) => d.startsWith(ys))) present++; if (s2.last.startsWith(ys) && s2.last < CAL[dataEndIdx]) gone++; }
      if (cL >= 0) {
        const m = membAt(CAL[cL]);
        if (m) for (const [, mk] of m) { if (mk === "KOSPI") kp++; else if (mk === "KOSDAQ") kq++; }
        for (const code of bsElig(cL, BS1.P0)) { const mk = m?.get(code); if (mk === "KOSPI") ekp++; else if (mk === "KOSDAQ") ekq++; }
      }
      console.log(`| ${y} | ${present} | ${kp} | ${kq} | ${ekp + ekq}(${ekp} / ${ekq}) | ${gone} |`);
    }
    const goneAll = h.stocks.filter((s2) => s2.last < CAL[dataEndIdx]).length;
    console.log(`상장폐지·소멸 포함 여부: 마지막 행이 데이터 끝(${CAL[dataEndIdx]})보다 앞인 종목 ${goneAll}개가 데이터에 들어 있고 월말 시장표도 그 시점 구성(과거 스냅샷)이라 BS1 유니버스에 포함됨(생존 편향 없음). 코스닥 포함: 월말 시장표가 KOSDAQ인 종목 포함(위 표).`);

    console.log(`\n=== V2. 일간 수익률 산식 ===`);
    console.log(`수익률 = 조정 종가의 전일 대비 비율(수정주가: 가격 Parquet 종가에 적용된 조정 이벤트 계수를 거꾸로 곱함, 등락률 열 미사용). 행이 없는 날(거래정지·미상장) 수익률 0, 상장 전 0. 체결·평가는 조정 종가, 거래대금 조건은 원 종가 × 거래량.`);
    const evs: { code: string; eventDate: string; factor: number; adjR: number; rawR: number; i: number }[] = [];
    for (const [code, list] of h.adjustments) for (const e of list) {
      const s2 = h.byCode.get(code); if (!s2) continue;
      const i = s2.dates.findIndex((d) => d >= e.eventDate);
      if (i < 1 || !(s2.raw[i - 1] > 0)) continue;
      evs.push({ code, eventDate: e.eventDate, factor: e.factor, adjR: s2.close[i] / s2.close[i - 1] - 1, rawR: s2.raw[i] / s2.raw[i - 1] - 1, i });
    }
    evs.sort((a, b) => (a.eventDate < b.eventDate ? -1 : 1));
    const big = (t: number): number => evs.filter((e) => Math.abs(e.adjR) > t).length;
    console.log(`조정 이벤트 ${evs.length}건(종목 행이 있는 건): 이벤트 당일 수정 수익률 절댓값 > 10% ${big(0.1)}건, > 20% ${big(0.2)}건, > 30% ${big(0.3)}건.`);
    const pick5 = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => evs[Math.floor((evs.length * (k + 0.5)) / 8)]);
    const topBig = [...evs].sort((a, b) => Math.abs(b.adjR) - Math.abs(a.adjR)).slice(0, 4);
    console.log("| 표본 | 종목 | 이벤트일 | 계수 | 원 종가 전일 → 당일 | 원 종가 수익률 % | 수정 종가 수익률 % | 거래량 당일 |\n|---|---|---|---|---|---|---|---|");
    for (const [tag, list] of [["고른 8건(시기별 균등)", pick5], ["수정 수익률 절댓값 최대 4건", topBig]] as const) for (const e of list) { const s2 = h.byCode.get(e.code) as S; console.log(`| ${tag} | ${label(e.code)} | ${e.eventDate} | ${e.factor.toFixed(4)} | ${s2.raw[e.i - 1]} → ${s2.raw[e.i]} | ${f2(e.rawR * 100)} | ${f2(e.adjR * 100)} | ${s2.vol[e.i]} |`); }

    console.log(`\n=== V3. BS1 보유 중 일간 수정 수익률 ≤ −25% 또는 ≥ +25%인 날 전부 분류 ===`);
    const evByCodeDate = new Map<string, { factor: number }>();
    for (const [code, list] of h.adjustments) for (const e of list) evByCodeDate.set(`${code}|${e.eventDate}`, { factor: e.factor });
    interface Flag { code: string; d: string; adjR: number; rawR: number; vol: number; gap: number; cls: string; mcR: number; shR: number }
    const flags: Flag[] = [];
    let heldDays = 0;
    for (const t of [...bs.trades, ...bs.open]) {
      const s2 = h.byCode.get(t.code); if (!s2) continue;
      const endC = t.exitC !== undefined && Number.isFinite(t.exitC) ? Math.min(t.exitC, dataEndIdx) : dataEndIdx;
      const a = al(s2);
      for (let k = t.entryC + 1; k <= endC; k++) {
        heldDays++;
        const r = a[k - 1] > 0 && a[k] > 0 ? a[k] / a[k - 1] - 1 : 0;
        if (Math.abs(r) < 0.25) continue;
        const i = s2.idx.get(CAL[k]);
        let pi = -1;
        for (let q = k - 1; q >= 0; q--) { const j = s2.idx.get(CAL[q]); if (j !== undefined) { pi = j; break; } }
        const rawR = i !== undefined && pi >= 0 ? s2.raw[i] / s2.raw[pi] - 1 : Number.NaN;
        const prevK = pi >= 0 ? (h.calIdx.get(s2.dates[pi]) as number) : k - 1, gap = k - prevK;
        let hasEv = false;
        for (let q = prevK + 1; q <= k; q++) if (evByCodeDate.has(`${t.code}|${CAL[q]}`)) hasEv = true;
        const vol = i !== undefined ? s2.vol[i] : 0;
        const mcR = i !== undefined && pi >= 0 && s2.mcapRow[pi] > 0 ? s2.mcapRow[i] / s2.mcapRow[pi] : Number.NaN, shR = Number.isFinite(mcR) && Number.isFinite(rawR) ? mcR / (1 + rawR) : Number.NaN;
        const cls = i === undefined ? "당일 행 없음(전일 값 유지 중 → 이 날 수익률은 다음 행에 반영)" : hasEv ? "조정 이벤트 구간(수정 수익률 별도 검토)" : gap > 5 ? `긴 공백 뒤 재개(${gap}거래일 만에 행)` : Number.isFinite(shR) && Math.abs(shR - 1) > 0.2 ? "시가총액 ÷ 가격(주식 수)이 크게 변함 — 미조정 분할·증자·감자 의심" : Math.abs(rawR) > 0.3 + 1e-9 ? "가격제한폭 초과 변동인데 이벤트 없음(의심)" : vol === 0 ? "거래량 0" : "실제 가격 변동으로 보임(원 종가 변동 = 수정 종가 변동, 이벤트 없음, 거래량 > 0, 제한폭 이내)";
        flags.push({ code: t.code, d: CAL[k], adjR: r, rawR, vol, gap, cls, mcR, shR });
      }
    }
    flags.sort((x, y) => (x.d < y.d ? -1 : 1));
    const byCls = new Map<string, number>();
    for (const f of flags) byCls.set(f.cls.split("(")[0], (byCls.get(f.cls.split("(")[0]) ?? 0) + 1);
    console.log(`보유 종목-일 ${heldDays}개 중 |수정 수익률| ≥ 25%인 날 ${flags.length}개: ${[...byCls].map(([k2, v]) => `${k2} ${v}건`).join(", ") || "없음"}`);
    console.log("| 종목 | 날짜 | 수정 수익률 % | 원 종가 수익률 % | 시가총액 변동 % | 시총÷가격 비(주식 수 변화) | 거래량 | 직전 행과 간격(거래일) | 분류 |\n|---|---|---|---|---|---|---|---|---|");
    for (const f of flags.slice(0, 80)) console.log(`| ${label(f.code)} | ${f.d} | ${f2(f.adjR * 100)} | ${f2(f.rawR * 100)} | ${f2((f.mcR - 1) * 100)} | ${f2(f.shR)} | ${f.vol} | ${f.gap} | ${f.cls} |`);
    if (flags.length > 80) console.log(`… 나머지 ${flags.length - 80}건 생략(위는 날짜순 앞 80건)`);

    console.log(`\n=== V4. 소멸(폐지) 처리 ${bs.trades.filter((t) => t.reason.startsWith("폐지")).length}건 ===`);
    console.log("| 종목 | 진입(체결일) | 청산(체결일) | 마지막 행 날짜 | 마지막 원 종가 / 거래량 | 보유 구간 수익률 % | 같은 이름의 다른 코드(코드 변경·이전상장 후보) |\n|---|---|---|---|---|---|---|");
    for (const t of bs.trades.filter((x) => x.reason.startsWith("폐지"))) {
      const s2 = h.byCode.get(t.code) as S, li = s2.dates.length - 1, nm = nameOf.get(t.code);
      const same = nm ? h.stocks.filter((o2) => o2.code !== t.code && nameOf.get(o2.code) === nm).map((o2) => `${o2.code}(${o2.dates[0]}~${o2.last})`).join(", ") : "";
      console.log(`| ${label(t.code)} | ${CAL[t.entryC]} | ${CAL[t.exitC]} | ${s2.last} | ${s2.raw[li]} / ${s2.vol[li]} | ${f2((t.proceeds / t.spend - 1) * 100)} | ${same || "없음"} |`);
    }

    console.log(`\n=== V5. BS1 최대 낙폭(MDD) 구간 ===`);
    {
      const rr = bs.ret.map((x, i2) => ({ d: bs.dates[i2], r: x })).filter((x) => x.d >= WB.FULL.from);
      let v = 1, peak = 1, peakD = rr[0].d, mdd = 0, mp = rr[0].d, mt = rr[0].d;
      for (const x of rr) { v *= 1 + x.r / 100; if (v > peak) { peak = v; peakD = x.d; } const dd = 1 - v / peak; if (dd > mdd) { mdd = dd; mp = peakD; mt = x.d; } }
      console.log(`BS1 연속 전체 MDD ${f2(mdd * 100)}%: 고점일 ${mp} → 저점일 ${mt}`);
      const kospi = await getIndexPriceSeries("KOSPI", "2009-01-01", CAL[dataEndIdx]), kosdaq = await getIndexPriceSeries("KOSDAQ", "2009-01-01", CAL[dataEndIdx]);
      dbRead["beta_price_history(KOSPI)"] = kospi.length; dbRead["beta_price_history(KOSDAQ)"] = kosdaq.length;
      const chg = (ser: { tradeDate: string; closePrice: number }[], a: string, b: string): number => { const x = [...ser].reverse().find((p2) => p2.tradeDate <= a), y = [...ser].reverse().find((p2) => p2.tradeDate <= b); return x && y ? (y.closePrice / x.closePrice - 1) * 100 : Number.NaN; };
      const ew = runS(BSA_FOR_V, BS1.P0, cB, null, { lag: 1 }), ewr = ew.dates.map((d, i2) => ({ d, r: ew.ret[i2] }));
      const curveChg = (rs: { d: string; r: number }[], a: string, b: string): number => { let vv = 1; for (const x of rs) if (x.d > a && x.d <= b) vv *= 1 + x.r / 100; return (vv - 1) * 100; };
      const bh = h.bhP.dates.map((d, i2) => ({ d, r: h.bhP.ret[i2] }));
      console.log(`같은 구간(${mp}~${mt}) 등락 %: BS1 ${f2(curveChg(rr, mp, mt))} | 전 종목 동일 비중 ${f2(curveChg(ewr, mp, mt))} | 069500 ${f2(curveChg(bh, mp, mt))} | KOSPI 지수 ${f2(chg(kospi, mp, mt))} | KOSDAQ 지수 ${f2(chg(kosdaq, mp, mt))} (지수 행 수 KOSPI ${kospi.length}, KOSDAQ ${kosdaq.length})`);
    }
    console.log(`\nBS1 검증 종료 | ${storageLine()} | Supabase 쓴 행 0 | Storage 쓰기 0 | 외부 요청 0 | DART 호출 0 | 소요 ${((Date.now() - T0) / 60000).toFixed(1)}분`);
    return;
  }
  if (MODE === "info") {
    // 사전등록 정보용 보고(시험 아님, 시험 번호·게이트 없음): PF1 짝 보통주 대체 분해·보유 종목 거래대금, MV1 실현 변동성.
    const cP = startOf(PF1, false), WP = windowsFor(cP);
    const pf = runS(PF1, PF1.P0, cP, null, { lag: 1, detail: true });
    const comOf = (code: string): string => code.slice(0, 5) + "0", prefOf = (code: string): string => code.slice(0, 5) + "5";
    const PF1S: Strat<PfP> = { ...PF1, targets: (c, held, P, m) => new Map([...PF1.targets(c, new Set([...held].map(prefOf)), P, m, true)].map(([k, v]) => [comOf(k), v] as [string, number])) };
    const sw = runS(PF1S, PF1.P0, cP, null, { lag: 1, detail: true });
    console.log(`\n=== 정보용 1. PF1 우선주 대 짝 보통주 대체(같은 월말 선정·같은 비중·같은 슬리피지 ${B5_PF_SLIP * 100}%·같은 체결, 시험 아님; CAGR % / MDD %) ===`);
    console.log("| 구간 | PF1(우선주) | 같은 선정을 짝 보통주로 | 차이(우선주 − 보통주) CAGR %p |\n|---|---|---|---|");
    for (const [nm, w] of WP.ALL) { const a = h.st(pf, w), b = h.st(sw, w); console.log(`| ${nm} | ${f2(a.cagr)} / ${f2(a.mdd)} | ${f2(b.cagr)} / ${f2(b.mdd)} | ${a.cagr - b.cagr >= 0 ? "+" : ""}${f2(a.cagr - b.cagr)} |`); }
    const tvs: number[] = [];
    for (const t of [...pf.trades, ...pf.open]) { const st = h.byCode.get(t.code); if (st) tvs.push(tvAvg(st, t.entryC - 1, B5_PF_TV_DAYS)); }
    tvs.sort((x, y) => x - y);
    console.log(`PF1 보유 종목(진입 시점, 우선주 ${B5_PF_TV_DAYS}일 평균 거래대금 = 원 종가 × 거래량) ${tvs.length}건: 최솟값 ${f2(tvs[0] / 1e8)}억 원 | 하위 10% ${f2(tvs[Math.floor(tvs.length * 0.1)] / 1e8)}억 | 중앙값 ${f2(median(tvs) / 1e8)}억 | 대상 기준 ${f2(B5_PF_P0.minTv / 1e8)}억`);
    const cM = startOf(MV1, false), WM = windowsFor(cM), mv = runS(MV1, MV1.P0, cM, null, { lag: 1, detail: true });
    console.log(`\n=== 정보용 2. MV1 연 실현 변동성(일수익률 표준편차 연율화(하니스 ETF_TRADING_DAYS_PER_YEAR), %) 대 069500(같은 구간) ===`);
    console.log("| 구간 | MV1 | 069500 | MV1 / 069500 |\n|---|---|---|---|");
    for (const [nm, w] of WM.ALL) { const a = h.st(mv, w), b = h.st(h.bhP, w); console.log(`| ${nm} | ${f2(a.vol)} | ${f2(b.vol)} | ${f2(a.vol / b.vol)} |`); }
    // ---- 정보용 3. BS1 정보(시험 아님) ----
    {
      const cB = startOf(BS1, false), WB = windowsFor(cB), bs = runS(BS1, BS1.P0, cB, null, { lag: 1, detail: true });
      const BSL: Strat<BsP> = { ...BS1, vanish: "last" };
      const BSA: Strat<BsP> = { ...BS1, targets: (c, _held, P, m) => { const el = bsElig(c, P); return equalW(el, 1 / Math.max(el.length, 1), m); } };
      const bl = runS(BSL, BS1.P0, cB, null, { lag: 1 }), ba = runS(BSA, BS1.P0, cB, null, { lag: 1 });
      console.log(`\n=== 정보용 3. BS1 정보(시험 아님; 소멸 종목 처리·전 종목 동일 비중 대조) ===`);
      console.log("| 구간 | BS1(소멸 = 전액 손실) | 소멸 = 마지막 종가 청산 | 전 종목(적격) 동일 비중 월 재조정 |\n|---|---|---|---|");
      for (const [nm, w] of WB.ALL) { const a = h.st(bs, w), b = h.st(bl, w), c2 = h.st(ba, w); console.log(`| ${nm} | ${f2(a.cagr)} / ${f2(a.mdd)} | ${f2(b.cagr)} / ${f2(b.mdd)} | ${f2(c2.cagr)} / ${f2(c2.mdd)} |`); }
      const ents = [...bs.trades, ...bs.open];
      let kospi = 0, kosdaq = 0;
      const caps: number[] = [], ratios: number[] = [];
      for (const t of ents) {
        const c = t.entryC - 1, sk = h.byCode.get(t.code);
        if (!sk) continue;
        const mk = membAt(CAL[c])?.get(t.code);
        if (mk === "KOSPI") kospi++; else if (mk === "KOSDAQ") kosdaq++;
        const mc = mcapNear(sk, c);
        if (Number.isFinite(mc)) caps.push(mc);
        const tvs: number[] = [];
        for (let k = c - BS1.P0.tvMedianDays + 1; k <= c; k++) { const j = rowAt(sk, k); tvs.push(j === undefined ? 0 : sk.raw[j] * sk.vol[j]); }
        const md = medianOf(tvs);
        if (md > 0) ratios.push(1e8 / md);
      }
      caps.sort((x, y) => x - y); ratios.sort((x, y) => x - y);
      const q = (arr: number[], f: number): number => arr[Math.min(arr.length - 1, Math.floor(arr.length * f))];
      console.log(`BS1 보유 진입 ${ents.length}건: 코스피 ${kospi}건(${f2((kospi / Math.max(kospi + kosdaq, 1)) * 100)}%) / 코스닥 ${kosdaq}건(${f2((kosdaq / Math.max(kospi + kosdaq, 1)) * 100)}%) | 진입 시 시가총액 중앙값 ${f2(median(caps))}억 원(하위 10% ${f2(q(caps, 0.1))}억, 상위 10% ${f2(q(caps, 0.9))}억) | 1억 원 주문 ÷ 60일 거래대금 중앙값: 중앙값 ${f2(median(ratios) * 100)}% / 90분위 ${f2(q(ratios, 0.9) * 100)}% / 최대 ${f2(ratios[ratios.length - 1] * 100)}%`);
      const dl = ents.filter((t) => t.reason.startsWith("폐지")), allPnl = ents.reduce((a, t) => a + pnlS(t), 0), dlPnl = dl.reduce((a, t) => a + pnlS(t), 0);
      console.log(`BS1 소멸(폐지) 청산 ${dl.length}건: 계좌 대비 손익 합 ${f2(dlPnl * 100)}%p(전 거래 손익 합 ${f2(allPnl * 100)}%p, 진입 시 계좌 대비 합) | 진입 체결일 거래정지로 건너뜀 ${bs.haltSkip}건, 청산 순연 ${bs.exitDefer}건 | 평균 보유 종목 수 ${f2(h.st(bs, WB.FULL).avgN)}`);
    }
    // ---- 정보용 4. 시험한 전략들의 일수익률 상관(시험 아님) ----
    {
      const mk = (name: string, dates: string[], ret: number[]): { name: string; m: Map<string, number> } => ({ name, m: new Map(dates.map((d, i) => [d, ret[i]])) });
      const cT = startOf(RM1, false);
      const series = [
        mk("069500", h.bhP.dates, h.bhP.ret), mk("DS6", b6.res.run.dates, b6.res.run.ret),
        (() => { const r = runS(RM1, RM1.P0, cT, null, { lag: 1 }); return mk("RM1", r.dates, r.ret); })(),
        (() => { const r = runS(LR1, LR1.P0, startOf(LR1, false), null, { lag: 1 }); return mk("LR1", r.dates, r.ret); })(),
        (() => { const r = runS(PF1, PF1.P0, startOf(PF1, false), null, { lag: 1 }); return mk("PF1", r.dates, r.ret); })(),
        (() => { const r = runTS(B5_TS_P0, { lag: 1 }); return mk("TS1", r.dates, r.ret); })(),
        (() => { const r = runS(MV1, MV1.P0, startOf(MV1, false), null, { lag: 1 }); return mk("MV1", r.dates, r.ret); })(),
        (() => { const r = runS(BS1, BS1.P0, startOf(BS1, false), null, { lag: 1 }); return mk("BS1", r.dates, r.ret); })(),
      ];
      const first = series.slice(2).reduce((mx, x) => { const d = [...x.m.keys()].sort()[0]; return d > mx ? d : mx; }, "");
      const days = [...series[1].m.keys()].filter((d) => d >= first && series.every((x) => x.m.has(d))).sort();
      const corr = (a: Map<string, number>, b: Map<string, number>): number => {
        const xs = days.map((d) => a.get(d) as number), ys = days.map((d) => b.get(d) as number), n = xs.length;
        const mx = xs.reduce((u, v) => u + v, 0) / n, my = ys.reduce((u, v) => u + v, 0) / n;
        let sxy = 0, sxx = 0, syy = 0;
        for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
        return sxy / Math.sqrt(sxx * syy);
      };
      console.log(`\n=== 정보용 4. 시험한 전략(단독형)·DS6·069500 일수익률 상관계수(공통 구간 ${days[0]}~${days[days.length - 1]}, ${days.length}일, 시험 아님) ===`);
      console.log(`| | ${series.map((x) => x.name).join(" | ")} |\n|---|${series.map(() => "---").join("|")}|`);
      for (const a of series) console.log(`| ${a.name} | ${series.map((b) => f2(corr(a.m, b.m))).join(" | ")} |`);
    }
    console.log(`\n정보용 실행 종료 | ${storageLine()} | Supabase 쓴 행 0 | Storage 쓰기 0 | 외부 요청 0 | DART 호출 0 | 소요 ${((Date.now() - T0) / 60000).toFixed(1)}분`);
    return;
  }
  if (MODE === "a") {
    doS(RM1, "RM1", false, ttl("RM1", "K200P, 월말 신호, 069500 회귀 잔차 점수(√n·α/σ) 상위 20종목 5% 동일 비중, 보유는 40위 안이면 유지, 매월 5%로 재조정, 항상 100%"));
    doC(RM1, "RM1C", ttl("RM1C", "DS6 코어 40% + 위성 60% = RM1"));
    doS(RM1, "RM1F", true, ttl("RM1F", "RM1 + 월말 069500 종가 < 200일선이면 주식 비중 50%"));
  } else if (MODE === "b1") {
    doS(LR1, "LR1", false, ttl("LR1", "K200P, 분기말 신호, 최근 126일 수익률이 069500을 넘는 종목 중 장기(t−504~t−126) 수익률 최저 20종목 5% 동일 비중"));
    doS(LR1, "LR1F", true, ttl("LR1F", "LR1 + 월말 069500 종가 < 200일선이면 비중 50%(교체는 분기말만)"));
  } else if (MODE === "b2") {
    doS(PF1, "PF1", false, ttl("PF1", "보통주 대비 우선주 괴리 z(252일) 최저 10개 우선주 10% 동일 비중, 월말 신호, 슬리피지 0.2%"));
    doS(PF1, "PF1F", true, ttl("PF1F", "PF1 + 월말 069500 종가 < 200일선이면 비중 50%"));
  } else if (MODE === "b3") {
    const Wx = windowsFor(cTS), trial = tn++;
    trialNums.push(trial);
    console.log(`\n연속 평가(TS1, 시험 ${trial}): 초기 ${CAL[cTS]} 종가, 수익률 집계 ${Wx.FULL.from}~${h.dataEnd}`);
    verdicts.push(evaluate(h, Wx, mkTS("TS1", trial, Wx)));
  } else if (MODE === "b4") {
    doS(MV1, "MV1", false, ttl("MV1", "K200P 시총 상위 100, 공분산(252일, 0.5 축소) 최소분산, 종목 0~5%, 월말 신호, 항상 100%"));
    doC(MV1, "MV1C", ttl("MV1C", "DS6 코어 40% + 위성 60% = MV1"));
  } else if (MODE === "c") {
    doS(BS1, "BS1", false, ttl("BS1", "코스피+코스닥 전 종목 지루한 주식 점수(변동성·상위 3일 평균·회전율 백분위) 최저 30종목 동일 비중, 월말 신호, 소멸 종목 전액 손실"));
    doC(BS1, "BS1C", ttl("BS1C", "DS6 코어 40% + 위성 60% = BS1"));
  } else if (MODE === "rt") {
    doS(RT1, "RT1", false, ttl("RT1", "K200P(PIT) 월말 신호, 069500 회귀 잔차 모멘텀 점수 상위 50% 종목을 시총 비중(상한 30%)으로 보유, 기존 보유는 상위 60% 안이면 유지, 매월 목표 비중으로 재조정, 항상 100%"));
    doS(RT1, "RT1F", true, ttl("RT1F", "RT1 + 월말 069500 종가 < 200일선이면 주식 비중 50%"));
    doS(RT2, "RT2", false, ttl("RT2", "RT1에서 점수 상위 25%, 유지 35%"));
    // ---- RT 정보용 보고(사전등록 2절 항목 2~6) ----
    if (!IDS) {
    const cR = startOf(RT1, false), WR = windowsFor(cR);
    const base = (def: Strat<RtP>, F: boolean): RebalRun => runS(def, def.P0, cR, F ? { ma: B5_MA_DAYS } : null, { lag: 1, detail: true });
    const rt1 = base(RT1, false), rt1f = base(RT1, true), rt2 = base(RT2, false), rt0 = base(RT0, false), rm1 = runS(RM1, RM1.P0, startOf(RM1, false), null, { lag: 1 });
    console.log(`\n=== RT 정보 1. 기준선 RT0(K200P 전 종목 시총 비중, 상한 30%) 대 RT1·RT1F·RT2 (CAGR % / MDD %; 시험 아님, 같은 구간 ${WR.FULL.from}~) ===`);
    console.log("| 구간 | 069500 | RT0 | RT1 | RT1F | RT2 | RT1 − RT0 CAGR %p / MDD %p | RT1F − RT0 | RT2 − RT0 |\n|---|---|---|---|---|---|---|---|---|");
    for (const [nm, w] of WR.ALL) {
      const b = h.st(h.bhP, w), z = h.st(rt0, w), a1 = h.st(rt1, w), a2 = h.st(rt1f, w), a3 = h.st(rt2, w);
      const d = (x: { cagr: number; mdd: number }): string => `${x.cagr - z.cagr >= 0 ? "+" : ""}${f2(x.cagr - z.cagr)} / ${x.mdd - z.mdd >= 0 ? "+" : ""}${f2(x.mdd - z.mdd)}`;
      console.log(`| ${nm} | ${f2(b.cagr)} / ${f2(b.mdd)} | ${f2(z.cagr)} / ${f2(z.mdd)} | ${f2(a1.cagr)} / ${f2(a1.mdd)} | ${f2(a2.cagr)} / ${f2(a2.mdd)} | ${f2(a3.cagr)} / ${f2(a3.mdd)} | ${d(a1)} | ${d(a2)} | ${d(a3)} |`);
    }
    const pathTg = (def: Strat<RtP>, F: boolean): { c: number; t: Map<string, number> }[] => {
      const out: { c: number; t: Map<string, number> }[] = [];
      let held: ReadonlySet<string> = new Set();
      for (const c of sigDays(def, F).filter((x) => x >= cR)) { const t = def.targets(c, held, def.P0, F ? filterMult(c, B5_MA_DAYS) : 1, true); out.push({ c, t }); held = new Set(t.keys()); }
      return out;
    };
    const A = al;
    console.log(`\n=== RT 정보 2. 삼성전자·SK하이닉스: 보유에서 빠진 달(K200P에 있으나 목표에서 빠진 신호월), 그 달 구간(체결일 → 다음 체결일)의 종목 수익률 − 069500, 평균 목표 비중(신호일, 빠진 달 0 포함), 가격 손익 기여 ===`);
    console.log("| 시험 | 종목 | K200P 신호월 | 빠진 달 | 빠진 달 평균 초과(%p/월) | 빠진 달 초과 합(%p) | 빠진 달 종목 복리 % / 069500 복리 % | 평균 목표 비중 % | 보유 달 평균 비중 % | 가격 손익 기여(%p) |\n|---|---|---|---|---|---|---|---|---|---|");
    for (const [nm, def, F, run] of [["RT1", RT1, false, rt1], ["RT1F", RT1, true, rt1f], ["RT2", RT2, false, rt2]] as [string, Strat<RtP>, boolean, RebalRun][]) {
      const pt = pathTg(def, F);
      for (const code of RT_WATCH) {
        const s2 = byCode.get(code) as S, a = A(s2);
        let inK = 0, out = 0, exSum = 0, cS2 = 1, cB = 1, wSum = 0, held = 0, wHeld = 0;
        for (let j = 0; j < pt.length; j++) {
          const { c, t } = pt[j], c2 = j + 1 < pt.length ? pt[j + 1].c : nCal - 2;
          const w = t.get(code) ?? 0;
          wSum += w;
          if (w > 0) { held++; wHeld += w; }
          if (rank200(c).rank.has(code)) {
            inK++;
            if (w === 0) { out++; const e0 = c + 1, e1 = Math.min(c2 + 1, nCal - 1), st = a[e1] / a[e0] - 1, bm = bL[e1] / bL[e0] - 1; exSum += st - bm; cS2 *= 1 + st; cB *= 1 + bm; }
          }
        }
        console.log(`| ${nm} | ${label(code)} | ${inK} | ${out} | ${out ? f2((exSum / out) * 100) : "-"} | ${f2(exSum * 100)} | ${f2((cS2 - 1) * 100)} / ${f2((cB - 1) * 100)} | ${f2((wSum / pt.length) * 100)} | ${held ? f2((wHeld / held) * 100) : "-"} | ${f2(run.contrib.get(code)?.pct ?? 0)} |`);
      }
    }
    console.log(`\n=== RT 정보 3. 평균 보유 종목 수, 신호일 상위 ${RT_TOP_N_WEIGHT}종목 비중 합의 평균(목표 비중 합 대비 %) ===`);
    console.log("| 시험 | 평균 보유 종목 수(일별, 연속 전체) | 신호일 목표 종목 수 평균 | 상위 5종목 비중 합 평균 % | 신호일 최대 단일 비중 평균 % | 가격 손익 기여 상위 5종목 |\n|---|---|---|---|---|---|");
    for (const [nm, def, F, run] of [["RT0", RT0, false, rt0], ["RT1", RT1, false, rt1], ["RT1F", RT1, true, rt1f], ["RT2", RT2, false, rt2]] as [string, Strat<RtP>, boolean, RebalRun][]) {
      const pt = pathTg(def, F);
      let n = 0, top5 = 0, top1 = 0;
      for (const { t } of pt) { const v = [...t.values()].sort((x, y) => y - x), tot = v.reduce((x, y) => x + y, 0); n += v.length; top5 += v.slice(0, RT_TOP_N_WEIGHT).reduce((x, y) => x + y, 0) / tot; top1 += v[0] / tot; }
      const topC = [...run.contrib].sort((x, y) => y[1].pct - x[1].pct).slice(0, 5).map(([code, v]) => `${label(code)} ${f2(v.pct)}`).join(", ");
      console.log(`| ${nm} | ${f2(h.st(run, WR.FULL).avgN)} | ${f2(n / pt.length)} | ${f2((top5 / pt.length) * 100)} | ${f2((top1 / pt.length) * 100)} | ${topC} |`);
    }
    console.log(`\n=== RT 정보 4. 일간 수익률 상관계수(공통 구간 ${WR.FULL.from}~${h.dataEnd}, 정보용) ===`);
    {
      const mkSer = (name: string, dates: string[], ret: number[]): { name: string; m: Map<string, number> } => ({ name, m: new Map(dates.map((d, i2) => [d, ret[i2]])) });
      const ser = [mkSer("069500", h.bhP.dates, h.bhP.ret), mkSer("DS6", b6.res.run.dates, b6.res.run.ret), mkSer("RM1", rm1.dates, rm1.ret), mkSer("RT0", rt0.dates, rt0.ret), mkSer("RT1", rt1.dates, rt1.ret), mkSer("RT1F", rt1f.dates, rt1f.ret), mkSer("RT2", rt2.dates, rt2.ret)];
      const days = rt1.dates.filter((d) => d >= WR.FULL.from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = days.map((d) => x.get(d) as number), ys = days.map((d) => y.get(d) as number), n = xs.length, mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i2 = 0; i2 < n; i2++) { sxy += (xs[i2] - mx) * (ys[i2] - my); sxx += (xs[i2] - mx) ** 2; syy += (ys[i2] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      console.log(`공통 ${days.length}일`);
      console.log(`| | ${ser.map((x) => x.name).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
      for (const x of ser) console.log(`| ${x.name} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
    }
    }
  } else if (MODE === "ds13") {
    const cS13 = startOf(RM1, false), W13 = windowsFor(cS13), from13 = W13.FULL.from;
    if (startOf(MV1, false) !== cS13) throw new Error("RM1과 MV1의 첫 신호일이 다르다");
    for (const [id, kind, ttl] of [["DS13M", "MV1", "코어 40%(DS6 코어) + 모멘텀 위성 30%(RM1) + 저위험 위성 30%(MV1), 매월 하위 계좌 40/30/30 재조정"], ["DS13L", "LV1", "코어 40%(DS6 코어) + 모멘텀 위성 30%(RM1) + 저위험 위성 30%(LV1 = DS6 위성 축소), 매월 하위 계좌 40/30/30 재조정"]] as const) {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(${id}, 시험 ${trial}): 첫 신호일 ${CAL[cS13]}, 수익률 집계 ${from13}~${h.dataEnd} | 구간 ${W13.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")} | 데이터: ${PRICE_CORRECTION_ON ? "K200P 17건 보정 적용(표준)" : "보정 미적용"}`);
      verdicts.push(evaluate(h, W13, mkD13(id, trial, kind, cS13, W13, ttl)));
    }
    // 같은 보정 데이터 기준 비교표와 구간 2 상세
    const cF = <P,>(def: Strat<P>): SimRun => combine2(sliceSl(coreOf(2, undefined, 1, {}).sl, from13), slFromRun(runS(def, def.P0, cS13, null, { lag: 1, detail: true })), B5_CORE_W, CS_MOVE_COST).run;
    const rm1c = cF(RM1), mv1c = cF(MV1), ds8 = build(DS6D, { smooth: DS8_SMOOTH_WIN }).res.run, dm = (d13Handles.get("DS13M") as ReturnType<typeof d13Of>).base.res.run, dl = (d13Handles.get("DS13L") as ReturnType<typeof d13Of>).base.res.run;
    const cmpRows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS8", run: ds8 }, { nm: "RM1C", run: rm1c }, { nm: "MV1C", run: mv1c }, { nm: "DS13M", run: dm }, { nm: "DS13L", run: dl }];
    console.log(`\n=== 같은 데이터(${PRICE_CORRECTION_ON ? "보정 적용" : "보정 미적용"}) 기준 비교표 (CAGR % / MDD %; 같은 구간 ${from13}~; DS6·DS8·RM1C·MV1C는 일별 40:60 재조정, DS13은 월 1회 40/30/30) ===`);
    console.log(`| 구간 | ${cmpRows.map((r) => r.nm).join(" | ")} |\n|---|${cmpRows.map(() => "---").join("|")}|`);
    for (const [nm, w] of W13.ALL) console.log(`| ${nm} | ${cmpRows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    const fl = cmpRows.map((r) => ({ nm: r.nm, s: h.st(r.run, W13.FULL) }));
    console.log(`연 회전율 % / 비용 합계 %: ${fl.map((x) => `${x.nm} ${f2(x.s.turnover)} / ${f2(x.s.cost)}`).join(" | ")}`);
    win2Detail(["DS13M", "DS13L", "RM1C", "MV1C", "DS6", "069500"].map((nm) => ({ name: nm, run: (cmpRows.find((r) => r.nm === nm) as { run: { dates: string[]; ret: number[] } }).run })));  } else if (MODE === "vtest") {
    await loadEqTables();
    requireStart();
        console.log(`저평가 시험 설정: ${V_CASE}, 시작 월말 ${V_START}, 데이터: ${PRICE_CORRECTION_ON ? "K200P 17건 보정 적용" : "보정 미적용"} + ${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 ${suspectLog.length}건(보정 후보 A)` : "의심 종목-일 처리 없음"}`);
    const vb1 = mkVB("VB1", VB1_P0, VB1_NB), vb2 = mkVB("VB2", VB2_P0, VB2_NB);
    const ttlV = (nm: string, extra: string): string => `${nm}: ${extra}`;
    const doV = (def: Strat<VbP>, id: string, kind: "S" | "C", title: string): void => {
      const cS = startOf(def, false), Wx = windowsV(cS), trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(${id}, 시험 ${trial}): 첫 신호일 ${CAL[cS]}, 수익률 집계 ${Wx.FULL.from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
      verdicts.push(evaluate(h, Wx, kind === "S" ? mkS(def, id, trial, false, cS, Wx, title) : mkC(def, id, trial, cS, Wx, title)));
    };
    doV(vb1, "VB1", "S", ttlV("VB1", "BS1 적격 유니버스 중 PBR(시총 ÷ 자본총계) 하위 30종목 동일 비중, 기존 보유는 하위 90위 안이면 유지, 월말 신호"));
    doV(vb2, "VB2", "S", ttlV("VB2", "VB1과 같되 점수 = BS1 점수와 PBR 백분위의 1:1 평균, 하위 30종목"));
    doV(vb1, "VB1C", "C", ttlV("VB1C", "DS6 코어 40% + 위성 60% = VB1"));
    // ---- 정보용 보고 ----
    const cS1 = startOf(vb1, false), Wv = windowsV(cS1);
    console.log(`\n=== 정보용: 제외 종목-월 비율(BS1 적격 종목 중 PBR 없음; 정정 전 원본이 없어 정정된 보고서는 정정 접수일 전에 자료 없음), 자본잠식, VB1 보유 종목 평균 PBR·시장 비중 ===`);
    let nEl = 0, nNo = 0, nStale = 0, nNeg = 0, nOk = 0;
    const kp = { KOSPI: 0, KOSDAQ: 0, 기타: 0 };
    let pbrSum = 0, pbrN = 0;
    for (const { c, t } of pathTgG(vb1, cS1)) {
      const d = CAL[c], m = membAt(d);
      for (const code of bsElig(c, B5_BS_P0)) { const x = pbrAt(c, h.byCode.get(code) as S, 400); nEl++; if (x.why === "ok") nOk++; else if (x.why === "no_report") nNo++; else if (x.why === "stale") nStale++; else if (x.why === "neg") nNeg++; }
      for (const code of t.keys()) { const mk = m?.get(code); if (mk === "KOSPI") kp.KOSPI++; else if (mk === "KOSDAQ") kp.KOSDAQ++; else kp.기타++; const x = pbrAt(c, h.byCode.get(code) as S, 400); if (x.why === "ok") { pbrSum += x.pbr; pbrN++; } }
    }
    console.log(`BS1 적격 종목-월 ${nEl}개 중 PBR 있음 ${nOk}(${f2((nOk / nEl) * 100)}%) · 제외 ${nEl - nOk}(${f2(((nEl - nOk) / nEl) * 100)}%): 보고서 없음 ${nNo}(${f2((nNo / nEl) * 100)}%) · 경과 ${VB1_P0.maxAge}일 초과 ${nStale}(${f2((nStale / nEl) * 100)}%) · 자본 ≤ 0(자본잠식) ${nNeg}(${f2((nNeg / nEl) * 100)}%)`);
    console.log(`VB1 월말 목표 보유(근사: 이전 목표 = 보유) 평균 PBR ${f2(pbrSum / Math.max(pbrN, 1))} | 시장 비중 KOSPI ${f2((kp.KOSPI / Math.max(kp.KOSPI + kp.KOSDAQ + kp.기타, 1)) * 100)}% / KOSDAQ ${f2((kp.KOSDAQ / Math.max(kp.KOSPI + kp.KOSDAQ + kp.기타, 1)) * 100)}% / 기타 ${f2((kp.기타 / Math.max(kp.KOSPI + kp.KOSDAQ + kp.기타, 1)) * 100)}% | 관리종목 비율: 과거 이력 자료가 없어 계산하지 않음(사전등록 한계)`);
    const vbaDef: Strat<VbP> = { ...vb1, id: "VBA", targets: (c, _held, P, m) => { const l = vbSorted(c, P); return equalW(l, 1 / Math.max(l.length, 1), m); } };
    const vba = runS(vbaDef, VB1_P0, cS1, null, { lag: 1, detail: true });
    console.log(`\n전 종목 동일 비중(같은 유니버스: BS1 적격 ∧ PBR 있음, 월말 재조정) 대비 — CAGR % / MDD %\n| 구간 | VB1 | 전 종목 동일 비중 | VB1 − 전 종목 CAGR %p |\n|---|---|---|---|`);
    const vb1Run = verdicts.find((v) => v.id === "VB1")?.run;
    for (const [nm, w] of Wv.ALL) { const a = vb1Run ? h.st(vb1Run, w) : null, b = h.st(vba, w); console.log(`| ${nm} | ${a ? `${f2(a.cagr)} / ${f2(a.mdd)}` : "-"} | ${f2(b.cagr)} / ${f2(b.mdd)} | ${a ? sg(a.cagr - b.cagr) : "-"} |`); }
  } else if (MODE === "v2test") {
    await loadEqTables();
    requireStart();
    if (V_START !== V2_START) throw new Error(`V_START=${V_START}이 사전등록 시작일 ${V2_START}과 다르다 — 중단`);
    console.log(`저평가 후속 시험 설정: ${V_CASE}, 시작 월말 ${V_START}, 데이터: ${PRICE_CORRECTION_ON ? "K200P 17건 보정 적용" : "보정 미적용"} + ${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 ${suspectLog.length}건(보정 후보 A)` : "의심 종목-일 처리 없음"}`);
    const vb1 = mkVB("VB1", VB1_P0, VB1_NB), vb1f = mkVB1F();
    const cV = startOf(vb1, false), Wx = windowsV(cV), from = Wx.FULL.from;
    console.log(`연속 평가 공통: 첫 신호일 ${CAL[cV]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(VB1F, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkS(vb1f, "VB1F", trial, true, cV, Wx, "VB1F: VB1 + 시장 필터(월말 신호일 069500 종가가 200일 단순이동평균 미만이면 주식 비중 50%, 이상이면 100%), 이웃 이동평균 150·250일")));
    }
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(DS14, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkD14("DS14", trial, cV, Wx, "DS14: 코어 40%(DS6 코어) + 모멘텀 위성 30%(RM1) + 가치 위성 30%(VB1), 매월 하위 계좌 40/30/30 재조정")));
    }
    // ---- 나란히 비교 [R5] ----
    const vb1Run = runS(vb1, VB1_P0, cV, null, { lag: 1, detail: true }), rm1Run = runS(RM1, RM1.P0, cV, null, { lag: 1, detail: true });
    const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, from);
    const rm1c = combine2(coreFull, slFromRun(rm1Run), B5_CORE_W, CS_MOVE_COST).run, vb1c = combine2(coreFull, slFromRun(vb1Run), B5_CORE_W, CS_MOVE_COST).run;
    const d13l = d13Of("LV1", cV, Wx).base.res.run, d13m = d13Of("MV1", cV, Wx).base.res.run;
    const vbfRun = verdicts.find((v) => v.id === "VB1F")?.run as SimRun, ds14Run = verdicts.find((v) => v.id === "DS14")?.run as SimRun;
    const cmpRows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13l }, { nm: "DS13M", run: d13m }, { nm: "VB1", run: vb1Run }, { nm: "VB1C", run: vb1c }, { nm: "RM1C", run: rm1c }, { nm: "VB1F", run: vbfRun }, { nm: "DS14", run: ds14Run }];
    console.log(`\n=== [R5] 같은 데이터(${PRICE_CORRECTION_ON ? "보정 적용" : "보정 미적용"} + ${ZERO_SUSPECT_ON ? "의심 종목-일 0% 처리" : "처리 없음"}) 기준 나란히 비교 (CAGR % / MDD %; 같은 구간 ${from}~; DS6·VB1C·RM1C는 일별 40:60 재조정, DS13L·DS14는 월 1회 40/30/30) ===`);
    console.log(`| 구간 | ${cmpRows.map((r) => r.nm).join(" | ")} |\n|---|${cmpRows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${cmpRows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    const fl = cmpRows.map((r) => ({ nm: r.nm, s: h.st(r.run, Wx.FULL) }));
    console.log(`연 회전율 % / 비용 합계 %(연속): ${fl.map((x) => `${x.nm} ${f2(x.s.turnover)} / ${f2(x.s.cost)}`).join(" | ")}`);
    // ---- [R3] 연도별 DS13L 대비 ----
    const bh = BH_FROM(from);
    for (const [nm, run] of [["VB1F", vbfRun], ["DS14", ds14Run]] as [string, SimRun][]) {
      console.log(`\n=== [R3] ${nm} 연도별 수익률 % (DS13L 대비; 069500·DS6 대비는 위 공통 보고) ===\n| 연도 | 069500 | DS6 | DS13L | ${nm} | ${nm} − DS13L %p |\n|---|---|---|---|---|---|`);
      const ex: number[] = [];
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const a = h.yearRet(bh, y), c6 = h.yearRet({ dates: b6.res.run.dates.filter((d) => d >= from), ret: b6.res.run.ret.filter((_, k) => b6.res.run.dates[k] >= from) }, y), cl = h.yearRet(d13l, y), cc = h.yearRet(run, y);
        ex.push(cc - cl);
        console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cl)} | ${f2(cc)} | ${sg(cc - cl)} |`);
      }
      console.log(`${nm} − DS13L 승·패 연수: 승 ${ex.filter((x) => x > 0).length} / 패 ${ex.filter((x) => x < 0).length} (평균 ${sg(avg(ex))}%p, 중앙값 ${sg(median(ex))}%p)`);
    }
    // ---- [I1] 일간 수익률 상관계수 ----
    console.log(`\n=== [I1] 일간 수익률 상관계수(공통 구간 ${from}~${h.dataEnd}, 정보용) ===`);
    {
      const mkSer = (name: string, r: { dates: string[]; ret: number[] }): { name: string; m: Map<string, number> } => ({ name, m: new Map(r.dates.map((d, i2) => [d, r.ret[i2]])) });
      const ser = [mkSer("VB1", vb1Run), mkSer("RM1", rm1Run), mkSer("DS13L", d13l), mkSer("DS14", ds14Run), mkSer("VB1F", vbfRun), mkSer("069500", { dates: h.bhP.dates, ret: h.bhP.ret })];
      const days = vb1Run.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = days.map((d) => x.get(d) as number), ys = days.map((d) => y.get(d) as number), n = xs.length, mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i2 = 0; i2 < n; i2++) { sxy += (xs[i2] - mx) * (ys[i2] - my); sxx += (xs[i2] - mx) ** 2; syy += (ys[i2] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      console.log(`공통 ${days.length}일`);
      console.log(`| | ${ser.map((x) => x.name).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
      for (const x of ser) console.log(`| ${x.name} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
    }
    // ---- [I2] VB1 MDD 구간과 지수 등락 ----
    console.log(`\n=== [I2] VB1 최대 낙폭(MDD) 구간 ===`);
    {
      const w = winStat(vb1Run, from, "9999-12-31");
      console.log(`VB1 연속 전체 MDD ${f2(w.mdd)}%: 고점일 ${w.peak} → 저점일 ${w.trough}`);
      const kospi = await getIndexPriceSeries("KOSPI", "2009-01-01", h.dataEnd), kosdaq = await getIndexPriceSeries("KOSDAQ", "2009-01-01", h.dataEnd);
      dbRead["beta_price_history(KOSPI)"] = kospi.length; dbRead["beta_price_history(KOSDAQ)"] = kosdaq.length;
      const chg = (ser: { tradeDate: string; closePrice: number }[], a: string, b: string): number => { const x = [...ser].reverse().find((p2) => p2.tradeDate <= a), y = [...ser].reverse().find((p2) => p2.tradeDate <= b); return x && y ? (y.closePrice / x.closePrice - 1) * 100 : Number.NaN; };
      const curveChg = (r: { dates: string[]; ret: number[] }, a: string, b: string): number => { let vv = 1; for (let i2 = 0; i2 < r.dates.length; i2++) if (r.dates[i2] > a && r.dates[i2] <= b) vv *= 1 + r.ret[i2] / 100; return (vv - 1) * 100; };
      console.log(`같은 구간(${w.peak}~${w.trough}) 등락 %: VB1 ${f2(curveChg(vb1Run, w.peak, w.trough))} | 069500 ${f2(curveChg({ dates: h.bhP.dates, ret: h.bhP.ret }, w.peak, w.trough))} | KOSPI 지수 ${f2(chg(kospi, w.peak, w.trough))} | KOSDAQ 지수 ${f2(chg(kosdaq, w.peak, w.trough))} | VB1F ${f2(curveChg(vbfRun, w.peak, w.trough))} | VB1C ${f2(curveChg(vb1c, w.peak, w.trough))} | DS13L ${f2(curveChg(d13l, w.peak, w.trough))} | DS14 ${f2(curveChg(ds14Run, w.peak, w.trough))} (지수 행 수 KOSPI ${kospi.length}, KOSDAQ ${kosdaq.length})`);
    }
    // ---- [I3] VB1 삼성전자·SK하이닉스 보유 ----
    console.log(`\n=== [I3] VB1 보유 종목의 삼성전자·SK하이닉스 보유 여부 ===`);
    {
      const ptV = pathTgG(vb1, cV), all = [...vb1Run.trades, ...vb1Run.open];
      for (const code of V2_WATCH) {
        const ts = all.filter((t) => t.code === code), nT = ptV.filter((x) => x.t.has(code)).length;
        console.log(`${label(code)}: 월말 목표 보유 ${nT}/${ptV.length}개 신호일 | 보유 구간 ${ts.length}건${ts.length ? `: ${ts.map((t) => `${CAL[t.entryC]}~${t.reason === "기간 끝 평가" ? "보유 중" : CAL[t.exitC]}`).slice(0, 8).join(", ")}` : " (보유한 적 없음)"} | 가격 손익 기여 ${sg(vb1Run.contrib.get(code)?.pct ?? 0)}%p`);
      }
    }
    // ---- [I4] VB1 2025~2026 손실 업종·시장 ----
    console.log(`\n=== [I4] VB1 ${V2_LOSS_FROM.slice(0, 4)}~${h.dataEnd.slice(0, 4)} 손실 분해(종목별 일 가격 손익 기여 %p의 합, 비용 제외; 업종 = KSIC 2자리, 시장 = 2025-12월말 목록 우선) ===`);
    {
      const years = [...vb1Run.contribY.keys()].filter((y) => y >= V2_LOSS_FROM.slice(0, 4)).sort();
      const byCode = new Map<string, number>();
      for (const y of years) {
        const m = vb1Run.contribY.get(y) as Map<string, number>;
        let tot = 0, pos = 0, neg = 0;
        for (const [code, v] of m) { tot += v; if (v > 0) pos += v; else neg += v; byCode.set(code, (byCode.get(code) ?? 0) + v); }
        console.log(`${y}년: 종목 가격 손익 기여 합 ${sg(tot)}%p (이익 종목 합 ${sg(pos)} / 손실 종목 합 ${sg(neg)}) | VB1 수익률 ${f2(h.yearRet(vb1Run, Number(y)))}% vs 069500 ${f2(h.yearRet(bh, Number(y)))}%`);
      }
      const marketOf = (code: string): string => { for (const d of ["2025-12-31", "2025-06-30", "2024-12-31", "2023-12-31"]) { const v = membAt(d)?.get(code); if (v) return v; } return "?"; };
      const indOfC = (code: string): string => (indOf.get(code) ?? "").slice(0, 2) || "미상";
      const ind = new Map<string, { sum: number; n: number }>(), mkt = new Map<string, number>();
      for (const [code, v] of byCode) { const k = indOfC(code), e = ind.get(k) ?? { sum: 0, n: 0 }; e.sum += v; e.n++; ind.set(k, e); mkt.set(marketOf(code), (mkt.get(marketOf(code)) ?? 0) + v); }
      const ia = [...ind.entries()].sort((a, b) => a[1].sum - b[1].sum);
      const tot = [...byCode.values()].reduce((a, x) => a + x, 0), unk = ind.get("미상");
      console.log(`${years.join("~")} 합계 ${sg(tot)}%p | 업종별(손실 큰 순 상위 8 / 이익 큰 순 상위 3): ${ia.slice(0, 8).map(([k, v]) => `${k}(${v.n}종목) ${sg(v.sum)}`).join(", ")} | ${ia.slice(-3).reverse().map(([k, v]) => `${k}(${v.n}종목) ${sg(v.sum)}`).join(", ")} | 업종 미상 ${unk ? `${unk.n}종목 ${sg(unk.sum)}%p(합계 대비 ${f2((unk.sum / (tot || 1)) * 100)}%)` : "0종목"}`);
      console.log(`시장별 기여 %p: ${[...mkt.entries()].map(([k, v]) => `${k} ${sg(v)}`).join(" | ")}`);
      const sa = [...byCode.entries()].sort((a, b) => a[1] - b[1]);
      console.log(`손실 큰 종목 상위 8: ${sa.slice(0, 8).map(([c, v]) => `${label(c)}[${indOfC(c)}·${marketOf(c)}] ${sg(v)}`).join(", ")} | 이익 큰 종목 상위 5: ${sa.slice(-5).reverse().map(([c, v]) => `${label(c)}[${indOfC(c)}·${marketOf(c)}] ${sg(v)}`).join(", ")}`);
    }
  } else if (MODE === "v3test") {
    await loadEqTables();
    requireStart();
    if (V_START !== V2_START) throw new Error(`V_START=${V_START}이 사전등록 시작일 ${V2_START}과 다르다 — 중단`);
    console.log(`저PBR 대형주 시험 설정: ${V_CASE}, 시작 월말 ${V_START}, 데이터: ${PRICE_CORRECTION_ON ? "K200P 17건 보정 적용" : "보정 미적용"} + ${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 ${suspectLog.length}건(보정 후보 A)` : "의심 종목-일 처리 없음"}`);
    const vl1 = mkVL("VL1", VL1_P0, VL1_NB), vb1 = mkVB("VB1", VB1_P0, VB1_NB);
    const cV = startOf(vl1, false), Wx = windowsV(cV), from = Wx.FULL.from;
    console.log(`연속 평가 공통: 첫 신호일 ${CAL[cV]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(VL1, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkS(vl1, "VL1", trial, false, cV, Wx, "VL1: 신호일 K200P(PIT) ∩ BS1 적격 중 PBR 하위 30종목 동일 비중(1/30, 후보 부족 시 나머지 현금), 기존 보유는 하위 90위 안이면 유지, 월말 신호")));
    }
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(VL1C, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkC(vl1, "VL1C", trial, cV, Wx, "VL1C: DS6 코어 40% + 위성 60% = VL1")));
    }
    // ---- 기준 실행(보고용) ----
    // [J1] VB1 MDD 구간 시총 3분위 분해를 위해 VB1 기준 실행에 종목-일 기여 콜백을 건다.
    const win = V3_MDD_WINDOW, lastMeBefore = (d: string): number => { let lo = 0, hi = monthEndIdx.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (CAL[monthEndIdx[m]] < d) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
    const terMemo = new Map<number, Map<string, number>>();
    const terAt = (c: number): Map<string, number> => {
      let m = terMemo.get(c);
      if (!m) {
        const list = vbSorted(c, VB1_P0).map((code) => ({ code, mc: mcAt(h.byCode.get(code) as S, c) })).filter((x) => Number.isFinite(x.mc)).sort((a, b) => a.mc - b.mc || (a.code < b.code ? -1 : 1));
        m = new Map(list.map((x, k) => [x.code, Math.min(Math.floor((k * V3_TERCILES) / list.length), V3_TERCILES - 1)]));
        terMemo.set(c, m);
      }
      return m;
    };
    const terOf = (d: string, code: string): number => { const k0 = lastMeBefore(d); for (let k = k0; k >= Math.max(k0 - 3, 0); k--) { const v = terAt(monthEndIdx[k]).get(code); if (v !== undefined) return v; } return -1; };
    const acc = new Array<number>(V3_TERCILES + 1).fill(0), neg = new Array<number>(V3_TERCILES + 1).fill(0), dayCnt = new Array<number>(V3_TERCILES + 1).fill(0), winDays = new Set<string>();
    const vb1Run = runS(vb1, VB1_P0, cV, null, { lag: 1, detail: true, onContrib: (d, code, pct) => { if (d > win.from && d <= win.to) { const k = terOf(d, code), j = k < 0 ? V3_TERCILES : k; acc[j] += pct; dayCnt[j]++; if (pct < 0) neg[j] += pct; winDays.add(d); } } });
    const rm1Run = runS(RM1, RM1.P0, cV, null, { lag: 1, detail: true });
    const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, from);
    const rm1c = combine2(coreFull, slFromRun(rm1Run), B5_CORE_W, CS_MOVE_COST).run, vb1c = combine2(coreFull, slFromRun(vb1Run), B5_CORE_W, CS_MOVE_COST).run;
    const d13l = d13Of("LV1", cV, Wx).base.res.run, d13m = d13Of("MV1", cV, Wx).base.res.run, ds14 = d14Of(cV, Wx).base.res.run;
    const vl1Run = verdicts.find((v) => v.id === "VL1")?.run as SimRun, vl1cRun = verdicts.find((v) => v.id === "VL1C")?.run as SimRun;
    // ---- [R5] 나란히 비교 ----
    const cmpRows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13l }, { nm: "DS13M", run: d13m }, { nm: "VB1", run: vb1Run }, { nm: "VB1C", run: vb1c }, { nm: "RM1C", run: rm1c }, { nm: "DS14", run: ds14 }, { nm: "VL1", run: vl1Run }, { nm: "VL1C", run: vl1cRun }];
    console.log(`\n=== [R5] 같은 데이터(${PRICE_CORRECTION_ON ? "보정 적용" : "보정 미적용"} + ${ZERO_SUSPECT_ON ? "의심 종목-일 0% 처리" : "처리 없음"}) 기준 나란히 비교 (CAGR % / MDD %; 같은 구간 ${from}~; DS6·VB1C·RM1C·VL1C는 일별 40:60 재조정, DS13L·DS14는 월 1회 재조정) ===`);
    console.log(`| 구간 | ${cmpRows.map((r) => r.nm).join(" | ")} |\n|---|${cmpRows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${cmpRows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    const fl = cmpRows.map((r) => ({ nm: r.nm, s: h.st(r.run, Wx.FULL) }));
    console.log(`연 회전율 % / 비용 합계 %(연속): ${fl.map((x) => `${x.nm} ${f2(x.s.turnover)} / ${f2(x.s.cost)}`).join(" | ")}`);
    // ---- [R3] 연도별 DS13L 대비 ----
    const bh = BH_FROM(from);
    for (const [nm, run] of [["VL1", vl1Run], ["VL1C", vl1cRun]] as [string, SimRun][]) {
      console.log(`\n=== [R3] ${nm} 연도별 수익률 % (DS13L 대비; 069500·DS6 대비는 위 공통 보고) ===\n| 연도 | 069500 | DS6 | DS13L | ${nm} | ${nm} − DS13L %p |\n|---|---|---|---|---|---|`);
      const ex: number[] = [];
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const a = h.yearRet(bh, y), c6 = h.yearRet({ dates: b6.res.run.dates.filter((d) => d >= from), ret: b6.res.run.ret.filter((_, k) => b6.res.run.dates[k] >= from) }, y), cl = h.yearRet(d13l, y), cc = h.yearRet(run, y);
        ex.push(cc - cl);
        console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cl)} | ${f2(cc)} | ${sg(cc - cl)} |`);
      }
      console.log(`${nm} − DS13L 승·패 연수: 승 ${ex.filter((x) => x > 0).length} / 패 ${ex.filter((x) => x < 0).length} (평균 ${sg(avg(ex))}%p, 중앙값 ${sg(median(ex))}%p)`);
    }
    // ---- [J1] VB1 MDD 구간 시총 3분위 분해 ----
    console.log(`\n=== [J1] VB1 MDD 구간(${win.from}~${win.to}) 보유 종목 신호월 시가총액 3분위 손익 분해(종목 가격 손익 기여 %p의 단순 합, 비용 제외; 분류 = 그 달 월말 BS1 적격 ∧ PBR 있는 유니버스의 시총 3등분, 직전 월말 분류 없으면 최대 3개월 소급) ===`);
    {
      const w = winStat(vb1Run, from, "9999-12-31"), wv = winStat(vb1Run, win.from, win.to);
      console.log(`VB1 연속 전체 MDD ${f2(w.mdd)}%: 고점일 ${w.peak} → 저점일 ${w.trough} (사전등록 구간 ${win.from}~${win.to}과 ${w.peak === win.from && w.trough === win.to ? "일치" : "다름"}) | 사전등록 구간 VB1 복리 ${f2(wv.tot)}%`);
      const tot = acc.reduce((a, x) => a + x, 0), nd = Math.max(winDays.size, 1), lab = ["하위(소형) 1/3", "중위 1/3", "상위(대형) 1/3", "분류 불가"];
      console.log("| 시총 분류 | 구간 가격 손익 기여 합 %p | 전체 합 대비 % | 손실 종목-일 기여 합 %p | 일평균 보유 종목 수 |\n|---|---|---|---|---|");
      acc.forEach((v, j) => console.log(`| ${lab[j]} | ${sg(v)} | ${f2(tot ? (v / tot) * 100 : 0)} | ${sg(neg[j])} | ${f2(dayCnt[j] / nd)} |`));
      console.log(`합계 ${sg(tot)}%p(구간 ${winDays.size}거래일) → **하위(소형) 3분위가 낙폭의 ${f2(tot ? (acc[0] / tot) * 100 : 0)}%** (하위 합 ${sg(acc[0])}%p ÷ 전체 합 ${sg(tot)}%p; 손실 종목-일 합 기준 하위 비중 ${f2(neg.reduce((a, x) => a + x, 0) ? (neg[0] / neg.reduce((a, x) => a + x, 0)) * 100 : 0)}%)`);
      const wl = winStat(vl1Run, win.from, win.to), wcl = winStat(vl1cRun, win.from, win.to);
      console.log(`같은 구간(${win.from}~${win.to}) 복리 %: VB1 ${f2(wv.tot)} | VL1 ${f2(wl.tot)} | VL1C ${f2(wcl.tot)} | 069500 ${f2(winStat({ dates: h.bhP.dates, ret: h.bhP.ret }, win.from, win.to).tot)} | DS13L ${f2(winStat(d13l, win.from, win.to).tot)}`);
    }
    // ---- [J2] 일간 수익률 상관계수 ----
    console.log(`\n=== [J2] 일간 수익률 상관계수(공통 구간 ${from}~${h.dataEnd}, 정보용) ===`);
    {
      const mkSer = (name: string, r: { dates: string[]; ret: number[] }): { name: string; m: Map<string, number> } => ({ name, m: new Map(r.dates.map((d, i2) => [d, r.ret[i2]])) });
      const ser = [mkSer("VL1", vl1Run), mkSer("VB1", vb1Run), mkSer("RM1", rm1Run), mkSer("DS13L", d13l), mkSer("VL1C", vl1cRun), mkSer("069500", { dates: h.bhP.dates, ret: h.bhP.ret })];
      const dd = vl1Run.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), n = xs.length, mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i2 = 0; i2 < n; i2++) { sxy += (xs[i2] - mx) * (ys[i2] - my); sxx += (xs[i2] - mx) ** 2; syy += (ys[i2] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      console.log(`공통 ${dd.length}일`);
      console.log(`| | ${ser.map((x) => x.name).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
      for (const x of ser) console.log(`| ${x.name} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
    }
    // ---- [J3] 평균 PBR · [J6] 후보 수 ----
    console.log(`\n=== [J3] 보유 종목 평균 PBR(월말 신호일 목표 종목, 근사: 이전 목표 = 보유) · [J6] 후보 수 ===`);
    {
      const ptL = pathTgG(vl1, cV), ptB = pathTgG(vb1, cV);
      const pbrStat = (pt: { c: number; t: Map<string, number> }[]): { mean: number; med: number; n: number } => { const v: number[] = []; for (const { c, t } of pt) for (const code of t.keys()) { const x = pbrAt(c, h.byCode.get(code) as S, VB1_P0.maxAge); if (x.why === "ok") v.push(x.pbr); } return { mean: avg(v), med: median(v), n: v.length }; };
      const a = pbrStat(ptL), b = pbrStat(ptB);
      console.log(`평균 PBR: VL1 ${f2(a.mean)}(중앙값 ${f2(a.med)}, ${a.n}건) | VB1 ${f2(b.mean)}(중앙값 ${f2(b.med)}, ${b.n}건)`);
      const cnt = vl1.signalDays.filter((x) => x >= cV).map((c) => vlSorted(c, VL1_P0).length), held = ptL.map((x) => x.t.size);
      console.log(`VL1 후보 수(K200P ∩ BS1 적격 ∧ PBR 있음) 신호일 ${cnt.length}개: 최소 ${Math.min(...cnt)} 평균 ${f2(avg(cnt))} 최대 ${Math.max(...cnt)} | 후보 ${VL1_P0.n}개 미만인 월 ${cnt.filter((x) => x < VL1_P0.n).length}개 | 목표 종목 수 평균 ${f2(avg(held))}(최소 ${Math.min(...held)}) → 평균 투자 비중 ${f2((avg(held) / VL1_P0.n) * 100)}%`);
    }
    // ---- [J4] 삼성전자·SK하이닉스 ----
    console.log(`\n=== [J4] VL1·VL1C의 삼성전자·SK하이닉스 보유 여부와 평균 목표 비중 ===`);
    {
      const ptL = pathTgG(vl1, cV), coreRun = coreOf(2, undefined, 1, {}).run, all = [...vl1Run.trades, ...((vl1Run as RebalRun).open ?? [])];
      for (const code of V3_WATCH) {
        let nHold = 0, wL = 0, wCore = 0;
        for (const { c, t } of ptL) { const w = t.get(code) ?? 0; if (w > 0) nHold++; wL += w; const ev = [...coreRun.events].filter((e) => e.c <= c + 1).pop(); wCore += ev ? (ev.w[ev.set.indexOf(code)] ?? 0) : 0; }
        const n = ptL.length, ts = all.filter((t) => t.code === code);
        console.log(`${label(code)}: VL1 월말 목표 보유 ${nHold}/${n}개 신호일(구간 ${ts.length}건${ts.length ? `: ${ts.map((t) => `${CAL[t.entryC]}~${t.reason === "기간 끝 평가" ? "보유 중" : CAL[t.exitC]}`).slice(0, 6).join(", ")}` : ""}) | 평균 목표 비중(계좌 기준 %): VL1 ${f2((wL / n) * 100)} | VL1C = 코어 40% × ${f2((wCore / n) * 100)} + 위성 60% × ${f2((wL / n) * 100)} = ${f2(0.4 * (wCore / n) * 100 + 0.6 * (wL / n) * 100)}%`);
      }
    }
  } else if (MODE === "qtest") {
    await loadEqTables();
    await loadRoe();
    requireStart();
    console.log(`재무 품질(ROE) 시험 설정: ${V_CASE}, 시작 월말 ${V_START}(사전등록 계획 ${Q_PLANNED_START}${V_START === Q_PLANNED_START ? "과 같음" : "에서 완화됨"}), 데이터: ${PRICE_CORRECTION_ON ? "K200P 17건 보정 적용" : "보정 미적용"} + ${ZERO_SUSPECT_ON ? `의심 종목-일 0% 처리 ${suspectLog.length}건(보정 후보 A)` : "의심 종목-일 처리 없음"}`);
    const q1 = mkQ("Q1", Q1_P0, Q1_NB), qv1 = mkQ("QV1", QV1_P0, QV1_NB), vb1 = mkVB("VB1", VB1_P0, VB1_NB);
    const cV = startOf(q1, false), Wx = windowsV(cV), from = Wx.FULL.from;
    console.log(`연속 평가 공통: 첫 신호일 ${CAL[cV]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(Q1, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkS(q1, "Q1", trial, false, cV, Wx, "Q1: BS1 적격 ∧ ROE(TTM 당기순이익 ÷ 자본총계, 자본·TTM > 0) 상위 30종목 동일 비중(1/30), 기존 보유는 ROE 순위 90위 안이면 유지, 월말 신호")));
    }
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(QV1, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkS(qv1, "QV1", trial, false, cV, Wx, "QV1: (PBR 하위 백분위 + ROE 상위 백분위) ÷ 2 상위 30종목 동일 비중, 기존 보유는 점수 순위 90위 안이면 유지, 월말 신호")));
    }
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(QV1C, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkC(qv1, "QV1C", trial, cV, Wx, "QV1C: DS6 코어 40% + 위성 60% = QV1")));
    }
    // ---- 기준 실행(보고용) ----
    const win = V3_MDD_WINDOW;
    const vb1Run = runS(vb1, VB1_P0, cV, null, { lag: 1, detail: true }), rm1Run = runS(RM1, RM1.P0, cV, null, { lag: 1, detail: true });
    const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, from);
    const rm1c = combine2(coreFull, slFromRun(rm1Run), B5_CORE_W, CS_MOVE_COST).run, vb1c = combine2(coreFull, slFromRun(vb1Run), B5_CORE_W, CS_MOVE_COST).run;
    const d13l = d13Of("LV1", cV, Wx).base.res.run;
    const q1Run = verdicts.find((v) => v.id === "Q1")?.run as SimRun, qvRun = verdicts.find((v) => v.id === "QV1")?.run as SimRun, qcRun = verdicts.find((v) => v.id === "QV1C")?.run as SimRun;
    // ---- [R5] 나란히 비교 ----
    const cmpRows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13l }, { nm: "VB1", run: vb1Run }, { nm: "VB1C", run: vb1c }, { nm: "RM1C", run: rm1c }, { nm: "Q1", run: q1Run }, { nm: "QV1", run: qvRun }, { nm: "QV1C", run: qcRun }];
    console.log(`\n=== [R5] 같은 데이터(${PRICE_CORRECTION_ON ? "보정 적용" : "보정 미적용"} + ${ZERO_SUSPECT_ON ? "의심 종목-일 0% 처리" : "처리 없음"}) 기준 나란히 비교 (CAGR % / MDD %; 같은 구간 ${from}~; DS6·VB1C·RM1C·QV1C는 일별 40:60 재조정, DS13L은 월 1회 재조정) ===`);
    console.log(`| 구간 | ${cmpRows.map((r) => r.nm).join(" | ")} |\n|---|${cmpRows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${cmpRows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`참고(앞선 시험 기록, 시작 2011-05-31·집계 2011-06-01~): VB1 10.07 / 64.17 · VB1C 14.23 / 48.78 · DS13L 12.15 / 37.91 — 위 표의 VB1·VB1C·DS13L은 이번 시작일(${V_START})로 다시 계산한 값이라 기록과 조금 다를 수 있다.`);
    const fl = cmpRows.map((r) => ({ nm: r.nm, s: h.st(r.run, Wx.FULL) }));
    console.log(`\n=== [R6] 연 회전율 % / 비용 합계 %(연속) ===\n${fl.map((x) => `${x.nm} ${f2(x.s.turnover)} / ${f2(x.s.cost)}`).join(" | ")}`);
    // ---- [R3] 연도별 069500·DS6·DS13L 대비 ----
    const bh = BH_FROM(from);
    for (const [nm, run] of [["Q1", q1Run], ["QV1", qvRun], ["QV1C", qcRun]] as [string, SimRun][]) {
      console.log(`\n=== [R3] ${nm} 연도별 수익률 % ===\n| 연도 | 069500 | DS6 | DS13L | ${nm} | ${nm} − 069500 %p | ${nm} − DS6 %p | ${nm} − DS13L %p |\n|---|---|---|---|---|---|---|---|`);
      const ex: number[][] = [[], [], []];
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const a = h.yearRet(bh, y), c6 = h.yearRet({ dates: b6.res.run.dates.filter((d) => d >= from), ret: b6.res.run.ret.filter((_, k) => b6.res.run.dates[k] >= from) }, y), cl = h.yearRet(d13l, y), cc = h.yearRet(run, y);
        ex[0].push(cc - a); ex[1].push(cc - c6); ex[2].push(cc - cl);
        console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cl)} | ${f2(cc)} | ${sg(cc - a)} | ${sg(cc - c6)} | ${sg(cc - cl)} |`);
      }
      console.log(`${nm} 승·패 연수: 069500 대비 승 ${ex[0].filter((x) => x > 0).length} / 패 ${ex[0].filter((x) => x < 0).length} | DS6 대비 승 ${ex[1].filter((x) => x > 0).length} / 패 ${ex[1].filter((x) => x < 0).length} | DS13L 대비 승 ${ex[2].filter((x) => x > 0).length} / 패 ${ex[2].filter((x) => x < 0).length} (DS13L 대비 평균 ${sg(avg(ex[2]))}%p, 중앙값 ${sg(median(ex[2]))}%p)`);
    }
    // ---- [Q1] VB1 MDD 구간에서 Q1·QV1 ----
    console.log(`\n=== [Q1] VB1 MDD 구간(${win.from}~${win.to}) 구간 수익·낙폭: 품질 필터가 가치 함정 낙폭을 줄였는가(정보용) ===`);
    {
      const w = winStat(vb1Run, from, "9999-12-31");
      console.log(`VB1 연속 전체 MDD ${f2(w.mdd)}%: 고점일 ${w.peak} → 저점일 ${w.trough} (사전등록 구간 ${win.from}~${win.to}과 ${w.peak === win.from && w.trough === win.to ? "일치" : "다름"})`);
      console.log("| 전략 | 구간 복리 수익 % | 구간 내 낙폭 MDD % | 연속 전체 MDD % |\n|---|---|---|---|");
      for (const [nm, run] of [["Q1", q1Run], ["QV1", qvRun], ["QV1C", qcRun], ["VB1", vb1Run], ["VB1C", vb1c], ["DS13L", d13l], ["069500", { dates: h.bhP.dates, ret: h.bhP.ret }]] as [string, { dates: string[]; ret: number[] }][]) {
        const ws = winStat(run, win.from, win.to);
        console.log(`| ${nm} | ${f2(ws.tot)} | ${f2(ws.mdd)} | ${f2(h.st(run, Wx.FULL).mdd)} |`);
      }
    }
    // ---- [Q2] 평균 ROE·PBR · [Q3] 금융주 비중 ----
    console.log(`\n=== [Q2] 보유 종목 평균 ROE·PBR · [Q3] 금융주 비중(월말 신호일 목표 종목, 근사: 이전 목표 = 보유; 금융 = KSIC ${Q_FIN_KSIC.join("·")}) ===`);
    {
      for (const [nm, def, P0] of [["Q1", q1, Q1_P0], ["QV1", qv1, QV1_P0]] as [string, Strat<QP>, QP][]) {
        const pt = pathTgG(def, cV), rv: number[] = [], pv: number[] = [];
        let nFin = 0, nAll = 0, nSigFin = 0;
        for (const { c, t } of pt) {
          let nf = 0;
          for (const code of t.keys()) {
            const r = roeOf(code, CAL[c], P0.maxAge), x = pbrAt(c, h.byCode.get(code) as S, P0.maxAge);
            if (r.why === "ok") rv.push(r.roe as number);
            if (x.why === "ok") pv.push(x.pbr);
            nAll++; if ((Q_FIN_KSIC as readonly string[]).includes((indOf.get(code) ?? "").slice(0, 2))) { nFin++; nf++; }
          }
          if (nf > 0) nSigFin++;
        }
        console.log(`${nm}: 평균 ROE ${f2(avg(rv) * 100)}%(중앙값 ${f2(median(rv) * 100)}%, ${rv.length}건) | 평균 PBR ${f2(avg(pv))}(중앙값 ${f2(median(pv))}, ${pv.length}건) | 금융주 비중 ${f2((nFin / Math.max(nAll, 1)) * 100)}%(보유 종목-월 ${nAll}건 중 ${nFin}건, 금융주가 1개 이상인 신호일 ${nSigFin}/${pt.length})`);
      }
      const ptB = pathTgG(vb1, cV), pvB: number[] = [], rvB: number[] = [];
      let nFinB = 0, nAllB = 0;
      for (const { c, t } of ptB) for (const code of t.keys()) { const x = pbrAt(c, h.byCode.get(code) as S, VB1_P0.maxAge), r = roeOf(code, CAL[c], 400); if (x.why === "ok") pvB.push(x.pbr); if (r.why === "ok") rvB.push(r.roe as number); nAllB++; if ((Q_FIN_KSIC as readonly string[]).includes((indOf.get(code) ?? "").slice(0, 2))) nFinB++; }
      console.log(`참고 VB1: 평균 PBR ${f2(avg(pvB))}(중앙값 ${f2(median(pvB))}) | ROE가 계산되는 보유 종목만의 평균 ROE ${f2(avg(rvB) * 100)}%(${rvB.length}/${nAllB}건) | 금융주 비중 ${f2((nFinB / Math.max(nAllB, 1)) * 100)}%`);
    }
    // ---- [Q4] 삼성전자·SK하이닉스 ----
    console.log(`\n=== [Q4] Q1·QV1·QV1C의 삼성전자·SK하이닉스 보유 여부와 평균 목표 비중 ===`);
    {
      const coreRun = coreOf(2, undefined, 1, {}).run;
      for (const [nm, def, run] of [["Q1", q1, q1Run], ["QV1", qv1, qvRun]] as [string, Strat<QP>, SimRun][]) {
        const pt = pathTgG(def, cV), all = [...run.trades, ...((run as RebalRun).open ?? [])];
        for (const code of V3_WATCH) {
          let nHold = 0, wS = 0, wCore = 0;
          for (const { c, t } of pt) { const w = t.get(code) ?? 0; if (w > 0) nHold++; wS += w; const ev = [...coreRun.events].filter((e) => e.c <= c + 1).pop(); wCore += ev ? (ev.w[ev.set.indexOf(code)] ?? 0) : 0; }
          const n = pt.length, ts = all.filter((t) => t.code === code);
          console.log(`${label(code)} ${nm}: 월말 목표 보유 ${nHold}/${n}개 신호일(구간 ${ts.length}건${ts.length ? `: ${ts.map((t) => `${CAL[t.entryC]}~${t.reason === "기간 끝 평가" ? "보유 중" : CAL[t.exitC]}`).slice(0, 6).join(", ")}` : ""}) | 평균 목표 비중(계좌 기준 %): ${nm} ${f2((wS / n) * 100)}${nm === "QV1" ? ` | QV1C = 코어 40% × ${f2((wCore / n) * 100)} + 위성 60% × ${f2((wS / n) * 100)} = ${f2(0.4 * (wCore / n) * 100 + 0.6 * (wS / n) * 100)}%` : ""}`);
        }
      }
    }
    // ---- [Q5] 일간 수익률 상관계수 ----
    console.log(`\n=== [Q5] 일간 수익률 상관계수(공통 구간 ${from}~${h.dataEnd}, 정보용) ===`);
    {
      const mkSer = (name: string, r: { dates: string[]; ret: number[] }): { name: string; m: Map<string, number> } => ({ name, m: new Map(r.dates.map((d, i2) => [d, r.ret[i2]])) });
      const ser = [mkSer("Q1", q1Run), mkSer("QV1", qvRun), mkSer("VB1", vb1Run), mkSer("RM1", rm1Run), mkSer("DS13L", d13l), mkSer("QV1C", qcRun), mkSer("069500", { dates: h.bhP.dates, ret: h.bhP.ret })];
      const dd = q1Run.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), n = xs.length, mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i2 = 0; i2 < n; i2++) { sxy += (xs[i2] - mx) * (ys[i2] - my); sxx += (xs[i2] - mx) ** 2; syy += (ys[i2] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      console.log(`공통 ${dd.length}일`);
      console.log(`| | ${ser.map((x) => x.name).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
      for (const x of ser) console.log(`| ${x.name} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
    }
    // ---- [Q6] 하루 지연(C) ----
    console.log(`\n=== [Q6] 하루 지연(C 관문, 진입·청산·재조정 +1거래일) 연속 CAGR·MDD 변화 — 각 시험의 "지연 버전" 줄과 같은 값을 다시 모은 요약 ===`);
    {
      for (const [nm, def, P0, base] of [["Q1", q1, Q1_P0, q1Run], ["QV1", qv1, QV1_P0, qvRun]] as [string, Strat<QP>, QP, SimRun][]) {
        const dl = runS(def, P0, cV, null, { lag: 2, detail: true }), b = h.st(base, Wx.FULL), d2 = h.st(dl, Wx.FULL);
        console.log(`${nm}: 기준 ${f2(b.cagr)} / ${f2(b.mdd)} → 지연 ${f2(d2.cagr)} / ${f2(d2.mdd)} (CAGR ${sg(d2.cagr - b.cagr)}%p, MDD ${sg(d2.mdd - b.mdd)}%p)`);
      }
    }
    // ---- [Q7] TTM 계산 불가로 제외된 종목-월 비율 ----
    console.log(`\n=== [Q7] BS1 적격 종목-월 중 ROE를 못 쓰는 비율(시작일 이후 매 월말, maxAge ${Q1_P0.maxAge}일) ===`);
    {
      const why = new Map<RoeWhy, number>(), per = new Map<string, { n: number; ttmFail: number }>();
      let nAll = 0, nFail = 0;
      for (const c of monthEndIdx.filter((x) => x >= cV)) {
        const d = CAL[c], y = d.slice(0, 4), e = per.get(y) ?? { n: 0, ttmFail: 0 };
        for (const code of bsElig(c, B5_BS_P0)) {
          const r = roeOf(code, d, Q1_P0.maxAge);
          why.set(r.why, (why.get(r.why) ?? 0) + 1); nAll++; e.n++;
          if (r.why === "no_report" || r.why === "stale" || r.why === "no_annual" || r.why === "null_ni" || r.why === "null_eq") { nFail++; e.ttmFail++; }
        }
        per.set(y, e);
      }
      console.log(`전체 ${nAll}종목-월 중 TTM 계산 불가로 제외 ${nFail}건(${f2((nFail / nAll) * 100)}%) | 사유 분포 %: ${[...why.entries()].map(([k, v]) => `${k} ${f2((v / nAll) * 100)}`).join(" · ")} (ok = ROE 사용 가능, eq_nonpos·ttm_nonpos = 자본 ≤ 0·적자로 정의상 제외)`);
      console.log(`연도별 TTM 계산 불가 비율 %: ${[...per.entries()].sort().map(([y, e]) => `${y} ${f2((e.ttmFail / Math.max(e.n, 1)) * 100)}`).join(" · ")}`);
    }
  } else if (MODE === "htest") {
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    console.log(`52주 신고가 근접 시험 설정: 데이터: K200P 17건 보정 적용 + 의심 종목-일 0% 처리 ${suspectLog.length}건(보정 후보 A), 소멸 관례 vbVanishLoss(VB·VL·Q와 같음)`);
    const hm1 = mkHM("HM1", HM1_P0, HM1_NB);
    const cH = startOf(hm1, false), Wx = windowsFor(cH), from = Wx.FULL.from;
    if (cH !== startOf(RM1, false)) throw new Error(`HM1 첫 신호일 ${CAL[cH]} ≠ RM1 첫 신호일 — 중단`);
    const sigSet = new Set(monthEndIdx.filter((c) => c > cH).map((c) => CAL[c]));
    console.log(`연속 평가 공통: 첫 신호일 ${CAL[cH]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(HM1, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkS(hm1, "HM1", trial, false, cH, Wx, "HM1: K200P(PIT) 종목 중 종가 ÷ 직전 252거래일 최고 종가(당일 제외) 상위 20종목 동일 비중(1/20), 기존 보유는 순위 40위 안이면 유지, 월말 신호·다음 거래일 종가 체결, 현금 없이 전량 투자")));
    }
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(HM1C, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkC(hm1, "HM1C", trial, cH, Wx, "HM1C: DS6 코어 40% + 위성 60% = HM1, 월 리밸런스", sigSet)));
    }
    // ---- 기준 실행(보고용) ----
    const win = V3_MDD_WINDOW;
    const rm1Run = runS(RM1, RM1.P0, cH, null, { lag: 1, detail: true });
    const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, from);
    const rm1c = combine2(coreFull, slFromRun(rm1Run), B5_CORE_W, CS_MOVE_COST).run;
    const d13l = d13Of("LV1", cH, Wx).base.res.run;
    const hmRun = verdicts.find((v) => v.id === "HM1")?.run as SimRun, hcRun = verdicts.find((v) => v.id === "HM1C")?.run as SimRun;
    // ---- [R5] 나란히 비교 ----
    const cmpRows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13l }, { nm: "RM1C", run: rm1c }, { nm: "HM1", run: hmRun }, { nm: "HM1C", run: hcRun }];
    console.log(`\n=== [R5] 같은 데이터(보정 적용 + 의심 종목-일 0% 처리) 기준 나란히 비교 (CAGR % / MDD %; 같은 구간 ${from}~; DS6·RM1C는 일별 40:60 재조정, DS13L·HM1C는 월 1회 재조정) ===`);
    console.log(`| 구간 | ${cmpRows.map((r) => r.nm).join(" | ")} |\n|---|${cmpRows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${cmpRows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`참고(앞선 시험 기록, 시작 2011-05-31·집계 2011-06-01~, 일별 재조정): VB1 10.07 / 64.17 · VB1C 14.23 / 48.78 · DS13L 12.15 / 37.91 — 시작일이 달라 위 표와 직접 비교하지 않는다.`);
    const fl = cmpRows.map((r) => ({ nm: r.nm, s: h.st(r.run, Wx.FULL) }));
    console.log(`\n=== [R6] 연 회전율 % / 비용 합계 %(연속) ===\n${fl.map((x) => `${x.nm} ${f2(x.s.turnover)} / ${f2(x.s.cost)}`).join(" | ")}`);
    // ---- [R3] 연도별 069500·DS6·DS13L 대비 ----
    const bh = BH_FROM(from);
    for (const [nm, run] of [["HM1", hmRun], ["HM1C", hcRun]] as [string, SimRun][]) {
      console.log(`\n=== [R3] ${nm} 연도별 수익률 % ===\n| 연도 | 069500 | DS6 | DS13L | ${nm} | ${nm} − 069500 %p | ${nm} − DS6 %p | ${nm} − DS13L %p |\n|---|---|---|---|---|---|---|---|`);
      const ex: number[][] = [[], [], []];
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const a = h.yearRet(bh, y), c6 = h.yearRet({ dates: b6.res.run.dates.filter((d) => d >= from), ret: b6.res.run.ret.filter((_, k) => b6.res.run.dates[k] >= from) }, y), cl = h.yearRet(d13l, y), cc = h.yearRet(run, y);
        ex[0].push(cc - a); ex[1].push(cc - c6); ex[2].push(cc - cl);
        console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cl)} | ${f2(cc)} | ${sg(cc - a)} | ${sg(cc - c6)} | ${sg(cc - cl)} |`);
      }
      console.log(`${nm} 승·패 연수: 069500 대비 승 ${ex[0].filter((x) => x > 0).length} / 패 ${ex[0].filter((x) => x < 0).length} (평균 ${sg(avg(ex[0]))}%p, 중앙값 ${sg(median(ex[0]))}%p) | DS6 대비 승 ${ex[1].filter((x) => x > 0).length} / 패 ${ex[1].filter((x) => x < 0).length} (평균 ${sg(avg(ex[1]))}%p) | DS13L 대비 승 ${ex[2].filter((x) => x > 0).length} / 패 ${ex[2].filter((x) => x < 0).length} (평균 ${sg(avg(ex[2]))}%p, 중앙값 ${sg(median(ex[2]))}%p)`);
    }
    // ---- [H1] 삼성전자·SK하이닉스 ----
    console.log(`\n=== [H1] HM1·HM1C의 삼성전자·SK하이닉스 보유 여부와 평균 목표 비중 ===`);
    {
      const coreRun = coreOf(2, undefined, 1, {}).run, pt = pathTgG(hm1, cH), all = [...hmRun.trades, ...((hmRun as RebalRun).open ?? [])];
      for (const code of V3_WATCH) {
        let nHold = 0, wS = 0, wCore = 0;
        for (const { c, t } of pt) { const w = t.get(code) ?? 0; if (w > 0) nHold++; wS += w; const ev = [...coreRun.events].filter((e) => e.c <= c + 1).pop(); wCore += ev ? (ev.w[ev.set.indexOf(code)] ?? 0) : 0; }
        const n = pt.length, ts = all.filter((t) => t.code === code);
        console.log(`${label(code)} HM1: 월말 목표 보유 ${nHold}/${n}개 신호일(구간 ${ts.length}건${ts.length ? `: ${ts.map((t) => `${CAL[t.entryC]}~${t.reason === "기간 끝 평가" ? "보유 중" : CAL[t.exitC]}`).slice(0, 6).join(", ")}` : ""}) | 평균 목표 비중(계좌 기준 %): HM1 ${f2((wS / n) * 100)} | HM1C = 코어 40% × ${f2((wCore / n) * 100)} + 위성 60% × ${f2((wS / n) * 100)} = ${f2(0.4 * (wCore / n) * 100 + 0.6 * (wS / n) * 100)}%`);
      }
    }
    // ---- [H2] 일간 수익률 상관계수 ----
    console.log(`\n=== [H2] 일간 수익률 상관계수(공통 구간 ${from}~${h.dataEnd}, 정보용) ===`);
    {
      const mkSer = (name: string, r: { dates: string[]; ret: number[] }): { name: string; m: Map<string, number> } => ({ name, m: new Map(r.dates.map((d, i2) => [d, r.ret[i2]])) });
      const ser = [mkSer("HM1", hmRun), mkSer("HM1C", hcRun), mkSer("RM1", rm1Run), mkSer("DS13L", d13l), mkSer("DS6", b6.res.run), mkSer("069500", { dates: h.bhP.dates, ret: h.bhP.ret })];
      const dd = hmRun.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), n = xs.length, mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i2 = 0; i2 < n; i2++) { sxy += (xs[i2] - mx) * (ys[i2] - my); sxx += (xs[i2] - mx) ** 2; syy += (ys[i2] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      console.log(`공통 ${dd.length}일`);
      console.log(`| | ${ser.map((x) => x.name).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
      for (const x of ser) console.log(`| ${x.name} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
    }
    // ---- [H3] VB1 MDD 구간 ----
    console.log(`\n=== [H3] VB1 MDD 구간(${win.from}~${win.to}) 구간 수익·낙폭(정보용; VB1 앞선 기록: 구간 복리 -63.31% / MDD 64.17%, VB1C -47.89% / 48.78%) ===`);
    {
      console.log("| 전략 | 구간 복리 수익 % | 구간 내 낙폭 MDD % | 연속 전체 MDD % |\n|---|---|---|---|");
      for (const r of cmpRows) { const ws = winStat(r.run, win.from, win.to); console.log(`| ${r.nm} | ${f2(ws.tot)} | ${f2(ws.mdd)} | ${f2(h.st(r.run, Wx.FULL).mdd)} |`); }
    }
    // ---- [H4] 하루 지연(C) ----
    console.log(`\n=== [H4] 하루 지연(C 관문, 진입·청산·재조정 +1거래일) 연속 CAGR·MDD 변화 — 각 시험의 "지연 버전" 줄과 같은 값을 다시 모은 요약 ===`);
    {
      const dl = runS(hm1, HM1_P0, cH, null, { lag: 2, detail: true }), b = h.st(hmRun, Wx.FULL), d2 = h.st(dl, Wx.FULL);
      console.log(`HM1: 기준 ${f2(b.cagr)} / ${f2(b.mdd)} → 지연 ${f2(d2.cagr)} / ${f2(d2.mdd)} (CAGR ${sg(d2.cagr - b.cagr)}%p, MDD ${sg(d2.mdd - b.mdd)}%p)`);
      const dlC = combineN([sliceSl(coreOf(2, undefined, 2, {}).sl, from), slFromRun(dl)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run, bc = h.st(hcRun, Wx.FULL), dc = h.st(dlC, Wx.FULL);
      console.log(`HM1C: 기준 ${f2(bc.cagr)} / ${f2(bc.mdd)} → 지연 ${f2(dc.cagr)} / ${f2(dc.mdd)} (CAGR ${sg(dc.cagr - bc.cagr)}%p, MDD ${sg(dc.mdd - bc.mdd)}%p)`);
    }
  } else if (MODE === "mtest") {
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    console.log(`시총 상위 5종목 시험 설정: 데이터: K200P 17건 보정 적용 + 의심 종목-일 0% 처리 ${suspectLog.length}건(보정 후보 A), 소멸 관례 vbVanishLoss(VB·VL·Q·HM과 같음)`);
    const tc1 = mkTC("TC1", TC1_P0, TC1_NB, false), tc2 = mkTC("TC2", TC2_P0, TC2_NB, true);
    const cT = startOf(tc1, false), Wx = windowsFor(cT), from = Wx.FULL.from;
    if (cT !== startOf(tc2, false) || cT !== startOf(RM1, false)) throw new Error(`TC1·TC2·RM1 첫 신호일 불일치 — 중단`);
    console.log(`연속 평가 공통: 첫 신호일 ${CAL[cT]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(TC1, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkS(tc1, "TC1", trial, false, cT, Wx, "TC1: 매월 말 종가 기준 K200P(PIT) 시총 상위 5종목 동일 비중(1/5), 다음 거래일 종가 체결, 전량 투자")));
    }
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(TC2, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkS(tc2, "TC2", trial, false, cT, Wx, "TC2: TC1과 같은 5종목(월말 결정), 종가가 200일 이동평균 위인 종목만 보유(매일 종가 확인·다음 거래일 종가 체결), 미충족 비중은 현금")));
    }
    // ---- 기준 실행(보고용) ----
    const win = V3_MDD_WINDOW;
    const rt0Run = runS(RT0, RT0.P0, cT, null, { lag: 1 }), d13l = d13Of("LV1", cT, Wx).base.res.run;
    const t1Run = verdicts.find((v) => v.id === "TC1")?.run as SimRun, t2Run = verdicts.find((v) => v.id === "TC2")?.run as SimRun;
    // ---- [R5] 나란히 비교 ----
    const cmpRows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13l }, { nm: "K200P 시총 비중", run: rt0Run }, { nm: "TC1", run: t1Run }, { nm: "TC2", run: t2Run }];
    console.log(`\n=== [R5] 같은 데이터(보정 적용 + 의심 종목-일 0% 처리) 기준 나란히 비교 (CAGR % / MDD %; 같은 구간 ${from}~; DS6는 일별 재조정, DS13L은 월 1회 재조정, K200P 시총 비중 = RT0 종목당 상한 30% 월말 재조정; 시험과 같은 데이터 기준 값이며 사용자 참고값 ${M_REF_CAPW_USER.cagr} / ${M_REF_CAPW_USER.mdd}와 차이가 있다 — 참고값은 가격 보정 적용 전 기록으로 추정) ===`);
    console.log(`| 구간 | ${cmpRows.map((r) => r.nm).join(" | ")} |\n|---|${cmpRows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${cmpRows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    const fl = cmpRows.map((r) => ({ nm: r.nm, s: h.st(r.run, Wx.FULL) }));
    console.log(`\n=== [R6] 연 회전율 % / 비용 합계 %(연속) ===\n${fl.map((x) => `${x.nm} ${f2(x.s.turnover)} / ${f2(x.s.cost)}`).join(" | ")}`);
    // ---- [R3] 연도별 069500·DS6·DS13L 대비 ----
    const bh = BH_FROM(from);
    for (const [nm, run] of [["TC1", t1Run], ["TC2", t2Run]] as [string, SimRun][]) {
      console.log(`\n=== [R3] ${nm} 연도별 수익률 % ===\n| 연도 | 069500 | DS6 | DS13L | ${nm} | ${nm} − 069500 %p | ${nm} − DS6 %p | ${nm} − DS13L %p |\n|---|---|---|---|---|---|---|---|`);
      const ex: number[][] = [[], [], []];
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const a = h.yearRet(bh, y), c6 = h.yearRet({ dates: b6.res.run.dates.filter((d) => d >= from), ret: b6.res.run.ret.filter((_, k) => b6.res.run.dates[k] >= from) }, y), cl = h.yearRet(d13l, y), cc = h.yearRet(run, y);
        ex[0].push(cc - a); ex[1].push(cc - c6); ex[2].push(cc - cl);
        console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cl)} | ${f2(cc)} | ${sg(cc - a)} | ${sg(cc - c6)} | ${sg(cc - cl)} |`);
      }
      console.log(`${nm} 승·패 연수: 069500 대비 승 ${ex[0].filter((x) => x > 0).length} / 패 ${ex[0].filter((x) => x < 0).length} (평균 ${sg(avg(ex[0]))}%p, 중앙값 ${sg(median(ex[0]))}%p) | DS6 대비 승 ${ex[1].filter((x) => x > 0).length} / 패 ${ex[1].filter((x) => x < 0).length} (평균 ${sg(avg(ex[1]))}%p) | DS13L 대비 승 ${ex[2].filter((x) => x > 0).length} / 패 ${ex[2].filter((x) => x < 0).length} (평균 ${sg(avg(ex[2]))}%p, 중앙값 ${sg(median(ex[2]))}%p)`);
    }
    // ---- [M1] 삼성전자·SK하이닉스 평균 목표 비중 ----
    console.log(`\n=== [M1] TC1·TC2의 삼성전자·SK하이닉스 평균 목표 비중(계좌 기준 %, 첫 신호일부터 매 거래일 (그룹 ∧ 조건)이면 1/5, 아니면 0의 평균; 비중 표류·체결 지연 무시) ===`);
    for (const code of V3_WATCH) {
      const gDays = (() => { let n = 0; for (let c = cT; c < CAL.length; c++) if (tcGroup(c, TC1_P0).some((s) => s.code === code)) n++; return n; })();
      console.log(`${label(code)}: TC1 ${f2(tcAvgW(code, TC1_P0, cT) * 100)} | TC2 ${f2(tcAvgW(code, TC2_P0, cT) * 100)} (시총 상위 5 그룹에 있던 날 ${gDays}/${CAL.length - cT}일 = ${f2((gDays / (CAL.length - cT)) * 100)}%)`);
    }
    // ---- [M3] VB1 MDD 구간 ----
    console.log(`\n=== [M3] VB1 MDD 구간(${win.from}~${win.to}) 구간 수익·낙폭(정보용; VB1 앞선 기록: 구간 복리 -63.31% / MDD 64.17%, VB1C -47.89% / 48.78%) ===`);
    {
      console.log("| 전략 | 구간 복리 수익 % | 구간 내 낙폭 MDD % | 연속 전체 MDD % |\n|---|---|---|---|");
      for (const r of cmpRows) { const ws = winStat(r.run, win.from, win.to); console.log(`| ${r.nm} | ${f2(ws.tot)} | ${f2(ws.mdd)} | ${f2(h.st(r.run, Wx.FULL).mdd)} |`); }
    }
    // ---- [M4] 하루 지연(C) ----
    console.log(`\n=== [M4] 하루 지연(C 관문, 진입·청산·재조정 +1거래일) 연속 CAGR·MDD 변화 — 각 시험의 "지연 버전" 줄과 같은 값을 다시 모은 요약 ===`);
    for (const [nm, def, P0, base] of [["TC1", tc1, TC1_P0, t1Run], ["TC2", tc2, TC2_P0, t2Run]] as [string, Strat<TcP>, TcP, SimRun][]) {
      const dl = runS(def, P0, cT, null, { lag: 2, detail: true }), b = h.st(base, Wx.FULL), d2 = h.st(dl, Wx.FULL);
      console.log(`${nm}: 기준 ${f2(b.cagr)} / ${f2(b.mdd)} → 지연 ${f2(d2.cagr)} / ${f2(d2.mdd)} (CAGR ${sg(d2.cagr - b.cagr)}%p, MDD ${sg(d2.mdd - b.mdd)}%p)`);
    }

  } else if (MODE === "etest") {
    await loadEqTables();
    await loadRoe();
    requireStart();
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    if (V_START !== E_PLANNED_START) throw new Error(`V_START=${V_START} ≠ 사전등록 ${E_PLANNED_START} — 중단`);
    console.log(`이익수익률 시험 설정: ${V_CASE}, 시작 월말 ${V_START}, 데이터: K200P 17건 보정 적용 + 의심 종목-일 0% 처리 ${suspectLog.length}건(보정 후보 A), 소멸 관례 vbVanishLoss`);
    const ey1 = mkEY("EY1", EY1_P0, EY1_NB), vb1 = mkVB("VB1", VB1_P0, VB1_NB), qv1 = mkQ("QV1", QV1_P0, QV1_NB);
    const cV = startOf(ey1, false), Wx = windowsV(cV), from = Wx.FULL.from;
    const sigSet = new Set(monthEndIdx.filter((c) => c > cV).map((c) => CAL[c]));
    console.log(`연속 평가 공통: 첫 신호일 ${CAL[cV]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(EY1, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkS(ey1, "EY1", trial, false, cV, Wx, "EY1: BS1 적격 ∧ TTM 순이익 > 0 ∧ 자본 > 0 종목 중 이익수익률(TTM 순이익 ÷ 시가총액) 상위 30종목 동일 비중(1/30), 기존 보유는 순위 60위 안이면 유지, 월말 신호·다음 거래일 종가 체결")));
    }
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(EY1C, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkC(ey1, "EY1C", trial, cV, Wx, "EY1C: DS6 코어 40% + 위성 60% = EY1, 월 리밸런스", sigSet)));
    }
    // ---- 기준 실행(보고용) ----
    const win = V3_MDD_WINDOW;
    const vb1Run = runS(vb1, VB1_P0, cV, null, { lag: 1, detail: true }), qvRun = runS(qv1, QV1_P0, cV, null, { lag: 1, detail: true }), d13l = d13Of("LV1", cV, Wx).base.res.run;
    const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, from), vb1c = combine2(coreFull, slFromRun(vb1Run), B5_CORE_W, CS_MOVE_COST).run;
    const eyRun = verdicts.find((v) => v.id === "EY1")?.run as SimRun, ecRun = verdicts.find((v) => v.id === "EY1C")?.run as SimRun;
    // ---- [R5] 나란히 비교 ----
    const cmpRows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13l }, { nm: "VB1", run: vb1Run }, { nm: "VB1C", run: vb1c }, { nm: "QV1", run: qvRun }, { nm: "EY1", run: eyRun }, { nm: "EY1C", run: ecRun }];
    console.log(`\n=== [R5] 같은 데이터(보정 적용 + 의심 종목-일 0% 처리) 기준 나란히 비교 (CAGR % / MDD %; 같은 구간 ${from}~; DS6·VB1C는 일별 40:60 재조정, DS13L·EY1C는 월 1회 재조정) ===`);
    console.log(`| 구간 | ${cmpRows.map((r) => r.nm).join(" | ")} |\n|---|${cmpRows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${cmpRows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    const fl = cmpRows.map((r) => ({ nm: r.nm, s: h.st(r.run, Wx.FULL) }));
    console.log(`\n=== [R6] 연 회전율 % / 비용 합계 %(연속) ===\n${fl.map((x) => `${x.nm} ${f2(x.s.turnover)} / ${f2(x.s.cost)}`).join(" | ")}`);
    // ---- [R3] 연도별 069500·DS6·DS13L 대비 ----
    const bh = BH_FROM(from);
    for (const [nm, run] of [["EY1", eyRun], ["EY1C", ecRun]] as [string, SimRun][]) {
      console.log(`\n=== [R3] ${nm} 연도별 수익률 % ===\n| 연도 | 069500 | DS6 | DS13L | ${nm} | ${nm} − 069500 %p | ${nm} − DS6 %p | ${nm} − DS13L %p |\n|---|---|---|---|---|---|---|---|`);
      const ex: number[][] = [[], [], []];
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const a = h.yearRet(bh, y), c6 = h.yearRet({ dates: b6.res.run.dates.filter((d) => d >= from), ret: b6.res.run.ret.filter((_, k) => b6.res.run.dates[k] >= from) }, y), cl = h.yearRet(d13l, y), cc = h.yearRet(run, y);
        ex[0].push(cc - a); ex[1].push(cc - c6); ex[2].push(cc - cl);
        console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cl)} | ${f2(cc)} | ${sg(cc - a)} | ${sg(cc - c6)} | ${sg(cc - cl)} |`);
      }
      console.log(`${nm} 승·패 연수: 069500 대비 승 ${ex[0].filter((x) => x > 0).length} / 패 ${ex[0].filter((x) => x < 0).length} (평균 ${sg(avg(ex[0]))}%p, 중앙값 ${sg(median(ex[0]))}%p) | DS6 대비 승 ${ex[1].filter((x) => x > 0).length} / 패 ${ex[1].filter((x) => x < 0).length} (평균 ${sg(avg(ex[1]))}%p) | DS13L 대비 승 ${ex[2].filter((x) => x > 0).length} / 패 ${ex[2].filter((x) => x < 0).length} (평균 ${sg(avg(ex[2]))}%p, 중앙값 ${sg(median(ex[2]))}%p)`);
    }
    // ---- [E1] 보유 종목 평균 PER·PBR · [E2] 금융주 비중 ----
    console.log(`\n=== [E1] 보유 종목 평균 PER·PBR · [E2] 금융주 비중(월말 신호일 목표 종목, 근사: 이전 목표 = 보유; 금융 = KSIC ${Q_FIN_KSIC.join("·")}) ===`);
    {
      const pt = pathTgG(ey1, cV), per: number[] = [], pb: number[] = [], eyv: number[] = [];
      let nFin = 0, nAll = 0, nSigFin = 0;
      for (const { c, t } of pt) {
        let nf = 0;
        for (const code of t.keys()) {
          const r = roeOf(code, CAL[c], EY1_P0.maxAge), s = h.byCode.get(code) as S, i = s.idx.get(CAL[c]), x = pbrAt(c, s, EY1_P0.maxAge);
          if (r.why === "ok" && i !== undefined) { const mc = s.mcapRow[i] * 1e8; per.push(mc / (r.ttm as number)); eyv.push((r.ttm as number) / mc); }
          if (x.why === "ok") pb.push(x.pbr);
          nAll++; if ((Q_FIN_KSIC as readonly string[]).includes((indOf.get(code) ?? "").slice(0, 2))) { nFin++; nf++; }
        }
        if (nf > 0) nSigFin++;
      }
      console.log(`EY1: 평균 PER ${f2(avg(per))}(중앙값 ${f2(median(per))}, ${per.length}건) | 평균 이익수익률 ${f2(avg(eyv) * 100)}%(중앙값 ${f2(median(eyv) * 100)}%) | 평균 PBR ${f2(avg(pb))}(중앙값 ${f2(median(pb))}, ${pb.length}건) | 금융주 비중 ${f2((nFin / Math.max(nAll, 1)) * 100)}%(보유 종목-월 ${nAll}건 중 ${nFin}건, 금융주가 1개 이상인 신호일 ${nSigFin}/${pt.length})`);
      const ptB = pathTgG(vb1, cV), pvB: number[] = [], perB: number[] = [];
      let nFinB = 0, nAllB = 0;
      for (const { c, t } of ptB) for (const code of t.keys()) { const x = pbrAt(c, h.byCode.get(code) as S, VB1_P0.maxAge), r = roeOf(code, CAL[c], 400), s = h.byCode.get(code) as S, i = s.idx.get(CAL[c]); if (x.why === "ok") pvB.push(x.pbr); if (r.why === "ok" && i !== undefined) perB.push((s.mcapRow[i] * 1e8) / (r.ttm as number)); nAllB++; if ((Q_FIN_KSIC as readonly string[]).includes((indOf.get(code) ?? "").slice(0, 2))) nFinB++; }
      console.log(`참고 VB1: 평균 PBR ${f2(avg(pvB))}(중앙값 ${f2(median(pvB))}) | TTM 흑자 종목만의 평균 PER ${f2(avg(perB))}(중앙값 ${f2(median(perB))}, ${perB.length}/${nAllB}건) | 금융주 비중 ${f2((nFinB / Math.max(nAllB, 1)) * 100)}%`);
    }
    // ---- [E3] 삼성전자·SK하이닉스 ----
    console.log(`\n=== [E3] EY1·EY1C의 삼성전자·SK하이닉스 보유 여부와 평균 목표 비중 ===`);
    {
      const coreRun = coreOf(2, undefined, 1, {}).run, pt = pathTgG(ey1, cV), all = [...eyRun.trades, ...((eyRun as RebalRun).open ?? [])];
      for (const code of V3_WATCH) {
        let nHold = 0, wS = 0, wCore = 0;
        for (const { c, t } of pt) { const w = t.get(code) ?? 0; if (w > 0) nHold++; wS += w; const ev = [...coreRun.events].filter((e) => e.c <= c + 1).pop(); wCore += ev ? (ev.w[ev.set.indexOf(code)] ?? 0) : 0; }
        const n = pt.length, ts = all.filter((t) => t.code === code);
        console.log(`${label(code)} EY1: 월말 목표 보유 ${nHold}/${n}개 신호일(구간 ${ts.length}건${ts.length ? `: ${ts.map((t) => `${CAL[t.entryC]}~${t.reason === "기간 끝 평가" ? "보유 중" : CAL[t.exitC]}`).slice(0, 6).join(", ")}` : ""}) | 평균 목표 비중(계좌 기준 %): EY1 ${f2((wS / n) * 100)} | EY1C = 코어 40% × ${f2((wCore / n) * 100)} + 위성 60% × ${f2((wS / n) * 100)} = ${f2(0.4 * (wCore / n) * 100 + 0.6 * (wS / n) * 100)}%`);
      }
    }
    // ---- [E4] 일간 수익률 상관계수 ----
    console.log(`\n=== [E4] 일간 수익률 상관계수(공통 구간 ${from}~${h.dataEnd}, 정보용) ===`);
    {
      const mkSer = (name: string, r: { dates: string[]; ret: number[] }): { name: string; m: Map<string, number> } => ({ name, m: new Map(r.dates.map((d, i2) => [d, r.ret[i2]])) });
      const ser = [mkSer("EY1", eyRun), mkSer("EY1C", ecRun), mkSer("VB1", vb1Run), mkSer("QV1", qvRun), mkSer("DS13L", d13l), mkSer("DS6", b6.res.run), mkSer("069500", { dates: h.bhP.dates, ret: h.bhP.ret })];
      const dd = eyRun.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), n = xs.length, mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i2 = 0; i2 < n; i2++) { sxy += (xs[i2] - mx) * (ys[i2] - my); sxx += (xs[i2] - mx) ** 2; syy += (ys[i2] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      console.log(`공통 ${dd.length}일`);
      console.log(`| | ${ser.map((x) => x.name).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
      for (const x of ser) console.log(`| ${x.name} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
    }
    // ---- [E5] VB1 MDD 구간 ----
    console.log(`\n=== [E5] VB1 MDD 구간(${win.from}~${win.to}) 구간 수익·낙폭(정보용) ===`);
    {
      console.log("| 전략 | 구간 복리 수익 % | 구간 내 낙폭 MDD % | 연속 전체 MDD % |\n|---|---|---|---|");
      for (const r of cmpRows) { const ws = winStat(r.run, win.from, win.to); console.log(`| ${r.nm} | ${f2(ws.tot)} | ${f2(ws.mdd)} | ${f2(h.st(r.run, Wx.FULL).mdd)} |`); }
    }
    // ---- [E6] 하루 지연(C) ----
    console.log(`\n=== [E6] 하루 지연(C 관문, 진입·청산·재조정 +1거래일) 연속 CAGR·MDD 변화 — 각 시험의 "지연 버전" 줄과 같은 값을 다시 모은 요약 ===`);
    {
      const dl = runS(ey1, EY1_P0, cV, null, { lag: 2, detail: true }), b = h.st(eyRun, Wx.FULL), d2 = h.st(dl, Wx.FULL);
      console.log(`EY1: 기준 ${f2(b.cagr)} / ${f2(b.mdd)} → 지연 ${f2(d2.cagr)} / ${f2(d2.mdd)} (CAGR ${sg(d2.cagr - b.cagr)}%p, MDD ${sg(d2.mdd - b.mdd)}%p)`);
      const dlC = combineN([sliceSl(coreOf(2, undefined, 2, {}).sl, from), slFromRun(dl)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run, bc = h.st(ecRun, Wx.FULL), dc = h.st(dlC, Wx.FULL);
      console.log(`EY1C: 기준 ${f2(bc.cagr)} / ${f2(bc.mdd)} → 지연 ${f2(dc.cagr)} / ${f2(dc.mdd)} (CAGR ${sg(dc.cagr - bc.cagr)}%p, MDD ${sg(dc.mdd - bc.mdd)}%p)`);
    }
    // ---- [E7] TTM 계산 불가로 제외된 종목-월 비율 ----
    console.log(`\n=== [E7] BS1 적격 종목-월 중 TTM 순이익을 못 쓰는 비율(시작일 이후 매 월말, maxAge ${EY1_P0.maxAge}일) ===`);
    {
      const why = new Map<RoeWhy, number>(), per = new Map<string, { n: number; ttmFail: number }>();
      let nAll = 0, nFail = 0;
      for (const c of monthEndIdx.filter((x) => x >= cV)) {
        const d = CAL[c], y = d.slice(0, 4), e = per.get(y) ?? { n: 0, ttmFail: 0 };
        for (const code of bsElig(c, B5_BS_P0)) {
          const r = roeOf(code, d, EY1_P0.maxAge);
          why.set(r.why, (why.get(r.why) ?? 0) + 1); nAll++; e.n++;
          if (r.why === "no_report" || r.why === "stale" || r.why === "no_annual" || r.why === "null_ni" || r.why === "null_eq") { nFail++; e.ttmFail++; }
        }
        per.set(y, e);
      }
      console.log(`전체 ${nAll}종목-월 중 TTM 계산 불가로 제외 ${nFail}건(${f2((nFail / nAll) * 100)}%) | 사유 분포 %: ${[...why.entries()].map(([k, v]) => `${k} ${f2((v / nAll) * 100)}`).join(" · ")} (ok = 사용 가능, eq_nonpos·ttm_nonpos = 자본 ≤ 0·적자로 정의상 제외)`);
      console.log(`연도별 TTM 계산 불가 비율 %: ${[...per.entries()].sort().map(([y, e]) => `${y} ${f2((e.ttmFail / Math.max(e.n, 1)) * 100)}`).join(" · ")}`);
    }

  } else if (MODE === "stest") {
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    console.log(`잔차 모멘텀 손절 시험 설정: 데이터: K200P 17건 보정 적용 + 의심 종목-일 0% 처리 ${suspectLog.length}건(보정 후보 A), 소멸 관례 RM1과 같음(마지막 종가 청산)`);
    const rms = mkRMS("RM1S", RM1S_P0, RM1S_NB);
    const cS = startOf(rms, false), Wx = windowsFor(cS), from = Wx.FULL.from;
    if (cS !== startOf(RM1, false)) throw new Error(`RM1S 첫 신호일 ${CAL[cS]} ≠ RM1 — 중단`);
    const sigSet = new Set(monthEndIdx.filter((c) => c > cS).map((c) => CAL[c]));
    console.log(`연속 평가 공통: 첫 신호일 ${CAL[cS]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(RM1S, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkS(rms, "RM1S", trial, false, cS, Wx, "RM1S: RM1(K200P 잔차 모멘텀 상위 20 동일 비중, 유지 순위 40, 월 리밸런스)과 같고, 보유 종목 종가가 진입 후 최고 종가 대비 -20% 이하면 다음 거래일 종가에 전량 매도(현금), 다음 월말 전까지 재진입·재배분 없음")));
    }
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(RM1SC, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkC(rms, "RM1SC", trial, cS, Wx, "RM1SC: DS6 코어 40% + 위성 60% = RM1S, 월 리밸런스", sigSet)));
    }
    // ---- 기준 실행(보고용) ----
    const win = V3_MDD_WINDOW;
    const rm1Run = runS(RM1, RM1.P0, cS, null, { lag: 1, detail: true }), d13l = d13Of("LV1", cS, Wx).base.res.run;
    const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, from), rm1c = combine2(coreFull, slFromRun(rm1Run), B5_CORE_W, CS_MOVE_COST).run;
    const sRun = verdicts.find((v) => v.id === "RM1S")?.run as SimRun, scRun = verdicts.find((v) => v.id === "RM1SC")?.run as SimRun;
    // ---- [R5] 나란히 비교 ----
    const cmpRows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13l }, { nm: "RM1", run: rm1Run }, { nm: "RM1C", run: rm1c }, { nm: "RM1S", run: sRun }, { nm: "RM1SC", run: scRun }];
    console.log(`\n=== [R5] 같은 데이터(보정 적용 + 의심 종목-일 0% 처리) 기준 나란히 비교 (CAGR % / MDD %; 같은 구간 ${from}~; DS6·RM1C는 일별 40:60 재조정, DS13L·RM1SC는 월 1회 재조정) ===`);
    console.log(`| 구간 | ${cmpRows.map((r) => r.nm).join(" | ")} |\n|---|${cmpRows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${cmpRows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    const fl = cmpRows.map((r) => ({ nm: r.nm, s: h.st(r.run, Wx.FULL) }));
    console.log(`\n=== [R6] 연 회전율 % / 비용 합계 %(연속) ===\n${fl.map((x) => `${x.nm} ${f2(x.s.turnover)} / ${f2(x.s.cost)}`).join(" | ")}`);
    // ---- [R3] 연도별 069500·DS6·DS13L 대비 ----
    const bh = BH_FROM(from);
    for (const [nm, run] of [["RM1S", sRun], ["RM1SC", scRun]] as [string, SimRun][]) {
      console.log(`\n=== [R3] ${nm} 연도별 수익률 % ===\n| 연도 | 069500 | DS6 | DS13L | ${nm} | ${nm} − 069500 %p | ${nm} − DS6 %p | ${nm} − DS13L %p |\n|---|---|---|---|---|---|---|---|`);
      const ex: number[][] = [[], [], []];
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const a = h.yearRet(bh, y), c6 = h.yearRet({ dates: b6.res.run.dates.filter((d) => d >= from), ret: b6.res.run.ret.filter((_, k) => b6.res.run.dates[k] >= from) }, y), cl = h.yearRet(d13l, y), cc = h.yearRet(run, y);
        ex[0].push(cc - a); ex[1].push(cc - c6); ex[2].push(cc - cl);
        console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cl)} | ${f2(cc)} | ${sg(cc - a)} | ${sg(cc - c6)} | ${sg(cc - cl)} |`);
      }
      console.log(`${nm} 승·패 연수: 069500 대비 승 ${ex[0].filter((x) => x > 0).length} / 패 ${ex[0].filter((x) => x < 0).length} (평균 ${sg(avg(ex[0]))}%p, 중앙값 ${sg(median(ex[0]))}%p) | DS6 대비 승 ${ex[1].filter((x) => x > 0).length} / 패 ${ex[1].filter((x) => x < 0).length} (평균 ${sg(avg(ex[1]))}%p) | DS13L 대비 승 ${ex[2].filter((x) => x > 0).length} / 패 ${ex[2].filter((x) => x < 0).length} (평균 ${sg(avg(ex[2]))}%p, 중앙값 ${sg(median(ex[2]))}%p)`);
    }
    // ---- [S1] 손절 발동 횟수와 손절 후 다음 달 수익 ----
    console.log(`\n=== [S1] 손절 발동 횟수와 손절 후 다음 달 수익(손절 체결일 종가 → 이후 ${S_NEXT_MONTH_DAYS}거래일 종가, 수정 종가 수익률; 양수 = 손절 뒤 오른 것 = 손절이 틀림, 음수 = 더 내림 = 손절이 맞음) ===`);
    {
      const yrs = (Date.parse(h.dataEnd) - Date.parse(from)) / 86_400_000 / 365.25;
      for (const [lb, ch] of [["손절 -20%(기본)", {}], ...RM1S_NB] as [string, Partial<RmsP>][]) {
        runS(rms, { ...RM1S_P0, ...ch }, cS, null, { lag: 1, detail: true });
        const ev = [...rmsLog], rv = ev.map(stopNext).filter((x) => Number.isFinite(x)), byY = new Map<string, number>();
        for (const e of ev) byY.set(CAL[e.c].slice(0, 4), (byY.get(CAL[e.c].slice(0, 4)) ?? 0) + 1);
        console.log(`${lb}: 발동 ${ev.length}건(연 평균 ${f2(ev.length / yrs)}건) | 손절 후 다음 달 수익 평균 ${f2(avg(rv) * 100)}%·중앙값 ${f2(median(rv) * 100)}% (${rv.length}건) | 양수(손절이 틀림) ${rv.filter((x) => x > 0).length}건 ${f2((rv.filter((x) => x > 0).length / Math.max(rv.length, 1)) * 100)}% · 음수(손절이 맞음) ${rv.filter((x) => x < 0).length}건 ${f2((rv.filter((x) => x < 0).length / Math.max(rv.length, 1)) * 100)}% | 연도별 ${[...byY.entries()].sort().map(([y, n]) => `${y} ${n}`).join(" · ")}`);
      }
    }
    // ---- [S3] 삼성전자·SK하이닉스 평균 비중(보유 일수 × 1/20 근사) ----
    console.log(`\n=== [S3] RM1S·RM1SC의 삼성전자·SK하이닉스 보유 일수와 평균 비중(RM1S 보유 일수 비율 × 1/${RM1S_P0.n}, 비중 표류·현금 무시 근사; RM1SC 코어는 DS6 코어 목표 비중 평균) ===`);
    {
      const coreRun = coreOf(2, undefined, 1, {}).run, base = runS(rms, RM1S_P0, cS, null, { lag: 1, detail: true }), nDays = base.dates.length, all = [...base.trades, ...base.open];
      for (const code of V3_WATCH) {
        const ct = base.contrib.get(code), wS = ct ? (ct.days / nDays) / RM1S_P0.n : 0;
        let wCore = 0, k = 0;
        for (let c = cS; c < CAL.length; c++) { const ev = [...coreRun.events].filter((e) => e.c <= c + 1).pop(); wCore += ev ? (ev.w[ev.set.indexOf(code)] ?? 0) : 0; k++; }
        const ts = all.filter((t) => t.code === code);
        console.log(`${label(code)} RM1S: 보유 일수 ${ct?.days ?? 0}/${nDays}일(구간 ${ts.length}건${ts.length ? `: ${ts.map((t) => `${CAL[t.entryC]}~${t.reason === "기간 끝 평가" ? "보유 중" : CAL[t.exitC]}`).slice(0, 6).join(", ")}` : ""}) | 평균 비중(근사): RM1S ${f2(wS * 100)}% | RM1SC = 코어 40% × ${f2((wCore / k) * 100)} + 위성 60% × ${f2(wS * 100)} = ${f2(0.4 * (wCore / k) * 100 + 0.6 * wS * 100)}%`);
      }
    }
    // ---- [S4] VB1 MDD 구간 ----
    console.log(`\n=== [S4] VB1 MDD 구간(${win.from}~${win.to}) 구간 수익·낙폭(정보용; VB1 앞선 기록: 구간 복리 -63.31% / MDD 64.17%, VB1C -47.89% / 48.78%) ===`);
    {
      console.log("| 전략 | 구간 복리 수익 % | 구간 내 낙폭 MDD % | 연속 전체 MDD % |\n|---|---|---|---|");
      for (const r of cmpRows) { const ws = winStat(r.run, win.from, win.to); console.log(`| ${r.nm} | ${f2(ws.tot)} | ${f2(ws.mdd)} | ${f2(h.st(r.run, Wx.FULL).mdd)} |`); }
    }
    // ---- [S5] 하루 지연(C) ----
    console.log(`\n=== [S5] 하루 지연(C 관문, 진입·청산·재조정 +1거래일) 연속 CAGR·MDD 변화 — 각 시험의 "지연 버전" 줄과 같은 값을 다시 모은 요약 ===`);
    {
      const dl = runS(rms, RM1S_P0, cS, null, { lag: 2, detail: true }), b = h.st(sRun, Wx.FULL), d2 = h.st(dl, Wx.FULL);
      console.log(`RM1S: 기준 ${f2(b.cagr)} / ${f2(b.mdd)} → 지연 ${f2(d2.cagr)} / ${f2(d2.mdd)} (CAGR ${sg(d2.cagr - b.cagr)}%p, MDD ${sg(d2.mdd - b.mdd)}%p)`);
      const dlC = combineN([sliceSl(coreOf(2, undefined, 2, {}).sl, from), slFromRun(dl)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run, bc = h.st(scRun, Wx.FULL), dc = h.st(dlC, Wx.FULL);
      console.log(`RM1SC: 기준 ${f2(bc.cagr)} / ${f2(bc.mdd)} → 지연 ${f2(dc.cagr)} / ${f2(dc.mdd)} (CAGR ${sg(dc.cagr - bc.cagr)}%p, MDD ${sg(dc.mdd - bc.mdd)}%p)`);
    }

  } else if (MODE === "vbstest") {
    await loadEqTables();
    requireStart();
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    if (V_START !== VS_START) throw new Error(`V_START=${V_START} ≠ 사전등록 ${VS_START} — 중단`);
    console.log(`저PBR 손절 시험 설정: ${V_CASE}, 시작 월말 ${V_START}, 데이터: K200P 17건 보정 적용 + 의심 종목-일 0% 처리 ${suspectLog.length}건(보정 후보 A), 소멸 관례 저PBR 시험(VB1)과 같음`);
    const vb1 = mkVB("VB1", VB1_P0, VB1_NB), vbs = mkVBS("VB1S", VB1S_P0, VB1S_NB);
    const cV = startOf(vbs, false), Wx = windowsV(cV), from = Wx.FULL.from;
    if (cV !== startOf(vb1, false)) throw new Error("VB1S 첫 신호일 ≠ VB1 — 중단");
    const sigSet = new Set(monthEndIdx.filter((c) => c > cV).map((c) => CAL[c]));
    console.log(`연속 평가 공통: 첫 신호일 ${CAL[cV]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(VB1S, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkS(vbs, "VB1S", trial, false, cV, Wx, "VB1S: VB1(BS1 적격 유니버스 중 PBR 하위 30종목 동일 비중, 하위 90위 안이면 유지, 월말 신호)과 같고, 보유 종목 종가가 진입 후 최고 종가 대비 -20% 이하면 다음 거래일 종가에 전량 매도(현금), 다음 월말 전까지 재진입·재배분 없음")));
    }
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(VB1SC, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkC(vbs, "VB1SC", trial, cV, Wx, "VB1SC: DS6 코어 40% + 위성 60% = VB1S, 월 리밸런스", sigSet)));
    }
    // ---- 기준 실행(보고용) ----
    const win = V3_MDD_WINDOW;
    const vb1Run = runS(vb1, VB1_P0, cV, null, { lag: 1, detail: true }), d13l = d13Of("LV1", cV, Wx).base.res.run, rmsc = rm1scOf(cV, Wx);
    const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, from), vb1c = combine2(coreFull, slFromRun(vb1Run), B5_CORE_W, CS_MOVE_COST).run;
    const sRun = verdicts.find((v) => v.id === "VB1S")?.run as SimRun, scRun = verdicts.find((v) => v.id === "VB1SC")?.run as SimRun;
    // ---- [R5] 나란히 비교 ----
    const cmpRows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13l }, { nm: "VB1", run: vb1Run }, { nm: "VB1C", run: vb1c }, { nm: "RM1SC", run: rmsc.res.run }, { nm: "VB1S", run: sRun }, { nm: "VB1SC", run: scRun }];
    console.log(`\n=== [R5] 같은 데이터(보정 적용 + 의심 종목-일 0% 처리) 기준 나란히 비교 (CAGR % / MDD %; 같은 시작일 ${from}~, RM1SC·DS13L은 같은 시작일로 새로 계산; DS6·VB1C는 일별 40:60 재조정, DS13L·RM1SC·VB1SC는 월 1회 재조정) ===`);
    console.log(`| 구간 | ${cmpRows.map((r) => r.nm).join(" | ")} |\n|---|${cmpRows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${cmpRows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    const fl = cmpRows.map((r) => ({ nm: r.nm, s: h.st(r.run, Wx.FULL) }));
    console.log(`\n=== [R6] 연 회전율 % / 비용 합계 %(연속) ===\n${fl.map((x) => `${x.nm} ${f2(x.s.turnover)} / ${f2(x.s.cost)}`).join(" | ")}`);
    // ---- [R3] 연도별 069500·DS6·DS13L 대비 ----
    const bh = BH_FROM(from);
    for (const [nm, run] of [["VB1S", sRun], ["VB1SC", scRun]] as [string, SimRun][]) {
      console.log(`\n=== [R3] ${nm} 연도별 수익률 % ===\n| 연도 | 069500 | DS6 | DS13L | ${nm} | ${nm} − 069500 %p | ${nm} − DS6 %p | ${nm} − DS13L %p |\n|---|---|---|---|---|---|---|---|`);
      const ex: number[][] = [[], [], []];
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const a = h.yearRet(bh, y), c6 = h.yearRet({ dates: b6.res.run.dates.filter((d) => d >= from), ret: b6.res.run.ret.filter((_, k) => b6.res.run.dates[k] >= from) }, y), cl = h.yearRet(d13l, y), cc = h.yearRet(run, y);
        ex[0].push(cc - a); ex[1].push(cc - c6); ex[2].push(cc - cl);
        console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cl)} | ${f2(cc)} | ${sg(cc - a)} | ${sg(cc - c6)} | ${sg(cc - cl)} |`);
      }
      console.log(`${nm} 승·패 연수: 069500 대비 승 ${ex[0].filter((x) => x > 0).length} / 패 ${ex[0].filter((x) => x < 0).length} (평균 ${sg(avg(ex[0]))}%p, 중앙값 ${sg(median(ex[0]))}%p) | DS6 대비 승 ${ex[1].filter((x) => x > 0).length} / 패 ${ex[1].filter((x) => x < 0).length} (평균 ${sg(avg(ex[1]))}%p) | DS13L 대비 승 ${ex[2].filter((x) => x > 0).length} / 패 ${ex[2].filter((x) => x < 0).length} (평균 ${sg(avg(ex[2]))}%p, 중앙값 ${sg(median(ex[2]))}%p)`);
    }
    // ---- [V1] 손절 발동 횟수와 손절 후 21거래일 수익 ----
    console.log(`\n=== [V1] 손절 발동 횟수와 손절 후 21거래일 수익(손절 체결일 종가 → 이후 ${S_NEXT_MONTH_DAYS}거래일 종가, 수정 종가 수익률; 양수 = 손절 뒤 오른 것 = 손절이 틀림, 음수 = 더 내림 = 손절이 맞음) ===`);
    {
      const yrs = (Date.parse(h.dataEnd) - Date.parse(from)) / 86_400_000 / 365.25;
      for (const [lb, ch] of [["손절 -20%(기본)", {}], ...VB1S_NB] as [string, Partial<VbsP>][]) {
        runS(vbs, { ...VB1S_P0, ...ch }, cV, null, { lag: 1, detail: true });
        const ev = [...vbsLog], rv = ev.map(stopNext).filter((x) => Number.isFinite(x)), byY = new Map<string, number>();
        for (const e of ev) byY.set(CAL[e.c].slice(0, 4), (byY.get(CAL[e.c].slice(0, 4)) ?? 0) + 1);
        console.log(`${lb}: 발동 ${ev.length}건(연 평균 ${f2(ev.length / yrs)}건) | 손절 후 21거래일 수익 평균 ${f2(avg(rv) * 100)}%·중앙값 ${f2(median(rv) * 100)}% (${rv.length}건) | 양수(손절이 틀림) ${rv.filter((x) => x > 0).length}건 ${f2((rv.filter((x) => x > 0).length / Math.max(rv.length, 1)) * 100)}% · 음수(손절이 맞음) ${rv.filter((x) => x < 0).length}건 ${f2((rv.filter((x) => x < 0).length / Math.max(rv.length, 1)) * 100)}% | 연도별 ${[...byY.entries()].sort().map(([y, n]) => `${y} ${n}`).join(" · ")}`);
      }
    }
    // ---- [V3] 삼성전자·SK하이닉스 평균 비중(보유 일수 × 1/30 근사) ----
    console.log(`\n=== [V3] VB1S·VB1SC의 삼성전자·SK하이닉스 보유 일수와 평균 비중(VB1S 보유 일수 비율 × 1/${VB1S_P0.n}, 비중 표류·현금 무시 근사; VB1SC 코어는 DS6 코어 목표 비중 평균) ===`);
    {
      const coreRun = coreOf(2, undefined, 1, {}).run, base = runS(vbs, VB1S_P0, cV, null, { lag: 1, detail: true }), nDays = base.dates.length, all = [...base.trades, ...base.open];
      for (const code of V3_WATCH) {
        const ct = base.contrib.get(code), wS = ct ? (ct.days / nDays) / VB1S_P0.n : 0;
        let wCore = 0, k = 0;
        for (let c = cV; c < CAL.length; c++) { const ev = [...coreRun.events].filter((e) => e.c <= c + 1).pop(); wCore += ev ? (ev.w[ev.set.indexOf(code)] ?? 0) : 0; k++; }
        const ts = all.filter((t) => t.code === code);
        console.log(`${label(code)} VB1S: 보유 일수 ${ct?.days ?? 0}/${nDays}일(구간 ${ts.length}건) | 평균 비중(근사): VB1S ${f2(wS * 100)}% | VB1SC = 코어 40% × ${f2((wCore / k) * 100)} + 위성 60% × ${f2(wS * 100)} = ${f2(0.4 * (wCore / k) * 100 + 0.6 * wS * 100)}%`);
      }
    }
    // ---- [V4] VB1 MDD 구간 ----
    console.log(`\n=== [V4] VB1 MDD 구간(${win.from}~${win.to}) 구간 수익·낙폭(정보용; VB1 앞선 기록: 구간 복리 -63.31% / MDD 64.17%, VB1C -47.89% / 48.78%) ===`);
    {
      console.log("| 전략 | 구간 복리 수익 % | 구간 내 낙폭 MDD % | 연속 전체 MDD % |\n|---|---|---|---|");
      for (const r of cmpRows) { const ws = winStat(r.run, win.from, win.to); console.log(`| ${r.nm} | ${f2(ws.tot)} | ${f2(ws.mdd)} | ${f2(h.st(r.run, Wx.FULL).mdd)} |`); }
    }
    // ---- [V5] 하루 지연(C) ----
    console.log(`\n=== [V5] 하루 지연(C 관문, 진입·청산·재조정 +1거래일) 연속 CAGR·MDD 변화 — 각 시험의 "지연 버전" 줄과 같은 값을 다시 모은 요약 ===`);
    {
      const dl = vbscOf(cV, Wx, { lag: 2 }), b = h.st(sRun, Wx.FULL), d2 = h.st(dl.sat, Wx.FULL), bc = h.st(scRun, Wx.FULL), dc = h.st(dl.res.run, Wx.FULL);
      console.log(`VB1S: 기준 ${f2(b.cagr)} / ${f2(b.mdd)} → 지연 ${f2(d2.cagr)} / ${f2(d2.mdd)} (CAGR ${sg(d2.cagr - b.cagr)}%p, MDD ${sg(d2.mdd - b.mdd)}%p)`);
      console.log(`VB1SC: 기준 ${f2(bc.cagr)} / ${f2(bc.mdd)} → 지연 ${f2(dc.cagr)} / ${f2(dc.mdd)} (CAGR ${sg(dc.cagr - bc.cagr)}%p, MDD ${sg(dc.mdd - bc.mdd)}%p)`);
    }
    // ---- [V6] 일간 상관 ----
    console.log(`\n=== [V6] 일간 수익률 상관계수(공통 구간 ${from}~${h.dataEnd}, 정보용) ===`);
    {
      const mkSer = (name: string, r: { dates: string[]; ret: number[] }): { name: string; m: Map<string, number> } => ({ name, m: new Map(r.dates.map((d, i2) => [d, r.ret[i2]])) });
      const ser = cmpRows.map((r) => mkSer(r.nm, r.run));
      const dd = sRun.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), n = xs.length, mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i2 = 0; i2 < n; i2++) { sxy += (xs[i2] - mx) * (ys[i2] - my); sxx += (xs[i2] - mx) ** 2; syy += (ys[i2] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      console.log(`공통 ${dd.length}일\n| | ${ser.map((x) => x.name).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
      for (const x of ser) console.log(`| ${x.name} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
    }
  } else if (MODE === "cmtest") {
    await loadEqTables();
    requireStart();
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    if (V_START !== CM_START) throw new Error(`V_START=${V_START} ≠ 사전등록 ${CM_START} — 중단`);
    console.log(`복합(저PBR + 잔차 모멘텀) 시험 설정: ${V_CASE}, 시작 월말 ${V_START}, 데이터: K200P 17건 보정 적용 + 의심 종목-일 0% 처리 ${suspectLog.length}건(보정 후보 A), 소멸 관례 저PBR 시험(VB1)과 같음, 코어 없음(단독 전략)`);
    const vb1 = mkVB("VB1", VB1_P0, VB1_NB), cm1 = mkCM("CM1", CM1_P0, CM1_NB), cms = mkCMS("CM1S", CM1S_P0, CM1S_NB);
    const cV = startOf(cm1, false), Wx = windowsV(cV), from = Wx.FULL.from;
    if (cV !== startOf(vb1, false) || cV !== startOf(cms, false)) throw new Error("CM1·CM1S 첫 신호일 ≠ VB1 — 중단");
    console.log(`연속 평가 공통: 첫 신호일 ${CAL[cV]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(CM1, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkS(cm1, "CM1", trial, false, cV, Wx, "CM1: VB1 유니버스(BS1 적격 전 종목 PIT) 중 PBR 가능·RM1 점수 가능 종목의 (PBR 순위 + 잔차 모멘텀 순위) ÷ 2 상위 30종목 동일 비중, 평균 순위 60 안이면 유지, 월말 신호, 코어 없음")));
    }
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(CM1S, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkS(cms, "CM1S", trial, false, cV, Wx, "CM1S: CM1과 같고, 보유 종목 종가가 진입 후 최고 종가 대비 -20% 이하면 다음 거래일 종가에 전량 매도(현금), 다음 월말 전까지 재진입·재배분 없음")));
    }
    // ---- 기준 실행(보고용) ----
    const win = V3_MDD_WINDOW;
    const vb1Run = runS(vb1, VB1_P0, cV, null, { lag: 1, detail: true }), rm1Run = runS(RM1, RM1.P0, cV, null, { lag: 1, detail: true }), d13l = d13Of("LV1", cV, Wx).base.res.run, rmsc = rm1scOf(cV, Wx);
    const c1Run = verdicts.find((v) => v.id === "CM1")?.run as SimRun, csRun = verdicts.find((v) => v.id === "CM1S")?.run as SimRun;
    // ---- [R5] 나란히 비교 ----
    const cmpRows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13l }, { nm: "RM1SC", run: rmsc.res.run }, { nm: "VB1", run: vb1Run }, { nm: "RM1", run: rm1Run }, { nm: "CM1", run: c1Run }, { nm: "CM1S", run: csRun }];
    console.log(`\n=== [R5] 같은 데이터(보정 적용 + 의심 종목-일 0% 처리) 기준 나란히 비교 (CAGR % / MDD %; 같은 시작일 ${from}~, RM1SC·RM1·DS13L은 같은 시작일로 새로 계산; DS6은 일별 40:60 재조정, DS13L·RM1SC는 월 1회 재조정; VB1·RM1·CM1·CM1S는 코어 없는 단독 전략) ===`);
    console.log(`| 구간 | ${cmpRows.map((r) => r.nm).join(" | ")} |\n|---|${cmpRows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${cmpRows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    const fl = cmpRows.map((r) => ({ nm: r.nm, s: h.st(r.run, Wx.FULL) }));
    console.log(`\n=== [R6] 연 회전율 % / 비용 합계 %(연속) ===\n${fl.map((x) => `${x.nm} ${f2(x.s.turnover)} / ${f2(x.s.cost)}`).join(" | ")}`);
    // ---- [R3] 연도별 069500·DS6·DS13L 대비 ----
    const bh = BH_FROM(from);
    for (const [nm, run] of [["CM1", c1Run], ["CM1S", csRun]] as [string, SimRun][]) {
      console.log(`\n=== [R3] ${nm} 연도별 수익률 % ===\n| 연도 | 069500 | DS6 | DS13L | ${nm} | ${nm} − 069500 %p | ${nm} − DS6 %p | ${nm} − DS13L %p |\n|---|---|---|---|---|---|---|---|`);
      const ex: number[][] = [[], [], []];
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const a = h.yearRet(bh, y), c6 = h.yearRet({ dates: b6.res.run.dates.filter((d) => d >= from), ret: b6.res.run.ret.filter((_, k) => b6.res.run.dates[k] >= from) }, y), cl = h.yearRet(d13l, y), cc = h.yearRet(run, y);
        ex[0].push(cc - a); ex[1].push(cc - c6); ex[2].push(cc - cl);
        console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cl)} | ${f2(cc)} | ${sg(cc - a)} | ${sg(cc - c6)} | ${sg(cc - cl)} |`);
      }
      console.log(`${nm} 승·패 연수: 069500 대비 승 ${ex[0].filter((x) => x > 0).length} / 패 ${ex[0].filter((x) => x < 0).length} (평균 ${sg(avg(ex[0]))}%p, 중앙값 ${sg(median(ex[0]))}%p) | DS6 대비 승 ${ex[1].filter((x) => x > 0).length} / 패 ${ex[1].filter((x) => x < 0).length} (평균 ${sg(avg(ex[1]))}%p) | DS13L 대비 승 ${ex[2].filter((x) => x > 0).length} / 패 ${ex[2].filter((x) => x < 0).length} (평균 ${sg(avg(ex[2]))}%p, 중앙값 ${sg(median(ex[2]))}%p)`);
    }
    // ---- [V1] 손절 발동 횟수와 손절 후 21거래일 수익(CM1S) ----
    console.log(`\n=== [V1] CM1S 손절 발동 횟수와 손절 후 21거래일 수익(손절 체결일 종가 → 이후 ${S_NEXT_MONTH_DAYS}거래일 종가, 수정 종가 수익률; 양수 = 손절 뒤 오른 것 = 손절이 틀림, 음수 = 더 내림 = 손절이 맞음) ===`);
    {
      const yrs = (Date.parse(h.dataEnd) - Date.parse(from)) / 86_400_000 / 365.25;
      for (const [lb, ch] of [["손절 -20%(기본)", {}], ...CM1S_NB] as [string, Partial<CmP>][]) {
        runS(cms, { ...CM1S_P0, ...ch }, cV, null, { lag: 1, detail: true });
        const ev = [...cmsLog], rv = ev.map(stopNext).filter((x) => Number.isFinite(x)), byY = new Map<string, number>();
        for (const e of ev) byY.set(CAL[e.c].slice(0, 4), (byY.get(CAL[e.c].slice(0, 4)) ?? 0) + 1);
        console.log(`${lb}: 발동 ${ev.length}건(연 평균 ${f2(ev.length / yrs)}건) | 손절 후 21거래일 수익 평균 ${f2(avg(rv) * 100)}%·중앙값 ${f2(median(rv) * 100)}% (${rv.length}건) | 양수(손절이 틀림) ${rv.filter((x) => x > 0).length}건 ${f2((rv.filter((x) => x > 0).length / Math.max(rv.length, 1)) * 100)}% · 음수(손절이 맞음) ${rv.filter((x) => x < 0).length}건 ${f2((rv.filter((x) => x < 0).length / Math.max(rv.length, 1)) * 100)}% | 연도별 ${[...byY.entries()].sort().map(([y, n]) => `${y} ${n}`).join(" · ")}`);
      }
    }
    // ---- [V3] 삼성전자·SK하이닉스 평균 비중(보유 일수 × 1/30 근사) ----
    console.log(`\n=== [V3] CM1·CM1S의 삼성전자·SK하이닉스 보유 일수와 평균 비중(보유 일수 비율 × 1/${CM1_P0.n}, 비중 표류·현금 무시 근사; 코어 없음) ===`);
    {
      const bC = runS(cm1, CM1_P0, cV, null, { lag: 1, detail: true }), bS = runS(cms, CM1S_P0, cV, null, { lag: 1, detail: true }), nDays = bC.dates.length;
      for (const code of V3_WATCH) {
        const a = bC.contrib.get(code), b = bS.contrib.get(code);
        console.log(`${label(code)} CM1: 보유 일수 ${a?.days ?? 0}/${nDays}일(구간 ${[...bC.trades, ...bC.open].filter((t) => t.code === code).length}건) 평균 비중(근사) ${f2((((a?.days ?? 0) / nDays) / CM1_P0.n) * 100)}% | CM1S: 보유 일수 ${b?.days ?? 0}/${nDays}일(구간 ${[...bS.trades, ...bS.open].filter((t) => t.code === code).length}건) 평균 비중(근사) ${f2((((b?.days ?? 0) / nDays) / CM1_P0.n) * 100)}%`);
      }
    }
    // ---- [V4] VB1 MDD 구간 ----
    console.log(`\n=== [V4] VB1 MDD 구간(${win.from}~${win.to}) 구간 수익·낙폭(정보용; VB1 앞선 기록: 구간 복리 -63.31% / MDD 64.17%) ===`);
    {
      console.log("| 전략 | 구간 복리 수익 % | 구간 내 낙폭 MDD % | 연속 전체 MDD % |\n|---|---|---|---|");
      for (const r of cmpRows) { const ws = winStat(r.run, win.from, win.to); console.log(`| ${r.nm} | ${f2(ws.tot)} | ${f2(ws.mdd)} | ${f2(h.st(r.run, Wx.FULL).mdd)} |`); }
    }
    // ---- [V5] 하루 지연(C) ----
    console.log(`\n=== [V5] 하루 지연(C 관문, 진입·청산 +1거래일) 연속 CAGR·MDD 변화 — 각 시험의 "지연 버전" 줄과 같은 값을 다시 모은 요약 ===`);
    {
      for (const [nm, def, P0, base] of [["CM1", cm1, CM1_P0, c1Run], ["CM1S", cms, CM1S_P0, csRun]] as [string, Strat<CmP>, CmP, SimRun][]) {
        const d2 = h.st(runS(def, P0, cV, null, { lag: 2, detail: true }), Wx.FULL), b = h.st(base, Wx.FULL);
        console.log(`${nm}: 기준 ${f2(b.cagr)} / ${f2(b.mdd)} → 지연 ${f2(d2.cagr)} / ${f2(d2.mdd)} (CAGR ${sg(d2.cagr - b.cagr)}%p, MDD ${sg(d2.mdd - b.mdd)}%p)`);
      }
    }
    // ---- [V6] 일간 상관 ----
    console.log(`\n=== [V6] 일간 수익률 상관계수(공통 구간 ${from}~${h.dataEnd}, 정보용) ===`);
    {
      const mkSer = (name: string, r: { dates: string[]; ret: number[] }): { name: string; m: Map<string, number> } => ({ name, m: new Map(r.dates.map((d, i2) => [d, r.ret[i2]])) });
      const ser = cmpRows.map((r) => mkSer(r.nm, r.run));
      const dd = c1Run.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), n = xs.length, mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i2 = 0; i2 < n; i2++) { sxy += (xs[i2] - mx) * (ys[i2] - my); sxx += (xs[i2] - mx) ** 2; syy += (ys[i2] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      console.log(`공통 ${dd.length}일\n| | ${ser.map((x) => x.name).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
      for (const x of ser) console.log(`| ${x.name} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
    }
    // ---- [C1] 평균 PBR·금융주 비중 · [C2] 후보 집합 크기 ----
    console.log(`\n=== [C1] 보유 종목 평균 PBR · 금융주 비중(월말 신호일 목표 종목, 근사: 이전 목표 = 보유; 금융 = KSIC ${Q_FIN_KSIC.join("·")}) ===`);
    {
      for (const [nm, pt] of [["CM1", pathTgG(cm1, cV)], ["VB1", pathTgG(vb1, cV)], ["RM1", pathTgG(RM1, cV)]] as [string, { c: number; t: Map<string, number> }[]][]) {
        const pv: number[] = [];
        let nFin = 0, nAll = 0, nSigFin = 0;
        for (const { c, t } of pt) {
          let nf = 0;
          for (const code of t.keys()) {
            const x = pbrAt(c, h.byCode.get(code) as S, VB1_P0.maxAge);
            if (x.why === "ok") pv.push(x.pbr);
            nAll++; if ((Q_FIN_KSIC as readonly string[]).includes((indOf.get(code) ?? "").slice(0, 2))) { nFin++; nf++; }
          }
          if (nf > 0) nSigFin++;
        }
        console.log(`${nm}: 평균 PBR ${f2(avg(pv))}(중앙값 ${f2(median(pv))}, PBR 계산 ${pv.length}/${nAll}건) | 금융주 비중 ${f2((nFin / Math.max(nAll, 1)) * 100)}%(보유 종목-월 ${nAll}건 중 ${nFin}건, 금융주가 1개 이상인 신호일 ${nSigFin}/${pt.length})`);
      }
    }
    console.log(`\n=== [C2] 후보 집합 크기(BS1 적격 ∩ PBR 있음 ∩ RM1 점수 있음, 월말 신호일 ${monthEndIdx.filter((x) => x >= cV).length}개) ===`);
    {
      const sz = monthEndIdx.filter((x) => x >= cV).map((c) => cmRows(c).length);
      console.log(`최소 ${Math.min(...sz)} · 평균 ${f2(avg(sz))} · 최대 ${Math.max(...sz)} | 30개 미만 ${sz.filter((x) => x < CM1_P0.n).length}개월`);
    }
  } else if (MODE === "dvtest") {
    await loadEqTables();
    await loadDiv();
    await loadRoe();
    requireStart();
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    if (!DV_START || V_START !== DV_START) throw new Error(`V_START=${V_START} ≠ 사전등록 ${DV_START || "미확정"} — 중단`);
    if (V_CASE !== "C2") throw new Error(`구간 케이스 ${V_CASE} ≠ C2(두 구간) — 중단`);
    console.log(`배당 시험 설정: ${V_CASE}(두 구간, B는 두 구간 모두 069500 우위), 시작 월말 ${V_START}, 데이터: K200P 17건 보정 적용 + 의심 종목-일 0% 처리 ${suspectLog.length}건(보정 후보 A), 소멸 관례 저PBR·ROE 시험과 같음, DV1 = 코어 없음(단독) · DV1C = DS6 코어 40% + DV1 60% 월 리밸런스`);
    const dv1 = mkDV("DV1", DV1_P0, DV_NB), cD = startOf(dv1, false), Wx = windowsV(cD), from = Wx.FULL.from;
    const sigSet = new Set(monthEndIdx.filter((c) => c > cD).map((c) => CAL[c]));
    console.log(`연속 평가 공통: 첫 신호일 ${CAL[cD]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(DV1, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkS(dv1, "DV1", trial, false, cD, Wx, "DV1: BS1 적격 전 종목 PIT 중 배당 연속성(직전 3개 사업연도 보통주 주당 현금배당금 모두 > 0 ∧ 순이익 TTM > 0 ∧ 자본 > 0)을 만족하는 종목의 배당수익률(가장 최근 접수 사업연도 보통주 주당 현금배당금 ÷ 월말 종가) 상위 30종목 동일 비중, 순위 60 안이면 유지, 접수일 다음 거래일부터 반영·접수 후 400일 초과 제외, 월말 신호·다음 거래일 종가 체결, 코어 없음")));
    }
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(DV1C, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkC(dv1, "DV1C", trial, cD, Wx, "DV1C: DS6 코어 40% + 위성 60% = DV1, 월 리밸런스", sigSet)));
    }
    // ---- 기준 실행(보고용) ----
    const win = V3_MDD_WINDOW, vb1 = mkVB("VB1", VB1_P0, VB1_NB), qv1 = mkQ("QV1", QV1_P0, QV1_NB);
    const vb1Run = runS(vb1, VB1_P0, cD, null, { lag: 1, detail: true }), rm1Run = runS(RM1, RM1.P0, cD, null, { lag: 1, detail: true }), qvRun = runS(qv1, QV1_P0, cD, null, { lag: 1, detail: true }), d13l = d13Of("LV1", cD, Wx).base.res.run, rmsc = rm1scOf(cD, Wx);
    const gRun = verdicts.find((v) => v.id === "DV1")?.run as SimRun, cRun = verdicts.find((v) => v.id === "DV1C")?.run as SimRun;
    // ---- [R5] 나란히 비교 ----
    const cmpRows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13l }, { nm: "RM1SC", run: rmsc.res.run }, { nm: "VB1", run: vb1Run }, { nm: "QV1", run: qvRun }, { nm: "DV1", run: gRun }, { nm: "DV1C", run: cRun }];
    console.log(`\n=== [R5] 같은 데이터(보정 적용 + 의심 종목-일 0% 처리) 기준 나란히 비교 (CAGR % / MDD %; 같은 시작일 ${from}~, 두 구간, RM1SC·DS13L·VB1·QV1은 같은 시작일로 새로 계산; DS6은 일별 40:60 재조정, DS13L·RM1SC·DV1C는 월 1회 재조정; VB1·QV1·DV1은 코어 없는 단독 전략) ===`);
    console.log(`| 구간 | ${cmpRows.map((r) => r.nm).join(" | ")} |\n|---|${cmpRows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${cmpRows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    const fl = cmpRows.map((r) => ({ nm: r.nm, s: h.st(r.run, Wx.FULL) }));
    console.log(`\n=== [R6] 연 회전율 % / 비용 합계 %(연속) ===\n${fl.map((x) => `${x.nm} ${f2(x.s.turnover)} / ${f2(x.s.cost)}`).join(" | ")}`);
    // ---- [R3] 연도별 069500·DS6·DS13L 대비 ----
    const bh = BH_FROM(from);
    for (const [nm, run] of [["DV1", gRun], ["DV1C", cRun]] as [string, SimRun][]) {
      console.log(`\n=== [R3] ${nm} 연도별 수익률 % ===\n| 연도 | 069500 | DS6 | DS13L | ${nm} | ${nm} − 069500 %p | ${nm} − DS6 %p | ${nm} − DS13L %p |\n|---|---|---|---|---|---|---|---|`);
      const ex: number[][] = [[], [], []];
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const a = h.yearRet(bh, y), c6 = h.yearRet({ dates: b6.res.run.dates.filter((d) => d >= from), ret: b6.res.run.ret.filter((_, k) => b6.res.run.dates[k] >= from) }, y), cl = h.yearRet(d13l, y), cc = h.yearRet(run, y);
        ex[0].push(cc - a); ex[1].push(cc - c6); ex[2].push(cc - cl);
        console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cl)} | ${f2(cc)} | ${sg(cc - a)} | ${sg(cc - c6)} | ${sg(cc - cl)} |`);
      }
      console.log(`${nm} 승·패 연수: 069500 대비 승 ${ex[0].filter((x) => x > 0).length} / 패 ${ex[0].filter((x) => x < 0).length} (평균 ${sg(avg(ex[0]))}%p, 중앙값 ${sg(median(ex[0]))}%p) | DS6 대비 승 ${ex[1].filter((x) => x > 0).length} / 패 ${ex[1].filter((x) => x < 0).length} (평균 ${sg(avg(ex[1]))}%p) | DS13L 대비 승 ${ex[2].filter((x) => x > 0).length} / 패 ${ex[2].filter((x) => x < 0).length} (평균 ${sg(avg(ex[2]))}%p, 중앙값 ${sg(median(ex[2]))}%p)`);
    }
    // ---- [V3] 삼성전자·SK하이닉스 평균 비중 ----
    console.log(`\n=== [V3] DV1·DV1C의 삼성전자·SK하이닉스 보유 여부와 평균 목표 비중(월말 신호일 목표, 근사: 이전 목표 = 보유; DV1C = 코어 40% × 코어 내 비중 + 위성 60% × DV1 비중) ===`);
    {
      const coreRun = coreOf(2, undefined, 1, {}).run, pt = pathTgG(dv1, cD), all = [...gRun.trades, ...((gRun as RebalRun).open ?? [])];
      for (const code of V3_WATCH) {
        let nHold = 0, wS = 0, wCore = 0;
        for (const { c, t } of pt) { const w = t.get(code) ?? 0; if (w > 0) nHold++; wS += w; const ev = [...coreRun.events].filter((e) => e.c <= c + 1).pop(); wCore += ev ? (ev.w[ev.set.indexOf(code)] ?? 0) : 0; }
        const n = pt.length, ts = all.filter((t) => t.code === code);
        console.log(`${label(code)} DV1: 월말 목표 보유 ${nHold}/${n}개 신호일(구간 ${ts.length}건${ts.length ? `: ${ts.map((t) => `${CAL[t.entryC]}~${t.reason === "기간 끝 평가" ? "보유 중" : CAL[t.exitC]}`).slice(0, 6).join(", ")}` : ""}) | 평균 목표 비중(계좌 기준 %): DV1 ${f2((wS / n) * 100)} | DV1C = 코어 40% × ${f2((wCore / n) * 100)} + 위성 60% × ${f2((wS / n) * 100)} = ${f2(0.4 * (wCore / n) * 100 + 0.6 * (wS / n) * 100)}%`);
      }
    }
    // ---- [V4] VB1 MDD 구간 ----
    console.log(`\n=== [V4] VB1 MDD 구간(${win.from}~${win.to}) 구간 수익·낙폭(정보용; VB1 앞선 기록: 구간 복리 -63.31% / MDD 64.17%) ===`);
    {
      console.log("| 전략 | 구간 복리 수익 % | 구간 내 낙폭 MDD % | 연속 전체 MDD % |\n|---|---|---|---|");
      for (const r of cmpRows) { const ws = winStat(r.run, win.from, win.to); console.log(`| ${r.nm} | ${f2(ws.tot)} | ${f2(ws.mdd)} | ${f2(h.st(r.run, Wx.FULL).mdd)} |`); }
    }
    // ---- [V5] 하루 지연(C) ----
    console.log(`\n=== [V5] 하루 지연(C 관문, 진입·청산·재조정 +1거래일) 연속 CAGR·MDD 변화 — 각 시험의 "지연 버전" 줄과 같은 값을 다시 모은 요약 ===`);
    {
      const dl = runS(dv1, DV1_P0, cD, null, { lag: 2, detail: true }), b = h.st(gRun, Wx.FULL), d2 = h.st(dl, Wx.FULL);
      console.log(`DV1: 기준 ${f2(b.cagr)} / ${f2(b.mdd)} → 지연 ${f2(d2.cagr)} / ${f2(d2.mdd)} (CAGR ${sg(d2.cagr - b.cagr)}%p, MDD ${sg(d2.mdd - b.mdd)}%p)`);
      const dlC = combineN([sliceSl(coreOf(2, undefined, 2, {}).sl, from), slFromRun(dl)], [DV1C_W[0], DV1C_W[1]], CS_MOVE_COST, sigSet).run, bc = h.st(cRun, Wx.FULL), dc = h.st(dlC, Wx.FULL);
      console.log(`DV1C: 기준 ${f2(bc.cagr)} / ${f2(bc.mdd)} → 지연 ${f2(dc.cagr)} / ${f2(dc.mdd)} (CAGR ${sg(dc.cagr - bc.cagr)}%p, MDD ${sg(dc.mdd - bc.mdd)}%p)`);
    }
    // ---- [V6] 일간 상관 ----
    console.log(`\n=== [V6] 일간 수익률 상관계수(공통 구간 ${from}~${h.dataEnd}, 정보용; VB1·QV1·RM1 포함) ===`);
    {
      const mkSer = (name: string, r: { dates: string[]; ret: number[] }): { name: string; m: Map<string, number> } => ({ name, m: new Map(r.dates.map((d, i2) => [d, r.ret[i2]])) });
      const ser = [...cmpRows, { nm: "RM1", run: rm1Run }].map((r) => mkSer(r.nm, r.run));
      const dd = gRun.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), n = xs.length, mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i2 = 0; i2 < n; i2++) { sxy += (xs[i2] - mx) * (ys[i2] - my); sxx += (xs[i2] - mx) ** 2; syy += (ys[i2] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      console.log(`공통 ${dd.length}일\n| | ${ser.map((x) => x.name).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
      for (const x of ser) console.log(`| ${x.name} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
    }
    // ---- [D1] 평균 배당수익률·PBR · 금융주·지주사 비중 ----
    console.log(`\n=== [D1] 보유 종목 평균 배당수익률·PBR · 금융주·지주사 비중(월말 신호일 목표 종목, 근사: 이전 목표 = 보유; 금융 = KSIC ${Q_FIN_KSIC.join("·")}, 지주사 = 종목명에 "홀딩스"·"지주"·"Holdings" 포함(이름 기반 근사)) ===`);
    {
      for (const [nm, pt] of [["DV1", pathTgG(dv1, cD)], ["VB1", pathTgG(vb1, cD)], ["QV1", pathTgG(qv1, cD)]] as [string, { c: number; t: Map<string, number> }[]][]) {
        const yv: number[] = [], pv: number[] = [];
        let nFin = 0, nHold = 0, nAll = 0;
        for (const { c, t } of pt) {
          const yl = new Map(dvRowsAt(c, DV1_P0).map((x) => [x.code, x.yld] as [string, number]));
          for (const code of t.keys()) {
            const y0 = yl.get(code), x = pbrAt(c, h.byCode.get(code) as S, VB1_P0.maxAge);
            if (y0 !== undefined) yv.push(y0);
            if (x.why === "ok") pv.push(x.pbr);
            nAll++;
            if ((Q_FIN_KSIC as readonly string[]).includes((indOf.get(code) ?? "").slice(0, 2))) nFin++;
            if (/홀딩스|지주|Holdings/i.test(label(code))) nHold++;
          }
        }
        console.log(`${nm}: 배당수익률 30% 초과 보유 종목-월 ${yv.filter((x) => x > 0.3).length}건 · 100% 초과 ${yv.filter((x) => x > 1).length}건 · 최댓값 ${f2(Math.max(...yv, 0) * 100)}%(액면분할 직후 미보정·단위 오류 이상치 영향 확인용, 정의는 바꾸지 않음)
${nm}: 평균 배당수익률 ${f2(avg(yv) * 100)}%(중앙값 ${f2(median(yv) * 100)}%, 계산 ${yv.length}/${nAll}건) | 평균 PBR ${f2(avg(pv))}(중앙값 ${f2(median(pv))}, PBR 계산 ${pv.length}/${nAll}건) | 금융주 비중 ${f2((nFin / Math.max(nAll, 1)) * 100)}%(보유 종목-월 ${nAll}건 중 ${nFin}건) | 지주사 비중 ${f2((nHold / Math.max(nAll, 1)) * 100)}%(${nHold}건)`);
      }
    }
    // ---- [D2] 후보 집합 크기 · [D3] 제외 종목-월 비율 ----
    console.log(`\n=== [D2] 후보 집합 크기(월말 신호일 ${monthEndIdx.filter((x) => x >= cD).length}개) · [D3] 제외 종목-월 비율(BS1 적격 종목-월 기준) ===`);
    {
      const days = monthEndIdx.filter((x) => x >= cD), s1 = days.map((c) => dvRowsAt(c, DV1_P0).length);
      console.log(`DV1 후보 수: 최소 ${Math.min(...s1)} · 평균 ${f2(avg(s1))} · 최대 ${Math.max(...s1)} | ${DV1_P0.n}개 미만 월 ${s1.filter((x) => x < DV1_P0.n).length}개`);
      let nAll = 0, nOk = 0, nNoDiv = 0, nNoCont = 0, nRoe = 0;
      const whyD = new Map<string, number>();
      for (const c of days) {
        const d = CAL[c];
        for (const code of bsElig(c, B5_BS_P0)) {
          nAll++;
          const o = divAt(code, d, DV1_P0.maxAge);
          if (o.why !== "ok") { nNoDiv++; whyD.set(o.why, (whyD.get(o.why) ?? 0) + 1); continue; }
          if (!((o.dps as number) > 0 && (o.d1 ?? 0) > 0 && (o.d2 ?? 0) > 0)) { nNoCont++; continue; }
          if (roeOf(code, d, DV1_P0.maxAge).why !== "ok") { nRoe++; continue; }
          nOk++;
        }
      }
      const pc = (x: number): string => `${f2((x / Math.max(nAll, 1)) * 100)}%`;
      console.log(`적격 종목-월 ${nAll}건 중 후보 ${nOk}건 ${pc(nOk)} | 제외: 배당 계산 불가 ${nNoDiv}건 ${pc(nNoDiv)}(${[...whyD.entries()].sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(" · ")}) · 연속성 불충족(무배당·3년 중 하나라도 배당 ≤ 0) ${nNoCont}건 ${pc(nNoCont)} · 순이익 TTM ≤ 0 또는 자본 ≤ 0 등 ROE 불가 ${nRoe}건 ${pc(nRoe)}`);
    }
  } else if (MODE === "egtest") {
    await loadEqTables();
    await loadRoe();
    requireStart();
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    if (!EG_START || V_START !== EG_START) throw new Error(`V_START=${V_START} ≠ 사전등록 ${EG_START || "미확정"} — 중단`);
    if (V_CASE !== "C2") throw new Error(`구간 케이스 ${V_CASE} ≠ C2(두 구간) — 중단`);
    console.log(`ROE 변화 시험 설정: ${V_CASE}(두 구간, B는 두 구간 모두 069500 우위), 시작 월말 ${V_START}, 데이터: K200P 17건 보정 적용 + 의심 종목-일 0% 처리 ${suspectLog.length}건(보정 후보 A), 소멸 관례 저PBR·ROE 시험과 같음, 코어 없음(단독 전략)`);
    const eg1 = mkEG("EG1", EG1_P0, EG_NB, false), egm1 = mkEG("EGM1", EGM1_P0, EG_NB, true);
    const cV = startOf(eg1, false), Wx = windowsV(cV), from = Wx.FULL.from;
    if (cV !== startOf(egm1, false)) throw new Error("EG1·EGM1 첫 신호일 불일치 — 중단");
    console.log(`연속 평가 공통: 첫 신호일 ${CAL[cV]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(EG1, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkS(eg1, "EG1", trial, false, cV, Wx, "EG1: BS1 적격 전 종목 PIT 중 ROE(TTM, 지금)·ROE(TTM, 12개월 전) 둘 다 계산되는 종목(순이익 TTM > 0, 자본 > 0)의 ROE 변화 상위 30종목 동일 비중, 순위 60 안이면 유지, 월말 신호, 코어 없음")));
    }
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(EGM1, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkS(egm1, "EGM1", trial, false, cV, Wx, "EGM1: EG1 후보 중 RM1 점수도 계산되는 종목의 (ROE 변화 순위 + 잔차 모멘텀 순위) ÷ 2 상위 30종목 동일 비중, 평균 순위 60 안이면 유지, 월말 신호, 코어 없음")));
    }
    // ---- 기준 실행(보고용) ----
    const win = V3_MDD_WINDOW, vb1 = mkVB("VB1", VB1_P0, VB1_NB), qv1 = mkQ("QV1", QV1_P0, QV1_NB), cm1 = mkCM("CM1", CM1_P0, CM1_NB);
    const vb1Run = runS(vb1, VB1_P0, cV, null, { lag: 1, detail: true }), rm1Run = runS(RM1, RM1.P0, cV, null, { lag: 1, detail: true }), qvRun = runS(qv1, QV1_P0, cV, null, { lag: 1, detail: true }), cm1Run = runS(cm1, CM1_P0, cV, null, { lag: 1, detail: true }), d13l = d13Of("LV1", cV, Wx).base.res.run, rmsc = rm1scOf(cV, Wx);
    const gRun = verdicts.find((v) => v.id === "EG1")?.run as SimRun, mRun = verdicts.find((v) => v.id === "EGM1")?.run as SimRun;
    // ---- [R5] 나란히 비교 ----
    const cmpRows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13l }, { nm: "RM1SC", run: rmsc.res.run }, { nm: "VB1", run: vb1Run }, { nm: "RM1", run: rm1Run }, { nm: "QV1", run: qvRun }, { nm: "EG1", run: gRun }, { nm: "EGM1", run: mRun }];
    console.log(`\n=== [R5] 같은 데이터(보정 적용 + 의심 종목-일 0% 처리) 기준 나란히 비교 (CAGR % / MDD %; 같은 시작일 ${from}~, 두 구간, RM1SC·RM1·DS13L·VB1·QV1은 같은 시작일로 새로 계산; DS6은 일별 40:60 재조정, DS13L·RM1SC는 월 1회 재조정; VB1·RM1·QV1·EG1·EGM1은 코어 없는 단독 전략) ===`);
    console.log(`| 구간 | ${cmpRows.map((r) => r.nm).join(" | ")} |\n|---|${cmpRows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${cmpRows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    const fl = cmpRows.map((r) => ({ nm: r.nm, s: h.st(r.run, Wx.FULL) }));
    console.log(`\n=== [R6] 연 회전율 % / 비용 합계 %(연속) ===\n${fl.map((x) => `${x.nm} ${f2(x.s.turnover)} / ${f2(x.s.cost)}`).join(" | ")}`);
    // ---- [R3] 연도별 069500·DS6·DS13L 대비 ----
    const bh = BH_FROM(from);
    for (const [nm, run] of [["EG1", gRun], ["EGM1", mRun]] as [string, SimRun][]) {
      console.log(`\n=== [R3] ${nm} 연도별 수익률 % ===\n| 연도 | 069500 | DS6 | DS13L | ${nm} | ${nm} − 069500 %p | ${nm} − DS6 %p | ${nm} − DS13L %p |\n|---|---|---|---|---|---|---|---|`);
      const ex: number[][] = [[], [], []];
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const a = h.yearRet(bh, y), c6 = h.yearRet({ dates: b6.res.run.dates.filter((d) => d >= from), ret: b6.res.run.ret.filter((_, k) => b6.res.run.dates[k] >= from) }, y), cl = h.yearRet(d13l, y), cc = h.yearRet(run, y);
        ex[0].push(cc - a); ex[1].push(cc - c6); ex[2].push(cc - cl);
        console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cl)} | ${f2(cc)} | ${sg(cc - a)} | ${sg(cc - c6)} | ${sg(cc - cl)} |`);
      }
      console.log(`${nm} 승·패 연수: 069500 대비 승 ${ex[0].filter((x) => x > 0).length} / 패 ${ex[0].filter((x) => x < 0).length} (평균 ${sg(avg(ex[0]))}%p, 중앙값 ${sg(median(ex[0]))}%p) | DS6 대비 승 ${ex[1].filter((x) => x > 0).length} / 패 ${ex[1].filter((x) => x < 0).length} (평균 ${sg(avg(ex[1]))}%p) | DS13L 대비 승 ${ex[2].filter((x) => x > 0).length} / 패 ${ex[2].filter((x) => x < 0).length} (평균 ${sg(avg(ex[2]))}%p, 중앙값 ${sg(median(ex[2]))}%p)`);
    }
    // ---- [V3] 삼성전자·SK하이닉스 평균 비중(보유 일수 × 1/30 근사) ----
    console.log(`\n=== [V3] EG1·EGM1의 삼성전자·SK하이닉스 보유 일수와 평균 비중(보유 일수 비율 × 1/${EG1_P0.n}, 비중 표류·현금 무시 근사; 코어 없음) ===`);
    {
      const nDays = (gRun as unknown as RebalRun).dates.length;
      for (const code of V3_WATCH) {
        const a = (gRun as unknown as RebalRun).contrib.get(code), b = (mRun as unknown as RebalRun).contrib.get(code);
        console.log(`${label(code)} EG1: 보유 일수 ${a?.days ?? 0}/${nDays}일(구간 ${[...(gRun as unknown as RebalRun).trades, ...(gRun as unknown as RebalRun).open].filter((t) => t.code === code).length}건) 평균 비중(근사) ${f2((((a?.days ?? 0) / nDays) / EG1_P0.n) * 100)}% | EGM1: 보유 일수 ${b?.days ?? 0}/${nDays}일(구간 ${[...(mRun as unknown as RebalRun).trades, ...(mRun as unknown as RebalRun).open].filter((t) => t.code === code).length}건) 평균 비중(근사) ${f2((((b?.days ?? 0) / nDays) / EGM1_P0.n) * 100)}%`);
      }
    }
    // ---- [V4] VB1 MDD 구간 ----
    console.log(`\n=== [V4] VB1 MDD 구간(${win.from}~${win.to}) 구간 수익·낙폭(정보용; VB1 앞선 기록: 구간 복리 -63.31% / MDD 64.17%) ===`);
    {
      console.log("| 전략 | 구간 복리 수익 % | 구간 내 낙폭 MDD % | 연속 전체 MDD % |\n|---|---|---|---|");
      for (const r of cmpRows) { const ws = winStat(r.run, win.from, win.to); console.log(`| ${r.nm} | ${f2(ws.tot)} | ${f2(ws.mdd)} | ${f2(h.st(r.run, Wx.FULL).mdd)} |`); }
    }
    // ---- [V5] 하루 지연(C) ----
    console.log(`\n=== [V5] 하루 지연(C 관문, 진입·청산 +1거래일) 연속 CAGR·MDD 변화 — 각 시험의 "지연 버전" 줄과 같은 값을 다시 모은 요약 ===`);
    for (const [nm, def, P0, base] of [["EG1", eg1, EG1_P0, gRun], ["EGM1", egm1, EGM1_P0, mRun]] as [string, Strat<EgP>, EgP, SimRun][]) {
      const d2 = h.st(runS(def, P0, cV, null, { lag: 2, detail: true }), Wx.FULL), b = h.st(base, Wx.FULL);
      console.log(`${nm}: 기준 ${f2(b.cagr)} / ${f2(b.mdd)} → 지연 ${f2(d2.cagr)} / ${f2(d2.mdd)} (CAGR ${sg(d2.cagr - b.cagr)}%p, MDD ${sg(d2.mdd - b.mdd)}%p)`);
    }
    // ---- [V6] 일간 상관 ----
    console.log(`\n=== [V6] 일간 수익률 상관계수(공통 구간 ${from}~${h.dataEnd}, 정보용) ===`);
    {
      const mkSer = (name: string, r: { dates: string[]; ret: number[] }): { name: string; m: Map<string, number> } => ({ name, m: new Map(r.dates.map((d, i2) => [d, r.ret[i2]])) });
      const ser = [...cmpRows, { nm: "CM1", run: cm1Run }].map((r) => mkSer(r.nm, r.run));
      const dd = gRun.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), n = xs.length, mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i2 = 0; i2 < n; i2++) { sxy += (xs[i2] - mx) * (ys[i2] - my); sxx += (xs[i2] - mx) ** 2; syy += (ys[i2] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      console.log(`공통 ${dd.length}일\n| | ${ser.map((x) => x.name).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
      for (const x of ser) console.log(`| ${x.name} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
    }
    // ---- [E1] 평균 ROE·PBR · 금융주 비중 ----
    console.log(`\n=== [E1] 보유 종목 평균 ROE·PBR · 금융주 비중(월말 신호일 목표 종목, 근사: 이전 목표 = 보유; 금융 = KSIC ${Q_FIN_KSIC.join("·")}) ===`);
    {
      for (const [nm, pt] of [["EG1", pathTgG(eg1, cV)], ["EGM1", pathTgG(egm1, cV)], ["QV1", pathTgG(qv1, cV)], ["VB1", pathTgG(vb1, cV)]] as [string, { c: number; t: Map<string, number> }[]][]) {
        const rv: number[] = [], pv: number[] = [], cg: number[] = [];
        let nFin = 0, nAll = 0, nSigFin = 0;
        for (const { c, t } of pt) {
          let nf = 0;
          for (const code of t.keys()) {
            const r = roeOf(code, CAL[c], 400), x = pbrAt(c, h.byCode.get(code) as S, VB1_P0.maxAge), r0 = egPrevC(c) >= 0 ? roeOf(code, CAL[egPrevC(c)], 400) : { why: "no_report" };
            if (r.why === "ok") rv.push(r.roe as number);
            if (x.why === "ok") pv.push(x.pbr);
            if (r.why === "ok" && r0.why === "ok") cg.push((r.roe as number) - ((r0 as { roe: number }).roe));
            nAll++; if ((Q_FIN_KSIC as readonly string[]).includes((indOf.get(code) ?? "").slice(0, 2))) { nFin++; nf++; }
          }
          if (nf > 0) nSigFin++;
        }
        console.log(`${nm}: 평균 ROE ${f2(avg(rv) * 100)}%(중앙값 ${f2(median(rv) * 100)}%, ${rv.length}/${nAll}건) | 평균 ROE 변화 ${f2(avg(cg) * 100)}%p(중앙값 ${f2(median(cg) * 100)}%p, ${cg.length}건) | 평균 PBR ${f2(avg(pv))}(중앙값 ${f2(median(pv))}, PBR 계산 ${pv.length}/${nAll}건) | 금융주 비중 ${f2((nFin / Math.max(nAll, 1)) * 100)}%(보유 종목-월 ${nAll}건 중 ${nFin}건, 금융주가 1개 이상인 신호일 ${nSigFin}/${pt.length})`);
      }
    }
    // ---- [E2] 후보 집합 크기 · [E3] 제외 종목-월 비율 ----
    console.log(`\n=== [E2] 후보 집합 크기(월말 신호일 ${monthEndIdx.filter((x) => x >= cV).length}개) · [E3] 제외 종목-월 비율(BS1 적격 종목-월 기준) ===`);
    {
      const days = monthEndIdx.filter((x) => x >= cV), s1 = days.map((c) => egRowsAt(c, egPrevC(c)).length), s2 = days.map((c) => egmRowsAt(c, egPrevC(c)).length);
      console.log(`EG1 후보 수: 최소 ${Math.min(...s1)} · 평균 ${f2(avg(s1))} · 최대 ${Math.max(...s1)} | EGM1 후보 수: 최소 ${Math.min(...s2)} · 평균 ${f2(avg(s2))} · 최대 ${Math.max(...s2)} | 30개 미만 월 ${s1.filter((x) => x < 30).length} / ${s2.filter((x) => x < 30).length}개`);
      let nAll = 0, nNowBad = 0, nPrevBad = 0, nBothBad = 0, nBothOk = 0, nMomBad = 0;
      const whyNow = new Map<string, number>(), whyPrev = new Map<string, number>();
      for (const c of days) {
        const d = CAL[c], dp = CAL[egPrevC(c)];
        for (const code of bsElig(c, B5_BS_P0)) {
          const a = roeOf(code, d, 400), b = roeOf(code, dp, 400);
          nAll++;
          if (a.why !== "ok") { nNowBad++; whyNow.set(a.why, (whyNow.get(a.why) ?? 0) + 1); }
          if (b.why !== "ok") { nPrevBad++; whyPrev.set(b.why, (whyPrev.get(b.why) ?? 0) + 1); }
          if (a.why !== "ok" || b.why !== "ok") nBothBad++; else { nBothOk++; if (!Number.isFinite(rmScore(h.byCode.get(code) as S, c, EGM1_P0.rm))) nMomBad++; }
        }
      }
      const pc = (x: number): string => `${f2((x / Math.max(nAll, 1)) * 100)}%`;
      console.log(`적격 종목-월 ${nAll}건 중 EG1 제외(둘 중 하나라도 계산 불가) ${nBothBad}건 ${pc(nBothBad)} — 지금 ROE 불가 ${nNowBad}건 ${pc(nNowBad)}(${[...whyNow.entries()].sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(" · ")}) · 1년 전 ROE 불가 ${nPrevBad}건 ${pc(nPrevBad)}(${[...whyPrev.entries()].sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(" · ")}) | EGM1은 추가로 모멘텀 불가 ${nMomBad}건 ${pc(nMomBad)} 제외 → EGM1 제외 합계 ${pc(nBothBad + nMomBad)}(후보 ${nBothOk - nMomBad}건)`);
    }
  } else if (MODE === "rvtest") {
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    const rv = mkRV("RM1V", RV1_P0, RV1_NB), cS = startOf(rv, false), Wx = windowsFor(cS), from = Wx.FULL.from;
    if (cS !== startOf(RM1, false)) throw new Error("RM1V 첫 신호일 ≠ RM1 — 중단");
    console.log(`역변동성 비중 시험 설정: 시작 첫 신호일 ${CAL[cS]}(RM1과 같음), 데이터: K200P 17건 보정 적용 + 의심 종목-일 0% 처리 ${suspectLog.length}건(보정 후보 A), 소멸 관례 RM1과 같음(마지막 종가 청산)`);
    console.log(`연속 평가 공통: 첫 신호일 ${CAL[cS]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    const sigSet = new Set(monthEndIdx.filter((c) => c > cS).map((c) => CAL[c]));
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(RM1V, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkS(rv, "RM1V", trial, false, cS, Wx, "RM1V: RM1(K200P 잔차 모멘텀 상위 20, 순위 40 안이면 유지, 월말 신호)과 같고 비중만 직전 60거래일 일간 수익률 표준편차의 역수에 비례(합 100%, 종목당 상한 10%, 넘는 몫은 나머지에 재배분), 월 리밸 때만 조정")));
    }
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(RM1VC, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkC(rv, "RM1VC", trial, cS, Wx, "RM1VC: DS6 코어 40% + 위성 60% = RM1V, 월 리밸런스", sigSet)));
    }
    // ---- 기준 실행(보고용) ----
    const win = V3_MDD_WINDOW;
    const rm1Run = runS(RM1, RM1.P0, cS, null, { lag: 1, detail: true }), d13l = d13Of("LV1", cS, Wx).base.res.run, rmsc = rm1scOf(cS, Wx);
    const coreFull = sliceSl(coreOf(2, undefined, 1, {}).sl, from), rm1c = combine2(coreFull, slFromRun(rm1Run), B5_CORE_W, CS_MOVE_COST).run;
    const vRun = verdicts.find((v) => v.id === "RM1V")?.run as SimRun, vcRun = verdicts.find((v) => v.id === "RM1VC")?.run as SimRun;
    // ---- [R5] 나란히 비교 ----
    const cmpRows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13l }, { nm: "RM1", run: rm1Run }, { nm: "RM1C", run: rm1c }, { nm: "RM1SC", run: rmsc.res.run }, { nm: "RM1V", run: vRun }, { nm: "RM1VC", run: vcRun }];
    console.log(`\n=== [R5] 같은 데이터(보정 적용 + 의심 종목-일 0% 처리) 기준 나란히 비교 (CAGR % / MDD %; 같은 시작일 ${from}~, DS13L·RM1SC는 같은 시작일로 새로 계산; DS6·RM1C는 일별 40:60 재조정, DS13L·RM1SC·RM1VC는 월 1회 재조정; RM1·RM1V는 코어 없는 단독) ===`);
    console.log(`| 구간 | ${cmpRows.map((r) => r.nm).join(" | ")} |\n|---|${cmpRows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${cmpRows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    const fl = cmpRows.map((r) => ({ nm: r.nm, s: h.st(r.run, Wx.FULL) }));
    console.log(`\n=== [R6] 연 회전율 % / 비용 합계 %(연속) ===\n${fl.map((x) => `${x.nm} ${f2(x.s.turnover)} / ${f2(x.s.cost)}`).join(" | ")}`);
    // ---- [R3] 연도별 069500·DS6·DS13L 대비 ----
    const bh = BH_FROM(from);
    for (const [nm, run] of [["RM1V", vRun], ["RM1VC", vcRun]] as [string, SimRun][]) {
      console.log(`\n=== [R3] ${nm} 연도별 수익률 % ===\n| 연도 | 069500 | DS6 | DS13L | ${nm} | ${nm} − 069500 %p | ${nm} − DS6 %p | ${nm} − DS13L %p |\n|---|---|---|---|---|---|---|---|`);
      const ex: number[][] = [[], [], []];
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const a = h.yearRet(bh, y), c6 = h.yearRet({ dates: b6.res.run.dates.filter((d) => d >= from), ret: b6.res.run.ret.filter((_, k) => b6.res.run.dates[k] >= from) }, y), cl = h.yearRet(d13l, y), cc = h.yearRet(run, y);
        ex[0].push(cc - a); ex[1].push(cc - c6); ex[2].push(cc - cl);
        console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cl)} | ${f2(cc)} | ${sg(cc - a)} | ${sg(cc - c6)} | ${sg(cc - cl)} |`);
      }
      console.log(`${nm} 승·패 연수: 069500 대비 승 ${ex[0].filter((x) => x > 0).length} / 패 ${ex[0].filter((x) => x < 0).length} (평균 ${sg(avg(ex[0]))}%p, 중앙값 ${sg(median(ex[0]))}%p) | DS6 대비 승 ${ex[1].filter((x) => x > 0).length} / 패 ${ex[1].filter((x) => x < 0).length} (평균 ${sg(avg(ex[1]))}%p) | DS13L 대비 승 ${ex[2].filter((x) => x > 0).length} / 패 ${ex[2].filter((x) => x < 0).length} (평균 ${sg(avg(ex[2]))}%p, 중앙값 ${sg(median(ex[2]))}%p)`);
    }
    // ---- [V3] 삼성전자·SK하이닉스 평균 비중(월말 목표 비중의 평균; RM1VC는 코어 40% 포함) ----
    console.log(`\n=== [V3] RM1·RM1V·RM1VC의 삼성전자·SK하이닉스 평균 비중(위성: 월말 신호일 목표 비중의 평균(미보유 월은 0), 이전 목표 = 보유 근사; RM1VC 코어는 DS6 코어 목표 비중 평균) ===`);
    {
      const coreRun = coreOf(2, undefined, 1, {}).run, ptR = pathTgG(RM1, cS), ptV = pathTgG(rv, cS), cnt = (pt: { c: number; t: Map<string, number> }[], code: string): { avg: number; months: number } => ({ avg: avg(pt.map((x) => x.t.get(code) ?? 0)), months: pt.filter((x) => x.t.has(code)).length });
      for (const code of V3_WATCH) {
        const a = cnt(ptR, code), b = cnt(ptV, code);
        let wCore = 0, k = 0;
        for (let c = cS; c < CAL.length; c++) { const ev = [...coreRun.events].filter((e) => e.c <= c + 1).pop(); wCore += ev ? (ev.w[ev.set.indexOf(code)] ?? 0) : 0; k++; }
        console.log(`${label(code)} RM1: 목표에 있던 월말 ${a.months}/${ptR.length}개 평균 비중 ${f2(a.avg * 100)}% | RM1V: ${b.months}/${ptV.length}개 평균 비중 ${f2(b.avg * 100)}% | RM1VC = 코어 40% × ${f2((wCore / k) * 100)} + 위성 60% × ${f2(b.avg * 100)} = ${f2(0.4 * (wCore / k) * 100 + 0.6 * b.avg * 100)}%`);
      }
    }
    // ---- [RV1] 평균 상한 도달 종목 수·비중 범위 · [RV2] 변동성 불가 ----
    console.log(`\n=== [RV1] 월말 목표 비중표의 상한 도달 종목 수·비중 범위(이전 목표 = 보유 근사) · [RV2] 변동성 불가 종목 ===`);
    {
      const sets: [string, RvP][] = [["기본(창 60일·상한 10%)", RV1_P0], ...RV1_NB.map(([lb, ch]) => [lb, { ...RV1_P0, ...ch }] as [string, RvP])];
      for (const [lb, P] of sets) {
        const days = monthEndIdx.filter((x) => x >= cS), capped: number[] = [], nNames: number[] = [], wMin: number[] = [], wMax: number[] = [], nFb: number[] = [];
        let held: ReadonlySet<string> = new Set();
        for (const c of days) {
          const t = rv.targets(c, held, P, 1, true), w = [...t.values()];
          capped.push(w.filter((x) => x >= P.cap - 1e-9).length); nNames.push(w.length); wMin.push(Math.min(...w)); wMax.push(Math.max(...w));
          nFb.push([...t.keys()].filter((code) => !Number.isFinite(rvVol(code, c, P.volWin))).length);
          held = new Set(t.keys());
        }
        console.log(`${lb}: 월말 ${days.length}개 | 상한 도달 종목 수 평균 ${f2(avg(capped))}개(최소 ${Math.min(...capped)}·최대 ${Math.max(...capped)}), 상한 도달 종목이 하나도 없는 월 ${capped.filter((x) => x === 0).length}개 | 목표 종목 수 평균 ${f2(avg(nNames))} | 비중 최소 평균 ${f2(avg(wMin) * 100)}%·최대 평균 ${f2(avg(wMax) * 100)}% | 변동성 불가 종목 ${nFb.reduce((a, x) => a + x, 0)}건`);
      }
    }
    // ---- [V4] VB1 MDD 구간 ----
    console.log(`\n=== [V4] VB1 MDD 구간(${win.from}~${win.to}) 구간 수익·낙폭(정보용; VB1 앞선 기록: 구간 복리 -63.31% / MDD 64.17%) ===`);
    {
      console.log("| 전략 | 구간 복리 수익 % | 구간 내 낙폭 MDD % | 연속 전체 MDD % |\n|---|---|---|---|");
      for (const r of cmpRows) { const ws = winStat(r.run, win.from, win.to); console.log(`| ${r.nm} | ${f2(ws.tot)} | ${f2(ws.mdd)} | ${f2(h.st(r.run, Wx.FULL).mdd)} |`); }
    }
    // ---- [V5] 하루 지연(C) ----
    console.log(`\n=== [V5] 하루 지연(C 관문, 진입·청산 +1거래일) 연속 CAGR·MDD 변화 — 각 시험의 "지연 버전" 줄과 같은 값을 다시 모은 요약 ===`);
    {
      const dl = rvcOf(cS, Wx, { lag: 2 }), b = h.st(vRun, Wx.FULL), d2 = h.st(dl.sat, Wx.FULL), bc = h.st(vcRun, Wx.FULL), dc = h.st(dl.res.run, Wx.FULL);
      console.log(`RM1V: 기준 ${f2(b.cagr)} / ${f2(b.mdd)} → 지연 ${f2(d2.cagr)} / ${f2(d2.mdd)} (CAGR ${sg(d2.cagr - b.cagr)}%p, MDD ${sg(d2.mdd - b.mdd)}%p)`);
      console.log(`RM1VC: 기준 ${f2(bc.cagr)} / ${f2(bc.mdd)} → 지연 ${f2(dc.cagr)} / ${f2(dc.mdd)} (CAGR ${sg(dc.cagr - bc.cagr)}%p, MDD ${sg(dc.mdd - bc.mdd)}%p)`);
    }
    // ---- [V6] 일간 상관 ----
    console.log(`\n=== [V6] 일간 수익률 상관계수(공통 구간 ${from}~${h.dataEnd}, 정보용) ===`);
    {
      const mkSer = (name: string, r: { dates: string[]; ret: number[] }): { name: string; m: Map<string, number> } => ({ name, m: new Map(r.dates.map((d, i2) => [d, r.ret[i2]])) });
      const ser = cmpRows.map((r) => mkSer(r.nm, r.run));
      const dd = vRun.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), n = xs.length, mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i2 = 0; i2 < n; i2++) { sxy += (xs[i2] - mx) * (ys[i2] - my); sxx += (xs[i2] - mx) ** 2; syy += (ys[i2] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      console.log(`공통 ${dd.length}일\n| | ${ser.map((x) => x.name).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
      for (const x of ser) console.log(`| ${x.name} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
    }
  } else if (MODE === "ds15test") {
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    const cS = startOf(RM1, false), Wx = windowsFor(cS), from = Wx.FULL.from;
    if (from !== "2011-02-01") throw new Error(`수익률 집계 시작 ${from} ≠ 2011-02-01 — 중단`);
    console.log(`DS15 시험 설정: 첫 신호일 ${CAL[cS]}(RM1·DS13과 같음), 데이터: K200P 17건 보정 적용 + 의심 종목-일 0% 처리 ${suspectLog.length}건(보정 후보 A), 하위 계좌 40/30/30 월 재조정`);
    console.log(`연속 평가 공통: 첫 신호일 ${CAL[cS]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    const handles = new Map<string, ReturnType<typeof d15Of>>();
    for (const [id, kind, ttl] of [["DS15L", "LV1", "코어 40%(DS6 코어) + 모멘텀 위성 30%(RM1S = RM1 + 최고 종가 대비 -20% 손절) + 저위험 위성 30%(LV1 = DS6 위성 축소), 매월 하위 계좌 40/30/30 재조정"], ["DS15M", "MV1", "코어 40%(DS6 코어) + 모멘텀 위성 30%(RM1S) + 저위험 위성 30%(MV1 최소분산), 매월 하위 계좌 40/30/30 재조정"]] as const) {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(${id}, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkD15(id, trial, kind, cS, Wx, ttl)));
      handles.set(id, d15Of(kind, cS, Wx));
    }
    // ---- 기준 실행(보고용) ----
    const win = V3_MDD_WINDOW, dL = d13Of("LV1", cS, Wx), dM = d13Of("MV1", cS, Wx), rmsc = rm1scOf(cS, Wx);
    const gL = verdicts.find((v) => v.id === "DS15L")?.run as SimRun, gM = verdicts.find((v) => v.id === "DS15M")?.run as SimRun;
    const cmpRows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: dL.base.res.run }, { nm: "DS13M", run: dM.base.res.run }, { nm: "RM1SC", run: rmsc.res.run }, { nm: "DS15L", run: gL }, { nm: "DS15M", run: gM }];
    console.log(`\n=== [R5] 같은 데이터(보정 적용 + 의심 종목-일 0% 처리) 기준 나란히 비교 (CAGR % / MDD %; 같은 시작일 ${from}~, 모두 같은 시작일로 새로 계산; DS6은 일별 40:60 재조정, 나머지는 월 1회 재조정) ===`);
    console.log(`| 구간 | ${cmpRows.map((r) => r.nm).join(" | ")} |\n|---|${cmpRows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${cmpRows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    const fl = cmpRows.map((r) => ({ nm: r.nm, s: h.st(r.run, Wx.FULL) }));
    console.log(`\n=== [R6] 연 회전율 % / 비용 합계 %(연속) ===\n${fl.map((x) => `${x.nm} ${f2(x.s.turnover)} / ${f2(x.s.cost)}`).join(" | ")}`);
    // ---- [R3] 연도별 069500·DS6·DS13L 대비 ----
    const bh = BH_FROM(from);
    for (const [nm, run] of [["DS15L", gL], ["DS15M", gM]] as [string, SimRun][]) {
      console.log(`\n=== [R3] ${nm} 연도별 수익률 % ===\n| 연도 | 069500 | DS6 | DS13L | RM1SC | ${nm} | ${nm} − 069500 %p | ${nm} − DS6 %p | ${nm} − DS13L %p |\n|---|---|---|---|---|---|---|---|---|`);
      const ex: number[][] = [[], [], []];
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const a = h.yearRet(bh, y), c6 = h.yearRet({ dates: b6.res.run.dates.filter((d) => d >= from), ret: b6.res.run.ret.filter((_, k) => b6.res.run.dates[k] >= from) }, y), cl = h.yearRet(dL.base.res.run, y), cr = h.yearRet(rmsc.res.run, y), cc = h.yearRet(run, y);
        ex[0].push(cc - a); ex[1].push(cc - c6); ex[2].push(cc - cl);
        console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cl)} | ${f2(cr)} | ${f2(cc)} | ${sg(cc - a)} | ${sg(cc - c6)} | ${sg(cc - cl)} |`);
      }
      console.log(`${nm} 승·패 연수: 069500 대비 승 ${ex[0].filter((x) => x > 0).length} / 패 ${ex[0].filter((x) => x < 0).length} (평균 ${sg(avg(ex[0]))}%p, 중앙값 ${sg(median(ex[0]))}%p) | DS6 대비 승 ${ex[1].filter((x) => x > 0).length} / 패 ${ex[1].filter((x) => x < 0).length} (평균 ${sg(avg(ex[1]))}%p) | DS13L 대비 승 ${ex[2].filter((x) => x > 0).length} / 패 ${ex[2].filter((x) => x < 0).length} (평균 ${sg(avg(ex[2]))}%p, 중앙값 ${sg(median(ex[2]))}%p)`);
      console.log(`${nm} 2025·2026년 069500 대비: 2025 ${f2(h.yearRet(run, 2025))}% vs ${f2(h.yearRet(bh, 2025))}%(${sg(h.yearRet(run, 2025) - h.yearRet(bh, 2025))}%p) | 2026 ${f2(h.yearRet(run, 2026))}% vs ${f2(h.yearRet(bh, 2026))}%(${sg(h.yearRet(run, 2026) - h.yearRet(bh, 2026))}%p)`);
    }
    // ---- [V1] 손절 발동 횟수와 손절 후 21거래일 수익(모멘텀 위성, DS15L·DS15M 공통) ----
    console.log(`\n=== [V1] 모멘텀 위성(RM1S) 손절 발동 횟수와 손절 후 21거래일 수익(손절 체결일 종가 → 이후 ${S_NEXT_MONTH_DAYS}거래일 종가, 수정 종가 수익률; 양수 = 손절 뒤 오른 것 = 손절이 틀림, 음수 = 더 내림 = 손절이 맞음) — DS15L·DS15M 공통 위성 ===`);
    {
      const yrs = (Date.parse(h.dataEnd) - Date.parse(from)) / 86_400_000 / 365.25, rmsX = mkRMS("RM1S", RM1S_P0, RM1S_NB);
      for (const [lb, ch] of [["손절 -20%(기본)", {}], ...RM1S_NB] as [string, Partial<RmsP>][]) {
        runS(rmsX, { ...RM1S_P0, ...ch }, cS, null, { lag: 1, detail: true });
        const ev = [...rmsLog], rv = ev.map(stopNext).filter((x) => Number.isFinite(x)), byY = new Map<string, number>();
        for (const e of ev) byY.set(CAL[e.c].slice(0, 4), (byY.get(CAL[e.c].slice(0, 4)) ?? 0) + 1);
        console.log(`${lb}: 발동 ${ev.length}건(연 평균 ${f2(ev.length / yrs)}건) | 손절 후 21거래일 수익 평균 ${f2(avg(rv) * 100)}%·중앙값 ${f2(median(rv) * 100)}% (${rv.length}건) | 양수(손절이 틀림) ${rv.filter((x) => x > 0).length}건 ${f2((rv.filter((x) => x > 0).length / Math.max(rv.length, 1)) * 100)}% · 음수(손절이 맞음) ${rv.filter((x) => x < 0).length}건 ${f2((rv.filter((x) => x < 0).length / Math.max(rv.length, 1)) * 100)}% | 연도별 ${[...byY.entries()].sort().map(([y, n]) => `${y} ${n}`).join(" · ")}`);
      }
    }
    // ---- [V3] 삼성전자·SK하이닉스 평균 비중(코어 + 위성 합산, 월말 신호일 목표 기준 근사) ----
    console.log(`\n=== [V3] DS15L·DS15M의 삼성전자·SK하이닉스 평균 비중(월말 신호일 평균, 계좌 기준 %; 코어는 교체 이벤트 시점 비중, 모멘텀 위성은 RM1 월말 목표 비중으로 근사(손절 제외 미반영), 저위험 위성 LV1은 투자 비중 ÷ 보유 종목 수·MV1은 목표 비중) ===`);
    {
      const ptRm = pathTgG(RM1, cS), ptMv = pathTgG(MV1, cS);
      for (const [id, kind] of [["DS15L", "LV1"], ["DS15M", "MV1"]] as const) {
        const b = (handles.get(id) as ReturnType<typeof d15Of>).base, W0 = DS13_W, lowSl = b.sls[2], lv = b.low as RebalRun;
        for (const code of DS13_WATCH) {
          let sc = 0, sr = 0, sl2 = 0, nSig = 0;
          for (let jj = 0; jj < ptRm.length; jj++) {
            const c = ptRm[jj].c; nSig++;
            const ev = [...b.core.events].filter((e) => e.c <= c + 1).pop(), wCore = ev ? (ev.w[ev.set.indexOf(code)] ?? 0) : 0;
            sc += wCore; sr += ptRm[jj].t.get(code) ?? 0;
            if (kind === "MV1") sl2 += ptMv[jj]?.t.get(code) ?? 0;
            else { const di = lowSl.dates.indexOf(CAL[c + 1]); const held = lv.trades.filter((t) => t.entryC < c + 1 && c + 1 <= t.exitC).map((t) => t.code); if (di >= 0 && held.includes(code)) sl2 += lowSl.inv[di] / Math.max(held.length, 1); }
          }
          console.log(`${id} ${label(code)}: 코어 ${f2((sc / nSig) * W0[0] * 100)} + 모멘텀 위성 ${f2((sr / nSig) * W0[1] * 100)} + 저위험 위성 ${f2((sl2 / nSig) * W0[2] * 100)} = ${f2(((sc / nSig) * W0[0] + (sr / nSig) * W0[1] + (sl2 / nSig) * W0[2]) * 100)}% (월말 신호일 ${nSig}개)`);
        }
      }
    }
    // ---- [V4] VB1 MDD 구간 ----
    console.log(`\n=== [V4] VB1 MDD 구간(${win.from}~${win.to}) 구간 수익·낙폭(정보용; VB1 앞선 기록: 구간 복리 -63.31% / MDD 64.17%) ===`);
    {
      console.log("| 전략 | 구간 복리 수익 % | 구간 내 낙폭 MDD % | 연속 전체 MDD % |\n|---|---|---|---|");
      for (const r of cmpRows) { const ws = winStat(r.run, win.from, win.to); console.log(`| ${r.nm} | ${f2(ws.tot)} | ${f2(ws.mdd)} | ${f2(h.st(r.run, Wx.FULL).mdd)} |`); }
    }
    // ---- [V5] 하루 지연(C) ----
    console.log(`\n=== [V5] 하루 지연(C 관문, 진입·청산 +1거래일) 연속 CAGR·MDD 변화 — 각 시험의 "지연 버전" 줄과 같은 값을 다시 모은 요약 ===`);
    for (const [id, base] of [["DS15L", gL], ["DS15M", gM]] as [string, SimRun][]) {
      const d2 = h.st((handles.get(id) as ReturnType<typeof d15Of>).build({ lag: 2 }).res.run, Wx.FULL), b = h.st(base, Wx.FULL);
      console.log(`${id}: 기준 ${f2(b.cagr)} / ${f2(b.mdd)} → 지연 ${f2(d2.cagr)} / ${f2(d2.mdd)} (CAGR ${sg(d2.cagr - b.cagr)}%p, MDD ${sg(d2.mdd - b.mdd)}%p)`);
    }
    // ---- [V6] 일간 상관 ----
    console.log(`\n=== [V6] 일간 수익률 상관계수(공통 구간 ${from}~${h.dataEnd}, 정보용) ===`);
    {
      const mkSer = (name: string, r: { dates: string[]; ret: number[] }): { name: string; m: Map<string, number> } => ({ name, m: new Map(r.dates.map((d, i2) => [d, r.ret[i2]])) });
      const ser = cmpRows.map((r) => mkSer(r.nm, r.run));
      const dd = gL.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), n = xs.length, mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i2 = 0; i2 < n; i2++) { sxy += (xs[i2] - mx) * (ys[i2] - my); sxx += (xs[i2] - mx) ** 2; syy += (ys[i2] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      console.log(`공통 ${dd.length}일\n| | ${ser.map((x) => x.name).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
      for (const x of ser) console.log(`| ${x.name} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
    }

  } else if (MODE === "wrtest") {
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    const Wx = windowsFor(cW), from = Wx.FULL.from;
    if (CAL[cW] !== WR_START_SIGNAL || from !== WR_START_FIRST_FILL) throw new Error(`신호 시작일 ${CAL[cW]}·수익률 집계 시작 ${from} ≠ 사전등록(${WR_START_SIGNAL}·${WR_START_FIRST_FILL}) — 중단`);
    const sigSet = new Set(monthEndIdx.filter((c) => c > cW).map((c) => CAL[c]));
    console.log(`신고가 보유 시험 설정: 신호 시작일 ${CAL[cW]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")} | 데이터: K200P 17건 보정 적용 + 의심 종목-일 0% 처리 ${suspectLog.length}건, 소멸 관례 TS1(슬롯 시뮬레이터)과 같음, WR1 창 ${WR1_P0.win}·청산 −${WR1_P0.stop * 100}%·최대 ${WR1_P0.slots}종목, 월 리밸 신호일 ${sigSet.size}개`);
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(WR1, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkWR("WR1", trial, Wx)));
    }
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(WR1C, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkWRC("WR1C", trial, Wx, sigSet)));
    }
    // ---- 기준 실행(보고용) ----
    const win = V3_MDD_WINDOW, hm1 = mkHM("HM1", HM1_P0, HM1_NB), hmRun = runS(hm1, HM1_P0, cW, null, { lag: 1, detail: true }), d13l = d13Of("LV1", cW, Wx).base.res.run, rmsc = rm1scOf(cW, Wx);
    const gRun = verdicts.find((v) => v.id === "WR1")?.run as SimRun, cRun = verdicts.find((v) => v.id === "WR1C")?.run as SimRun;
    const cmpRows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13l }, { nm: "RM1SC", run: rmsc.res.run }, { nm: "HM1", run: hmRun }, { nm: "WR1", run: gRun }, { nm: "WR1C", run: cRun }];
    console.log(`\n=== [R5] 같은 데이터(보정 적용 + 의심 종목-일 0% 처리) 기준 나란히 비교 (CAGR % / MDD %; 같은 시작일 ${from}~, 세 구간, RM1SC·DS13L·HM1은 같은 시작일로 새로 계산; DS6은 일별 40:60 재조정, WR1C·RM1SC는 월 1회 재조정) ===`);
    console.log(`| 구간 | ${cmpRows.map((r) => r.nm).join(" | ")} |\n|---|${cmpRows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${cmpRows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    const fl = cmpRows.map((r) => ({ nm: r.nm, s: h.st(r.run, Wx.FULL) }));
    console.log(`\n=== [R6] 연 회전율 % / 비용 합계 %(연속) ===\n${fl.map((x) => `${x.nm} ${f2(x.s.turnover)} / ${f2(x.s.cost)}`).join(" | ")}`);
    // ---- [R3] 연도별 069500·DS6·DS13L 대비 ----
    const bh = BH_FROM(from);
    for (const [nm, run] of [["WR1", gRun], ["WR1C", cRun]] as [string, SimRun][]) {
      console.log(`\n=== [R3] ${nm} 연도별 수익률 % ===\n| 연도 | 069500 | DS6 | DS13L | ${nm} | ${nm} − 069500 %p | ${nm} − DS6 %p | ${nm} − DS13L %p |\n|---|---|---|---|---|---|---|---|`);
      const ex: number[][] = [[], [], []];
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const a = h.yearRet(bh, y), c6 = h.yearRet({ dates: b6.res.run.dates.filter((d) => d >= from), ret: b6.res.run.ret.filter((_, k) => b6.res.run.dates[k] >= from) }, y), cl = h.yearRet(d13l, y), cc = h.yearRet(run, y);
        ex[0].push(cc - a); ex[1].push(cc - c6); ex[2].push(cc - cl);
        console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cl)} | ${f2(cc)} | ${sg(cc - a)} | ${sg(cc - c6)} | ${sg(cc - cl)} |`);
      }
      console.log(`${nm} 승·패 연수: 069500 대비 승 ${ex[0].filter((x) => x > 0).length} / 패 ${ex[0].filter((x) => x < 0).length} (평균 ${sg(avg(ex[0]))}%p, 중앙값 ${sg(median(ex[0]))}%p) | DS6 대비 승 ${ex[1].filter((x) => x > 0).length} / 패 ${ex[1].filter((x) => x < 0).length} (평균 ${sg(avg(ex[1]))}%p) | DS13L 대비 승 ${ex[2].filter((x) => x > 0).length} / 패 ${ex[2].filter((x) => x < 0).length} (평균 ${sg(avg(ex[2]))}%p, 중앙값 ${sg(median(ex[2]))}%p)`);
      console.log(`${nm} 2025·2026년 069500 대비: 2025 ${f2(h.yearRet(run, 2025))}% vs ${f2(h.yearRet(bh, 2025))}%(${sg(h.yearRet(run, 2025) - h.yearRet(bh, 2025))}%p) | 2026 ${f2(h.yearRet(run, 2026))}% vs ${f2(h.yearRet(bh, 2026))}%(${sg(h.yearRet(run, 2026) - h.yearRet(bh, 2026))}%p)`);
    }
    // ---- [W1b] 손절 후 21거래일 수익·연도별 손절 건수(WR1 닫힌 거래) ----
    console.log(`\n=== [W1b] WR1 손절 체결 후 ${S_NEXT_MONTH_DAYS}거래일 수익(체결일 종가 → 이후 ${S_NEXT_MONTH_DAYS}거래일 종가, 수정 종가; 양수 = 손절 뒤 올랐다 = 손절이 틀림, 음수 = 더 내렸다 = 손절이 맞음)·연도별 손절 건수 ===`);
    {
      const wrFull = runWR(WR1_P0, { lag: 1, detail: true }), stops = wrFull.trades.filter((t) => t.reason.startsWith("손절") && CAL[t.exitC] >= from), byY = new Map<string, number>();
      const rv = stops.map((t) => { const a = al(h.byCode.get(t.code) as S), f = t.exitC, g = Math.min(f + S_NEXT_MONTH_DAYS, CAL.length - 1); return a[f] > 0 && a[g] > 0 ? a[g] / a[f] - 1 : Number.NaN; }).filter((x) => Number.isFinite(x));
      for (const t of stops) byY.set(CAL[t.exitC].slice(0, 4), (byY.get(CAL[t.exitC].slice(0, 4)) ?? 0) + 1);
      console.log(`손절 ${stops.length}건 | 손절 후 ${S_NEXT_MONTH_DAYS}거래일 수익 평균 ${f2(avg(rv) * 100)}%·중앙값 ${f2(median(rv) * 100)}% (${rv.length}건) | 양수(손절이 틀림) ${rv.filter((x) => x > 0).length}건 · 음수(손절이 맞음) ${rv.filter((x) => x < 0).length}건 | 연도별 ${[...byY.entries()].sort().map(([y, n]) => `${y} ${n}`).join(" · ")}`);
    }
    // ---- [W3] 삼성전자·SK하이닉스 평균 비중 ----
    console.log(`\n=== [W3] WR1·WR1C의 삼성전자·SK하이닉스 보유 일수와 평균 비중(수익률 집계일 ${from}~ 평균, 계좌 기준 %; WR1C = 코어 40% × 코어 내 비중(월말 신호일 이벤트 기준 근사) + WR1 60% × WR1 내 비중) ===`);
    {
      const wDay = new Map<string, number[]>(), hDay = new Map<string, number>();
      for (const code of V3_WATCH) wDay.set(code, []);
      simSlots(env(cW), wrCfg(WR1_P0), { candsOf: (c) => wrSignals(c, WR1_P0).map((s) => ({ s, code: s.code })), exitReason: wrExit(WR1_P0) }, { lag: 1, onDay: (c, V, held) => { if (CAL[c] < from) return; for (const code of V3_WATCH) { const v = held.find((x) => x[0] === code)?.[1] ?? 0; (wDay.get(code) as number[]).push(V > 0 ? v / V : 0); if (v > 0) hDay.set(code, (hDay.get(code) ?? 0) + 1); } } });
      const coreRun = coreOf(2, undefined, 1, {}).run, days = monthEndIdx.filter((c) => c > cW);
      for (const code of V3_WATCH) {
        const w = wDay.get(code) as number[];
        let wCore = 0;
        for (const c of days) { const ev = [...coreRun.events].filter((e) => e.c <= c + 1).pop(); wCore += ev ? (ev.w[ev.set.indexOf(code)] ?? 0) : 0; }
        const core = days.length ? wCore / days.length : 0;
        console.log(`${label(code)}: WR1 보유 ${hDay.get(code) ?? 0}/${w.length}일 · 평균 비중 ${f2(avg(w) * 100)}% | WR1C 평균 비중 ${f2((core * WR1C_W[0] + avg(w) * WR1C_W[1]) * 100)}% (코어 내 평균 ${f2(core * 100)}% × ${WR1C_W[0]} + WR1 ${f2(avg(w) * 100)}% × ${WR1C_W[1]})`);
      }
    }
    // ---- [W4] VB1 MDD 구간 ----
    console.log(`\n=== [W4] VB1 MDD 구간(${win.from}~${win.to}) 구간 수익·낙폭(정보용; VB1 앞선 기록: 구간 복리 -63.31% / MDD 64.17%) ===`);
    {
      console.log("| 전략 | 구간 복리 수익 % | 구간 내 낙폭 MDD % | 연속 전체 MDD % |\n|---|---|---|---|");
      for (const r of cmpRows) { const ws = winStat(r.run, win.from, win.to); console.log(`| ${r.nm} | ${f2(ws.tot)} | ${f2(ws.mdd)} | ${f2(h.st(r.run, Wx.FULL).mdd)} |`); }
    }
    // ---- [W5] 하루 지연(C) ----
    console.log(`\n=== [W5] 하루 지연(C 관문, 진입·청산 +1거래일) 연속 CAGR·MDD 변화 — 각 시험의 "지연 버전" 줄과 같은 값을 다시 모은 요약 ===`);
    {
      const dl = runWR(WR1_P0, { lag: 2, detail: true }), b = h.st(gRun, Wx.FULL), d2 = h.st(dl, Wx.FULL);
      console.log(`WR1: 기준 ${f2(b.cagr)} / ${f2(b.mdd)} → 지연 ${f2(d2.cagr)} / ${f2(d2.mdd)} (CAGR ${sg(d2.cagr - b.cagr)}%p, MDD ${sg(d2.mdd - b.mdd)}%p)`);
      const dlC = combineN([sliceSl(coreOf(2, undefined, 2, {}).sl, from), slFromRun(dl as unknown as RebalRun)], [WR1C_W[0], WR1C_W[1]], CS_MOVE_COST, sigSet).run, bc = h.st(cRun, Wx.FULL), dc = h.st(dlC, Wx.FULL);
      console.log(`WR1C: 기준 ${f2(bc.cagr)} / ${f2(bc.mdd)} → 지연 ${f2(dc.cagr)} / ${f2(dc.mdd)} (CAGR ${sg(dc.cagr - bc.cagr)}%p, MDD ${sg(dc.mdd - bc.mdd)}%p)`);
    }
    // ---- [W6] 일간 상관 ----
    console.log(`\n=== [W6] 일간 수익률 상관계수(공통 구간 ${from}~${h.dataEnd}, 정보용) ===`);
    {
      const mkSer = (name: string, r: { dates: string[]; ret: number[] }): { name: string; m: Map<string, number> } => ({ name, m: new Map(r.dates.map((d, i2) => [d, r.ret[i2]])) });
      const ser = cmpRows.map((r) => mkSer(r.nm, r.run));
      const dd = gRun.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), n = xs.length, mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i2 = 0; i2 < n; i2++) { sxy += (xs[i2] - mx) * (ys[i2] - my); sxx += (xs[i2] - mx) ** 2; syy += (ys[i2] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      console.log(`공통 ${dd.length}일\n| | ${ser.map((x) => x.name).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
      for (const x of ser) console.log(`| ${x.name} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
    }
  } else if (MODE === "cftest") {
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    const Wx = windowsFor(cW), from = Wx.FULL.from, f0 = cfOpt(CF_P0);
    if (CAL[cW] !== CF_START_SIGNAL || from !== CF_START_FIRST_FILL) throw new Error(`신호 시작일 ${CAL[cW]}·수익률 집계 시작 ${from} ≠ 사전등록(${CF_START_SIGNAL}·${CF_START_FIRST_FILL}) — 중단`);
    console.log(`코어 필터 시험 설정: 신호 시작일 ${CAL[cW]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")} | 데이터: K200P 17건 보정 적용 + 의심 종목-일 0% 처리 ${suspectLog.length}건 | 필터: 코어 종목별 ${CF_P0.win}일 이동평균, 완충 ±${CF_P0.buf * 100}%, 매일 판단·다음 거래일 종가 체결`);
    for (const [id, which] of [["CF1", "CF1"], ["CF2", "CF2"]] as const) {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(${id}, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkCF(id, trial, which, Wx)));
    }
    // ---- 기준 실행(보고용) ----
    const win = V3_MDD_WINDOW, d13 = d13Of("LV1", cW, Wx), rm1sc = rm1scOf(cW, Wx);
    const g1 = verdicts.find((v) => v.id === "CF1")?.run as SimRun, g2 = verdicts.find((v) => v.id === "CF2")?.run as SimRun;
    const cmpRows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13.base.res.run }, { nm: "RM1SC", run: rm1sc.res.run }, { nm: "CF1", run: g1 }, { nm: "CF2", run: g2 }];
    console.log(`\n=== [R5] 같은 데이터(보정 적용 + 의심 종목-일 0% 처리) 기준 나란히 비교 (CAGR % / MDD %; 같은 시작일 ${from}~, 세 구간, DS13L·RM1SC는 같은 시작일로 새로 계산; DS6은 일별 40:60 재조정, 나머지는 월 1회 재조정) ===`);
    console.log(`| 구간 | ${cmpRows.map((r) => r.nm).join(" | ")} |\n|---|${cmpRows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${cmpRows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    const fl = cmpRows.map((r) => ({ nm: r.nm, s: h.st(r.run, Wx.FULL) }));
    console.log(`\n=== [R6] 연 회전율 % / 비용 합계 %(연속) ===\n${fl.map((x) => `${x.nm} ${f2(x.s.turnover)} / ${f2(x.s.cost)}`).join(" | ")}`);
    // ---- [R3] 연도별 ----
    const bh = BH_FROM(from);
    for (const [nm, run, ref, rn] of [["CF1", g1, d13.base.res.run, "DS13L"], ["CF2", g2, rm1sc.res.run, "RM1SC"]] as [string, SimRun, { dates: string[]; ret: number[] }, string][]) {
      console.log(`\n=== [R3] ${nm} 연도별 수익률 % ===\n| 연도 | 069500 | DS6 | ${rn} | ${nm} | ${nm} − 069500 %p | ${nm} − DS6 %p | ${nm} − ${rn} %p |\n|---|---|---|---|---|---|---|---|`);
      const ex: number[][] = [[], [], []];
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const a = h.yearRet(bh, y), c6 = h.yearRet({ dates: b6.res.run.dates.filter((d) => d >= from), ret: b6.res.run.ret.filter((_, k) => b6.res.run.dates[k] >= from) }, y), cr = h.yearRet(ref, y), cc = h.yearRet(run, y);
        ex[0].push(cc - a); ex[1].push(cc - c6); ex[2].push(cc - cr);
        console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cr)} | ${f2(cc)} | ${sg(cc - a)} | ${sg(cc - c6)} | ${sg(cc - cr)} |`);
      }
      console.log(`${nm} 승·패 연수: 069500 대비 승 ${ex[0].filter((x) => x > 0).length} / 패 ${ex[0].filter((x) => x < 0).length} (평균 ${sg(avg(ex[0]))}%p, 중앙값 ${sg(median(ex[0]))}%p) | DS6 대비 승 ${ex[1].filter((x) => x > 0).length} / 패 ${ex[1].filter((x) => x < 0).length} (평균 ${sg(avg(ex[1]))}%p) | ${rn} 대비 승 ${ex[2].filter((x) => x > 0).length} / 패 ${ex[2].filter((x) => x < 0).length} (평균 ${sg(avg(ex[2]))}%p, 중앙값 ${sg(median(ex[2]))}%p)`);
      console.log(`${nm} 2025·2026년 069500 대비: 2025 ${f2(h.yearRet(run, 2025))}% vs ${f2(h.yearRet(bh, 2025))}%(${sg(h.yearRet(run, 2025) - h.yearRet(bh, 2025))}%p) | 2026 ${f2(h.yearRet(run, 2026))}% vs ${f2(h.yearRet(bh, 2026))}%(${sg(h.yearRet(run, 2026) - h.yearRet(bh, 2026))}%p) [C5]`);
    }
    // ---- [C2] 삼성전자·SK하이닉스 코어 평균 비중(코어 노출 기준; 위성 비중은 코어 필터와 무관해 DS13L·RM1SC 시험의 값과 같다) ----
    console.log(`\n=== [C2] 코어의 삼성전자·SK하이닉스 평균 비중(수익률 집계일 ${from}~ 평균, 계좌 기준 % = 코어 안 노출 비중 × 코어 40%; 필터 없음은 DS6 코어 그대로) ===`);
    {
      const avgW = (filt: CoreFilterOpt | undefined): Map<string, number> => {
        const m = new Map<string, number>(), nDay = { n: 0 };
        E.simCore(2, { lag: 1, filter: filt, onDay: (c, V, held) => { if (CAL[c] < from) return; nDay.n++; for (const [code, v] of held) if ((V3_WATCH as readonly string[]).includes(code)) m.set(code, (m.get(code) ?? 0) + v / V); } });
        for (const code of V3_WATCH) m.set(code, ((m.get(code) ?? 0) / Math.max(nDay.n, 1)) * B5_CORE_W * 100);
        return m;
      };
      const w0 = avgW(undefined), w1 = avgW(f0);
      for (const code of V3_WATCH) console.log(`${label(code)}: 필터 없음 ${f2(w0.get(code) ?? 0)}% → CF 코어 ${f2(w1.get(code) ?? 0)}%`);
    }
    // ---- [C4] VB1 MDD 구간 ----
    console.log(`\n=== [C4] VB1 MDD 구간(${win.from}~${win.to}) 구간 수익·낙폭(정보용) ===`);
    console.log("| 전략 | 구간 복리 수익 % | 구간 내 낙폭 MDD % | 연속 전체 MDD % |\n|---|---|---|---|");
    for (const r of cmpRows) { const ws = winStat(r.run, win.from, win.to); console.log(`| ${r.nm} | ${f2(ws.tot)} | ${f2(ws.mdd)} | ${f2(h.st(r.run, Wx.FULL).mdd)} |`); }
    // ---- [C6] 일간 상관 ----
    console.log(`\n=== [C6] 일간 수익률 상관계수(공통 구간 ${from}~${h.dataEnd}, 정보용) ===`);
    {
      const mkSer = (name: string, r: { dates: string[]; ret: number[] }): { name: string; m: Map<string, number> } => ({ name, m: new Map(r.dates.map((d, i2) => [d, r.ret[i2]])) });
      const ser = cmpRows.map((r) => mkSer(r.nm, r.run));
      const dd = g1.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), n = xs.length, mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i2 = 0; i2 < n; i2++) { sxy += (xs[i2] - mx) * (ys[i2] - my); sxx += (xs[i2] - mx) ** 2; syy += (ys[i2] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      console.log(`공통 ${dd.length}일\n| | ${ser.map((x) => x.name).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
      for (const x of ser) console.log(`| ${x.name} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
    }
  } else if (MODE === "mxtest") {
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    console.log(`MAX 시험 설정: 데이터: K200P 17건 보정 적용 + 의심 종목-일 0% 처리 ${suspectLog.length}건, 소멸 관례 vbVanishLoss | 대리 주식 수 = 시총 ÷ (원 종가 × 분할·병합 누적 계수)(가격 보정·중립화 제외)`);
    const mx1 = mkMX("MX1", MX1_P0, MX1_NB), cN = startOf(mx1, false), Wx = windowsFor(cN), from = Wx.FULL.from;
    if (cN !== startOf(RM1, false) || CAL[cN] !== MX_START_SIGNAL || from !== MX_START_FIRST_FILL) throw new Error(`MX1 첫 신호일 ${CAL[cN]}·수익률 집계 시작 ${from} ≠ 사전등록(${MX_START_SIGNAL}·${MX_START_FIRST_FILL}) — 중단`);
    const sigSet = new Set(monthEndIdx.filter((c) => c > cN).map((c) => CAL[c]));
    console.log(`연속 평가 공통: 첫 신호일 ${CAL[cN]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(MX1, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkS(mx1, "MX1", trial, false, cN, Wx, `MX1: ${mxGateTitle}`)));
    }
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(MX1C, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkC(mx1, "MX1C", trial, cN, Wx, "MX1C: DS6 코어 40% + 위성 60% = MX1, 월 리밸런스", sigSet)));
    }
    // ---- 기준 실행(보고용) ----
    const win = V3_MDD_WINDOW;
    const rm1Run = runS(RM1, RM1.P0, cN, null, { lag: 1, detail: true });
    const d13 = d13Of("LV1", cN, Wx), rm1sc = rm1scOf(cN, Wx);
    const mxRun = verdicts.find((v) => v.id === "MX1")?.run as SimRun, mcRun = verdicts.find((v) => v.id === "MX1C")?.run as SimRun;
    // LV1·MV1 일간 상관용: DS6 위성 LV1(lv1Of)과 DS13M의 MV1(최소분산) 일별 계열(같은 코드·캐시)
    const lv1Run = lv1Of(1).run, mv1Run = d13Of("MV1", cN, Wx).base.low;
    // ---- [R5] 나란히 비교 ----
    const cmpRows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13.base.res.run }, { nm: "RM1SC", run: rm1sc.res.run }, { nm: "MX1", run: mxRun }, { nm: "MX1C", run: mcRun }];
    console.log(`\n=== [R5] 같은 데이터(보정 적용 + 의심 종목-일 0% 처리) 기준 나란히 비교 (CAGR % / MDD %; 같은 시작일 ${from}~, 세 구간, DS13L·RM1SC는 같은 시작일로 새로 계산; DS6은 일별 40:60 재조정, 나머지는 월 1회 재조정) ===`);
    console.log(`| 구간 | ${cmpRows.map((r) => r.nm).join(" | ")} |\n|---|${cmpRows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${cmpRows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    const fl = cmpRows.map((r) => ({ nm: r.nm, s: h.st(r.run, Wx.FULL) }));
    console.log(`\n=== [R6] 연 회전율 % / 비용 합계 %(연속) ===\n${fl.map((x) => `${x.nm} ${f2(x.s.turnover)} / ${f2(x.s.cost)}`).join(" | ")}`);
    // ---- [R3] 연도별 ----
    const bh = BH_FROM(from), c6run = { dates: b6.res.run.dates.filter((d) => d >= from), ret: b6.res.run.ret.filter((_, k) => b6.res.run.dates[k] >= from) };
    for (const [nm, run] of [["MX1", mxRun], ["MX1C", mcRun]] as [string, SimRun][]) {
      console.log(`\n=== [R3] ${nm} 연도별 수익률 % ===\n| 연도 | 069500 | DS6 | DS13L | RM1SC | ${nm} | ${nm} − 069500 %p | ${nm} − DS6 %p | ${nm} − DS13L %p | ${nm} − RM1SC %p |\n|---|---|---|---|---|---|---|---|---|---|`);
      const ex: number[][] = [[], [], [], []];
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const a = h.yearRet(bh, y), c6 = h.yearRet(c6run, y), cl = h.yearRet(d13.base.res.run, y), cr = h.yearRet(rm1sc.res.run, y), cc = h.yearRet(run, y);
        ex[0].push(cc - a); ex[1].push(cc - c6); ex[2].push(cc - cl); ex[3].push(cc - cr);
        console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cl)} | ${f2(cr)} | ${f2(cc)} | ${sg(cc - a)} | ${sg(cc - c6)} | ${sg(cc - cl)} | ${sg(cc - cr)} |`);
      }
      console.log(`${nm} 승·패 연수: 069500 대비 승 ${ex[0].filter((x) => x > 0).length} / 패 ${ex[0].filter((x) => x < 0).length} (평균 ${sg(avg(ex[0]))}%p, 중앙값 ${sg(median(ex[0]))}%p) | DS6 대비 승 ${ex[1].filter((x) => x > 0).length} / 패 ${ex[1].filter((x) => x < 0).length} (평균 ${sg(avg(ex[1]))}%p) | DS13L 대비 승 ${ex[2].filter((x) => x > 0).length} / 패 ${ex[2].filter((x) => x < 0).length} (평균 ${sg(avg(ex[2]))}%p, 중앙값 ${sg(median(ex[2]))}%p) | RM1SC 대비 승 ${ex[3].filter((x) => x > 0).length} / 패 ${ex[3].filter((x) => x < 0).length} (평균 ${sg(avg(ex[3]))}%p, 중앙값 ${sg(median(ex[3]))}%p)`);
      console.log(`${nm} 2025·2026년 069500 대비: 2025 ${f2(h.yearRet(run, 2025))}% vs ${f2(h.yearRet(bh, 2025))}%(${sg(h.yearRet(run, 2025) - h.yearRet(bh, 2025))}%p) | 2026 ${f2(h.yearRet(run, 2026))}% vs ${f2(h.yearRet(bh, 2026))}%(${sg(h.yearRet(run, 2026) - h.yearRet(bh, 2026))}%p)`);
    }
    const pt = pathTgG(mx1, cN);
    // ---- [H1] 삼성전자·SK하이닉스 ----
    console.log(`\n=== [H1] MX1·MX1C의 삼성전자·SK하이닉스 보유 여부와 평균 목표 비중 ===`);
    {
      const coreRun = coreOf(2, undefined, 1, {}).run, all = [...(mxRun as unknown as RebalRun).trades, ...((mxRun as unknown as RebalRun).open ?? [])];
      for (const code of V3_WATCH) {
        let nHold = 0, wS = 0, wCore = 0;
        for (const { c, t } of pt) { const w = t.get(code) ?? 0; if (w > 0) nHold++; wS += w; const ev = [...coreRun.events].filter((e) => e.c <= c + 1).pop(); wCore += ev ? (ev.w[ev.set.indexOf(code)] ?? 0) : 0; }
        const n = pt.length, ts = all.filter((t) => t.code === code);
        console.log(`${label(code)} MX1: 월말 목표 보유 ${nHold}/${n}개 신호일(구간 ${ts.length}건) | 평균 목표 비중(계좌 기준 %): MX1 ${f2((wS / n) * 100)} | MX1C = 코어 40% × ${f2((wCore / n) * 100)} + 위성 60% × ${f2((wS / n) * 100)} = ${f2(0.4 * (wCore / n) * 100 + 0.6 * (wS / n) * 100)}%`);
      }
    }
    // ---- [H2] 일간 수익률 상관계수 ----
    console.log(`\n=== [H2] 일간 수익률 상관계수(공통 구간 ${from}~${h.dataEnd}, 정보용; LV1·MV1은 각자 시작일 이후) ===`);
    {
      const mkSer = (name: string, r: { dates: string[]; ret: number[] }): { name: string; m: Map<string, number> } => ({ name, m: new Map(r.dates.map((d, i2) => [d, r.ret[i2]])) });
      const ser = [mkSer("MX1", mxRun), mkSer("MX1C", mcRun), mkSer("RM1", rm1Run), mkSer("LV1", lv1Run), mkSer("MV1", mv1Run), mkSer("DS13L", d13.base.res.run), mkSer("RM1SC", rm1sc.res.run), mkSer("DS6", b6.res.run), mkSer("069500", { dates: h.bhP.dates, ret: h.bhP.ret })];
      const dd = mxRun.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), n = xs.length, mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i2 = 0; i2 < n; i2++) { sxy += (xs[i2] - mx) * (ys[i2] - my); sxx += (xs[i2] - mx) ** 2; syy += (ys[i2] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      console.log(`공통 ${dd.length}일(${dd[0]}~)`);
      console.log(`| | ${ser.map((x) => x.name).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
      for (const x of ser) console.log(`| ${x.name} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
    }
    // ---- [H3] VB1 MDD 구간 ----
    console.log(`\n=== [H3] VB1 MDD 구간(${win.from}~${win.to}) 구간 수익·낙폭(정보용) ===`);
    {
      console.log("| 전략 | 구간 복리 수익 % | 구간 내 낙폭 MDD % | 연속 전체 MDD % |\n|---|---|---|---|");
      for (const r of cmpRows) { const ws = winStat(r.run, win.from, win.to); console.log(`| ${r.nm} | ${f2(ws.tot)} | ${f2(ws.mdd)} | ${f2(h.st(r.run, Wx.FULL).mdd)} |`); }
    }
    // ---- [H4] 하루 지연(C) ----
    console.log(`\n=== [H4] 하루 지연(C 관문, 진입·청산·재조정 +1거래일) 연속 CAGR·MDD 변화 — 각 시험의 "지연 버전" 줄과 같은 값을 다시 모은 요약 ===`);
    {
      const dl = runS(mx1, MX1_P0, cN, null, { lag: 2, detail: true }), b = h.st(mxRun, Wx.FULL), d2 = h.st(dl, Wx.FULL);
      console.log(`MX1: 기준 ${f2(b.cagr)} / ${f2(b.mdd)} → 지연 ${f2(d2.cagr)} / ${f2(d2.mdd)} (CAGR ${sg(d2.cagr - b.cagr)}%p, MDD ${sg(d2.mdd - b.mdd)}%p)`);
      const dlC = combineN([sliceSl(coreOf(2, undefined, 2, {}).sl, from), slFromRun(dl)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run, bc = h.st(mcRun, Wx.FULL), dc = h.st(dlC, Wx.FULL);
      console.log(`MX1C: 기준 ${f2(bc.cagr)} / ${f2(bc.mdd)} → 지연 ${f2(dc.cagr)} / ${f2(dc.mdd)} (CAGR ${sg(dc.cagr - bc.cagr)}%p, MDD ${sg(dc.mdd - bc.mdd)}%p)`);
    }
  } else if (MODE === "r19test") {
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    const ALL19 = (AX19_IDS as readonly string[]).flatMap((id) => [id, `${id}C`]), order = ALL19.filter((id) => !IDS || IDS.has(id));
    const tri = new Map<string, number>(); for (const id of order) tri.set(id, tn++);
    await axPrep4(AX19_HYPS.SHB1);
    console.log(`회차 19 시험(queue-20261221.md, 최소 3개 규칙 예외): DART 정기보고서 비재무 항목 SHB1·LBR1, 단독 + 코어 | 데이터: K200P 17건 보정 + 의심 종목-일 0% 처리 ${suspectLog.length}건 | 이번 실행: ${order.map((id) => `${id}(${tri.get(id)})`).join(", ")}`);
    const fip = AX2_HYPS.FIP1, fsat = mkAX(fip, "FIP1", fip.P0, []);
    for (const id of order) {
      const isC = id.endsWith("C"), hid = isC ? id.slice(0, -1) : id, hy = AX19_HYPS[hid], def = mkAX(hy, hid, hy.P0, hy.nbs), c0 = startOf(def, false), W2 = axWindows(c0), from = W2.FULL.from, sig0 = new Set(monthEndIdx.filter((c) => c > c0).map((c) => CAL[c]));
      if (CAL[c0] !== hy.startSignal || from !== CAL[c0 + 1]) throw new Error(`${id} 첫 신호일 ${CAL[c0]} ≠ 사전등록 ${hy.startSignal} — 중단`);
      if ((tri.get(id) as number) !== hy.trial + (isC ? 1 : 0)) throw new Error(`${id} 시험 번호 ${tri.get(id)} ≠ 사전등록 ${hy.trial + (isC ? 1 : 0)} — before 확인`);
      trialNums.push(tri.get(id) as number);
      console.log(`\n연속 평가(${id}, 시험 ${tri.get(id)}) — 첫 신호일 ${CAL[c0]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${W2.NW.map(([nm, w]) => `${nm} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
      const title = `${hy.name} — K200P(PIT) 신호 ${hy.asc ? "낮은" : "높은"} 순 상위 30 동일 비중, 기존 보유는 순위 60 이내면 유지, 월말 신호·다음 거래일 종가 체결, 전량 투자`;
      verdicts.push(evaluate(h, W2, isC ? mkC(def, id, tri.get(id) as number, c0, W2, `${id}: DS6 코어 40% + 위성 60% = ${hid}(${title}), 코어:위성 비율만 매월 맞춤`, sig0) : mkS(def, id, tri.get(id) as number, false, c0, W2, `${id}: ${title}(위성 단독)`)));
      const d13 = d13Of("LV1", c0, W2), rm = rm1scOf(c0, W2);
      const fipc = combineN([sliceSl(coreOf(2, undefined, 1).sl, from), slFromRun(runS(fsat, fip.P0, c0, null, { lag: 1, detail: true }))], [R15_CORE_W, 1 - R15_CORE_W], CS_MOVE_COST, sig0).run;
      const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13.base.res.run }, { nm: "RM1SC", run: rm.res.run }, { nm: "FIP1C", run: fipc }, { nm: id, run: verdicts.find((v) => v.id === id)?.run as SimRun }];
      console.log(`\n=== [R5] ${id} 같은 데이터 나란히 비교 (CAGR % / MDD %; 같은 시작일 ${from}~) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
      for (const [nm, w] of W2.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
      console.log(`[R6] ${id} 연 회전율 % / 비용 합계 %(연속): ${rows.map((r) => { const x = h.st(r.run, W2.FULL); return `${r.nm} ${f2(x.turnover)} / ${f2(x.cost)}`; }).join(" | ")}`);
      const ser = rows.filter((r) => r.nm !== "069500" && r.nm !== "DS6").map((r) => ({ nm: r.nm, m: new Map(r.run.dates.map((d, i) => [d, r.run.ret[i]])) }));
      const dd = rows[rows.length - 1].run.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      const me = ser[ser.length - 1];
      console.log(`[H2] ${id} 계좌 전체 일간 수익률 상관(정보용, 공통 ${dd.length}일, ${dd[0]}~): ${ser.slice(0, -1).map((x) => `${x.nm} ${f2(corr(me.m, x.m))}`).join(" | ")}`);
      console.log(satCorrLine(id, runS(def, hy.P0, c0, null, { lag: 1, detail: true }), satRefs(c0, W2), from).line);
    }
  } else if (MODE === "r18test") {
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    const ALL18 = (AX18_IDS as readonly string[]).flatMap((id) => [id, `${id}C`]), order = ALL18.filter((id) => !IDS || IDS.has(id));
    const tri = new Map<string, number>(); for (const id of order) tri.set(id, tn++);
    await axPrep4(AX18_HYPS.CRB1);
    console.log(`회차 18 시험(queue-20261220.md): 새 데이터(신용잔고·대차거래·수출) 위성 단독 | 데이터: K200P 17건 보정 + 의심 종목-일 0% 처리 ${suspectLog.length}건 | 이번 실행: ${order.map((id) => `${id}(${tri.get(id)})`).join(", ")}`);
    const fip = AX2_HYPS.FIP1, fsat = mkAX(fip, "FIP1", fip.P0, []);
    for (const id of order) {
      const isC = id.endsWith("C"), hid = isC ? id.slice(0, -1) : id, hy = AX18_HYPS[hid], def = mkAX(hy, hid, hy.P0, hy.nbs), c0 = startOf(def, false), W2 = axWindows(c0), from = W2.FULL.from, sig0 = new Set(monthEndIdx.filter((c) => c > c0).map((c) => CAL[c]));
      if (CAL[c0] !== hy.startSignal || from !== CAL[c0 + 1]) throw new Error(`${id} 첫 신호일 ${CAL[c0]} ≠ 사전등록 ${hy.startSignal} — 중단`);
      if ((tri.get(id) as number) !== hy.trial + (isC ? 1 : 0)) throw new Error(`${id} 시험 번호 ${tri.get(id)} ≠ 사전등록 ${hy.trial + (isC ? 1 : 0)} — before 확인`);
      trialNums.push(tri.get(id) as number);
      console.log(`\n연속 평가(${id}, 시험 ${tri.get(id)}) — 첫 신호일 ${CAL[c0]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${W2.NW.map(([nm, w]) => `${nm} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
      const title = `${hy.name} — K200P(PIT) 신호 ${hy.asc ? "낮은" : "높은"} 순 상위 30 동일 비중, 기존 보유는 순위 60 이내면 유지, 월말 신호·다음 거래일 종가 체결, 전량 투자`;
      verdicts.push(evaluate(h, W2, isC ? mkC(def, id, tri.get(id) as number, c0, W2, `${id}: DS6 코어 40% + 위성 60% = ${hid}(${title}), 코어:위성 비율만 매월 맞춤`, sig0) : mkS(def, id, tri.get(id) as number, false, c0, W2, `${id}: ${title}(위성 단독)`)));
      const d13 = d13Of("LV1", c0, W2), rm = rm1scOf(c0, W2);
      const fipc = combineN([sliceSl(coreOf(2, undefined, 1).sl, from), slFromRun(runS(fsat, fip.P0, c0, null, { lag: 1, detail: true }))], [R15_CORE_W, 1 - R15_CORE_W], CS_MOVE_COST, sig0).run;
      const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13.base.res.run }, { nm: "RM1SC", run: rm.res.run }, { nm: "FIP1C", run: fipc }, { nm: id, run: verdicts.find((v) => v.id === id)?.run as SimRun }];
      console.log(`\n=== [R5] ${id} 같은 데이터 나란히 비교 (CAGR % / MDD %; 같은 시작일 ${from}~) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
      for (const [nm, w] of W2.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
      console.log(`[R6] ${id} 연 회전율 % / 비용 합계 %(연속): ${rows.map((r) => { const x = h.st(r.run, W2.FULL); return `${r.nm} ${f2(x.turnover)} / ${f2(x.cost)}`; }).join(" | ")}`);
      const ser = rows.filter((r) => r.nm !== "069500" && r.nm !== "DS6").map((r) => ({ nm: r.nm, m: new Map(r.run.dates.map((d, i) => [d, r.run.ret[i]])) }));
      const dd = rows[rows.length - 1].run.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      const me = ser[ser.length - 1];
      console.log(`[H2] ${id} 계좌 전체 일간 수익률 상관(정보용, 공통 ${dd.length}일, ${dd[0]}~): ${ser.slice(0, -1).map((x) => `${x.nm} ${f2(corr(me.m, x.m))}`).join(" | ")}`);
      console.log(satCorrLine(id, runS(def, hy.P0, c0, null, { lag: 1, detail: true }), satRefs(c0, W2), from).line);
    }
  } else if (MODE === "r17test") {
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    for (const sid of R17_UNIV_SIGNALS) await axPrep(r13Hy(sid));
    const ALL = [...R17_UNIV_SIGNALS.map((x) => `${x}M`), "SLM1", "OPN1"], order = ALL.filter((id) => !IDS || IDS.has(id));
    const tri = new Map<string, number>(); for (const id of order) tri.set(id, tn++);
    const { cS, Wx, specs, uni, fip, sat } = r17Specs((id) => tri.get(id) as number);
    console.log(`회차 17 시험(queue-20261219.md): 유니버스 변경 6 + SLM1 + OPN1 | 데이터: K200P 17건 보정 + 의심 종목-일 0% 처리 ${suspectLog.length}건 | 이번 실행: ${order.map((id) => `${id}(${tri.get(id)})`).join(", ")}`);
    for (const id of order) {
      const u = uni.get(id), W2 = u ? u.Wx : Wx, c0 = u ? u.cS : cS, from = W2.FULL.from, sig0 = new Set(monthEndIdx.filter((c) => c > c0).map((c) => CAL[c]));
      trialNums.push(tri.get(id) as number);
      console.log(`\n연속 평가(${id}, 시험 ${tri.get(id)}) — 첫 신호일 ${CAL[c0]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${W2.NW.map(([nm, w]) => `${nm} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
      verdicts.push(evaluate(h, W2, specs[id]()));
      const d13 = d13Of("LV1", c0, W2), rm = rm1scOf(c0, W2);
      const fipc = combineN([sliceSl(coreOf(2, undefined, 1).sl, from), slFromRun(runS(sat, fip.P0, c0, null, { lag: 1, detail: true }))], [R15_CORE_W, 1 - R15_CORE_W], CS_MOVE_COST, sig0).run;
      const own = u && u.hy.id !== "FIP1" ? combineN([sliceSl(coreOf(2, undefined, 1).sl, from), slFromRun(runS(mkAX(u.hy, `${u.hy.id}-k`, u.hy.P0, []), u.hy.P0, c0, null, { lag: 1, detail: true }))], [R15_CORE_W, 1 - R15_CORE_W], CS_MOVE_COST, sig0).run : null;
      const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13.base.res.run }, { nm: "RM1SC", run: rm.res.run }, { nm: "FIP1C", run: fipc }, ...(own && u ? [{ nm: `${u.hy.id}C(K200P)`, run: own }] : []), { nm: id, run: verdicts.find((v) => v.id === id)?.run as SimRun }];
      console.log(`\n=== [R5] ${id} 같은 데이터 나란히 비교 (CAGR % / MDD %; 같은 시작일 ${from}~) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
      for (const [nm, w] of W2.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
      console.log(`[R6] ${id} 연 회전율 % / 비용 합계 %(연속): ${rows.map((r) => { const x = h.st(r.run, W2.FULL); return `${r.nm} ${f2(x.turnover)} / ${f2(x.cost)}`; }).join(" | ")}`);
      const ser = rows.filter((r) => r.nm !== "069500" && r.nm !== "DS6").map((r) => ({ nm: r.nm, m: new Map(r.run.dates.map((d, i) => [d, r.run.ret[i]])) }));
      const dd = rows[rows.length - 1].run.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      const me = ser[ser.length - 1];
      console.log(`[H2] ${id} 일간 수익률 상관(공통 ${dd.length}일, ${dd[0]}~): ${ser.slice(0, -1).map((x) => `${x.nm} ${f2(corr(me.m, x.m))}`).join(" | ")}`);
    }
  } else if (MODE === "r16test") {
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    const order = ["RBB1", "STG1", "OVX1"].filter((id) => !IDS || IDS.has(id));
    const tri = new Map<string, number>(); for (const id of order) tri.set(id, tn++);
    const { cS, Wx, sigSet, specs, fip, sat } = r16Specs((id) => tri.get(id) as number), from = Wx.FULL.from;
    console.log(`회차 16 틀 변경 2차 시험(queue-20261218.md): 첫 신호일 ${CAL[cS]}, 수익률 집계 ${from}~${h.dataEnd} | 데이터: K200P 17건 보정 + 의심 종목-일 0% 처리 ${suspectLog.length}건`);
    for (const id of order) { trialNums.push(tri.get(id) as number); console.log(`\n연속 평가(${id}, 시험 ${tri.get(id)})`); verdicts.push(evaluate(h, Wx, specs[id]())); }
    const d13 = d13Of("LV1", cS, Wx), rm = rm1scOf(cS, Wx), fs = runS(sat, fip.P0, cS, null, { lag: 1, detail: true });
    const fipc = combineN([sliceSl(coreOf(2, undefined, 1).sl, from), slFromRun(fs)], [R15_CORE_W, 1 - R15_CORE_W], CS_MOVE_COST, sigSet).run;
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13.base.res.run }, { nm: "RM1SC", run: rm.res.run }, { nm: "FIP1C", run: fipc }, ...order.map((id) => ({ nm: id, run: verdicts.find((v) => v.id === id)?.run as SimRun }))];
    console.log(`\n=== [R5] 같은 데이터(보정 + 0% 처리) 나란히 비교 (CAGR % / MDD %; 같은 시작일 ${from}~, 세 구간) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n=== [R6] 연 회전율 % / 비용 합계 %(연속) ===\n${rows.map((r) => { const x = h.st(r.run, Wx.FULL); return `${r.nm} ${f2(x.turnover)} / ${f2(x.cost)}`; }).join(" | ")}`);
    if (order.includes("STG1")) { const ss = runS(mkSTG(fip), STG_P0, cS, null, { lag: 1, detail: true }); console.log(`[R16-I] STG1 위성 단독 ${f2(h.st(ss, Wx.FULL).cagr)} / ${f2(h.st(ss, Wx.FULL).mdd)}, 연 회전율 ${f2(h.st(ss, Wx.FULL).turnover)}% vs FIP1 ${f2(h.st(fs, Wx.FULL).cagr)} / ${f2(h.st(fs, Wx.FULL).mdd)}, ${f2(h.st(fs, Wx.FULL).turnover)}% | 위성 일간 상관 ${f2((() => { const m2 = new Map(fs.dates.map((d, i) => [d, fs.ret[i]])); const xs: number[] = [], ys: number[] = []; ss.dates.forEach((d, i) => { const v = m2.get(d); if (v !== undefined) { xs.push(ss.ret[i]); ys.push(v); } }); const a1 = avg(xs), a2 = avg(ys); let u = 0, v1 = 0, v2 = 0; for (let i = 0; i < xs.length; i++) { u += (xs[i] - a1) * (ys[i] - a2); v1 += (xs[i] - a1) ** 2; v2 += (ys[i] - a2) ** 2; } return u / Math.sqrt(v1 * v2); })())}`); }
    if (order.includes("OVX1")) { const os = runS(mkOVX(fip), OVX_P0, cS, null, { lag: 1, detail: true }) as RebalRun; const ex = (code: string): boolean => (V3_WATCH as readonly string[]).includes(code); const fr = fs as RebalRun; const days = (r: RebalRun): number => [...r.trades, ...(r.open ?? [])].filter((t) => ex(t.code)).reduce((u, t) => u + (t.exitC - t.entryC), 0); console.log(`[R16-I] OVX1 위성 단독 ${f2(h.st(os, Wx.FULL).cagr)} / ${f2(h.st(os, Wx.FULL).mdd)} vs FIP1 ${f2(h.st(fs, Wx.FULL).cagr)} / ${f2(h.st(fs, Wx.FULL).mdd)} | FIP1 위성의 삼성전자·SK하이닉스 보유 거래일 합 ${days(fr)} → OVX1 ${days(os)}`); }
    const ser = rows.filter((r) => r.nm !== "069500" && r.nm !== "DS6").map((r) => ({ nm: r.nm, m: new Map(r.run.dates.map((d, i) => [d, r.run.ret[i]])) }));
    const dd = rows[rows.length - 1].run.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
    const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
    console.log(`\n=== [H2] 일간 수익률 상관(공통 ${dd.length}일, ${dd[0]}~) ===\n| | ${ser.map((x) => x.nm).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
    for (const x of ser) console.log(`| ${x.nm} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
  } else if (MODE === "r15test") {
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    const order = ["CRP1", "WKS1", "SDL1"].filter((id) => !IDS || IDS.has(id));
    const tri = new Map<string, number>(); for (const id of order) tri.set(id, tn++);
    const { cS, Wx, sigSet, specs, fip, sat } = r15Specs((id) => tri.get(id) as number), from = Wx.FULL.from;
    console.log(`회차 15 틀 변경 시험(queue-20261217.md): 첫 신호일 ${CAL[cS]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")} | 데이터: K200P 17건 보정 + 의심 종목-일 0% 처리 ${suspectLog.length}건`);
    for (const id of order) { trialNums.push(tri.get(id) as number); console.log(`\n연속 평가(${id}, 시험 ${tri.get(id)})`); verdicts.push(evaluate(h, Wx, specs[id]())); }
    const d13 = d13Of("LV1", cS, Wx), rm = rm1scOf(cS, Wx);
    const fipc = combineN([sliceSl(coreOf(2, undefined, 1).sl, from), slFromRun(runS(sat, fip.P0, cS, null, { lag: 1, detail: true }))], [R15_CORE_W, 1 - R15_CORE_W], CS_MOVE_COST, sigSet).run;
    const rows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13.base.res.run }, { nm: "RM1SC", run: rm.res.run }, { nm: "FIP1C", run: fipc }, ...order.map((id) => ({ nm: id, run: verdicts.find((v) => v.id === id)?.run as SimRun }))];
    console.log(`\n=== [R5] 같은 데이터(보정 + 0% 처리) 나란히 비교 (CAGR % / MDD %; 같은 시작일 ${from}~, 세 구간) ===\n| 구간 | ${rows.map((r) => r.nm).join(" | ")} |\n|---|${rows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${rows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    console.log(`\n=== [R6] 연 회전율 % / 비용 합계 %(연속) ===\n${rows.map((r) => { const x = h.st(r.run, Wx.FULL); return `${r.nm} ${f2(x.turnover)} / ${f2(x.cost)}`; }).join(" | ")}`);
    if (order.includes("WKS1")) { const ws = runS(mkWKS(fip), WKS_P0, cS, null, { lag: 1, detail: true }), fs = runS(sat, fip.P0, cS, null, { lag: 1, detail: true }); console.log(`[R15-I] WKS1 위성 단독 연 회전율 ${f2(h.st(ws, Wx.FULL).turnover)}% vs FIP1 월 리밸 위성 ${f2(h.st(fs, Wx.FULL).turnover)}% | 위성 단독 CAGR/MDD ${f2(h.st(ws, Wx.FULL).cagr)} / ${f2(h.st(ws, Wx.FULL).mdd)} vs FIP1 ${f2(h.st(fs, Wx.FULL).cagr)} / ${f2(h.st(fs, Wx.FULL).mdd)}`); }
    const ser = rows.filter((r) => r.nm !== "069500" && r.nm !== "DS6").map((r) => ({ nm: r.nm, m: new Map(r.run.dates.map((d, i) => [d, r.run.ret[i]])) }));
    const dd = rows[rows.length - 1].run.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
    const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
    console.log(`\n=== [H2] 일간 수익률 상관(공통 ${dd.length}일, ${dd[0]}~) ===\n| | ${ser.map((x) => x.nm).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
    for (const x of ser) console.log(`| ${x.nm} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
  } else if (MODE === "mtax") {
    // 다중 검정 보정 연구(정보용, 2026-12-14 사용자 지시, 시험 번호 없음): 자동 회차 1~13(시험 355~512) 가설을 axtest와 같은 명세(axPrep → mkAX → mkS·mkC, 월말 sigSet)로
    // 다시 만들어 evaluate의 계열 저장 모드로 일간 수익 계열만 적는다. 정의·데이터·시드 변경 없음.
    if (!mtCaptureOn()) throw new Error("mtax는 계열 저장 모드(pilot=mt, MT_CAPTURE_DIR)에서만 실행한다 — 중단");
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("correct=k200p17 zero=1 필요 — 중단");
    const all = MT_AX_IDS.filter((id) => !IDS || IDS.has(id));
    console.log(`[MT] 자동 회차 1~13 계열 저장: ${all.length}개 가설(단독 + 코어) | 보정 + 의심 종목-일 0% 처리 ${suspectLog.length}건`);
    for (const id of all) {
      const HY = axHypOf(id);
      await axPrep(HY);
      // 적재 순서 보정: axPrep4는 회차 12 자료를 처음 읽을 때만 IRV1용 자본 표(loadEqTables)를 읽는다. 원 시험은 가설마다 따로 실행했으므로
      // 같은 프로세스에서 IRM1·USL1 뒤에 오는 IRV1(·IRV1을 구성으로 쓰는 회차 13 묶음)에도 같은 표를 읽어 둔다(멱등, 정의 변경 없음).
      if (HY.id === "IRV1" || (AX13_IDS as readonly string[]).includes(HY.id)) await loadEqTables();
      const mx1 = mkAX(HY, HY.id, HY.P0, HY.nbs), cN = startOf(mx1, false), Wx = axWindows(cN), from = Wx.FULL.from;
      if ((HY.startSignal === AX_STD_START_SIGNAL && cN !== startOf(RM1, false)) || CAL[cN] !== HY.startSignal || from !== CAL[cN + 1]) throw new Error(`${HY.id} 첫 신호일 ${CAL[cN]}·수익률 집계 시작 ${from} ≠ 사전등록(${HY.startSignal}) — 중단`);
      const sigSet = new Set(monthEndIdx.filter((c) => c > cN).map((c) => CAL[c]));
      verdicts.push(evaluate(h, Wx, mkS(mx1, HY.id, HY.trial, false, cN, Wx, `${HY.id}: ${HY.name}(위성 단독)`)));
      verdicts.push(evaluate(h, Wx, mkC(mx1, HY.id + "C", HY.trial + 1, cN, Wx, `${HY.id}C: DS6 코어 40% + 위성 60% = ${HY.id}, 월 리밸런스`, sigSet)));
    }
  } else if (MODE === "axtest") {
    const HY = axHyp();
    await axPrep(HY);
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    console.log(`자동 회차 시험 설정(${HY.id} ${HY.name}): 데이터: K200P 17건 보정 적용 + 의심 종목-일 0% 처리 ${suspectLog.length}건, 소멸 관례 vbVanishLoss | 정의: queue-20261203.md`);
    const mx1 = mkAX(HY, HY.id, HY.P0, HY.nbs), cN = startOf(mx1, false), Wx = axWindows(cN), from = Wx.FULL.from;
    if ((HY.startSignal === AX_STD_START_SIGNAL && cN !== startOf(RM1, false)) || CAL[cN] !== HY.startSignal || from !== CAL[cN + 1]) throw new Error(`${HY.id} 첫 신호일 ${CAL[cN]}·수익률 집계 시작 ${from} ≠ 사전등록(${HY.startSignal}) — 중단`);
    const sigSet = new Set(monthEndIdx.filter((c) => c > cN).map((c) => CAL[c]));
    console.log(`연속 평가 공통: 첫 신호일 ${CAL[cN]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(${HY.id}, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkS(mx1, HY.id, trial, false, cN, Wx, `${HY.id}: ${HY.name} — K200P(PIT) 신호 상위 30 동일 비중, 기존 보유는 순위 60 이내면 유지, 월말 신호·다음 거래일 종가 체결, 전량 투자`)));
    }
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(${HY.id}C, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkC(mx1, (HY.id + "C"), trial, cN, Wx, `${HY.id}C: DS6 코어 40% + 위성 60% = ${HY.id}, 월 리밸런스`, sigSet)));
    }
    // ---- 기준 실행(보고용) ----
    const win = V3_MDD_WINDOW;
    const rm1Run = runS(RM1, RM1.P0, cN, null, { lag: 1, detail: true });
    const d13 = d13Of("LV1", cN, Wx), rm1sc = rm1scOf(cN, Wx);
    const mxRun = verdicts.find((v) => v.id === HY.id)?.run as SimRun, mcRun = verdicts.find((v) => v.id === (HY.id + "C"))?.run as SimRun;
    // LV1·MV1 일간 상관용: DS6 위성 LV1(lv1Of)과 DS13M의 MV1(최소분산) 일별 계열(같은 코드·캐시)
    const lv1Run = lv1Of(1).run, mv1Run = d13Of("MV1", cN, Wx).base.low;
    // ---- [R5] 나란히 비교 ----
    // 회차 2 재개 후(멈춤 조건 ① 변경, queue-20261204.md §4): FIP1C를 같은 시작일로 새로 계산해 비교·상관표에 넣는다(FIP1 자신은 제외).
    const fipcRun: { dates: string[]; ret: number[] } | null = (AX2_HYPS[HY.id] || AX3_HYPS[HY.id] || AX4_HYPS[HY.id] || AX5_HYPS[HY.id] || AX6_HYPS[HY.id] || AX7_HYPS[HY.id] || AX8_HYPS[HY.id] || AX9_HYPS[HY.id] || AX10_HYPS[HY.id] || AX11_HYPS[HY.id] || AX12_HYPS[HY.id] || AX13_HYPS[HY.id] || AX14_HYPS[HY.id]) && HY.id !== "FIP1" ? (() => {
      const f1 = AX2_HYPS.FIP1, fs1 = runS(mkAX(f1, "FIP1-cmp", f1.P0, []), f1.P0, cN, null, { lag: 1, detail: true });
      return combineN([sliceSl(coreOf(2, undefined, 1, {}).sl, from), slFromRun(fs1)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run;
    })() : null;
    const cmpRows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13.base.res.run }, { nm: "RM1SC", run: rm1sc.res.run }, { nm: HY.id, run: mxRun }, { nm: (HY.id + "C"), run: mcRun }, ...(fipcRun ? [{ nm: "FIP1C", run: fipcRun }] : [])];
    console.log(`\n=== [R5] 같은 데이터(보정 적용 + 의심 종목-일 0% 처리) 기준 나란히 비교 (CAGR % / MDD %; 같은 시작일 ${from}~, 세 구간, DS13L·RM1SC는 같은 시작일로 새로 계산; DS6은 일별 40:60 재조정, 나머지는 월 1회 재조정) ===`);
    console.log(`| 구간 | ${cmpRows.map((r) => r.nm).join(" | ")} |\n|---|${cmpRows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${cmpRows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    const fl = cmpRows.map((r) => ({ nm: r.nm, s: h.st(r.run, Wx.FULL) }));
    console.log(`\n=== [R6] 연 회전율 % / 비용 합계 %(연속) ===\n${fl.map((x) => `${x.nm} ${f2(x.s.turnover)} / ${f2(x.s.cost)}`).join(" | ")}`);
    // ---- [R3] 연도별 ----
    const bh = BH_FROM(from), c6run = { dates: b6.res.run.dates.filter((d) => d >= from), ret: b6.res.run.ret.filter((_, k) => b6.res.run.dates[k] >= from) };
    for (const [nm, run] of [[HY.id, mxRun], [(HY.id + "C"), mcRun]] as [string, SimRun][]) {
      console.log(`\n=== [R3] ${nm} 연도별 수익률 % ===\n| 연도 | 069500 | DS6 | DS13L | RM1SC | ${nm} | ${nm} − 069500 %p | ${nm} − DS6 %p | ${nm} − DS13L %p | ${nm} − RM1SC %p |\n|---|---|---|---|---|---|---|---|---|---|`);
      const ex: number[][] = [[], [], [], []];
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const a = h.yearRet(bh, y), c6 = h.yearRet(c6run, y), cl = h.yearRet(d13.base.res.run, y), cr = h.yearRet(rm1sc.res.run, y), cc = h.yearRet(run, y);
        ex[0].push(cc - a); ex[1].push(cc - c6); ex[2].push(cc - cl); ex[3].push(cc - cr);
        console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cl)} | ${f2(cr)} | ${f2(cc)} | ${sg(cc - a)} | ${sg(cc - c6)} | ${sg(cc - cl)} | ${sg(cc - cr)} |`);
      }
      console.log(`${nm} 승·패 연수: 069500 대비 승 ${ex[0].filter((x) => x > 0).length} / 패 ${ex[0].filter((x) => x < 0).length} (평균 ${sg(avg(ex[0]))}%p, 중앙값 ${sg(median(ex[0]))}%p) | DS6 대비 승 ${ex[1].filter((x) => x > 0).length} / 패 ${ex[1].filter((x) => x < 0).length} (평균 ${sg(avg(ex[1]))}%p) | DS13L 대비 승 ${ex[2].filter((x) => x > 0).length} / 패 ${ex[2].filter((x) => x < 0).length} (평균 ${sg(avg(ex[2]))}%p, 중앙값 ${sg(median(ex[2]))}%p) | RM1SC 대비 승 ${ex[3].filter((x) => x > 0).length} / 패 ${ex[3].filter((x) => x < 0).length} (평균 ${sg(avg(ex[3]))}%p, 중앙값 ${sg(median(ex[3]))}%p)`);
      console.log(`${nm} 2025·2026년 069500 대비: 2025 ${f2(h.yearRet(run, 2025))}% vs ${f2(h.yearRet(bh, 2025))}%(${sg(h.yearRet(run, 2025) - h.yearRet(bh, 2025))}%p) | 2026 ${f2(h.yearRet(run, 2026))}% vs ${f2(h.yearRet(bh, 2026))}%(${sg(h.yearRet(run, 2026) - h.yearRet(bh, 2026))}%p)`);
    }
    const pt = pathTgG(mx1, cN);
    // ---- [H1] 삼성전자·SK하이닉스 ----
    console.log(`\n=== [H1] ${HY.id}·${HY.id}C의 삼성전자·SK하이닉스 보유 여부와 평균 목표 비중 ===`);
    {
      const coreRun = coreOf(2, undefined, 1, {}).run, all = [...(mxRun as unknown as RebalRun).trades, ...((mxRun as unknown as RebalRun).open ?? [])];
      for (const code of V3_WATCH) {
        let nHold = 0, wS = 0, wCore = 0;
        for (const { c, t } of pt) { const w = t.get(code) ?? 0; if (w > 0) nHold++; wS += w; const ev = [...coreRun.events].filter((e) => e.c <= c + 1).pop(); wCore += ev ? (ev.w[ev.set.indexOf(code)] ?? 0) : 0; }
        const n = pt.length, ts = all.filter((t) => t.code === code);
        console.log(`${label(code)} ${HY.id}: 월말 목표 보유 ${nHold}/${n}개 신호일(구간 ${ts.length}건) | 평균 목표 비중(계좌 기준 %): ${HY.id} ${f2((wS / n) * 100)} | ${HY.id}C = 코어 40% × ${f2((wCore / n) * 100)} + 위성 60% × ${f2((wS / n) * 100)} = ${f2(0.4 * (wCore / n) * 100 + 0.6 * (wS / n) * 100)}%`);
      }
    }
    // ---- [H2] 일간 수익률 상관계수 ----
    console.log(`\n=== [H2] 일간 수익률 상관계수(공통 구간 ${from}~${h.dataEnd}, 정보용; LV1·MV1은 각자 시작일 이후) ===`);
    {
      const mkSer = (name: string, r: { dates: string[]; ret: number[] }): { name: string; m: Map<string, number> } => ({ name, m: new Map(r.dates.map((d, i2) => [d, r.ret[i2]])) });
      // 회차 2 정보용: 관련 회차 1 가설(단독·코어)과의 상관(queue-20261204.md §2 H5·H9)
      const rel: { name: string; m: Map<string, number> }[] = [];
      for (const rid of AX2_CORR_WITH[HY.id] ?? []) {
        const hy1 = AX_HYPS[rid], r1 = runS(mkAX(hy1, `${rid}-rel`, hy1.P0, []), hy1.P0, cN, null, { lag: 1, detail: true });
        const coreRel = sliceSl(coreOf(2, undefined, 1, {}).sl, from), cr1 = combineN([coreRel, slFromRun(r1)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run;
        rel.push(mkSer(rid, r1), mkSer(rid + "C", cr1));
      }
      const ser = [mkSer(HY.id, mxRun), mkSer((HY.id + "C"), mcRun), ...rel, ...(fipcRun ? [mkSer("FIP1C", fipcRun)] : []), mkSer("RM1", rm1Run), mkSer("LV1", lv1Run), mkSer("MV1", mv1Run), mkSer("DS13L", d13.base.res.run), mkSer("RM1SC", rm1sc.res.run), mkSer("DS6", b6.res.run), mkSer("069500", { dates: h.bhP.dates, ret: h.bhP.ret })];
      const dd = mxRun.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), n = xs.length, mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i2 = 0; i2 < n; i2++) { sxy += (xs[i2] - mx) * (ys[i2] - my); sxx += (xs[i2] - mx) ** 2; syy += (ys[i2] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      console.log(`공통 ${dd.length}일(${dd[0]}~)`);
      console.log(`| | ${ser.map((x) => x.name).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
      for (const x of ser) console.log(`| ${x.name} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
    }
    // ---- [H3] VB1 MDD 구간 ----
    console.log(`\n=== [H3] VB1 MDD 구간(${win.from}~${win.to}) 구간 수익·낙폭(정보용) ===`);
    {
      console.log("| 전략 | 구간 복리 수익 % | 구간 내 낙폭 MDD % | 연속 전체 MDD % |\n|---|---|---|---|");
      for (const r of cmpRows) { const ws = winStat(r.run, win.from, win.to); console.log(`| ${r.nm} | ${f2(ws.tot)} | ${f2(ws.mdd)} | ${f2(h.st(r.run, Wx.FULL).mdd)} |`); }
    }
    // ---- [H4] 하루 지연(C) ----
    console.log(`\n=== [H4] 하루 지연(C 관문, 진입·청산·재조정 +1거래일) 연속 CAGR·MDD 변화 — 각 시험의 "지연 버전" 줄과 같은 값을 다시 모은 요약 ===`);
    {
      const dl = runS(mx1, HY.P0, cN, null, { lag: 2, detail: true }), b = h.st(mxRun, Wx.FULL), d2 = h.st(dl, Wx.FULL);
      console.log(`${HY.id}: 기준 ${f2(b.cagr)} / ${f2(b.mdd)} → 지연 ${f2(d2.cagr)} / ${f2(d2.mdd)} (CAGR ${sg(d2.cagr - b.cagr)}%p, MDD ${sg(d2.mdd - b.mdd)}%p)`);
      const dlC = combineN([sliceSl(coreOf(2, undefined, 2, {}).sl, from), slFromRun(dl)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run, bc = h.st(mcRun, Wx.FULL), dc = h.st(dlC, Wx.FULL);
      console.log(`${HY.id}C: 기준 ${f2(bc.cagr)} / ${f2(bc.mdd)} → 지연 ${f2(dc.cagr)} / ${f2(dc.mdd)} (CAGR ${sg(dc.cagr - bc.cagr)}%p, MDD ${sg(dc.mdd - bc.mdd)}%p)`);
    }
  } else if (MODE === "nstest") {
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    console.log(`순발행 시험 설정: 데이터: K200P 17건 보정 적용 + 의심 종목-일 0% 처리 ${suspectLog.length}건, 소멸 관례 vbVanishLoss | 대리 주식 수 = 시총 ÷ (원 종가 × 분할·병합 누적 계수)(가격 보정·중립화 제외)`);
    const ns1 = mkNS("NS1", NS1_P0, NS1_NB), cN = startOf(ns1, false), Wx = windowsFor(cN), from = Wx.FULL.from;
    if (cN !== startOf(RM1, false) || CAL[cN] !== NS_START_SIGNAL || from !== NS_START_FIRST_FILL) throw new Error(`NS1 첫 신호일 ${CAL[cN]}·수익률 집계 시작 ${from} ≠ 사전등록(${NS_START_SIGNAL}·${NS_START_FIRST_FILL}) — 중단`);
    const sigSet = new Set(monthEndIdx.filter((c) => c > cN).map((c) => CAL[c]));
    console.log(`연속 평가 공통: 첫 신호일 ${CAL[cN]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(NS1, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkS(ns1, "NS1", trial, false, cN, Wx, `NS1: ${nsGateTitle}`)));
    }
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(NS1C, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkC(ns1, "NS1C", trial, cN, Wx, "NS1C: DS6 코어 40% + 위성 60% = NS1, 월 리밸런스", sigSet)));
    }
    // ---- 기준 실행(보고용) ----
    const win = V3_MDD_WINDOW;
    const rm1Run = runS(RM1, RM1.P0, cN, null, { lag: 1, detail: true });
    const d13 = d13Of("LV1", cN, Wx), rm1sc = rm1scOf(cN, Wx);
    const nsRun = verdicts.find((v) => v.id === "NS1")?.run as SimRun, ncRun = verdicts.find((v) => v.id === "NS1C")?.run as SimRun;
    // VB1(저PBR) 일간 상관용: 시작 월말 V_START(= 2011-05-31, 앞선 VB1 시험과 같음)
    await loadEqTables();
    requireStart();
    const vb1 = mkVB("VB1", VB1_P0, VB1_NB), vb1Run = runS(vb1, VB1_P0, cStartV, null, { lag: 1, detail: true });
    // ---- [R5] 나란히 비교 ----
    const cmpRows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13.base.res.run }, { nm: "RM1SC", run: rm1sc.res.run }, { nm: "NS1", run: nsRun }, { nm: "NS1C", run: ncRun }];
    console.log(`\n=== [R5] 같은 데이터(보정 적용 + 의심 종목-일 0% 처리) 기준 나란히 비교 (CAGR % / MDD %; 같은 시작일 ${from}~, 세 구간, DS13L·RM1SC는 같은 시작일로 새로 계산; DS6은 일별 40:60 재조정, 나머지는 월 1회 재조정) ===`);
    console.log(`| 구간 | ${cmpRows.map((r) => r.nm).join(" | ")} |\n|---|${cmpRows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${cmpRows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    const fl = cmpRows.map((r) => ({ nm: r.nm, s: h.st(r.run, Wx.FULL) }));
    console.log(`\n=== [R6] 연 회전율 % / 비용 합계 %(연속) ===\n${fl.map((x) => `${x.nm} ${f2(x.s.turnover)} / ${f2(x.s.cost)}`).join(" | ")}`);
    // ---- [R3] 연도별 ----
    const bh = BH_FROM(from), c6run = { dates: b6.res.run.dates.filter((d) => d >= from), ret: b6.res.run.ret.filter((_, k) => b6.res.run.dates[k] >= from) };
    for (const [nm, run] of [["NS1", nsRun], ["NS1C", ncRun]] as [string, SimRun][]) {
      console.log(`\n=== [R3] ${nm} 연도별 수익률 % ===\n| 연도 | 069500 | DS6 | DS13L | RM1SC | ${nm} | ${nm} − 069500 %p | ${nm} − DS6 %p | ${nm} − DS13L %p | ${nm} − RM1SC %p |\n|---|---|---|---|---|---|---|---|---|---|`);
      const ex: number[][] = [[], [], [], []];
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const a = h.yearRet(bh, y), c6 = h.yearRet(c6run, y), cl = h.yearRet(d13.base.res.run, y), cr = h.yearRet(rm1sc.res.run, y), cc = h.yearRet(run, y);
        ex[0].push(cc - a); ex[1].push(cc - c6); ex[2].push(cc - cl); ex[3].push(cc - cr);
        console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cl)} | ${f2(cr)} | ${f2(cc)} | ${sg(cc - a)} | ${sg(cc - c6)} | ${sg(cc - cl)} | ${sg(cc - cr)} |`);
      }
      console.log(`${nm} 승·패 연수: 069500 대비 승 ${ex[0].filter((x) => x > 0).length} / 패 ${ex[0].filter((x) => x < 0).length} (평균 ${sg(avg(ex[0]))}%p, 중앙값 ${sg(median(ex[0]))}%p) | DS6 대비 승 ${ex[1].filter((x) => x > 0).length} / 패 ${ex[1].filter((x) => x < 0).length} (평균 ${sg(avg(ex[1]))}%p) | DS13L 대비 승 ${ex[2].filter((x) => x > 0).length} / 패 ${ex[2].filter((x) => x < 0).length} (평균 ${sg(avg(ex[2]))}%p, 중앙값 ${sg(median(ex[2]))}%p) | RM1SC 대비 승 ${ex[3].filter((x) => x > 0).length} / 패 ${ex[3].filter((x) => x < 0).length} (평균 ${sg(avg(ex[3]))}%p, 중앙값 ${sg(median(ex[3]))}%p)`);
      console.log(`${nm} 2025·2026년 069500 대비: 2025 ${f2(h.yearRet(run, 2025))}% vs ${f2(h.yearRet(bh, 2025))}%(${sg(h.yearRet(run, 2025) - h.yearRet(bh, 2025))}%p) | 2026 ${f2(h.yearRet(run, 2026))}% vs ${f2(h.yearRet(bh, 2026))}%(${sg(h.yearRet(run, 2026) - h.yearRet(bh, 2026))}%p)`);
    }
    // ---- [N1] 순발행 음수 종목 비중 ----
    const pt = pathTgG(ns1, cN);
    console.log(`\n=== [N1] NS1 월말 목표표의 순발행 구성(신호일 ${pt.length}개, 창 ${NS1_P0.win}) ===`);
    {
      let wNeg = 0, wZero = 0, wPos = 0, nNegAll = 0;
      const nNeg: number[] = [], byYr = new Map<string, { neg: number; n: number }>();
      for (const { c, t } of pt) {
        const xOf = new Map(nsList(c, NS1_P0).map((x) => [x.code, x.x]));
        let neg = 0, zero = 0, pos = 0, k = 0;
        for (const [code, w] of t) { const x = xOf.get(code) ?? 0; if (x < 0) { neg += w; k++; } else if (x === 0) zero += w; else pos += w; }
        wNeg += neg; wZero += zero; wPos += pos; nNeg.push(k); nNegAll += k;
        const y = CAL[c].slice(0, 4), e = byYr.get(y) ?? { neg: 0, n: 0 }; e.neg += neg; e.n++; byYr.set(y, e);
      }
      const n = pt.length;
      console.log(`순발행 음수(주식 수 감소) 종목 비중 평균 ${f2((wNeg / n) * 100)}% | 동률 0(주식 수 불변)으로 채워진 비중 ${f2((wZero / n) * 100)}% | 양수 ${f2((wPos / n) * 100)}% | 월평균 음수 종목 ${f2(avg(nNeg))}개(최소 ${Math.min(...nNeg)} 최대 ${Math.max(...nNeg)}) | 연도별 음수 비중 %: ${[...byYr.entries()].sort().map(([y, e]) => `${y} ${f2((e.neg / e.n) * 100)}`).join(" · ")}`);
    }
    // ---- [H1] 삼성전자·SK하이닉스 ----
    console.log(`\n=== [H1] NS1·NS1C의 삼성전자·SK하이닉스 보유 여부와 평균 목표 비중 ===`);
    {
      const coreRun = coreOf(2, undefined, 1, {}).run, all = [...(nsRun as unknown as RebalRun).trades, ...((nsRun as unknown as RebalRun).open ?? [])];
      for (const code of V3_WATCH) {
        let nHold = 0, wS = 0, wCore = 0;
        for (const { c, t } of pt) { const w = t.get(code) ?? 0; if (w > 0) nHold++; wS += w; const ev = [...coreRun.events].filter((e) => e.c <= c + 1).pop(); wCore += ev ? (ev.w[ev.set.indexOf(code)] ?? 0) : 0; }
        const n = pt.length, ts = all.filter((t) => t.code === code);
        console.log(`${label(code)} NS1: 월말 목표 보유 ${nHold}/${n}개 신호일(구간 ${ts.length}건) | 평균 목표 비중(계좌 기준 %): NS1 ${f2((wS / n) * 100)} | NS1C = 코어 40% × ${f2((wCore / n) * 100)} + 위성 60% × ${f2((wS / n) * 100)} = ${f2(0.4 * (wCore / n) * 100 + 0.6 * (wS / n) * 100)}%`);
      }
    }
    // ---- [H2] 일간 수익률 상관계수 ----
    console.log(`\n=== [H2] 일간 수익률 상관계수(공통 구간 ${from}~${h.dataEnd}, 정보용; VB1은 시작 ${V_START}이라 공통 구간이 그 이후) ===`);
    {
      const mkSer = (name: string, r: { dates: string[]; ret: number[] }): { name: string; m: Map<string, number> } => ({ name, m: new Map(r.dates.map((d, i2) => [d, r.ret[i2]])) });
      const ser = [mkSer("NS1", nsRun), mkSer("NS1C", ncRun), mkSer("RM1", rm1Run), mkSer("VB1", vb1Run), mkSer("DS13L", d13.base.res.run), mkSer("RM1SC", rm1sc.res.run), mkSer("DS6", b6.res.run), mkSer("069500", { dates: h.bhP.dates, ret: h.bhP.ret })];
      const dd = nsRun.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), n = xs.length, mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i2 = 0; i2 < n; i2++) { sxy += (xs[i2] - mx) * (ys[i2] - my); sxx += (xs[i2] - mx) ** 2; syy += (ys[i2] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      console.log(`공통 ${dd.length}일(${dd[0]}~)`);
      console.log(`| | ${ser.map((x) => x.name).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
      for (const x of ser) console.log(`| ${x.name} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
    }
    // ---- [H3] VB1 MDD 구간 ----
    console.log(`\n=== [H3] VB1 MDD 구간(${win.from}~${win.to}) 구간 수익·낙폭(정보용) ===`);
    {
      console.log("| 전략 | 구간 복리 수익 % | 구간 내 낙폭 MDD % | 연속 전체 MDD % |\n|---|---|---|---|");
      for (const r of cmpRows) { const ws = winStat(r.run, win.from, win.to); console.log(`| ${r.nm} | ${f2(ws.tot)} | ${f2(ws.mdd)} | ${f2(h.st(r.run, Wx.FULL).mdd)} |`); }
    }
    // ---- [H4] 하루 지연(C) ----
    console.log(`\n=== [H4] 하루 지연(C 관문, 진입·청산·재조정 +1거래일) 연속 CAGR·MDD 변화 — 각 시험의 "지연 버전" 줄과 같은 값을 다시 모은 요약 ===`);
    {
      const dl = runS(ns1, NS1_P0, cN, null, { lag: 2, detail: true }), b = h.st(nsRun, Wx.FULL), d2 = h.st(dl, Wx.FULL);
      console.log(`NS1: 기준 ${f2(b.cagr)} / ${f2(b.mdd)} → 지연 ${f2(d2.cagr)} / ${f2(d2.mdd)} (CAGR ${sg(d2.cagr - b.cagr)}%p, MDD ${sg(d2.mdd - b.mdd)}%p)`);
      const dlC = combineN([sliceSl(coreOf(2, undefined, 2, {}).sl, from), slFromRun(dl)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run, bc = h.st(ncRun, Wx.FULL), dc = h.st(dlC, Wx.FULL);
      console.log(`NS1C: 기준 ${f2(bc.cagr)} / ${f2(bc.mdd)} → 지연 ${f2(dc.cagr)} / ${f2(dc.mdd)} (CAGR ${sg(dc.cagr - bc.cagr)}%p, MDD ${sg(dc.mdd - bc.mdd)}%p)`);
    }
  } else if (MODE === "imtest") {
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    console.log(`업종 모멘텀 시험 설정: 데이터: K200P 17건 보정 적용 + 의심 종목-일 0% 처리 ${suspectLog.length}건, 소멸 관례 vbVanishLoss(HM·CW와 같음) | 업종 = DART induty_code 현재값 앞 2자리(PIT 아님, ${indAllIM.size}종목)`);
    const im1 = mkIM("IM1", IM1_P0, IM1_NB), cI = startOf(im1, false), Wx = windowsFor(cI), from = Wx.FULL.from;
    if (cI !== startOf(RM1, false) || CAL[cI] !== IM_START_SIGNAL || from !== IM_START_FIRST_FILL) throw new Error(`IM1 첫 신호일 ${CAL[cI]}·수익률 집계 시작 ${from} ≠ 사전등록(${IM_START_SIGNAL}·${IM_START_FIRST_FILL}) — 중단`);
    const sigSet = new Set(monthEndIdx.filter((c) => c > cI).map((c) => CAL[c]));
    console.log(`연속 평가 공통: 첫 신호일 ${CAL[cI]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")}`);
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(IM1, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkS(im1, "IM1", trial, false, cI, Wx, `IM1: ${imGateTitle}`)));
    }
    {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(IM1C, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkC(im1, "IM1C", trial, cI, Wx, "IM1C: DS6 코어 40% + 위성 60% = IM1, 월 리밸런스", sigSet)));
    }
    // ---- 기준 실행(보고용) ----
    const win = V3_MDD_WINDOW;
    const rm1Run = runS(RM1, RM1.P0, cI, null, { lag: 1, detail: true });
    const d13 = d13Of("LV1", cI, Wx), rm1sc = rm1scOf(cI, Wx);
    const imRun = verdicts.find((v) => v.id === "IM1")?.run as SimRun, icRun = verdicts.find((v) => v.id === "IM1C")?.run as SimRun;
    // ---- [R5] 나란히 비교 ----
    const cmpRows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13.base.res.run }, { nm: "RM1SC", run: rm1sc.res.run }, { nm: "IM1", run: imRun }, { nm: "IM1C", run: icRun }];
    console.log(`\n=== [R5] 같은 데이터(보정 적용 + 의심 종목-일 0% 처리) 기준 나란히 비교 (CAGR % / MDD %; 같은 시작일 ${from}~, 세 구간, DS13L·RM1SC는 같은 시작일로 새로 계산; DS6은 일별 40:60 재조정, 나머지는 월 1회 재조정) ===`);
    console.log(`| 구간 | ${cmpRows.map((r) => r.nm).join(" | ")} |\n|---|${cmpRows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${cmpRows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    const fl = cmpRows.map((r) => ({ nm: r.nm, s: h.st(r.run, Wx.FULL) }));
    console.log(`\n=== [R6] 연 회전율 % / 비용 합계 %(연속) ===\n${fl.map((x) => `${x.nm} ${f2(x.s.turnover)} / ${f2(x.s.cost)}`).join(" | ")}`);
    // ---- [R3] 연도별 ----
    const bh = BH_FROM(from), c6run = { dates: b6.res.run.dates.filter((d) => d >= from), ret: b6.res.run.ret.filter((_, k) => b6.res.run.dates[k] >= from) };
    for (const [nm, run] of [["IM1", imRun], ["IM1C", icRun]] as [string, SimRun][]) {
      console.log(`\n=== [R3] ${nm} 연도별 수익률 % ===\n| 연도 | 069500 | DS6 | DS13L | RM1SC | ${nm} | ${nm} − 069500 %p | ${nm} − DS6 %p | ${nm} − DS13L %p | ${nm} − RM1SC %p |\n|---|---|---|---|---|---|---|---|---|---|`);
      const ex: number[][] = [[], [], [], []];
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const a = h.yearRet(bh, y), c6 = h.yearRet(c6run, y), cl = h.yearRet(d13.base.res.run, y), cr = h.yearRet(rm1sc.res.run, y), cc = h.yearRet(run, y);
        ex[0].push(cc - a); ex[1].push(cc - c6); ex[2].push(cc - cl); ex[3].push(cc - cr);
        console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cl)} | ${f2(cr)} | ${f2(cc)} | ${sg(cc - a)} | ${sg(cc - c6)} | ${sg(cc - cl)} | ${sg(cc - cr)} |`);
      }
      console.log(`${nm} 승·패 연수: 069500 대비 승 ${ex[0].filter((x) => x > 0).length} / 패 ${ex[0].filter((x) => x < 0).length} (평균 ${sg(avg(ex[0]))}%p, 중앙값 ${sg(median(ex[0]))}%p) | DS6 대비 승 ${ex[1].filter((x) => x > 0).length} / 패 ${ex[1].filter((x) => x < 0).length} (평균 ${sg(avg(ex[1]))}%p) | DS13L 대비 승 ${ex[2].filter((x) => x > 0).length} / 패 ${ex[2].filter((x) => x < 0).length} (평균 ${sg(avg(ex[2]))}%p, 중앙값 ${sg(median(ex[2]))}%p) | RM1SC 대비 승 ${ex[3].filter((x) => x > 0).length} / 패 ${ex[3].filter((x) => x < 0).length} (평균 ${sg(avg(ex[3]))}%p, 중앙값 ${sg(median(ex[3]))}%p)`);
      console.log(`${nm} 2025·2026년 069500 대비: 2025 ${f2(h.yearRet(run, 2025))}% vs ${f2(h.yearRet(bh, 2025))}%(${sg(h.yearRet(run, 2025) - h.yearRet(bh, 2025))}%p) | 2026 ${f2(h.yearRet(run, 2026))}% vs ${f2(h.yearRet(bh, 2026))}%(${sg(h.yearRet(run, 2026) - h.yearRet(bh, 2026))}%p)`);
    }
    // ---- [I1] 선택된 업종 빈도 ----
    console.log(`\n=== [I1] IM1 선택된 업종(월말 목표표 경로 기준, 신호일 ${monthEndIdx.filter((x) => x >= cI).length}개) ===`);
    const pt = pathTgG(im1, cI);
    {
      const freq = new Map<string, number>(), nSecs: number[] = [], nStk: number[] = [];
      let prev = new Set<string>(), repl = 0;
      for (const { t } of pt) {
        const g = new Set([...t.keys()].map((code) => secOfIM(code)));
        for (const x of g) freq.set(x, (freq.get(x) ?? 0) + 1);
        nSecs.push(g.size); nStk.push(t.size);
        repl += [...g].filter((x) => !prev.has(x)).length; prev = g;
      }
      const top = [...freq.entries()].sort((a, b) => b[1] - a[1]);
      console.log(`업종 선택 빈도 상위 5(월수 / ${pt.length}개월): ${top.slice(0, 5).map(([g, n]) => `${g} ${SAT_KSIC_DIVISION_NAMES[g] ?? "?"} ${n}(${f2((n / pt.length) * 100)}%)`).join(" · ")} | 선택된 적 있는 업종 ${freq.size}개 | 평균 선택 업종 수 ${f2(avg(nSecs))}, 평균 목표 종목 수 ${f2(avg(nStk))} | 월평균 신규 업종 교체 ${f2(repl / pt.length)}개(전체 ${repl}회)`);
    }
    // ---- [H1] 삼성전자·SK하이닉스 ----
    console.log(`\n=== [H1] IM1·IM1C의 삼성전자·SK하이닉스 보유 여부와 평균 목표 비중 ===`);
    {
      const coreRun = coreOf(2, undefined, 1, {}).run, all = [...(imRun as unknown as RebalRun).trades, ...((imRun as unknown as RebalRun).open ?? [])];
      for (const code of V3_WATCH) {
        let nHold = 0, wS = 0, wCore = 0;
        for (const { c, t } of pt) { const w = t.get(code) ?? 0; if (w > 0) nHold++; wS += w; const ev = [...coreRun.events].filter((e) => e.c <= c + 1).pop(); wCore += ev ? (ev.w[ev.set.indexOf(code)] ?? 0) : 0; }
        const n = pt.length, ts = all.filter((t) => t.code === code);
        console.log(`${label(code)} IM1: 월말 목표 보유 ${nHold}/${n}개 신호일(구간 ${ts.length}건) | 평균 목표 비중(계좌 기준 %): IM1 ${f2((wS / n) * 100)} | IM1C = 코어 40% × ${f2((wCore / n) * 100)} + 위성 60% × ${f2((wS / n) * 100)} = ${f2(0.4 * (wCore / n) * 100 + 0.6 * (wS / n) * 100)}%`);
      }
    }
    // ---- [H2] 일간 수익률 상관계수 ----
    console.log(`\n=== [H2] 일간 수익률 상관계수(공통 구간 ${from}~${h.dataEnd}, 정보용) ===`);
    {
      const mkSer = (name: string, r: { dates: string[]; ret: number[] }): { name: string; m: Map<string, number> } => ({ name, m: new Map(r.dates.map((d, i2) => [d, r.ret[i2]])) });
      const ser = [mkSer("IM1", imRun), mkSer("IM1C", icRun), mkSer("RM1", rm1Run), mkSer("DS13L", d13.base.res.run), mkSer("RM1SC", rm1sc.res.run), mkSer("DS6", b6.res.run), mkSer("069500", { dates: h.bhP.dates, ret: h.bhP.ret })];
      const dd = imRun.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), n = xs.length, mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i2 = 0; i2 < n; i2++) { sxy += (xs[i2] - mx) * (ys[i2] - my); sxx += (xs[i2] - mx) ** 2; syy += (ys[i2] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      console.log(`공통 ${dd.length}일`);
      console.log(`| | ${ser.map((x) => x.name).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
      for (const x of ser) console.log(`| ${x.name} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
    }
    // ---- [H3] VB1 MDD 구간 ----
    console.log(`\n=== [H3] VB1 MDD 구간(${win.from}~${win.to}) 구간 수익·낙폭(정보용) ===`);
    {
      console.log("| 전략 | 구간 복리 수익 % | 구간 내 낙폭 MDD % | 연속 전체 MDD % |\n|---|---|---|---|");
      for (const r of cmpRows) { const ws = winStat(r.run, win.from, win.to); console.log(`| ${r.nm} | ${f2(ws.tot)} | ${f2(ws.mdd)} | ${f2(h.st(r.run, Wx.FULL).mdd)} |`); }
    }
    // ---- [H4] 하루 지연(C) ----
    console.log(`\n=== [H4] 하루 지연(C 관문, 진입·청산·재조정 +1거래일) 연속 CAGR·MDD 변화 — 각 시험의 "지연 버전" 줄과 같은 값을 다시 모은 요약 ===`);
    {
      const dl = runS(im1, IM1_P0, cI, null, { lag: 2, detail: true }), b = h.st(imRun, Wx.FULL), d2 = h.st(dl, Wx.FULL);
      console.log(`IM1: 기준 ${f2(b.cagr)} / ${f2(b.mdd)} → 지연 ${f2(d2.cagr)} / ${f2(d2.mdd)} (CAGR ${sg(d2.cagr - b.cagr)}%p, MDD ${sg(d2.mdd - b.mdd)}%p)`);
      const dlC = combineN([sliceSl(coreOf(2, undefined, 2, {}).sl, from), slFromRun(dl)], [B5_CORE_W, 1 - B5_CORE_W], CS_MOVE_COST, sigSet).run, bc = h.st(icRun, Wx.FULL), dc = h.st(dlC, Wx.FULL);
      console.log(`IM1C: 기준 ${f2(bc.cagr)} / ${f2(bc.mdd)} → 지연 ${f2(dc.cagr)} / ${f2(dc.mdd)} (CAGR ${sg(dc.cagr - bc.cagr)}%p, MDD ${sg(dc.mdd - bc.mdd)}%p)`);
    }
  } else if (MODE === "cwtest") {
    if (!PRICE_CORRECTION_ON || !ZERO_SUSPECT_ON) throw new Error("보정 또는 의심 종목-일 0% 처리 미적용(correct=k200p17 zero=1 필요) — 시험하지 않고 중단해 보고한다");
    const Wx = windowsFor(cW), from = Wx.FULL.from, spec0 = cwSpec(CW_P0);
    if (CAL[cW] !== CW_START_SIGNAL || from !== CW_START_FIRST_FILL) throw new Error(`신호 시작일 ${CAL[cW]}·수익률 집계 시작 ${from} ≠ 사전등록(${CW_START_SIGNAL}·${CW_START_FIRST_FILL}) — 중단`);
    console.log(`코어 확장 시험 설정: 신호 시작일 ${CAL[cW]}, 수익률 집계 ${from}~${h.dataEnd} | 구간 ${Wx.NW.map(([n, w]) => `${n} ${w.from}~${w.to === "9999-12-31" ? h.dataEnd : w.to}`).join(" / ")} | 데이터: K200P 17건 보정 적용 + 의심 종목-일 0% 처리 ${suspectLog.length}건 | 코어: 시총 상위 ${CW_P0.n}종목, 종목당 상한 ${CW_P0.cap * 100}%`);
    for (const [id, which] of [["CW1", "CW1"], ["CW2", "CW2"]] as const) {
      const trial = tn++;
      trialNums.push(trial);
      console.log(`\n연속 평가(${id}, 시험 ${trial})`);
      verdicts.push(evaluate(h, Wx, mkCW(id, trial, which, Wx)));
    }
    const win = V3_MDD_WINDOW, d13 = d13Of("LV1", cW, Wx), rm1sc = rm1scOf(cW, Wx);
    const g1 = verdicts.find((v) => v.id === "CW1")?.run as SimRun, g2 = verdicts.find((v) => v.id === "CW2")?.run as SimRun;
    const cmpRows: { nm: string; run: { dates: string[]; ret: number[] } }[] = [{ nm: "069500", run: { dates: h.bhP.dates, ret: h.bhP.ret } }, { nm: "DS6", run: b6.res.run }, { nm: "DS13L", run: d13.base.res.run }, { nm: "RM1SC", run: rm1sc.res.run }, { nm: "CW1", run: g1 }, { nm: "CW2", run: g2 }];
    console.log(`\n=== [R5] 같은 데이터(보정 적용 + 의심 종목-일 0% 처리) 기준 나란히 비교 (CAGR % / MDD %; 같은 시작일 ${from}~, 세 구간, DS13L·RM1SC는 같은 시작일로 새로 계산; DS6은 일별 40:60 재조정, 나머지는 월 1회 재조정) ===`);
    console.log(`| 구간 | ${cmpRows.map((r) => r.nm).join(" | ")} |\n|---|${cmpRows.map(() => "---").join("|")}|`);
    for (const [nm, w] of Wx.ALL) console.log(`| ${nm} | ${cmpRows.map((r) => `${f2(h.st(r.run, w).cagr)} / ${f2(h.st(r.run, w).mdd)}`).join(" | ")} |`);
    const fl = cmpRows.map((r) => ({ nm: r.nm, s: h.st(r.run, Wx.FULL) }));
    console.log(`\n=== [R6] 연 회전율 % / 비용 합계 %(연속) ===\n${fl.map((x) => `${x.nm} ${f2(x.s.turnover)} / ${f2(x.s.cost)}`).join(" | ")}`);
    const bh = BH_FROM(from);
    for (const [nm, run, ref, rn] of [["CW1", g1, d13.base.res.run, "DS13L"], ["CW2", g2, rm1sc.res.run, "RM1SC"]] as [string, SimRun, { dates: string[]; ret: number[] }, string][]) {
      console.log(`\n=== [R3] ${nm} 연도별 수익률 % ===\n| 연도 | 069500 | DS6 | ${rn} | ${nm} | ${nm} − 069500 %p | ${nm} − DS6 %p | ${nm} − ${rn} %p |\n|---|---|---|---|---|---|---|---|`);
      const ex: number[][] = [[], [], []];
      for (let y = Number(from.slice(0, 4)); y <= Number(h.dataEnd.slice(0, 4)); y++) {
        const a = h.yearRet(bh, y), c6 = h.yearRet({ dates: b6.res.run.dates.filter((d) => d >= from), ret: b6.res.run.ret.filter((_, k) => b6.res.run.dates[k] >= from) }, y), cr = h.yearRet(ref, y), cc = h.yearRet(run, y);
        ex[0].push(cc - a); ex[1].push(cc - c6); ex[2].push(cc - cr);
        console.log(`| ${y} | ${f2(a)} | ${f2(c6)} | ${f2(cr)} | ${f2(cc)} | ${sg(cc - a)} | ${sg(cc - c6)} | ${sg(cc - cr)} |`);
      }
      console.log(`${nm} 승·패 연수: 069500 대비 승 ${ex[0].filter((x) => x > 0).length} / 패 ${ex[0].filter((x) => x < 0).length} (평균 ${sg(avg(ex[0]))}%p, 중앙값 ${sg(median(ex[0]))}%p) | DS6 대비 승 ${ex[1].filter((x) => x > 0).length} / 패 ${ex[1].filter((x) => x < 0).length} (평균 ${sg(avg(ex[1]))}%p) | ${rn} 대비 승 ${ex[2].filter((x) => x > 0).length} / 패 ${ex[2].filter((x) => x < 0).length} (평균 ${sg(avg(ex[2]))}%p, 중앙값 ${sg(median(ex[2]))}%p)`);
      console.log(`${nm} 2025·2026년 069500 대비: 2025 ${f2(h.yearRet(run, 2025))}% vs ${f2(h.yearRet(bh, 2025))}%(${sg(h.yearRet(run, 2025) - h.yearRet(bh, 2025))}%p) | 2026 ${f2(h.yearRet(run, 2026))}% vs ${f2(h.yearRet(bh, 2026))}%(${sg(h.yearRet(run, 2026) - h.yearRet(bh, 2026))}%p) [W6]`);
    }
    // ---- [W1] 코어 내 삼성전자·SK하이닉스 평균 비중과 계좌 전체 비중 / [W3] 코어 종목별 기여 상위 5 ----
    console.log(`\n=== [W1] 코어 내 삼성전자·SK하이닉스 평균 비중(수익률 집계일 ${from}~ 평균)과 계좌 전체 비중(= 코어 안 비중 × 코어 40%; 위성 비중은 코어 구성과 무관해 DS13L·RM1SC 시험 값과 같음) ===`);
    {
      const avgW = (sp: CoreSpec | undefined): { m: Map<string, number>; run: CoreRun } => {
        const m = new Map<string, number>(), nDay = { n: 0 };
        const run = E.simCore(sp?.N ?? 2, { lag: 1, capW: sp?.capW, onDay: (c, V, held) => { if (CAL[c] < from) return; nDay.n++; for (const [code, v] of held) if ((V3_WATCH as readonly string[]).includes(code)) m.set(code, (m.get(code) ?? 0) + v / V); } });
        for (const code of V3_WATCH) m.set(code, ((m.get(code) ?? 0) / Math.max(nDay.n, 1)) * 100);
        return { m, run };
      };
      const a0 = avgW(undefined), a1 = avgW(spec0);
      for (const code of V3_WATCH) console.log(`${label(code)}: 코어 안 기존 코어(2종목) ${f2(a0.m.get(code) ?? 0)}% → CW 코어 ${f2(a1.m.get(code) ?? 0)}% | 계좌 전체(코어 부분) ${f2(((a0.m.get(code) ?? 0) * B5_CORE_W))}% → ${f2(((a1.m.get(code) ?? 0) * B5_CORE_W))}%`);
      console.log(`\n=== [W3] 코어 종목별 손익 기여 상위 5(CW 코어, 계좌 대비 %p = 거래 손익 ÷ 진입 시 코어 평가액 × 코어 40%, 닫힌 레그 + 열린 레그) ===`);
      const by = new Map<string, number>();
      for (const t of [...a1.run.trades, ...a1.run.open]) if (CAL[t.exitC] >= from) by.set(t.code, (by.get(t.code) ?? 0) + ((t.proceeds - t.spend) / t.vAtEntry) * B5_CORE_W * 100);
      const top = [...by.entries()].sort((x, y) => y[1] - x[1]).slice(0, 5), tot = [...by.values()].reduce((x, y) => x + y, 0);
      console.log(top.map(([code, v]) => `${label(code)} ${sg(v)}%p`).join(" | ") + ` | 코어 레그 전체 합 ${sg(tot)}%p(종목 ${by.size}개)`);
    }
    console.log(`\n=== [W5] VB1 MDD 구간(${win.from}~${win.to}) 구간 수익·낙폭(정보용) ===`);
    console.log("| 전략 | 구간 복리 수익 % | 구간 내 낙폭 MDD % | 연속 전체 MDD % |\n|---|---|---|---|");
    for (const r of cmpRows) { const ws = winStat(r.run, win.from, win.to); console.log(`| ${r.nm} | ${f2(ws.tot)} | ${f2(ws.mdd)} | ${f2(h.st(r.run, Wx.FULL).mdd)} |`); }
    console.log(`\n=== [W7] 일간 수익률 상관계수(공통 구간 ${from}~${h.dataEnd}, 정보용) ===`);
    {
      const mkSer = (name: string, r: { dates: string[]; ret: number[] }): { name: string; m: Map<string, number> } => ({ name, m: new Map(r.dates.map((d, i2) => [d, r.ret[i2]])) });
      const ser = cmpRows.map((r) => mkSer(r.nm, r.run));
      const dd = g1.dates.filter((d) => d >= from && ser.every((x) => x.m.has(d)));
      const corr = (x: Map<string, number>, y: Map<string, number>): number => { const xs = dd.map((d) => x.get(d) as number), ys = dd.map((d) => y.get(d) as number), n = xs.length, mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0; for (let i2 = 0; i2 < n; i2++) { sxy += (xs[i2] - mx) * (ys[i2] - my); sxx += (xs[i2] - mx) ** 2; syy += (ys[i2] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      console.log(`공통 ${dd.length}일\n| | ${ser.map((x) => x.name).join(" | ")} |\n|---|${ser.map(() => "---").join("|")}|`);
      for (const x of ser) console.log(`| ${x.name} | ${ser.map((y) => f2(corr(x.m, y.m))).join(" | ")} |`);
    }
  }
  summaryReport(verdicts, trialNums, { prior: Number(process.env.B5_TRIAL ?? "294") - 1, contamNote: "경고(오염): 2011~2026은 선행 연구에서 반복해 본 데이터다. 변형(F·C 형태)은 DS6·DS7·DS10 결과를 본 뒤 만든 것(선택 편향)이라 순수 검증이 아니다." });
  if (PRICE_CORRECTION_ON) console.log("※ 보정 재채점: 아래 누적 시험 횟수·기대 건수는 원 시험 번호 기준 표기이며 이 재채점은 누적 시험 308에 더하지 않는다(사용자 지정).");
  console.log(`사전 고지: 이 묶음 누적 시험 ${Number(process.env.B5_TRIAL ?? "294") - 1 + trialNums.length}회 기준 우연 통과 기대 ${((Number(process.env.B5_TRIAL ?? "294") - 1 + trialNums.length) * 0.05).toFixed(2)}건(근사). 통과 후보가 있어도 독립 확인 전에는 후보일 뿐이다. 정의는 첫 시험 전에 고정했고 결과를 보고 바꾸지 않았다.`);
  console.log(`\n=== 실행 지표 ===\nSupabase 읽은 행: ${Object.entries(dbRead).map(([kk, v]) => `${kk} ${v}`).join(" | ") || "없음"} | ${storageLine()} | Supabase 쓴 행 0 | Storage 쓰기 0 | 외부 요청 0 | DART 호출 0 | 소요 ${((Date.now() - T0) / 60000).toFixed(1)}분 | 시험 번호 ${trialNums.join(",")}`);
}

main().catch((e) => { console.error(e instanceof Error ? e.stack : e); process.exit(1); });
