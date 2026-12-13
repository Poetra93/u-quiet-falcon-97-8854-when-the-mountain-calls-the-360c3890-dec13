// Browser entry: keyboard turns in, rendered pass out. The seed lives in
// the URL so any mountain can be shared and rebuilt exactly.
import { createGame, act } from './engine.js';
import { render, legendHtml } from './render.js';
import { stageShot } from './shots.js';

const els = {
  map: document.getElementById('map'),
  side: document.getElementById('side'),
  log: document.getElementById('log'),
  strip: document.getElementById('strip'),
  end: document.getElementById('end'),
  status: document.getElementById('status'),
};
document.getElementById('legend').innerHTML = legendHtml();

const params = new URLSearchParams(location.search);
const seed = params.get('seed') || '3603890';
const shot = params.get('shot');
let state = shot ? stageShot(shot, seed) : createGame(seed);
render(state, els);

const KEYS = {
  ArrowUp: 'N', ArrowDown: 'S', ArrowLeft: 'W', ArrowRight: 'E',
  w: 'N', s: 'S', a: 'W', d: 'E', q: 'NW', e: 'NE', z: 'SW', c: 'SE',
  '.': 'wait', ' ': 'wait', x: 'shove', f: 'stone', r: 'bait',
};
document.addEventListener('keydown', (event) => {
  const key = event.key;
  if (key === 'R' || (key === 'r' && state.phase !== 'play')) {
    const next = String(Math.floor(Math.random() * 9000000) + 100000);
    location.search = `?seed=${next}`;
    return;
  }
  if (key === 'Enter' && state.phase !== 'play') {
    state = createGame(seed);
    render(state, els);
    return;
  }
  let action = KEYS[key] || KEYS[key.toLowerCase()];
  if (key === 'e' && event.shiftKey) action = 'eat';
  if (key === 'E') action = 'eat';
  if (key === 'Q') action = 'tonic';
  if (key === 'g' || key === 'G') action = 'bell';
  if (key >= '1' && key <= '4') action = `drop${key}`;
  // Plain e/q are diagonals; eating and tonic are the capital keys, and the
  // controls line says so. r is bait while playing, R is a new mountain.
  if (!action) return;
  event.preventDefault();
  act(state, action);
  render(state, els);
});
