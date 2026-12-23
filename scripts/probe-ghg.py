"""[임시 연구 — 병합 금지] 공공데이터포털 15148894(명세서배출량정보공개) 1회 재확인. 2026-12-25 00:30 KST 이후 1회만(docs/research/ghg-probe.md).
온실가스종합정보센터(gir.go.kr)에는 요청하지 않는다. 저장 없음, 키 없음."""
import datetime, html, re, urllib.request

if datetime.datetime.now(datetime.timezone.utc) < datetime.datetime(2026, 12, 24, 15, 30, tzinfo=datetime.timezone.utc):
    raise SystemExit("재확인 시각 전 — 요청하지 않음")
r = urllib.request.urlopen(urllib.request.Request("https://www.data.go.kr/data/15148894/fileData.do", headers={"User-Agent": "research-probe/0.1 (academic research)"}), timeout=60)
raw = r.read().decode("utf-8", "replace")
t = re.sub(r"(?is)<(script|style).*?</\1>", " ", raw)
t = re.sub(r"\s+", " ", html.unescape(re.sub(r"(?s)<[^>]+>", " ", t)))
i = max(0, t.find("파일데이터 정보"))
print(r.status, t[i:i + 5000])
for m in sorted(set(re.findall(r"(?:contentUrl|encodingFormat|temporalCoverage|atchFileId|fileDetailSn|uddi:)[^\n<>]{0,200}", raw)))[:40]:
    print("  >", m)
