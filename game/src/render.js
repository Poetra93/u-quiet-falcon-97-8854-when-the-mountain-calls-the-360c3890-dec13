// Rendering: the map reads at a glance. Colour carries meaning (danger red,
// gear gold, gates violet, cover green), foe intent tiles are marked, and
// the side panel always names seed, region, quest, clue, gear and the
// priced choices the declared intents leave open.
import { W, H, GEAR, FOES, LEGEND, PACK_LIMIT } from './data.js';
import { here, tileAt, visible, threats, pricedChoices, outcome } from './engine.js';
import { idx } from './worldgen.js';

const TILE_CLASS = {
  '#': 'rock', T: 'pine', O: 'boulder', '.': 'path', ',': 'grass', '%': 'scree',
  '*': 'ice', '~': 'dark', '^': 'gate', ':': 'gate', ')': 'gate', '&': 'shrine',
  '+': 'camp', '!': 'cairn', '>': 'exit', '<': 'exit',
};
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

function intentTiles(state) {
  const marked = new Map();
  for (const foe of here(state).foes) {
    if (!foe.alive || !foe.intent || !foe.intent.dmg) continue;
    const it = foe.intent;
    if (it.tx !== undefined) marked.set(idx(it.tx, it.ty), 'target');
    if ((it.kind === 'LUNGE' || it.kind === 'RAM') && it.dx !== undefined) {
      let x = foe.x; let y = foe.y;
      for (let s = 0; s < 6; s += 1) {
        x += it.dx; y += it.dy;
        if (x < 0 || y < 0 || x >= W || y >= H) break;
        if (!marked.has(idx(x, y))) marked.set(idx(x, y), 'line');
        if (x === state.player.x && y === state.player.y) break;
      }
    }
  }
  return marked;
}

function mapHtml(state) {
  const region = here(state);
  const p = state.player;
  const marked = intentTiles(state);
  const rows = [];
  for (let y = 0; y < H; y += 1) {
    let row = '';
    for (let x = 0; x < W; x += 1) {
      const seen = visible(state, x, y);
      if (seen) region.explored.add(idx(x, y));
      // Terrain always reads at a glance (the brief's first demand); only
      // foes and items hide beyond sight, and unseen ground is dimmed.
      let glyph = ' ';
      let cls = 'void';
      if (x === p.x && y === p.y) { glyph = '@'; cls = 'player'; }
      else {
        const foe = seen ? region.foes.find((f) => f.alive && f.x === x && f.y === y) : null;
        const item = seen ? region.items.find((it) => it.x === x && it.y === y) : null;
        if (foe) { glyph = FOES[foe.kind].glyph; cls = foe.kind === 'beast' ? 'beast' : 'foe'; }
        else if (item) { glyph = item.glyph; cls = item.kind === 'gear' ? 'gear' : 'supply'; }
        else { glyph = tileAt(state, x, y); cls = TILE_CLASS[glyph] || 'path'; }
        if (!seen) cls += ' memory';
      }
      const mark = marked.get(idx(x, y));
      if (mark && seen) cls += ` ${mark}`;
      row += `<span class="c ${cls}">${esc(glyph)}</span>`;
    }
    rows.push(row);
  }
  return rows.join('\n');
}

function bar(value, max, cls) {
  const filled = Math.max(0, Math.round((value / max) * 12));
  return `<span class="bar ${cls}">${'█'.repeat(filled)}${'░'.repeat(12 - filled)}</span>`;
}

