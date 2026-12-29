// Canvas rendering for Aurora Sheet: a floodlit outdoor sheet under aurora,
// seen from above — pebbled ice, painted house, granite stones with coloured
// handles, a polished brush trail, and a scoreboard in the sport's own spirit.
import { ENDS, HOUSE, SHEET, STONE_R, TEAMS, VIEW, WEIGHT, shotNameFor } from './config.js';
import { previewPath, scoreEnd, speedOf } from './physics.js';

const PEBBLES = [];
{ let seed = 1234567; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) PEBBLES.push({ x: SHEET.left + rnd() * (SHEET.right - SHEET.left), y: SHEET.top + rnd() * (SHEET.bottom - SHEET.top), r: 0.8 + rnd() * 2.1, a: 0.10 + rnd() * 0.22 }); }
const STARS = [];
{ let seed = 987654; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 130; i++) STARS.push({ x: rnd() * VIEW.width, y: rnd() * VIEW.height, r: 0.6 + rnd() * 1.4, a: 0.25 + rnd() * 0.65 }); }

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, str, x, y, size, color, align = 'center', weight = 700) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawGame(ctx, g) {
  drawNight(ctx, g.time);
  drawSheet(ctx);
  drawBrushTrail(ctx, g);
  if (g.mode === 'aim' && !g.paused) drawAim(ctx, g);
  for (const s of g.stones) if (s.live) drawStone(ctx, s, g);
  if (g.sweepingStone) drawBroom(ctx, g);
  drawHud(ctx, g);
  drawMeters(ctx, g);
  if (g.banner) drawBanner(ctx, g);
  if (g.mode === 'title') drawTitle(ctx, g);
  if (g.mode === 'gameOver') drawGameOver(ctx, g);
  if (g.showHelp) drawHelp(ctx);
  if (g.paused) drawBannerText(ctx, 'PAUSED', 'Press P to resume · R restarts the match');
}

