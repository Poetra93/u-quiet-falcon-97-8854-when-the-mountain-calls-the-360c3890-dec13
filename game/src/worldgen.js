// Seeded generation of the nine-region pass. Every region is a legible
// ASCII map: a carved climbing path west-to-east, cover and hazard ground
// with tactical jobs, one gear gate near the east edge, and always an
// ungeared detour beside the gate so gear is a choice, never a lock-out.
import { W, H, REGIONS, GEAR, GATES, FOES, QUESTS } from './data.js';
import { makeRng } from './rng.js';

export const idx = (x, y) => y * W + x;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const SOLID = new Set(['#', 'T', 'O']);
export const isSolid = (ch) => SOLID.has(ch);

function blankRegion(rng, i) {
  const meta = REGIONS[i];
  const grid = new Array(W * H).fill('#');
  // Open ground first, so the map reads at a glance: altitude-flavoured
  // floor, then rock ribs and cover placed on it as readable obstacles.
  for (let y = 1; y < H - 1; y += 1) {
    for (let x = 1; x < W - 1; x += 1) {
      const edge = Math.min(y, H - 1 - y);
      grid[idx(x, y)] = rng.chance(0.55) ? meta.ground : '.';
      if (edge === 0 && rng.chance(0.45)) grid[idx(x, y)] = '#';
    }
  }
  for (let n = 0; n < 16; n += 1) { // rock ribs, two or three tiles long
    let x = rng.int(2, W - 4); let y = rng.int(1, H - 2);
    const len = rng.int(2, 4);
    for (let s = 0; s < len; s += 1) {
      grid[idx(x, y)] = '#';
      if (rng.chance(0.5)) x += 1; else y = Math.max(1, Math.min(H - 2, y + rng.pick([-1, 1])));
    }
  }
  for (let n = 0; n < 18; n += 1) { // cover: pines low down, boulders higher
    const x = rng.int(2, W - 3); const y = rng.int(1, H - 2);
    grid[idx(x, y)] = i < 3 && rng.chance(0.65) ? 'T' : 'O';
  }
  return grid;
}

function carvePath(rng, grid, yStart, yEnd) {
  // A two-wide winding climbing path; returns its tiles in order.
  const path = [];
  let y = yStart;
  for (let x = 0; x < W; x += 1) {
    const target = yStart + Math.round((yEnd - yStart) * (x / (W - 1)));
    const before = y;
    if (y < target && rng.chance(0.7)) y += 1;
    else if (y > target && rng.chance(0.7)) y -= 1;
    else if (rng.chance(0.22)) y += rng.pick([-1, 1]);
    y = Math.max(2, Math.min(H - 3, y));
    // Never jump more than one row per column, and carve the connector
    // column so the path is walkable four-ways, not only diagonally.
    if (Math.abs(y - before) > 1) y = before + Math.sign(y - before);
    for (let cy = Math.min(before, y); cy <= Math.max(before, y) + 1; cy += 1) {
      if (inBounds(x, cy)) grid[idx(x, cy)] = '.';
    }
    for (const dy of [0, 1]) {
      if (inBounds(x, y + dy)) { grid[idx(x, y + dy)] = '.'; path.push([x, y + dy]); }
    }
  }
  return path;
}

function carveRoom(rng, grid, cx, cy, r) {
  for (let y = cy - r; y <= cy + r; y += 1) {
    for (let x = cx - r; x <= cx + r; x += 1) {
      if (inBounds(x, y) && x > 0 && x < W - 1 && rng.chance(0.85)) grid[idx(x, y)] = '.';
    }
  }
}

function freeTile(rng, grid, taken, xLo, xHi) {
  for (let tries = 0; tries < 300; tries += 1) {
    const x = rng.int(xLo, xHi); const y = rng.int(1, H - 2);
    const ch = grid[idx(x, y)];
    if (!isSolid(ch) && ch !== '>' && ch !== '<' && !taken.has(idx(x, y))) return [x, y];
  }
  return [xLo, Math.floor(H / 2)];
}

function makeFoe(rng, kind, x, y, region) {
  const base = FOES[kind];
  return {
    kind, x, y, region, hp: base.hp + Math.floor(region / 3), maxHp: base.hp + Math.floor(region / 3),
    dmg: base.dmg, intent: null, stunned: 0, distracted: 0, alerted: false, alive: true,
  };
}

const FOE_TABLE = [
  ['wolf', 'marmot'], ['goat', 'wolf', 'raven'], ['goat', 'wolf', 'marmot'],
  ['wolf', 'raven', 'wraith'], ['wraith', 'wolf', 'goat'], ['raven', 'wraith', 'goat'],
  ['wraith', 'wolf', 'marmot'], ['wraith', 'goat', 'wolf'], ['wolf', 'wraith'],
];
// Which region first holds each piece of gear (always before its gate).
const GEAR_HOME = { rope: 1, crampons: 2, cloak: 3, lantern: 4, bell: 6, axe: 7 };

