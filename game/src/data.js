// The mountain's cast: nine altitude regions, the gear that gates them,
// the foes that telegraph their next move, and the three quests a seed can set.
// Everything the player must read at a glance is named here once.

export const W = 46;
export const H = 23;

// Altitude zones, low to high. Each names its weather, its signature ground
// and the gate that stops an ungeared climber near its eastern edge.
export const REGIONS = [
  { name: 'Pinefoot', alt: '1,900 m', weather: 'clear', ground: ',', gate: null, note: 'The last pines. The pass begins.' },
  { name: 'Goat Stairs', alt: '2,400 m', weather: 'wind', ground: '%', gate: 'rope', note: 'Steps cut for goats, not people.' },
  { name: 'Scree Choir', alt: '2,900 m', weather: 'wind', ground: '%', gate: 'crampons', note: 'Every stone sings when it slips.' },
  { name: 'Wind Chapel', alt: '3,400 m', weather: 'storm', ground: '.', gate: 'cloak', note: 'A bell with no tower. Wind for a priest.' },
  { name: 'Ice Teeth', alt: '3,900 m', weather: 'snow', ground: '*', gate: 'lantern', note: 'Blue ice, white dark, thin paths.' },
  { name: 'Cloud Ledge', alt: '4,300 m', weather: 'snow', ground: '.', gate: 'rope', note: 'The ledge is wider than it looks. Mostly.' },
  { name: 'Storm Gallery', alt: '4,700 m', weather: 'storm', ground: '*', gate: 'bell', note: 'Lightning keeps the portraits lit.' },
  { name: 'Thin Air', alt: '5,100 m', weather: 'snow', ground: '%', gate: 'cloak', note: 'Breath comes in coins. Spend it well.' },
  { name: 'Summit Shrine', alt: '5,600 m', weather: 'clear', ground: '*', gate: null, note: 'What the seed sent you for is here.' },
];

// Gear is the decision: the pack holds four pieces, each opens one gate,
// each also fights (a rope trips, a bell stuns, a lantern blinds).
export const GEAR = {
  crampons: { glyph: 'c', name: 'Crampons', opens: 'icefall ^', verb: 'kick: +1 damage on ice, never slip' },
  rope: { glyph: '/', name: 'Rope & pitons', opens: 'chasm :', verb: 'trip-line: shoves reach 2 tiles' },
  cloak: { glyph: 'w', name: 'Windcloak', opens: 'storm wall )', verb: 'brace costs no stamina in wind' },
  lantern: { glyph: 'L', name: 'Storm lantern', opens: 'white dark ~', verb: 'sight +3, wraiths keep their distance' },
  bell: { glyph: 'b', name: 'Chapel bell', opens: 'curse-seal &', verb: 'ring [g]: stun every foe in earshot' },
  axe: { glyph: 'A', name: 'Ice axe', opens: 'avalanche # (return)', verb: 'strike +2, dig through fresh snow' },
};
export const PACK_LIMIT = 4;

// Gate terrain: the glyph, the gear that opens it, and the price of the
// ungeared detour the map always leaves open beside it.
export const GATES = {
  rope: { glyph: ':', label: 'chasm', detour: 'a goat-ledge of scree, watched by foes' },
  crampons: { glyph: '^', label: 'icefall', detour: 'a meltwater chute that shoves you downhill' },
  cloak: { glyph: ')', label: 'storm wall', detour: 'a lee gully where the wind still bites' },
  lantern: { glyph: '~', label: 'white dark', detour: 'a blind crawl: sight 2, foes unseen' },
  bell: { glyph: '&', label: 'curse-seal', detour: 'pay 4 HP to shoulder through the seal' },
};

// Foes telegraph: each declares its next move a turn ahead (its intent),
// so an ordinary encounter is a priced choice, never a dice roll in the dark.
export const FOES = {
  wolf: { glyph: 'W', name: 'pass wolf', hp: 6, dmg: 3, intent: 'LUNGE', tell: 'crouches, ears flat: it will lunge 2 tiles in a line' },
  goat: { glyph: 'G', name: 'ram goat', hp: 8, dmg: 4, intent: 'RAM', tell: 'paws the scree: it will charge straight until it hits something' },
  raven: { glyph: 'R', name: 'thief raven', hp: 3, dmg: 1, intent: 'STEAL', tell: 'eyes your pack: it will snatch a ration and flee' },
  wraith: { glyph: 'Y', name: 'ice wraith', hp: 7, dmg: 3, intent: 'FREEZE', tell: 'breath fogs one tile: standing there costs 3 and your footing' },
  marmot: { glyph: 'M', name: 'sentry marmot', hp: 4, dmg: 2, intent: 'WHISTLE', tell: 'will whistle: every foe in the region turns toward you' },
  beast: { glyph: 'B', name: 'the Hollow Beast', hp: 16, dmg: 5, intent: 'MAUL', tell: 'the shrine beast: mauls the tile it faces, bell or bait breaks it' },
};

export const QUESTS = {
  relic: {
    title: 'Recover the relic',
    thing: 'the Sun Reliquary',
    glyph: '&',
    done: 'Reliquary in pack. The pass notices.',
  },
  curse: {
    title: 'Break the curse',
    thing: 'the curse-stone',
    glyph: '&',
    done: 'The curse breaks like ice on a lake.',
  },
  beast: {
    title: 'Drive out the beast',
    thing: 'the Hollow Beast',
    glyph: 'B',
    done: 'The beast goes over the edge, screaming at the sky.',
  },
};

export const LEGEND = [
  ['@', 'you'], ['#', 'rock'], ['T', 'pine (cover)'], ['O', 'boulder (cover)'],
  ['%', 'scree (slip/shove +2)'], ['*', 'ice (slide)'], ['~', 'white dark / flood'],
  ['^', 'icefall gate'], [':', 'chasm gate'], [')', 'storm wall'], ['&', 'seal / shrine'],
  ['+', 'camp (rest)'], ['!', 'cairn: the true clue'], ['>', 'east, higher'], ['<', 'west, home'],
  ['W G R Y M B', 'wolf goat raven wraith marmot beast'],
];
