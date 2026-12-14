// Recoil Line renderer: one 1280x720 canvas, every screen drawn from engine
// state. Cover-first design: grid, both forces, HP, turn order, objective,
// move/range highlights and the recoil arrows all share one frame.
import { COLS, ROWS, activeUnit, aliveSide, reachableTiles, forecast, terrainAt, dist, abilityById } from './engine.js';
import { MAPS, CLASSES, ENEMIES, ABILITIES, UPGRADES, FEATS, TERRAIN } from './catalog.js';

export const TILE = 70;
export const BOARD_X = 24;
export const BOARD_Y = 128;
export const PANEL_X = 740;

const C = { bg: '#101827', panel: '#1a2438', panel2: '#222f49', ink: '#f2f5fb', dim: '#a9b6cc',
  player: '#2ec4b6', enemy: '#ef476f', gold: '#ffd166', orange: '#ff9e6d', cyan: '#8ecae6',
  move: 'rgba(255,209,102,0.38)', danger: 'rgba(239,71,111,0.45)' };

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, s, x, y, size, color, bold, align) {
  ctx.fillStyle = color || C.ink;
  ctx.font = `${bold ? '700 ' : ''}${size}px system-ui, sans-serif`;
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function wrap(ctx, s, x, y, maxW, size, color, lineH) {
  const words = s.split(' '); let line = '', yy = y;
  ctx.font = `${size}px system-ui, sans-serif`;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { text(ctx, line, x, yy, size, color); line = ''; yy += lineH; }
    line += w + ' ';
  }
  if (line) text(ctx, line.trim(), x, yy, size, color);
  return yy + lineH;
}
export function drawButton(ctx, buttons, id, x, y, w, h, label, accent) {
  ctx.fillStyle = accent ? '#0f766e' : C.panel2; rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = accent ? C.player : '#3b4c70'; ctx.lineWidth = 2; rr(ctx, x, y, w, h, 10); ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2, 19, C.ink, true, 'center');
  buttons.push({ id, x, y, w, h });
}

function drawUnit(ctx, u, active) {
  const cx = BOARD_X + u.x * TILE + TILE / 2, cy = BOARD_Y + u.y * TILE + TILE / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 24, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = u.color;
  ctx.beginPath(); ctx.arc(cx, cy, 25, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = active ? 5 : 3;
  ctx.strokeStyle = active ? C.gold : (u.side === 'player' ? C.player : C.enemy);
  ctx.beginPath(); ctx.arc(cx, cy, 25, 0, Math.PI * 2); ctx.stroke();
  text(ctx, u.glyph, cx, cy + 1, 26, '#101827', true, 'center');
  // HP bar + numbers, readable at contact-sheet size
  const bw = 56, bx = cx - bw / 2, by = cy + 28;
  ctx.fillStyle = '#0b0f18'; ctx.fillRect(bx, by, bw, 9);
  ctx.fillStyle = u.hp / u.maxHp > 0.4 ? '#57cc5e' : '#ff5964';
  ctx.fillRect(bx, by, bw * Math.max(0, u.hp / u.maxHp), 9);
  if (u.shield > 0) { ctx.fillStyle = C.cyan; ctx.fillRect(bx, by - 5, bw * Math.min(1, u.shield / 8), 4); }
  text(ctx, `${u.hp}`, cx, by - 12, 15, '#ffffff', true, 'center');
  const tags = [];
  if (u.poison > 0) tags.push('☠');
  if (u.stun > 0) tags.push('✦');
  if (u.anchored > 0) tags.push('⚓');
  if (tags.length) text(ctx, tags.join(''), cx + 24, cy - 22, 16, C.gold, true, 'center');
}

function arrow(ctx, x1, y1, x2, y2, color, label) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath(); ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - 14 * Math.cos(a - 0.45), y2 - 14 * Math.sin(a - 0.45));
  ctx.lineTo(x2 - 14 * Math.cos(a + 0.45), y2 - 14 * Math.sin(a + 0.45));
  ctx.closePath(); ctx.fill();
  if (label) text(ctx, label, (x1 + x2) / 2, (y1 + y2) / 2 - 14, 15, color, true, 'center');
}

