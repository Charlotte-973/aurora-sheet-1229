// Aurora Sheet match flow: 4 ends, 8 stones per team per end, alternating
// throws with the hammer team last, hog-line rule, end scoring, hammer passing
// to the team that did not score, and a rival skip who throws back.
import { ENDS, HOUSE, SHEET, STONES_PER_END, TEAMS, WEIGHT } from './config.js';
import { anyMoving, makeStone, scoreEnd, speedOf, stepStones } from './physics.js';
import { chooseAiShot } from './ai.js';
import { drawGame } from './render.js';
import { ensureAudio, playBlank, playHit, playRelease, playScore, playSweepTick, setSlideSound } from './audio.js';

const canvas = document.getElementById('sheet');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
let rngState = (Number(params.get('seed')) || 7) >>> 0;
function rng() { rngState = (rngState * 1664525 + 1013904223) >>> 0; return rngState / 4294967296; }

const g = {
  mode: 'title', stones: [], end: 1, hammer: 0, turnTeam: 1,
  thrown: [0, 0], scores: [Array(ENDS).fill(null), Array(ENDS).fill(null)], total: [0, 0],
  aimAngle: 0, weight: WEIGHT.draw, spin: 0.45, mouse: { x: HOUSE.x, y: HOUSE.y },
  sweeping: false, sweepingStone: null, brushTrail: [], message: 'Welcome to the sheet.',
  banner: null, paused: false, showHelp: false, muted: false, time: 0,
  waitTimer: 0, bannerTimer: 0, activeStone: null, aiSweeps: false, sweepTick: 0,
};
let view = { scale: 1, ox: 0, oy: 0 };

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  view.scale = Math.min(canvas.width / 1280, canvas.height / 720);
  view.ox = (canvas.width - 1280 * view.scale) / 2;
  view.oy = (canvas.height - 720 * view.scale) / 2;
}
addEventListener('resize', resize);
resize();

function say(message) { g.message = message; status.textContent = message; }

function startMatch() {
  g.end = 1; g.hammer = 0;
  g.scores = [Array(ENDS).fill(null), Array(ENDS).fill(null)];
  g.total = [0, 0];
  startEnd();
}
function startEnd() {
  g.stones = []; g.thrown = [0, 0]; g.brushTrail = []; g.banner = null;
  g.turnTeam = 1 - g.hammer; // hammer throws last, so the other team leads off
  say(g.hammer === 0 ? `End ${g.end}: you hold the hammer — Glacier leads off.` : `End ${g.end}: Glacier holds the hammer — you lead off.`);
  nextThrower();
}
function nextThrower() {
  g.activeStone = null; g.sweepingStone = null; g.sweeping = false;
  if (g.thrown[0] >= STONES_PER_END && g.thrown[1] >= STONES_PER_END) return finishEnd();
  if (g.turnTeam === 0) { g.mode = 'aim'; }
  else { g.mode = 'aiWait'; g.waitTimer = 1.0; say('Glacier skip is reading the ice…'); }
}
function throwStone(team, angle, weight, spin, call) {
  const stone = makeStone(team, SHEET.hackX + 24, SHEET.centreY);
  stone.vx = Math.cos(angle) * weight;
  stone.vy = Math.sin(angle) * weight;
  stone.spin = spin; stone.thrown = true; stone.touched = false;
  g.stones.push(stone);
  g.thrown[team]++;
  g.activeStone = stone;
  g.brushTrail = [];
  g.mode = 'sliding';
  g.aiSweeps = team === 1 && rng() < 0.55;
  say(call || `${TEAMS[team].name} throws stone ${g.thrown[team]} of ${STONES_PER_END}.`);
  if (!g.muted) playRelease();
}
function settleThrow() {
  const stone = g.activeStone;
  setSlideSound(0, false);
  // Hog-line rule: a thrown stone that stops short of the far hog line
  // without touching another stone is removed from play.
  if (stone && stone.live && !stone.touched && stone.x < SHEET.farHogX) {
    stone.live = false;
    say('Short of the hog line — that stone comes off.');
  }
  g.turnTeam = 1 - g.turnTeam;
  nextThrower();
}
function finishEnd() {
  const result = scoreEnd(g.stones);
  g.scores[0][g.end - 1] = result.team === 0 ? result.points : 0;
  g.scores[1][g.end - 1] = result.team === 1 ? result.points : 0;
  if (result.team >= 0) {
    g.total[result.team] += result.points;
    g.hammer = 1 - result.team; // scoring team gives up the hammer
    g.banner = { title: `${TEAMS[result.team].name} SCORES ${result.points}`, sub: `End ${g.end} done — ${TEAMS[g.hammer].name} takes the hammer. Score ${g.total[0]}–${g.total[1]}.` };
    if (!g.muted) playScore(result.points);
  } else {
    g.banner = { title: 'BLANK END', sub: `No stone counted. ${TEAMS[g.hammer].name} keeps the hammer. Score ${g.total[0]}–${g.total[1]}.` };
    if (!g.muted) playBlank();
  }
  say(g.banner.sub);
  g.mode = 'endScore'; g.bannerTimer = 3.2;
}

