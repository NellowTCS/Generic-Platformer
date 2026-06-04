// Level builder helpers
function empty(rows = 19, cols = 25) {
  return Array.from({ length: rows }, () => Array(cols).fill(0));
}

function set(m, r, c, tile) {
  if (r >= 0 && r < m.length && c >= 0 && c < m[0].length) m[r][c] = tile;
}

function fill(m, r1, c1, r2, c2, tile) {
  for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++)
    for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++)
      set(m, r, c, tile);
}

function border(m) {
  fill(m, 0, 0, 0, m[0].length - 1, 1);
  fill(m, m.length - 1, 0, m.length - 1, m[0].length - 1, 1);
  fill(m, 0, 0, m.length - 1, 0, 1);
  fill(m, 0, m[0].length - 1, m.length - 1, m[0].length - 1, 1);
}

function plat(m, row, colStart, colEnd) {
  fill(m, row, colStart, row, colEnd, 1);
}

// Level 1: First Steps
// Flat ground, one spike patch, a few coins. No jumping required.
function buildLevel1() {
  const m = empty(); border(m);
  set(m, 16, 1, 6);          // start
  set(m, 16, 23, 4);         // finish
  plat(m, 17, 1, 23);        // walkable ground
  fill(m, 16, 5, 16, 6, 2); // spikes
  set(m, 15, 10, 5);
  set(m, 15, 15, 5);
  set(m, 15, 20, 5);
  return m;
}

// Level 2: Spike Pit
// Spikes embedded in the ground row. Jump across safe gaps.
function buildLevel2() {
  const m = empty(); border(m);
  set(m, 16, 1, 6);          // start
  set(m, 16, 23, 4);         // finish
  plat(m, 17, 1, 6);
  set(m, 17, 7, 2);
  set(m, 17, 8, 2);
  plat(m, 17, 9, 14);
  set(m, 17, 15, 2);
  plat(m, 17, 16, 23);
  plat(m, 14, 3, 5);
  plat(m, 12, 11, 13);
  set(m, 13, 4, 5);
  set(m, 11, 12, 5);
  set(m, 15, 11, 5);
  set(m, 15, 18, 5);
  return m;
}

// Level 3: Lava Crossing
// Lava pool in the ground. Wall-jump up the right column.
function buildLevel3() {
  const m = empty(); border(m);
  set(m, 16, 1, 6);          // start
  set(m, 16, 23, 4);         // finish
  plat(m, 17, 1, 9);
  fill(m, 17, 10, 17, 12, 3); // lava in ground
  plat(m, 17, 13, 23);
  fill(m, 8, 19, 16, 19, 1);  // right wall column
  plat(m, 9, 17, 20);
  plat(m, 11, 11, 14);
  plat(m, 14, 6, 9);
  set(m, 8, 19, 5);
  set(m, 10, 13, 5);
  set(m, 13, 8, 5);
  set(m, 16, 15, 5);
  return m;
}

// Level 4: The Gauntlet
// Multi-layer hazards and tight platforms. Lava ground, spike platforms.
function buildLevel4() {
  const m = empty(); border(m);
  set(m, 16, 1, 6);          // start
  set(m, 14, 23, 4);         // finish on higher ground
  plat(m, 17, 1, 8);
  fill(m, 17, 9, 17, 18, 3); // lava ground
  plat(m, 17, 19, 23);
  fill(m, 10, 19, 16, 19, 1); // wall column
  plat(m, 15, 13, 17);
  plat(m, 12, 4, 7);
  plat(m, 10, 9, 11);
  plat(m, 10, 17, 20);
  fill(m, 16, 5, 16, 7, 2); // ground spikes
  fill(m, 14, 16, 14, 17, 2); // platform spikes
  set(m, 9, 10, 5);
  set(m, 9, 19, 5);
  set(m, 11, 6, 5);
  set(m, 14, 21, 5);
  set(m, 16, 3, 5);
  return m;
}

// Level 5: Coin Rush
// Lots of coins, tall climbing section, all skills needed.
function buildLevel5() {
  const m = empty(); border(m);
  set(m, 16, 1, 6);          // start
  set(m, 5, 23, 4);          // finish at top-right
  plat(m, 17, 1, 9);
  fill(m, 17, 10, 17, 19, 3); // lava ground
  plat(m, 17, 20, 23);
  fill(m, 6, 20, 16, 20, 1); // right wall column
  plat(m, 4, 20, 23);
  plat(m, 15, 11, 14);
  plat(m, 14, 4, 7);
  plat(m, 12, 9, 12);
  plat(m, 10, 7, 10);
  plat(m, 8, 11, 14);
  plat(m, 6, 14, 17);
  set(m, 12, 17, 1);
  set(m, 3, 23, 2);
  fill(m, 14, 13, 14, 14, 2);
  // Coins
  for (let c = 2; c <= 9; c++) set(m, 16, c, 5);
  set(m, 13, 6, 5);
  set(m, 11, 11, 5);
  set(m, 9, 9, 5);
  set(m, 7, 15, 5);
  set(m, 5, 22, 5);
  set(m, 3, 21, 5);
  return m;
}

