# E66 Cloudflare Pages setup (research preview only)

Not deployed. The verified E63 site and E64 build script are integrated into main. Use main as the sole Pages deployment branch.
Use one Git-integrated Cloudflare Pages project. Do not create a Workers application, use SSR, add a database, or upload a ZIP. No user-side installation is needed.

| Setting | Value |
|---|---|
| Repository | garrison2025/Ore-World-Explorer |
| Project name | ore-world-explorer (suggested, subject to availability) |
| Production branch (technical Pages setting) | main |
| Framework preset | None |
| Root directory | site |
| Build command | npm run build |
| Build output directory | dist |
| Environment variable | NODE_VERSION=24 |

Use the existing Pages plan without purchasing services. Pages installs dependencies from site/package-lock.json automatically. Do not set SKIP_DEPENDENCY_INSTALL; remove it if previously configured. npm run build invokes the existing preparation script in dependency-ready mode and then npm run build:static (Astro), with no recursive build call. The legacy direct shell command remains available as a fallback, including npm ci. Build script reproduces the E63 static build steps with a temporary directory outside the published output and tracked npm lock. Only site/dist is deployed. The build audit requires noindex, no original archives, integrity-only pins, and preview headers. No ads, analytics, custom domain or production indexing enabled. Script newly prepared, Cloudflare environment not yet tested.
The Pages production-branch setting does NOT mean commercial launch approval. The base pages.dev and preview URLs are publicly reachable by default even with noindex; if private test is needed, configure Cloudflare Access on both the base hostname and preview hostnames before sharing. See https://developers.cloudflare.com/pages/configuration/preview-deployments/ and https://developers.cloudflare.com/pages/platform/known-issues/. Git integration: https://developers.cloudflare.com/pages/get-started/git-integration/.
Enable automatic build only for main; disable other preview branches to avoid duplicate builds. Historical one-off experiment workflows are retained on the research branch, not copied into main. No actual account configuration, deployment, billing change or rights clearance performed. Commercial data basis remains unconfirmed. Do not turn on indexing, bind a purchased domain or monetize solely on the basis of a successful preview build.
