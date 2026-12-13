// Turn engine: keyboard turns, telegraphed foe intents, gear verbs and the
// changed pass home. Pure logic, no DOM: the browser renders it, the tests
// drive it headlessly, and the screenshot scenes stage it through act().
import { W, H, GEAR, GATES, FOES, PACK_LIMIT } from './data.js';
import { generatePass, idx, inBounds, isSolid } from './worldgen.js';
import { makeRng } from './rng.js';

export const DIRS = {
  N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0],
  NE: [1, -1], NW: [-1, -1], SE: [1, 1], SW: [-1, 1],
};
const dirName = (dx, dy) => Object.keys(DIRS).find((k) => DIRS[k][0] === dx && DIRS[k][1] === dy) || 'E';
const sign = (n) => (n > 0 ? 1 : n < 0 ? -1 : 0);
export const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export function createGame(seed) {
  const { regions, quest } = generatePass(seed);
  const state = {
    seed: String(seed), regions, quest, region: 0, turn: 0, phase: 'play',
    returning: false, changes: [], log: [], felled: 0, braced: false,
    rng: makeRng(`${seed}:turns`),
    player: {
      x: 1, y: regions[0].entranceY, hp: 24, maxHp: 24, stamina: 10, maxStamina: 10,
      facing: 'E', gear: [], rations: 2, stones: 3, tonics: 1, sealWarned: false,
    },
  };
  say(state, `Seed ${state.seed}. Quest: ${quest.title} — ${quest.thing}, region 9.`);
  say(state, 'Read the cairn (!) in region 2. Foes show their next move: price every step.');
  planIntents(state);
  return state;
}

export function say(state, text) {
  state.log.push(text);
  if (state.log.length > 7) state.log.shift();
}
export const here = (state) => state.regions[state.region];
export const tileAt = (state, x, y) => (inBounds(x, y) ? here(state).grid[idx(x, y)] : '#');
export const hasGear = (state, gear) => state.player.gear.includes(gear);
export const foeAt = (state, x, y) => here(state).foes.find((f) => f.alive && f.x === x && f.y === y);

export function sightRadius(state) {
  let r = 9;
  if (here(state).weather === 'snow') r -= 2;
  if (here(state).weather === 'storm') r -= 1;
  if (hasGear(state, 'lantern')) r += 3;
  if (tileAt(state, state.player.x, state.player.y) === '~' && !hasGear(state, 'lantern')) r = 2;
  return Math.max(2, r);
}

export function lineClear(state, x0, y0, x1, y1) {
  let x = x0; let y = y0;
  const dx = Math.abs(x1 - x); const dy = Math.abs(y1 - y);
  const sx = sign(x1 - x); const sy = sign(y1 - y);
  let err = dx - dy;
  for (let guard = 0; guard < 64; guard += 1) {
    if (x === x1 && y === y1) return true;
    if (!(x === x0 && y === y0) && isSolid(tileAt(state, x, y))) return false;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
  return true;
}
export const visible = (state, x, y) => {
  const p = state.player;
  return Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) <= sightRadius(state)
    && lineClear(state, p.x, p.y, x, y);
};

