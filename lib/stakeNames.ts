/** [임시 연구 — 병합 금지] 타법인 출자 현황의 법인명 → 상장 종목 매칭용 이름 정규화(docs/research/dart-stake-probe.md §2, 결과 보기 전 고정). */

/** 한글 음차 ↔ 영문 약자 고정 치환 표. 긴 것부터 치환한다. 결과를 본 뒤 추가하지 않는다. */
export const STAKE_TRANSLIT: readonly (readonly [string, string])[] = [
  ["에이치디씨", "hdc"], ["에이치디", "hd"], ["에이치엘", "hl"], ["에이치제이", "hj"], ["케이씨씨", "kcc"], ["케이씨", "kc"], ["에스케이", "sk"], ["엘지", "lg"], ["지에스", "gs"],
  ["씨제이", "cj"], ["엘에스", "ls"], ["케이티앤지", "ktg"], ["케이티", "kt"], ["디엘", "dl"], ["비지에프", "bgf"], ["케이비", "kb"], ["엔에이치", "nh"], ["오씨아이", "oci"], ["케이지", "kg"],
  ["에스지", "sg"], ["디비", "db"], ["제이비", "jb"], ["비엔케이", "bnk"], ["디지비", "dgb"], ["에이케이", "ak"], ["에스엠", "sm"], ["와이지", "yg"], ["제이와이피", "jyp"], ["엘에프", "lf"], ["엔씨", "nc"],
];

export function normStakeName(raw: string): string {
  let s = raw.normalize("NFKC");
  s = s.replace(/\((?:주|유|사|재)\)/g, "").replace(/㈜|주식회사|유한회사/g, "");
  s = s.replace(/\([^)]*\)/g, "");
  s = s.toLowerCase().replace(/&/g, "").replace(/[\s·.,\-]/g, "");
  s = s.replace(/(?:coltd|corporation|corp|inc|ltd)$/g, "");
  for (const [k, v] of STAKE_TRANSLIT) s = s.split(k).join(v);
  return s;
}
