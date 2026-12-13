# u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890-dec13

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Poetra93/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890-dec13/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Poetra93/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890-dec13/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

**When the Mountain Calls — the pass prices every step.** An original desktop-browser ASCII roguelike: one `@` crosses a seeded mountain pass of nine connected altitude regions, one keyboard turn at a time. Each seed sets exactly one quest — recover the Sun Reliquary, break the curse-stone, or drive out the Hollow Beast — and a cairn in region 2 always tells the true clue.

The tactical core: **every foe declares its next move a turn ahead** (wolf LUNGE line, goat RAM line, wraith FREEZE tile, raven STEAL, marmot WHISTLE), and the panel prices your answers — sidestep for 0, brace for half, shove into scree/ice/chasm, throw a stone to cancel an intent, bait with a ration, ring the chapel bell. Gear is the other decision: a four-piece pack, six pieces in the pass (rope, crampons, windcloak, lantern, bell, ice axe), each opening a gate (chasm, icefall, storm wall, white dark, curse-seal, avalanche) and each fighting. Every gate also has a hazardous ungeared detour, so gear is a choice, never a lock-out. Finish the quest and the pass changes behind you — avalanche buries the old path, meltwater floods the low ground, storms worsen, fresh foes hunt the return crack — and you must walk west home. Death ends the run (permadeath) and the outcome is reported with score.

Art: original ASCII glyphs drawn in code; no external asset packs and no libraries, so the credits line in-game is the whole story.

## Run it

```sh
node serve.ts
# open http://localhost:8080  (add ?seed=1234 for a specific mountain)
node tests/sim.mjs   # headless seeded checks: solvability, intents, determinism
```

Controls: arrows/WASD/QEZC move (bump a foe to strike), `.` brace/wait, `x` shove, `f` throw stone, `r` throw ration as bait, `E` eat, `Q` tonic, `g` ring bell, `1`–`4` drop gear, `R` new seed.

Source layout: `game/src/data.js` (regions, gear, foes, quests), `worldgen.js` (seeded nine-region pass), `engine.js` (turns, telegraphed intents, priced choices, changed return), `render.js` (legible ASCII + panels), `shots.js` (screenshot scenes), `main.js` (keyboard), `rng.js` (seeded RNG). `main.ts` hands `game/` + `screenshots/` + `dossier.json` to `/output`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
