// Recoil Line catalog: every countable inventory item lives here as data.
// 8 classes, 7 enemy types, 12 abilities, 9 maps, 12 upgrades, 16 feats,
// 5 terrain kinds. The README/title numbers are counted from these arrays.

// Terrain kinds: moveCost 99 = impassable. cover reduces incoming damage,
// high ground adds range and damage, water/wall are crash hazards for recoil.
export const TERRAIN = {
  '.': { id: 'plain', name: 'Plain', moveCost: 1, cover: 0, glyph: '' },
  'f': { id: 'forest', name: 'Forest', moveCost: 2, cover: 2, glyph: '♣' },
  '^': { id: 'hill', name: 'Hill', moveCost: 2, cover: 0, high: true, glyph: '▲' },
  '#': { id: 'wall', name: 'Wall', moveCost: 99, cover: 0, glyph: '▦' },
  '~': { id: 'water', name: 'Water', moveCost: 99, cover: 0, glyph: '≈' },
};

// The 12 abilities: 8 class signatures + 4 enemy signatures. kind drives
// the engine effect; cd = cooldown in that unit's own activations.
export const ABILITIES = [
  { id: 'shield-slam', name: 'Shield Slam', kind: 'slam', cd: 2, desc: 'Melee hit, target pushed 2 tiles instead of 1.' },
  { id: 'piercing-shot', name: 'Piercing Shot', kind: 'pierce', cd: 2, desc: 'Shot ignores forest cover.' },
  { id: 'splash-shell', name: 'Splash Shell', kind: 'splash', cd: 3, desc: 'Shell bursts: adjacent foes take 3.' },
  { id: 'mend', name: 'Mend', kind: 'mend', cd: 2, desc: 'Heal an ally in range 3 for 7 HP. No recoil.' },
  { id: 'dash', name: 'Dash', kind: 'dash', cd: 2, desc: '+3 move this activation, then still attack.' },
  { id: 'anchor', name: 'Anchor Stance', kind: 'anchor', cd: 3, desc: 'Gain 5 shield; your shots cause no self-recoil for 2 rounds.' },
  { id: 'pull-hook', name: 'Pull Hook', kind: 'pull', cd: 2, desc: 'Drag the target 1 tile toward you instead of pushing it.' },
  { id: 'stun-charge', name: 'Stun Charge', kind: 'stun', cd: 3, desc: 'Hit also stuns: target skips its next activation.' },
  { id: 'venom-dart', name: 'Venom Dart', kind: 'venom', cd: 2, desc: 'Hit poisons: 2 damage at each activation start, 2 rounds.' },
  { id: 'bombard', name: 'Bombard', kind: 'splash', cd: 3, desc: 'Lobbed shell bursts: adjacent foes take 3.' },
  { id: 'brace', name: 'Brace', kind: 'anchor', cd: 3, desc: 'Gain 6 shield and ignore self-recoil for 2 rounds.' },
  { id: 'war-roar', name: 'War Roar', kind: 'roar', cd: 3, desc: 'All enemy allies gain +1 damage for 2 rounds.' },
];
export const abilityById = (id) => ABILITIES.find((a) => a.id === id);

// The 8 playable classes. speed sets the visible turn order; range is in
// Chebyshev tiles; every basic attack obeys the recoil rule.
export const CLASSES = [
  { id: 'vanguard', name: 'Vanguard', glyph: 'V', hp: 19, move: 4, range: 1, dmg: 6, speed: 5, ability: 'shield-slam', color: '#ffd166', role: 'Front line, pushes 2' },
  { id: 'ranger', name: 'Ranger', glyph: 'R', hp: 12, move: 4, range: 3, dmg: 5, speed: 7, ability: 'piercing-shot', color: '#8ecae6', role: 'Long shot, ignores cover' },
  { id: 'mortar', name: 'Mortar', glyph: 'M', hp: 11, move: 3, range: 4, dmg: 4, speed: 3, ability: 'splash-shell', color: '#f4a261', role: 'Artillery, splash burst' },
  { id: 'medic', name: 'Medic', glyph: '+', hp: 12, move: 4, range: 2, dmg: 3, speed: 6, ability: 'mend', color: '#95d5b2', role: 'Heals 7, light shot' },
  { id: 'scout', name: 'Scout', glyph: 'S', hp: 11, move: 6, range: 2, dmg: 4, speed: 9, ability: 'dash', color: '#cdb4db', role: 'Fastest, +3 dash move' },
  { id: 'warden', name: 'Warden', glyph: 'W', hp: 16, move: 3, range: 2, dmg: 5, speed: 4, ability: 'anchor', color: '#e9c46a', role: 'Anchors, no self-recoil' },
  { id: 'lancer', name: 'Lancer', glyph: 'L', hp: 14, move: 5, range: 2, dmg: 6, speed: 8, ability: 'pull-hook', color: '#90e0a8', role: 'Pulls foes out of cover' },
  { id: 'sapper', name: 'Sapper', glyph: 'X', hp: 12, move: 4, range: 3, dmg: 4, speed: 6, ability: 'stun-charge', color: '#ffb4a2', role: 'Stuns one activation' },
];

