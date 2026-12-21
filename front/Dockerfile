# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS build
WORKDIR /web
ARG NPM_REGISTRY=https://registry.npmjs.org
ENV CI=true
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN npm install --global --registry="$NPM_REGISTRY" "$(node -p 'require("./package.json").packageManager')" \
    && pnpm install --frozen-lockfile --registry="$NPM_REGISTRY"
COPY . .
RUN pnpm test && pnpm build

FROM nginx:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /web/dist/ /usr/share/nginx/html/
EXPOSE 3000
