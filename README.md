# Recoil Line: every shot kicks shooter and target 1 tile apart, walls deal crash damage — 8 classes, 9 maps, 12 abilities, 7 enemy types, 16 feats

[![make.fun competition](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/agetity/recoil-line-tactics/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/agetity/recoil-line-tactics/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game for the
[make.fun best turn-based tactics game competition](https://make.fun/c/best-turn-based-tactics-game-20261213-1600).

**The one rule:** every attack kicks **both** units 1 tile apart — the target
is pushed away from the shooter, and the shooter recoils the opposite way.
A kick blocked by a wall, water, the map edge or another unit deals **crash
damage** instead (target +3, shooter +2). Firing from a corner hurts you;
lining a foe up against a wall turns your shot into a weapon. Anchored units
do not recoil. Position is ammunition.

Turn order is per-unit by Speed, shown in the top strip. On your activation
you move (gold tiles, terrain costs) and attack once (red-ringed foes, with a
damage/push/crash forecast and both recoil arrows drawn before you commit).
Forest gives cover, hills give range and damage, walls and water are crash
hazards. Win each map by defeating every enemy, draft 1 of 3 upgrades, and
work through **8 classes, 9 maps, 12 abilities, 7 enemy types, 16 feats and
12 draft upgrades**, ending with the Warlord and his 7 guards.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static file server, e.g. `node serve.ts`). No build step, no network,
no dependencies.

- **Click gold tile** — move · **click red-ringed foe** — attack (recoil!)
- **Space / Ability button** — arm signature ability, then click the target
- **Arrows / WASD** — cursor · **Enter** — confirm / wait · **Tab** — cycle foe
- **H** — help · **T** — roster, enemies & feats · **M** — mute · **R** — restart

## Layout

- `game/index.html` + `game/styles.css` — the 1280×720 stage
- `game/js/catalog.js` — all countable content as data: 8 classes, 7 enemy
  types, 12 abilities, 9 maps, 12 upgrades, 16 feats, 5 terrain kinds
- `game/js/engine.js` — DOM-free core: grid, turn order, move/range, the
  recoil rule, crash damage, enemy AI behaviours, draft, feats, playtest bot
- `game/js/renderer.js` — canvas board, turn-order strip, HUD panel with
  forecast + recoil arrows, menu, draft, roster, help, end screens
- `game/js/audio.js` — WebAudio synth: shots, crashes, heals, win/lose
- `game/js/main.js` — mouse + keyboard input, AI pacing, seeded shot states
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game in a browser (`shots.json` lists
  the states)

## License

MIT — see `LICENSE`.
