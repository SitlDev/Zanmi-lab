# Multi-companion PR 1: schema + backfill

Additive only. No app behavior changes. Nothing reads these columns until PR 2.

| File | When | What |
|---|---|---|
| `supabase/migrations/20261120_multi_companion_schema.sql` | Automatically on deploy (preDeployCommand) | Nullable columns + `NOT VALID` FKs. Metadata only, instant. `lock_timeout 5s`: if a table is busy it fails cleanly (nothing applied, deploy stops) and the next deploy retries. |
| `scripts/multi-companion/backfill.sql` | By hand, after the deploy | Fills `users.active_partner_id` and `partner_id` in batches (one short transaction per batch), builds indexes `CONCURRENTLY`, validates the FKs. Idempotent: only fills NULLs. |
| `scripts/multi-companion/verify.sql` | Before/after backfill | Read-only. Per-user row counts (diff must be empty) and checks (all `problem_*` must be 0). |
| `scripts/multi-companion/schema-check.sql` | Before merging | Read-only. Confirms live columns/types match what the migration assumes. |
| `scripts/multi-companion/rollback.sql` | Only if needed | Removes only what this PR added. |
| `scripts/multi-companion/local-test/` | Dev | Box/local Postgres end-to-end test (uuid and text id variants). |

What it adds:
- `users.active_partner_id` (the companion shown now; FK `ON DELETE SET NULL`).
- `partners.archived_at` (archive-only v1).
- `partner_id` on: partner_lore, discovery, partner_milestones, partner_letters, memoirs, media, media_jobs, calls, wish_items, relationship_state (messages, letters, conversation_contexts already had one).
- Not scoped (shared per user): user_uploaded_images, image_quota, user_settings.
- Backfill value = the companion the app shows today (`partners … LIMIT 1` without ORDER BY = lowest ctid). Accounts with 2+ companion rows are listed by `verify.sql` (checks) for a manual look.

## Backfill on deploy (scripts/mc-backfill.ts)

The box can't reach production Postgres, so the backfill also ships in the image and runs itself:
`scripts/start.sh` starts `node scripts/mc-backfill.js` in the background ~30s after the server starts.
- Never blocks or fails the app: always exits 0 (errors are logged), 15 min time budget.
- Run-once: marker row `multi_companion_backfill_v1` in `public.mc_backfill_runs`; later starts log "already completed" and skip.
  Bump `BACKFILL_NAME` in a later PR to re-fill rows written since (NULLs only).
- One runner at a time (`pg_try_advisory_lock`), lock_timeout 5s with retry, 2000-row batches, CONCURRENT indexes, VALIDATE.
- Logs `[mc-backfill]` lines: rows filled per table, users with active_partner_id, problem_* checks, duration. No personal data.
- Env: `MC_BACKFILL_DISABLED=1`, `MC_BACKFILL_FORCE=1`, `MC_BACKFILL_BATCH`, `MC_BACKFILL_BUDGET_MS`, `MC_BACKFILL_DELAY_SECONDS`.

## Production order, manual alternative (after Ari approves)

```bash
# 0. read-only, before merge
psql "$DATABASE_URL" -X -f scripts/multi-companion/schema-check.sql
psql "$DATABASE_URL" -X -A -t -v mode=counts -f scripts/multi-companion/verify.sql > before.txt
# 1. merge PR → Railway deploy applies the schema file
# 2. backfill (re-runnable; run again right before PR 2 ships)
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -v batch=5000 -f scripts/multi-companion/backfill.sql
# 3. verify
psql "$DATABASE_URL" -X -A -t -v mode=counts -f scripts/multi-companion/verify.sql > after.txt
diff before.txt after.txt && echo "counts identical"
psql "$DATABASE_URL" -X -v mode=checks -f scripts/multi-companion/verify.sql
```

Each backfill batch re-scans for `partner_id IS NULL`; fine at our size. For very large tables use a bigger `batch`.

## Test on a copy of production first (Ari)

1. Railway → project → Postgres service → **Backups** → pick the latest → **Restore** into a *new* service/environment
   (or fork the environment). Never restore over the live service.
   Alternative: from the Postgres service **Connect** tab, `pg_dump -Fc "$PROD_URL" > zanmi.dump`, then
   `pg_restore --no-owner -d "$COPY_URL" zanmi.dump` into a scratch database.
2. On the **copy**: run `schema-check.sql`, then the migration (`psql "$COPY_URL" -v ON_ERROR_STOP=1 -1 -f supabase/migrations/20261120_multi_companion_schema.sql`),
   then the production order steps 2–3 above. Run backfill twice (second run must change 0 rows), then `rollback.sql`, then counts again.
3. Either run it yourself, or put the copy's URL in a Railway variable (e.g. `MC_TEST_DATABASE_URL`) so the agent can run it. Don't paste it in chat.
4. Delete the copy afterwards.

## Rollback

Revert the PR first (otherwise the next deploy re-adds the empty columns; harmless). Then:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/multi-companion/rollback.sql
```

Drops only columns marked `multi-companion: added by 20261120_multi_companion_schema`, the `*_mc_*` FKs, the indexes,
`users.active_partner_id`, `partners.archived_at`, and the `schema_migrations` row. Original `partner_id` columns on
messages/letters/conversation_contexts stay (any NULLs the backfill filled keep the current companion's id). No rows are deleted.
Safe while on PR 1 code. Do not run after second companions exist (PR 4) without hiding them first.

## Local test

```bash
# needs a local Postgres on 127.0.0.1:55432 (PGHOST/PGPORT/PGUSER override)
bash scripts/multi-companion/local-test/run-test.sh uuid
bash scripts/multi-companion/local-test/run-test.sh text   # production may use text ids
```
