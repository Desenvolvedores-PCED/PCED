# Imagem de produção do site Next.js (saída "standalone"). Usada pelo docker-compose.prod.yml.
#
#   docker build --build-arg BACKEND_URL=http://backend:8000 \
#                --build-arg SITE_URL=https://exemplo.br -t pced-frontend frontend/
#
# BACKEND_URL e SITE_URL são lidos no build (rewrites de /api, sitemap e robots ficam
# gravados nele) e de novo em tempo de execução.

FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-alpine AS build
WORKDIR /app
ARG BACKEND_URL=http://backend:8000
ARG SITE_URL=http://localhost:3000
ENV BACKEND_URL=$BACKEND_URL \
    SITE_URL=$SITE_URL \
    NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
USER node
EXPOSE 3000
CMD ["node", "server.js"]