// The 7 enemy types, each with a distinct AI behaviour tag the engine runs:
// charger rushes, sniper keeps distance, tank holds, venomist poisons,
// flanker circles to hills/forest, bombard splashes, boss roars and pushes.
export const ENEMIES = [
  { id: 'cutthroat', name: 'Cutthroat', glyph: 'c', hp: 11, move: 5, range: 1, dmg: 5, speed: 8, ability: null, behavior: 'charger', color: '#ef476f' },
  { id: 'arbalist', name: 'Arbalist', glyph: 'a', hp: 10, move: 3, range: 3, dmg: 5, speed: 6, ability: null, behavior: 'sniper', color: '#f78c6b' },
  { id: 'bulwark', name: 'Bulwark', glyph: 'b', hp: 20, move: 3, range: 1, dmg: 6, speed: 3, ability: 'brace', behavior: 'tank', color: '#c77dff' },
  { id: 'venomist', name: 'Venomist', glyph: 'v', hp: 10, move: 4, range: 3, dmg: 3, speed: 7, ability: 'venom-dart', behavior: 'venomist', color: '#80ed99' },
  { id: 'skirmisher', name: 'Skirmisher', glyph: 'k', hp: 11, move: 6, range: 2, dmg: 4, speed: 9, ability: null, behavior: 'flanker', color: '#ffd60a' },
  { id: 'bombardier', name: 'Bombardier', glyph: 'o', hp: 11, move: 3, range: 4, dmg: 4, speed: 4, ability: 'bombard', behavior: 'bombard', color: '#ff9e6d' },
  { id: 'warlord', name: 'Warlord', glyph: '★', hp: 30, move: 4, range: 2, dmg: 7, speed: 6, ability: 'war-roar', behavior: 'boss', color: '#ff3860' },
];
export const classById = (id) => CLASSES.find((c) => c.id === id);
export const enemyById = (id) => ENEMIES.find((e) => e.id === id);

