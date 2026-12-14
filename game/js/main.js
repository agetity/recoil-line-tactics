// Recoil Line main: input (mouse + keyboard), screen routing, enemy AI
// pacing, and deterministic ?shot= states staged through the real engine.
import { newRun, startMap, activeUnit, aliveSide, moveUnit, attack, useSupportAbility,
  endActivation, aiTakeTurn, botTakeTurn, takeUpgrade, unitAt, dist, abilityById, COLS, ROWS } from './engine.js';
import { drawBattle, drawMenu, drawDraft, drawEnd, drawHelp, drawRoster, TILE, BOARD_X, BOARD_Y } from './renderer.js';
import { sfx, toggleMute, isMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');
const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

let run = newRun(seed);
let screen = 'menu'; // menu | battle | draft | defeat | campaign-won
let overlay = null;  // help | roster
let buttons = [];
let aimTarget = null;
let abilityArmed = false;
let banner = null;
let cursor = { x: 1, y: 3 };
let aiTimer = null;

function syncScreen() {
  if (run.phase === 'draft') screen = 'draft';
  else if (run.phase === 'defeat') screen = 'defeat';
  else if (run.phase === 'campaign-won') screen = 'campaign-won';
  else if (run.battle) screen = 'battle';
}
function view() { return { run, aimTarget, abilityArmed, banner, cursor: screen === 'battle' ? cursor : null }; }
function render() {
  if (overlay === 'help') buttons = drawHelp(ctx, view());
  else if (overlay === 'roster') buttons = drawRoster(ctx, view());
  else if (screen === 'menu') buttons = drawMenu(ctx, view());
  else if (screen === 'draft') buttons = drawDraft(ctx, view());
  else if (screen === 'defeat') buttons = drawEnd(ctx, view(), false);
  else if (screen === 'campaign-won') buttons = drawEnd(ctx, view(), true);
  else buttons = drawBattle(ctx, view());
}

function defaultAim() {
  const active = activeUnit(run);
  aimTarget = null; abilityArmed = false;
  if (active && active.side === 'player' && run.battle && !run.battle.over) {
    const foes = aliveSide(run.battle, 'enemy').filter((f) => dist(active, f) <= active.range);
    if (foes.length) aimTarget = foes.sort((a, b) => a.hp - b.hp)[0];
    cursor = { x: active.x, y: active.y };
  }
}

function afterAction(sound) {
  const ev = run.battle && run.battle.lastEvent;
  if (sound) sound();
  else if (ev && ev.type === 'attack') sfx.shot();
  syncScreen();
  if (screen === 'draft') sfx.draft();
  if (screen === 'campaign-won') sfx.win();
  if (screen === 'defeat') sfx.lose();
  defaultAim(); render(); scheduleAi();
}

function scheduleAi() {
  if (shot) return; // screenshot states are frozen
  clearTimeout(aiTimer);
  const active = activeUnit(run);
  if (screen === 'battle' && active && active.side === 'enemy' && !run.battle.over) {
    aiTimer = setTimeout(() => { aiTakeTurn(run); afterAction(); }, 650);
  }
}

function startCampaign() {
  run = newRun(seed);
  startMap(run, 0);
  banner = 'MAP 1 — EVERY SHOT KICKS BOTH WAYS';
  setTimeout(() => { banner = null; render(); }, 2200);
  syncScreen(); defaultAim(); render(); scheduleAi();
}

function playerClickTile(x, y) {
  const active = activeUnit(run);
  if (!active || active.side !== 'player' || run.battle.over) return;
  const clicked = unitAt(run.battle, x, y);
  const ability = active.ability ? abilityById(active.ability) : null;
  if (abilityArmed && ability) {
    if (ability.kind === 'mend' && clicked && clicked.side === 'player') {
      if (useSupportAbility(run, active, clicked)) { abilityArmed = false; afterAction(sfx.heal); return; }
    }
    if (['dash', 'anchor'].includes(ability.kind)) {
      if (useSupportAbility(run, active, active)) { abilityArmed = false; afterAction(sfx.ability); return; }
    }
    if (clicked && clicked.side === 'enemy') {
      if (attack(run, active, clicked, true)) { abilityArmed = false; afterAction(); return; }
    }
  }
  if (clicked && clicked.side === 'enemy') {
    if (dist(active, clicked) <= active.range + 1) {
      if (attack(run, active, clicked, false)) { afterAction(); return; }
    }
    aimTarget = clicked; render(); return;
  }
  if (moveUnit(run, active, x, y)) { sfx.move(); defaultAim(); render(); return; }
  cursor = { x, y }; render();
}

function handleButton(id) {
  if (id === 'start' || id === 'restart') startCampaign();
  else if (id === 'menu') { screen = 'menu'; overlay = null; render(); }
  else if (id === 'help') { overlay = 'help'; render(); }
  else if (id === 'roster') { overlay = 'roster'; render(); }
  else if (id === 'close') { overlay = null; render(); }
  else if (id === 'wait') { endActivation(run); sfx.turn(); afterAction(); }
  else if (id === 'ability') {
    const active = activeUnit(run);
    const ability = active && active.ability ? abilityById(active.ability) : null;
    if (ability && ['dash', 'anchor'].includes(ability.kind) && active.cd === 0) {
      if (useSupportAbility(run, active, active)) afterAction(sfx.ability);
    } else { abilityArmed = !abilityArmed; sfx.ability(); render(); }
  } else if (id === 'retry') {
    const idx = run.mapIndex;
    run.carryHp = {};
    startMap(run, idx); syncScreen(); defaultAim(); render(); scheduleAi();
  } else if (id.startsWith('draft:')) {
    const pick = run.draft[Number(id.split(':')[1])];
    if (pick && takeUpgrade(run, pick.id)) { banner = `MAP ${run.mapIndex + 1} — ${run.battle.map.name.toUpperCase()}`; setTimeout(() => { banner = null; render(); }, 2000); afterAction(sfx.draft); }
  }
}

canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (1280 / rect.width);
  const y = (e.clientY - rect.top) * (720 / rect.height);
  const btn = buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (btn) { handleButton(btn.id); return; }
  if (screen === 'battle' && !overlay) {
    const tx = Math.floor((x - BOARD_X) / TILE), ty = Math.floor((y - BOARD_Y) / TILE);
    if (tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS) { cursor = { x: tx, y: ty }; playerClickTile(tx, ty); }
  }
});
canvas.addEventListener('mousemove', (e) => {
  if (screen !== 'battle' || overlay || shot) return;
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (1280 / rect.width);
  const y = (e.clientY - rect.top) * (720 / rect.height);
  const tx = Math.floor((x - BOARD_X) / TILE), ty = Math.floor((y - BOARD_Y) / TILE);
  if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return;
  const hovered = unitAt(run.battle, tx, ty);
  if (hovered && hovered.side === 'enemy' && hovered !== aimTarget) { aimTarget = hovered; render(); }
});

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'm') { toggleMute(); banner = isMuted() ? 'MUTED' : 'SOUND ON'; render(); setTimeout(() => { banner = null; render(); }, 900); return; }
  if (k === 'h') { overlay = overlay === 'help' ? null : 'help'; render(); return; }
  if (k === 't') { overlay = overlay === 'roster' ? null : 'roster'; render(); return; }
  if (overlay) { if (k === 'escape') { overlay = null; render(); } return; }
  if (screen === 'menu' && (k === 'enter' || k === ' ')) { startCampaign(); return; }
  if (screen === 'draft' && ['1', '2', '3'].includes(k)) { handleButton('draft:' + (Number(k) - 1)); return; }
  if ((screen === 'defeat' || screen === 'campaign-won') && k === 'r') { startCampaign(); return; }
  if (screen !== 'battle') return;
  if (k === 'r') { handleButton('retry'); return; }
  if (k === 'escape') { abilityArmed = false; render(); return; }
  if (k === ' ' || k === 'spacebar') { e.preventDefault(); handleButton('ability'); return; }
  if (k === 'enter') {
    const active = activeUnit(run);
    if (active && active.side === 'player') {
      if (cursor.x === active.x && cursor.y === active.y) handleButton('wait');
      else playerClickTile(cursor.x, cursor.y);
    }
    return;
  }
  if (k === 'tab') {
    e.preventDefault();
    const foes = aliveSide(run.battle, 'enemy');
    if (foes.length) {
      const i = foes.indexOf(aimTarget);
      aimTarget = foes[(i + 1) % foes.length];
      cursor = { x: aimTarget.x, y: aimTarget.y }; render();
    }
    return;
  }
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    e.preventDefault();
    cursor = { x: Math.max(0, Math.min(COLS - 1, cursor.x + moves[k][0])),
               y: Math.max(0, Math.min(ROWS - 1, cursor.y + moves[k][1])) };
    const hovered = unitAt(run.battle, cursor.x, cursor.y);
    if (hovered && hovered.side === 'enemy') aimTarget = hovered;
    render();
  }
});

