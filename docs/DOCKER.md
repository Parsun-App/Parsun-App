# Docker Guide

This guide covers the Docker images and Compose profiles used by the Parsun frontend.

## Overview

| File               | Purpose                                                                     | Base image                                                      |
| ------------------ | --------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `Dockerfile`       | Multi-stage production build served with `static-web-server` on port `8080` | `oven/bun:1.4.5-alpine`, `joseluisq/static-web-server:2-alpine` |
| `Dockerfile.dev`   | Dev server with hot reload and backend readiness wait                       | `oven/bun:1.4.5-alpine`                                         |
| `Dockerfile.test`  | Vitest runner                                                               | `oven/bun:1.4.5-alpine`                                         |
| `Dockerfile.local` | Lightweight local dev server                                                | `oven/bun:1.4.5-alpine`                                         |

All images use `bun install --frozen-lockfile`.

## Production image (`Dockerfile`)

Two stages:

1. **builder** — uses `oven/bun:1.4.5-alpine`, installs dependencies, copies the source, runs `bun run build`. Output: `dist/parsun-app/browser`.
2. **runner** — uses `joseluisq/static-web-server:2-alpine` (Rust binary, rootless `sws` user), copies the build output to `/home/sws/public`, enables the `/health` endpoint and SPA fallback to `index.html`, exposes `8080`, and runs:

```bash
static-web-server --port "${PORT:-8080}"
```

Configured through `SERVER_ROOT=/home/sws/public`, `SERVER_FALLBACK_PAGE=/home/sws/public/index.html`, `SERVER_HEALTH=true` and `PORT`.

Build and run:

```bash
docker build -t parsun-app:prod .

docker run --rm -p 8080:8080 \
  -e PORT=8080 \
  parsun-app:prod
```

The production build uses `src/environments/environment.prod.ts`. The API URL is compiled in; changing it requires rebuilding the image.

## Development image (`Dockerfile.dev`)

- Runs `ng serve --host 0.0.0.0 --poll 2000` on port `4200`.
- `wait-for-backend.sh` polls `${BACKEND_URL}/actuator/health` before starting.
- Intended for the `dev` Compose profile.

```bash
docker compose --profile dev up --build
```

Open `http://localhost:4200`.

## Test image (`Dockerfile.test`)

- Sets `NODE_ENV=test`.
- Adds a healthcheck (`bun --version`).
- Default command: `bun test:run`.

```bash
docker compose --profile test run --rm parsun-app-test
```

## Compose profiles

`docker-compose.yml` defines three services selected through `COMPOSE_PROFILES` (see `.env`):

| Profile | Service           | Port | Notes                                                        |
| ------- | ----------------- | ---- | ------------------------------------------------------------ |
| `dev`   | `parsun-app-dev`  | 4200 | Mounts the repository; waits for the backend health endpoint |
| `prod`  | `parsun-app-prod` | 4200 | Production image, no volume mounts                           |
| `test`  | `parsun-app-test` | —    | Runs the Vitest suite once                                   |

All services attach to the external network `parsun-api_parsun-network`, which must exist (normally created by the `parsun-api` Compose stack).

```bash
# Development
docker compose --profile dev up --build

# Production-like
docker compose --profile prod up --build

# Tests
docker compose --profile test up --build
```

## Backend connectivity

- Dev server proxies `/api` and `/ws` to `http://parsun-api-app:8080` through `proxy.conf.js`.
- The backend container must be reachable on `parsun-api_parsun-network`.
- If the backend runs on the host instead, change the proxy target to `http://host.docker.internal:8080` (Docker Desktop) or `http://localhost:8080` for a non-container dev server.

## Troubleshooting

| Symptom                              | Check                                                             |
| ------------------------------------ | ----------------------------------------------------------------- |
| `parsun-api-app` does not resolve    | Start the backend stack first; verify the external network name.  |
| Dev server starts but API calls fail | Check the `proxy.conf.js` target and that the backend is healthy. |
| Production container returns 404     | Confirm the build output exists at `dist/parsun-app/browser`.     |
| Port already in use                  | Change the host side of the Compose port mapping.                 |

---

[← Environment](ENVIRONMENT.md) | [Next: Deployment →](DEPLOYMENT.md)
