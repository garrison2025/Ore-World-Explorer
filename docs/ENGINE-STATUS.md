# Engine status — 2026-12-14
Research only, V13 remains HOLD.
- Pinned upstream d32ae4aa06371d2c1bd91e6566aa365c6e734144; official 26.3 client SHA1 e877b6a07acd633fb3bb475002175cec036e7b87.
- E02 full non-rendering prediction: two seeds, 36 target chunks, structures disabled; 540 diamond blocks, 24 ancient debris. Actual Node times 1.612/1.349 seconds overworld, 0.419/0.437 Nether. https://github.com/garrison2025/Ore-World-Explorer/actions/runs/49201139572
- Chromium Worker: seed 0, 25 chunks per dimension, 664 diamond and 33 debris; coordinate parity with Node: zero differences. 1.677s / 0.648s generation including initialization, no cross-origin isolation. Direct Mojang delivery 715ms first request, 55ms cached. https://github.com/garrison2025/Ore-World-Explorer/actions/runs/49201309138/job/151359292631
- These are predictions only; no real-game precision measured. Single desktop runner, not P95/mobile performance. Default structures enabled and additional game versions untested.
- E03/E04 manual official reference workflow prepared; explicit owner EULA acceptance required. Commercial permission not established by direct data delivery or MIT. No game files committed. No deployment.