function drawNight(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#050d1d'); sky.addColorStop(0.55, '#0a1a30'); sky.addColorStop(1, '#06121f');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (const s of STARS) { ctx.globalAlpha = s.a; ctx.fillStyle = '#dfeaff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  // Aurora ribbons drifting over the top and bottom edges of the rink.
  const ribbons = [
    { y: 26, amp: 16, color: 'rgba(64,255,178,', w: 34, ph: 0 },
    { y: 52, amp: 20, color: 'rgba(80,190,255,', w: 26, ph: 2.1 },
    { y: 692, amp: 13, color: 'rgba(170,110,255,', w: 24, ph: 4.2 },
  ];
  for (const r of ribbons) {
    ctx.beginPath();
    for (let x = -20; x <= VIEW.width + 20; x += 24) {
      const y = r.y + Math.sin(x / 190 + r.ph + time * 0.25) * r.amp + Math.sin(x / 61 + r.ph) * 4;
      if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = r.color + '0.20)'; ctx.lineWidth = r.w; ctx.lineCap = 'round'; ctx.stroke();
    ctx.strokeStyle = r.color + '0.34)'; ctx.lineWidth = r.w * 0.42; ctx.stroke();
  }
  // Pine silhouettes along the far board.
  ctx.fillStyle = '#04101c';
  for (let x = 8; x < VIEW.width; x += 46) {
    const h = 26 + ((x * 37) % 17);
    ctx.beginPath(); ctx.moveTo(x, 132); ctx.lineTo(x + 11, 132 - h); ctx.lineTo(x + 22, 132); ctx.closePath(); ctx.fill();
  }
}

function drawSheet(ctx) {
  // Boards, then the ice.
  ctx.fillStyle = '#123a5c'; roundRect(ctx, SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28, 18); ctx.fill();
  ctx.fillStyle = '#1b5a8a'; roundRect(ctx, SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, 12, 6); ctx.fill();
  const ice = ctx.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  ice.addColorStop(0, '#dceef8'); ice.addColorStop(0.45, '#c4e2f2'); ice.addColorStop(0.8, '#d7ecf7'); ice.addColorStop(1, '#bcdcf0');
  ctx.fillStyle = ice; roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 10); ctx.fill();
  ctx.save(); roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 10); ctx.clip();
  // Floodlight sheen sweeping diagonally across the pebble.
  const sheen = ctx.createLinearGradient(240, SHEET.top, 900, SHEET.bottom);
  sheen.addColorStop(0, 'rgba(255,255,255,0)'); sheen.addColorStop(0.5, 'rgba(255,255,255,.20)'); sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen; ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  for (const p of PEBBLES) { ctx.globalAlpha = p.a; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  // Aurora reflected in the ice, plus the club name painted under the surface.
  for (const [y0, color] of [[210, 'rgba(64,255,178,.10)'], [252, 'rgba(80,190,255,.10)'], [520, 'rgba(170,110,255,.08)']]) {
    ctx.beginPath();
    for (let x = SHEET.left; x <= 860; x += 28) {
      const y = y0 + Math.sin(x / 150 + y0) * 18;
      if (x === SHEET.left) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = color; ctx.lineWidth = 26; ctx.lineCap = 'round'; ctx.stroke();
  }
  ctx.save();
  ctx.translate(300, SHEET.centreY + 128); ctx.rotate(-Math.PI / 2);
  text(ctx, 'A U R O R A   S H E E T', 0, 0, 26, 'rgba(20,96,143,.20)', 'center', 800);
  ctx.restore();
  // Distance ticks a skip reads the weight by.
  for (const [x, label] of [[520, 'halfway'], [690, 'front house +6']]) {
    ctx.strokeStyle = 'rgba(30,90,140,.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, SHEET.bottom - 26); ctx.lineTo(x, SHEET.bottom - 8); ctx.stroke();
    text(ctx, label, x, SHEET.bottom - 40, 12, 'rgba(25,70,105,.6)');
  }
  // Painted lines: centre, hog lines, tee and back lines.
  ctx.strokeStyle = 'rgba(30,90,140,.45)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(SHEET.left, SHEET.centreY); ctx.lineTo(SHEET.right, SHEET.centreY); ctx.stroke();
  ctx.strokeStyle = 'rgba(214,48,49,.75)'; ctx.lineWidth = 5;
  for (const x of [SHEET.nearHogX, SHEET.farHogX]) { ctx.beginPath(); ctx.moveTo(x, SHEET.top + 4); ctx.lineTo(x, SHEET.bottom - 4); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(30,90,140,.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(HOUSE.x, SHEET.top + 4); ctx.lineTo(HOUSE.x, SHEET.bottom - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(SHEET.backLineX, SHEET.top + 4); ctx.lineTo(SHEET.backLineX, SHEET.bottom - 4); ctx.stroke();
  // The house: teal twelve-foot, white, crimson four-foot, white button.
  const ringColors = ['#14608f', '#f4fafe', '#c62f3b', '#fbfdff'];
  HOUSE.radii.forEach((r, i) => {
    ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, 7);
    ctx.fillStyle = ringColors[i]; ctx.fill();
    ctx.strokeStyle = 'rgba(20,60,95,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  });
  ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, 4, 0, 7); ctx.fillStyle = '#14608f'; ctx.fill();
  // Hack: two footholds at the delivery end.
  ctx.fillStyle = '#28455e';
  roundRect(ctx, SHEET.hackX - 26, SHEET.centreY - 34, 34, 15, 5); ctx.fill();
  roundRect(ctx, SHEET.hackX - 26, SHEET.centreY + 19, 34, 15, 5); ctx.fill();
  text(ctx, 'HACK', SHEET.hackX - 9, SHEET.centreY + 62, 13, 'rgba(25,70,105,.75)');
  text(ctx, 'HOG LINE', SHEET.farHogX, SHEET.top + 20, 13, 'rgba(180,40,40,.8)');
  text(ctx, 'THE HOUSE', HOUSE.x, HOUSE.y - HOUSE.radii[0] - 18, 14, 'rgba(25,70,105,.85)');
  ctx.restore();
}

function drawBrushTrail(ctx, g) {
  if (g.brushTrail.length < 2) return;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // Polished streak the brush leaves: bright core, soft edges, bristle ticks.
  for (const [w, style] of [[42, 'rgba(255,255,255,.20)'], [27, 'rgba(255,255,255,.38)'], [13, 'rgba(255,255,255,.62)']]) {
    ctx.beginPath();
    g.brushTrail.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.strokeStyle = style; ctx.lineWidth = w; ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(120,190,230,.55)'; ctx.lineWidth = 2;
  for (let i = 2; i < g.brushTrail.length; i += 2) {
    const p = g.brushTrail[i];
    ctx.beginPath();
    ctx.moveTo(p.x - Math.sin(p.a) * 13, p.y + Math.cos(p.a) * 13);
    ctx.lineTo(p.x + Math.sin(p.a) * 13, p.y - Math.cos(p.a) * 13);
    ctx.stroke();
  }
  ctx.restore();
  const last = g.brushTrail[g.brushTrail.length - 1];
  if (g.mode === 'sliding') text(ctx, 'SWEEP!', last.x, last.y - 48, 17, '#0b5f8a');
}

function drawStone(ctx, s, g) {
  const team = TEAMS[s.team];
  ctx.save();
  ctx.beginPath(); ctx.ellipse(s.x + 4, s.y + 7, STONE_R, STONE_R * 0.72, 0, 0, 7);
  ctx.fillStyle = 'rgba(15,45,75,.30)'; ctx.fill();
  const granite = ctx.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, STONE_R + 2);
  granite.addColorStop(0, '#9fb4c4'); granite.addColorStop(0.55, '#5d7488'); granite.addColorStop(1, '#33475c');
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R, 0, 7); ctx.fillStyle = granite; ctx.fill();
  ctx.strokeStyle = 'rgba(10,30,50,.55)'; ctx.lineWidth = 1.5; ctx.stroke();
  // Granite speckle, fixed to the stone so it turns as the stone rotates.
  ctx.fillStyle = 'rgba(230,242,250,.5)';
  for (let i = 0; i < 9; i++) {
    const a = s.angle + i * 2.4, r = 4 + (i * 5) % 11;
    ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 1.1, 0, 7); ctx.fill();
  }
  // Coloured handle: a band and grip across the top, glowing on the shot stone.
  const counting = scoreEnd(g.stones).counting;
  if (counting[0] === s) { ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R + 5 + Math.sin(g.time * 4) * 1.5, 0, 7); ctx.strokeStyle = team.glow; ctx.lineWidth = 4; ctx.stroke(); }
  ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, 7); ctx.fillStyle = team.main; ctx.fill();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = team.light; roundRect(ctx, -9, -3.2, 18, 6.4, 3); ctx.fill();
  ctx.fillStyle = team.dark; ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, 7); ctx.fill();
  ctx.restore();
}