function update(dt) {
  g.time += dt;
  if (g.paused || shotMode) return;
  if (g.mode === 'aiWait') {
    g.waitTimer -= dt;
    if (g.waitTimer <= 0) {
      const shot = chooseAiShot(g.stones, 1, g.thrown[1], g.hammer === 1, rng);
      throwStone(1, shot.angle, shot.weight, shot.spin, `Glacier calls: ${shot.call}`);
    }
    return;
  }
  if (g.mode === 'endScore') {
    g.bannerTimer -= dt;
    if (g.bannerTimer <= 0) {
      g.banner = null;
      if (g.end >= ENDS) { g.mode = 'gameOver'; say(`Match over: Ember ${g.total[0]}, Glacier ${g.total[1]}.`); }
      else { g.end++; startEnd(); }
    }
    return;
  }
  if (g.mode !== 'sliding') return;
  const stone = g.activeStone;
  const playerSweeping = stone && stone.team === 0 && g.sweeping && speedOf(stone) > 25;
  const aiSweeping = stone && stone.team === 1 && g.aiSweeps && stone.x > SHEET.nearHogX && speedOf(stone) > 90;
  const sweeping = Boolean(playerSweeping || aiSweeping);
  g.sweepingStone = sweeping ? stone : null;
  if (sweeping && stone) {
    const sp = speedOf(stone) || 1;
    const fx = stone.x + (stone.vx / sp) * 30, fy = stone.y + (stone.vy / sp) * 30;
    const last = g.brushTrail[g.brushTrail.length - 1];
    if (!last || Math.hypot(fx - last.x, fy - last.y) > 7) {
      g.brushTrail.push({ x: fx, y: fy, a: Math.atan2(stone.vy, stone.vx) });
      if (g.brushTrail.length > 130) g.brushTrail.shift();
    }
    g.sweepTick -= dt;
    if (g.sweepTick <= 0 && !g.muted) { playSweepTick(); g.sweepTick = 0.16; }
  }
  // Sub-step so fast takeouts cannot tunnel through a stone.
  const steps = 4;
  for (let i = 0; i < steps; i++) {
    stepStones(g.stones, dt / steps, sweeping, (strength) => {
      if (stone) stone.touched = true;
      if (!g.muted) playHit(strength);
    });
  }
  if (!g.muted) setSlideSound(stone ? speedOf(stone) : 0, sweeping);
  if (!anyMoving(g.stones)) settleThrow();
}

// ---- input: mouse aims, wheel/W-S weight, A-D curl, click throws, hold sweeps
function toGame(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  return { x: (px - view.ox) / view.scale, y: (py - view.oy) / view.scale };
}
canvas.addEventListener('mousemove', (event) => {
  g.mouse = toGame(event);
  if (g.mode === 'aim') g.aimAngle = Math.atan2(g.mouse.y - SHEET.centreY, Math.max(60, g.mouse.x - SHEET.hackX));
});
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  g.weight = Math.max(WEIGHT.min, Math.min(WEIGHT.max, g.weight - Math.sign(event.deltaY) * 9));
}, { passive: false });
canvas.addEventListener('mousedown', () => {
  ensureAudio();
  if (g.mode === 'title' || g.mode === 'gameOver') { startMatch(); return; }
  if (g.mode === 'aim' && !g.paused) throwStone(0, g.aimAngle, g.weight, g.spin);
  else if (g.mode === 'sliding') g.sweeping = true;
});
addEventListener('mouseup', () => { g.sweeping = false; });
addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === ' ') { event.preventDefault(); ensureAudio(); if (g.mode === 'sliding') g.sweeping = true; }
  else if (key === 'enter') { ensureAudio(); if (g.mode === 'title' || g.mode === 'gameOver') startMatch(); else if (g.mode === 'aim') throwStone(0, g.aimAngle, g.weight, g.spin); }
  else if (key === 'a' || key === 'arrowleft') g.spin = Math.max(-1, g.spin - 0.15);
  else if (key === 'd' || key === 'arrowright') g.spin = Math.min(1, g.spin + 0.15);
  else if (key === 'w' || key === 'arrowup') g.weight = Math.min(WEIGHT.max, g.weight + 9);
  else if (key === 's' || key === 'arrowdown') g.weight = Math.max(WEIGHT.min, g.weight - 9);
  else if (key === 'h') g.showHelp = !g.showHelp;
  else if (key === 'p') g.paused = !g.paused;
  else if (key === 'm') { g.muted = !g.muted; setSlideSound(0, false); say(g.muted ? 'Sound off.' : 'Sound on.'); }
  else if (key === 'r') startMatch();
});
addEventListener('keyup', (event) => { if (event.key === ' ') g.sweeping = false; });

