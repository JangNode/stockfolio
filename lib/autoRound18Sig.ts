/**
 * [임시 연구 — 병합 금지] 자동 회차 18 신호 계산(순수 함수, I/O 없음). 기준값 lib/autoRound18Config.ts, 사전등록 docs/research/queue-20261220.md.
 * 점-시점: 신용잔고는 결제일 ≤ 신호일 행만, 대차거래는 일자 ≤ 신호일 − 1거래일 행만, 수출은 공표일 < 신호일(공표일 다음 거래일부터)인 달만 쓴다.
 */
import { R18_KSIC_TO_EXPORT, R18_EXPORT_FALLBACK_MONTHS, R18_EXPORT_MAX_BACK, R18_EXPORT_MONO_AHEAD } from "@/lib/autoRound18Config";

export interface R18Series { d: string[]; v: Float64Array }
export interface R18Data { cr: Map<string, R18Series>; ln: Map<string, R18Series>; ex: Map<string, Map<string, number>>; parent: Map<string, string>; rel: Map<string, string> }
const iso = (x: string): string => (/^\d{8}$/.test(x) ? `${x.slice(0, 4)}-${x.slice(4, 6)}-${x.slice(6)}` : x);
const series = (pairs: [string, number][]): R18Series => { pairs.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)); const d: string[] = [], v: number[] = []; for (const [k, x] of pairs) { if (d.length && d[d.length - 1] === k) { v[v.length - 1] = x; continue; } d.push(k); v.push(x); } return { d, v: Float64Array.from(v) }; };

export function buildR18(credit: Record<string, unknown>[], loan: Record<string, unknown>[], exp: Record<string, unknown>[], rel: Record<string, unknown>[]): R18Data {
  const grp = (rows: Record<string, unknown>[], dk: string, vk: string): Map<string, R18Series> => {
    const m = new Map<string, [string, number][]>();
    for (const r of rows) { const d = iso(String(r[dk] ?? "")), v = Number(String(r[vk] ?? "").split(",").join("")); if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !Number.isFinite(v)) continue; const k = String(r.code); const a = m.get(k); if (a) a.push([d, v]); else m.set(k, [[d, v]]); }
    return new Map([...m].map(([k, a]) => [k, series(a)]));
  };
  const ex = new Map<string, Map<string, number>>(), parent = new Map<string, string>();
  for (const r of exp) { if (String(r.stat) !== "403Y001") continue; const it = String(r.item), v = Number(r.v); if (!Number.isFinite(v)) continue; (ex.get(it) ?? (ex.set(it, new Map()), ex.get(it) as Map<string, number>)).set(String(r.ym), v); if (r.parent) parent.set(it, String(r.parent)); }
  const rl = new Map<string, string>(); for (const r of rel) rl.set(String(r.ym), String(r.released));
  return { cr: grp(credit, "stlm", "rmnd_rate"), ln: grp(loan, "dt", "rmnd_stcn"), ex, parent, rel: rl };
}

/** 정렬된 날짜 배열에서 x 이하 마지막 위치(없으면 −1). */
export function lastLe(d: string[], x: string): number { let lo = 0, hi = d.length - 1, k = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (d[m] <= x) { k = m; lo = m + 1; } else hi = m - 1; } return k; }

/** (from, to] 구간 행의 값 평균(행 minA 미만이면 NaN). w(d, v)가 주어지면 그 값(NaN이면 건너뜀)을 평균한다. */
export function windowMean(s: R18Series | undefined, fromExcl: string, to: string, minA: number, w?: (d: string, v: number) => number): number {
  if (!s) return Number.NaN;
  let k = lastLe(s.d, to), n = 0, sum = 0;
  for (; k >= 0 && s.d[k] > fromExcl; k--) { const x = w ? w(s.d[k], s.v[k]) : s.v[k]; if (Number.isFinite(x)) { n++; sum += x; } }
  return n >= minA ? sum / n : Number.NaN;
}

/** KSIC(DART induty_code) → 수출금액지수 품목(가장 긴 접두어). 제조업 밖이면 null. */
export function exportItemOf(ksic: string): string | null { let best: [string, string] | null = null; for (const e of R18_KSIC_TO_EXPORT) if (ksic.startsWith(e[0]) && (!best || e[0].length > best[0].length)) best = e; return best ? best[1] : null; }

const ymAdd = (ym: string, k: number): string => { const t = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(4)) - 1 + k; return `${Math.floor(t / 12)}${String((t % 12) + 1).padStart(2, "0")}`; };
const rawRelease = (D: R18Data, ym: string): string => { const r = D.rel.get(ym); if (r) return r; const e = ymAdd(ym, R18_EXPORT_FALLBACK_MONTHS + 1), y = Number(e.slice(0, 4)), m = Number(e.slice(4)); return new Date(Date.UTC(y, m - 1, 0)).toISOString().slice(0, 10); };
/**
 * 대상 월 ym(YYYYMM)을 쓸 수 있게 되는 날: 그 달과 그 뒤 R18_EXPORT_MONO_AHEAD개월의 공표일(표 → 없으면 대상 월 + FALLBACK개월 말일) 중 가장 이른 날.
 * 뒤 달이 공표됐으면 앞 달은 이미 공표돼 있다(공표 순서는 대상 월 순) — 대체 공표일이 뒤 달 실제 공표일보다 늦어 "최신 월은 공표, 그 앞 달은 미공표"가 되는 모순을 없앤다(사전 점검 r18pre run 48527163673에서 발견, 시험 전 수정).
 */
export function releaseOf(D: R18Data, ym: string): string { let best = rawRelease(D, ym); for (let k = 1; k <= R18_EXPORT_MONO_AHEAD; k++) { const r = rawRelease(D, ymAdd(ym, k)); if (r < best) best = r; } return best; }

/** 신호일 sig(ISO)에 공표된(공표일 < sig) 최신 대상 월. */
export function latestYm(D: R18Data, sig: string): string | null { let ym = sig.slice(0, 4) + sig.slice(5, 7); for (let k = 0; k <= R18_EXPORT_MAX_BACK + R18_EXPORT_FALLBACK_MONTHS; k++, ym = ymAdd(ym, -1)) if (releaseOf(D, ym) < sig) return ym; return null; }

/** 품목 it의 최신 공표 월 M 기준 최근 a개월 합 ÷ 1년 전 같은 a개월 합 − 1. 값이 빠지면 상위 품목으로(최대 3단계). */
export function exmAt(D: R18Data, it: string, sig: string, a: number): number {
  const M = latestYm(D, sig);
  if (!M) return Number.NaN;
  let cur: string | undefined = it;
  for (let lv = 0; lv < 4 && cur; lv++, cur = D.parent.get(cur)) {
    const m = D.ex.get(cur);
    if (!m) continue;
    let s1 = 0, s0 = 0, ok = true;
    for (let k = 0; k < a && ok; k++) { const x = m.get(ymAdd(M, -k)), y = m.get(ymAdd(M, -k - 12)); if (x === undefined || y === undefined || !(y > 0)) ok = false; else { s1 += x; s0 += y; } }
    if (ok && s0 > 0) return s1 / s0 - 1;
  }
  return Number.NaN;
}
