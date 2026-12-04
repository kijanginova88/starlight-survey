// The Veridian Reach: builds the star system from a seed — the star, nine
// surveyable bodies on their orbits, the home station, the asteroid belt and
// the background starfield. The same seed always builds the same system.

import { ASTEROIDS, BODIES, STATION, WORLD } from './config.js';
import { makeRandom, range } from './random.js';

/** Build a fresh system for `seed`. Returns the bodies, station, asteroids and backdrop. */
export function buildSystem(seed) {
  const random = makeRandom(seed);
  const bodies = BODIES.map((def, index) => {
    const angle = range(random, 0, Math.PI * 2);
    // Outer bodies drift slower, as real orbits do.
    const speed = 0.05 * Math.pow(430 / def.orbit, 1.5);
    return {
      ...def,
      index,
      angle,
      speed,
      x: WORLD.starX + Math.cos(angle) * def.orbit,
      y: WORLD.starY + Math.sin(angle) * def.orbit,
      scanned: false,
      mined: false,
      mineProgress: 0,
      // Surface detail, seeded per body so it never changes between frames.
      craters: Array.from({ length: 7 }, () => ({
        a: range(random, 0, Math.PI * 2),
        d: range(random, 0.15, 0.75),
        r: range(random, 0.08, 0.2),
      })),
      bands: Array.from({ length: 3 }, () => range(random, -0.6, 0.6)),
    };
  });
  const stationAngle = range(random, 0, Math.PI * 2);
  const station = {
    name: 'Meridian Station',
    orbit: STATION.orbit,
    angle: stationAngle,
    speed: 0.05 * Math.pow(430 / STATION.orbit, 1.5),
    radius: STATION.radius,
    x: WORLD.starX + Math.cos(stationAngle) * STATION.orbit,
    y: WORLD.starY + Math.sin(stationAngle) * STATION.orbit,
  };
  const asteroids = Array.from({ length: ASTEROIDS.count }, () => {
    const angle = range(random, 0, Math.PI * 2);
    const orbit = range(random, ASTEROIDS.beltInner, ASTEROIDS.beltOuter);
    return {
      angle,
      orbit,
      speed: 0.05 * Math.pow(430 / orbit, 1.5) * range(random, 0.9, 1.1),
      size: range(random, ASTEROIDS.minSize, ASTEROIDS.maxSize),
      spin: range(random, -0.6, 0.6),
      rot: range(random, 0, Math.PI * 2),
      x: WORLD.starX + Math.cos(angle) * orbit,
      y: WORLD.starY + Math.sin(angle) * orbit,
      verts: Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return { a, r: range(random, 0.7, 1.15) };
      }),
    };
  });
  // Background stars and nebulae, fixed in world space for parallax.
  const stars = Array.from({ length: 420 }, () => ({
    x: range(random, 0, WORLD.width),
    y: range(random, 0, WORLD.height),
    r: range(random, 0.5, 1.8),
    tw: range(random, 0, Math.PI * 2),
  }));
  const nebulae = Array.from({ length: 9 }, () => ({
    x: range(random, 300, WORLD.width - 300),
    y: range(random, 300, WORLD.height - 300),
    r: range(random, 380, 700),
    color: ['#1c2a55', '#3a1c55', '#0f3a3a', '#552a1c'][Math.floor(random() * 4)],
  }));
  return { bodies, station, asteroids, stars, nebulae };
}

/** Advance every orbit by `dt` seconds. */
export function stepSystem(system, dt) {
  for (const body of system.bodies) {
    body.angle += body.speed * dt;
    body.x = WORLD.starX + Math.cos(body.angle) * body.orbit;
    body.y = WORLD.starY + Math.sin(body.angle) * body.orbit;
  }
  const station = system.station;
  station.angle += station.speed * dt;
  station.x = WORLD.starX + Math.cos(station.angle) * station.orbit;
  station.y = WORLD.starY + Math.sin(station.angle) * station.orbit;
  for (const rock of system.asteroids) {
    rock.angle += rock.speed * dt;
    rock.rot += rock.spin * dt;
    rock.x = WORLD.starX + Math.cos(rock.angle) * rock.orbit;
    rock.y = WORLD.starY + Math.sin(rock.angle) * rock.orbit;
  }
}
