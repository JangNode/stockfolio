"""[임시 연구 — 병합 금지] 자율 회차 4: 동반성장지수 등급 공표 자료의 경로·이용 조건 확인(내용 판정 아님, 저장 없음). 요청 간격 5초, 실패해도 다시 보내지 않는다.
사이트마다 robots.txt를 먼저 읽고, 우리에게 허용된 경로만 이어서 요청한다. AI 수집기를 이름으로 막은 사이트는 허용이 불명확하므로 더 요청하지 않는다."""
import html, re, time, urllib.error, urllib.parse, urllib.request, urllib.robotparser

UA = "research-probe/0.1 (academic research)"
AI = re.compile(r"(?i)user-agent:\s*(claude|anthropic|gptbot|ccbot|google-extended|perplexity|bytespider)[^\n]*")

def get(u):
    time.sleep(5)
    try:
        r = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA}), timeout=60)
        return r.status, r.read()
    except urllib.error.HTTPError as e: return e.code, b""
    except Exception as e: return 0, repr(e)[:200].encode()

def text(b):
    s = re.sub(r"(?is)<(script|style).*?</\1>", " ", b.decode("utf-8", "replace"))
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"(?s)<[^>]+>", " ", s))).strip()

SITES = {
    "https://www.data.go.kr": ["/tcs/dss/selectDataSetList.do?keyword=" + urllib.parse.quote("동반성장지수")],
    "https://www.korea.kr": ["/etc/copyright.do", "/briefing/pressReleaseView.do?newsId=156788730"],
    "https://www.winwingrowth.or.kr": ["/"],
}
for base, paths in SITES.items():
    st, b = get(base + "/robots.txt"); t = b.decode("utf-8", "replace")
    print(f"\n==== {base} robots {st}\n{t[:1500]}")
    if st == 0 or st >= 500: print("  접속 실패 — 더 요청하지 않음"); continue
    named = AI.findall(t)
    if named: print("  AI 수집기를 이름으로 지정:", named, "— 더 요청하지 않음"); continue
    rp = urllib.robotparser.RobotFileParser(); rp.parse(t.splitlines() if st == 200 and "<html" not in t.lower() else [])
    for p in paths:
        if not rp.can_fetch(UA, base + p): print("  금지 경로", p); continue
        st, b = get(base + p); x = text(b)
        print(f"  -- {p[:80]} {st} {len(b)}")
        ks = [m.start() for m in re.finditer("동반성장지수|공공누리|저작권|자동", x)][:8]
        for k in ks: print("     …", x[max(0, k - 120):k + 260])
        for m in sorted(set(re.findall(r'href="([^"]*(?:fileData|download|fileDown|/data/\d+)[^"]*)"', b.decode("utf-8", "replace"))))[:20]: print("     링크", html.unescape(m)[:200])
