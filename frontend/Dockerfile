
# ==========================================
# Stage 1: Base
# ==========================================
FROM oven/bun:1 AS base

WORKDIR /app

# ==========================================
# Stage 2: Dependencies
# ==========================================
FROM base AS deps

WORKDIR /app

COPY package.json ./

RUN bun install

# ==========================================
# Stage 3: Testing
# ==========================================
FROM deps AS test

COPY . .

RUN bun run type-check && bun run test:run && bunx eslint \
    src/app/api/catalog/product-offers/route.ts \
    "src/app/api/catalog/product-offers/[offerId]/route.ts" \
    src/components/catalog/catalog-dashboard.tsx \
    src/components/catalog/offer-detail.tsx \
    src/lib/catalog-api.ts \
    src/lib/catalog-api.test.ts \
    src/lib/catalog-proxy.ts \
    --max-warnings 0

# ==========================================
# Stage 4: Build
# ==========================================
FROM base AS builder

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1

RUN bun run build

# ==========================================
# Stage 5: Production
# ==========================================
FROM base AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Copy standalone Next.js output
COPY --from=builder --chown=bun:bun /app/public ./public
COPY --from=builder --chown=bun:bun /app/.next/standalone ./
COPY --from=builder --chown=bun:bun /app/.next/static ./.next/static

USER bun

EXPOSE 3000

CMD ["bun", "server.js"]