export function generatePass(seed) {
  const rng = makeRng(seed);
  const questKind = rng.pick(['relic', 'curse', 'beast']);
  const regions = [];
  let entranceY = Math.floor(H / 2);

  for (let i = 0; i < 9; i += 1) {
    const meta = REGIONS[i];
    const grid = blankRegion(rng, i);
    const exitY = Math.max(3, Math.min(H - 4, entranceY + rng.int(-5, 5)));
    const path = carvePath(rng, grid, entranceY, exitY);
    carveRoom(rng, grid, rng.int(8, 14), rng.int(4, H - 5), 2);
    carveRoom(rng, grid, rng.int(20, 28), rng.int(4, H - 5), 2);
    const taken = new Set();
    const region = {
      index: i, name: meta.name, alt: meta.alt, weather: meta.weather, note: meta.note,
      grid, foes: [], items: [], explored: new Set(), entranceY, exitY, changed: false,
    };

    // Gate band near the east edge, with a hazardous detour gap.
    if (meta.gate && i < 8) {
      const gate = GATES[meta.gate];
      const gx = 35;
      const detourY = exitY < H / 2 ? H - 4 : 3;
      for (let y = 1; y < H - 1; y += 1) {
        for (const x of [gx, gx + 1]) {
          if (Math.abs(y - detourY) <= 0) grid[idx(x, y)] = i % 2 ? '*' : '%';
          else if (grid[idx(x, y)] !== '#') grid[idx(x, y)] = gate.glyph;
          else grid[idx(x, y)] = gate.glyph;
        }
      }
      // Carve the detour approach and exit so it is always walkable:
      // a scree corridor along the far edge, joined to the path at both
      // ends by vertical connectors the player can actually find.
      for (let x = 24; x < W - 1; x += 1) {
        if (x !== gx && x !== gx + 1) grid[idx(x, detourY)] = x % 3 ? '%' : '.';
      }
      const joinWest = path.find(([px]) => px === 24)?.[1] ?? entranceY;
      for (let y = Math.min(joinWest, detourY); y <= Math.max(joinWest, detourY); y += 1) {
        grid[idx(24, y)] = y % 3 ? '%' : '.';
      }
      for (let y = Math.min(exitY, detourY); y <= Math.max(exitY, detourY); y += 1) {
        grid[idx(W - 3, y)] = y % 3 ? '%' : '.';
      }
      region.gate = { gear: meta.gate, glyph: gate.glyph, label: gate.label, detour: gate.detour, x: gx };
    }

    grid[idx(0, entranceY)] = '<';
    grid[idx(W - 1, exitY)] = i === 8 ? '#' : '>';
    if (i === 0) grid[idx(0, entranceY)] = '<'; // home exit: the way back out
    taken.add(idx(0, entranceY)); taken.add(idx(W - 1, exitY));

    // Camp and clue cairn: rest and truth, both on the legible path.
    if (i % 2 === 0) {
      const [cx, cy] = freeTile(rng, grid, taken, 6, 16);
      grid[idx(cx, cy)] = '+'; taken.add(idx(cx, cy));
    }
    if (i === 1) {
      const [cx, cy] = freeTile(rng, grid, taken, 4, 12);
      grid[idx(cx, cy)] = '!'; taken.add(idx(cx, cy));
      region.cairn = [cx, cy];
    }

    // Gear in a guarded alcove west of the gate it opens.
    for (const [gear, home] of Object.entries(GEAR_HOME)) {
      if (home !== i) continue;
      const [gx2, gy2] = freeTile(rng, grid, taken, 18, 30);
      region.items.push({ kind: 'gear', gear, x: gx2, y: gy2, glyph: GEAR[gear].glyph });
      taken.add(idx(gx2, gy2));
      const guard = makeFoe(rng, FOE_TABLE[i][0], Math.min(W - 3, gx2 + 2), gy2, i);
      if (!isSolid(grid[idx(guard.x, guard.y)])) region.foes.push(guard);
    }
    // Supplies: rations and throwing stones reward the side rooms.
    for (let n = 0; n < 2; n += 1) {
      const [x, y] = freeTile(rng, grid, taken, 5, 33);
      region.items.push({ kind: n ? 'stone' : 'ration', x, y, glyph: n ? 's' : 'f' });
      taken.add(idx(x, y));
    }
    // Ordinary foes, denser and harder with altitude.
    const foeCount = 2 + (i > 3 ? 1 : 0) + (rng.chance(0.5) ? 1 : 0);
    for (let n = region.foes.length; n < foeCount; n += 1) {
      const [x, y] = freeTile(rng, grid, taken, 14, 42);
      region.foes.push(makeFoe(rng, rng.pick(FOE_TABLE[i]), x, y, i));
      taken.add(idx(x, y));
    }
    region.path = path;
    regions.push(region);
    entranceY = exitY;
  }

  // The shrine: quest target at the top of region 9.
  const top = regions[8];
  const shrineX = W - 4; const shrineY = top.exitY;
  carveRoom(rng, top.grid, shrineX - 2, shrineY, 3);
  top.grid[idx(shrineX, shrineY)] = QUESTS[questKind].glyph === 'B' ? '.' : '&';
  top.shrine = [shrineX, shrineY];
  if (questKind === 'beast') top.foes.push(makeFoe(rng, 'beast', shrineX, shrineY, 8));

  const quest = {
    kind: questKind,
    title: QUESTS[questKind].title,
    thing: QUESTS[questKind].thing,
    doneText: QUESTS[questKind].done,
    done: false,
  };
  // The true clue: always accurate, always naming gear, gate and weakness.
  const weakness = questKind === 'beast'
    ? 'the beast breaks to a bell-ring or a baited charge into scree'
    : questKind === 'curse'
      ? 'only the chapel bell opens the seal without blood; it hangs in the Storm Gallery'
      : 'the reliquary is light, but the pass home will not be the pass you climbed';
  quest.clue = `Cairn truth: ${quest.thing} waits in region 9, the Summit Shrine. `
    + `Carry rope for chasms, crampons for icefalls; ${weakness}. `
    + 'Every foe shows its next move — believe the tell, price your step.';
  return { regions, quest };
}
