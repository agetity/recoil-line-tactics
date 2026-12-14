// Recoil Line engine: DOM-free core. Grid tactics where every attack kicks
// BOTH shooter and target 1 tile apart; a blocked kick is crash damage.
// Turn order is per-unit by speed. The browser UI and the headless playtest
// bot both drive this same code, so screenshot states are real game states.
import { TERRAIN, MAPS, CLASSES, ENEMIES, ABILITIES, UPGRADES, FEATS, classById, enemyById, abilityById } from './catalog.js';

export const COLS = 10;
export const ROWS = 7;
export const CRASH_TARGET = 3; // damage when a pushed foe hits wall/water/unit
export const CRASH_SELF = 2;   // damage when your own recoil is blocked

// Deterministic seeded RNG (mulberry32) so ?seed= states reproduce exactly.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)); // Chebyshev
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const sign = (n) => (n > 0 ? 1 : n < 0 ? -1 : 0);

export function freshMods() {
  return { hpBonus: 0, dmgBonus: 0, moveBonus: 0, rangeBonus: 0, speedBonus: 0,
    noSelfCrash: false, crashBonus: 0, healBetween: 0, startShield: 0,
    cdBonus: 0, critChance: 0, scorePerKill: 0 };
}
export function freshCounters() {
  return { kills: 0, crashes: 0, crashDamage: 0, crashKills: 0, pushes: 0,
    cleanMaps: 0, mapsWon: 0, healed: 0, stuns: 0, splashHits: 0,
    hillShots: 0, coverHits: 0, recoilMoves: 0, selfCrashes: 0, shots: 0 };
}

// A whole campaign run: map index, draft upgrades taken, feats earned, score.
export function newRun(seed) {
  return { seed, rng: makeRng(seed), mapIndex: 0, mods: freshMods(),
    counters: freshCounters(), featsEarned: [], upgradesTaken: [],
    score: 0, carryHp: {}, phase: 'menu', battle: null, draft: null, log: [] };
}

let nextUid = 1;
function makeUnit(side, def, x, y, mods) {
  const ranged = def.range > 1;
  return { uid: nextUid++, side, defId: def.id, name: def.name, glyph: def.glyph,
    color: def.color, x, y, alive: true,
    maxHp: def.hp + (side === 'player' ? mods.hpBonus : 0),
    hp: def.hp + (side === 'player' ? mods.hpBonus : 0),
    move: def.move + (side === 'player' ? mods.moveBonus : 0),
    range: def.range + (side === 'player' && ranged ? mods.rangeBonus : 0),
    dmg: def.dmg + (side === 'player' ? mods.dmgBonus : 0),
    speed: def.speed + (side === 'player' ? mods.speedBonus : 0),
    ability: def.ability, behavior: def.behavior || null,
    shield: side === 'player' ? mods.startShield : 0,
    cd: 0, poison: 0, stun: 0, anchored: 0, roarBuff: 0, acted: false };
}

// Start map i of the run: build units, sort the turn order by speed.
export function startMap(run, mapIndex) {
  const map = MAPS[mapIndex];
  run.mapIndex = mapIndex;
  const units = [];
  const spawns = [[1, 1], [1, 5], [0, 3], [1, 3], [0, 1], [0, 5], [2, 2], [2, 4]];
  map.squad.forEach((cid, i) => {
    const u = makeUnit('player', classById(cid), spawns[i][0], spawns[i][1], run.mods);
    const carry = run.carryHp[cid];
    if (carry !== undefined) u.hp = Math.min(u.maxHp, Math.max(1, carry + run.mods.healBetween));
    units.push(u);
  });
  for (const [eid, x, y] of map.foes) units.push(makeUnit('enemy', enemyById(eid), x, y, run.mods));
  const order = [...units].sort((a, b) => b.speed - a.speed || a.uid - b.uid);
  run.battle = { map, units, order, turnIdx: 0, round: 1, over: null,
    moved: 0, acted: false, lastEvent: null, playerLost: 0, killsThisMap: 0 };
  run.phase = 'battle';
  run.log = [`Map ${mapIndex + 1}/9 — ${map.name}: ${map.objective}.`];
  beginActivation(run);
  return run.battle;
}

