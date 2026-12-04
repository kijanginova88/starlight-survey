// Starlight Survey: boot, the fixed-step loop, and the ?shot= scenes used for
// screenshots. The loop runs the rules at 60 fixed steps a second and draws
// every animation frame; a shot scene stages the game once, then draws it.

import { STEP, VIEW } from './config.js';
import { attachInput, makeInput } from './input.js';
import { SCREEN_PLAY, SCREEN_TITLE, createGame, stepGame } from './game.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { setMuted, unlockAudio } from './audio.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const game = createGame(seed);
// Test hook: lets a play-test read the live state from the console.
window.__game = game;
const input = makeInput();
attachInput(input, canvas);

let screen = SCREEN_TITLE;
if (shot) {
  const staged = stageShot(shot, game);
  screen = staged.screen;
  game.screen = screen;
}

let last = performance.now();
let accumulator = 0;
let now = 0;

function frame(time) {
  const elapsed = Math.min(0.25, (time - last) / 1000);
  last = time;
  now += elapsed;
  if (!shot) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      stepGame(game, STEP, input);
      accumulator -= STEP;
    }
    if (input.keys.size > 0) unlockAudio();
  }
  render(game, ctx, now);
  requestAnimationFrame(frame);
}

// Clicking anywhere also unlocks audio (browsers need a gesture).
window.addEventListener('pointerdown', unlockAudio, { once: true });
window.__muted = false;
const _setMuted = setMuted;
window.addEventListener('keydown', (event) => {
  if (event.key === 'm' || event.key === 'M') {
    window.__muted = !window.__muted;
    _setMuted(window.__muted);
  }
});

requestAnimationFrame(frame);

// Keep the status line honest for screen readers.
const status = document.getElementById('status');
setInterval(() => {
  if (!status) return;
  if (game.screen === SCREEN_PLAY) {
    status.textContent = `Starlight Survey: ${game.surveyed} of 9 bodies surveyed, ${game.credits} credits, fuel ${Math.round(game.ship.fuel)} percent, hull ${Math.round(game.ship.hull)} percent.`;
  } else if (game.screen === SCREEN_TITLE) {
    status.textContent = 'Starlight Survey: press Enter to launch your survey expedition.';
  }
}, 1000);
