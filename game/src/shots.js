// Screenshot scenes (?shot=cover|gate|return|end): each poses a real game
// state — generated pass, real foes, real intents — then plays a turn or
// two through act() so the frame is exactly what a player would face.
import { createGame, act, planIntents, completeQuest, say } from './engine.js';
import { idx } from './worldgen.js';

function place(state, region, x, y, gear, hp) {
  state.region = region;
  state.player.x = x;
  state.player.y = y;
  state.player.gear = gear.slice();
  if (hp) state.player.hp = hp;
  const grid = state.regions[region].grid;
  for (let dy = -2; dy <= 2; dy += 1) {
    for (let dx = -3; dx <= 4; dx += 1) {
      const ch = grid[idx(x + dx, y + dy)];
      if (ch === '#' || ch === 'T' || ch === 'O') grid[idx(x + dx, y + dy)] = dx === 3 ? '%' : '.';
    }
  }
}

function foe(state, kind, x, y, hp) {
  const region = state.regions[state.region];
  let found = region.foes.find((f) => f.kind === kind && f.alive && !f.staged);
  if (!found) {
    found = { kind, x, y, region: state.region, hp: 6, maxHp: 6, dmg: 3,
      intent: null, stunned: 0, distracted: 0, alerted: true, alive: true };
    region.foes.push(found);
  }
  found.staged = true;
  found.kind = kind; found.x = x; found.y = y; found.alive = true;
  found.stunned = 0; found.distracted = 0;
  if (hp) { found.hp = hp; found.maxHp = Math.max(found.maxHp, hp); }
  region.grid[idx(x, y)] = kind === 'goat' ? '%' : '.';
  return found;
}

export function stageShot(name, seed) {
  const state = createGame(seed);
  if (name === 'gate') {
    // Region 5: lantern gate ahead, pack full, wraith declaring FREEZE.
    place(state, 4, 31, state.regions[4].exitY, ['rope', 'crampons', 'cloak', 'axe'], 17);
    state.regions[4].items.push({ kind: 'gear', gear: 'lantern', x: 29, y: state.player.y + 2, glyph: 'L' });
    foe(state, 'wraith', 34, state.player.y - 2);
    foe(state, 'wolf', 28, state.player.y);
    state.regions[4].foes = state.regions[4].foes.filter((f) => f.staged);
    say(state, 'White dark ~ ahead: take the lantern (drop a piece) or crawl blind past the wraith.');
    planIntents(state);
    return state;
  }
  if (name === 'return') {
    // Quest done at the shrine; the pass home is avalanche, flood and teeth.
    place(state, 8, 40, state.regions[8].exitY, ['rope', 'crampons', 'cloak', 'bell'], 14);
    completeQuest(state);
    state.region = 5;
    state.player.x = 22;
    state.player.y = state.regions[5].exitY < 11 ? 20 : 2;
    foe(state, 'wolf', 25, state.player.y);
    foe(state, 'wraith', 19, state.player.y + (state.player.y < 11 ? 3 : -3));
    state.regions[5].foes = state.regions[5].foes.filter((f) => f.staged);
    say(state, 'Return leg: avalanche buried the old path, meltwater floods the low ground, fresh foes hunt the crack.');
    act(state, 'wait');
    return state;
  }
  if (name === 'end') {
    place(state, 8, 40, state.regions[8].exitY, ['rope', 'crampons', 'cloak', 'bell'], 11);
    completeQuest(state);
    state.region = 0;
    state.player.x = 1;
    state.player.y = state.regions[0].entranceY;
    state.turn = 412; state.felled = 17;
    act(state, 'W'); // step home through < : victory, outcome reported
    return state;
  }
  // Cover: an ordinary encounter in region 4 with three declared intents
  // and a full panel of priced choices. This is the game in one frame.
  const y = state.regions[3].entranceY;
  place(state, 3, 20, y, ['rope', 'crampons', 'cloak'], 19);
  state.player.rations = 2; state.player.stones = 3;
  foe(state, 'wolf', 23, y);          // aligned: LUNGE line through the player
  foe(state, 'goat', 20, y - 5);      // same column: RAM line
  foe(state, 'raven', 17, y + 2);     // STEAL
  // Clear the ram column so the declared line is honestly readable.
  const grid = state.regions[3].grid;
  for (let cy = y - 5; cy <= y; cy += 1) grid[idx(20, cy)] = cy === y ? '.' : '%';
  state.regions[3].foes = state.regions[3].foes.filter((f) => f.staged);
  say(state, 'Ordinary encounter: wolf lunges west line, goat rams south line, raven wants a ration. Price it.');
  planIntents(state);
  return state;
}