// Level 6: The Spiral (25×30)
// Winding path with multiple tiers, hazards embedded in floors.
function buildLevel6() {
  const m = empty(25, 30); border(m);
  set(m, 22, 1, 6);            // start bottom-left
  set(m, 3, 28, 4);            // finish top-right
  // Ground with hazards
  plat(m, 23, 1, 5);
  set(m, 23, 6, 2);
  set(m, 23, 7, 2);
  set(m, 23, 8, 2);
  plat(m, 23, 9, 12);
  fill(m, 23, 13, 23, 16, 3); // lava in ground
  plat(m, 23, 17, 28);
  // Tier 1 → 2 ramp
  plat(m, 20, 6, 9);
  plat(m, 18, 11, 14);
  fill(m, 12, 13, 16, 13, 1); // wall column
  fill(m, 20, 9, 21, 9, 1);   // wall
  plat(m, 11, 17, 20);
  fill(m, 18, 20, 18, 22, 2); // spike wall
  // Tier 3 → 4
  plat(m, 8, 14, 17);
  plat(m, 6, 18, 22);
  fill(m, 14, 17, 16, 17, 1); // wall
  fill(m, 14, 20, 14, 22, 3); // lava channel
  plat(m, 4, 22, 28);
  // Coins along the spiral path
  for (let c = 3; c <= 5; c++) set(m, 21, c, 5);
  set(m, 19, 8, 5);
  set(m, 16, 11, 5);
  set(m, 14, 14, 5);
  set(m, 12, 18, 5);
  set(m, 9, 16, 5);
  set(m, 5, 24, 5);
  set(m, 5, 27, 5);
  return m;
}

// Level 7: Sky Bridge (30×20)
// Mostly vertical — precarious platforms over lava pools.
function buildLevel7() {
  const m = empty(30, 20); border(m);
  set(m, 27, 1, 6);            // start bottom-left
  set(m, 6, 17, 4);            // finish near top-right
  // Bottom ground with hazards
  plat(m, 28, 1, 5);
  set(m, 28, 6, 2);
  set(m, 28, 7, 2);
  set(m, 28, 8, 2);
  plat(m, 28, 9, 9);
  set(m, 28, 10, 3);
  set(m, 28, 11, 3);
  set(m, 28, 12, 3);
  plat(m, 28, 13, 18);
  // Ascending platforms
  plat(m, 25, 4, 7);
  plat(m, 23, 9, 12);
  plat(m, 21, 5, 8);
  plat(m, 19, 12, 16);
  plat(m, 17, 3, 6);
  plat(m, 15, 8, 11);
  plat(m, 13, 5, 9);
  plat(m, 11, 11, 15);
  plat(m, 9, 8, 11);
  plat(m, 7, 13, 17);
  // Wall columns
  fill(m, 12, 17, 28, 17, 1);
  fill(m, 8, 18, 16, 18, 1);
  fill(m, 4, 18, 8, 18, 1);
  // Hazards on platforms
  fill(m, 24, 6, 24, 7, 2);
  fill(m, 20, 7, 20, 8, 3);
  fill(m, 16, 4, 16, 5, 2);
  fill(m, 10, 10, 10, 11, 3);
  fill(m, 14, 7, 14, 8, 2);
  // Coins
  set(m, 26, 5, 5);
  set(m, 24, 6, 5);
  set(m, 22, 8, 5);
  set(m, 20, 6, 5);
  set(m, 18, 14, 5);
  set(m, 16, 5, 5);
  set(m, 14, 10, 5);
  set(m, 12, 7, 5);
  set(m, 10, 14, 5);
  set(m, 8, 10, 5);
  set(m, 6, 16, 5);
  return m;
}