function drawBroom(ctx, g) {
  const s = g.sweepingStone;
  const speed = speedOf(s) || 1;
  const ux = s.vx / speed, uy = s.vy / speed;
  const sway = Math.sin(g.time * 26) * 15;
  const bx = s.x + ux * 34 - uy * sway, by = s.y + uy * 34 + ux * sway;
  ctx.save();
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - ux * 54 + uy * 26, by - uy * 54 - ux * 26); ctx.stroke();
  ctx.translate(bx, by); ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2);
  ctx.fillStyle = TEAMS[s.team].main; roundRect(ctx, -24, -7, 48, 14, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2;
  for (let x = -20; x <= 20; x += 5) { ctx.beginPath(); ctx.moveTo(x, 6); ctx.lineTo(x + Math.sin(g.time * 26) * 3, 15); ctx.stroke(); }
  ctx.restore();
}

function drawAim(ctx, g) {
  const from = { x: SHEET.hackX + 24, y: SHEET.centreY };
  const points = previewPath(from.x, from.y, g.aimAngle, g.weight, g.spin);
  points.forEach((p, i) => {
    if (i % 2) return;
    ctx.beginPath(); ctx.arc(p.x, p.y, 4.5 - Math.min(2.5, i / 26), 0, 7);
    ctx.fillStyle = `rgba(11,95,138,${0.85 - i / (points.length + 8)})`; ctx.fill();
  });
  const end = points[points.length - 1];
  if (end) {
    ctx.beginPath(); ctx.arc(end.x, end.y, STONE_R, 0, 7);
    ctx.strokeStyle = TEAMS[0].main; ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
    text(ctx, 'resting spot (ice only)', end.x, end.y - STONE_R - 14, 13, '#0b5f8a');
  }
  // Broom target the skip is holding up at the far end.
  const tx = HOUSE.x + Math.cos(g.aimAngle) * 0 + (g.mouse.x > SHEET.farHogX ? g.mouse.x : HOUSE.x);
  const ty = g.mouse.x > SHEET.farHogX ? g.mouse.y : HOUSE.y;
  ctx.strokeStyle = 'rgba(11,95,138,.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(tx, ty, 12, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(tx - 17, ty); ctx.lineTo(tx + 17, ty); ctx.moveTo(tx, ty - 17); ctx.lineTo(tx, ty + 17); ctx.stroke();
}

