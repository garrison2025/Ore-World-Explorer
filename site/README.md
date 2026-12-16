# Ore Finder Tools static site

Astro and TypeScript power a shared browser workbench. The production site has 18 tools and 24 public pages for Minecraft Java 1.21.11, 26.3 and 26.4. It offers ore prediction, a bounded live viewport, fixed-Y regional samples, wide structure/biome search, local projects and formula-only slime tools. Data-backed tools use cache-first mode after an explicit search; local JAR and cache-only modes remain available. No game archive is downloaded on page open. Cloudflare Web Analytics measures visits and page performance as described in the [Privacy notice](https://orefindertools.com/privacy/). No accounts, ads, Bedrock support or unsupported routes are included.

## Deployment

Production: https://orefindertools.com/. The old Pages hostname redirects to this domain. Production HTML pages use apex canonicals and allow indexing; the [XML sitemap](https://orefindertools.com/sitemap.xml) lists public pages. Search Console submission remains a separate step after project acceptance. Do not enable ads or claim approval for commercial data use.

## Build

From this directory, run `npm ci`, then `npm run build`. The tracked lock and build script obtain pinned upstream source and temporary game data for integrity manifests. Generated assets and original game archives are not committed. `npm run build:static` is the internal Astro-only step after preparation. Cloudflare Pages uses `main`, root `site`, build `npm run build`, output `dist`, and `NODE_VERSION=24`; see [CLOUDFLARE-PAGES.md](CLOUDFLARE-PAGES.md).

Historical V14.4 route/version and V14.5 browser evidence is recorded in GitHub Actions [49434054492](https://github.com/garrison2025/Ore-World-Explorer/actions/runs/49434054492) and [49436430333](https://github.com/garrison2025/Ore-World-Explorer/actions/runs/49436430333). That evidence is not a physical-device certification. Use targeted regression tests for maintenance changes and repeat the relevant official reference cases when engine behavior changes.
