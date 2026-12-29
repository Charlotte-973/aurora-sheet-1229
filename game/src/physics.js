// Stone physics: sliding with ice friction, curl that bites harder as the stone
// slows, sweeping that eases both, and elastic stone-on-stone collisions.
import { HOUSE, ICE, SHEET, STONE_R } from './config.js';

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: 0, live: true, thrown: false, trail: [] };
}

export function speedOf(stone) { return Math.hypot(stone.vx, stone.vy); }
export function anyMoving(stones) { return stones.some((s) => s.live && speedOf(s) > ICE.stopSpeed); }
export function distToButton(stone) { return Math.hypot(stone.x - HOUSE.x, stone.y - HOUSE.y); }
export function inHouse(stone) { return stone.live && distToButton(stone) <= HOUSE.radii[0] + STONE_R; }

// Advance every live stone by dt seconds. `sweeping` is true while the brush is
// down in front of the moving stone: it polishes the pebble, so friction and
// curl both drop and the stone runs straighter and farther.
export function stepStones(stones, dt, sweeping, onHit) {
  for (const s of stones) {
    if (!s.live) continue;
    const speed = speedOf(s);
    if (speed <= 0) continue;
    const ux = s.vx / speed, uy = s.vy / speed;
    const swept = sweeping && s.thrown && speed > 30;
    const friction = ICE.friction * (swept ? 0.68 : 1);
    // Curl: lateral acceleration, weak at release, strong as the stone dies.
    const bite = Math.max(0, 1 - speed / 420);
    const curlAccel = ICE.curl * s.spin * (0.25 + 1.5 * bite * bite) * (swept ? 0.45 : 1);
    s.vx += (-uy * curlAccel - ux * friction) * dt;
    s.vy += (ux * curlAccel - uy * friction) * dt;
    if (speedOf(s) < ICE.stopSpeed || (s.vx * ux + s.vy * uy) <= 0) { s.vx = 0; s.vy = 0; }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.6;
    // Side boards and the back of the sheet end a stone's run.
    if (s.y < SHEET.top + STONE_R || s.y > SHEET.bottom - STONE_R || s.x > SHEET.right - 6) {
      if (s.thrown || speed > 60) { s.live = false; s.vx = 0; s.vy = 0; }
    }
  }
  collide(stones, onHit);
}

// Equal-mass elastic collisions with a little energy loss: a square hit swaps
// the along-line velocity, so takeouts fly and the shooter dies in place.
export function collide(stones, onHit) {
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (!a.live || !b.live) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy), min = STONE_R * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d, ny = dy / d, push = (min - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = rel * (1 + ICE.restitution) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      b.spin = b.spin * 0.4 + a.spin * 0.3;
      if (onHit) onHit(Math.min(1, rel / 380), (a.x + b.x) / 2, (a.y + b.y) / 2);
    }
  }
}

// Dotted preview of where a throw will run (ice only; stones will change it).
export function previewPath(x, y, angle, weight, spin) {
  const ghost = makeStone(0, x, y);
  ghost.vx = Math.cos(angle) * weight;
  ghost.vy = Math.sin(angle) * weight;
  ghost.spin = spin; ghost.thrown = true;
  const points = [];
  for (let t = 0; t < 7 && speedOf(ghost) > 6; t += 1 / 30) {
    stepStones([ghost], 1 / 30, false, null);
    if (!ghost.live) break;
    points.push({ x: ghost.x, y: ghost.y });
  }
  return points;
}

// Curling scoring: only the team with the closest stone scores, one point for
// each of its stones nearer the button than the opponent's best.
export function scoreEnd(stones) {
  const counting = stones.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  if (!counting.length) return { team: -1, points: 0, counting };
  const winner = counting[0].team;
  const rivalBest = counting.find((s) => s.team !== winner);
  const limit = rivalBest ? distToButton(rivalBest) : Infinity;
  const points = counting.filter((s) => s.team === winner && distToButton(s) < limit).length;
  return { team: winner, points, counting };
}
