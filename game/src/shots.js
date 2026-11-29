// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed amount of time, steered by a simple autopilot that turns the
// ring toward the waking petal's home, so the frame is what a real session looks like and the
// same seed always gives the same frame.

import { ALIGN_DEG, PETALS, STEP } from './config.js';
import { EVENT_DONE, EVENT_SETTLE } from './world.js';
import { SCREEN_BREATH, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TAU = Math.PI * 2;
const START_SECONDS = 6;
const PLAY_SECONDS = 150;
const END_LIMIT_SECONDS = 600;

function wrapAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

/** Turn the ring toward the waking petal's home: -1, 0 or 1. */
function autopilot(world) {
  const state = world.state;
  const petal = world.currentPetal();
  if (!petal) return 0;
  const delta = wrapAngle(petal.home - petal.offset - state.angle);
  if (Math.abs(delta) < (ALIGN_DEG * Math.PI) / 180 / 2) return 0;
  return delta > 0 ? 1 : -1;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw and, for the end scene, where in the first breath to show it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, 0, 0, false);
    return { screen: SCREEN_TITLE, breath: null };
  }
  const settledTarget = name === 'end' ? PETALS : 3;
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, autopilot(world), 0, true);
    if (world.state.current >= settledTarget) break;
    if (events & EVENT_DONE) break;
    void EVENT_SETTLE;
  }
  if (name === 'end') {
    // Mid-inhale of the first breath: the circle half grown, the room fully dim.
    return { screen: SCREEN_BREATH, breath: { index: 0, inhaling: true, phase: 0.45 } };
  }
  return { screen: SCREEN_PLAY, breath: null };
}
