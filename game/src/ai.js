// The rival skip: reads the house and calls a shot the way a curler would —
// guard early, draw when the house is empty or friendly, freeze on a rival
// stone it cannot shift, and take out a counting stone when it must.
import { HOUSE, SHEET, WEIGHT } from './config.js';
import { distToButton, inHouse } from './physics.js';

function jitter(rng, amount) { return (rng() + rng() - 1) * amount; }

// Returns { angle, weight, spin, call } for a throw from the hack.
export function chooseAiShot(stones, team, thrownCount, hasHammer, rng) {
  const hack = { x: SHEET.hackX, y: SHEET.centreY };
  const mine = stones.filter((s) => s.live && s.team === team);
  const theirs = stones.filter((s) => s.live && s.team !== team);
  const counting = stones.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  const shotNo = thrownCount + 1; // 1..8 for this team
  const aimAt = (x, y) => Math.atan2(y - hack.y, x - hack.x);
  const drawWeightTo = (x) => Math.sqrt(2 * 62 * Math.max(120, x - hack.x)) * 0.985;

  // A rival stone is counting and it is late: hit it, unless a friendly guard
  // sits right on the line, in which case freeze against it instead.
  if (counting.length && counting[0].team !== team && shotNo >= 4) {
    const target = counting[0];
    const guardOnLine = theirs.some((s) => !inHouse(s) && s.x > SHEET.farHogX - 130 && s.x < target.x - 30
      && Math.abs(s.y - (hack.y + (target.y - hack.y) * (s.x - hack.x) / (target.x - hack.x))) < 26);
    if (guardOnLine && shotNo < 8) {
      return finish(aimAt(target.x - 6, target.y), drawWeightTo(target.x - 34), 0.55, 'Freeze on your stone', rng);
    }
    return finish(aimAt(target.x, target.y), WEIGHT.takeout + jitter(rng, 26), jitter(rng, 0.18), 'Takeout!', rng);
  }
  // Early with the hammer: put a centre guard up and make the rival come to us.
  if (shotNo <= 2 && hasHammer && !mine.some((s) => !inHouse(s) && s.x > SHEET.farHogX - 150)) {
    const gx = HOUSE.x - 205, gy = HOUSE.y + jitter(rng, 34);
    return finish(aimAt(gx, gy), drawWeightTo(gx), 0.35, 'Centre guard', rng);
  }
  // Our stone is shot stone and guarded: draw another one in behind it.
  if (counting.length && counting[0].team === team && shotNo >= 5) {
    const tx = HOUSE.x + jitter(rng, 42), ty = HOUSE.y + jitter(rng, 52);
    return finish(aimAt(tx, ty - 26), drawWeightTo(tx), -0.6, 'Draw in behind', rng);
  }
  // Default: draw toward the button, curling in from the open side.
  const openSide = counting.length && counting[0].y > HOUSE.y ? -1 : 1;
  const tx = HOUSE.x + jitter(rng, 30), ty = HOUSE.y + jitter(rng, 44);
  return finish(aimAt(tx, ty - openSide * 30), drawWeightTo(tx), openSide * 0.65, 'Draw to the house', rng);
}

// Add human error: a good skip, not a robot. Error shrinks on the last stones.
function finish(angle, weight, spin, call, rng) {
  return {
    angle: angle + jitter(rng, 0.0045),
    weight: weight + jitter(rng, 9),
    spin: Math.max(-1, Math.min(1, spin + jitter(rng, 0.12))),
    call,
  };
}
