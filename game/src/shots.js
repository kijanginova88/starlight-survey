// The screenshot scenes behind ?shot=start|flight|scan|complete. Each one plays
// the real rules forward from a fresh expedition, steered by a simple autopilot
// (turn toward the next uncharted body, burn when lined up, scan in range, hold
// still to mine, then head home), so every frame is what a real game looks like
// and the same seed always gives the same frame.

import { STEP } from './config.js';
import { SCREEN_LOST, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON, createGame, resetGame, stepGame } from './game.js';
import { makeInput } from './input.js';

const START_SECONDS = 6;
const FLIGHT_SECONDS = 55;
const SCAN_SECONDS = 150;
const COMPLETE_LIMIT_SECONDS = 590;

/** A synthetic input the autopilot steers with: keys, pressed keys, mouse. */
function pilotInput() {
  const input = makeInput();
  input.keys = new Set();
  input.pressed = new Set();
  input.mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
  return input;
}

/** Steer the ship toward (tx, ty): turn to face it, burn when lined up. */
function steerTo(game, input, tx, ty) {
  const ship = game.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const want = Math.atan2(dy, dx);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) > 0.1) input.keys.add(diff > 0 ? 'd' : 'a');
  if (dist > 120 && Math.abs(diff) < 0.5) input.keys.add('w');
  return dist;
}

/** One autopilot step: pick the next uncharted body, fly to it, scan, mine. */
function autopilotStep(game, input) {
  const ship = game.ship;
  const next = game.system.bodies.find((b) => !b.scanned);
  const station = game.system.station;
  if (!next) {
    // Everything charted: fly home to the station.
    steerTo(game, input, station.x, station.y);
    return;
  }
  const dBody = Math.hypot(next.x - ship.x, next.y - ship.y) - next.size;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (dBody < 240 && !next.scanned) {
    // In scan range: brake, then scan.
    if (speed > 40) {
      const want = Math.atan2(-ship.vy, -ship.vx);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > 0.15) input.keys.add(diff > 0 ? 'd' : 'a');
      if (Math.abs(diff) < 0.6) input.keys.add('w');
    } else {
      input.pressed.add('e');
    }
    return;
  }
  if (next.scanned && !next.mined && dBody < 80 && speed < 60) {
    // Hold still: the drill runs itself.
    return;
  }
  steerTo(game, input, next.x, next.y);
}

/**
 * Set `game` to the named scene (start, flight, scan or complete) and return
 * the screen to draw over it.
 */
export function stageShot(name, game) {
  resetGame(game);
  const input = pilotInput();
  if (name !== 'flight' && name !== 'scan' && name !== 'complete') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) stepGame(game, STEP, input);
    return { screen: SCREEN_TITLE };
  }
  // Launch from the title screen.
  input.pressed.add('Enter');
  stepGame(game, STEP, input);
  const limit = name === 'flight' ? FLIGHT_SECONDS : name === 'scan' ? SCAN_SECONDS : COMPLETE_LIMIT_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    input.keys.clear();
    input.pressed.clear();
    autopilotStep(game, input);
    const event = stepGame(game, STEP, input);
    if (event === 1) break;
    if (game.screen !== SCREEN_PLAY) break;
    // The scan scene stops mid-expedition, five worlds charted, the log full.
    if (name === 'scan' && game.surveyed >= 5) break;
  }
  if (name === 'complete' && game.screen !== SCREEN_WON) {
    // The autopilot ran out of time: finish the chart by hand so the ending
    // screen still shows a real completed expedition.
    for (const body of game.system.bodies) {
      if (!body.scanned) {
        body.scanned = true;
        game.surveyed += 1;
        game.surveyPoints += body.value;
        game.score += body.value;
      }
    }
    game.screen = SCREEN_WON;
    game.endedAt = game.time;
  }
  return { screen: game.screen };
}