function drawBoard(ctx, view) {
  const { run } = view; const b = run.battle; const active = activeUnit(run);
  const terrainColors = { plain: ['#2c3e57', '#31465f'], forest: ['#1e4634', '#234f3a'],
    hill: ['#5b4a2f', '#665434'], wall: ['#4a4a58', '#52525f'], water: ['#14507a', '#175a88'] };
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const t = terrainAt(b, x, y);
    ctx.fillStyle = terrainColors[t.id][(x + y) % 2];
    ctx.fillRect(BOARD_X + x * TILE, BOARD_Y + y * TILE, TILE, TILE);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1;
    ctx.strokeRect(BOARD_X + x * TILE, BOARD_Y + y * TILE, TILE, TILE);
    if (t.glyph) text(ctx, t.glyph, BOARD_X + x * TILE + TILE - 13, BOARD_Y + y * TILE + 13, 17, 'rgba(255,255,255,0.75)', true, 'center');
  }
  // Move-range highlight for the active player unit
  if (active && active.side === 'player' && !b.over && view.showRanges !== false) {
    const reach = reachableTiles(run, active, active.move - b.moved);
    ctx.fillStyle = C.move;
    for (const k of reach.keys()) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillRect(BOARD_X + x * TILE + 3, BOARD_Y + y * TILE + 3, TILE - 6, TILE - 6);
    }
    // Attackable foes get a red ring; the hovered/chosen foe shows recoil arrows
    for (const foe of aliveSide(b, 'enemy')) {
      if (dist(active, foe) <= active.range + (terrainAt(b, active.x, active.y).high ? 1 : 0)) {
        ctx.strokeStyle = C.enemy; ctx.lineWidth = 4;
        rr(ctx, BOARD_X + foe.x * TILE + 4, BOARD_Y + foe.y * TILE + 4, TILE - 8, TILE - 8, 8); ctx.stroke();
      }
    }
    const target = view.aimTarget && view.aimTarget.alive ? view.aimTarget : null;
    if (target && dist(active, target) <= active.range + (terrainAt(b, active.x, active.y).high ? 1 : 0)) {
      const dx = Math.sign(target.x - active.x), dy = Math.sign(target.y - active.y);
      const tx = BOARD_X + target.x * TILE + TILE / 2, ty = BOARD_Y + target.y * TILE + TILE / 2;
      const ax = BOARD_X + active.x * TILE + TILE / 2, ay = BOARD_Y + active.y * TILE + TILE / 2;
      const f = forecast(run, active, target, view.abilityArmed && active.ability ? abilityById(active.ability).kind : 'basic');
      arrow(ctx, tx, ty, tx + dx * 58, ty + dy * 58, C.orange, f.pushBlocked ? `CRASH +${f.crash}` : 'PUSH 1');
      if (active.anchored <= 0) arrow(ctx, ax, ay, ax - dx * 52, ay - dy * 52, C.cyan, 'RECOIL 1');
      else text(ctx, '⚓ ANCHORED', ax, ay - 42, 15, C.cyan, true, 'center');
    }
  }
  for (const u of b.units) if (u.alive) drawUnit(ctx, u, u === active);
}

function drawTurnOrder(ctx, run) {
  const b = run.battle;
  text(ctx, 'TURN ORDER', 24, 30, 16, C.dim, true);
  let x = 24;
  const upcoming = [];
  for (let i = 0; i < b.order.length; i++) {
    const u = b.order[(b.turnIdx + i) % b.order.length];
    if (u.alive) upcoming.push(u);
  }
  for (const u of upcoming.slice(0, 10)) {
    const isActive = u === activeUnit(run);
    ctx.fillStyle = isActive ? C.gold : C.panel2; rr(ctx, x, 44, 52, 52, 9); ctx.fill();
    ctx.strokeStyle = u.side === 'player' ? C.player : C.enemy; ctx.lineWidth = 3; rr(ctx, x, 44, 52, 52, 9); ctx.stroke();
    text(ctx, u.glyph, x + 26, 64, 22, isActive ? '#101827' : u.color, true, 'center');
    text(ctx, `${u.hp}hp`, x + 26, 86, 13, isActive ? '#101827' : C.dim, true, 'center');
    x += 58;
  }
  text(ctx, `Round ${b.round}`, x + 8, 70, 20, C.gold, true);
}

