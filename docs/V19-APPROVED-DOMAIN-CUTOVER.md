# Approved domain cutover — 2026-12-15

Owner-confirmed purchased domain https://orefindertools.com and public contact contact@orefindertools.com. Product main bca2542b6997937830cfb7e29bb2dc204daa4f64. This is a read-only acceptance and actionable handoff, not an activation of indexing or monetization.

## Observed live results

GitHub Actions https://github.com/garrison2025/Ore-World-Explorer/actions/runs/49493762977 (2026-12-15 08:04 UTC), diagnostics f61e886aef9238d0e79781922d98aa1443174849, artifact 16856499590. Initial 49493132584 failed only due to an incorrect diagnostic module import, corrected on the diagnostics branch. Final check observed 24/24 public content routes HTTP 200 at apex, Cloudflare HTTPS working, HTTP apex 301 to HTTPS preserving path/query, latest Ore Finder and Ore Map and Diamond Finder titles deployed. Apex A/AAAA and three Cloudflare MX records resolve. MX does not prove the specific mailbox works. www A/AAAA absent (ENOTFOUND). Root pages.dev still 200, not a redirect. All content responses retain noindex,nofollow in HTML and header; robots.txt Disallow: /; sitemap.xml returns 404; unknown route returns 404/noindex. /404.html redirects 308 to /404 as Pages behavior. No canonical activation. The literal mailto check returned false on all four info pages despite main source additions; do not infer whether this is a stale deployment or Cloudflare email rewriting without further inspection. No actual mailbox send/receive test. No commercial release asserted.

## Cloudflare account actions

Use existing Cloudflare account, not another project or Worker. Create a Bulk Redirect List and activate a Bulk Redirect Rule referencing that list. Entries:
- www.orefindertools.com -> https://orefindertools.com
- ore-world-explorer.pages.dev -> https://orefindertools.com
Both 301, preserve query string = true, subpath matching = true, preserve path suffix = true. Include subdomains = false deliberately, to keep hashed and branch previews separate from the production site. Do not use a redirect wildcard affecting apex or other projects. Create www DNS record A, 192.0.2.1, Proxied, TTL Auto, only for this redirect target; do not change working apex or MX records. Official docs: https://developers.cloudflare.com/pages/how-to/www-redirect/ and https://developers.cloudflare.com/pages/how-to/redirect-to-custom-domain/. Confirm rule activation and HTTPS certificate for www; test root and a deep path with query. No dashboard credentials available in this chat; these account-level actions have not been performed.

## Production settings — planned, not activated

From site, Node 24: npm run seo:plan -- https://orefindertools.com. Existing validated generator produces 24 canonical URLs, sitemap, robots, host-specific headers and two redirect records. No files are installed by this command. Evidence artifact includes production-plan.json for the exact domain. Main preview settings remain noindex. Once owner explicitly approves release and applicable data-use basis, implement coordinated final metadata, publisher/contact notice, headers, robots and sitemap, verify the 24 live routes and both redirects, then submit GSC sitemap. No new pages, external services, paid license requirement or repeated engine work. Free public release and ad-funded operation are separate decisions. E62 remains controlling on no mandatory standalone license document, no payment or outbound permission request; actual lawful basis remains unconfirmed.

Next: resolve redirect configuration and release decision; check actual contact rendering during cutover rather than repeat the same domain probe. No ads or analytics added.
