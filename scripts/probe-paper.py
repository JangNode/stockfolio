#!/usr/bin/env python3
"""[임시 연구 — 병합 금지] 선행 연구 초록·본문 읽기(이 세션에서 접속이 안 되는 공개 논문). 요청 간격 5초, 저장 없음, 짧은 발췌만 출력한다.
초록은 arXiv 공식 API(export.arxiv.org)로 읽고, 본문은 robots.txt를 먼저 읽어 막혀 있거나 AI 수집기 이름으로 막혀 있으면 받지 않는다.
(2026-12-27 19:11 하버드 DASH는 robots.txt가 HTTP 202 빈 응답이라 받지 않았다. 다시 시도하지 않는다.)"""
import html, os, re, time, urllib.error, urllib.request, urllib.robotparser

UA = "research-probe"
AI_BOTS = ["ClaudeBot", "Claude-Web", "anthropic-ai", "GPTBot", "CCBot"]
ID = re.sub(r"[^0-9.]", "", os.environ.get("PAPER_ID", "")) or "2605.29286"
WORDS = re.compile(r"(?i)korea|kospi|domestic|long-only|transaction cost|delist|survivorship|rebalanc|look-?back|holding period|DART|limitation")


def get(url: str) -> tuple[int, bytes, str]:
    time.sleep(5)
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=90) as r:
            return r.status, r.read(20_000_000), r.headers.get("Content-Type", "")
    except urllib.error.HTTPError as e:
        return e.code, b"", ""
    except Exception as e:  # noqa: BLE001 — 접속 실패는 종류만 남긴다
        print(f"접속 실패: {type(e).__name__} {getattr(e, 'reason', '')}")
        return 0, b"", ""


code, raw, _ = get(f"https://export.arxiv.org/api/query?id_list={ID}")
x = raw.decode("utf-8", "replace")
print(f"arXiv API HTTP {code}")
for tag in ("published", "title", "summary"):
    for m in re.findall(rf"(?s)<{tag}>(.*?)</{tag}>", x)[-1:]:
        print(f"[{tag}] {re.sub(chr(92) + 's+', ' ', html.unescape(m)).strip()[:2500]}")
print("[authors] " + ", ".join(re.findall(r"<name>(.*?)</name>", x))[:300])

code, raw, _ = get("https://arxiv.org/robots.txt")
robots = raw.decode("utf-8", "replace")
print(f"\nrobots.txt HTTP {code}, {len(robots)}자\n  " + "\n  ".join(robots.splitlines()[:40]))
if code != 200 or "user-agent" not in robots.lower():
    raise SystemExit("robots.txt를 읽지 못해 본문은 받지 않는다")
rp = urllib.robotparser.RobotFileParser()
rp.parse(robots.splitlines())
url = f"https://arxiv.org/html/{ID}"
blocked = [b for b in [UA, *AI_BOTS] if not rp.can_fetch(b, url)]
if blocked:
    raise SystemExit(f"robots.txt가 막음({', '.join(blocked)}) → 본문은 받지 않는다")
time.sleep(max(0, (rp.crawl_delay("*") or 0) - 5))
code, raw, kind = get(url)
t = re.sub(r"(?is)<(script|style|math)[^>]*>.*?</\1>", " ", raw.decode("utf-8", "replace"))
t = html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", t)))
print(f"\n본문 HTTP {code} {kind} 글자 {len(t)}자")
n = 0
for s in re.split(r"(?<=[.!?]) ", t):
    if WORDS.search(s) and 40 < len(s) < 700 and n < 45:
        n += 1
        print(f"  - {s[:420]}")
