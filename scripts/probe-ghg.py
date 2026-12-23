"""[임시 연구 — 병합 금지] 자율 회차 4: 온실가스 명세서 공개 자료의 경로·저작권 정책 확인(내용 판정 아님).
gir.go.kr robots.txt(User-agent: *): /board/·/*/board/ 금지, Crawl-delay 10 → 11초 간격, 금지 경로는 요청하지 않는다. 저장 없음."""
import html, re, time, urllib.request, urllib.error

UA = "research-probe/0.1 (academic research)"

def get(url, timeout=60):
    assert "/board/" not in url, url
    time.sleep(11)
    try:
        r = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=timeout)
        return r.status, r.headers.get("content-type", ""), r.read()
    except urllib.error.HTTPError as e:
        return e.code, "", e.read()[:2000]
    except Exception as e:
        return 0, "", repr(e)[:200].encode()

def text(b):
    s = b.decode("utf-8", "replace")
    s = re.sub(r"(?is)<(script|style).*?</\1>", " ", s)
    s = re.sub(r"(?s)<[^>]+>", " ", s)
    return re.sub(r"\s+", " ", html.unescape(s)).strip()

st, ct, b = get("https://www.gir.go.kr/home/index.do?menuId=43")
t = text(b); i = t.rfind("저작권 정책"); print("== 저작권 정책", st, t[max(0, i - 200):i + 2500])

st, ct, b = get("https://www.gir.go.kr/home/index.do?menuId=37")
raw = b.decode("utf-8", "replace")
t = text(b); i = t.rfind("홈 정보마당")
print("\n== 명세서 배출량 통계", st, len(b), t[max(0, i):i + 3000])
for h, a in re.findall(r'(?is)<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', raw):
    a = text(a.encode()); h = html.unescape(h)
    if "menuId=" in h and not re.search("condition|page|file", h): continue
    print("  a", a[:70], "->", re.sub(r";jsessionid=[^?]*", "", h)[:220])
for m in re.findall(r"(?is)<iframe[^>]*>|<form[^>]*>|<select[^>]*>|<option[^>]*>[^<]*", raw)[:80]: print("  t", re.sub(r";jsessionid=[^?\"]*", "", m)[:220])
for m in sorted(set(re.findall(r"(?:location\.href|window\.open|action|url)\s*[=(:]\s*['\"][^'\"]+['\"]", raw)))[:40]: print("  js", re.sub(r";jsessionid=[^?'\"]*", "", m)[:220])