// --- Intents: every foe declares its next move one turn ahead. -------------
function planIntent(state, foe) {
  const p = state.player;
  const base = FOES[foe.kind];
  if (!foe.alive) { foe.intent = null; return; }
  if (foe.stunned > 0) { foe.intent = { kind: 'STUNNED', text: `${base.name} reels, stunned — free turn`, dmg: 0 }; return; }
  if (foe.distracted > 0) { foe.intent = { kind: 'DISTRACTED', text: `${base.name} worries at the bait — it will not act`, dmg: 0 }; return; }
  const d = dist(foe, p);
  const aligned = foe.x === p.x || foe.y === p.y || Math.abs(foe.x - p.x) === Math.abs(foe.y - p.y);
  const dx = sign(p.x - foe.x); const dy = sign(p.y - foe.y);
  const sees = d <= 8 && lineClear(state, foe.x, foe.y, p.x, p.y);
  if (!sees) { foe.intent = { kind: 'PROWL', text: `${base.name} prowls, unaware`, dmg: 0, dx: 0, dy: 0 }; return; }
  foe.alerted = true;
  if (foe.kind === 'wolf' && aligned && d <= 3) {
    foe.intent = { kind: 'LUNGE', dmg: foe.dmg, dx, dy, tx: foe.x + dx * 2, ty: foe.y + dy * 2,
      text: `wolf will LUNGE ${dirName(dx, dy)} 2 tiles for ${foe.dmg} — sidestep, brace, or bait it onto scree` };
  } else if (foe.kind === 'goat' && (foe.x === p.x || foe.y === p.y) && d <= 6) {
    foe.intent = { kind: 'RAM', dmg: foe.dmg, dx, dy, tx: p.x, ty: p.y,
      text: `goat will RAM ${dirName(dx, dy)} down the marked line for ${foe.dmg} — leave the line or feed it a boulder` };
  } else if (foe.kind === 'raven' && d <= 3) {
    foe.intent = { kind: 'STEAL', dmg: 0, dx, dy,
      text: 'raven will STEAL a ration and flee — throw a stone, or let it take the cheap meal' };
  } else if (foe.kind === 'wraith' && d <= 5) {
    foe.intent = { kind: 'FREEZE', dmg: foe.dmg, tx: p.x, ty: p.y,
      text: `wraith will FREEZE your tile for ${foe.dmg} — move off it, any direction` };
  } else if (foe.kind === 'marmot' && d <= 6) {
    foe.intent = { kind: 'WHISTLE', dmg: 0,
      text: 'marmot will WHISTLE: every foe here turns toward you — silence it or break line of sight' };
  } else if (foe.kind === 'beast' && d <= 2) {
    foe.intent = { kind: 'MAUL', dmg: foe.dmg, tx: p.x, ty: p.y,
      text: `the Beast will MAUL your tile for ${foe.dmg} — bell [g], bait [r], or be elsewhere` };
  } else if (d === 1) {
    foe.intent = { kind: 'BITE', dmg: foe.dmg, tx: p.x, ty: p.y,
      text: `${base.name} will BITE for ${foe.dmg} — brace [.] halves it, shove [x] ends it` };
  } else {
    foe.intent = { kind: 'PROWL', dmg: 0, dx, dy,
      text: `${base.name} prowls closer (${base.tell})` };
  }
}
export function planIntents(state) {
  for (const foe of here(state).foes) planIntent(state, foe);
}
export const threats = (state) => here(state).foes.filter(
  (f) => f.alive && f.intent && f.intent.dmg > 0 && visible(state, f.x, f.y),
);

// The priced choices panel: what each verb buys against the declared intents.
export function pricedChoices(state) {
  const p = state.player;
  const out = [];
  const danger = threats(state);
  if (!danger.length) {
    out.push(['move', 'climb toward > (east, higher); gear alcoves hide off the path']);
    out.push(['.', 'wait / brace: +4 stamina, halves the next hit']);
    if (tileAt(state, p.x, p.y) === '+') out.push(['.', 'rest at camp: heal 3, but the smell draws foes']);
    return out;
  }
  const worst = Math.max(...danger.map((f) => f.intent.dmg));
  out.push(['sidestep', `leave the marked tile/line: take 0 of ${worst}, keep your turn`]);
  out.push(['. brace', `stay and brace: take ${Math.ceil(worst / 2)} of ${worst}, +4 stamina${hasGear(state, 'cloak') ? ', cloak makes it free in wind' : ''}`]);
  const adj = danger.find((f) => dist(f, p) === 1);
  if (adj) out.push(['x shove', `shove the ${FOES[adj.kind].name} ${hasGear(state, 'rope') ? '2 tiles (rope)' : '1 tile'}: scree/ice/wall adds damage, costs 2 stamina`]);
  if (p.stones > 0) out.push(['f throw stone', `2 damage and cancels one intent (${p.stones} stones left)`]);
  if (p.rations > 0) out.push(['r throw ration', `bait: nearest foe eats for 2 turns instead of acting (${p.rations} rations)`]);
  if (hasGear(state, 'bell')) out.push(['g ring bell', 'stun every foe in earshot for 2 turns, costs 3 stamina']);
  out.push(['strike', `bump a foe: ${3 + (hasGear(state, 'axe') ? 2 : 0)} damage, but its intent still lands`]);
  return out;
}

// --- Damage, death, the changed pass --------------------------------------
function hurt(state, amount, why) {
  const p = state.player;
  const taken = state.braced ? Math.ceil(amount / 2) : amount;
  p.hp -= taken;
  say(state, `${why}: -${taken} HP${state.braced ? ' (braced)' : ''}. HP ${Math.max(0, p.hp)}/${p.maxHp}.`);
  if (p.hp <= 0) {
    state.phase = 'dead';
    say(state, 'Death ends the run. The mountain keeps the gear.');
  }
  return taken;
}