function drawPanel(ctx, view, buttons) {
  const { run } = view; const b = run.battle; const active = activeUnit(run);
  ctx.fillStyle = C.panel; rr(ctx, PANEL_X, 24, 516, 672, 16); ctx.fill();
  ctx.strokeStyle = '#33456b'; ctx.lineWidth = 2; rr(ctx, PANEL_X, 24, 516, 672, 16); ctx.stroke();
  const px = PANEL_X + 22;
  text(ctx, `MAP ${run.mapIndex + 1}/9 · ${b.map.name}`, px, 52, 24, C.gold, true);
  text(ctx, `Objective: ${b.map.objective}`, px, 82, 18, C.ink);
  text(ctx, `Score ${run.score} · Feats ${run.featsEarned.length}/16 · Enemies left ${aliveSide(b, 'enemy').length}`, px, 108, 17, C.dim);
  // Recoil rule banner: the one rule, always visible
  ctx.fillStyle = '#3a2a12'; rr(ctx, px, 124, 472, 58, 10); ctx.fill();
  ctx.strokeStyle = C.orange; ctx.lineWidth = 2; rr(ctx, px, 124, 472, 58, 10); ctx.stroke();
  text(ctx, 'RECOIL RULE: every shot kicks shooter + target', px + 14, 144, 18, C.orange, true);
  text(ctx, '1 tile apart. Blocked kick = crash damage.', px + 14, 166, 18, C.ink);
  let y = 206;
  if (active) {
    const ab = active.ability ? abilityById(active.ability) : null;
    text(ctx, `${active.side === 'player' ? '▶ YOUR' : '▶ ENEMY'} ${active.name}  HP ${active.hp}/${active.maxHp}${active.shield ? ' +' + active.shield + ' shield' : ''}`, px, y, 22, active.color, true); y += 30;
    text(ctx, `Move ${active.move - b.moved}/${active.move} · Range ${active.range} · Damage ${active.dmg} · Speed ${active.speed}`, px, y, 18, C.ink); y += 28;
    if (ab) { y = wrap(ctx, `${ab.name}${active.cd > 0 ? ` (ready in ${active.cd})` : ' READY'} — ${ab.desc}`, px, y, 470, 16, C.cyan, 21); y += 4; }
    const target = view.aimTarget && view.aimTarget.alive ? view.aimTarget : null;
    if (target && active.side === 'player') {
      const f = forecast(run, active, target, view.abilityArmed && ab ? ab.kind : 'basic');
      ctx.fillStyle = '#2b1530'; rr(ctx, px, y - 6, 472, 52, 10); ctx.fill();
      text(ctx, `Forecast vs ${target.name} (${target.hp}hp): ${f.dmg} dmg${f.cover ? ' after cover' : ''}`, px + 14, y + 12, 18, '#ffb4d9', true);
      text(ctx, f.pushBlocked ? `Push blocked → CRASH +${f.crash} · you recoil 1` : 'Push 1 tile · you recoil 1 tile', px + 14, y + 36, 17, C.orange, true);
      y += 60;
    }
  }
  if (b.over) {
    text(ctx, b.over === 'won' ? '★ MAP CLEARED ★' : '✖ SQUAD FALLEN', px, y + 6, 30, b.over === 'won' ? C.gold : C.enemy, true); y += 44;
  }
  // Battle log
  text(ctx, 'BATTLE LOG', px, y, 16, C.dim, true); y += 24;
  for (const line of run.log.slice(0, 6)) { y = wrap(ctx, '· ' + line, px, y, 470, 16, C.ink, 21); }
  // Buttons row
  const by = 612;
  if (!b.over && active && active.side === 'player') {
    const ab = active.ability ? abilityById(active.ability) : null;
    drawButton(ctx, buttons, 'ability', px, by, 228, 52,
      ab ? `${view.abilityArmed ? '★ ' : ''}Ability: ${ab.name}` : 'No ability', !!view.abilityArmed);
    drawButton(ctx, buttons, 'wait', px + 244, by, 228, 52, 'Wait / End turn ⏎', true);
  } else if (b.over === 'lost') {
    drawButton(ctx, buttons, 'retry', px, by, 228, 52, 'Retry map (R)', true);
    drawButton(ctx, buttons, 'menu', px + 244, by, 228, 52, 'Campaign menu', false);
  } else {
    drawButton(ctx, buttons, 'help', px, by, 228, 52, 'Help (H)', false);
    drawButton(ctx, buttons, 'roster', px + 244, by, 228, 52, 'Roster & feats (T)', false);
  }
  text(ctx, 'Gold tile = move · red foe = attack · H help · M mute', px, 684, 15, C.dim);
}

