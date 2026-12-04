// The survey ship: thrust, drift, gravity from the star, fuel and hull.
// Physics live here; the rules about scanning, mining and winning live in game.js.

import { SHIP, WORLD } from './config.js';

export function makeShip() {
  return {
    x: WORLD.starX + 620,
    y: WORLD.starY + 140,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    invulnerable: 0,
    thrusting: false,
    boosting: false,
  };
}

/** Steer with `turn` (-1, 0, 1) and thrust with `thrust` (0..1), `boost` on/off. */
export function stepShip(ship, dt, turn, thrust, boost) {
  ship.angle += turn * SHIP.turnSpeed * dt;
  ship.thrusting = false;
  ship.boosting = false;
  if (thrust > 0 && ship.fuel > 0) {
    const power = SHIP.thrust * thrust * (boost ? SHIP.boostMultiplier : 1);
    ship.vx += Math.cos(ship.angle) * power * dt;
    ship.vy += Math.sin(ship.angle) * power * dt;
    ship.fuel = Math.max(0, ship.fuel - (boost ? SHIP.boostBurn : SHIP.thrustBurn) * thrust * dt);
    ship.thrusting = true;
    ship.boosting = boost;
  }
  // The star pulls, gently, so flying close is a decision, not a shortcut.
  const dx = WORLD.starX - ship.x;
  const dy = WORLD.starY - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 120) {
    const pull = Math.min(70, 5200000 / (dist * dist));
    ship.vx += (dx / dist) * pull * dt;
    ship.vy += (dy / dist) * pull * dt;
  } else {
    // Too close to the star: the hull cooks.
    ship.hull = Math.max(0, ship.hull - 18 * dt);
  }
  const damp = Math.exp(-SHIP.damping * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The Reach has an edge: bounce off it, softly.
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - 40) { ship.x = WORLD.width - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - 40) { ship.y = WORLD.height - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }
  if (ship.invulnerable > 0) ship.invulnerable -= dt;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
