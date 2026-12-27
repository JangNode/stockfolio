#!/usr/bin/env python3
"""[임시 연구 — 병합 금지] 자율 회차 11: Cohen·Malloy·Nguyen "Lazy Prices" 공개본(하버드 DASH)에서 사는 쪽과 파는 쪽 수익이 따로 나오는지 확인. 문서: docs/research/queue-20261227-lzp.md
robots.txt를 먼저 읽고, 막혀 있거나 AI 수집기 이름으로 막혀 있으면 받지 않는다. 요청 2건, 간격 5초, 저장 없음. 짧은 발췌만 출력한다."""
import io, re, time, urllib.error, urllib.request, urllib.robotparser
from pypdf import PdfReader

UA = "research-probe"
AI_BOTS = ["ClaudeBot", "Claude-Web", "anthropic-ai", "GPTBot", "CCBot"]
SITE = "https://dash.harvard.edu"
PATH = "/server/api/core/bitstreams/837f965d-78fd-4f8e-8f8e-78622de15a26/content"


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


code, raw, _ = get(f"{SITE}/robots.txt")
robots = raw.decode("utf-8", "replace")
print(f"robots.txt HTTP {code}, {len(robots)}자\n  " + "\n  ".join(robots.splitlines()[:60]))
if code not in (200, 404):
    raise SystemExit("robots.txt를 읽지 못해 받지 않는다")
rp = urllib.robotparser.RobotFileParser()
rp.parse(robots.splitlines() if code == 200 else [])
blocked = [b for b in [UA, *AI_BOTS] if not rp.can_fetch(b, SITE + PATH)]
if blocked:
    raise SystemExit(f"robots.txt가 막음({', '.join(blocked)}) → 받지 않는다")
code, pdf, kind = get(SITE + PATH)
print(f"\n문서 HTTP {code} {kind} {len(pdf)}바이트")
if code != 200 or not pdf.startswith(b"%PDF"):
    raise SystemExit("PDF가 아니다")
pages = [p.extract_text() or "" for p in PdfReader(io.BytesIO(pdf)).pages]
print(f"{len(pages)}쪽")
one = [re.sub(r"\s+", " ", t) for t in pages]
i = next((k for k, t in enumerate(one) if re.search(r"(?i)abstract", t)), 0)
print(f"\n[초록 부근, {i + 1}쪽] {one[i][:1500]}")
n = 0
for k, t in enumerate(one):
    for s in re.split(r"(?<=[.!?]) ", t):
        if re.search(r"(?i)\b(long|short) (side|leg|portion)|top quintile|Q5 |holding period|same quarter|prior year", s) and n < 14:
            n += 1
            print(f"  ({k + 1}쪽) {s[:320]}")
m = 0
for k, t in enumerate(pages):
    if m < 4 and re.search(r"(?i)Q5\s*[-–]\s*Q1", t) and re.search(r"(?i)alpha|excess", t):
        m += 1
        rows = [re.sub(r"\s+", " ", x) for x in t.splitlines() if re.search(r"(?i)Q1|excess ret|alpha|cosine|jaccard|equal|value", x)]
        print(f"\n[표, {k + 1}쪽]\n  " + "\n  ".join(x[:220] for x in rows[:24]))
