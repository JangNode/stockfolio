"""[임시 연구 — 병합 금지] 동반성장지수 W1(연도 수) 확인: 정책브리핑 보도자료 목록에서 2021-11 이전 "동반성장지수" 검색 결과의 제목·날짜만 본다(docs/research/wwg-probe.md).
본문·첨부 요청 없음, 저장 없음. 요청 간격 6초, 최대 8쪽, 실패하면 멈춘다."""
import html, re, time, urllib.error, urllib.parse, urllib.request

def text(s): return re.sub(r"\s+", " ", html.unescape(re.sub(r"(?s)<[^>]+>", " ", s))).strip()
seen = {}
for pg in range(1, 9):
    if pg > 1: time.sleep(6)
    q = urllib.parse.urlencode({"pageIndex": pg, "startDate": "2012-01-01", "endDate": "2021-11-30", "srchWord": "동반성장지수"})
    try: p = urllib.request.urlopen(urllib.request.Request("https://www.korea.kr/briefing/pressReleaseList.do?" + q, headers={"User-Agent": "research-probe/0.1 (academic research)"}), timeout=60).read().decode("utf-8", "replace")
    except Exception as e: print("실패 — 그만", repr(e)[:200]); break
    got = [(m.group(1), m.group(2)) for m in re.finditer(r'(?is)<a[^>]+href="[^"]*pressReleaseView\.do\?newsId=(\d+)[^"]*"[^>]*>(.*?)</a>', p)]
    new = [(k, v) for k, v in got if k not in seen]
    print(f"== {pg}쪽 {len(got)}건, 새 {len(new)}건, 총 {re.findall(r'총 <strong>([0-9,]+)', p)[:1]}")
    for k, v in new:
        t = text(v); seen[k] = t
        d = re.search(r"20\d\d\.\d\d\.\d\d", t)
        print(f"  {k} {d.group(0) if d else '-'} {t[:75]}")
    if not new: break
hit = {k: t for k, t in seen.items() if re.search(r"(동반\s*성장\s*지수.{0,20}(결과|발표|공표|등급))|최우수\s*(기업|등급)|동반\s*성장\s*지수", t[:75])}
print("== 제목에 지수·최우수가 있는 것"); [print("  ", k, t[:200]) for k, t in hit.items()]