function fell(state, foe, why) {
  foe.alive = false; foe.intent = null; state.felled += 1;
  say(state, `${FOES[foe.kind].name} ${why}. (${state.felled} felled)`);
  if (foe.kind === 'beast' && state.quest.kind === 'beast' && !state.quest.done) completeQuest(state);
}

function hurtFoe(state, foe, amount, why) {
  foe.hp -= amount;
  say(state, `${FOES[foe.kind].name} ${why}: -${amount} HP (${Math.max(0, foe.hp)}/${foe.maxHp}).`);
  if (foe.hp <= 0 && foe.alive) fell(state, foe, 'falls');
}

export function completeQuest(state) {
  state.quest.done = true;
  state.returning = true;
  say(state, state.quest.doneText);
  changeThePass(state);
  say(state, 'THE PASS HAS CHANGED. Go west (<) all the way home to region 1.');
}

function changeThePass(state) {
  // Backtracking is a new mountain: avalanche, flood, storm, new foes.
  const notes = [
    'Avalanche: the old path is buried under # in every region — a scree crack runs along the far edge.',
    'Meltwater: low ground floods to ~; without a lantern it is white dark.',
    'Storm: weather worsens everywhere; gusts shove the uncloaked west.',
    'The pass restocks its teeth: a fresh foe hunts each region.',
  ];
  state.changes = notes;
  for (const region of state.regions) {
    region.changed = true;
    region.weather = region.index % 2 ? 'storm' : 'snow';
    // Bury a stretch of the old path; carve the return crack on the far edge.
    const crackY = region.exitY < H / 2 ? H - 3 : 2;
    for (let x = 16; x <= 26; x += 1) {
      const y = region.path.find(([px]) => px === x)?.[1];
      if (y !== undefined && !hasGear(state, 'axe')) region.grid[idx(x, y)] = '#';
      if (y !== undefined && hasGear(state, 'axe')) region.grid[idx(x, y)] = '%';
    }
    for (let x = 1; x < W - 1; x += 1) {
      const ch = region.grid[idx(x, crackY)];
      if (ch === '#' || ch === 'T' || ch === 'O') region.grid[idx(x, crackY)] = x % 3 ? '%' : '*';
    }
    for (let x = 4; x < W - 4; x += 3) {
      const y = H - 2;
      if (region.grid[idx(x, y)] === '.') region.grid[idx(x, y)] = '~';
    }
    const kind = region.index % 2 ? 'wraith' : 'wolf';
    region.foes.push({
      kind, x: 24, y: crackY, region: region.index, hp: FOES[kind].hp + 2,
      maxHp: FOES[kind].hp + 2, dmg: FOES[kind].dmg, intent: null,
      stunned: 0, distracted: 0, alerted: true, alive: true,
    });
  }
}

// --- Player verbs -----------------------------------------------------------
function gateBlock(state, ch) {
  for (const [gear, gate] of Object.entries(GATES)) {
    if (gate.glyph !== ch) continue;
    if (hasGear(state, gear)) return null;
    if (gear === 'lantern') return null; // white dark is passable, blind
    if (gear === 'bell') return 'seal';
    return { gear, gate };
  }
  return null;
}

