#!/bin/bash
# Build a local Zanmi DB from the repo: Supabase stubs + schema.sql + every existing migration via the
# repo's own deploy runner (scripts/run-migrations.ts). The new multi-companion migration is left out.
# VARIANT=uuid : ids as uuid (schema.sql as written; the few TEXT FKs in migrations changed to uuid)
# VARIANT=text : ids as text (what the TEXT REFERENCES users(id) migrations imply production uses)
set -e
DB=$1; VARIANT=${2:-uuid}; REPO=${3:-$(git rev-parse --show-toplevel)}
export PGHOST=${PGHOST:-/tmp} PGPORT=${PGPORT:-55432} PGUSER=${PGUSER:-postgres}
TSX=${TSX:-npx --yes tsx}
dropdb --if-exists $DB; createdb $DB
IDT=uuid; [ "$VARIANT" = text ] && IDT=text
psql -q -d $DB <<SQL
CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE IF NOT EXISTS auth.users (id $IDT PRIMARY KEY, email text, raw_user_meta_data jsonb);
CREATE OR REPLACE FUNCTION auth.uid() RETURNS $IDT LANGUAGE sql AS 'SELECT NULL::$IDT';
CREATE SCHEMA IF NOT EXISTS storage;
CREATE TABLE IF NOT EXISTS storage.buckets (id text PRIMARY KEY, name text, public boolean);
CREATE TABLE IF NOT EXISTS storage.objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text);
DO \$\$BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END\$\$;
DO \$\$BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END\$\$;
DO \$\$BEGIN CREATE ROLE service_role; EXCEPTION WHEN duplicate_object THEN NULL; END\$\$;
SQL
W=$(mktemp -d); mkdir $W/m
cp $REPO/packages/db/schema.sql $W/schema.sql; cp $REPO/supabase/migrations/*.sql $W/m/; rm -f $W/m/*multi_companion*.sql
if [ "$VARIANT" = text ]; then
  sed -i -E 's/\b(uuid|UUID) (PRIMARY KEY|REFERENCES|NOT NULL REFERENCES)/text \2/g' $W/schema.sql $W/m/*.sql
else
  sed -i -E 's/\b(text|TEXT) (REFERENCES|NOT NULL REFERENCES) (public\.)?users\(id\)/uuid \2 \3users(id)/g' $W/schema.sql $W/m/*.sql
fi
psql -q -d $DB -f $W/schema.sql > /tmp/schema-$DB.log 2>&1 || true
grep -i "ERROR" /tmp/schema-$DB.log | sed 's/^/  schema.sql: /' || true
cd $REPO && MIGRATIONS_DIR=$W/m DATABASE_URL="postgres://$PGUSER@127.0.0.1:$PGPORT/$DB" $TSX scripts/run-migrations.ts > /tmp/migr-$DB.log 2>&1 \
  || { echo "runner failed"; grep -E "ERROR" /tmp/migr-$DB.log | head -4; exit 1; }
grep -E "migrations: applied" /tmp/migr-$DB.log
