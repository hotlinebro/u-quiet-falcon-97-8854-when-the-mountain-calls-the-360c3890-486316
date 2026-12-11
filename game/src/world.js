// The pass: nine connected regions in a 3x3 grid. Each seed picks one quest,
// a true clue, gear that gates the danger, and how the pass changes behind you.
import { makeRng } from './rng.js';

export const W = 40, H = 19;
export const REGION_NAMES = [
  'Trailhead Pines', 'Goat Ledge', 'Frozen Tarn',
  'Wind Galleries', 'The Saddle', 'Old Shrine Steps',
  'Icefall Mouth', 'Beast Hollow', 'Summit Cairn',
];
export const QUESTS = [
  { kind: 'relic', title: 'RECOVER THE RELIC', goal: 'the Sun Relic (*)', verb: 'Take the Sun Relic, then return to the Trailhead.' },
  { kind: 'curse', title: 'BREAK THE CURSE', goal: 'the Curse Stone (O)', verb: 'Shatter the Curse Stone with the ward, then return.' },
  { kind: 'beast', title: 'DRIVE OUT THE BEAST', goal: 'the Hollow Beast (B)', verb: 'Drive out the Hollow Beast, then return alive.' },
];
export const GEAR = [
  { id: 'crampons', glyph: 'c', name: 'crampons', opens: 'ice sheets (~) you would slide on' },
  { id: 'torch', glyph: 't', name: 'pine torch', opens: 'dark galleries and scares wolves' },
  { id: 'rope', glyph: 'r', name: 'climbing rope', opens: 'chasms (x) across the path' },
  { id: 'ward', glyph: 'w', name: 'ash ward', opens: 'the curse stone and cursed ground' },
];

export function buildWorld(seed) {
  const rng = makeRng(seed);
  const quest = QUESTS[seed % 3];
  const goalRegion = 6 + rng.int(3);           // far row: 7, 8 or 9
  const gearRegions = [1, 3, 4, 5];           // gear is found before the danger
  const regions = [];
  for (let r = 0; r < 9; r++) regions.push(buildRegion(rng, r, quest, goalRegion));
  // place gear, one piece per chosen region, away from the doors
  GEAR.forEach((g, i) => {
    const reg = regions[gearRegions[i]];
    const spot = freeSpot(rng, reg);
    reg.items.push({ ...g, x: spot.x, y: spot.y });
  });
  const clueRegion = REGION_NAMES[goalRegion];
  const clue = quest.kind === 'relic'
    ? `A cairn note, true as stone: "The relic glints in ${clueRegion}. Ice guards it; iron teeth (crampons) walk on ice."`
    : quest.kind === 'curse'
      ? `A shrine rubbing, true as stone: "The curse sleeps in ${clueRegion}. Only an ash ward lets hands touch it."`
      : `Old claw marks, true as stone: "The beast dens in ${clueRegion}. It fears fire; it hunts the smell of food."`;
  return { seed, quest, goalRegion, regions, clue, changed: false };
}

function buildRegion(rng, r, quest, goalRegion) {
  const tiles = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      let t = '.';
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) t = '#';
      else if (rng.chance(0.055)) t = '#';                       // rock
      else if (rng.chance(0.045)) t = '^';                       // pine / crag
      else if (r >= 6 && rng.chance(0.05)) t = '~';              // ice sheet
      else if ((r === 3 || r === 5) && rng.chance(0.035)) t = 'x'; // chasm
      row.push(t);
    }
    tiles.push(row);
  }
  // doors to neighbours (3x3 grid), carved clear
  const doors = [];
  const col = r % 3, rowI = Math.floor(r / 3);
  const carve = (x, y, to, label) => { tiles[y][x] = '+'; doors.push({ x, y, to, label }); };
  if (col < 2) carve(W - 1, 9, r + 1, 'east');
  if (col > 0) carve(0, 9, r - 1, 'west');
  if (rowI < 2) carve(20, H - 1, r + 3, 'south');
  if (rowI > 0) carve(20, 0, r - 3, 'north');
  for (const d of doors) { // clear the tile inside each door
    const ix = d.x === 0 ? 1 : d.x === W - 1 ? W - 2 : d.x;
    const iy = d.y === 0 ? 1 : d.y === H - 1 ? H - 2 : d.y;
    tiles[iy][ix] = '.';
  }
  const reg = { index: r, name: REGION_NAMES[r], tiles, doors, items: [], foes: [], visited: false };
  // ordinary encounters: wolves and a goat-thief, more the deeper you go
  const foeCount = r === 0 ? 0 : 1 + rng.int(2) + (r >= 6 ? 1 : 0);
  for (let i = 0; i < foeCount; i++) {
    const s = freeSpot(rng, reg);
    reg.foes.push({ kind: rng.chance(0.7) ? 'wolf' : 'thief', glyph: 'g', x: s.x, y: s.y, hp: 3, state: 'prowl' });
  }
  if (r === goalRegion) {
    const s = { x: 20, y: 5 };
    tiles[s.y][s.x] = '.';
    if (quest.kind === 'relic') reg.items.push({ id: 'relic', glyph: '*', name: 'Sun Relic', x: s.x, y: s.y });
    if (quest.kind === 'curse') reg.items.push({ id: 'curse', glyph: 'O', name: 'Curse Stone', x: s.x, y: s.y });
    if (quest.kind === 'beast') reg.foes.push({ kind: 'beast', glyph: 'B', x: s.x, y: s.y, hp: 9, state: 'prowl' });
  }
  if (r === 0) reg.items.push({ id: 'ration', glyph: '%', name: 'ration', x: 8, y: 14 });
  return reg;
}

export function freeSpot(rng, reg) {
  for (let tries = 0; tries < 300; tries++) {
    const x = rng.range(2, W - 3), y = rng.range(2, H - 3);
    if (reg.tiles[y][x] === '.' && !reg.items.some((i) => i.x === x && i.y === y)
      && !reg.foes.some((f) => f.x === x && f.y === y)) return { x, y };
  }
  return { x: 3, y: 3 };
}

// After the quest object is settled, the pass changes behind you: an avalanche
// seals the Saddle's east door, meltwater floods a gallery, and a goat track
// (a new shortcut) opens where the ice cracked.
export function changePass(world) {
  world.changed = true;
  const saddle = world.regions[4];
  for (let y = 6; y <= 12; y++) for (let x = 34; x < W - 1; x++) saddle.tiles[y][x] = '#';
  saddle.tiles[9][W - 1] = '#';
  saddle.doors = saddle.doors.filter((d) => d.label !== 'east');
  const galleries = world.regions[3];
  for (let y = 3; y <= 6; y++) for (let x = 8; x <= 18; x++) if (galleries.tiles[y][x] === '.') galleries.tiles[y][x] = '~';
  const icefall = world.regions[6];
  for (let y = 2; y < H - 2; y++) icefall.tiles[y][12] = '.';   // cracked goat track
  return 'An avalanche seals the Saddle east door. Meltwater floods the Wind Galleries. A goat track cracks open in the Icefall.';
}