function tryMove(state, dx, dy) {
  const p = state.player;
  p.facing = dirName(dx, dy);
  const nx = p.x + dx; const ny = p.y + dy;
  const foe = foeAt(state, nx, ny);
  if (foe) { // bump = strike
    const groundBonus = tileAt(state, foe.x, foe.y) === '%' ? 1 : 0;
    hurtFoe(state, foe, 3 + (hasGear(state, 'axe') ? 2 : 0) + groundBonus,
      groundBonus ? 'is struck on scree' : 'is struck');
    return true;
  }
  const ch = tileAt(state, nx, ny);
  if (isSolid(ch)) {
    if (ch === '#' && hasGear(state, 'axe') && state.returning) {
      here(state).grid[idx(nx, ny)] = '%';
      say(state, 'Ice axe: you dig through the avalanche snow.');
      p.x = nx; p.y = ny; return true;
    }
    say(state, ch === 'T' ? 'Pine: solid cover — lunges and rams break on it.' : 'Rock. The mountain says no.');
    return false;
  }
  const block = gateBlock(state, ch);
  if (block === 'seal') {
    if (!p.sealWarned) {
      p.sealWarned = true;
      say(state, 'Curse-seal &: no bell. Bump again to shoulder through for 4 HP, or fetch the bell (region 7).');
      return false;
    }
    hurt(state, 4, 'Shouldering through the curse-seal');
    if (state.phase !== 'play') return true;
  } else if (block) {
    say(state, `${block.gate.label} ${block.gate.glyph}: needs ${GEAR[block.gear].name}. Detour: ${block.gate.detour}.`);
    return false;
  }
  p.x = nx; p.y = ny;
  // Ground with opinions.
  if (ch === '%' && !hasGear(state, 'crampons') && state.rng.chance(0.3)) {
    hurt(state, 1, 'Scree slips underfoot');
  }
  if (ch === '*' && !hasGear(state, 'crampons')) {
    const sx = p.x + dx; const sy = p.y + dy;
    if (inBounds(sx, sy) && !isSolid(tileAt(state, sx, sy)) && !foeAt(state, sx, sy)) {
      p.x = sx; p.y = sy;
      say(state, 'Ice: you slide one extra tile. Crampons would stop that.');
    }
  }
  if (state.region >= 6) p.stamina = Math.max(0, p.stamina - (state.turn % 3 === 0 ? 1 : 0)); // thin air
  landOn(state, tileAt(state, p.x, p.y));
  return true;
}

function landOn(state, ch) {
  const p = state.player;
  const region = here(state);
  const item = region.items.find((it) => it.x === p.x && it.y === p.y);
  if (item) {
    if (item.kind === 'gear') {
      if (p.gear.length >= PACK_LIMIT) {
        say(state, `Pack full (${PACK_LIMIT}): ${GEAR[item.gear].name} stays. Press 1-4 to drop a piece here, then step back on.`);
      } else {
        p.gear.push(item.gear);
        region.items = region.items.filter((it) => it !== item);
        say(state, `Took ${GEAR[item.gear].name} — opens ${GEAR[item.gear].opens}; ${GEAR[item.gear].verb}. Pack ${p.gear.length}/${PACK_LIMIT}.`);
      }
    } else {
      region.items = region.items.filter((it) => it !== item);
      if (item.kind === 'ration') { p.rations += 1; say(state, `Ration taken (${p.rations}). [e] eat +6, [r] throw as bait.`); }
      if (item.kind === 'stone') { p.stones += 2; say(state, `Stones taken (${p.stones}). [f] throw: 2 damage, cancels an intent.`); }
    }
  }
  if (ch === '!') say(state, state.quest.clue);
  if (ch === '&' && state.region === 8 && !state.quest.done) {
    if (state.quest.kind === 'curse' && !hasGear(state, 'bell')) {
      hurt(state, 6, 'Breaking the curse bare-handed');
      if (state.phase === 'play') completeQuest(state);
    } else if (state.quest.kind !== 'beast') completeQuest(state);
  }
  if (ch === '>' && state.region < 8) {
    state.region += 1;
    p.x = 1; p.y = here(state).entranceY;
    say(state, `Region ${state.region + 1}/9: ${here(state).name}, ${here(state).alt}, ${here(state).weather}. ${here(state).note}`);
    planIntents(state);
  } else if (ch === '<') {
    if (state.region === 0) {
      if (state.quest.done) {
        state.phase = 'won';
        say(state, 'Home. The pass lets go of your ankles.');
      } else say(state, `Not yet: ${state.quest.title.toLowerCase()} first (region 9), then come back changed.`);
    } else {
      state.region -= 1;
      p.x = W - 2; p.y = here(state).exitY;
      say(state, `Back to region ${state.region + 1}/9: ${here(state).name}${state.returning ? ' — changed: avalanche, flood, fresh teeth' : ''}.`);
      planIntents(state);
    }
  }
}

