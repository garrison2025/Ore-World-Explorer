# Cloudflare Pages: production and preview

The public production site is https://orefindertools.com/. The base Pages hostname https://ore-world-explorer.pages.dev/ redirects to the canonical domain. Do not confuse that hostname with branch or commit preview deployments.
Use one Git-integrated Cloudflare Pages project. Do not create a Workers application, use SSR, add a database, or upload a ZIP. No user-side installation is needed.

| Setting | Value |
|---|---|
| Repository | garrison2025/Ore-World-Explorer |
| Project name | ore-world-explorer (observed live hostname) |
| Production branch (technical Pages setting) | main |
| Framework preset | None |
| Root directory | site |
| Build command | npm run build |
| Build output directory | dist |
| Environment variable | NODE_VERSION=24 |

Use the existing Pages plan. Pages installs dependencies from `site/package-lock.json`; do not set `SKIP_DEPENDENCY_INSTALL`. The build command runs the tracked build script, which prepares and tests the preview first. Cloudflare Pages builds on `main` then publish the free public build only when `site/config/release-target.json` explicitly enables free publication and indexing with advertising off. Only `site/dist` is deployed.

Production HTML uses apex canonicals and allows indexing, and `robots.txt` points to the production sitemap. Non-main preview outputs remain noindex and do not publish a production sitemap; noindex is not access control. Use Cloudflare Access if a preview must be private. See [Pages preview deployments](https://developers.cloudflare.com/pages/configuration/preview-deployments/) and [Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/).

After deploying, verify the public hostname, redirects, sitemap, robots.txt, and canonical and indexing directives on representative routes. Crawlability does not prove Google has indexed a URL. No account settings, billing, advertising or commercial permissions are changed by this setup guide.
