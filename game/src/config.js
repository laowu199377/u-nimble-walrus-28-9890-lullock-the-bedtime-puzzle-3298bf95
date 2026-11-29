// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The ring's own slow drift, degrees per second: the piece turns at a gentle pace on its own. */
export const DRIFT_DEG = 1.6;
/** The fastest the player can turn the ring, degrees per second: unhurried by design. */
export const TURN_DEG = 34;
/** How close, in degrees, a petal must be to its home to count as aligned. */
export const ALIGN_DEG = 7;
/** Seconds of steady alignment before a petal settles. */
export const SETTLE_SECONDS = 0.7;

/** How many dream petals make one session. */
export const PETALS = 5;
/** The ring's centre and radius, in logical pixels. */
export const RING = { x: 640, y: 372, radius: 218 };
/** The moon's centre and radius. */
export const MOON = { x: 640, y: 372, radius: 108 };

/** One breath: inhale seconds, exhale seconds, and how many breaths close the session. */
export const BREATH = { inhale: 4, exhale: 6, count: 3 };

export const PALETTE = {
  // Dusk sky at the start of the session (soft violet dusk) …
  skyTopStart: '#3d3a6e',
  skyBottomStart: '#8f7ba8',
  // … and at the end (deep indigo night).
  skyTopEnd: '#0d0d24',
  skyBottomEnd: '#232350',
  moon: '#f6ead0',
  moonGlow: '#e8d5a8',
  star: '#e8e4ff',
  ring: '#8f86c2',
  ringFaint: '#5d568f',
  petal: '#f4b8c1',
  petalCore: '#ffd9a8',
  petalSettled: '#b7a8e8',
  home: '#e8c96a',
  text: '#f2eef7',
  muted: '#b9b3d6',
  breath: '#c9b8f2',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
