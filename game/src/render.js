// Everything the player sees: the star system, the ship, the HUD (fuel, hull,
// cargo, credits, clock), the star chart, the discovery log, and the title,
// pause and ending screens. All art is drawn in code; there are no images.

import { PALETTE, SCAN, SHIP, VIEW, WORLD } from './config.js';
import { SCREEN_LOST, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON, formatTime, nearestBody, solOf } from './game.js';
import { shipSpeed } from './ship.js';

const CHART = { x: 1042, y: 66, w: 222, h: 196 };
const LOG = { x: 16, y: 556, w: 470, h: 148 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, color, label, text) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, y, Math.max(4, w * Math.max(0, Math.min(1, frac))), h, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 11px ' + 'system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w, y - 5);
  ctx.textAlign = 'left';
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** Draw the whole frame for `game` at `now` seconds. */
export function render(game, ctx, now) {
  const { width, height } = VIEW;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, width, height);
  game.ui.buttons = [];

  const cam = game.camera;
  drawBackdrop(game, ctx, cam, now);
  drawSystem(game, ctx, cam, now);
  drawShip(game, ctx, cam, now);
  if (game.screen === SCREEN_PLAY || game.screen === SCREEN_PAUSED) {
    drawHud(game, ctx, now);
    drawChart(game, ctx);
    drawLog(game, ctx);
    drawHints(game, ctx);
  }
  if (game.screen === SCREEN_TITLE) drawTitle(game, ctx, now);
  if (game.screen === SCREEN_PAUSED) drawPaused(game, ctx);
  if (game.screen === SCREEN_WON) drawEnding(game, ctx, true);
  if (game.screen === SCREEN_LOST) drawEnding(game, ctx, false);
}

function drawBackdrop(game, ctx, cam, now) {
  // Nebulae, far away, barely moving.
  for (const neb of game.system.nebulae) {
    const x = neb.x - cam.x * 0.35;
    const y = neb.y - cam.y * 0.35;
    if (x < -neb.r || x > VIEW.width + neb.r || y < -neb.r || y > VIEW.height + neb.r) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, neb.r);
    g.addColorStop(0, neb.color + '55');
    g.addColorStop(1, neb.color + '00');
    ctx.fillStyle = g;
    ctx.fillRect(x - neb.r, y - neb.r, neb.r * 2, neb.r * 2);
  }
  for (const star of game.system.stars) {
    const x = star.x - cam.x * 0.5;
    const y = star.y - cam.y * 0.5;
    if (x < 0 || x > VIEW.width || y < 0 || y > VIEW.height) continue;
    const twinkle = 0.55 + 0.45 * Math.sin(now * 1.7 + star.tw);
    ctx.fillStyle = `rgba(232, 238, 247, ${0.75 * twinkle})`;
    ctx.fillRect(x, y, star.r, star.r);
  }
}

