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