// Level 8: Underground Caverns (25×35)
// Wide open level with branching paths, lots of coins to find.
function buildLevel8() {
  const m = empty(25, 35); border(m);
  set(m, 22, 1, 6);            // start bottom-left
  set(m, 5, 33, 4);            // finish top-right
  // Lower cavern floor with hazards
  plat(m, 23, 1, 9);
  fill(m, 23, 10, 23, 12, 3); // lava in ground
  plat(m, 23, 13, 21);
  fill(m, 23, 22, 23, 24, 2); // spikes in ground
  plat(m, 23, 25, 33);
  // Mid-left cavern
  plat(m, 19, 3, 8);
  plat(m, 17, 5, 10);
  plat(m, 15, 3, 7);
  fill(m, 16, 8, 18, 8, 1);   // wall
  // Mid-center
  plat(m, 18, 14, 18);
  plat(m, 16, 16, 21);
  plat(m, 14, 14, 19);
  fill(m, 15, 20, 18, 20, 1); // wall
  // Mid-right cavern
  plat(m, 20, 25, 29);
  plat(m, 18, 26, 31);
  plat(m, 16, 26, 28);
  fill(m, 17, 30, 19, 30, 1); // wall
  // Upper platforms
  plat(m, 12, 5, 9);
  plat(m, 10, 10, 14);
  plat(m, 8, 14, 18);
  plat(m, 10, 20, 24);
  plat(m, 8, 25, 29);
  plat(m, 6, 28, 33);
  plat(m, 4, 22, 26);
  plat(m, 3, 30, 33);
  // Upper walls
  fill(m, 9, 19, 12, 19, 1);
  fill(m, 7, 30, 9, 30, 1);
  fill(m, 4, 27, 6, 27, 1);
  // Hazards
  fill(m, 21, 15, 21, 17, 2);
  fill(m, 17, 28, 17, 29, 3);
  fill(m, 13, 6, 13, 8, 2);
  fill(m, 9, 16, 9, 17, 3);
  fill(m, 7, 26, 7, 27, 2);
  // Coins (many — cavern theme)
  for (let c = 2; c <= 8; c++) set(m, 21, c, 5);
  set(m, 18, 7, 5);
  set(m, 16, 6, 5);
  set(m, 17, 18, 5);
  set(m, 15, 17, 5);
  set(m, 19, 28, 5);
  for (let c = 27; c <= 31; c++) set(m, 17, c, 5);
  set(m, 11, 8, 5);
  set(m, 9, 13, 5);
  set(m, 7, 17, 5);
  set(m, 9, 23, 5);
  set(m, 7, 27, 5);
  set(m, 5, 31, 5);
  set(m, 3, 32, 5);
  return m;
}

// Level 9: The Tower (35×15)
// Narrow, brutal vertical climb. Tight wall-jump sections.
function buildLevel9() {
  const m = empty(35, 15); border(m);
  set(m, 32, 1, 6);
  // Ground with hazards
  plat(m, 33, 1, 4);
  set(m, 33, 5, 2);
  set(m, 33, 6, 2);
  set(m, 33, 7, 2);
  plat(m, 33, 8, 8);
  set(m, 33, 9, 3);
  set(m, 33, 10, 3);
  plat(m, 33, 11, 12);
  // Tower floors — staggered left/right, 2-row gaps
  plat(m, 31, 1, 4);
  plat(m, 29, 8, 12);
  plat(m, 27, 2, 5);
  plat(m, 25, 7, 12);
  plat(m, 23, 1, 4);
  plat(m, 21, 8, 12);
  plat(m, 19, 2, 5);
  plat(m, 17, 7, 12);
  plat(m, 15, 1, 4);
  plat(m, 13, 8, 12);
  plat(m, 11, 2, 5);
  plat(m, 9, 7, 12);
  plat(m, 7, 2, 5);
  plat(m, 5, 7, 12);
  plat(m, 3, 8, 12);
  set(m, 3, 12, 4); // finish AFTER plat so it's not overwritten
  fill(m, 8, 6, 31, 6, 1);
  fill(m, 8, 8, 31, 8, 1);
  fill(m, 24, 1, 31, 1, 1);
  fill(m, 24, 13, 31, 13, 1);
  // Side spikes on walls
  fill(m, 29, 6, 29, 7, 2);
  fill(m, 25, 8, 25, 9, 2);
  fill(m, 21, 6, 21, 7, 2);
  fill(m, 17, 8, 17, 9, 3);
  fill(m, 13, 6, 13, 7, 2);
  fill(m, 9, 8, 9, 9, 3);
  // Coins
  set(m, 31, 3, 5);
  set(m, 29, 10, 5);
  set(m, 27, 4, 5);
  set(m, 25, 10, 5);
  set(m, 23, 3, 5);
  set(m, 21, 10, 5);
  set(m, 19, 4, 5);
  set(m, 17, 10, 5);
  set(m, 15, 3, 5);
  set(m, 13, 10, 5);
  set(m, 11, 4, 5);
  set(m, 9, 10, 5);
  set(m, 7, 4, 5);
  set(m, 5, 10, 5);
  set(m, 3, 11, 5);
  return m;
}

export const BUILT_IN_LEVELS = [
  { name: "First Steps",       matrix: buildLevel1() },
  { name: "Spike Pit",         matrix: buildLevel2() },
  { name: "Lava Crossing",     matrix: buildLevel3() },
  { name: "The Gauntlet",      matrix: buildLevel4() },
  { name: "Coin Rush",         matrix: buildLevel5() },
  { name: "The Spiral",        matrix: buildLevel6() },
  { name: "Sky Bridge",        matrix: buildLevel7() },
  { name: "Underground Caverns",matrix: buildLevel8() },
  { name: "The Tower",         matrix: buildLevel9() },
];