export const unitAt = (battle, x, y) => battle.units.find((u) => u.alive && u.x === x && u.y === y) || null;
export const terrainAt = (battle, x, y) => TERRAIN[battle.map.rows[y][x]];
export const activeUnit = (run) => (run.battle && !run.battle.over ? run.battle.order[run.battle.turnIdx] : null);
export const aliveSide = (battle, side) => battle.units.filter((u) => u.alive && u.side === side);

function log(run, text) { run.log.unshift(text); if (run.log.length > 40) run.log.pop(); }

function checkFeats(run) {
  for (const f of FEATS) {
    if (!run.featsEarned.includes(f.id) && f.test(run.counters)) {
      run.featsEarned.push(f.id); run.score += 50;
      log(run, `Feat earned: ${f.name} (+50)`);
    }
  }
}

function dealDamage(run, target, amount, source, isCrash) {
  if (!target.alive || amount <= 0) return 0;
  let left = amount;
  if (target.shield > 0) { const absorbed = Math.min(target.shield, left); target.shield -= absorbed; left -= absorbed; }
  target.hp -= left;
  if (isCrash && source && source.side === 'player') {
    run.counters.crashes += 1; run.counters.crashDamage += amount;
  }
  if (target.hp <= 0) {
    target.hp = 0; target.alive = false;
    if (target.side === 'enemy') {
      run.counters.kills += 1; run.battle.killsThisMap += 1;
      run.score += 100 + run.mods.scorePerKill;
      if (isCrash) run.counters.crashKills += 1;
    } else run.battle.playerLost += 1;
    log(run, `${target.name} is defeated${isCrash ? ' by the crash' : ''}!`);
  }
  return amount;
}

// One recoil kick: move unit 1 tile along (dx,dy); if blocked, crash damage.
function kick(run, unit, dx, dy, crashDamage, source) {
  if (dx === 0 && dy === 0) return 'none';
  const nx = unit.x + dx, ny = unit.y + dy;
  const blocked = !inBounds(nx, ny) || terrainAt(run.battle, nx, ny).moveCost >= 99 || unitAt(run.battle, nx, ny);
  if (blocked) {
    dealDamage(run, unit, crashDamage, source, true);
    return 'crash';
  }
  unit.x = nx; unit.y = ny;
  return 'moved';
}

function checkBattleEnd(run) {
  const b = run.battle;
  if (!b || b.over) return;
  if (aliveSide(b, 'enemy').length === 0) {
    b.over = 'won'; run.counters.mapsWon += 1;
    if (b.playerLost === 0) run.counters.cleanMaps += 1;
    run.score += 250 + Math.max(0, 120 - b.round * 10);
    for (const u of aliveSide(b, 'player')) run.carryHp[u.defId] = u.hp;
    log(run, `Map cleared in round ${b.round}!`);
    run.phase = run.mapIndex >= MAPS.length - 1 ? 'campaign-won' : 'draft';
    if (run.phase === 'draft') rollDraft(run);
  } else if (aliveSide(b, 'player').length === 0) {
    b.over = 'lost'; run.phase = 'defeat';
    log(run, 'The squad has fallen.');
  }
  checkFeats(run);
}

function rollDraft(run) {
  const pool = UPGRADES.filter((u) => !run.upgradesTaken.includes(u.id));
  const picks = [];
  const copy = [...pool];
  while (picks.length < 3 && copy.length) {
    picks.push(copy.splice(Math.floor(run.rng() * copy.length), 1)[0]);
  }
  run.draft = picks;
}
export function takeUpgrade(run, upgradeId) {
  const up = UPGRADES.find((u) => u.id === upgradeId);
  if (!up || run.phase !== 'draft') return false;
  up.apply(run.mods); run.upgradesTaken.push(up.id); run.draft = null;
  log(run, `Drafted upgrade: ${up.name}`);
  startMap(run, run.mapIndex + 1);
  return true;
}

