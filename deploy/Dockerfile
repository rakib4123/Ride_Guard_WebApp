# RideGuard web app and API. Build context: ./src (a copy of the git repository).
FROM node:24-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY . .
RUN npm ci --no-audit --no-fund
RUN npm run build:shared && npm run build --workspace @rideguard/api

FROM build AS webbuild
# These end up in the page itself, so they are public values, not secrets.
ARG NEXT_PUBLIC_API_URL NEXT_PUBLIC_SUPABASE_URL NEXT_PUBLIC_SUPABASE_ANON_KEY NEXT_PUBLIC_CARTO_KEY
RUN npm run build --workspace @rideguard/web

FROM build AS pruned
RUN npm prune --omit=dev --no-audit --no-fund

FROM node:24-slim AS api
WORKDIR /app
ENV NODE_ENV=production PORT=4000
COPY --from=pruned /app /app
USER node
CMD ["node", "apps/api/dist/main.js"]

FROM node:24-slim AS web
WORKDIR /app/apps/web
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --from=pruned /app /app
COPY --from=webbuild --chown=node:node /app/apps/web/.next ./.next
USER node
CMD ["npx", "next", "start", "-p", "3000"]
