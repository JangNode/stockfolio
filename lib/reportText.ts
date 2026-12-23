/** [연구] DART 사업보고서 원문(document.xml) 본문 추출과 유사도. 정의: docs/research/dart-text-probe.md */
import AdmZip from "adm-zip";

/** zip에서 본문 파일({접수번호}.xml)만 읽어 글자를 푼다. 첨부(감사보고서 등)는 쓰지 않는다. */
export function mainXml(zip: Buffer, rcept: string): string | null {
  const e = new AdmZip(zip).getEntries().find((x) => x.entryName === `${rcept}.xml`);
  if (!e) return null;
  const b = e.getData();
  try { return new TextDecoder("utf-8", { fatal: true }).decode(b); } catch { return new TextDecoder("euc-kr").decode(b); }
}

/** 표를 빼고 태그를 지운 어절 빈도. 숫자·기호는 버린다. */
export function termFreq(xml: string): { tf: Map<string, number>; hangul: number } {
  let t = xml, prev = "";
  const inner = /<TABLE\b(?:(?!<TABLE\b)[\s\S])*?<\/TABLE>/gi; // 안쪽 표부터 반복 제거(중첩 대응)
  while (t !== prev) { prev = t; t = t.replace(inner, " "); }
  t = t.replace(/<[^>]*>/g, " ").replace(/&[a-zA-Z#0-9]+;/g, " ");
  const tf = new Map<string, number>();
  let hangul = 0;
  for (const raw of t.split(/\s+/)) {
    const w = raw.replace(/[^가-힣a-zA-Z]/g, "").toLowerCase();
    if (!w) continue;
    hangul += w.replace(/[^가-힣]/g, "").length;
    tf.set(w, (tf.get(w) ?? 0) + 1);
  }
  return { tf, hangul };
}

export function cosine(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0, na = 0, nb = 0;
  for (const [w, x] of a) { na += x * x; const y = b.get(w); if (y) dot += x * y; }
  for (const y of b.values()) nb += y * y;
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

export function jaccard(a: Map<string, number>, b: Map<string, number>): number {
  let both = 0;
  for (const w of a.keys()) if (b.has(w)) both++;
  const all = a.size + b.size - both;
  return all ? both / all : 0;
}
