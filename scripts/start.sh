#!/bin/sh
# Zanmi Production Startup Script
# Starts the Next.js server (plus the one-time multi-companion backfill in the background).
# Migrations run via Railway pre-deploy command (see railway.json).

echo "═══════════════════════════════════════════════════════════════"
echo "  Starting Zanmi (Next.js Server)"
echo "═══════════════════════════════════════════════════════════════"
echo ""

# Multi-companion backfill: background, after the server is up. Run-once (marker table), never fails
# the app (always exits 0), one runner at a time (advisory lock). Set MC_BACKFILL_DISABLED=1 to skip.
if [ "${MC_BACKFILL_DISABLED:-}" != "1" ] && [ -f scripts/mc-backfill.js ]; then
    (sleep "${MC_BACKFILL_DELAY_SECONDS:-30}"; node scripts/mc-backfill.js) &
fi

exec node apps/web/server.js
