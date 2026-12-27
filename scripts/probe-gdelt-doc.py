#!/usr/bin/env python3
"""[임시 연구 — 병합 금지] 자율 회차 12: GDELT 공식 문서·약관·robots.txt 읽기(자료 요청 없음, 키 없음, 저장 없음). 문서: docs/research/gdelt-probe.md
robots.txt를 먼저 읽고, 읽지 못했거나(접속 실패·403) 막힌 경로이거나 AI 수집기 이름으로 막혀 있으면 그 사이트의 다른 주소는 요청하지 않는다. 요청 간격 5초."""
import html, re, time, urllib.error, urllib.request, urllib.robotparser

UA = "research-probe"
AI_BOTS = ["ClaudeBot", "Claude-Web", "anthropic-ai", "GPTBot", "CCBot"]
GAP = 5
PAGES = {
    "https://blog.gdeltproject.org": ["/gdelt-doc-2-0-api-debuts/", "/doc-2-0-updates-1-5-year-searching-and-updated-mobile-interface/", "/?p=3976", "/?p=4833"],
    "https://www.gdeltproject.org": ["/about.html"],
    "https://api.gdeltproject.org": [],
    "https://data.gdeltproject.org": [],
}
KEY = re.compile(r"(?i)start ?date|enddate|2017|months?|timelinetone|tone|sourcelang|language|korean|phrase|quote|limit|rate|per second|maxrecords|csv|terms|license|commercial|redistribut|attribution|cite|robot|automat")


def get(url: str) -> tuple[int, str]:
    time.sleep(GAP)
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60) as r:
            return r.status, r.read(3_000_000).decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, ""
    except Exception as e:  # noqa: BLE001 — 접속 실패는 종류만 남기고 그 사이트를 건너뛴다
        print(f"  접속 실패: {type(e).__name__} {getattr(e, 'reason', '')}")
        return 0, ""


for site, paths in PAGES.items():
    code, robots = get(f"{site}/robots.txt")
    print(f"\n=== {site}/robots.txt HTTP {code}, {len(robots)}자")
    if code not in (200, 404):
        print("  robots.txt를 읽지 못해 이 사이트는 요청하지 않는다")
        continue
    is_rules = code == 200 and re.search(r"(?im)^\s*user-agent\s*:", robots) is not None
    print("  " + (robots.strip()[:1500].replace("\n", "\n  ") if is_rules else "규칙 없음(파일 없음 또는 규칙이 아닌 내용)"))
    rp = urllib.robotparser.RobotFileParser()
    rp.parse(robots.splitlines() if is_rules else [])
    for path in paths:
        url = site + path
        blocked = [b for b in [UA, *AI_BOTS] if not rp.can_fetch(b, url)]
        if blocked:
            print(f"\n--- {url}: robots.txt가 막음({', '.join(blocked)}) → 요청하지 않음")
            continue
        code, body = get(url)
        text = re.sub(r"(?is)<(script|style|nav|footer)[^>]*>.*?</\1>", " ", body)
        text = re.sub(r"(?i)</?(p|li|br|h\d|div|tr)[^>]*>", "\n", text)
        text = html.unescape(re.sub(r"<[^>]+>", " ", text))
        lines = [re.sub(r"\s+", " ", x).strip() for x in text.split("\n")]
        lines = [x for x in lines if len(x) > 3]
        hit = [x for x in lines if KEY.search(x)]
        print(f"\n--- {url} HTTP {code}, 본문 {sum(map(len, lines))}자, 관련 문장 {len(hit)}개")
        for x in hit[:90]:
            print("  · " + x[:900])
