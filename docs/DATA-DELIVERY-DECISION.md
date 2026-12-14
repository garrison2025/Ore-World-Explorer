# Production data-delivery decision record (E20, 2026-12-14)

Status: OPEN — no production data distribution approved.

Official sources:
- https://www.minecraft.net/en-us/eula
- https://www.minecraft.net/en-us/usage-guidelines (All uses, Essential guidelines, Naming guidelines, Commercial use, Domain names and websites)

The guidelines prohibit redistribution of games or game files and restrict commercial exploitation of Mojang material. They permit information websites subject to conditions, not an unrestricted game-data distribution license. The project owner's acceptance of the EULA for temporary official server verification does not supply a right to commercially redistribute official assets.

## Proposed architecture
- Independent Ore & World Explorer name, visual design, original interface, and non-affiliation notice.
- Static code hosted on Cloudflare Pages; calculations remain in browser workers.
- Preserve the upstream code's license and third-party notices after reviewing actual files. Do not infer a game-data license from the engine code license.
- Do not commit or serve official game JARs, extracted vanilla data trees, structure NBT, textures, or raw game assets.
- Existing direct Mojang download is a demonstrated technical research path, not an established commercial permission. It depends on external availability and is not offline on first use.
- Evaluate user-supplied legitimate local game data and independently authored datasets as alternatives. A local import avoids website redistribution but does not by itself resolve all licensing questions or meet the frictionless default product goal.
- Do not quietly switch the product to an import-only flow or approve an external dependency. If commercial permission is unclear, obtain qualified legal review or written permission before release.

No paid runtime service, permission application, or external communication has been initiated. No legal advice or legal approval claimed.

## E30 decision review (2026-12-14)
Re-read original V12.1 sections 5, 8 (E06/E07), 9. The default delivery requirement is independently lawful redistributable minimal data, not merely a technically successful fetch. Official Usage Guidelines sections Essential guidelines, Commercial use/In general, Domain names and websites distinguish conditional permission for information sites and advertising from redistribution or commercial use of official game files. Independent brand is appropriate, but no automatic exemption for a monetized data-dependent tool. Official guidelines state Mojang cannot advise on compliance of a specific project; formal partnership proposal is linked there, and legal review is suggested when unsure. No request or communication sent. Source: https://www.minecraft.net/en-us/usage-guidelines and https://www.minecraft.net/en-us/eula. Misode mcmeta public repository contains processed Minecraft-generated data; public availability or code license alone is not evidence that all underlying game content is redistributable. Source https://github.com/misode/mcmeta (public repository description). No independent dataset with documented sufficient rights located this round. Route A: independently authored or expressly licensed dataset, independently verified against the pinned engine and official reference, no runtime fetch. Route B: explicit permission for official minimal data or separately approved external delivery; user approval required for any deviation from V12.1. Route C: optional local user-owned data experiment only; not a default commercial solution, no automatic legal clearance. If A/B cannot meet zero-cost and low-friction requirements, HOLD or stop standalone commercial project under E07. Do not substitute a high-KD map site. No permission obtained.

## E32 validated competitor-inspired candidate
Seedcraft pinned jar.js exposes range ZIP extraction, cache lookup after manifest/metadata fetch, and local file import. Our research adapter pins official version/JAR SHA1 and independently derived per-entry SHA256 inventory; checks cache before any external requests, allows explicit official or legitimate matching local JAR, rejects absent cache in cache-only mode and mismatched local file. No game bytes committed. Run 49239365651 completed 3/3, 12/12 coordinate comparisons exact, zero external requests on local/cache query, four official requests on cold source per version. Static code served locally during external HTTP blocking; not full offline PWA. Broad data scope not minimum closure. No verified commercial redistribution permission; data provider is a research candidate, not authorization to change original default network constraint. Independent brand, own icons, no hosted original game files, documented applicable usage basis before commercial release. See docs/evidence/pinned-data-49239365651.json.

## E55 competitor-informed data route (2026-12-15)
Selected the existing Seedcraft-style official direct range/local copy/cache architecture as recommended near-term candidate, not authorized production default. Publicly documented independent algorithm/Cubiomes/WASM and commercial competitors do not establish underlying data rights; mcmeta is not a cleared shortcut. E27 actual observed dependency inventory and E51 technical evidence reconciled. Official EULA/Guidelines re-read; conditional information-site permission distinguished from commercial data use. Full review docs/E55-COMMERCIAL-DATA-ROUTE.md; narrowly scoped unsent permission/review brief docs/E55-PERMISSION-SCOPE.md. No external submission, new CI, paid service or feature expansion. Need applicable commercial basis and explicit owner choice on first-use third-party network exception; E06/E07/E08 still open. HOLD remains.
