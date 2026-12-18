# Rust tooling verification

Verification of which structures in `Parsun-App` can move to Rust-based tools or runtimes, based on the current lockfile, build configuration, and container setup.

## Current state

| Concern         | Current setup                                                                     |
| --------------- | --------------------------------------------------------------------------------- |
| Framework       | Angular 22.3.3, CLI and build 22.3.1                                              |
| Language        | TypeScript 6.0 strict                                                             |
| Build           | `@angular/build:application` with esbuild 0.28.2, Vite 8.3.8 and Rolldown 1.3.1   |
| Package manager | Bun 1.4.5 in `packageManager`, `angular.json`, CI, and Dockerfiles                |
| Tests           | Vitest 4.1.12 with `@analogjs/vite-plugin-angular` 3.2.0 on Vite 8.4.4 (Rolldown) |
| Styling         | Tailwind CSS 4.3 through `@tailwindcss/postcss`                                   |
| Formatting      | Oxfmt 0.83.0 for TS/JS/JSON + Prettier 3.6.2 for HTML/CSS/MD; `oxlint` linter     |
| Deployment      | Static SPA served by `static-web-server` (Rust) on Alpine; Bun Alpine build stage |

Bun is already adopted across the repository. Bun is implemented in Zig with JavaScriptCore, not Rust, so there is no further Rust gain from the package manager.

Rust components already present in the dependency graph:

- `@tailwindcss/oxide` 4.3.0 and `lightningcss` 1.32.0 power Tailwind CSS 4.
- `oxc-parser` is used by `@analogjs/vite-plugin-angular`.
- `rolldown` 1.3.1 is a dependency of `@angular/build` 22.3.1 and `@analogjs/vite-plugin-angular` 3.2.0; root Vite 8.4.4 also ships Rolldown.

## Opportunities

### 1. Production container with a Rust static server

Replace the runner stage that installs Node, Bun, and the JavaScript `serve` package with `static-web-server`, a Rust binary with SPA fallback support. Use the official Bun Alpine image (`oven/bun:1.4.5-alpine`) for the builder stage instead of `node:22-alpine` plus a Bun install script.

Files: `Dockerfile`, `Dockerfile.dev`.

Expected impact: smaller and leaner production image, lower memory use, no Node or JavaScript server in production.

Risk: low. Configure SPA fallback for deep links and verify health checks and `PORT` handling.

### 2. Rolldown chunk optimization and Vite 8 readiness

Angular CLI 22.3.1 now runs the application builder on esbuild 0.28.2 and Vite 8.3.8 with Rolldown 1.3.1. The chunk optimizer consolidates all modules statically reachable from the initial entry into `main` to avoid multi-level initial chunk waterfalls; budgets were adjusted for that layout (`main` raw warning 1.5 MB / error 1.75 MB, gzip largest chunk 350 KB).

The workspace root uses Vite 8.4.4 (Rolldown) with Vitest 4.1.12 and `@analogjs/vite-plugin-angular` 3.2.0.

Action: track Angular CLI patch releases for builder and Rolldown updates.

Risk: low.

### 3. Rust formatter and linter

Prettier can be replaced or complemented by Biome or Oxfmt for TypeScript, JSON, and CSS. Prettier currently has more mature formatting for Angular HTML templates, so a pilot with TypeScript-only coverage is safer than a full replacement. `oxlint` can be added as a fast TypeScript linter; the repository has no ESLint today, so this is additive.

Files: `package.json`, new formatter and linter configuration, CI workflow.

CI now runs `format:check` and `lint`.

Risk: medium for template formatting, low for TypeScript files.

### 4. Scripts and CI that assume Node

- `perf:budget` runs `node scripts/check-bundle-size.mjs`; it can run with Bun.
- Deploy workflow installs Node 20 and `@railway/cli` with npm; Bun or a direct binary install can replace it.

Files: `package.json`, `.github/workflows/deploy.yml`.

Risk: low.

### 5. Container base image consistency

`Dockerfile.dev` now uses `oven/bun:1.4.5-alpine` and `bunx ng serve`; all app images share the same Bun Alpine base.

Risk: low.

### 6. Desktop packaging (future)

`Parsun-App` is a web-only back office today. If a native desktop build becomes necessary, reuse the Tauri 2 setup already used by `Parsun-Portal-Web` (Rust shell + Angular build). No action is needed now.

## Not recommended

| Tool                     | Reason                                                                                                 |
| ------------------------ | ------------------------------------------------------------------------------------------------------ |
| Angular CLI and compiler | No alternative runtime; Angular tooling is Node/TypeScript                                             |
| TypeScript               | No Rust replacement supported by Angular                                                               |
| Vitest                   | Runs on Vite and integrates with Angular through Analog; Bun test does not cover Angular testing needs |
| Playwright               | No mature Rust replacement for end-to-end browser testing                                              |

## Related cleanup findings

1. The unused `test` target with `@angular/build:karma` was removed from `angular.json`; scripts run Vitest through `@analogjs/vite-plugin-angular`.
2. CI now runs `format:check` and `lint`.

## Applied changes

1. Production runner uses `joseluisq/static-web-server:2-alpine` with `SERVER_FALLBACK_PAGE` SPA fallback and `SERVER_HEALTH=true`; builder and all app images use `oven/bun:1.4.5-alpine`.
2. Angular 22.3.3 / CLI 22.3.1 runs the builder with Vite 8.3.8, esbuild 0.28.2 and Rolldown 1.3.1; workspace tests use Vite 8.4.4 with Vitest 4.1.12. Budgets and `perf:budget` were adjusted for the consolidated `main` chunk.
3. Oxfmt formats TS/JS/JSON (`.oxfmtrc.json`, ignores HTML/CSS/MD so Prettier handles templates and styles) and `oxlint` lints the repo. CI runs `format:check` and `lint`.
4. `perf:budget` runs with Bun; the deploy workflow installs the Railway CLI binary directly from `railway.com/install.sh` instead of Node 20 and npm.
5. `Dockerfile.dev`, `Dockerfile.test` and `Dockerfile.local` use `oven/bun:1.4.5-alpine`; dev runs `bunx ng serve`.
6. Angular 22 migration: TypeScript 6.0.3, PrimeNG 22.1.6 with `@angular/cdk`, `@primeuix/themes` aura-compat preset, lowercase PrimeNG selectors, template reference variables instead of `pTemplate`, `class` instead of host `styleClass`, and `@angular/platform-browser/testing` in test setup.
7. Desktop packaging (Tauri) remains out of scope for now.

## Recommended order

1. Replace the production runner with `static-web-server` and use `oven/bun:1.4.5-alpine` in builder and dev images.
2. Verify Rolldown chunk optimization in production builds and track Angular CLI support for Vite 8.
3. Pilot Biome or Oxfmt and `oxlint`, then add format and lint checks to CI.
4. Remove the legacy Karma test target.
