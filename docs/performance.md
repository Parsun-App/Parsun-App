# Performance

## Budgets

| Metric               | Budget  |
| -------------------- | ------- |
| Initial JS (gzip)    | 400 KB  |
| Total JS (gzip)      | 1400 KB |
| Largest chunk (gzip) | 220 KB  |

`bun run perf:budget` checks the production output in `dist/parsun-app/browser`. Override with `DIST_DIR`, `MAX_INITIAL_KB`, `MAX_TOTAL_KB` or `MAX_CHUNK_KB`.

## Local checks

```bash
bunx ng build --configuration production --stats-json
bun run perf:budget
```

Open the generated `stats.json` with `npx esbuild-visualizer --metadata stats.json` or `npx source-map-explorer` for a dependency breakdown.

## Lighthouse

```bash
bunx ng build --configuration production
bunx http-server dist/parsun-app/browser -p 4200
npx lighthouse http://localhost:4200 --view --preset=desktop
```

Compare LCP, INP, TBT and CLS before and after changes. Run once on desktop and once on mobile emulation.

## Applied optimizations

- Zoneless change detection, all components use `OnPush`.
- Translation results and locale formatters are memoized.
- Chart.js loads on idle through `@defer`; the dashboard paints before charts load.
- Lazy routes preload after 4 seconds of idle time.
- HTTP GET responses are deduplicated and cached for 8 seconds; mutations clear the cache.
- Long audit and pending-payment tables render bounded windows or pages.
- Non-critical global dialog hosts and the PDF viewer load on idle.
- Non-critical images are lazy loaded; static assets use `NgOptimizedImage` where possible.

## Next candidates

- Replace impure translation bindings with a pure signal-aware directive.
- Add server-side page size limits to every list endpoint.
- Serve brotli-compressed assets and set immutable cache headers at the CDN.
- Add Web Vitals reporting from production.