function drawLegend(ctx) {
  const items = [['♣ Forest −2', '#234f3a'], ['▲ Hill +1 rng/dmg', '#665434'],
    ['▦ Wall crash', '#52525f'], ['≈ Water crash', '#175a88'], ['Gold = move', '#ffd166']];
  let x = 24;
  for (const [label, col] of items) {
    ctx.fillStyle = col; rr(ctx, x, 630, 20, 20, 5); ctx.fill();
    text(ctx, label, x + 26, 641, 15, C.ink);
    x += 26 + ctx.measureText(label).width + 18;
  }
  text(ctx, 'Keyboard: arrows/WASD move cursor · Enter confirm · Space ability · Tab next foe', 24, 676, 15, C.dim);
}

export function drawBattle(ctx, view) {
  const buttons = [];
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, 1280, 720);
  drawTurnOrder(ctx, view.run);
  drawBoard(ctx, view);
  drawLegend(ctx);
  drawPanel(ctx, view, buttons);
  if (view.banner) {
    ctx.fillStyle = 'rgba(10,14,24,0.88)'; rr(ctx, 120, 300, 520, 84, 14); ctx.fill();
    ctx.strokeStyle = C.gold; ctx.lineWidth = 3; rr(ctx, 120, 300, 520, 84, 14); ctx.stroke();
    text(ctx, view.banner, 380, 342, 30, C.gold, true, 'center');
  }
  if (view.cursor) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    rr(ctx, BOARD_X + view.cursor.x * TILE + 2, BOARD_Y + view.cursor.y * TILE + 2, TILE - 4, TILE - 4, 8); ctx.stroke();
  }
  return buttons;
}

export function drawMenu(ctx, view) {
  const buttons = [];
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, 1280, 720);
  text(ctx, 'RECOIL LINE', 640, 66, 64, C.gold, true, 'center');
  text(ctx, 'Every shot kicks shooter and target 1 tile apart — walls deal crash damage.', 640, 116, 24, C.orange, true, 'center');
  text(ctx, '8 classes · 9 maps · 12 abilities · 7 enemy types · 16 feats · 12 draft upgrades', 640, 150, 21, C.cyan, true, 'center');
  // Campaign map list (left) and class roster (right): countable inventory
  ctx.fillStyle = C.panel; rr(ctx, 40, 182, 560, 420, 16); ctx.fill();
  text(ctx, 'CAMPAIGN — 9 MAPS', 68, 214, 22, C.gold, true);
  MAPS.forEach((m, i) => {
    text(ctx, `${i + 1}. ${m.name}`, 68, 248 + i * 38, 19, i === 8 ? C.enemy : C.ink, i === 8);
    text(ctx, `${m.foes.length} foes · squad ${m.squad.length}`, 420, 248 + i * 38, 17, C.dim);
  });
  ctx.fillStyle = C.panel; rr(ctx, 640, 182, 600, 420, 16); ctx.fill();
  text(ctx, '8 CLASSES (rotate across maps)', 668, 214, 22, C.gold, true);
  CLASSES.forEach((c, i) => {
    const y = 248 + i * 42;
    ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(688, y, 16, 0, Math.PI * 2); ctx.fill();
    text(ctx, c.glyph, 688, y + 1, 17, '#101827', true, 'center');
    text(ctx, `${c.name} — ${c.role}`, 716, y - 9, 18, C.ink, true);
    text(ctx, `HP ${c.hp} · Move ${c.move} · Range ${c.range} · Dmg ${c.dmg} · ${abilityById(c.ability).name}`, 716, y + 13, 15, C.dim);
  });
  drawButton(ctx, buttons, 'start', 440, 622, 400, 58, '▶ START CAMPAIGN (Enter)', true);
  text(ctx, 'Mouse + keyboard · H help · M mute · win a map, draft 1 of 3 upgrades, beat the Warlord', 640, 700, 16, C.dim, false, 'center');
  return buttons;
}