function drawSystem(game, ctx, cam, now) {
  const sx = WORLD.starX - cam.x;
  const sy = WORLD.starY - cam.y;
  // Orbit rings.
  ctx.strokeStyle = 'rgba(147, 163, 189, 0.18)';
  ctx.lineWidth = 1;
  for (const body of game.system.bodies) {
    ctx.beginPath();
    ctx.arc(sx, sy, body.orbit, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(sx, sy, game.system.station.orbit, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.25)';
  ctx.stroke();
  // The star, with a pulsing glow.
  const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 150);
  glow.addColorStop(0, 'rgba(255, 179, 71, 0.55)');
  glow.addColorStop(0.4, 'rgba(255, 120, 40, 0.18)');
  glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 150, sy - 150, 300, 300);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(sx, sy, 46 + Math.sin(now * 0.8) * 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(sx, sy, 34, 0, Math.PI * 2);
  ctx.fill();
  // Bodies.
  for (const body of game.system.bodies) drawBody(game, ctx, cam, body, now);
  drawStation(game, ctx, cam, now);
  // Asteroids.
  ctx.fillStyle = '#9a8f7a';
  for (const rock of game.system.asteroids) {
    const x = rock.x - cam.x;
    const y = rock.y - cam.y;
    if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) continue;
    ctx.beginPath();
    rock.verts.forEach((v, i) => {
      const px = x + Math.cos(v.a + rock.rot) * v.r * rock.size;
      const py = y + Math.sin(v.a + rock.rot) * v.r * rock.size;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
  }
}

function drawBody(game, ctx, cam, body, now) {
  const x = body.x - cam.x;
  const y = body.y - cam.y;
  if (x < -140 || x > VIEW.width + 140 || y < -140 || y > VIEW.height + 140) return;
  // Scan ring while the ship is close.
  const ship = game.ship;
  const dShip = Math.hypot(body.x - ship.x, body.y - ship.y) - body.size;
  if (game.screen === SCREEN_PLAY && dShip < SCAN.range + 60) {
    ctx.strokeStyle = body.scanned ? 'rgba(126, 224, 129, 0.5)' : 'rgba(255, 209, 102, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(x, y, body.size + 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const g = ctx.createRadialGradient(x - body.size * 0.35, y - body.size * 0.35, body.size * 0.1, x, y, body.size);
  g.addColorStop(0, body.accent);
  g.addColorStop(0.55, body.color);
  g.addColorStop(1, '#0a0d18');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, body.size, 0, Math.PI * 2);
  ctx.fill();
  // Surface detail: craters and bands.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  for (const c of body.craters) {
    ctx.beginPath();
    ctx.arc(x + Math.cos(c.a) * c.d * body.size, y + Math.sin(c.a) * c.d * body.size, c.r * body.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 3;
  for (const b of body.bands) {
    ctx.beginPath();
    ctx.arc(x, y + b * body.size * 0.7, body.size * 0.92, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  // Name and state.
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = body.scanned ? '#7ee081' : PALETTE.text;
  ctx.fillText(body.scanned ? `✓ ${body.name}` : body.name, x, y - body.size - 10);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(body.scanned ? (body.mined ? 'mined' : `${body.resource} — mine it`) : body.kind, x, y + body.size + 16);
  ctx.textAlign = 'left';
}

function drawStation(game, ctx, cam, now) {
  const s = game.system.station;
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  if (x < -120 || x > VIEW.width + 120 || y < -120 || y > VIEW.height + 120) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(now * 0.3) * 0.1);
  ctx.fillStyle = '#c9d4e6';
  ctx.fillRect(-26, -6, 52, 12);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-8, -14, 16, 28);
  ctx.fillStyle = '#4fc3f7';
  ctx.fillRect(-30, -3, 8, 6);
  ctx.fillRect(22, -3, 8, 6);
  ctx.restore();
  const blink = Math.sin(now * 2.4) > 0;
  ctx.fillStyle = blink ? '#ff6b5e' : '#7ee081';
  ctx.beginPath();
  ctx.arc(x, y - 18, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('Meridian Station', x, y - 28);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('dock to refuel + sell cargo', x, y + 30);
  ctx.textAlign = 'left';
}

function drawShip(game, ctx, cam, now) {
  const ship = game.ship;
  const x = ship.x - cam.x;
  const y = ship.y - cam.y;
  // Autopilot line and marker.
  if (game.target) {
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(game.target.x - cam.x, game.target.y - cam.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.arc(game.target.x - cam.x, game.target.y - cam.y, 10 + Math.sin(now * 4) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 10;
    ctx.fillStyle = ship.boosting ? '#7fd4ff' : '#ffb347';
    ctx.beginPath();
    ctx.moveTo(-12, 5);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-12, -5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = ship.invulnerable > 0 && Math.sin(now * 18) > 0 ? '#ff6b5e' : PALETTE.ship;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, 10);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, -10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4fc3f7';
  ctx.beginPath();
  ctx.arc(4, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Mining progress ring.
  if (game.mining) {
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.arc(x, y, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * game.mining.mineProgress);
    ctx.stroke();
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('MINING…', x, y - 34);
    ctx.textAlign = 'left';
  }
  // Docked badge.
  if (game.docked) {
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7ee081';
    ctx.fillText('DOCKED', x, y - 30);
    ctx.textAlign = 'left';
  }
}

function drawHud(game, ctx, now) {
  const ship = game.ship;
  panel(ctx, 0, 0, VIEW.width, 56);
  bar(ctx, 18, 30, 170, 10, ship.fuel / SHIP.fuelMax, ship.fuel < 20 ? PALETTE.danger : PALETTE.fuel, 'FUEL', `${Math.round(ship.fuel)}%`);
  bar(ctx, 210, 30, 170, 10, ship.hull / SHIP.hullMax, ship.hull < 30 ? PALETTE.danger : PALETTE.hull, 'HULL', `${Math.round(ship.hull)}%`);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'center';
  const cargoText = Object.entries(game.cargo).map(([t, a]) => `${a} ${t}`).join(' · ') || 'empty';
  ctx.fillText(`SURVEY ${game.surveyed}/9   •   CARGO ${game.cargoUsed}/40 (${cargoText})   •   CREDITS ${game.credits}   •   SCORE ${game.score}`, VIEW.width / 2, 34);
  ctx.textAlign = 'right';
  const left = Math.max(0, 600 - game.time);
  ctx.fillStyle = left < 60 ? PALETTE.danger : PALETTE.text;
  ctx.fillText(`SOL ${solOf(game)}/12   •   ${formatTime(left)} left`, VIEW.width - 18, 34);
  ctx.textAlign = 'left';
  // Speed + context line under the bar.
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  const near = nearestBody(game, SCAN.range);
  const speed = Math.round(shipSpeed(ship));
  let context = `Speed ${speed} m/s`;
  if (game.docked) context = 'Docked at Meridian Station — refuelling, cargo sold on delivery.';
  else if (game.mining) context = `Mining ${game.mining.resource} on ${game.mining.name}… hold steady.`;
  else if (near && !near.scanned) context = `${near.name} in range — press E or click SCAN to survey it.`;
  else if (near && near.scanned && !near.mined) context = `${near.name} surveyed — slow down near it to mine ${near.resource}.`;
  ctx.fillText(context, 18, 74);
  // SCAN button when a body is in range.
  if (near && !near.scanned && !game.docked) {
    const bw = 150;
    const bh = 40;
    const bx = VIEW.width / 2 - bw / 2;
    const by = VIEW.height - 210;
    const pulse = 0.75 + 0.25 * Math.sin(now * 5);
    ctx.fillStyle = `rgba(255, 209, 102, ${pulse})`;
    roundRect(ctx, bx, by, bw, bh, 8);
    ctx.fill();
    ctx.fillStyle = '#1a1206';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SCAN ${near.name.toUpperCase()}  [E]`, VIEW.width / 2, by + 26);
    ctx.textAlign = 'left';
    game.ui.buttons.push({ id: 'scan', x: bx, y: by, w: bw, h: bh });
  }
  // Toast.
  if (game.toastTimer > 0) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    const tw = ctx.measureText(game.toast).width + 28;
    panel(ctx, VIEW.width / 2 - tw / 2, 88, tw, 34);
    ctx.fillStyle = PALETTE.accent;
    ctx.textAlign = 'center';
    ctx.fillText(game.toast, VIEW.width / 2, 110);
    ctx.textAlign = 'left';
  }
}

function drawChart(game, ctx) {
  panel(ctx, CHART.x, CHART.y, CHART.w, CHART.h);
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('STAR CHART — THE VERIDIAN REACH', CHART.x + 10, CHART.y + 16);
  const ox = CHART.x + 10;
  const oy = CHART.y + 26;
  const cw = CHART.w - 20;
  const ch = CHART.h - 44;
  const sx = cw / WORLD.width;
  const sy = ch / WORLD.height;
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(ox + WORLD.starX * sx, oy + WORLD.starY * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const body of game.system.bodies) {
    ctx.fillStyle = body.scanned ? '#7ee081' : '#ffd166';
    ctx.beginPath();
    ctx.arc(ox + body.x * sx, oy + body.y * sy, body.scanned ? 3 : 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const st = game.system.station;
  ctx.strokeStyle = '#4fc3f7';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(ox + st.x * sx - 4, oy + st.y * sy - 4, 8, 8);
  ctx.fillStyle = '#ffffff';
  const px = ox + game.ship.x * sx;
  const py = oy + game.ship.y * sy;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(game.ship.angle);
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, 4);
  ctx.lineTo(-4, -4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('● charted    ● new    ▢ station    ▲ you', CHART.x + 10, CHART.y + CHART.h - 8);
}

function drawLog(game, ctx) {
  panel(ctx, LOG.x, LOG.y, LOG.w, LOG.h);
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('DISCOVERY LOG', LOG.x + 12, LOG.y + 17);
  ctx.font = '12px system-ui, sans-serif';
  const entries = game.log.slice(-5);
  ctx.save();
  ctx.beginPath();
  ctx.rect(LOG.x, LOG.y, LOG.w, LOG.h);
  ctx.clip();
  entries.forEach((entry, i) => {
    ctx.fillStyle = i === entries.length - 1 ? PALETTE.text : PALETTE.log;
    ctx.fillText(`SOL ${entry.sol} — ${entry.text}`, LOG.x + 12, LOG.y + 38 + i * 21, LOG.w - 24);
  });
  ctx.restore();
}

function drawHints(game, ctx) {
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'right';
  ctx.fillText('W/S thrust · A/D steer · Shift boost · E scan · Click a planet: autopilot · P pause · M mute', VIEW.width - 16, VIEW.height - 14);
  ctx.textAlign = 'left';
}

function drawTitle(game, ctx, now) {
  ctx.fillStyle = 'rgba(5, 7, 15, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('STARLIGHT SURVEY', cx, 190);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('A survey expedition across the Veridian Reach', cx, 224);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Pilot the survey ship Kestrel. Scan all 9 worlds, mine their riches,', cx, 268);
  ctx.fillText('and bring the cargo home to Meridian Station — before the 12-sol window closes.', cx, 290);
  ctx.fillText('Fuel burns with every burn. Asteroids bite. The star itself is no friend up close.', cx, 312);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('W/S thrust · A/D steer · Shift boost · E scan · Click a planet to fly there · P pause', cx, 360);
  if (game.best > 0) {
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText(`Best survey score: ${game.best}`, cx, 392);
  }
  const pulse = 0.7 + 0.3 * Math.sin(now * 3);
  ctx.fillStyle = `rgba(255, 209, 102, ${pulse})`;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('— CLICK OR PRESS ENTER TO LAUNCH —', cx, 448);
  ctx.textAlign = 'left';
  game.ui.buttons.push({ id: 'start', x: 0, y: 0, w: VIEW.width, h: VIEW.height });
}

function drawPaused(game, ctx) {
  ctx.fillStyle = 'rgba(5, 7, 15, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, 330);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Press P or click anywhere to resume', VIEW.width / 2, 366);
  ctx.textAlign = 'left';
  game.ui.buttons.push({ id: 'resume', x: 0, y: 0, w: VIEW.width, h: VIEW.height });
}

function drawEnding(game, ctx, won) {
  ctx.fillStyle = 'rgba(5, 7, 15, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#7ee081' : '#ff6b5e';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(won ? 'SURVEY COMPLETE' : 'EXPEDITION LOST', cx, 220);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(
    won ? 'Every world of the Veridian Reach is charted. The Kestrel comes home a legend.' : game.loseReason,
    cx, 258,
  );
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`Surveyed ${game.surveyed}/9 bodies  •  ${game.credits} credits earned  •  Time ${formatTime(game.endedAt)}`, cx, 300);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`FINAL SCORE: ${game.score}`, cx, 344);
  if (game.score >= game.best && game.score > 0) {
    ctx.fillStyle = '#7ee081';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('★ New best score! ★', cx, 376);
  }
  const pulse = 0.7 + 0.3 * Math.sin(Date.now() / 300);
  ctx.fillStyle = `rgba(255, 209, 102, ${pulse})`;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('— PRESS R OR CLICK TO FLY AGAIN —', cx, 430);
  ctx.textAlign = 'left';
  game.ui.buttons.push({ id: 'again', x: 0, y: 0, w: VIEW.width, h: VIEW.height });
}
