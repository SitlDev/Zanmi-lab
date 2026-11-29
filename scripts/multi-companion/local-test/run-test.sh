#!/bin/bash
# End-to-end local test of the multi-companion PR 1 migration. Local box Postgres only.
set -e
VARIANT=$1; DB=mc_$VARIANT; REPO=$(git rev-parse --show-toplevel); HERE=$(cd "$(dirname "$0")" && pwd); OUT=${OUT_DIR:-/tmp/mc-test}-$VARIANT; mkdir -p $OUT
export PGHOST=${PGHOST:-/tmp} PGPORT=${PGPORT:-55432} PGUSER=${PGUSER:-postgres}
TSX=${TSX:-npx --yes tsx}
URL="postgres://$PGUSER@127.0.0.1:$PGPORT/$DB"
q() { psql -X -q -tA -d $DB -c "$1"; }
fail() { echo "FAIL: $*"; exit 1; }

echo "=== [$VARIANT] build DB from schema.sql + existing migrations"
$HERE/build-db.sh $DB $VARIANT $REPO
psql -X -q -d $DB -f $HERE/fixtures.sql >/dev/null
psql -X -A -t -d $DB -v mode=counts -f $REPO/scripts/multi-companion/verify.sql > $OUT/before.txt
echo "fixture rows: $(wc -l < $OUT/before.txt) user/table groups, messages=$(q 'select count(*) from messages')"
q "select user_id::text||'|'||coalesce(partner_id::text,'NULL')||'|'||count(*) from messages group by user_id, partner_id order by 1" > $OUT/msg-partner-before.txt

echo "=== deploy migration via the repo runner (real migrations dir)"
( cd $REPO && DATABASE_URL=$URL $TSX scripts/run-migrations.ts > $OUT/runner1.log 2>&1 ) || { tail -5 $OUT/runner1.log; fail runner; }
grep -E "Running migration|Completed migration|migrations: applied" $OUT/runner1.log | sed 's/^.*\] //'
echo "=== backfill #1 (batch 1000)"
psql -X -d $DB -v ON_ERROR_STOP=1 -v batch=1000 -f $REPO/scripts/multi-companion/backfill.sql 2>&1 | grep -E "NOTICE|done|ERROR" | sed 's/^psql:[^ ]* //'

echo "=== idempotency: migration SQL again (direct, in a transaction) + runner again + backfill #2"
psql -X -q -d $DB -v ON_ERROR_STOP=1 -1 -f $REPO/supabase/migrations/20261120_multi_companion_schema.sql 2>&1 | grep -v "^$" | sed 's/^psql:[^ ]* //' | grep -v "skipping" || true
( cd $REPO && DATABASE_URL=$URL $TSX scripts/run-migrations.ts > $OUT/runner2.log 2>&1 ) || fail runner2
grep -q "Skipping (already applied): 20261120_multi_companion_schema.sql" $OUT/runner2.log || fail "runner re-applied"
psql -X -d $DB -v ON_ERROR_STOP=1 -v batch=1000 -f $REPO/scripts/multi-companion/backfill.sql > $OUT/backfill2.log 2>&1 || { cat $OUT/backfill2.log; fail backfill2; }
grep -F "[backfill]" $OUT/backfill2.log | grep -vE " 0 rows|skipped|done" && fail "second backfill changed rows" || echo "second backfill: 0 rows changed"

echo "=== verify"
psql -X -A -t -d $DB -v mode=counts -f $REPO/scripts/multi-companion/verify.sql > $OUT/after.txt
diff $OUT/before.txt $OUT/after.txt && echo "per-user row counts identical ($(wc -l < $OUT/after.txt) groups)" || fail "counts differ"
psql -X -d $DB -v mode=checks -f $REPO/scripts/multi-companion/verify.sql > $OUT/checks.txt
cat $OUT/checks.txt
# Assertions
[ "$(q "select count(*) from messages where user_id::text like '1111%' and partner_id::text <> 'aaaaaaaa-0000-4000-8000-00000000000a'")" = 0 ] || fail "KJ messages not all KJ"
[ "$(q "select count(*) from messages where user_id::text like '1111%' and partner_id is null")" = 0 ] || fail "KJ messages unfilled"
for t in partner_lore discovery partner_milestones partner_letters memoirs media media_jobs calls wish_items relationship_state letters; do
  [ "$(q "select count(*) from $t where user_id::text like '1111%' and partner_id::text is distinct from 'aaaaaaaa-0000-4000-8000-00000000000a'")" = 0 ] || fail "$t KJ rows"
