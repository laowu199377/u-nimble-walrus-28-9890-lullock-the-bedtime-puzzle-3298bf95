// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// session moves between five screens: title, play, paused, the breathing cue and goodnight.
//
// ?seed=N fixes the petal pattern. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BREATH, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DONE, EVENT_SETTLE } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_BREATH, SCREEN_GOODNIGHT, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { RING } from './config.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

/** A small handle for automated checks: the live world and screen, nothing more. */
window.__lullock = { world, get screen() { return screen; }, get breathT() { return breathT; } };

let screen = SCREEN_TITLE;
let breathT = 0;
let muted = false;

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.breath, muted);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, RING);
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startSession() {
    world.reset();
    breathT = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Turn the ring gently and bring each dream petal home.');
  }

  function beginBreath() {
    screen = SCREEN_BREATH;
    breathT = 0;
    audio.startBreath();
    announce('All five petals are home. Breathe in… breathe out…');
  }

  function endSession() {
    screen = SCREEN_GOODNIGHT;
    audio.stopBreath();
    announce('Goodnight. Close your eyes — the night will keep the rest.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions) audio.unlock();
    if (actions & ACTION_MUTE) {
      muted = !muted;
      audio.setMuted(muted);
      audio.setDusk(world.state.dusk);
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      audio.stopBreath();
      startSession();
      return;
    }
    if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) startSession();
    else if (actions & ACTION_CONFIRM && screen === SCREEN_GOODNIGHT) startSession();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, 0, 0, false);
      return;
    }
    if (screen === SCREEN_BREATH) {
      breathT += STEP;
      const breath = world.breathAt(breathT);
      audio.breathPhase(breath.phase, breath.inhaling);
      if (breath.index >= BREATH.count) endSession();
      return;
    }
    const events = world.step(STEP, input.direction(), input.takeDrag(), true);
    if (events & EVENT_SETTLE) {
      audio.chime();
      audio.setDusk(world.state.dusk);
      announce(`A petal is home. ${world.state.current} of 5 resting.`);
    }
    if (events & EVENT_DONE) beginBreath();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_BREATH) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_BREATH)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const breath = screen === SCREEN_BREATH ? world.breathAt(breathT) : null;
    renderer.draw(world.state, screen, breath, muted);
  }

  // Leaving the tab pauses a running game rather than letting the ring drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Lullock. Press Space or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
