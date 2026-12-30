#!/usr/bin/env python3
"""[임시 연구 — 병합 금지] 이 세션에서 접속이 안 되는 공개 화면(논문 초록, 자료 이용 조건)을 읽는다.
사이트마다 robots.txt를 먼저 읽고, 막혀 있거나 AI 수집기 이름으로 막혀 있으면 그 사이트는 읽지 않는다. 요청 간격 5초(robots의 Crawl-delay가 더 길면 그 값).
로그인 없음, 저장 없음, 짧은 발췌만 출력. 묶음은 PAGES에서 고른다(READ_SET)."""
import html, os, re, subprocess, tempfile, time, urllib.error, urllib.parse, urllib.request, urllib.robotparser

UA = "research-probe"
AI_BOTS = ["ClaudeBot", "Claude-Web", "anthropic-ai", "GPTBot", "CCBot"]
PAGES = {
    # 2026-12-30 자율 회차 23(PROTOCOL §9-19): 사용자가 무료 키를 신청하면 열리는 공식 API의 안내 화면(시작 연도·한도·조건)
    "r23": [
        ("https://www.data.go.kr/data/15065437/openapi.do?format=md", r".", 60),
        ("https://www.data.go.kr/data/15058125/openapi.do?format=md", r".", 45),
        ("https://www.data.go.kr/data/15150946/openapi.do?format=md", r".", 60),
        ("https://www.data.go.kr/data/15165120/fileData.do?format=md", r".", 30),
        ("https://www.data.go.kr/data/15172802/fileData.do?format=md", r".", 30),
        ("https://plus.kipris.or.kr/portal/data/util/DBII_000000000000001/view.do?menuNo=210000&subTab=SC002", r"출원인|일자|무료|건수|요금|월|기간|연도|19\d\d|20\d\d|약관|상업", 70),
        ("https://epo.org/en/service-support/faq/searching-patents/open-patent-services/general-information/are-there-any", r".", 20),
        ("https://www.epo.org/en/service-support/ordering/ops-terms-and-conditions", r"free|weekly|GB|robot|automat|commercial|redistribut|research|purpose", 24),
        ("https://link.epo.org/web/ops_v3.2_documentation_-_version_1.3.19_en.pdf", r"within|total-result-count|applicant|2000 |maximum|range|throttl|publicationdate|\bpd\b|\bpa\b", 90),
        ("https://kosis.kr/openapi/introduce/introduce_01List.do", r"무료|제한|호출|인증키|개인|상업|건", 30),
        ("https://wikidocs.net/331431", r"API|유료|무료|신청|뉴스토어|협의", 24),
        ("https://www.mdpi.com/2227-7072/6/4/88", r"patent.*(return|stock)|significan|KOSPI|sampl", 30),
        ("https://anderson-review.ucla.edu/underappreciated-investment-edge-company-trademark-filings", r"trademark|return|large|percent", 24),
    ],
    # 2026-12-30 자율 회차 23 (2): 회사 번호 연결·상표·등록사항 서비스, 화면이 바뀐 곳 확인, EPO 문서(앞서 4MB에서 잘려 글자를 못 읽음 → 1회 더)
    "r23b": [
        ("https://www.data.go.kr/data/15059277/openapi.do?format=md", r".", 40),
        ("https://www.data.go.kr/data/15057851/openapi.do?format=md", r".", 30),
        ("https://www.data.go.kr/data/15058265/openapi.do?format=md", r".", 30),
        ("https://www.data.go.kr/data/15056861/openapi.do?format=md", r".", 30),
        ("https://www.data.go.kr/data/15179424/fileData.do?format=md", r".", 30),
        ("https://plus.kipris.or.kr/portal/main/apiStatus.do?menuNo=210157", r"상표|특허|출원인|등록", 80),
        ("https://link.epo.org/web/ops_v3.2_documentation_-_version_1.3.19_en.pdf", r"within|total-result-count|applicant|2000 |maximum|range|throttl|publicationdate|\bpd\b|\bpa\b", 90),
        ("https://ira.lib.polyu.edu.hk/bitstream/10397/110402/1/hsu-et-al-2021-valuation-of-new-trademarks.pdf", r"total assets|value-weighted|large|big|size|microcap|lag|month|registration|gazette|NTA|alpha", 90),
    ],
    # 2026-12-27 자율 회차 15: 업종 공통 이익 소식(Hui·Yeung 2013)과 한국의 업종 동질성·이익 발표 뒤 표류(Shin 외 2019)
    "r15": [
        ("https://ideas.repec.org/a/bla/joares/v51y2013i4p701-737.html", r"industry-wide|firm-specific|drift|persisten|underreact|fixation", 10),
        ("https://ejournal.usm.my/aamjaf/article/download/aamjaf_vol15-no1-2019_5/pdf/876", r"homogene|drift|industry|KOSPI|KSE|sampl|period|quintile|decile|large|size", 34),
        ("https://core.ac.uk/download/143480819.pdf", r"industry.level|IPEAD|peer|slowly|month|drift|large|visib", 34),
    ],
    # 2026-12-27 자율 회차 12: GDELT 이용 약관 원문(홈페이지 소개 화면이 안내 화면으로 바뀌어 새 주소와 보관본을 확인)
    "gdelt": [
        ("https://gdeltproject.org/about", r"terms|unrestricted|redistribut|citation|without fee|license|API|transition|interim", 20),
        ("https://web.archive.org/web/2026/https://www.gdeltproject.org/about.html", r"terms|unrestricted|redistribut|citation|without fee|license", 20),
        ("https://blog.gdeltproject.org/?p=24262", r"terms|API|transition|infrastructure|limit|legacy", 14),
    ],
    # 2026-12-27 자율 회차 14 보충: r14의 대학 PDF가 느려서, 같은 논문의 정의를 소개 글에서 먼저 확인
    "r14b": [
        ("https://alphaarchitect.com/2014/11/earnings-seasonality-and-stock-returns", r"season|rank|quintile|quarter|announce|basis|bps|month|large|value|window|year", 40),
        ("https://alphaarchitect.com/2017/11/06/academic-research-insight-surprised-unsurprising-earnings-seasonality-stock-returns/", r"season|rank|quintile|quarter|announce|basis|bps|month|large|value|window|year", 40),
        ("https://rpc.cfainstitute.org/research/cfa-digest/2017/06/being-surprised-by-the-unsurprising-earnings-seasonality-and-stock-returns-digest-summary", r"season|rank|quintile|quarter|announce|basis|month|large|value|window|year", 30),
    ],
    # 2026-12-27 자율 회차 14: 이익의 계절성(Chang·Hartzmark·Solomon·Soltes 2017) — 정의와 결과
    "r14": [
        ("https://corpgov.law.harvard.edu/2016/09/22/being-surprised-by-the-unsurprising-earnings-seasonality-and-stock-returns", r"season|quintile|basis points|value|announce|analyst|sampl|return", 30),
        ("https://ideas.repec.org/a/oup/rfinst/v30y2017i1p281-323..html", r"season|quintile|basis points|earnings", 8),
        ("https://www7.uc.cl/economia/finance_uc/docs/conferences/9th/SOLOMON%20Seasonality%204-6-15_FINAL_PUBLIC.pdf",
         r"earnrank|earnings rank|five years|20 quarters|quarter t|t-23|t-4|quintile|value.weight|large firm|firm size|market capitali[sz]ation|heston|momentum|international|countr|missing|require|hold|portfolio.{0,40}month|expected (earnings )?announcement", 90),
    ],
    # 한국 시장 이상현상 148개 재현(공개 논문, JDQS 2020) — 2026-12-27 19:26 HTTP 403(자동 접속 거부). 다시 요청하지 않는다
    "r13b": [
        ("https://www.emerald.com/insight/content/doi/10.1108/jdqs-03-2020-0004/full/html", r"\|.*\d\.\d|value-weighted|KOSPI|categor|surviv|sample period|licen|Creative Commons|large", 260),
    ],
    # 2026-12-27 자율 회차 13 준비: 웹사이트 방문 순위(근거·자료 이용 조건), 현금전환주기(근거)
    "r13": [
        ("https://newsroom.haas.berkeley.edu/companies-website-traffic-proves-powerful-predictor-of-financial-performance-and-stock-returns/", r"traffic|return|sampl|journal|author|institution|large|cost|visit", 26),
        ("https://tranco-list.eu/", r"licen|terms|research|commercial|cite|list|date|alexa|umbrella|majestic|crux|radar|farsight", 30),
        ("https://tranco-list.eu/methodology", r"licen|alexa|umbrella|majestic|quantcast|crux|radar|farsight|20[12]\d|subdomain", 30),
        ("https://tranco-list.eu/api_documentation", r"limit|rate|date|list|key|auth|rank", 24),
        ("https://toplists.net.in.tum.de/", r"licen|archive|alexa|umbrella|majestic|20[012]\d|use", 20),
        ("https://alphaarchitect.com/2019/04/a-remarkable-new-factor-the-cash-conversion-cycle/", r"cash conversion|decile|alpha|quarter|month|large|long|short|industry|receivable|payable", 26),
        ("https://ideas.repec.org/a/eee/jbfina/v140y2022ics037842662200111x.html", r"CCC|cash conversion|market|effect", 8),
        ("https://ideas.repec.org/a/eee/jfinec/v133y2019i2p472-497.html", r"CCC|cash conversion|large|decile", 8),
        ("https://dspace.kaist.ac.kr/handle/10203/284882", r"CCC|cash conversion|현금전환|decile|alpha", 10),
        ("https://s-space.snu.ac.kr/handle/10371/166344", r"CCC|cash conversion|현금전환|return|alpha", 10),
    ],
}
last = 0.0