// The 9 maps: 10x7 terrain rows, player spawns (left), enemy roster (right).
// Squad composition rotates so all 8 classes take the field across the run;
// later maps field 6, the finale fields all 8 against the Warlord.
export const MAPS = [
  { name: 'First Kick', objective: 'Defeat all 4 enemies', squad: ['vanguard', 'ranger', 'scout', 'medic', 'lancer'],
    rows: ['..........', '..f....f..', '....##....', '.^......^.', '....##....', '..f....f..', '..........'],
    foes: [['cutthroat', 8, 1], ['cutthroat', 8, 5], ['arbalist', 9, 3], ['skirmisher', 7, 3]] },
  { name: 'Forest Ledger', objective: 'Defeat all 5 enemies', squad: ['warden', 'ranger', 'mortar', 'scout', 'sapper'],
    rows: ['.ff....ff.', '.f..~~..f.', '....~~....', '..f....f..', '....~~....', '.f..~~..f.', '.ff....ff.'],
    foes: [['arbalist', 8, 0], ['cutthroat', 7, 3], ['venomist', 9, 3], ['cutthroat', 7, 5], ['skirmisher', 8, 6]] },
  { name: 'Hill Account', objective: 'Defeat all 5 enemies', squad: ['vanguard', 'mortar', 'lancer', 'medic', 'warden'],
    rows: ['....^^....', '..f.^^.f..', '..........', '.##....##.', '..........', '..f....f..', '....^^....'],
    foes: [['bulwark', 7, 3], ['arbalist', 8, 1], ['arbalist', 8, 5], ['cutthroat', 6, 3], ['venomist', 9, 3]] },
  { name: 'The Narrow Audit', objective: 'Defeat all 6 enemies', squad: ['scout', 'lancer', 'ranger', 'sapper', 'vanguard'],
    rows: ['....#.....', '..f.#..f..', '....#.....', '..........', '....#.....', '..f.#..f..', '....#.....'],
    foes: [['cutthroat', 6, 1], ['cutthroat', 6, 5], ['bombardier', 9, 3], ['skirmisher', 7, 3], ['arbalist', 8, 0], ['venomist', 8, 6]] },
  { name: 'Drowned Columns', objective: 'Defeat all 6 enemies', squad: ['mortar', 'warden', 'medic', 'ranger', 'scout'],
    rows: ['..~....~..', '..~.ff.~..', '..~....~..', '....##....', '..~....~..', '..~.ff.~..', '..~....~..'],
    foes: [['bulwark', 7, 3], ['bombardier', 9, 1], ['venomist', 8, 5], ['cutthroat', 6, 2], ['cutthroat', 6, 4], ['arbalist', 9, 6]] },
  { name: 'Crossfire Census', objective: 'Defeat all 6 enemies', squad: ['lancer', 'sapper', 'vanguard', 'mortar', 'medic'],
    rows: ['.f......f.', '...####...', '.f......f.', '....^^....', '.f......f.', '...####...', '.f......f.'],
    foes: [['arbalist', 8, 0], ['arbalist', 8, 6], ['bombardier', 9, 3], ['bulwark', 7, 3], ['skirmisher', 6, 2], ['skirmisher', 6, 4]] },
  { name: 'Six Against the Ledger', objective: 'Defeat all 7 enemies', squad: ['vanguard', 'ranger', 'warden', 'lancer', 'sapper', 'scout'],
    rows: ['..........', '.##.ff.##.', '..........', '..~.^^.~..', '..........', '.##.ff.##.', '..........'],
    foes: [['cutthroat', 7, 0], ['cutthroat', 7, 6], ['venomist', 8, 2], ['bombardier', 9, 3], ['bulwark', 7, 3], ['arbalist', 8, 4], ['skirmisher', 6, 3]] },
  { name: 'The Recoil Court', objective: 'Defeat all 7 enemies', squad: ['mortar', 'medic', 'scout', 'warden', 'ranger', 'lancer'],
    rows: ['.#......#.', '.#..ff..#.', '....ff....', '.^......^.', '....ff....', '.#..ff..#.', '.#......#.'],
    foes: [['bulwark', 7, 2], ['bulwark', 7, 4], ['bombardier', 9, 0], ['bombardier', 9, 6], ['venomist', 8, 3], ['cutthroat', 6, 3], ['arbalist', 9, 3]] },
  { name: 'Warlord of the Last Tile', objective: 'Defeat the Warlord and all 7 guards', squad: ['vanguard', 'ranger', 'mortar', 'medic', 'scout', 'warden', 'lancer', 'sapper'],
    rows: ['....##....', '..f....f..', '....^^....', '.~~....~~.', '....^^....', '..f....f..', '....##....'],
    foes: [['warlord', 8, 3], ['bulwark', 7, 2], ['bulwark', 7, 4], ['bombardier', 9, 1], ['venomist', 9, 5], ['cutthroat', 6, 1], ['cutthroat', 6, 5], ['arbalist', 9, 3]] },
];

