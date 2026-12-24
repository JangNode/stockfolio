"""[임시 연구 — 병합 금지] 보류 자료 2건 1회 재시도(2026-12-25, docs/research/ghg-probe.md·queue-draft-next.md): 온실가스 명세서 파일(공공데이터포털), 동반성장지수 등급(공공데이터포털·정책브리핑).
경로·이용 조건만 확인한다(내용 판정 아님, 저장 없음). 요청 간격 30초, 실패하면 그 사이트에 더 보내지 않는다.
온실가스종합정보센터(gir.go.kr)와 동반성장위원회(winwingrowth.or.kr)에는 요청하지 않는다. AI 수집기를 이름으로 막은 사이트는 더 요청하지 않는다."""
import html, re, time, urllib.error, urllib.parse, urllib.request, urllib.robotparser

UA = "research-probe/0.1 (academic research)"
AI = re.compile(r"(?i)user-agent:\s*(claude|anthropic|gptbot|ccbot|google-extended|perplexity|bytespider)[^\n]*")
SITES = {
    "https://www.data.go.kr": ["/data/15148894/fileData.do?format=md", "/tcs/dss/selectDataSetList.do?keyword=" + urllib.parse.quote("동반성장지수")],
    "https://www.korea.kr": ["/etc/copyright.do", "/briefing/pressReleaseView.do?newsId=156788730"],
}

class SameHost(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, hdrs, newurl):
        if urllib.parse.urlparse(newurl).hostname != urllib.parse.urlparse(req.full_url).hostname:
            raise urllib.error.HTTPError(newurl, code, "다른 사이트로 넘김 — 따라가지 않음", hdrs, fp)
        return super().redirect_request(req, fp, code, msg, hdrs, newurl)
opener = urllib.request.build_opener(SameHost)

def get(u):
    time.sleep(30)
    try:
        r = opener.open(urllib.request.Request(u, headers={"User-Agent": UA}), timeout=60)
        return r.status, r.read()
    except urllib.error.HTTPError as e: return e.code, str(e.msg).encode()
    except Exception as e: return 0, repr(e)[:200].encode()

def text(b):
    s = re.sub(r"(?is)<(script|style).*?</\1>|<!--.*?-->", " ", b.decode("utf-8", "replace"))
    s = html.unescape(re.sub(r"(?s)<[^>]+>", " ", s))
    return re.sub(r"\s*\n\s*", "\n", re.sub(r"[ \t\r]+", " ", s)).strip()

for base, paths in SITES.items():
    st, b = get(base + "/robots.txt"); t = b.decode("utf-8", "replace")
    print(f"\n==== {base} robots {st}\n{t[:1500]}")
    if st == 0 or st >= 500: print("  접속 실패 — 더 요청하지 않음"); continue
    if st == 200 and AI.search(t): print("  AI 수집기를 이름으로 지정 — 더 요청하지 않음"); continue
    rp = urllib.robotparser.RobotFileParser(); rp.parse(t.splitlines() if st == 200 and "<html" not in t.lower() else [])
    for p in paths:
        if not rp.can_fetch(UA, base + p): print("  금지 경로", p); continue
        st, b = get(base + p); x = text(b)
        print(f"\n  -- {p[:90]} {st} {len(b)}B\n{x[:3500]}")
        if st == 0: print("  접속 실패 — 더 요청하지 않음"); break
        for k in [m.start() for m in re.finditer("동반성장지수|공공누리|무단|자동", x[3500:])][:12]: print("     …", x[3500 + max(0, k - 150):3500 + k + 250].replace("\n", " "))
        for m in list(dict.fromkeys(re.findall(r'href="([^"]*(?:fileData|download|fileDown|/data/\d+)[^"]*)"', b.decode("utf-8", "replace"))))[:25]: print("     링크", html.unescape(m)[:200])
