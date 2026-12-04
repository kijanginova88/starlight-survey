// Starlight Survey: the rules. Screens (title, play, pause, won, lost), the
// survey loop (scan, mine, deliver), fuel and hull, the discovery log, the
// mission clock, and the autopilot that a mouse click steers.

import { BEST_KEY, MISSION_SECONDS, RESOURCE_VALUE, SCAN, SHIP, VIEW, WORLD } from './config.js';
import { buildSystem, stepSystem } from './system.js';
import { makeShip, stepShip, shipSpeed } from './ship.js';
import { alarm, discoveryChime, dockClunk, scanPing, setThrust } from './audio.js';
import { endFrame, isDown, wasPressed } from './input.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WON = 'won';
export const SCREEN_LOST = 'lost';

export const EVENT_OVER = 1;

const CARGO_CAPACITY = 40;

export function createGame(seed = 7) {
  const game = {
    seed,
    screen: SCREEN_TITLE,
    system: buildSystem(seed),
    ship: makeShip(),
    time: 0,
    score: 0,
    surveyPoints: 0,
    credits: 0,
    cargo: {},
    cargoUsed: 0,
    surveyed: 0,
    log: [],
    toast: '',
    toastTimer: 0,
    message: '',
    loseReason: '',
    camera: { x: 0, y: 0 },
    target: null,
    mining: null,
    docked: false,
    best: readBest(),
    lowFuelWarned: false,
    ui: { buttons: [] },
    endedAt: 0,
  };
  resetGame(game);
  return game;
}

function readBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(game) {
  if (game.score <= game.best) return;
  game.best = game.score;
  try {
    window.localStorage.setItem(BEST_KEY, String(game.best));
  } catch {
    // Best score is a nicety, never a failure.
  }
}

/** Back to a fresh expedition on the same seed. */
export function resetGame(game) {
  game.system = buildSystem(game.seed);
  game.ship = makeShip();
  game.screen = SCREEN_TITLE;
  game.time = 0;
  game.score = 0;
  game.surveyPoints = 0;
  game.credits = 0;
  game.cargo = {};
  game.cargoUsed = 0;
  game.surveyed = 0;
  game.log = [];
  game.toast = '';
  game.toastTimer = 0;
  game.message = '';
  game.loseReason = '';
  game.target = null;
  game.mining = null;
  game.docked = false;
  game.lowFuelWarned = false;
  game.endedAt = 0;
  game.camera.x = clamp(game.ship.x - VIEW.width / 2, 0, WORLD.width - VIEW.width);
  game.camera.y = clamp(game.ship.y - VIEW.height / 2, 0, WORLD.height - VIEW.height);
  addLog(game, 'Expedition launched from Meridian Station. Survey all 9 bodies of the Reach.');
}

export function solOf(game) {
  return Math.min(12, Math.floor(game.time / (MISSION_SECONDS / 12)) + 1);
}

export function addLog(game, text) {
  game.log.push({ sol: solOf(game), text });
  if (game.log.length > 40) game.log.shift();
}

export function showToast(game, text, seconds = 2.6) {
  game.toast = text;
  game.toastTimer = seconds;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function nearestBody(game, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const body of game.system.bodies) {
    const d = Math.hypot(body.x - game.ship.x, body.y - game.ship.y) - body.size;
    if (d < bestDist) {
      bestDist = d;
      best = body;
    }
  }
  return best;
}

function stationDistance(game) {
  const s = game.system.station;
  return Math.hypot(s.x - game.ship.x, s.y - game.ship.y) - s.radius;
}

function scanBody(game, body) {
  body.scanned = true;
  game.surveyed += 1;
  game.surveyPoints += body.value;
  game.score += body.value;
  addLog(game, `Scanned ${body.name} (${body.kind}): ${body.resource} detected — ${body.blurb}. +${body.value} pts`);
  showToast(game, `${body.name} surveyed! ${body.resource} found.`, 3);
  scanPing();
  discoveryChime();
  if (game.surveyed === game.system.bodies.length) winGame(game);
}

