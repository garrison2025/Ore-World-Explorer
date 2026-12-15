#!/usr/bin/env bash
# Static build; default preview, approved main Pages build promotes validated free release.
set -euo pipefail
cd "$(dirname "$0")/.."
export ORE_RELEASE_CANDIDATE=0
export UPSTREAM_SHA=d32ae4aa06371d2c1bd91e6566aa365c6e734144
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
# Match E63 verified build; temporary game archives are outside the output.
# Pages installs dependencies from site/package-lock.json first.
# Direct shell invocation remains a self-contained fallback.
if [[ "${1:-}" != "--deps-ready" ]]; then
  (cd site && npm ci --no-audit --no-fund)
fi
(cd site && npm run audit:keywords)
git init "$tmp/seedcraft"
git -C "$tmp/seedcraft" fetch --depth=1 https://github.com/mrdarrengriffin/seedcraft.git "$UPSTREAM_SHA"
git -C "$tmp/seedcraft" checkout --detach FETCH_HEAD
python3 engine-experiments/patch-ore264-biome.py "$tmp/seedcraft"
python3 engine-experiments/patch-vein-provenance.py "$tmp/seedcraft"
python3 engine-experiments/patch-selective-jar.py "$tmp/seedcraft"
mkdir -p "$tmp/pins"
for version in 1.21.11 26.3 26.4; do
  python3 research/fetch-game.py "$version" "$tmp/game-$version"
  python3 research/build-selective-data-pin.py "$tmp/game-$version" "$tmp/pins/$version.json"
done
node site/scripts/prepare-assets.mjs "$tmp/seedcraft" "$tmp/pins"
rm -rf -- site/dist
(cd site && npm run build:static && npm run audit:build && node tests/intent-seo-audit.mjs && node tests/release-seo-audit.mjs)
if [[ "${CF_PAGES:-}" == "1" && "${CF_PAGES_BRANCH:-}" == "main" ]] && (cd site && node -e 'const c=require("./config/release-target.json");process.exit(c.releaseMode==="free-public"&&c.indexingApproved===true&&c.advertisingApproved===false?0:1)'); then
  (cd site && npm run build:release-candidate -- --publish-prepared)
  echo "Approved free public output ready: site/dist (no ads)"
else
  echo "Static preview build ready: site/dist (noindex, no ads, no original game files)"
fi