// Reachable tiles for the active unit (Dijkstra over terrain move costs).
export function reachableTiles(run, unit, budget) {
  const b = run.battle;
  const best = new Map([[key(unit.x, unit.y), 0]]);
  const queue = [[unit.x, unit.y, 0]];
  while (queue.length) {
    const [x, y, cost] = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      const t = terrainAt(b, nx, ny);
      if (t.moveCost >= 99 || unitAt(b, nx, ny)) continue;
      const nc = cost + t.moveCost;
      if (nc > budget) continue;
      if (best.has(key(nx, ny)) && best.get(key(nx, ny)) <= nc) continue;
      best.set(key(nx, ny), nc); queue.push([nx, ny, nc]);
    }
  }
  best.delete(key(unit.x, unit.y));
  return best; // Map "x,y" -> move cost
}

export function moveUnit(run, unit, x, y) {
  const b = run.battle;
  if (!b || b.over || unit !== activeUnit(run)) return false;
  const reach = reachableTiles(run, unit, unit.move - b.moved);
  const cost = reach.get(key(x, y));
  if (cost === undefined) return false;
  unit.x = x; unit.y = y; b.moved += cost;
  b.lastEvent = { type: 'move', unit: unit.name, x, y };
  return true;
}

// Damage forecast shown in the HUD before committing: cover, hill, crit.
export function forecast(run, attacker, target, abilityKind) {
  const b = run.battle;
  let dmg = attacker.dmg + (attacker.roarBuff > 0 ? 1 : 0);
  const cover = terrainAt(b, target.x, target.y).cover;
  if (cover && abilityKind !== 'pierce') dmg = Math.max(1, dmg - cover);
  if (terrainAt(b, attacker.x, attacker.y).high) dmg += 1;
  const dx = sign(target.x - attacker.x), dy = sign(target.y - attacker.y);
  const pushBlocked = abilityKind === 'pull' ? false
    : !inBounds(target.x + dx, target.y + dy)
      || terrainAt(b, target.x + dx, target.y + dy).moveCost >= 99
      || !!unitAt(b, target.x + dx, target.y + dy);
  return { dmg, cover, pushBlocked, crash: pushBlocked ? CRASH_TARGET + (attacker.side === 'player' ? run.mods.crashBonus : 0) : 0 };
}