def get(url: str, gap: float = 5.0):
    global last
    time.sleep(max(0.0, last + gap - time.time()))
    last = time.time()
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60) as r:
            return r.status, r.read(20_000_000), r.headers.get("content-type", "")
    except urllib.error.HTTPError as e:
        return e.code, b"", ""
    except Exception as e:  # noqa: BLE001 — 접속 실패 종류만 남긴다
        return 0, type(e).__name__.encode(), ""


def pdf_text(raw: bytes) -> str:
    with tempfile.TemporaryDirectory() as d:
        with open(os.path.join(d, "a.pdf"), "wb") as f:
            f.write(raw)
        r = subprocess.run(["pipx", "run", "--spec", "pdfminer.six", "pdf2txt.py", os.path.join(d, "a.pdf")], capture_output=True, text=True, timeout=300)
        if r.returncode:
            print(f"    PDF를 글자로 바꾸지 못함: {r.stderr.strip()[-160:]}")
        return re.sub(r"-\n(?=[a-z])", "", r.stdout).replace("\n\n", "\x00").replace("\n", " ").replace("\x00", "\n")


def text(raw: bytes) -> str:
    t = re.sub(r"(?is)<(script|style|svg|nav|footer|noscript)[^>]*>.*?</\1>", " ", raw.decode("utf-8", "replace"))
    t = re.sub(r"(?i)</t[dh]>\s*", " | ", re.sub(r"\s*\n\s*", " ", t))
    t = re.sub(r"(?i)</(p|div|li|h\d|tr|br|section|caption)>|<br\s*/?>", "\n", t)
    return html.unescape(re.sub(r"[ \t]+", " ", re.sub(r"<[^>]+>", " ", t)))


