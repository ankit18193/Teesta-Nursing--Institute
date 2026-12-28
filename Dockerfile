FROM node:24-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*
COPY docker/database.mjs ./docker/

FROM base AS dependencies
COPY package.json package-lock.json ./
COPY prisma/schema.prisma ./prisma/
RUN --mount=type=cache,target=/root/.npm \
    npm ci --no-audit --no-fund \
    && node node_modules/prisma/build/index.js generate

# Explicit maintenance target, never run as part of web startup.
FROM base AS migrate
COPY --from=dependencies /app/node_modules/prisma ./node_modules/prisma
COPY --from=dependencies /app/node_modules/@prisma ./node_modules/@prisma
COPY prisma ./prisma
USER node
ENTRYPOINT ["node", "--import", "./docker/database.mjs", "node_modules/prisma/build/index.js", "migrate"]
CMD ["status"]

FROM dependencies AS build
COPY . .
RUN BUILD_STANDALONE=1 npm run build

# Cloudflare serves static pages alongside a separate Worker for API routes.
FROM dependencies AS static-build
COPY . .
RUN mv app/api /tmp/api && mv app/sitemap.ts app/robots.ts proxy.ts /tmp/ \
    && printf '%s\n' 'export default {output:"export",images:{unoptimized:true}};' > next.config.ts \
    && node docker/static-assets.mjs && npm run build

FROM scratch AS cloudflare-assets
COPY --from=static-build /app/out/ /

FROM base AS web
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/node_modules/.prisma/client ./node_modules/.prisma/client
RUN mkdir -p .next/cache && chown -R node:node .next/cache
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=8s --start-period=15s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]
CMD ["node", "--import", "./docker/database.mjs", "server.js"]
