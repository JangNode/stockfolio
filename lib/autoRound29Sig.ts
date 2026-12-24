// 시험 묶음 29(이사·감사 보수, 감사시간) 값 읽기. 규칙: docs/research/dart-pay-audit-probe.md §1(표본을 보기 전에 고정).
type Cell = string | number | null;
type Row = Record<string, Cell>;
const str = (v: Cell | undefined): string => (v === null || v === undefined ? "" : String(v)).trim();
/** 쉼표·공백·`원`·`시간`을 뺀 뒤 전체가 숫자일 때만 값으로 인정한다. */
export const r29Num = (v: Cell | undefined): number | null => { const t = str(v).replace(/,|\s|원|시간/g, ""); return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null; };
const sumOf = (xs: (number | null)[]): number | null => { const v = xs.filter((x): x is number => x !== null); return v.length ? v.reduce((a, b) => a + b, 0) : null; };

/** 보고서 한 건의 행들 → 보수총액·인원수 합, 행이 하나일 때의 1인당 평균보수액. */
export function payOf(rows: Row[]): { total: number; n: number | null; avg: number | null } | null {
  const total = sumOf(rows.map((r) => r29Num(r.mendng_totamt)));
  return total === null ? null : { total, n: sumOf(rows.map((r) => r29Num(r.nmpr))), avg: rows.length === 1 ? r29Num(rows[0].jan_avrg_mendng_am) : null };
}
/** 보고서 한 건의 행들 → 당기 감사 시간(실제 수행 시간 우선, 없으면 총 소요시간). */
export function hoursOf(rows: Row[]): number | null {
  const cur = rows.filter((r) => { const t = str(r.it_bsns_year).replace(/\s/g, ""); return t.includes("당기") && !t.includes("전기") && !t.includes("전전기"); });
  return sumOf(cur.map((r) => r29Num(r.real_exc_dtls_time) ?? r29Num(r.tot_reqre_time)));
}
