"""[임시 연구 — 병합 금지] 공공데이터포털 오픈API 안내 화면에서 활용신청 유망 자료의 정확한 이름·유형·한도·이용 조건·시간 범위만 읽는다(키 사용 0, 간격 25초, 접속 실패 시 멈춤). docs/research/dgk-candidates.md."""
import html, re, sys, time, urllib.error, urllib.request
UA, GAP = "research-probe/0.1 (academic research)", 25
KEYS = ("OpenAPI 명", "API 유형", "데이터 포맷", "시간범위", "키워드", "활용신청 수", "등록일", "수정일", "비용부과유무", "업데이트 주기", "이용허락범위", "심의유형", "신청 가능 트래픽", "참고문서")
def text(s):
    s = re.sub(r"(?is)<(script|style).*?</\1>|<!--.*?-->", " ", s)
    s = re.sub(r"(?i)</(p|div|tr|li|dt|dd|h\d|th|td)>|<br\s*/?>", "\n", s)
    return [x for x in (re.sub(r"[ \t\r]+", " ", v).strip() for v in html.unescape(re.sub(r"(?s)<[^>]+>", " ", s)).split("\n")) if x]
for i, pk in enumerate(sys.argv[1:]):
    if i: time.sleep(GAP)
    try: h = urllib.request.urlopen(urllib.request.Request(f"https://www.data.go.kr/data/{pk}/openapi.do", headers={"User-Agent": UA}), timeout=60).read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e: print(f"\n#### {pk} HTTP {e.code}"); continue
    except Exception as e: print("접속 실패 — 멈춤", repr(e)[:140]); break
    t = text(h); a = next((k for k, v in enumerate(t) if v == "OpenAPI 명"), 0); b = next((k for k, v in enumerate(t[a:], a) if v.startswith("표준 메타데이터")), a + 90)
    print(f"\n#### {pk}\n" + "\n".join(v[:600] for v in t[a:b]))
    m = re.search(r'https?://[^"\'<>\s]*(?:kipris|ntis|icis|egroup|ftc)[^"\'<>\s]*', h); print("  외부 신청 주소", m.group(0)[:160] if m else "-")
