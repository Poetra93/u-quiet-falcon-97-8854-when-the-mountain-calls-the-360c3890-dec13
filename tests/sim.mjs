// Headless checks: seeded solvability (out and changed-back), telegraphed
// intents in the cover scene, quest variety, and byte-level determinism.
import { createGame, act, completeQuest, outcome } from '../game/src/engine.js';
import { stageShot } from '../game/src/shots.js';
import { W, H } from '../game/src/data.js';

let failures = 0;
const check = (name, ok) => { console.log(`${ok ? 'ok' : 'FAIL'} ${name}`); if (!ok) failures += 1; };

function reachable(grid, sx, sy, tx, ty) {
  const seen = new Set([sy * W + sx]);
  const queue = [[sx, sy]];
  while (queue.length) {
    const [x, y] = queue.shift();
    if (x === tx && y === ty) return true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + dx; const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen.has(ny * W + nx)) continue;
      if ('#TO'.includes(grid[ny * W + nx])) continue;
      seen.add(ny * W + nx); queue.push([nx, ny]);
    }
  }
  return false;
}

let bad = 0;
const quests = new Set();
for (let seed = 1; seed <= 80; seed += 1) {
  const s = createGame(String(seed));
  quests.add(s.quest.kind);
  s.regions.forEach((r, i) => {
    if (i < 8 && !reachable(r.grid, 0, r.entranceY, W - 1, r.exitY)) bad += 1;
  });
  const top = s.regions[8];
  if (!reachable(top.grid, 0, top.entranceY, top.shrine[0], top.shrine[1])) bad += 1;
  completeQuest(s);
  s.regions.forEach((r, i) => {
    if (i < 8 && !reachable(r.grid, W - 1, r.exitY, 0, r.entranceY)) bad += 1;
  });
}
check('80 seeds: every region walkable out, shrine reachable, changed pass walkable home', bad === 0);
check('all three quests occur across seeds', quests.size === 3);

const cover = stageShot('cover', '3603890');
const intents = cover.regions[cover.region].foes.map((f) => f.intent?.kind);
check('cover scene declares LUNGE + RAM + STEAL', ['LUNGE', 'RAM', 'STEAL'].every((k) => intents.includes(k)));
check('end scene reports victory outcome', stageShot('end', '3603890').phase === 'won');

function run(seed) {
  const s = createGame(seed);
  const acts = ['E', 'E', 'NE', 'wait', 'E', 'SE', 'shove', 'stone', 'E', 'S', 'bait', 'wait', 'E', 'NE'];
  for (let i = 0; i < 300; i += 1) act(s, acts[i % acts.length]);
  return JSON.stringify(outcome(s)) + s.player.x + ',' + s.player.y + s.log.join('|');
}
check('same seed + same keys = identical run', run('99') === run('99'));
console.log(run('99'));
process.exit(failures ? 1 : 0);
