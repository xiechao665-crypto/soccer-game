// Sunfield vs Northmere — boot, loop and screens.
// The canvas paints everything (pitch, players, scoreboard, banners);
// the title and full-time screens are DOM overlays on top of it.
// ?shot=start|play|goal|end stages a scene for screenshots and freezes
// it; without it the player starts at the title screen.

import { createAudio } from './audio.js';
import { bindInput, idleInput } from './input.js';
import { drawScene } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, resultText, stepWorld } from './world.js';

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const titleEl = document.getElementById('title');
const fulltimeEl = document.getElementById('fulltime');
const finalResultEl = document.getElementById('final-result');
const finalScoreEl = document.getElementById('final-score');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? 1) || 1;

const audio = createAudio();
const input = bindInput(window);
let world = createWorld(seed);
let screen = 'title';
let matchesPlayed = 0;

window.__game = { world: () => world, get screen() { return screen; } };

function sync() {
  titleEl.classList.toggle('hidden', screen !== 'title');
  fulltimeEl.classList.toggle('hidden', screen !== 'fulltime');
  if (screen === 'fulltime') {
    finalResultEl.textContent = resultText(world);
    finalScoreEl.textContent = `Sunfield ${world.score[0]} · ${world.score[1]} Northmere`;
  }
}

function startMatch() {
  matchesPlayed += 1;
  world = createWorld(seed + matchesPlayed - 1);
  screen = 'play';
  audio.unlock();
  sync();
}

document.getElementById('begin').addEventListener('click', startMatch);
document.getElementById('again').addEventListener('click', startMatch);
window.addEventListener('keydown', (event) => {
  audio.unlock();
  if (event.code === 'Enter' && screen !== 'play') startMatch();
  if ((event.code === 'KeyR') && screen === 'fulltime') startMatch();
});

if (shot) {
  const staged = stageShot(shot, world);
  screen = staged.screen;
}
sync();

const STEP = 1 / 120;
let last = performance.now();
let accumulator = 0;

function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (screen === 'play' && !shot) {
    accumulator += elapsed;
    const frameInput = input.readInput();
    let first = true;
    while (accumulator >= STEP) {
      const stepInput = first
        ? frameInput
        : { ...frameInput, pass: false, shoot: false };
      stepWorld(world, stepInput, STEP);
      first = false;
      accumulator -= STEP;
    }
    for (const event of world.events) audio.playEvent(event);
    world.events.length = 0;
    if (world.finished) {
      screen = 'fulltime';
      sync();
    }
  }
  drawScene(ctx, world, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A visible tripwire for the screenshot pass: any script error lands in
// the page title, so a headless check can see it without a console.
window.addEventListener('error', (event) => {
  document.title = `ERROR: ${event.message}`;
});
