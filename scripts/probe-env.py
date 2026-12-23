"""[임시 연구 — 병합 금지] 자율 회차 4: 환경정보공개시스템(env-info.kr)의 robots.txt·이용 조건 확인(내용 판정 아님, 저장 없음). 요청 5건 이내·간격 5초, 재시도 없음.
AI 수집기를 이름으로 막았거나 접속이 안 되면 더 요청하지 않는다."""
import html, re, time, urllib.error, urllib.parse, urllib.request, urllib.robotparser

UA, BASE = "research-probe/0.1 (academic research)", "https://www.env-info.kr"
def get(u):
    time.sleep(5)
    try:
        r = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA}), timeout=60); return r.status, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e: return e.code, ""
    except Exception as e: return 0, repr(e)[:200]
def text(s):
    s = re.sub(r"(?is)<(script|style).*?</\1>|<!--.*?-->", " ", s)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"(?s)<[^>]+>", " ", s))).strip()

st, rb = get(BASE + "/robots.txt"); print("robots", st, rb[:1500])
if st == 0 or st >= 500: raise SystemExit("접속 실패 — 더 요청하지 않음")
isrob = st == 200 and "<html" not in rb.lower()
if isrob and re.search(r"(?i)user-agent:\s*(claude|anthropic|gptbot|ccbot|google-extended|perplexity|bytespider)", rb): raise SystemExit("AI 수집기를 이름으로 막음 — 더 요청하지 않음")
rp = urllib.robotparser.RobotFileParser(); rp.parse(rb.splitlines() if isrob else [])
if not rp.can_fetch(UA, BASE + "/"): raise SystemExit("금지 — 더 요청하지 않음")
st, home = get(BASE + "/"); print("home", st, len(home), text(home)[-900:])
L = list(dict.fromkeys((text(t)[:40], html.unescape(h)) for h, t in re.findall(r'(?is)<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', home)))
for t, h in L[:90]: print("  링크", t, "->", h[:140])
n = 0
for t, h in L:
    u = urllib.parse.urljoin(BASE + "/", h)
    if n >= 3 or not re.search("저작권|이용약관|이용안내|다운로드|통계", t) or not u.startswith(BASE) or not rp.can_fetch(UA, u): continue
    n += 1; st, p = get(u); x = text(p); print(f"\n== {t} {h[:120]} {st} {len(p)}\n{x[:3000]}")
