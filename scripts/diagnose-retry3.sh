#!/bin/bash
# [점검용, 병합 금지] 금융위원회 자료 재시도로 같은 작업이 여러 번 돌아도 신호·주문·가격이 두 번 저장되지 않는지. 쓰기는 모두 그림자 표에만 남는다.
# 사용: diagnose-retry3.sh once|chain. once = 작업마다 한 번(정상), chain = 1회차 연결 실패 → 2회차 중간에 끊김 → 3회차 연결 실패(KRX 사용) → 정상 한 번 더. 마지막 표를 서로 비교한다.
set +e -uo pipefail
KIND=$1; export SHADOW_DIR=$PWD/.shadow-$KIND SH_KRX_FROM=2026-12-24 FSC_RETRY_MARKER=$PWD/.retry-marker-$KIND PARQUET_CACHE_DIR=$PWD/.parquet-cache-$KIND
cp -r .parquet-cache "$PARQUET_CACHE_DIR"
export SH_KRX='{"2026-12-24":"2026-12-22","2026-12-28":"2026-12-23","2026-12-29":"2026-12-22","2026-12-30":"2026-12-23","2027-01-04":"2026-12-22"}'
FAIL=0
one() { # $1 기대(ok|retry|fail), $2 시각, $3 명령, 나머지는 환경변수
  local want=$1 at=$2 s=$3 cmd got=ok rc; shift 3; rm -f "$FSC_RETRY_MARKER"
  case "$s" in *.ts) cmd="npx tsx --conditions=react-server $s";; *) cmd="npm run -s $s";; esac
  echo "######## [$KIND] $s @ $at $*"
  env NY_NOW="$at" NODE_OPTIONS="--max-old-space-size=6144 --import=$PWD/scripts/diagnose-shadow-preload.mjs" "$@" $cmd > "$SHADOW_DIR.log" 2>&1; rc=$?
  grep -v '^\[parquet-cache\] 20' "$SHADOW_DIR.log" | cut -c1-260 | tail -14
  [ -f "$FSC_RETRY_MARKER" ] && got=retry; [ $got = ok ] && [ $rc != 0 ] && got=fail
  if [ $got = "$want" ]; then echo "→ $got(종료 코드 $rc, 기대대로)"; else echo "→ $got(종료 코드 $rc) ★ 기대($want)와 다름"; FAIL=1; fi
}
job() { # $1 시각, $2 명령, 나머지는 환경변수
  local at=$1 s=$2; shift 2
  if [ "$KIND" = chain ]; then
    one retry "$at" "$s" "$@" SH_FSC=down FSC_ATTEMPT=1
    one ${MID:-retry} "$at" "$s" "$@" SH_FSC=mid FSC_ATTEMPT=2
    one ok "$at" "$s" "$@" SH_FSC=down FSC_ATTEMPT=3
  fi
  one ok "$at" "$s" "$@" SH_FSC=ok FSC_ATTEMPT=1
}
P="SKIP_EXISTING_DATES=true BACKFILL_YEAR_RANGE_START=2026"
one ok 2026-12-30T10:00:00+09:00 backfill:stock-daily-prices $P BACKFILL_YEAR_RANGE_END=2026 SH_FSC=ok FSC_ATTEMPT=1
one ok 2027-01-02T06:00:00+09:00 scripts/diagnose-shadow-calendar.ts
# 받을 날이 남아 있지 않은 두 번째 실행은 금융위원회를 부르지 않으므로 chain에서도 정상으로 끝난다
job 2027-01-04T13:00:00+09:00 backfill:stock-daily-prices $P BACKFILL_YEAR_RANGE_END=2027
one ok 2027-01-04T13:02:00+09:00 market-regime SH_FSC=ok FSC_ATTEMPT=1
MID=retry job 2027-01-04T13:30:00+09:00 kodex:sector-signal SH_HOT_END=2026-12-29
MID=ok job 2027-01-04T13:30:00+09:00 fip1c:signal
MID=ok job 2027-01-04T14:00:00+09:00 sm3:daily
job 2027-01-05T13:00:00+09:00 backfill:stock-daily-prices $P BACKFILL_YEAR_RANGE_END=2027
one ok 2027-01-05T13:02:00+09:00 market-regime SH_FSC=ok FSC_ATTEMPT=1
MID=ok job 2027-01-05T14:00:00+09:00 sm3:daily
MID=ok job 2027-01-05T19:42:00+09:00 fip1c:virtual
node scripts/diagnose-shadow-report.mjs "[$KIND] 1-5까지 끝난 뒤" check
[ $FAIL = 0 ] && echo "RETRY3 $KIND: 모든 단계가 기대대로" || echo "RETRY3 $KIND: ★ 기대와 다른 단계 있음"
exit $FAIL
