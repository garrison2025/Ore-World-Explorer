# E64 Cloudflare Pages setup (research preview only)

Not deployed. The E63 source branch is the verified full site; main currently contains specifications and acceptance documentation, not the site.
Use one Git-integrated Cloudflare Pages project. Do not create a Workers application, use SSR, add a database, or upload a ZIP. No user-side installation is needed.

| Setting | Value |
|---|---|
| Repository | garrison2025/Ore-World-Explorer |
| Project name | ore-world-explorer (suggested, subject to availability) |
| Production branch (technical Pages setting) | research/emerald-biome-y-fix |
| Framework preset | None |
| Root directory | repository root (leave blank) |
| Build command | bash scripts/build-pages-preview.sh |
| Build output directory | site/dist |
| Environment variable | NODE_VERSION=24 |
| Environment variable | SKIP_DEPENDENCY_INSTALL=true |

Use the existing Pages plan without purchasing services. Build script reproduces the E63 static build steps with a temporary directory outside the published output and tracked npm lock. Only site/dist is deployed. The build audit requires noindex, no original archives, integrity-only pins, and preview headers. No ads, analytics, custom domain or production indexing enabled. Script newly prepared, Cloudflare environment not yet tested.
The Pages production-branch setting does NOT mean commercial launch approval. The base pages.dev and preview URLs are publicly reachable by default even with noindex; if private test is needed, configure Cloudflare Access on both the base hostname and preview hostnames before sharing. See https://developers.cloudflare.com/pages/configuration/preview-deployments/ and https://developers.cloudflare.com/pages/platform/known-issues/. Git integration: https://developers.cloudflare.com/pages/get-started/git-integration/.
Enable automatic build only for the selected site branch; disable other preview branches to avoid duplicate builds. No actual account configuration, deployment, billing change or rights clearance performed. Commercial data basis remains unconfirmed. Do not turn on indexing, bind a purchased domain or monetize solely on the basis of a successful preview build.