done
[ "$(q "select active_partner_id::text from users where id::text like '1111%'")" = aaaaaaaa-0000-4000-8000-00000000000a ] || fail "KJ pointer"
APP=$(q "select id::text from partners where user_id::text like '2222%' limit 1")
[ "$(q "select active_partner_id::text from users where id::text like '2222%'")" = "$APP" ] || fail "u2 pointer != app pick"
[ "$(q "select partner_id::text from messages where content='tied to dup'")" = bbbbbbbb-0000-4000-8000-00000000000c ] || fail "existing partner_id changed"
[ "$(q "select count(*) from messages where user_id::text like '3333%' and partner_id is not null")" = 0 ] || fail "u3 should stay NULL"
[ "$(q "select count(*) from user_uploaded_images where true")" = 1 ] && ! q "select partner_id from user_uploaded_images" >/dev/null 2>&1 && echo "user_uploaded_images stays shared (no partner_id)"
[ "$(q "select count(*) from pg_constraint where conname like '%\_mc\_%' and not convalidated")" = 0 ] || fail "unvalidated FK"
[ "$(q "select count(*) from pg_index x join pg_class i on i.oid=x.indexrelid where i.relname like 'idx\_%\_user\_partner' and not x.indisvalid")" = 0 ] || fail "invalid index"
echo "assertions: OK (u2 app pick = $APP)"

echo "=== rollback"
psql -X -d $DB -v ON_ERROR_STOP=1 -f $REPO/scripts/multi-companion/rollback.sql 2>&1 | grep -E "NOTICE|done|ERROR" | sed 's/^psql:[^ ]* //'
[ "$(q "select count(*) from information_schema.columns where table_schema='public' and ((table_name='users' and column_name='active_partner_id') or (table_name='partners' and column_name='archived_at') or (column_name='partner_id' and table_name in ('partner_lore','discovery','partner_milestones','partner_letters','memoirs','media','media_jobs','calls','wish_items','relationship_state')))")" = 0 ] || fail "columns left after rollback"
[ "$(q "select count(*) from information_schema.columns where table_schema='public' and column_name='partner_id' and table_name in ('messages','letters','conversation_contexts')")" = 3 ] || fail "original partner_id columns dropped"
[ "$(q "select count(*) from pg_constraint where conname like '%\_mc\_%'")" = 0 ] || fail "constraints left"
[ "$(q "select count(*) from pg_class where relname like 'idx\_%\_user\_partner' or relname='idx_partners_user_active'")" = 0 ] || fail "indexes left"
[ "$(q "select count(*) from schema_migrations where filename='20261120_multi_companion_schema.sql'")" = 0 ] || fail "schema_migrations row left"
psql -X -A -t -d $DB -v mode=counts -f $REPO/scripts/multi-companion/verify.sql > $OUT/after-rollback.txt
diff $OUT/before.txt $OUT/after-rollback.txt && echo "rollback: schema back to before, per-user counts identical" || fail "rollback counts"
[ "$(q "select partner_id::text from messages where content='tied to dup'")" = bbbbbbbb-0000-4000-8000-00000000000c ] || fail "original values lost"

echo "=== re-apply after rollback (runner + backfill) works"
( cd $REPO && DATABASE_URL=$URL $TSX scripts/run-migrations.ts > $OUT/runner3.log 2>&1 ) || fail runner3
grep -q "Completed migration: 20261120_multi_companion_schema.sql" $OUT/runner3.log || fail "not re-applied"
psql -X -d $DB -v ON_ERROR_STOP=1 -f $REPO/scripts/multi-companion/backfill.sql > $OUT/backfill3.log 2>&1 || fail backfill3
psql -X -d $DB -v mode=checks -f $REPO/scripts/multi-companion/verify.sql | grep -A20 "== 1" | head -16 > $OUT/checks3.txt
echo "=== [$VARIANT] ALL PASSED"
