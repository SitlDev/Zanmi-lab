# Stage 1: Base
FROM node:22-alpine AS base
RUN corepack enable

# Stage 2: Dependencies
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Copy package files for the whole monorepo
COPY package.json package-lock.json* ./
COPY apps/web/package.json ./apps/web/package.json
COPY packages/core/package.json ./packages/core/package.json
COPY packages/db/package.json ./packages/db/package.json
COPY packages/ui/package.json ./packages/ui/package.json

# Install dependencies for the monorepo
RUN npm ci

# Stage 3: Builder
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/web/node_modules ./apps/web/node_modules
COPY . .

# Disable telemetry
ENV NEXT_TELEMETRY_DISABLED=1
ENV TURBO_TELEMETRY_DISABLED=1
# Prevent Next.js from probing yarn to patch missing SWC lockfile entries
# (Yarn 1.x conflicts with the packageManager field and floods logs with errors)
ENV NEXT_PRIVATE_SKIP_SWC_LOCKFILE_PATCH=1

# ── Build-time public env vars ─────────────────────────────────────────────
# Next.js inlines NEXT_PUBLIC_* at BUILD time, not runtime.
# Railway automatically passes all service env vars as Docker build args,
# so declaring ARG here is enough — no extra dashboard config needed.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_SUPABASE_URL=${NEXT_PUBLIC_SUPABASE_URL}
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=${NEXT_PUBLIC_SUPABASE_ANON_KEY}
# Design Lab switch: "1" only on the lab deployment; empty everywhere else.
ARG NEXT_PUBLIC_DESIGN_LAB
ENV NEXT_PUBLIC_DESIGN_LAB=${NEXT_PUBLIC_DESIGN_LAB}

# Decode base64-wrapped public images so they are static files in public/
RUN node apps/web/scripts/decode-public-assets.mjs
# Build the web app
RUN npx turbo build --filter=web

# Compile migration runner to JS (so we don't need tsx at runtime)
RUN npx tsc scripts/run-migrations.ts --outDir scripts/dist --esModuleInterop --module NodeNext --moduleResolution NodeNext --target ES2022
# Multi-companion backfill (runs in the background after the server starts; see scripts/start.sh)
RUN npx tsc scripts/mc-backfill.ts --outDir scripts/dist --esModuleInterop --module NodeNext --moduleResolution NodeNext --target ES2022

# Stage 4: Runner
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copy the full standalone tree (preserves internal monorepo paths)
# Result: /app/apps/web/server.js is the actual entrypoint
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./

# Static assets must sit next to the server inside the standalone tree
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static

# Public assets likewise
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/public ./apps/web/public

# Copy migration runner and SQL files for runtime execution
COPY --from=builder --chown=nextjs:nodejs /app/scripts/dist/run-migrations.js ./scripts/run-migrations.js
COPY --from=builder --chown=nextjs:nodejs /app/scripts/dist/mc-backfill.js ./scripts/mc-backfill.js
COPY --from=builder --chown=nextjs:nodejs /app/supabase/migrations ./supabase/migrations

# Copy postgres package for migration runner (minimal runtime dependency)
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/postgres ./node_modules/postgres

# Copy startup script
COPY --from=builder --chown=nextjs:nodejs /app/scripts/start.sh ./scripts/start.sh

USER nextjs

EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Run migrations then start Next.js
CMD ["sh", "scripts/start.sh"]