function drawHud(ctx, g) {
  // Scoreboard: ends across the top, totals, hammer, stones left.
  ctx.fillStyle = 'rgba(6,22,38,.88)'; roundRect(ctx, 56, 10, 1168, 114, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,255,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, 'AURORA SHEET', 92, 34, 21, '#bfe9ff', 'left', 800);
  text(ctx, `END ${Math.min(g.end, ENDS)} of ${ENDS}`, 92, 60, 17, '#ffd98a', 'left');
  // Message wraps to two short lines in its own column, clear of the grid.
  const words = g.message.split(' ');
  const lines = [''];
  for (const w of words) {
    if ((lines[lines.length - 1] + ' ' + w).trim().length > 42 && lines.length < 2) lines.push(w);
    else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + w).trim();
  }
  lines.forEach((l, i) => text(ctx, l, 92, 86 + i * 19, 13.5, '#e8f4ff', 'left', 600));
  // End-by-end grid.
  const gx = 624, gw = 44;
  text(ctx, 'END', gx - 64, 30, 13, '#8fc3e8');
  for (let e = 0; e < ENDS; e++) text(ctx, String(e + 1), gx + e * gw, 30, 15, e + 1 === g.end ? '#ffd98a' : '#8fc3e8');
  text(ctx, 'TOTAL', gx + ENDS * gw + 22, 30, 13, '#8fc3e8');
  TEAMS.forEach((team, t) => {
    const y = 58 + t * 36;
    ctx.fillStyle = team.main; ctx.beginPath(); ctx.arc(gx - 104, y, 10, 0, 7); ctx.fill();
    text(ctx, team.name, gx - 88, y, 15, '#ffffff', 'left', 800);
    for (let e = 0; e < ENDS; e++) {
      const v = g.scores[t][e];
      text(ctx, v === null ? '·' : String(v), gx + e * gw, y, 18, '#e8f4ff');
    }
    text(ctx, String(g.total[t]), gx + ENDS * gw + 22, y, 24, '#ffd98a', 'center', 800);
    if (g.hammer === t) drawHammer(ctx, gx + ENDS * gw + 72, y, team.light);
    // Stones still to throw this end.
    for (let i = 0; i < 8 - g.thrown[t]; i++) {
      ctx.fillStyle = team.main; ctx.beginPath(); ctx.arc(1046 + i * 21, y, 7.5, 0, 7); ctx.fill();
      ctx.fillStyle = team.light; ctx.beginPath(); ctx.arc(1046 + i * 21, y, 3, 0, 7); ctx.fill();
    }
  });
  text(ctx, 'HAMMER', gx + ENDS * gw + 72, 30, 12, '#8fc3e8');
  text(ctx, 'STONES LEFT', 1118, 30, 12, '#8fc3e8');
}

function drawHammer(ctx, x, y, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.6);
  ctx.fillStyle = '#c98d4b'; roundRect(ctx, -3, -2, 6, 22, 3); ctx.fill();
  ctx.fillStyle = color; roundRect(ctx, -13, -13, 26, 12, 4); ctx.fill();
  ctx.restore();
}

function drawMeters(ctx, g) {
  ctx.fillStyle = 'rgba(6,22,38,.88)'; roundRect(ctx, 56, 626, 1168, 80, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,255,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  const turn = TEAMS[g.turnTeam];
  text(ctx, g.mode === 'aim' ? `YOUR THROW — ${shotNameFor(g.weight)}` : g.mode === 'sliding' ? 'STONE RUNNING — HOLD SPACE / MOUSE TO SWEEP' : `${turn.name} TO THROW`,
    84, 650, 18, turn.light, 'left', 800);
  text(ctx, 'Mouse aim · wheel weight · A-D curl · H help · P pause', 84, 682, 14.5, '#a9cbe4', 'left', 600);
  // Weight meter with the classic calls marked.
  const mx = 620, mw = 380, my = 652;
  const grad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
  grad.addColorStop(0, '#3fa7d6'); grad.addColorStop(0.45, '#59c98a'); grad.addColorStop(0.75, '#f2c14e'); grad.addColorStop(1, '#e8492f');
  ctx.fillStyle = 'rgba(255,255,255,.14)'; roundRect(ctx, mx, my, mw, 16, 8); ctx.fill();
  ctx.fillStyle = grad; roundRect(ctx, mx, my, mw * (g.weight - WEIGHT.min) / (WEIGHT.max - WEIGHT.min), 16, 8); ctx.fill();
  for (const [label, w] of [['GUARD', 250], ['DRAW', WEIGHT.draw], ['HIT', WEIGHT.takeout]]) {
    const x = mx + mw * (w - WEIGHT.min) / (WEIGHT.max - WEIGHT.min);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, my - 4); ctx.lineTo(x, my + 20); ctx.stroke();
    text(ctx, label, x, my + 30, 12, '#cfe8fa');
  }
  text(ctx, 'WEIGHT', mx, my - 14, 12.5, '#8fc3e8', 'left');
  // Curl dial: spin bends the stone left or right late in its run.
  const cx = 1096, cy = 658;
  ctx.strokeStyle = 'rgba(160,210,245,.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 24, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
  const a = Math.PI * 1.5 + g.spin * Math.PI * 0.72;
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20); ctx.stroke();
  text(ctx, g.spin < -0.08 ? 'CURL ◀' : g.spin > 0.08 ? 'CURL ▶' : 'STRAIGHT', cx, cy + 34, 12.5, '#ffd98a');
}