robots: dict = {}
n = 0
for url, words, cap in PAGES[os.environ.get("READ_SET") or "r23b"]:
    host = urllib.parse.urlsplit(url).netloc
    if host not in robots:
        code, raw, _ = get(f"https://{host}/robots.txt"); n += 1
        body = raw.decode("utf-8", "replace") if code == 200 else ""
        rp = urllib.robotparser.RobotFileParser(); rp.parse(body.splitlines())
        ok = code == 404 or (code == 200 and "user-agent" in body.lower()) or (code == 200 and not body.strip())
        robots[host] = (ok, rp, code)
        named = [b for b in AI_BOTS if re.search(rf"(?im)^\s*user-agent:\s*{re.escape(b)}\s*$", body)]
        print(f"\n### {host} robots.txt HTTP {code} {len(body)}자{' ' + raw.decode()[:40] if code == 0 else ''} | 이름이 적힌 AI 수집기: {', '.join(named) or '없음'}")
    ok, rp, code = robots[host]
    if not ok:
        print(f"    받은 내용 앞부분: {re.sub(r'\\s+', ' ', body[:160])}")
        print(f"  {url}\n    robots.txt를 읽지 못해 읽지 않는다"); continue
    blocked = [b for b in [UA, *AI_BOTS] if not rp.can_fetch(b, url)]
    if blocked:
        print(f"  {url}\n    robots.txt가 막음({', '.join(blocked)}) → 읽지 않는다"); continue
    code, raw, kind = get(url, max(25.0 if host == "www.data.go.kr" else 5.0, float(rp.crawl_delay("*") or 0))); n += 1
    t = pdf_text(raw) if raw[:5] == b"%PDF-" else text(raw)
    print(f"  {url}\n    HTTP {code} {kind} 글자 {len(t)}자")
    seen, k = set(), 0
    for s in re.split(r"\n+|(?<=[.!?]) ", t):
        s = s.strip()
        if 25 < len(s) and s not in seen and re.search(words, s, re.I) and k < cap:
            seen.add(s); k += 1
            print(f"    - {s[:420]}")
print(f"\n요청 {n}건, 저장 0")