function shove(state) {
  const p = state.player;
  const [dx, dy] = DIRS[p.facing];
  const foe = foeAt(state, p.x + dx, p.y + dy);
  if (!foe) { say(state, `Shove: nothing ${p.facing} of you. Face a foe first (move toward it).`); return false; }
  if (p.stamina < 2) { say(state, 'Shove needs 2 stamina. Brace [.] to recover.'); return false; }
  p.stamina -= 2;
  const reach = hasGear(state, 'rope') ? 2 : 1;
  let moved = 0;
  for (let step = 0; step < reach; step += 1) {
    const nx = foe.x + dx; const ny = foe.y + dy;
    const ch = tileAt(state, nx, ny);
    if (isSolid(ch) || foeAt(state, nx, ny)) { hurtFoe(state, foe, 2, 'is shoved into the rock'); break; }
    if (ch === ':' || ch === '^') { fell(state, foe, `goes over the ${ch === ':' ? 'chasm' : 'icefall'}`); return true; }
    foe.x = nx; foe.y = ny; moved += 1;
    const ground = tileAt(state, foe.x, foe.y);
    if (ground === '%') hurtFoe(state, foe, 3, 'is shoved onto scree and tumbles');
    if (ground === '*') hurtFoe(state, foe, 2, 'is shoved across ice, legs everywhere');
  }
  if (foe.alive) say(state, `Shoved ${FOES[foe.kind].name} ${moved} tile(s) ${p.facing}${hasGear(state, 'rope') ? ' (rope trip-line)' : ''}. Its intent is spoiled.`);
  foe.intent = { kind: 'SPOILED', text: 'off balance — no action', dmg: 0 };
  return true;
}

function throwThing(state, kind) {
  const p = state.player;
  const targets = here(state).foes.filter((f) => f.alive && visible(state, f.x, f.y))
    .sort((a, b) => dist(a, p) - dist(b, p));
  if (!targets.length) { say(state, 'Nothing in sight to throw at.'); return false; }
  const foe = targets[0];
  if (kind === 'stone') {
    if (!p.stones) { say(state, 'No stones.'); return false; }
    p.stones -= 1;
    hurtFoe(state, foe, 2, 'is stoned');
    if (foe.alive) foe.distracted = Math.max(foe.distracted, 1);
  } else {
    if (!p.rations) { say(state, 'No rations to bait with.'); return false; }
    p.rations -= 1;
    foe.distracted = 2;
    say(state, `Bait thrown: ${FOES[foe.kind].name} eats for 2 turns. Walk past it.`);
  }
  return true;
}

// --- Foe phase: declared intents land, then new ones are declared. --------
function foePhase(state) {
  const p = state.player;
  for (const foe of here(state).foes) {
    if (!foe.alive || state.phase !== 'play') continue;
    if (foe.stunned > 0) { foe.stunned -= 1; continue; }
    if (foe.distracted > 0) { foe.distracted -= 1; continue; }
    const intent = foe.intent;
    if (!intent) continue;
    if (intent.kind === 'LUNGE' || intent.kind === 'RAM') {
      const steps = intent.kind === 'LUNGE' ? 2 : 6;
      for (let s = 0; s < steps; s += 1) {
        const nx = foe.x + intent.dx; const ny = foe.y + intent.dy;
        if (nx === p.x && ny === p.y) { hurt(state, intent.dmg, `${FOES[foe.kind].name} ${intent.kind.toLowerCase()}s into you`); break; }
        const ch = tileAt(state, nx, ny);
        if (isSolid(ch)) { hurtFoe(state, foe, 3, `crashes into ${ch === 'T' ? 'a pine' : 'rock'} — baited`); break; }
        if (ch === ':' || ch === '^') { foe.x = nx; foe.y = ny; fell(state, foe, 'charges over the edge'); break; }
        foe.x = nx; foe.y = ny;
        if (ch === '%') { hurtFoe(state, foe, 2, 'skids on scree mid-charge'); break; }
      }
    } else if (intent.kind === 'BITE' || intent.kind === 'MAUL' || intent.kind === 'FREEZE') {
      if (p.x === intent.tx && p.y === intent.ty) hurt(state, intent.dmg, `${FOES[foe.kind].name} ${intent.kind.toLowerCase()}s`);
      else say(state, `${FOES[foe.kind].name} ${intent.kind.toLowerCase()}s empty air — the tell paid off.`);
    } else if (intent.kind === 'STEAL') {
      if (dist(foe, p) <= 2 && p.rations > 0) { p.rations -= 1; say(state, `Raven steals a ration (${p.rations} left) and flees east.`); foe.x = Math.min(W - 3, foe.x + 4); }
      else say(state, 'Raven snatches at nothing and sulks.');
    } else if (intent.kind === 'WHISTLE') {
      for (const other of here(state).foes) other.alerted = true;
      say(state, 'Marmot whistles: every foe here knows where you are.');
    } else if (intent.kind === 'PROWL' && intent.dx !== undefined && (intent.dx || intent.dy)) {
      const nx = foe.x + intent.dx; const ny = foe.y + intent.dy;
      if (!isSolid(tileAt(state, nx, ny)) && !foeAt(state, nx, ny) && !(nx === p.x && ny === p.y)) { foe.x = nx; foe.y = ny; }
    }
  }
  // Storm gusts: telegraphed by the weather line, stopped by the cloak.
  if (here(state).weather === 'storm' && state.turn % 6 === 5 && state.phase === 'play') {
    if (hasGear(state, 'cloak')) say(state, 'Gust: your windcloak snaps, you hold your ground.');
    else if (!isSolid(tileAt(state, p.x - 1, p.y)) && !foeAt(state, p.x - 1, p.y)) {
      p.x -= 1; say(state, 'Gust: the storm shoves you west. A windcloak would hold you.');
    }
  }
  planIntents(state);
}

