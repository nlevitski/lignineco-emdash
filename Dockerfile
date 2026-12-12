FROM node:24.18.0-bookworm-slim AS base
WORKDIR /app
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable && corepack prepare pnpm@10.15.1 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
FROM base AS build
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build
FROM base AS production-deps
RUN pnpm install --prod --frozen-lockfile
FROM production-deps AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4321
COPY --from=build /app/dist ./dist
COPY scripts/emdash-smtp.mjs ./scripts/emdash-smtp.mjs
RUN mkdir data uploads && chown node:node data uploads
USER node
EXPOSE 4321
CMD ["node","--import","./scripts/emdash-smtp.mjs","dist/server/entry.mjs"]
