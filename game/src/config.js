// Aurora Sheet: sheet geometry, teams and tuning in one place.
// The sheet runs left (hack) to right (house) so a whole end fits a desktop window.
export const VIEW = { width: 1280, height: 720 };
export const SHEET = {
  left: 56, right: 1224, top: 138, bottom: 612,
  hackX: 150, nearHogX: 372, farHogX: 838, backLineX: 1162,
  centreY: 375,
};
export const HOUSE = { x: 1022, y: 375, radii: [112, 76, 40, 15] };
export const STONE_R = 17;
export const ENDS = 4;
export const STONES_PER_END = 8;
export const TEAMS = [
  { id: 'ember', name: 'EMBER', who: 'You', main: '#e8492f', light: '#ffb199', dark: '#8f2413', glow: 'rgba(255,110,64,.55)' },
  { id: 'glacier', name: 'GLACIER', who: 'Rival skip', main: '#2f7fe8', light: '#a9d4ff', dark: '#174a8f', glow: 'rgba(80,160,255,.55)' },
];
// Friction is a plain deceleration, so draw weight is sqrt(2 * friction * distance):
// hack to button is ~870px, which lands a draw near 330px/s at this friction.
export const ICE = { friction: 62, curl: 26, restitution: 0.92, stopSpeed: 4 };
export const WEIGHT = { min: 215, max: 590, draw: 322, takeout: 512 };
export const SHOT_NAMES = [
  [215, 'Guard weight'], [285, 'Soft draw'], [332, 'Draw to the button'],
  [392, 'Firm draw / freeze'], [452, 'Hit and roll'], [512, 'Takeout'], [590, 'Peel — full blast'],
];
export function shotNameFor(weight) {
  let best = SHOT_NAMES[0][1];
  for (const [at, name] of SHOT_NAMES) if (weight >= at - 18) best = name;
  return best;
}
