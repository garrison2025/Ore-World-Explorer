export interface Editorial {title:string;description:string;heading:string;workflow:string;meaning:string;question:string;answer:string;related:string[]}
export const editorial:Record<string,Editorial>={
  "ore-finder": {
    "title": "Ore Finder and Ore Map by Seed for Minecraft (Java)",
    "description": "Use the ore finder and interactive ore map to predict nearby Minecraft Java mineral coordinates by seed. Filter minerals, compare clusters and track mined blocks.",
    "heading": "Mine by coordinates, not only by a recommended Y level.",
    "workflow": "Use the ore finder with a known Java seed: choose a mineral and dimension, then scan around your coordinates. Inspect the interactive ore map, filter by height and select a cluster or block. The ore locator and local ore tracker predict locations and mark mined blocks; they do not read your live game.",
    "meaning": "The ore map shows predicted mineral locations inside the completed scan, not a continuous world map or a live X-ray view. Clusters are face-connected observed blocks and may continue beyond the scan. Air adjacency is predicted from the final neighborhood, with unknown at uncomputed boundaries.",
    "question": "Does Ore Finder find iron, gold and emerald too?",
    "answer": "Yes. Select the mineral family in the results after a scan. Overworld and Nether minerals depend on the selected dimension.",
    "related": [
      "diamond-finder",
      "ancient-debris-finder",
      "seed-map"
    ]
  },
  "diamond-finder": {
    "title": "Diamond Finder by Seed for Minecraft Java",
    "description": "Use the diamond finder for Minecraft Java to predict diamond and deepslate diamond ore by seed. Inspect coordinates, height and clusters in a bounded scan.",
    "heading": "Plan a diamond mining trip from your current location.",
    "workflow": "Use the diamond finder with your existing Java Overworld seed and player coordinates. Run a scan, compare diamond clusters by horizontal or 3D distance, and select a block to inspect its exact predicted X, Y and Z. The height filters and cross-section help plan a mining route; the tool cannot verify that the block is still present in your save.",
    "meaning": "The height chart counts predicted blocks in this scan; the versioned placement guide describes generation origins, not a universal guaranteed best Y.",
    "question": "Can this finder locate diamonds in trial chamber loot?",
    "answer": "No. It predicts naturally generated diamond ore blocks, not chest or vault rewards.",
    "related": [
      "ore-finder",
      "trial-chamber-finder",
      "seed-map"
    ]
  },
  "ancient-debris-finder": {
    "title": "Ancient Debris Finder by Seed for Minecraft (Java)",
    "description": "Locate predicted ancient debris blocks in a bounded Java Nether scan. Compare coordinates, observed clusters and height before mining for netherite.",
    "heading": "Find the ore used to craft netherite.",
    "workflow": "Use your Nether coordinates, not the Overworld portal coordinates. Inspect ancient debris results and mark mined blocks locally.",
    "meaning": "Ancient debris is the naturally generated block. Netherite ingots, scraps in loot and safe tunneling routes are not predicted.",
    "question": "Is this a netherite finder?",
    "answer": "It locates predicted ancient debris, the ore processed into netherite scrap; it does not locate finished netherite items.",
    "related": [
      "ore-finder",
      "nether-fortress-finder",
      "bastion-finder"
    ]
  },
  "seed-map": {
    "title": "Seed Map Viewer for Minecraft (Java)",
    "description": "Explore sampled Java biomes and generated structure starts by seed, dimension and height, including an estimated Overworld surface mode. Pan a bounded live viewport or inspect regional samples up to a 16,384-block span.",
    "heading": "Explore an existing world seed.",
    "workflow": "Choose a dimension and biome Y, then run a scan. Enable Live viewport for drag and zoom updates. Use the structure or biome results to inspect nearby coordinates.",
    "meaning": "The colored map represents discrete biome samples at a fixed height or at the estimated base terrain surface in the Overworld. It does not show final decorated terrain or an unlimited world-scale overview.",
    "question": "Can this seed map discover an unknown or new seed?",
    "answer": "No. It requires a known signed 64-bit Java seed. It is a viewer, not a seed recovery or new-world search tool.",
    "related": [
      "biome-finder",
      "structure-finder",
      "ore-finder"
    ]
  },
  "biome-finder": {
    "title": "Biome Finder by Seed for Minecraft (Java)",
    "description": "Search sampled Java biomes at a selected Y or estimated Overworld surface and radius. Inspect matching coordinates on a detailed biome map.",
    "heading": "Find a biome at a selected height.",
    "workflow": "Choose the dimension and Y, type or select a suggested biome ID such as plains, and run Wider search. Use the numbered results to scan the nearby area or refine with a smaller radius.",
    "meaning": "The 128, 512, 2,048 and 8,192-block radius options use 8, 32, 128 and 512-block sample spacing. Small biomes may be missed; local detail is four-block sampling.",
    "question": "Is the first result always the nearest biome?",
    "answer": "No. It is a distance-ranked sampled match, not an exhaustive biome search or surface boundary guarantee.",
    "related": [
      "seed-map",
      "structure-finder",
      "ancient-city-finder"
    ]
  },
  "structure-finder": {
    "title": "Structure Finder by Seed for Minecraft (Java)",
    "description": "Search supported generated structure starts in Java worlds by seed and dimension. Inspect distance-ranked results and jump to a local map.",
    "heading": "Choose the type of structure you want to explore.",
    "workflow": "Select a structure family appropriate to the dimension and use Wider search. Inspect the numbered results and choose Scan here for the local map.",
    "meaning": "The search tests placement candidates and actual predicted starts. It is bounded by radius, candidate and generation budgets; markers are start-chunk centers.",
    "question": "Which structures can I search?",
    "answer": "The dedicated wider search supports eleven families, including villages, strongholds, ancient cities, Nether fortresses and End cities. Other observed structures may appear in a local scan but are not dedicated search targets.",
    "related": [
      "seed-map",
      "village-finder",
      "stronghold-finder",
      "nether-fortress-finder",
      "end-city-finder"
    ]
  },
  "village-finder": {
    "title": "Village Finder by Seed for Minecraft (Java)",
    "description": "Find predicted Java Overworld village starts and observed village variants. Search by seed, compare distances and open a local map.",
    "heading": "Locate a village in your existing Overworld.",
    "workflow": "Search from your current X and Z, then select a generated village start. The returned variant name describes the predicted registered structure.",
    "meaning": "The marker is a chunk center, not a particular house, villager or trading hall. Buildings can extend beyond that chunk.",
    "question": "Does this guarantee a specific village type?",
    "answer": "No. The result reports observed generated variants; it does not independently guarantee every variant or house layout.",
    "related": [
      "structure-finder",
      "biome-finder",
      "pillager-outpost-finder"
    ]
  },
  "nether-fortress-finder": {
    "title": "Nether Fortress Finder by Seed for Minecraft (Java)",
    "description": "Locate predicted Nether fortress start chunks for Java. Search from Nether coordinates and inspect distance-ranked results.",
    "heading": "Find a fortress before exploring the Nether.",
    "workflow": "Enter the Nether position and widen the search. The finder distinguishes fortress starts from bastion remnants.",
    "meaning": "The marker does not identify a blaze spawner, Nether wart room or a safe path through terrain.",
    "question": "Is a Nether fortress the same as an Overworld stronghold?",
    "answer": "No. They are different structures. Use Stronghold Finder for the Overworld structure that contains an End portal room.",
    "related": [
      "bastion-finder",
      "stronghold-finder",
      "ancient-debris-finder"
    ]
  },
  "bastion-finder": {
    "title": "Bastion Finder by Seed for Minecraft (Java)",
    "description": "Find predicted bastion remnant starts in the Java Nether. Compare coordinates and inspect the local biome map.",
    "heading": "Locate a bastion remnant in the Nether.",
    "workflow": "Use Nether coordinates and select a search radius. The overview shows matched bastion starts, not fortresses.",
    "meaning": "The result does not promise a treasure subtype, chest contents or a specific room.",
    "question": "Can this locate treasure bastions specifically?",
    "answer": "Not as a verified dedicated subtype search. It returns bastion remnant starts only.",
    "related": [
      "nether-fortress-finder",
      "ancient-debris-finder",
      "structure-finder"
    ]
  },
  "ancient-city-finder": {
    "title": "Ancient City Finder by Seed for Minecraft (Java)",
    "description": "Find predicted ancient city starts in a Java Overworld search. Inspect horizontal distances and the surrounding fixed-Y biome samples.",
    "heading": "Locate a predicted ancient city start.",
    "workflow": "Use your Overworld seed and coordinates; search a wider radius if no start appears locally. Change the biome Y for a detailed underground slice.",
    "meaning": "The start marker is horizontal; it does not report an entrance Y, chest contents or safe Warden avoidance route.",
    "question": "Can the finder tell me where to enter an ancient city?",
    "answer": "No. It returns a generated start-chunk center; investigate the surrounding underground area in game.",
    "related": [
      "biome-finder",
      "trial-chamber-finder",
      "structure-finder"
    ]
  },
  "trial-chamber-finder": {
    "title": "Trial Chamber Finder by Seed for Minecraft (Java)",
    "description": "Search predicted trial chamber starts in a supported Java Overworld. View coordinates and open a detailed local map.",
    "heading": "Find the start of a trial chamber.",
    "workflow": "Search from your current Overworld coordinates and use the numbered overview to inspect a result.",
    "meaning": "Trial chamber placement is predicted at the structure-start level; the tool does not expose vault, spawner or loot locations.",
    "question": "Does the finder predict trial chamber rewards?",
    "answer": "No. It predicts generated starts, not vault rewards or diamond loot.",
    "related": [
      "ancient-city-finder",
      "diamond-finder",
      "structure-finder"
    ]
  },
  "end-city-finder": {
    "title": "End City Finder by Seed for Minecraft (Java)",
    "description": "Find predicted End city starts for Java. Search from End coordinates and inspect local End biome samples.",
    "heading": "Search the outer End for city starts.",
    "workflow": "Enter the coordinates you are exploring in the End and select a wider radius. Inspect returned start chunks in the detailed local map.",
    "meaning": "A city marker does not prove an End ship is present or locate an elytra, gateway or exact entrance.",
    "question": "Can I use it as an End ship finder?",
    "answer": "No. Ship presence and coordinates are not independently verified by this tool.",
    "related": [
      "stronghold-finder",
      "seed-map",
      "structure-finder"
    ]
  },
  "stronghold-finder": {
    "title": "Stronghold Finder by Seed for Minecraft (Java)",
    "description": "Locate predicted Java Overworld stronghold starts from a known seed. Compare start-chunk coordinates within a bounded search.",
    "heading": "Locate the structure that contains the End portal.",
    "workflow": "Search from Overworld coordinates, using a wider radius for distant starts. The engine evaluates resolved ring positions and generated starts.",
    "meaning": "The start-chunk center is not the portal room or portal-frame position. You still need to explore the structure.",
    "question": "Does Stronghold Finder show the exact End portal?",
    "answer": "No. It helps find a stronghold containing the portal room, but not the room or exact frame coordinates.",
    "related": [
      "end-city-finder",
      "structure-finder",
      "seed-map"
    ]
  },
  "mineshaft-finder": {
    "title": "Mineshaft Finder by Seed for Minecraft (Java)",
    "description": "Search predicted abandoned mineshaft starts in Java Overworld regions. Inspect distance-ranked starts and nearby biome samples.",
    "heading": "Find a mineshaft start near your mining area.",
    "workflow": "Enter your current Overworld X and Z, then search. Mineshaft candidates can be dense, so the effective radius may be reduced to respect compute budgets.",
    "meaning": "The start chunk does not show the full corridor network, spawners or chest locations.",
    "question": "Why can the actual search radius be smaller than requested?",
    "answer": "Dense candidate grids may exceed the configured budget. The result reports the effective radius and stop reason.",
    "related": [
      "ore-finder",
      "diamond-finder",
      "structure-finder"
    ]
  },
  "pillager-outpost-finder": {
    "title": "Pillager Outpost Finder by Seed for Minecraft (Java)",
    "description": "Locate predicted Java Overworld pillager outpost starts. Search nearby candidates and view the detailed map.",
    "heading": "Find an outpost start for your exploration plan.",
    "workflow": "Search with your Overworld seed and position; inspect returned coordinates and nearby sampled biomes.",
    "meaning": "Placement checks include generation constraints; the marker is not a patrol, cage or chest location.",
    "question": "Does this show live pillager positions?",
    "answer": "No. It predicts generated structure starts, not entities or current world state.",
    "related": [
      "village-finder",
      "structure-finder",
      "seed-map"
    ]
  },
  "ruined-portal-finder": {
    "title": "Ruined Portal Finder by Seed for Minecraft (Java)",
    "description": "Search predicted ruined portal starts in Java. Overworld reference evidence is available; Nether variants remain experimental.",
    "heading": "Locate a ruined portal start.",
    "workflow": "Use Overworld coordinates for the reference-tested workflow. Nether variants are research-only; the End is not supported for portal search.",
    "meaning": "A start chunk is not the obsidian frame, chest location or a complete working portal.",
    "question": "Can this calculate where my linked Nether portal will appear?",
    "answer": "No. It predicts naturally generated ruined portal starts, not linked player-built portal destinations.",
    "related": [
      "nether-fortress-finder",
      "seed-map",
      "structure-finder"
    ]
  },
  "woodland-mansion-finder": {
    "title": "Woodland Mansion Finder by Seed for Minecraft (Java)",
    "description": "Find predicted Java woodland mansion starts with bounded radius search. Compare distances and inspect the detailed local map.",
    "heading": "Locate a rare mansion without scanning every chunk.",
    "workflow": "Use a wider radius for distant mansion candidates. The numbered map displays actual returned start positions, and Scan here opens local details.",
    "meaning": "Candidate placement and generated starts are checked within the available budget. No result does not rule out a mansion farther away.",
    "question": "Does a mansion marker identify an entrance or room?",
    "answer": "No. It is the center of the generated start chunk, not a room or entrance coordinate.",
    "related": [
      "structure-finder",
      "biome-finder",
      "village-finder"
    ]
  },
  "slime-chunk-finder": {
    "title": "Slime Chunk Finder for Minecraft (Java, Local)",
    "description": "Calculate Java Overworld slime chunk eligibility from seed and block coordinates. No game data import or download is required.",
    "heading": "Plan a slime farm using chunk coordinates.",
    "workflow": "Enter your Java seed, block X and Z, and choose a chunk search radius. Green cells are eligible slime chunks. Select a cell or a distance-ranked result to copy the center coordinates, move the search, or export the results as CSV.",
    "meaning": "The formula identifies eligible chunks only. Spawn height, difficulty, space and other conditions still apply.",
    "question": "Does a green chunk guarantee slimes will spawn?",
    "answer": "No. It identifies Java slime chunk eligibility, not active mobs or a spawning guarantee.",
    "related": [
      "seed-map",
      "ore-finder",
      "biome-finder"
    ]
  }
};