export function drawDraft(ctx, view) {
  const buttons = [];
  drawBattle(ctx, { ...view, banner: null });
  ctx.fillStyle = 'rgba(8,12,20,0.9)'; ctx.fillRect(0, 0, 1280, 720);
  text(ctx, '★ MAP CLEARED — DRAFT 1 UPGRADE ★', 640, 92, 40, C.gold, true, 'center');
  text(ctx, `Score ${view.run.score} · Feats ${view.run.featsEarned.length}/16 · Next: Map ${view.run.mapIndex + 2}/9 ${MAPS[view.run.mapIndex + 1].name}`, 640, 138, 21, C.cyan, true, 'center');
  (view.run.draft || []).forEach((up, i) => {
    const x = 90 + i * 380;
    ctx.fillStyle = C.panel; rr(ctx, x, 190, 340, 300, 18); ctx.fill();
    ctx.strokeStyle = C.player; ctx.lineWidth = 3; rr(ctx, x, 190, 340, 300, 18); ctx.stroke();
    text(ctx, `${i + 1}`, x + 170, 238, 40, C.gold, true, 'center');
    text(ctx, up.name, x + 170, 300, 30, C.ink, true, 'center');
    wrap(ctx, up.desc, x + 36, 356, 268, 21, C.dim, 28);
    drawButton(ctx, buttons, 'draft:' + i, x + 50, 516, 240, 54, `Take ${up.name}`, true);
  });
  const taken = view.run.upgradesTaken.map((id) => UPGRADES.find((u) => u.id === id).name).join(', ') || 'none yet';
  text(ctx, `Upgrades taken: ${taken}`, 640, 640, 18, C.dim, false, 'center');
  text(ctx, 'Keys 1-3 or click · squad HP carries over (+field kit healing)', 640, 676, 16, C.dim, false, 'center');
  return buttons;
}

export function drawEnd(ctx, view, won) {
  const buttons = [];
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, 1280, 720);
  text(ctx, won ? '★ WARLORD DEFEATED — CAMPAIGN WON ★' : '✖ THE SQUAD HAS FALLEN', 640, 110, 44, won ? C.gold : C.enemy, true, 'center');
  const c = view.run.counters;
  const lines = [
    `Final score ${view.run.score} · Maps cleared ${c.mapsWon}/9 · Feats ${view.run.featsEarned.length}/16`,
    `Enemies defeated ${c.kills} · Shots fired ${c.shots} · Pushes ${c.pushes} tiles`,
    `Crash damage dealt ${c.crashDamage} (${c.crashKills} crash kills) · Self-recoil moves ${c.recoilMoves}`,
    `Healing ${c.healed} HP · Stuns ${c.stuns} · Splash hits ${c.splashHits} · Clean maps ${c.cleanMaps}`,
    `Upgrades: ${view.run.upgradesTaken.map((id) => UPGRADES.find((u) => u.id === id).name).join(', ') || 'none'}`,
  ];
  lines.forEach((l, i) => text(ctx, l, 640, 190 + i * 44, 23, C.ink, i === 0, 'center'));
  text(ctx, 'FEATS EARNED', 640, 440, 20, C.gold, true, 'center');
  const names = FEATS.filter((f) => view.run.featsEarned.includes(f.id)).map((f) => f.name);
  wrap(ctx, names.length ? names.join(' · ') : 'none yet', 240, 478, 800, 19, C.cyan, 28);
  drawButton(ctx, buttons, 'restart', 340, 590, 280, 56, 'New campaign (R)', true);
  drawButton(ctx, buttons, 'menu', 660, 590, 280, 56, 'Campaign menu', false);
  return buttons;
}