function mineBody(game, body, dt) {
  if (game.cargoUsed + body.resourceAmount > CARGO_CAPACITY) {
    showToast(game, 'Cargo hold full — deliver at Meridian Station first.', 2);
    game.mining = null;
    return;
  }
  body.mineProgress += dt / SCAN.mineSeconds;
  if (body.mineProgress >= 1) {
    body.mined = true;
    body.mineProgress = 0;
    game.mining = null;
    game.cargo[body.resource] = (game.cargo[body.resource] || 0) + body.resourceAmount;
    game.cargoUsed += body.resourceAmount;
    addLog(game, `Mined ${body.resourceAmount} units of ${body.resource} on ${body.name}.`);
    showToast(game, `+${body.resourceAmount} ${body.resource} loaded.`, 2.4);
    dockClunk();
  }
}

function dockStation(game, dt) {
  if (!game.docked) {
    game.docked = true;
    addLog(game, 'Docked at Meridian Station.');
    showToast(game, 'Docked — refuelling and offloading cargo.', 2.6);
    dockClunk();
  }
  game.ship.fuel = Math.min(SHIP.fuelMax, game.ship.fuel + 45 * dt);
  if (game.cargoUsed > 0) {
    let earned = 0;
    for (const [type, amount] of Object.entries(game.cargo)) earned += amount * (RESOURCE_VALUE[type] || 0);
    if (earned > 0) {
      game.credits += earned;
      game.score += earned;
      addLog(game, `Delivered ${game.cargoUsed} units of cargo: +${earned} credits.`);
      game.cargo = {};
      game.cargoUsed = 0;
    }
  }
}

function winGame(game) {
  game.screen = SCREEN_WON;
  game.endedAt = game.time;
  saveBest(game);
  addLog(game, `Survey complete! All 9 bodies charted in ${formatTime(game.time)}.`);
  discoveryChime();
}