function drawBanner(ctx, g) { drawBannerText(ctx, g.banner.title, g.banner.sub); }
function drawBannerText(ctx, title, sub) {
  ctx.fillStyle = 'rgba(4,16,30,.72)'; roundRect(ctx, 340, 292, 600, 128, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,.65)'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, title, 640, 340, 40, '#ffd98a', 'center', 800);
  text(ctx, sub, 640, 386, 18, '#e8f4ff', 'center', 600);
}

function drawTitle(ctx, g) {
  ctx.fillStyle = 'rgba(4,16,30,.66)'; roundRect(ctx, 196, 196, 620, 368, 24); ctx.fill();
  ctx.strokeStyle = 'rgba(120,220,190,.55)'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'AURORA SHEET', 506, 258, 58, '#d8fff0', 'center', 800);
  text(ctx, 'a curling duel under the northern lights', 506, 300, 19, '#a9d4ff', 'center', 600);
  text(ctx, 'EMBER (you)  vs  GLACIER (rival skip) — 4 ends, 8 stones each', 506, 342, 17, '#ffffff');
  const lines = [
    'Mouse aims · wheel / W-S sets the weight · A-D sets the curl',
    'Click to throw. While your stone runs, hold SPACE or the',
    'mouse to sweep: the brush trail makes it run farther & straighter.',
    'Closest stone to the button scores. Last stone = the hammer.',
  ];
  lines.forEach((l, i) => text(ctx, l, 506, 386 + i * 27, 16.5, '#cfe8fa', 'center', 600));
  const pulse = 0.75 + Math.sin(g.time * 3.4) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, 'CLICK OR PRESS ENTER TO PLAY', 506, 528, 21, '#ffd98a', 'center', 800);
  ctx.globalAlpha = 1;
}

function drawGameOver(ctx, g) {
  const won = g.total[0] > g.total[1], tied = g.total[0] === g.total[1];
  ctx.fillStyle = 'rgba(4,16,30,.78)'; roundRect(ctx, 286, 218, 708, 320, 24); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,.7)'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, tied ? 'A DRAWN MATCH' : won ? 'EMBER WINS THE SHEET!' : 'GLACIER TAKES IT', 640, 292, 44, '#ffd98a', 'center', 800);
  text(ctx, `EMBER ${g.total[0]}  —  ${g.total[1]} GLACIER`, 640, 348, 34, '#ffffff', 'center', 800);
  const perEnd = [0, 1, 2, 3].map((e) => `${g.scores[0][e] ?? 0}–${g.scores[1][e] ?? 0}`).join('   ·   ');
  text(ctx, `Ends:  ${perEnd}`, 640, 398, 19, '#a9d4ff');
  text(ctx, tied ? 'Honours even under the aurora. One more match?' : won ? 'The hammer, the guards and the last draw were yours.' : 'The rival skip read the ice better tonight. Run it back.', 640, 442, 17, '#cfe8fa', 'center', 600);
  text(ctx, 'CLICK OR PRESS ENTER FOR A REMATCH', 640, 496, 20, '#ffd98a', 'center', 800);
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(4,16,30,.88)'; roundRect(ctx, 286, 176, 708, 398, 24); ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,255,.6)'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'HOW TO CURL', 640, 222, 32, '#d8fff0', 'center', 800);
  const lines = [
    'Aim with the mouse — the dotted line is the ice-only path.',
    'Wheel or W/S: weight. Guard < draw < hit-and-roll < takeout.',
    'A / D: curl. Spin bends the stone late, as it slows.',
    'Click or Enter: throw. Then hold SPACE / mouse to sweep —',
    'sweeping cuts friction and curl, so the stone runs on.',
    'Only the closest team scores: 1 point per stone in the house',
    'nearer the button than the rival’s best. Blank end keeps hammer.',
    'H closes this · P pause · R restart match · M mute',
  ];
  lines.forEach((l, i) => text(ctx, l, 640, 272 + i * 34, 18, '#e8f4ff', 'center', 600));
}