// ---- staged scenes for screenshots: real game state, frozen mid-action
function stageStone(team, x, y, angle = 0) {
  const s = makeStone(team, x, y); s.angle = angle; s.thrown = true; g.stones.push(s); return s;
}
function stageBrushTrail(x0, y0, x1, y1, bend) {
  g.brushTrail = [];
  for (let i = 0; i <= 42; i++) {
    const t = i / 42;
    g.brushTrail.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * bend, a: Math.atan2(y1 - y0, x1 - x0) });
  }
}
function stageScene(kind) {
  g.time = 1.35;
  g.scores = [[2, 0, null, null], [0, 2, null, null]];
  g.total = [2, 2]; g.end = 3; g.hammer = 1; g.thrown = [5, 5]; g.turnTeam = 0;
  // A lived-in house: guards out front, both colours counting, one frozen pair.
  stageStone(1, 828, 318, 0.7); stageStone(0, 856, 438, 2.2);
  stageStone(0, 986, 332, 0.4); stageStone(1, 1046, 352, 1.9);
  stageStone(0, 1028, 402, 2.8); stageStone(1, 962, 428, 0.9);
  stageStone(0, 1086, 300, 1.4); stageStone(1, 1104, 448, 2.6);
  stageStone(1, 918, 492, 0.2); stageStone(0, 1062, 478, 3.4);
  if (kind === 'start') {
    g.mode = 'title'; g.thrown = [5, 5];
    g.end = 1; g.hammer = 0; g.total = [0, 0];
    g.scores = [Array(ENDS).fill(null), Array(ENDS).fill(null)];
    stageBrushTrail(560, 470, 830, 430, -34);
    say('Four ends under the aurora. Closest stone scores.');
  } else if (kind === 'play') {
    g.mode = 'sliding';
    const runner = stageStone(0, 724, 402, 0.8);
    runner.vx = 238; runner.vy = -26; runner.spin = 0.55;
    g.activeStone = runner; g.sweepingStone = runner; g.sweeping = true;
    g.weight = 356; g.spin = 0.55;
    stageBrushTrail(430, 486, 752, 398, -42);
    say('End 3: Ember sweeps the draw in — Glacier holds the hammer.');
  } else if (kind === 'aim') {
    g.mode = 'aim'; g.weight = 468; g.spin = -0.8;
    g.aimAngle = Math.atan2(352 - SHEET.centreY, 1046 - SHEET.hackX);
    g.mouse = { x: 1046, y: 352 };
    stageBrushTrail(520, 300, 806, 322, 26);
    say('End 3: takeout weight on the Glacier stone in the four-foot.');
  } else if (kind === 'end') {
    g.mode = 'endScore'; g.end = 4; g.hammer = 0; g.thrown = [8, 8];
    g.scores = [[2, 0, 1, 2], [0, 2, 0, 0]]; g.total = [5, 2];
    stageStone(0, 1014, 366, 1.1); stageStone(0, 1052, 404, 2.4);
    stageBrushTrail(600, 452, 900, 410, -30);
    g.banner = { title: 'EMBER SCORES 2', sub: 'Final end done — Ember takes the hammer. Score 5–2.' };
    say(g.banner.sub);
  }
}
if (shotMode) stageScene(shotMode);
else { stageScene('start'); g.mode = 'title'; }

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#050d1d'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  drawGame(ctx, g);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
