FROM oven/bun:1.4.5-alpine AS builder

WORKDIR /app

RUN apk add --no-cache git wget unzip bash curl

COPY package.json bunfig.toml bun.lock ./

RUN bun install --frozen-lockfile

COPY . .

RUN bun run build

FROM joseluisq/static-web-server:2-alpine AS runner

WORKDIR /home/sws

COPY --from=builder --chown=sws:sws /app/dist/parsun-app/browser ./public

EXPOSE 8080

ENV SERVER_ROOT=/home/sws/public
ENV SERVER_FALLBACK_PAGE=/home/sws/public/index.html
ENV SERVER_HEALTH=true
ENV PORT=8080

CMD ["sh", "-c", "exec static-web-server --port \"${PORT:-8080}\""]
