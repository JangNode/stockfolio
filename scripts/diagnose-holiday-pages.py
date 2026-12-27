"""[임시 점검 — 병합 금지] 2027년 휴장일 대조용 공개 화면 읽기. 화면마다 robots.txt를 먼저 보고, 막혀 있으면 읽지 않는다. 요청 간격 5초, 재시도 없음, 저장 없음."""
import html, re, time, urllib.error, urllib.request, urllib.robotparser

UA = "research-probe/0.1 (academic research)"
PAGES = [
    ("https://astro.kasi.re.kr", ["/kor/life/post/calendarData?year=2027", "/kor/life/post/calendarData?search_year=2027"]),
    ("https://www.korea.kr", ["/briefing/pressReleaseView.do?newsId=156768474"]),
    ("https://open.krx.co.kr", ["/contents/MKD/01/0110/01100305/MKD01100305.jsp"]),
    ("https://global.krx.co.kr", ["/contents/GLB/05/0501/0501110000/GLB0501110000.jsp"]),
]

def get(url):
    time.sleep(5)
    try:
        r = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60)
        return r.status, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, ""
    except Exception as e:
        print("  접속 실패:", repr(e)[:200])
        return 0, ""

def text(s):
    s = re.sub(r"(?is)<(script|style).*?</\1>|<!--.*?-->", " ", s)
    s = re.sub(r"(?i)</(p|div|tr|li|dt|dd|h\d|th|td)>|<br\s*/?>", "\n", s)
    return re.sub(r"\s*\n\s*", "\n", re.sub(r"[ \t\r]+", " ", html.unescape(re.sub(r"(?s)<[^>]+>", " ", s)))).strip()

for host, paths in PAGES:
    st, rob = get(host + "/robots.txt")
    print(f"\n##### {host} robots.txt HTTP {st}, {len(rob)}자\n{rob[:900]}")
    if st != 200 and st != 404:
        print("  robots.txt를 확인하지 못해 읽지 않는다")
        continue
    rp = urllib.robotparser.RobotFileParser()
    rp.parse((rob if st == 200 and "<html" not in rob[:500].lower() else "").splitlines())
    named = re.search(r"(?i)claudebot|anthropic|gptbot|ccbot", rob if st == 200 else "")
    for p in paths:
        if named or not rp.can_fetch(UA, host + p):
            print(f"  {p}: robots.txt가 막음 → 읽지 않는다")
            continue
        s2, h = get(host + p)
        t = text(h)
        print(f"\n=== {host}{p} HTTP {s2}, 글자 {len(t)}")
        lines = [x.strip() for x in t.split("\n") if x.strip()]
        keep = [i for i, x in enumerate(lines) if re.search(r"대체공휴일|공휴일|휴장|설날|설 ?연휴|추석|노동절|제헌절|현충일|개천절|한글날|성탄|기독탄신|부처님|석가|신정|새해|1월 1일|2027", x)]
        shown = sorted({j for i in keep for j in range(max(0, i - 1), min(len(lines), i + 3))})
        for i in shown[:260]:
            print(f"  {lines[i][:400]}")
        if not shown:
            print("  " + " / ".join(lines[:40])[:1200])