function loseGame(game, reason) {
  game.screen = SCREEN_LOST;
  game.loseReason = reason;
  game.endedAt = game.time;
  saveBest(game);
  alarm();
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** One fixed step of the live game. Returns EVENT_OVER when the run ended. */
export function stepGame(game, dt, input) {
  if (game.screen === SCREEN_TITLE) {
    stepSystem(game.system, dt);
    if (wasPressed(input, 'Enter', ' ') || clickedButton(game, input, 'start')) {
      game.screen = SCREEN_PLAY;
      addLog(game, 'Survey run started. Good hunting, Captain.');
    }
    endFrame(input);
    return 0;
  }
  if (game.screen === SCREEN_PAUSED) {
    if (wasPressed(input, 'p', 'P', 'Escape') || clickedButton(game, input, 'resume')) game.screen = SCREEN_PLAY;
    endFrame(input);
    return 0;
  }
  if (game.screen === SCREEN_WON || game.screen === SCREEN_LOST) {
    if (wasPressed(input, 'Enter', 'r', 'R') || clickedButton(game, input, 'again')) resetGame(game);
    endFrame(input);
    return EVENT_OVER;
  }

  // --- play ---
  game.time += dt;
  if (game.toastTimer > 0) game.toastTimer -= dt;
  stepSystem(game.system, dt);

  const ship = game.ship;
  let turn = 0;
  let thrust = 0;
  let boost = isDown(input, 'Shift');

  // Mouse click: set an autopilot target (a body, or a point in space).
  if (input.mouse.clicked) {
    const hit = clickedButton(game, input, null);
    if (hit === 'scan') tryScan(game);
    else if (hit === 'dock') game.docked = false;
    else {
      const wx = input.mouse.clickX + game.camera.x;
      const wy = input.mouse.clickY + game.camera.y;
      let body = null;
      for (const b of game.system.bodies) {
        if (Math.hypot(b.x - wx, b.y - wy) < b.size + 26) body = b;
      }
      const station = game.system.station;
      if (!body && Math.hypot(station.x - wx, station.y - wy) < station.radius + 26) {
        game.target = { x: station.x, y: station.y, label: station.name };
      } else if (body) {
        game.target = { x: body.x, y: body.y, label: body.name, body };
      } else {
        game.target = { x: wx, y: wy, label: 'waypoint' };
      }
      showToast(game, `Autopilot: ${game.target.label}`, 1.6);
    }
  }

  // Keyboard steering overrides the autopilot.
  if (isDown(input, 'a', 'A', 'ArrowLeft')) { turn -= 1; game.target = null; }
  if (isDown(input, 'd', 'D', 'ArrowRight')) { turn += 1; game.target = null; }
  if (isDown(input, 'w', 'W', 'ArrowUp')) { thrust = 1; game.target = null; }
  if (isDown(input, 's', 'S', 'ArrowDown')) { thrust = -0.6; game.target = null; }

  // Autopilot: turn toward the target, burn when lined up, stop on arrival.
  if (game.target && thrust === 0) {
    const dx = game.target.x - ship.x;
    const dy = game.target.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const want = Math.atan2(dy, dx);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > 0.08) turn = diff > 0 ? 1 : -1;
    if (dist > 90 && Math.abs(diff) < 0.5) thrust = 1;
    if (dist < 70 || (game.target.body && nearestBody(game, SCAN.range + 40) === game.target.body)) {
      if (game.target.body) {
        // Park near the body instead of ramming it.
        if (dist < game.target.body.size + 120) game.target = null;
      } else game.target = null;
    }
  }

  if (wasPressed(input, 'e', 'E')) tryScan(game);
  if (wasPressed(input, 'p', 'P', 'Escape')) game.screen = SCREEN_PAUSED;

  // Mining: hold still near a scanned body and the drill runs itself.
  const near = nearestBody(game, SCAN.mineRange);
  if (near && near.scanned && !near.mined && shipSpeed(ship) < 60) {
    game.mining = near;
    mineBody(game, near, dt);
  } else {
    if (game.mining) game.mining.mineProgress = 0;
    game.mining = null;
  }

  // Docking at the station refuels and sells cargo; thrusting undocks.
  if (stationDistance(game) < SCAN.dockRange && shipSpeed(ship) < SCAN.dockSpeed) {
    dockStation(game, dt);
    if (thrust !== 0) game.docked = false;
  } else if (game.docked) game.docked = false;

  stepShip(ship, dt, turn, thrust, boost);
  setThrust(ship.thrusting, ship.boosting);

  // Asteroid strikes.
  if (ship.invulnerable <= 0) {
    for (const rock of game.system.asteroids) {
      if (Math.hypot(rock.x - ship.x, rock.y - ship.y) < rock.size + SHIP.radius) {
        ship.hull = Math.max(0, ship.hull - SHIP.asteroidDamage);
        ship.invulnerable = SHIP.invulnerableSeconds;
        ship.vx = -ship.vx * 0.4;
        ship.vy = -ship.vy * 0.4;
        addLog(game, `Asteroid strike! Hull down to ${Math.round(ship.hull)}%.`);
        showToast(game, 'Asteroid strike! Hull damaged.', 2);
        alarm();
        break;
      }
    }
  }

  if (ship.fuel < 20 && !game.lowFuelWarned) {
    game.lowFuelWarned = true;
    showToast(game, 'Low fuel! Return to Meridian Station.', 3);
    alarm();
  }
  if (ship.fuel >= 25) game.lowFuelWarned = false;

  // Camera follows the ship.
  const tx = clamp(ship.x - VIEW.width / 2, 0, WORLD.width - VIEW.width);
  const ty = clamp(ship.y - VIEW.height / 2, 0, WORLD.height - VIEW.height);
  game.camera.x += (tx - game.camera.x) * Math.min(1, dt * 4);
  game.camera.y += (ty - game.camera.y) * Math.min(1, dt * 4);

  // Endings.
  if (ship.hull <= 0) loseGame(game, 'The Kestrel broke apart. The Reach keeps its secrets.');
  else if (ship.fuel <= 0 && shipSpeed(ship) < 12 && !game.docked) loseGame(game, 'Out of fuel, adrift between the stars.');
  else if (game.time >= MISSION_SECONDS) loseGame(game, 'The survey window closed with bodies still uncharted.');

  endFrame(input);
  return game.screen === SCREEN_WON || game.screen === SCREEN_LOST ? EVENT_OVER : 0;
}

function tryScan(game) {
  const body = nearestBody(game, SCAN.range);
  if (!body) {
    showToast(game, 'Nothing in scan range — fly closer to a planet.', 2);
    return;
  }
  if (body.scanned) {
    showToast(game, `${body.name} is already surveyed. Mine it or move on.`, 2);
    return;
  }
  scanBody(game, body);
}

/** Which named button (if any) the last click hit; null id checks any button. */
function clickedButton(game, input, id) {
  if (!input.mouse.clicked) return null;
  for (const button of game.ui.buttons) {
    if (id && button.id !== id) continue;
    if (
      input.mouse.clickX >= button.x && input.mouse.clickX <= button.x + button.w &&
      input.mouse.clickY >= button.y && input.mouse.clickY <= button.y + button.h
    ) return button.id;
  }
  return null;
}
