# V13 release decision draft — 2026-12-14
Status: research evidence consolidated; commercial/production HOLD. This draft does not supersede V12.1 or authorize product construction, a reduced version set, domain purchase, ads, or changed performance targets.

## Verified technical basis
- Pinned Seedcraft commit d32ae4aa06371d2c1bd91e6566aa365c6e734144. Isolated generation with structures, version-specific data, 26.4 emerald biome clamp.
- 12,000 target chunks across 3 versions in E16; E19 4,000 target-chunk 26.4 regression; E21 1,000 additional mountain chunks and 250 Nether controls. Pooled 63 block/version precision/recall targets pass after clamp, but individual regional failures remain; no universal exactness claim.
- Six known iron/copper region/version cases match official observed rule returns intersected with final state, 11,094 reference observations, no FP/FN. Observed connected segments are not whole-vein identities.
- 48 full 25-chunk progressive browser queries exact versus serial coordinate reference; 3 cancellations/restarts. 100 further 9-chunk queries exact across all three versions/two dimensions, 20 profile initializations or switches, 80 reused sessions, 4 invalid inputs rejected and recovery passed. Terrain cache peak 11,067,392 bytes; not total process memory.

## E06 decision
- Keep 25-chunk reference and full scope unless explicitly revised. 1.21.11 initial 25-chunk scan remains above 3 s. Progressive output and caching improve interactive use but do not pass full cold query gate.
- Modern 26.3/26.4 new worker warm-data 30 repeats/dimension experiment is underway: {"id":49233066039,"name":"E29 modern 25-chunk browser P95","status":"in_progress","conclusion":null}. First-query timing separate; no 30 cold-network runs, no physical mobile test. Need physical iOS Safari/Android Chrome and representative desktop memory/performance measurements. Do not extrapolate from CI throttling.
- Proposed candidate decision if legacy remains slow: evaluate modern-only supported set against actual search demand and user approval; alternatively retain legacy with explicitly approved latency disclosure. No silent removal or threshold relaxation.

## E07 decision
- Original V12.1 requires lawful, low-friction, no default runtime third-party network dependency. Observed original-data inventory ~1.56–1.79 MB per version over four tested regions, not complete closure; 40 missing legacy paths not individually classified.
- Official EULA https://www.minecraft.net/en-us/eula and Usage Guidelines https://www.minecraft.net/en-us/usage-guidelines checked 2026-12-14. No blanket right to redistribute official game data or commercially exploit it. Independent MIT engine code does not grant that right. Permission or documented applicable basis remains necessary.
- Direct Mojang browser fetch technically works, but external runtime dependency and commercial usage assessment remain unresolved. Local import is only a possible research option, not approved default. No paid backend or redistributed assets.
- Market proof still missing per V12.1: page-level nonbrand organic demand, newer entrant evidence, actual monetization proof. Prior domain estimates not revenue. No automatic commercial GO based on engine success.

## E08
Retain original V12.1 A–D product modules and V11 route/keyword assignments pending user decision. Map, structure, formula actual-game tests and complete UI, SEO, privacy and production deployment not completed. No placeholder pages or fake version support. Next action is complete modern benchmark and decide commercial data basis and version scope, not rebuild already validated ore algorithms. Stop additional broad research if E07 cannot be satisfied economically.

## E30 measured update
Run 49233066039 complete: 124/124 coordinates exact, no fixture fallback, 30 warm-data fresh-worker samples/version/dimension. Compute P95/wall P95 ms: 26.3 OW 3467/3666, Nether 1370/1531; 26.4 OW 3726/3913, Nether 1419/1561. Modern OW both fail original 3s even before physical-device checks. Modern-only scope alone cannot fix E06. First OW wall 4437/4361ms; Nether first uses data cache. Evidence docs/evidence/modern-perf-49233066039.json. Targeted one-vs-two worker modern OW benchmark launched ({"id":49234270566,"name":"E30 modern dual-worker targeted P95","status":"in_progress","conclusion":null}), 30 paired iterations, identical range, strict ore parity. No performance gate relaxation or user scope change. Data decision updated: conditional permission for information sites not blanket game-data redistribution permission. E07 remains HOLD; see DATA-DELIVERY-DECISION.md. No formal business GO. Further research budget should be limited by E07 feasibility; no expansion of features until core delivery is resolved.
