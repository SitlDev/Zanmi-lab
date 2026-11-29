// Guards for the multi-companion PR 1 migration: the file that runs on every deploy must stay
// additive and metadata-only (instant, short locks, no data loss).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(process.cwd(), "../..");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");
const strip = (sql: string) => sql.replace(/--.*$/gm, "");

const deploy = strip(read("supabase/migrations/20261120_multi_companion_schema.sql"));
const rollback = strip(read("scripts/multi-companion/rollback.sql"));
const backfill = strip(read("scripts/multi-companion/backfill.sql"));

test("multi-companion deploy migration: fails fast instead of waiting on locks", () => {
  assert.match(deploy, /SET LOCAL lock_timeout\s*=\s*'5s'/i);
});

test("multi-companion deploy migration: additive only", () => {
  assert.doesNotMatch(deploy, /\bDROP\b|\bRENAME\b|\bTRUNCATE\b|\bDELETE\s+FROM\b/i);
  assert.doesNotMatch(deploy, /ALTER\s+COLUMN|SET\s+NOT\s+NULL|\bTYPE\s+\w+\s+USING\b/i);
  assert.doesNotMatch(deploy, /\bUPDATE\s+(public\.)?\w+\s+SET\b/i, "backfill must stay out of the deploy file");
  assert.doesNotMatch(deploy, /CREATE\s+(UNIQUE\s+)?INDEX/i, "indexes are built CONCURRENTLY in backfill.sql");
  assert.doesNotMatch(deploy, /\bDEFAULT\b/i, "new columns are nullable without defaults (no table rewrite)");
});

test("multi-companion deploy migration: new foreign keys are NOT VALID and never cascade deletes", () => {
  const fks = deploy.match(/FOREIGN KEY[^;]*?(?='|;)/gi) ?? [];
  assert.ok(fks.length >= 2);
  for (const fk of fks) {
    assert.match(fk, /ON DELETE SET NULL/i);
    assert.match(fk, /NOT VALID/i);
    assert.doesNotMatch(fk, /CASCADE/i);
  }
});

test("multi-companion backfill: only fills NULLs and builds indexes concurrently", () => {
  assert.match(backfill, /partner_id IS NULL/);
  assert.match(backfill, /active_partner_id IS NULL/);
  assert.match(backfill, /CREATE INDEX CONCURRENTLY IF NOT EXISTS/);
  assert.doesNotMatch(backfill, /\bDELETE\s+FROM\b|\bTRUNCATE\b|\bDROP\s+(TABLE|COLUMN)\b/i);
});

test("multi-companion rollback: drops only columns this migration added", () => {
  assert.match(rollback, /added by 20261120_multi_companion_schema/);
  assert.doesNotMatch(rollback, /DROP\s+TABLE/i);
  assert.doesNotMatch(rollback, /DELETE\s+FROM\s+(public\.)?(users|partners|messages|letters)\b/i);
});
