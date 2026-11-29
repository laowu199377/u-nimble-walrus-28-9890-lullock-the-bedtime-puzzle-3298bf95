// The world: one slow ring of dream petals circling the moon. Each petal has a home — a faint
// outline fixed on the ring's circle — and the player turns the ring gently until the petal
// rests in it. A petal that stays aligned settles with a soft chime, the dusk deepens one
// notch, and the next petal wakes. Five settled petals end the puzzle; the session then
// closes on the breathing cue, which the loop times. No score, no timer, no fail state.

import { ALIGN_DEG, BREATH, DRIFT_DEG, PETALS, RING, SETTLE_SECONDS, TURN_DEG } from './config.js';

export const EVENT_SETTLE = 1;
export const EVENT_DONE = 2;

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

function angularDistance(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return Math.abs(d);
}

export function createWorld(random) {
  const state = {
    time: 0,
    angle: 0,
    petals: [],
    current: 0,
    alignTime: 0,
    dusk: 0,
    stars: [],
  };

  function makeStars() {
    state.stars = [];
    for (let i = 0; i < 110; i += 1) {
      state.stars.push({
        x: random() * 1280,
        y: random() * 720,
        r: 0.6 + random() * 1.5,
        phase: random() * TAU,
        speed: 0.25 + random() * 0.6,
      });
    }
  }

  function reset() {
    state.time = 0;
    state.current = 0;
    state.alignTime = 0;
    state.dusk = 0;
    state.petals = [];
    for (let i = 0; i < PETALS; i += 1) {
      state.petals.push({
        // Where the petal sits on the ring, and where its home waits in the world.
        offset: (i * TAU) / PETALS + (random() - 0.5) * 0.24,
        home: (i * TAU) / PETALS + (random() - 0.5) * 0.2,
        settled: false,
      });
    }
    // Start the ring a gentle turn away from the first petal's home.
    state.angle = state.petals[0].home - state.petals[0].offset + (0.9 + random() * 0.5);
    makeStars();
  }

  reset();

  /**
   * Advance the world one fixed step. `direction` is -1, 0 or 1 from the keys, `drag` the
   * radians the pointer swept. When `playing` is false the ring only drifts and sways.
   * Returns EVENT_* flags.
   */
  function step(dt, direction, drag, playing) {
    state.time += dt;
    // The ring always turns at a gentle pace, even while the player only watches.
    state.angle += DRIFT_DEG * DEG * dt;
    if (!playing) return 0;
    state.angle += direction * TURN_DEG * DEG * dt;
    state.angle += drag;
    if (state.current >= PETALS) return 0;

    const petal = state.petals[state.current];
    const worldAngle = state.angle + petal.offset;
    if (angularDistance(worldAngle, petal.home) < ALIGN_DEG * DEG) {
      state.alignTime += dt;
      if (state.alignTime >= SETTLE_SECONDS) {
        petal.settled = true;
        state.current += 1;
        state.alignTime = 0;
        state.dusk = state.current / PETALS;
        if (state.current >= PETALS) return EVENT_SETTLE | EVENT_DONE;
        return EVENT_SETTLE;
      }
    } else {
      state.alignTime = 0;
    }
    return 0;
  }

  /** The petal the player is guiding now, or null when all are home. */
  function currentPetal() {
    return state.current < PETALS ? state.petals[state.current] : null;
  }

  /** 0..1 through the current half-breath, and whether it is an inhale. */
  function breathAt(elapsed) {
    const cycle = BREATH.inhale + BREATH.exhale;
    const breathIndex = Math.floor(elapsed / cycle);
    const within = elapsed - breathIndex * cycle;
    if (within < BREATH.inhale) return { index: breathIndex, inhaling: true, phase: within / BREATH.inhale };
    return { index: breathIndex, inhaling: false, phase: (within - BREATH.inhale) / BREATH.exhale };
  }

  return { state, step, reset, currentPetal, breathAt, RING };
}