// The core action. Basic attack and offensive abilities all obey recoil:
// target kicked away from shooter, shooter kicked the opposite way.
export function attack(run, attacker, target, useAbility) {
  const b = run.battle;
  if (!b || b.over || attacker !== activeUnit(run) || b.acted) return false;
  if (!target.alive || target.side === attacker.side) return false;
  const ability = useAbility && attacker.ability ? abilityById(attacker.ability) : null;
  if (useAbility && (!ability || attacker.cd > 0)) return false;
  const kind = ability ? ability.kind : 'basic';
  const rangeBonus = terrainAt(b, attacker.x, attacker.y).high ? 1 : 0;
  if (dist(attacker, target) > attacker.range + rangeBonus) return false;
  const f = forecast(run, attacker, target, kind);
  let dmg = f.dmg;
  if (attacker.side === 'player' && run.rng() < run.mods.critChance) { dmg += 3; log(run, 'Critical hit!'); }
  if (terrainAt(b, attacker.x, attacker.y).high && attacker.side === 'player') run.counters.hillShots += 1;
  if (terrainAt(b, target.x, target.y).cover && target.side === 'player') run.counters.coverHits += 1;
  run.counters.shots += 1;
  const from = { x: attacker.x, y: attacker.y };
  log(run, `${attacker.name} ${ability ? 'uses ' + ability.name + ' on' : 'attacks'} ${target.name} for ${dmg}${f.cover && kind !== 'pierce' ? ' (forest cover)' : ''}.`);
  dealDamage(run, target, dmg, attacker, false);
  if (kind === 'splash') {
    for (const u of b.units) {
      if (u.alive && u.side !== attacker.side && u !== target && dist(u, target) <= 1) {
        dealDamage(run, u, 3, attacker, false);
        if (attacker.side === 'player') run.counters.splashHits += 1;
        log(run, `Splash hits ${u.name} for 3.`);
      }
    }
    if (attacker.side === 'player') run.counters.splashHits += 1;
  }
  if (kind === 'stun' && target.alive) { target.stun = 1; if (attacker.side === 'player') run.counters.stuns += 1; log(run, `${target.name} is stunned.`); }
  if (kind === 'venom' && target.alive) { target.poison = 2; log(run, `${target.name} is poisoned.`); }
  // THE RECOIL RULE: target kicked away (or pulled), shooter kicked back.
  const dx = sign(target.x - from.x), dy = sign(target.y - from.y);
  const crashBonus = attacker.side === 'player' ? run.mods.crashBonus : 0;
  if (target.alive) {
    if (kind === 'pull') {
      const r = kick(run, target, -dx, -dy, CRASH_TARGET, attacker);
      log(run, r === 'moved' ? `${target.name} is pulled 1 tile closer.` : `${target.name} cannot be pulled.`);
    } else {
      const steps = kind === 'slam' ? 2 : 1;
      for (let i = 0; i < steps && target.alive; i++) {
        const r = kick(run, target, dx, dy, CRASH_TARGET + crashBonus, attacker);
        if (r === 'moved') { if (attacker.side === 'player') run.counters.pushes += 1; }
        else { log(run, `${target.name} crashes for ${CRASH_TARGET + crashBonus}!`); break; }
      }
    }
  }
  if (attacker.alive && attacker.anchored <= 0) {
    const selfCrash = attacker.side === 'player' && run.mods.noSelfCrash ? 0 : CRASH_SELF;
    const r = kick(run, attacker, -dx, -dy, selfCrash, null);
    if (r === 'moved') run.counters.recoilMoves += 1;
    else if (r === 'crash') { run.counters.selfCrashes += 1; log(run, `${attacker.name} recoils into a crash for ${selfCrash}!`); }
  } else if (attacker.alive) log(run, `${attacker.name} is anchored: no self-recoil.`);
  if (ability) attacker.cd = Math.max(1, ability.cd - (attacker.side === 'player' ? run.mods.cdBonus : 0));
  b.acted = true;
  b.lastEvent = { type: 'attack', attacker: attacker.name, target: target.name, dmg, kind, from };
  checkBattleEnd(run); checkFeats(run);
  return true;
}

// Non-attack abilities: mend an ally, dash, anchor/brace, war roar.
export function useSupportAbility(run, unit, allyTarget) {
  const b = run.battle;
  if (!b || b.over || unit !== activeUnit(run) || b.acted || !unit.ability || unit.cd > 0) return false;
  const ability = abilityById(unit.ability);
  if (ability.kind === 'mend') {
    const t = allyTarget && allyTarget.alive && allyTarget.side === unit.side ? allyTarget : unit;
    if (dist(unit, t) > 3) return false;
    const healed = Math.min(7, t.maxHp - t.hp);
    t.hp += healed; run.counters.healed += healed;
    log(run, `${unit.name} mends ${t.name} for ${healed} HP.`);
  } else if (ability.kind === 'dash') {
    b.moved = Math.max(0, b.moved - 3);
    log(run, `${unit.name} dashes (+3 move).`);
    unit.cd = Math.max(1, ability.cd - run.mods.cdBonus);
    b.lastEvent = { type: 'dash', unit: unit.name };
    return true; // dash does not consume the attack
  } else if (ability.kind === 'anchor') {
    unit.shield += unit.side === 'player' ? 5 : 6; unit.anchored = 2;
    log(run, `${unit.name} anchors (+shield, no self-recoil).`);
  } else if (ability.kind === 'roar') {
    for (const u of aliveSide(b, unit.side)) u.roarBuff = 2;
    log(run, `${unit.name} roars: allies +1 damage.`);
  } else return false;
  unit.cd = Math.max(1, ability.cd - (unit.side === 'player' ? run.mods.cdBonus : 0));
  b.acted = true;
  b.lastEvent = { type: 'support', unit: unit.name, kind: ability.kind };
  checkFeats(run);
  return true;
}

