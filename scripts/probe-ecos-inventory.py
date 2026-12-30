"""자율 회차 23 — 이미 가진 ECOS 키로 업종별 재고·출하 지수가 있는지, 시작 시점과 업종 수만 확인(수치는 보지 않음, 저장 0, 키 값·주소 출력 0)."""
import json, os, re, time, urllib.request
K = os.environ["ECOS_API_KEY"]
def get(p: str):
    time.sleep(1)
    try:
        with urllib.request.urlopen(f"https://ecos.bok.or.kr/api/{p.format(k=K)}", timeout=60) as r: return json.loads(r.read())
    except Exception as e: print("  요청 실패", type(e).__name__); return {}
rows = next(iter(get("StatisticTableList/{k}/json/kr/1/2000").values()), {}).get("row", [])
print(f"통계표 {len(rows)}개")
hit = [r for r in rows if r.get("SRCH_YN") == "Y" and re.search("재고|출하|산업생산|생산지수|제조업", r["STAT_NAME"])]
for r in hit: print(" ", r["STAT_CODE"], r["STAT_NAME"], r.get("CYCLE"), r.get("ORG_NAME"))
for r in [x for x in hit if re.search("재고|출하|산업생산|생산지수", x["STAT_NAME"])][:8]:
    it = next(iter(get("StatisticItemList/{k}/json/kr/1/1000/" + r["STAT_CODE"]).values()), {}).get("row", [])
    m = [i for i in it if i.get("CYCLE") == "M"]
    print(f"\n{r['STAT_CODE']} {r['STAT_NAME']}: 월별 항목 {len(m)}개")
    for i in m[:70]: print("   ", i.get("GRP_NAME"), i.get("ITEM_CODE"), i.get("ITEM_NAME"), i.get("START_TIME"), "~", i.get("END_TIME"), i.get("DATA_CNT"))
