#!/usr/bin/env python3
"""[임시 연구 — 병합 금지] 자율 회차 12: GDELT DOC 2.0 API가 어떻게 답하는지 확인(판정 아님, 수익률 계산 없음, 저장 없음, 키 없음). 문서: docs/research/gdelt-probe.md
확인할 것: ① 이용 약관 원문 ② 추이 모드가 2017년부터 나오는지, 날짜 간격 ③ 한국어 기사에서 한글 이름과 영문 이름 중 어느 것으로 찾아지는지.
요청 30건 이내, 간격 6초(응답 안내: 5초에 1건). 429(요청 과다)나 접속 실패가 나오면 바로 멈춘다."""
import collections, html, json, re, sys, time, urllib.error, urllib.parse, urllib.request

UA, GAP, CAP = "research-probe", 6, 30
API = "https://api.gdeltproject.org/api/v2/doc/doc"
START, END = "20170101000000", "20261224235959"
# (한글 이름, 영문 이름): 계속 상장 4 + 상장폐지 3
NAMES = [("삼성전자", "Samsung Electronics"), ("한샘", "Hanssem"), ("영원무역", "Youngone"), ("한온시스템", "Hanon Systems"),
         ("쌍용양회", "Ssangyong Cement"), ("아시아나항공", "Asiana Airlines"), ("메리츠화재", "Meritz Fire")]
calls = 0


def get(url: str) -> str:
    global calls
    if calls >= CAP:
        sys.exit("요청 상한")
    calls += 1
    time.sleep(GAP)
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=90) as r:
            return r.read(8_000_000).decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        sys.exit(f"HTTP {e.code} — 멈춤: {e.read(300).decode('utf-8', 'replace')!r}")
    except Exception as e:  # noqa: BLE001
        sys.exit(f"접속 실패 — 멈춤: {type(e).__name__} {getattr(e, 'reason', '')}")


def timeline(query: str, mode: str) -> list[tuple[str, float, float]] | None:
    body = get(f"{API}?{urllib.parse.urlencode({'query': query, 'mode': mode, 'format': 'json', 'startdatetime': START, 'enddatetime': END})}")
    try:
        tl = json.loads(body).get("timeline") or []
    except ValueError:
        print(f"    JSON 아님: {re.sub(chr(10), ' ', body)[:200]!r}")
        return None
    return [(p["date"][:8], float(p["value"]), float(p.get("norm", 0) or 0)) for p in tl[0]["data"]] if tl else []


# 약관: 2026-12-27 18:55 실행에서 about.html·data.html은 둘 다 안내 화면으로 바뀌어 약관 문구가 없었다. 공식 블로그 검색 화면과 거기 걸린 주소만 본다.
for u in ("https://blog.gdeltproject.org/?s=%22terms+of+use%22", "https://blog.gdeltproject.org/?s=%22unlimited+and+unrestricted%22"):
    raw = get(u)
    links = sorted({html.unescape(x) for x in re.findall(r'href="([^"]+)"', raw) if re.search(r"(?i)terms|license|about", x)})
    t = html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", re.sub(r"(?is)<(script|style)[^>]*>.*?</\1>", " ", raw))))
    hit = [m.start() for m in re.finditer(r"(?i)terms of use|unlimited and unrestricted|redistribut|without fee", t)]
    print(f"\n[약관] {u}: 글자 {len(t)}자, 관련 문구 {len(hit)}곳, 약관·소개 주소 {links[:10]}")
    for k in hit[:6]:
        print("  …" + t[max(0, k - 250):k + 450])

for ko, en in NAMES:
    print(f"\n[{ko} / {en}]")
    for label, q in (("한글 이름", f'"{ko}" sourcelang:korean'), ("영문 이름", f'"{en}" sourcelang:korean')):
        d = timeline(q, "timelinevolraw")
        if d is None:
            continue
        if not d:
            print(f"  {label}: 결과 없음")
            continue
        by = collections.OrderedDict()
        for day, v, _ in d:
            by[day[:4]] = by.get(day[:4], 0) + v
        gap = sorted({(time.mktime(time.strptime(b[0], "%Y%m%d")) - time.mktime(time.strptime(a[0], "%Y%m%d"))) / 86400 for a, b in zip(d[:50], d[1:50])})
        print(f"  {label}: 점 {len(d)}개 {d[0][0]}~{d[-1][0]}, 간격(일) {gap[:4]}, 기사 수 " + " ".join(f"{y} {int(v)}" for y, v in by.items()))

d = timeline('"Samsung Electronics" sourcelang:korean', "timelinetone")
if d:
    by = collections.OrderedDict()
    for day, v, _ in d:
        by.setdefault(day[:4], []).append(v)
    print(f"\n[어조] Samsung Electronics: 점 {len(d)}개 {d[0][0]}~{d[-1][0]}, 연평균 " + " ".join(f"{y} {sum(v) / len(v):.2f}" for y, v in by.items()))
print(f"\n요청 {calls}건, 저장 없음")
