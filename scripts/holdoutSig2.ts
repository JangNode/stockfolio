/**
 * [임시 연구 — 병합 금지] 2001~2010 위성 신호 재검증(검증 2차)용 데이터 정정 규칙 — 사전등록 docs/research/holdout-sig2-prereg.md.
 * "결과를 본 뒤의 데이터 정정"(1차 결과 holdout-sig-summary.md를 본 뒤 사용자 결정, 2026-12-16)이다.
 * 규칙(사전등록 고정): 종목 행 순서상 직전 행 대비 하루 수익률(거래정지 뒤 재개일 포함)이 그날 가격제한폭 + 허용 0.5%p를 넘으면
 *       예탁원 기업 행위 기록 여부와 관계없이 0%로 둔다(원안 "기록 없을 때만"은 정정 전 집계 뒤 사용자 결정으로 바꿈). 기록 유무는 집계용으로만 쓴다.
 *       예외는 기존 의심 종목-일 0% 처리(zeroSuspects)와 같다: 상장 첫 수익률(행 1), 소멸 직전 7행(정리매매), 제외 규칙 종목.
 */
import { downloadBuf } from "@/lib/nBookStore";
import { DQ_LIMIT_CHANGE_DATE, DQ_LIMIT_BEFORE, DQ_LIMIT_AFTER, DQ_LIMIT_TOL, DQ_LISTING_MAX_ROW, DQ_LIQUIDATION_ROWS } from "@/lib/dataQualityConfig";
import { HSIG2_KSD_FILE } from "@/lib/holdoutSigConfig";
import type { Harness, S } from "./researchHarness";

type Row = Record<string, string>;
const iso = (x: string | undefined): string => { const d = String(x ?? "").replace(/\D/g, ""); return d.length >= 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : ""; };

/** 종목코드 → 기업 행위 날짜(가격이 바뀌는 날: 권리락일·신주/변경 상장일·거래정지 끝 다음 날 근처) → 종류. */
export async function loadCaDates(): Promise<{ by: Map<string, Map<string, string>>; n: Record<string, number> }> {
  const b = await downloadBuf(HSIG2_KSD_FILE);
  if (!b) throw new Error(`${HSIG2_KSD_FILE} 없음`);
  const data = (JSON.parse(Buffer.from(b).toString("utf8")) as { data: Record<string, Row[]> }).data;
  const by = new Map<string, Map<string, string>>(), n: Record<string, number> = {};
  const add = (code: string | undefined, d: string, kind: string): void => { if (!code || !/^\d{6}$/.test(code) || !d) return; const m = by.get(code) ?? by.set(code, new Map()).get(code) as Map<string, string>; m.set(d, m.has(d) ? `${m.get(d)}+${kind}` : kind); n[kind] = (n[kind] ?? 0) + 1; };
  const tdEnd = (x: string | undefined): string => { const m = /~\s*(\d{4}\/?\d{2}\/?\d{2})/.exec(String(x ?? "")); return m ? iso(m[1]) : ""; };
  for (const r of data["paidin-capin"] ?? []) { add(r.sht_cd, iso(r.right_dt), "유상증자(권리락)"); add(r.sht_cd, iso(r.list_date), "유상증자(상장)"); }
  for (const r of data["bonus-issue"] ?? []) { add(r.sht_cd, iso(r.right_dt), "무상증자(권리락)"); add(r.sht_cd, iso(r.list_date), "무상증자(상장)"); }
  for (const r of data["cap-dcrs"] ?? []) { add(r.sht_cd, iso(r.list_dt), "감자"); add(r.sht_cd, tdEnd(r.td_stop_dt), "감자(정지 끝)"); }
  for (const r of data["rev-split"] ?? []) { add(r.sht_cd, iso(r.list_dt), "액면교체"); add(r.sht_cd, tdEnd(r.td_stop_dt), "액면교체(정지 끝)"); }
  for (const r of data["merger-split"] ?? []) { const d = iso(r.list_dt), t = String(r.merge_type ?? ""); add(r.sht_cd, d, t || "합병분할"); if (/^\d{5}$/.test(String(r.cust_cd ?? ""))) add(`${r.cust_cd}0`, d, t || "합병분할"); add(r.sht_cd, tdEnd(r.td_stop_dt), `${t}(정지 끝)`); }
  return { by, n };
}

export interface GapFlag { code: string; i: number; date: string; prev: string; gap: number; r: number; ca: string | null }
/** 규칙에 걸리는 종목-일(수정 종가 기준, 처리 전). ca = 그 사이 기록된 기업 행위(있으면 유지, 없으면 0% 처리 대상). */
export function flagGap(h: Harness, excluded: ReadonlySet<string>, ca: Map<string, Map<string, string>>): GapFlag[] {
  const out: GapFlag[] = [], dataEnd = h.CAL[h.nCal - 1];
  for (const s of h.stocks) {
    if (excluded.has(s.code)) continue;
    const n = s.dates.length, vanished = s.last < dataEnd, m = ca.get(s.code);
    for (let i = 1; i < n; i++) {
      if (i <= DQ_LISTING_MAX_ROW || (vanished && i >= n - DQ_LIQUIDATION_ROWS)) continue;
      if (!(s.close[i] > 0 && s.close[i - 1] > 0)) continue;
      const r = s.close[i] / s.close[i - 1] - 1, lim = s.dates[i] <= DQ_LIMIT_CHANGE_DATE ? DQ_LIMIT_BEFORE : DQ_LIMIT_AFTER;
      if (Math.abs(r) <= lim + DQ_LIMIT_TOL) continue;
      let hit: string | null = null;
      if (m) for (const [d, kind] of m) if (d > s.dates[i - 1] && d <= s.dates[i]) { hit = hit ? `${hit}+${kind}` : kind; }
      out.push({ code: s.code, i, date: s.dates[i], prev: s.dates[i - 1], gap: (h.calIdx.get(s.dates[i]) as number) - (h.calIdx.get(s.dates[i - 1]) as number), r, ca: hit });
    }
  }
  return out;
}
/** 걸린 종목-일을 0%로(그날 이전 수정 종가에 계수를 곱함 — zeroSuspects와 같은 방식). 사전등록 고정(2026-12-16 사용자 결정): 기업 행위 기록과 무관하게 전부(all = true).
 *  all = false는 원안(기록 없을 때만) — 집계 비교용으로만 남긴다. */
export function applyGap(h: Harness, flags: GapFlag[], all: boolean): number {
  let n = 0;
  for (const f of flags) {
    if (!all && f.ca) continue;
    const s = h.byCode.get(f.code) as S, k = s.close[f.i] / s.close[f.i - 1];
    for (let j = 0; j < f.i; j++) { s.close[j] *= k; s.open[j] *= k; s.high[j] *= k; s.low[j] *= k; }
    n++;
  }
  return n;
}
/** 벤치마크(일간 수익률 % 계열)에도 같은 기준: |수익률| > 가격제한폭 + 허용이면 0%(기업 행위 없음). */
export function capSeries(ret: number[], dates: string[]): number {
  let n = 0;
  for (let i = 0; i < ret.length; i++) { const lim = dates[i] <= DQ_LIMIT_CHANGE_DATE ? DQ_LIMIT_BEFORE : DQ_LIMIT_AFTER; if (Math.abs(ret[i] / 100) > lim + DQ_LIMIT_TOL) { ret[i] = 0; n++; } }
  return n;
}
