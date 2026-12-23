"""[임시 연구 — 병합 금지] 자율 회차 4: 동반성장위원회 사이트의 지수 공표결과 화면·이용 조건 확인(내용 판정 아님, 저장 없음). 요청 간격 5초, 재시도 없음.
robots.txt(User-agent: *): Allow /, Disallow /site — /site 경로는 요청하지 않는다."""
import html, re, time, urllib.error, urllib.parse, urllib.request

UA, BASE = "research-probe/0.1 (academic research)", "https://www.winwingrowth.or.kr"
def get(p):
    u = urllib.parse.urljoin(BASE + "/", p)
    assert u.startswith(BASE + "/") and not urllib.parse.urlparse(u).path.startswith("/site"), u
    time.sleep(5)
    try: return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA}), timeout=60).read().decode("utf-8", "replace")
    except Exception as e: print("  실패", p[:100], repr(e)[:150]); return ""
def text(s):
    s = re.sub(r"(?is)<(script|style).*?</\1>|<!--.*?-->", " ", s)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"(?s)<[^>]+>", " ", s))).strip()

home = get("/")
A = [(text(t), html.unescape(h)) for h, t in re.findall(r'(?is)<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', home)]
want = [(t, h) for t, h in A if re.search("공표결과|평가대상|이용약관|저작권|개인정보|보도자료$", t)]
for t, h in dict.fromkeys(want): print("링크", t[:40], "->", h[:150])
print("푸터", text(home)[-700:])
done = set()
for t, h in want:
    if h in done or not h.startswith(("/", BASE)) or not re.search("공표결과|이용약관|저작권|평가대상", t): continue
    if urllib.parse.urlparse(urllib.parse.urljoin(BASE, h)).path.startswith("/site"): print("금지 경로라 건너뜀", t, h); continue
    done.add(h)
    p = get(h); x = text(p)
    i = max(x.rfind(t), 0)
    print(f"\n== {t} {h} {len(p)}\n{x[max(0, len(x) // 3 if i == 0 else i):][:2500]}")
    for m in list(dict.fromkeys(re.findall(r"(?is)<select[^>]*>|<option[^>]*>[^<]*|<form[^>]*>|onclick=\"[^\"]{0,160}\"|href=\"[^\"]*(?:down|file|year|idx)[^\"]*\"", p)))[:60]: print("   t", re.sub(r"\s+", " ", m)[:200])
    if len(done) >= 6: break