// --- Deterministic screenshot states, staged by playing the real engine ---
function playActivations(n) {
  for (let i = 0; i < n && run.battle && !run.battle.over; i++) {
    const active = activeUnit(run);
    if (!active) break;
    if (active.side === 'enemy') aiTakeTurn(run); else botTakeTurn(run);
  }
}
function stageShot(name) {
  run = newRun(seed);
  if (name === 'menu') { screen = 'menu'; render(); return; }
  if (name === 'roster') {
    startMap(run, 3); playActivations(10); syncScreen(); overlay = 'roster'; render(); return;
  }
  if (name === 'cover') {
    // Mid-battle finale (map 9, 8 classes vs Warlord + 7 guards): play real
    // activations, stop on a player turn with a foe in range so move tiles,
    // red rings, forecast and both recoil arrows show in one frame.
    startMap(run, 8);
    for (let i = 0; i < 40 && run.battle && !run.battle.over; i++) {
      const active = activeUnit(run);
      if (i >= 6 && active && active.side === 'player'
        && aliveSide(run.battle, 'enemy').some((f) => dist(active, f) <= active.range)) break;
      playActivations(1);
    }
    syncScreen(); defaultAim();
    render(); return;
  }
  if (name === 'crash') {
    // Play until a crash has happened, then show the log + board as proof.
    startMap(run, 0);
    for (let i = 0; i < 80 && run.battle && !run.battle.over; i++) {
      playActivations(1);
      const a = activeUnit(run);
      if (run.counters.crashes >= 1 && a && a.side === 'player'
        && aliveSide(run.battle, 'enemy').some((f) => dist(a, f) <= a.range)) break;
    }
    syncScreen(); defaultAim();
    render(); return;
  }
  if (name === 'draft') {
    // Win map 1 with the bot (retrying seeds internally is not needed: the
    // greedy bot is strong on map 1), landing on the real draft screen.
    startMap(run, 0);
    for (let i = 0; i < 300 && run.phase === 'battle'; i++) playActivations(1);
    syncScreen(); render(); return;
  }
  startMap(run, 0); syncScreen(); defaultAim(); render();
}

if (shot) stageShot(shot);
else { screen = 'menu'; render(); }
