# V13 final release checklist — 2026-12-15
Decision: feature freeze confirmed, research candidate preserved at 07837228b58c998ea0ac41406beb96c8299705a8. Commercial and production HOLD. No new launch gates beyond original V12.1; separate evidence from unresolved owner decisions.

## Closed research acceptance
- E51 54/54 route/version workflows; selected 33/33 reference starts, 9/9 full ore source parity pairs, three pinned CDN/cache source tests.
- E52 regional sample/zoom/drill-down browser acceptance.
- E53 18/18 share-link roundtrips and 63 official reference metric rows.
- E54 24 static pages, 18 tool desktop/mobile viewport tests, actual selected before/after screenshot review.
- Keep 18 tools; no unsupported version/Bedrock/loot/seed recovery claims. Precision/recall pooled metrics and known local failures disclosed.
- No public indexing/ads/deployment, original game bytes not served.

## Open decisions and practical next actions
1. E07 data source: commercial use basis for browser-only official ranges/cache or independently authored/licensed data; explicitly approve any departure from default no runtime external network. Original default cannot be satisfied merely by technically passing direct source. Mojang Guidelines allow informational sites, limit game-data redistribution and commercial exploitation; no blanket requirement for written permission where another lawful basis applies. No external contact sent or paid legal service retained. If no low-friction lawful basis economically obtainable, stop standalone commercial launch as V12.1 states.
2. E07 market: original 10 commercial-intent rows 17,560 historical volume, two representative historical domains. Diamond Finder privacy policy discloses ads and $2.99 ad-free purchase (https://diamondfinder.io/privacy-policy); no actual receipts or page-level new entrant proof. Obtain US domain/page organic exports for orefinder.io, diamondfinder.io, minecrafttools.wiki (ore-finder and ore-vein-finder), seedlander.com (ore-finder); do not confuse current listings with actual traffic. No fabricated revenue or paid research purchase.
3. E06 real device test: use same pinned version/seed/region and 25-chunk workload, separately record cold-data and warm-cache 30 runs, full-result P50/P95, first result, cancel response, memory, browser/device/OS, exact result parity. Desktop and physical Android Chrome/iOS Safari required for original proposed <=3s/<=10s thresholds. E29 modern warm-data desktop runner P95 3.666/3.913s, older 1.21.11 6.629–7.177s ten samples; do not label performance passed. No new benchmark simply to repeat prior CI. Original mobile map-first/collapsible results requirement not fully implemented; selected screenshot corrections are accepted as candidate layout, not full production UX signoff. If owner revises range or targets, record explicit decision with measured user-value tradeoff.
4. E08 production: only after E07 and performance decision: owner-approved publisher/contact, independent domain, lock and pin build dependencies, real production CSP/privacy/ads (protect local seeds/data), canonical/sitemap/index policy, main/www/pages.dev redirects, actual device and deployment acceptance. Complete in one public launch; no placeholder or paid backend. Keep preview noindex. No default third-party ad or data source change.

Current recommended action: halt additional feature engineering; resolve E07 before domain spend or repeated CI. If owner supplies new evidence or changes a constraint, resume narrowly. No background automation or assumed commercial approval.