function sideHtml(state) {
  const p = state.player;
  const region = here(state);
  const danger = threats(state);
  const intents = here(state).foes
    .filter((f) => f.alive && f.intent && visible(state, f.x, f.y))
    .map((f) => `<li class="${f.intent.dmg ? 'danger' : ''}"><b>${FOES[f.kind].glyph} ${esc(FOES[f.kind].name)}</b> `
      + `<span class="hp">${f.hp}/${f.maxHp}hp</span> — ${esc(f.intent.text)}</li>`)
    .join('') || '<li>No foe in sight. The mountain is only pretending.</li>';
  const gear = p.gear.length
    ? p.gear.map((g, i) => `<li><b>${GEAR[g].glyph} ${GEAR[g].name}</b> [${i + 1} drop] — opens ${GEAR[g].opens}</li>`).join('')
    : '<li>Empty pack. Gear alcoves hide off the path; each piece opens a gate and fights.</li>';
  const choices = pricedChoices(state)
    .map(([key, text]) => `<li><b>${esc(key)}</b> ${esc(text)}</li>`).join('');
  const gate = region.gate
    ? `<div class="gate-line">Gate east: <b>${region.gate.label} ${region.gate.glyph}</b> needs `
      + `<b>${GEAR[region.gate.gear].name}</b> — or detour: ${region.gate.detour}.</div>`
    : '';
  return `
  <section class="panel quest">
    <h2>${state.returning ? 'RETURN — THE PASS HAS CHANGED' : esc(state.quest.title)}</h2>
    <div class="quest-line">Seed <b>${esc(state.seed)}</b> · Region <b>${state.region + 1}/9 ${esc(region.name)}</b>
      · ${region.alt} · ${region.weather}${region.weather === 'storm' ? ' (gusts shove west)' : ''} · Turn ${state.turn}</div>
    <div class="clue">${esc(state.quest.done
      ? 'Quest done. West (<) through the changed pass, home to region 1. Avalanche, flood, fresh foes.'
      : state.quest.clue)}</div>
    ${gate}
  </section>
  <section class="panel vitals">
    <div>HP ${bar(p.hp, p.maxHp, 'hpbar')} <b>${Math.max(0, p.hp)}/${p.maxHp}</b>
      · Stamina ${bar(p.stamina, p.maxStamina, 'stbar')} <b>${p.stamina}</b></div>
    <div class="supplies">Rations <b>${p.rations}</b> [E eat +6 · r bait] · Stones <b>${p.stones}</b> [f throw]
      · Tonic <b>${p.tonics}</b> [Q] · Felled <b>${state.felled}</b></div>
    <h3>Pack ${p.gear.length}/${PACK_LIMIT} — gear is the decision</h3>
    <ul class="gear">${gear}</ul>
  </section>
  <section class="panel intents ${danger.length ? 'hot' : ''}">
    <h3>${danger.length ? '⚠ DECLARED INTENTS — they land next turn' : 'Declared intents'}</h3>
    <ul>${intents}</ul>
    <h3>Priced choices</h3>
    <ul class="choices">${choices}</ul>
  </section>`;
}

function endHtml(state) {
  if (state.phase === 'play') return '';
  const o = outcome(state);
  const won = state.phase === 'won';
  return `<div class="end ${won ? 'won' : 'dead'}">
    <h2>${won ? 'THE PASS LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU'}</h2>
    <p>${won
      ? `Quest complete: ${esc(o.quest)}. You crossed nine regions and came back through the changed pass.`
      : `Death ends the run in region ${o.region}/9. Permadeath: the gear stays up there.`}</p>
    <p class="stats">Outcome: <b>${won ? 'VICTORY' : 'DEATH'}</b> · Turns ${o.turns} · Foes felled ${o.felled}
      · HP ${o.hp} · Score <b>${o.score}</b> · Seed ${esc(state.seed)}</p>
    <p>Press <b>R</b> for a new seed, or <b>Enter</b> to retry this mountain.</p>
  </div>`;
}

export function render(state, els) {
  els.map.innerHTML = mapHtml(state);
  els.side.innerHTML = sideHtml(state);
  els.log.innerHTML = state.log.map((line) => `<div>${esc(line)}</div>`).join('');
  els.strip.innerHTML = state.regions.map((r, i) => {
    const cls = i === state.region ? 'now' : (state.returning ? 'changed' : '');
    return `<span class="region ${cls}">${i + 1} ${esc(r.name)}${r.changed ? ' ✚' : ''}</span>`;
  }).join('<span class="arrow">→</span>');
  els.end.innerHTML = endHtml(state);
  els.status.textContent = state.log[state.log.length - 1] || '';
}

export const legendHtml = () => LEGEND
  .map(([glyph, label]) => `<span class="legend-item"><b>${esc(glyph)}</b> ${esc(label)}</span>`)
  .join('');