function beginActivation(run) {
  const b = run.battle;
  b.moved = 0; b.acted = false;
  const u = activeUnit(run);
  if (!u) return;
  if (u.poison > 0) { u.poison -= 1; dealDamage(run, u, 2, null, false); log(run, `Poison ticks on ${u.name} for 2.`); }
  if (u.cd > 0) u.cd -= 1;
  if (u.anchored > 0) u.anchored -= 1;
  if (u.roarBuff > 0) u.roarBuff -= 1;
  checkBattleEnd(run);
}

// End the active unit's activation; advance the visible turn order,
// skipping the dead and the stunned, wrapping into a new round.
export function endActivation(run) {
  const b = run.battle;
  if (!b || b.over) return;
  for (let guard = 0; guard < 64; guard++) {
    b.turnIdx += 1;
    if (b.turnIdx >= b.order.length) { b.turnIdx = 0; b.round += 1; }
    const u = b.order[b.turnIdx];
    if (!u.alive) continue;
    if (u.stun > 0) { u.stun -= 1; log(run, `${u.name} is stunned and skips.`); continue; }
    break;
  }
  beginActivation(run);
  // Poison may have killed the new active unit at activation start.
  const u = activeUnit(run);
  if (u && !u.alive && !b.over) endActivation(run);
}

// --- Enemy AI: behaviour tags from the catalog, all through engine actions.
export function aiTakeTurn(run) {
  const b = run.battle;
  const unit = activeUnit(run);
  if (!unit || unit.side !== 'enemy' || b.over) return false;
  const foes = aliveSide(b, 'player');
  if (!foes.length) return false;
  const ability = unit.ability ? abilityById(unit.ability) : null;
  // Support first: brace when hurt, roar when allies are up.
  if (ability && unit.cd === 0 && ability.kind === 'anchor' && unit.hp < unit.maxHp * 0.7) {
    useSupportAbility(run, unit, unit); endActivation(run); return true;
  }
  if (ability && unit.cd === 0 && ability.kind === 'roar' && aliveSide(b, 'enemy').length >= 3) {
    useSupportAbility(run, unit, unit); endActivation(run); return true;
  }
  const target = [...foes].sort((p, q) => (p.hp - q.hp) || (dist(unit, p) - dist(unit, q)))[0];
  const inRange = (u, t) => dist(u, t) <= u.range + (terrainAt(b, u.x, u.y).high ? 1 : 0);
  if (!inRange(unit, target)) {
    const reach = reachableTiles(run, unit, unit.move);
    let bestTile = null, bestScore = -Infinity;
    for (const [k, cost] of reach) {
      const [x, y] = k.split(',').map(Number);
      const d = dist({ x, y }, target);
      let score = -d * 10 - cost;
      if (d <= unit.range) score += 50;
      if (unit.behavior === 'sniper' || unit.behavior === 'bombard') score -= Math.abs(d - unit.range) * 6;
      if (unit.behavior === 'flanker') { const t = terrainAt(b, x, y); if (t.high) score += 14; if (t.cover) score += 10; }
      if (unit.behavior === 'tank') score -= Math.abs(x - unit.x) * 2; // holds ground
      if (terrainAt(b, x, y).cover) score += 5;
      if (score > bestScore) { bestScore = score; bestTile = [x, y]; }
    }
    if (bestTile) moveUnit(run, unit, bestTile[0], bestTile[1]);
  }
  const targets = foes.filter((t) => t.alive && inRange(unit, t));
  if (targets.length && !b.acted) {
    const pick = targets.sort((p, q) => p.hp - q.hp)[0];
    const useAb = !!(ability && unit.cd === 0 && ['splash', 'venom'].includes(ability.kind));
    attack(run, unit, pick, useAb);
  }
  if (!b.over) endActivation(run);
  return true;
}