// The 12 draft upgrades: after each won map, pick 1 of 3. apply() mutates
// the run modifiers object the engine reads on every later map.
export const UPGRADES = [
  { id: 'plating', name: 'Plating', desc: 'All classes +3 max HP', apply: (m) => { m.hpBonus += 3; } },
  { id: 'heavy-rounds', name: 'Heavy Rounds', desc: 'All classes +1 damage', apply: (m) => { m.dmgBonus += 1; } },
  { id: 'long-boots', name: 'Long Boots', desc: 'All classes +1 move', apply: (m) => { m.moveBonus += 1; } },
  { id: 'recoil-boots', name: 'Recoil Boots', desc: 'Self-recoil never crashes you', apply: (m) => { m.noSelfCrash = true; } },
  { id: 'push-springs', name: 'Push Springs', desc: 'Your pushes crash for +2', apply: (m) => { m.crashBonus += 2; } },
  { id: 'field-kit', name: 'Field Kit', desc: 'Squad heals 6 between maps', apply: (m) => { m.healBetween += 6; } },
  { id: 'scope', name: 'Long Scope', desc: 'Ranged classes +1 range', apply: (m) => { m.rangeBonus += 1; } },
  { id: 'aegis', name: 'Aegis Charm', desc: 'Start each map with 4 shield', apply: (m) => { m.startShield += 4; } },
  { id: 'quick-hands', name: 'Quick Hands', desc: 'Ability cooldowns -1 (min 1)', apply: (m) => { m.cdBonus += 1; } },
  { id: 'crit-lens', name: 'Crit Lens', desc: '20% chance of +3 damage', apply: (m) => { m.critChance += 0.2; } },
  { id: 'swift-banner', name: 'Swift Banner', desc: 'All classes +1 speed (turn order)', apply: (m) => { m.speedBonus += 1; } },
  { id: 'salvage', name: 'Salvage Rights', desc: '+40 score per enemy defeated', apply: (m) => { m.scorePerKill += 40; } },
];

// The 16 feats: checked against run counters after every action.
export const FEATS = [
  { id: 'first-blood', name: 'First Blood', desc: 'Defeat 1 enemy', test: (c) => c.kills >= 1 },
  { id: 'crash-course', name: 'Crash Course', desc: 'Deal 1 crash damage', test: (c) => c.crashes >= 1 },
  { id: 'wall-ledger', name: 'Wall Ledger', desc: 'Deal 10 crash damage total', test: (c) => c.crashDamage >= 10 },
  { id: 'recoil-kill', name: 'Recoil Kill', desc: 'Kill with a crash', test: (c) => c.crashKills >= 1 },
  { id: 'push-25', name: 'Push 25', desc: 'Push foes 25 tiles total', test: (c) => c.pushes >= 25 },
  { id: 'clean-map', name: 'Clean Map', desc: 'Win a map losing nobody', test: (c) => c.cleanMaps >= 1 },
  { id: 'three-maps', name: 'Three Maps', desc: 'Clear 3 maps', test: (c) => c.mapsWon >= 3 },
  { id: 'six-maps', name: 'Six Maps', desc: 'Clear 6 maps', test: (c) => c.mapsWon >= 6 },
  { id: 'campaign', name: 'Last Tile', desc: 'Beat the Warlord finale', test: (c) => c.mapsWon >= 9 },
  { id: 'medic-30', name: 'Field Surgeon', desc: 'Heal 30 HP total', test: (c) => c.healed >= 30 },
  { id: 'stunner', name: 'Stunner', desc: 'Stun 3 enemies', test: (c) => c.stuns >= 3 },
  { id: 'splash-10', name: 'Splash Account', desc: 'Hit 10 foes with splash', test: (c) => c.splashHits >= 10 },
  { id: 'hill-shot', name: 'Hill Shot', desc: 'Attack from a hill 5 times', test: (c) => c.hillShots >= 5 },
  { id: 'forest-guard', name: 'Forest Guard', desc: 'Take 10 hits in forest cover', test: (c) => c.coverHits >= 10 },
  { id: 'ten-kills', name: 'Ten Kills', desc: 'Defeat 10 enemies', test: (c) => c.kills >= 10 },
  { id: 'thirty-kills', name: 'Thirty Kills', desc: 'Defeat 30 enemies', test: (c) => c.kills >= 30 },
];

export const INVENTORY = {
  classes: CLASSES.length, enemies: ENEMIES.length, abilities: ABILITIES.length,
  maps: MAPS.length, upgrades: UPGRADES.length, feats: FEATS.length,
  terrain: Object.keys(TERRAIN).length,
};
