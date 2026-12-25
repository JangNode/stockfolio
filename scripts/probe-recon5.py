"""[임시 연구 — 병합 금지] 자율 회차 5: 새 자료 후보의 접근·이용 조건 확인(자료 본문 판정 아님, 저장 없음). 간격 30초, 재시도 없음.
robots.txt를 먼저 읽고, AI 수집기를 이름으로 전면 금지했거나 경로를 금지했거나 robots.txt를 읽지 못하면 그 사이트에 더 요청하지 않는다."""
import html, re, threading, time, urllib.error, urllib.parse, urllib.request, urllib.robotparser

UA = "research-probe/0.1 (academic research)"
AI = re.compile(r"(?i)claudebot|claude-web|anthropic|gptbot|ccbot|chatgpt|google-extended|perplexity|bytespider")
# 2026-12-25 15:45 재시도 1회용: 보류 2건(나라장터 계약 파일·EU R&D 스코어보드). 첫 실행(2026-12-24) 대상 목록은 git 기록(a4e6108)에 있다.
# 경로는 실행 전 웹 검색으로 확인: 업체별 실적 파일 15050795, EU 2025년판 화면, 이름이 바뀐 지식포털(knowledge-for-policy).
TARGETS = {
    "https://www.data.go.kr": ["/data/15050795/fileData.do?format=md", "/data/15050795/fileData.do", "/data/15159123/fileData.do?format=md", "/data/15053474/fileData.do?format=md"],
    "https://iri.jrc.ec.europa.eu": ["/scoreboard/2025-eu-industrial-rd-investment-scoreboard", "/data"],
    "https://knowledge-for-policy.ec.europa.eu": ["/publication/2025-eu-industrial-rd-investment-scoreboard-0_en"],
}

def get(u):
    time.sleep(30)
    try:
        r = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA}), timeout=60)
        return r.status, r.geturl(), r.read()
    except urllib.error.HTTPError as e: return e.code, u, b""
    except Exception as e: return 0, u, repr(e)[:200].encode()

def dec(b):
    for c in ("utf-8", "cp949"):
        try: return b.decode(c)
        except UnicodeDecodeError: pass
    return b.decode("utf-8", "replace")

def site(base, paths, out):
    def say(*x): out.append(' '.join(map(str, x)))
    st, _, b = get(base + "/robots.txt"); t = dec(b)
    say(f"\n##### {base} robots.txt {st} {len(b)}B")
    if st == 0 or st >= 500: say("  접속 실패 — 이 사이트는 더 요청하지 않음", t); return
    rp = urllib.robotparser.RobotFileParser(); ok = st == 200 and not re.search(r"(?i)<html", t[:400])
    if ok:
        say("  " + re.sub(r"\n+", "\n  ", t.strip())[:1800])
        rp.parse(t.splitlines())
        names = sorted({m.group(0) for m in AI.finditer(t)})
        banned = [n for n in names if not rp.can_fetch(n, base + "/")]
        say("  AI 수집기 이름:", names, "전면 금지:", banned)
        if banned: say("  → AI 수집기 이름 금지 — 더 요청하지 않음"); return
    else: say("  robots.txt 규칙 없음(파일 없음 또는 안내 화면)")
    for p in paths:
        if ok and not rp.can_fetch(UA, base + p): say("  금지 경로라 건너뜀", p); continue
        st, u, b = get(base + p); raw = dec(b)
        x = re.sub(r"(?is)<(script|style).*?</\1>|<!--.*?-->", " ", raw)
        x = re.sub(r"[ \t]+", " ", html.unescape(re.sub(r"(?s)<[^>]+>", " ", x))); x = re.sub(r"\s*\n\s*", "\n", x).strip()
        k = max(x.find("파일데이터 정보"), 0) if "format=md" not in p else 0
        say(f"\n== {p} → {st} {len(b)}B {u}\n{x[k:k + 3500]}")
        for m in list(dict.fromkeys(re.findall(r'(?i)href="([^"]+\.(?:xlsx?|csv|zip|pdf)[^"]*|[^"]*(?:legal|copyright|fileDownload|useterm|agree|policy)[^"]*)"', raw)))[:40]: say("   링크", m[:220])
        if st == 0: say("  접속 실패 — 이 사이트는 더 요청하지 않음"); break

outs = {b: [] for b in TARGETS}
def run(b):
    try: site(b, TARGETS[b], outs[b])
    except Exception as e: outs[b].append("  처리 오류 " + repr(e)[:300])
th = [threading.Thread(target=run, args=(b,)) for b in TARGETS]
[x.start() for x in th]; [x.join() for x in th]
for o in outs.values(): print("\n".join(o), flush=True)
