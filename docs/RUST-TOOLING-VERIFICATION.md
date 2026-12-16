# Rust tooling verification

Verification of which structures in `Parsun-App` can move to Rust-based tools or runtimes, based on the current lockfile, build configuration, and container setup.

## Current state

| Concern | Current setup |
| --- | --- |
| Framework | Angular 21.2.15, CLI and build 21.2.13 |
| Language | TypeScript 5.9 strict |
| Build | `@angular/build:application` with esbuild 0.27.3 and Vite 7.3.2 |
| Package manager | Bun 1.3.3 in `packageManager`, `angular.json`, CI, and Dockerfiles |
| Tests | Vitest 3.2.6 with `@analogjs/vite-plugin-angular` 2.5.3 |
| Styling | Tailwind CSS 4.3 through `@tailwindcss/postcss` |
| Formatting | Prettier 3.6.2; no ESLint |
| Deployment | Static SPA served from a Node 22 Alpine image using `serve` |

Bun is already adopted across the repository. Bun is implemented in Zig with JavaScriptCore, not Rust, so there is no further Rust gain from the package manager.

Rust components already present in the dependency graph:

- `@tailwindcss/oxide` 4.3.0 and `lightningcss` 1.32.0 power Tailwind CSS 4.
- `oxc-parser` is used by `@analogjs/vite-plugin-angular`.
- `rolldown` 1.0.0-rc.4 is a dependency of `@angular/build` 21.2.13 and is used by the default chunk optimizer.

## Opportunities

### 1. Production container with a Rust static server

Replace the runner stage that installs Node, Bun, and the JavaScript `serve` package with `static-web-server`, a Rust binary with SPA fallback support. Use the official Bun Alpine image (`oven/bun:1.3.3-alpine`) for the builder stage instead of `node:22-alpine` plus a Bun install script.

Files: `Dockerfile`, `Dockerfile.dev`.

Expected impact: smaller and leaner production image, lower memory use, no Node or JavaScript server in production.

Risk: low. Configure SPA fallback for deep links and verify health checks and `PORT` handling.

### 2. Rolldown chunk optimization and Vite 8 readiness

Angular CLI 21.2 already depends on `rolldown` 1.0.0-rc.4 and uses it by default for chunk optimization. Confirm production builds use it (`NG_BUILD_CHUNKS_ROLLDOWN=false` disables it only when Rollup is installed).

The application bundler itself remains esbuild 0.27.3 and the dev server remains Vite 7.3.2, pinned by `@angular/build`. Vite 8 makes Rolldown the default bundler, but Angular CLI must adopt it first. Replacing Vite with `rolldown-vite` inside the Angular builder is not supported today.

Action: verify chunk optimization in production builds and track Angular CLI releases for Vite 8 and Rolldown adoption.

Risk: low.

### 3. Rust formatter and linter

Prettier can be replaced or complemented by Biome or Oxfmt for TypeScript, JSON, and CSS. Prettier currently has more mature formatting for Angular HTML templates, so a pilot with TypeScript-only coverage is safer than a full replacement. `oxlint` can be added as a fast TypeScript linter; the repository has no ESLint today, so this is additive.

Files: `package.json`, new formatter and linter configuration, CI workflow.

Note: CI does not run `format:check` today.

Risk: medium for template formatting, low for TypeScript files.

### 4. Scripts and CI that assume Node

- `perf:budget` runs `node scripts/check-bundle-size.mjs`; it can run with Bun.
- Deploy workflow installs Node 20 and `@railway/cli` with npm; Bun or a direct binary install can replace it.

Files: `package.json`, `.github/workflows/deploy.yml`.

Risk: low.

### 5. Container base image consistency

`Dockerfile.dev` uses `node:22-alpine` with a Bun install script and runs `./node_modules/.bin/ng`. Switching to `oven/bun:1.3.3-alpine` and `bunx ng serve` removes the Node dependency from development images.

Risk: low.

### 6. Desktop packaging (future)

`Parsun-App` is a web-only back office today. If a native desktop build becomes necessary, reuse the Tauri 2 setup already used by `Parsun-Portal-Web` (Rust shell + Angular build). No action is needed now.

## Not recommended

| Tool | Reason |
| --- | --- |
| Angular CLI and compiler | No alternative runtime; Angular tooling is Node/TypeScript |
| TypeScript | No Rust replacement supported by Angular |
| Vitest | Runs on Vite and integrates with Angular through Analog; Bun test does not cover Angular testing needs |
| Playwright | No mature Rust replacement for end-to-end browser testing |

## Related cleanup findings

1. `angular.json` defines the `test` target with `@angular/build:karma`, while scripts run Vitest through `@analogjs/vite-plugin-angular`. The Karma target is unused legacy configuration.
2. CI does not run `format:check`.

## Recommended order

1. Replace the production runner with `static-web-server` and use `oven/bun:1.3.3-alpine` in builder and dev images.
2. Verify Rolldown chunk optimization in production builds and track Angular CLI support for Vite 8.
3. Pilot Biome or Oxfmt and `oxlint`, then add format and lint checks to CI.
4. Remove the legacy Karma test target.