export function act(state, action) {
  if (state.phase !== 'play') return state;
  const p = state.player;
  state.braced = false;
  let spent = true;
  if (DIRS[action]) spent = tryMove(state, ...DIRS[action]);
  else if (action === 'wait' || action === 'brace') {
    state.braced = true;
    p.stamina = Math.min(p.maxStamina, p.stamina + 4);
    if (tileAt(state, p.x, p.y) === '+') {
      p.hp = Math.min(p.maxHp, p.hp + 3);
      say(state, `Camp rest: +3 HP (${p.hp}/${p.maxHp}), braced. Foes smell the fire.`);
      for (const f of here(state).foes) f.alerted = true;
    } else say(state, `Brace: next hit halved, stamina ${p.stamina}/${p.maxStamina}.`);
  } else if (action === 'shove') spent = shove(state);
  else if (action === 'stone') spent = throwThing(state, 'stone');
  else if (action === 'bait') spent = throwThing(state, 'ration');
  else if (action === 'eat') {
    if (!p.rations) { say(state, 'No rations. [r] throws one as bait instead.'); spent = false; }
    else { p.rations -= 1; p.hp = Math.min(p.maxHp, p.hp + 6); say(state, `Ate a ration: HP ${p.hp}/${p.maxHp}.`); }
  } else if (action === 'tonic') {
    if (!p.tonics) { say(state, 'No tonic left.'); spent = false; }
    else { p.tonics -= 1; p.hp = Math.min(p.maxHp, p.hp + 10); p.stamina = p.maxStamina; say(state, `Tonic: HP ${p.hp}/${p.maxHp}, stamina full.`); }
  } else if (action === 'bell') {
    if (!hasGear(state, 'bell')) { say(state, 'No bell in the pack. It hangs in region 7, the Storm Gallery.'); spent = false; }
    else if (p.stamina < 3) { say(state, 'Ringing needs 3 stamina.'); spent = false; }
    else {
      p.stamina -= 3;
      let n = 0;
      for (const foe of here(state).foes) if (foe.alive && dist(foe, p) <= 5) { foe.stunned = 2; n += 1; }
      say(state, `Bell: ${n} foe(s) stunned for 2 turns. The chapel approves.`);
    }
  } else if (action.startsWith('drop')) {
    const i = Number(action.slice(4)) - 1;
    if (p.gear[i]) {
      const [gear] = p.gear.splice(i, 1);
      here(state).items.push({ kind: 'gear', gear, x: p.x, y: p.y, glyph: GEAR[gear].glyph });
      say(state, `Dropped ${GEAR[gear].name} here. Pack ${p.gear.length}/${PACK_LIMIT}.`);
    } else spent = false;
  } else spent = false;

  if (!spent || state.phase !== 'play') { planIntents(state); return state; }
  state.turn += 1;
  foePhase(state);
  state.braced = false;
  return state;
}

export function outcome(state) {
  const p = state.player;
  const score = state.felled * 40 + (state.region + 1) * 25 + (state.quest.done ? 300 : 0)
    + (state.phase === 'won' ? 500 + p.hp * 10 : 0) - state.turn;
  return {
    phase: state.phase, turns: state.turn, felled: state.felled,
    region: state.region + 1, hp: Math.max(0, p.hp), score: Math.max(0, score),
    quest: state.quest.title, done: state.quest.done,
  };
}