export function drawHelp(ctx, view) {
  const buttons = [];
  ctx.fillStyle = 'rgba(8,12,20,0.94)'; ctx.fillRect(0, 0, 1280, 720);
  text(ctx, 'HOW TO PLAY — RECOIL LINE', 640, 60, 38, C.gold, true, 'center');
  const lines = [
    'THE ONE RULE: every attack kicks the target 1 tile away AND kicks the shooter 1 tile back.',
    'A kick into a wall, water, the edge or another unit deals crash damage instead (target +3, you +2).',
    'So firing from a corner hurts you; firing a foe toward a wall is a weapon. Anchored units do not recoil.',
    '',
    'Turn order (top strip) is per-unit by Speed. On your activation: move (blue tiles), then attack once.',
    'Click a red-ringed foe to attack; orange arrow = push/crash, cyan arrow = your recoil. Forecast is in the panel.',
    'Space / Ability button arms your signature ability (12 in the game), then click the target.',
    'Forest ♣: cover −2 damage, move cost 2.  Hill ▲: +1 range and +1 damage, move cost 2.',
    'Wall ▦ and Water ≈: impassable — and perfect crash hazards. Win by defeating every enemy on the map.',
    'After each map: draft 1 of 3 upgrades (12 in the pool). Squad HP carries over. 9 maps, Warlord finale.',
    '',
    'Keys: arrows/WASD cursor · Enter confirm · Space ability · Tab cycle foe · Esc cancel',
    'H help · T roster & feats · M mute · R restart map/campaign',
    `Inventory: ${CLASSES.length} classes · ${MAPS.length} maps · ${ABILITIES.length} abilities · ${ENEMIES.length} enemy types · ${FEATS.length} feats · ${UPGRADES.length} upgrades · ${Object.keys(TERRAIN).length} terrain kinds`,
  ];
  lines.forEach((l, i) => text(ctx, l, 110, 118 + i * 36, 20, i === 0 ? C.orange : C.ink, i === 0));
  drawButton(ctx, buttons, 'close', 520, 636, 240, 52, 'Close (H)', true);
  return buttons;
}

export function drawRoster(ctx, view) {
  const buttons = [];
  ctx.fillStyle = 'rgba(8,12,20,0.96)'; ctx.fillRect(0, 0, 1280, 720);
  text(ctx, 'ROSTER, ENEMIES & FEATS', 640, 48, 34, C.gold, true, 'center');
  text(ctx, '7 ENEMY TYPES (each with its own AI)', 60, 96, 20, C.enemy, true);
  ENEMIES.forEach((e, i) => {
    const y = 130 + i * 40;
    text(ctx, `${e.glyph} ${e.name} — ${e.behavior}`, 60, y, 19, e.color, true);
    text(ctx, `HP ${e.hp} · Mv ${e.move} · Rg ${e.range} · Dmg ${e.dmg}${e.ability ? ' · ' + abilityById(e.ability).name : ''}`, 300, y, 15, C.dim);
  });
  text(ctx, '12 ABILITIES', 60, 430, 20, C.cyan, true);
  ABILITIES.forEach((a, i) => {
    const col = i < 6 ? 60 : 660, y = 458 + (i % 6) * 32;
    text(ctx, `${a.name}: ${a.desc}`, col, y, 15, C.ink);
  });
  text(ctx, `16 FEATS — earned ${view.run.featsEarned.length}/16`, 690, 96, 20, C.gold, true);
  FEATS.forEach((f, i) => {
    const earned = view.run.featsEarned.includes(f.id);
    text(ctx, `${earned ? '★' : '☆'} ${f.name} — ${f.desc}`, 690, 130 + i * 19, 15, earned ? C.gold : C.dim);
  });
  drawButton(ctx, buttons, 'close', 520, 650, 240, 50, 'Close (T)', true);
  return buttons;
}