// Greedy player policy for the headless playtest (and ?shot= staging):
// move into range of the weakest foe, prefer crash-pushes, mend the hurt.
export function botTakeTurn(run) {
  const b = run.battle;
  const unit = activeUnit(run);
  if (!unit || unit.side !== 'player' || b.over) return false;
  const foes = aliveSide(b, 'enemy');
  if (!foes.length) return false;
  const ability = unit.ability ? abilityById(unit.ability) : null;
  if (ability && unit.cd === 0 && ability.kind === 'mend') {
    const hurt = aliveSide(b, 'player').filter((u) => u.hp <= u.maxHp - 5 && dist(unit, u) <= 3)
      .sort((p, q) => p.hp - q.hp)[0];
    if (hurt) { useSupportAbility(run, unit, hurt); endActivation(run); return true; }
  }
  if (ability && unit.cd === 0 && ability.kind === 'anchor' && unit.hp < unit.maxHp * 0.6) {
    useSupportAbility(run, unit, unit); endActivation(run); return true;
  }
  const inRange = (u, t) => dist(u, t) <= u.range + (terrainAt(b, u.x, u.y).high ? 1 : 0);
  const scoreTarget = (t) => {
    const f = forecast(run, unit, t, ability && unit.cd === 0 ? ability.kind : 'basic');
    return f.dmg + f.crash + (t.hp <= f.dmg + f.crash ? 30 : 0) - t.hp * 0.1;
  };
  let targets = foes.filter((t) => inRange(unit, t));
  if (!targets.length) {
    const reach = reachableTiles(run, unit, unit.move);
    let bestTile = null, bestScore = -Infinity;
    for (const [k] of reach) {
      const [x, y] = k.split(',').map(Number);
      const probe = { ...unit, x, y };
      const reachableFoes = foes.filter((t) => dist(probe, t) <= unit.range + (terrainAt(b, x, y).high ? 1 : 0));
      let score = -Math.min(...foes.map((t) => dist(probe, t))) * 4;
      if (reachableFoes.length) score += 60 + Math.max(...reachableFoes.map((t) => {
        const dx = sign(t.x - x), dy = sign(t.y - y);
        const blocked = !inBounds(t.x + dx, t.y + dy) || terrainAt(b, t.x + dx, t.y + dy).moveCost >= 99;
        return (blocked ? 12 : 0) - t.hp * 0.1;
      }));
      if (terrainAt(b, x, y).cover) score += 4;
      if (terrainAt(b, x, y).high) score += 4;
      if (score > bestScore) { bestScore = score; bestTile = [x, y]; }
    }
    if (bestTile) moveUnit(run, unit, bestTile[0], bestTile[1]);
    targets = foes.filter((t) => t.alive && inRange(unit, t));
  }
  if (targets.length && !b.acted) {
    const pick = targets.sort((p, q) => scoreTarget(q) - scoreTarget(p))[0];
    const useAb = !!(ability && unit.cd === 0 && ['slam', 'pierce', 'splash', 'pull', 'stun'].includes(ability.kind));
    attack(run, unit, pick, useAb);
  }
  if (!b.over) endActivation(run);
  return true;
}

export { MAPS, CLASSES, ENEMIES, ABILITIES, UPGRADES, FEATS, abilityById };
