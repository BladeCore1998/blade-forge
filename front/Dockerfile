# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS build
WORKDIR /web
ARG NPM_REGISTRY=https://registry.npmjs.org
ENV CI=true NEXT_TELEMETRY_DISABLED=1 STANDALONE=1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN npm install --global --registry="$NPM_REGISTRY" "$(node -p 'require("./package.json").packageManager')" \
    && pnpm install --frozen-lockfile --registry="$NPM_REGISTRY"
COPY . .
RUN pnpm test && pnpm build

FROM node:24-bookworm-slim
WORKDIR /web
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /web/.next/standalone ./
COPY --from=build --chown=node:node /web/.next/static ./.next/static
COPY --from=build --chown=node:node /web/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
