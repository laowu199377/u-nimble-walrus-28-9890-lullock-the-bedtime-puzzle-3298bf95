// The renderer: one canvas, a fixed 1280x720 logical field scaled to the window. Everything
// is drawn with the canvas 2D API — soft gradients, a glowing moon, a ring of dream petals —
// so the app needs no image files at all. The scene dims as dusk deepens: the sky sinks from
// violet dusk to deep indigo and the stars come out.

import { BREATH, FIELD, FONT, MOON, PALETTE, PETALS, RING } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_BREATH = 'breath';
export const SCREEN_GOODNIGHT = 'goodnight';

const TAU = Math.PI * 2;

function hexRgb(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  const c = ca.map((v, i) => Math.round(v + (cb[i] - v) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * ratio);
    canvas.height = Math.floor(window.innerHeight * ratio);
  }
  resize();
  window.addEventListener('resize', resize);

  /** A petal: a soft teardrop pointing along +y of the local frame, centred on its base. */
  function petalPath(size) {
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.62);
    ctx.bezierCurveTo(size * 0.52, -size * 0.28, size * 0.5, size * 0.42, 0, size * 0.62);
    ctx.bezierCurveTo(-size * 0.5, size * 0.42, -size * 0.52, -size * 0.28, 0, -size * 0.62);
    ctx.closePath();
  }

  function drawSky(dusk) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, mix(PALETTE.skyTopStart, PALETTE.skyTopEnd, dusk));
    grad.addColorStop(1, mix(PALETTE.skyBottomStart, PALETTE.skyBottomEnd, dusk));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawStars(state) {
    const dusk = state.dusk;
    if (dusk <= 0.02) return;
    for (const star of state.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(state.time * star.speed + star.phase);
      ctx.globalAlpha = dusk * twinkle * 0.9;
      ctx.fillStyle = PALETTE.star;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawMoon(dusk) {
    const glow = ctx.createRadialGradient(MOON.x, MOON.y, MOON.radius * 0.4, MOON.x, MOON.y, MOON.radius * 2.6);
    glow.addColorStop(0, 'rgba(246, 234, 208, 0.28)');
    glow.addColorStop(1, 'rgba(246, 234, 208, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(MOON.x - MOON.radius * 2.6, MOON.y - MOON.radius * 2.6, MOON.radius * 5.2, MOON.radius * 5.2);
    const body = ctx.createRadialGradient(MOON.x - 34, MOON.y - 30, 12, MOON.x, MOON.y, MOON.radius);
    body.addColorStop(0, '#fdf6e0');
    body.addColorStop(1, PALETTE.moon);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(MOON.x, MOON.y, MOON.radius, 0, TAU);
    ctx.fill();
    // Three faint craters, barely there.
    ctx.fillStyle = 'rgba(190, 170, 130, 0.35)';
    for (const [cx, cy, cr] of [[-38, 12, 16], [24, -34, 12], [30, 34, 19]]) {
      ctx.beginPath();
      ctx.arc(MOON.x + cx, MOON.y + cy, cr, 0, TAU);
      ctx.fill();
    }
    void dusk;
  }

  function drawRingAndPetals(state, screen) {
    // The faint ring the petals travel on.
    ctx.strokeStyle = `rgba(143, 134, 194, ${0.35 + state.dusk * 0.15})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(RING.x, RING.y, RING.radius, 0, TAU);
    ctx.stroke();

    // Each petal's home: a dashed gold outline waiting on the ring.
    for (let i = 0; i < state.petals.length; i += 1) {
      const petal = state.petals[i];
      if (petal.settled) continue;
      const x = RING.x + Math.cos(petal.home) * RING.radius;
      const y = RING.y + Math.sin(petal.home) * RING.radius;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(petal.home + Math.PI / 2);
      ctx.setLineDash([7, 7]);
      ctx.strokeStyle = 'rgba(232, 201, 106, 0.55)';
      ctx.lineWidth = 2;
      petalPath(46);
      ctx.stroke();
      ctx.restore();
    }
    ctx.setLineDash([]);

    // The petals themselves, riding the ring.
    for (let i = 0; i < state.petals.length; i += 1) {
      const petal = state.petals[i];
      const bob = Math.sin(state.time * 0.5 + i * 1.3) * 4;
      const radius = RING.radius + bob;
      const angle = state.angle + petal.offset;
      const x = RING.x + Math.cos(angle) * radius;
      const y = RING.y + Math.sin(angle) * radius;
      const isCurrent = i === state.current && screen === SCREEN_PLAY;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle + Math.PI / 2);
      const size = isCurrent ? 52 : 46;
      if (isCurrent) {
        // The waking petal glows and breathes gently.
        const pulse = 0.75 + 0.25 * Math.sin(state.time * 1.4);
        ctx.shadowColor = 'rgba(255, 217, 168, 0.9)';
        ctx.shadowBlur = 26 * pulse;
      } else if (petal.settled) {
        ctx.shadowColor = 'rgba(183, 168, 232, 0.5)';
        ctx.shadowBlur = 10;
      }
      const grad = ctx.createLinearGradient(0, -size, 0, size);
      if (petal.settled) {
        grad.addColorStop(0, '#c9bcf0');
        grad.addColorStop(1, PALETTE.petalSettled);
      } else {
        grad.addColorStop(0, PALETTE.petalCore);
        grad.addColorStop(1, PALETTE.petal);
      }
      ctx.fillStyle = grad;
      ctx.globalAlpha = petal.settled ? 0.75 : isCurrent ? 1 : 0.85;
      petalPath(size);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawProgress(state) {
    // Five small dots at the bottom: one lights for each petal home.
    for (let i = 0; i < PETALS; i += 1) {
      const x = FIELD.width / 2 + (i - (PETALS - 1) / 2) * 26;
      const y = FIELD.height - 34;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, TAU);
      ctx.fillStyle = i < state.current ? 'rgba(232, 201, 106, 0.95)' : 'rgba(185, 179, 214, 0.35)';
      ctx.fill();
    }
  }

  function text(str, x, y, size, colour, alpha = 1, weight = 300) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = colour;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
    ctx.globalAlpha = 1;
  }

  function drawTitle(state, muted) {
    text('Lullock', FIELD.width / 2, 108, 64, PALETTE.text, 0.95, 200);
    text('a bedtime puzzle', FIELD.width / 2, 158, 24, PALETTE.muted, 0.9);
    text('Turn the ring gently —  ←  →  or drag  —', FIELD.width / 2, 596, 21, PALETTE.text, 0.85);
    text('and bring each dream petal home.', FIELD.width / 2, 626, 21, PALETTE.text, 0.85);
    text('No score. No hurry.', FIELD.width / 2, 662, 18, PALETTE.muted, 0.8);
    text('Press Space or click to begin', FIELD.width / 2, 700 - 8, 19, PALETTE.home, 0.9);
    void state;
    void muted;
  }

  function drawPlayHint(state) {
    if (state.current === 0) {
      text('bring the glowing petal home', FIELD.width / 2, 92, 21, PALETTE.muted, 0.85);
    } else if (state.current < PETALS) {
      text('softly now — the next petal is waking', FIELD.width / 2, 92, 21, PALETTE.muted, 0.6);
    }
    text('←  →  or drag to turn · M sound · P pause', FIELD.width / 2, FIELD.height - 62, 15, PALETTE.muted, 0.55);
  }

  function drawBreath(breath) {
    const cx = FIELD.width / 2;
    const cy = FIELD.height / 2 - 20;
    // The dim has already deepened; the breathing circle is the only bright thing.
    const radius = 96 + 62 * (breath.inhaling ? breath.phase : 1 - breath.phase);
    const glow = ctx.createRadialGradient(cx, cy, radius * 0.3, cx, cy, radius * 1.5);
    glow.addColorStop(0, 'rgba(201, 184, 242, 0.30)');
    glow.addColorStop(1, 'rgba(201, 184, 242, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - radius * 1.6, cy - radius * 1.6, radius * 3.2, radius * 3.2);
    ctx.strokeStyle = PALETTE.breath;
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
    text(breath.inhaling ? 'breathe in' : 'breathe out', cx, cy, 30, PALETTE.text, 0.95, 300);
    text(`breath ${Math.min(breath.index + 1, BREATH.count)} of ${BREATH.count}`, cx, cy + 150, 18, PALETTE.muted, 0.8);
  }

  function drawGoodnight() {
    text('Goodnight.', FIELD.width / 2, FIELD.height / 2 - 40, 52, PALETTE.text, 0.95, 200);
    text('Close your eyes — the night will keep the rest.', FIELD.width / 2, FIELD.height / 2 + 22, 21, PALETTE.muted, 0.9);
    text('press R or click to begin again', FIELD.width / 2, FIELD.height / 2 + 66, 18, PALETTE.home, 0.85);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8, 8, 26, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('Paused', FIELD.width / 2, FIELD.height / 2 - 10, 40, PALETTE.text, 0.95, 300);
    text('press P to drift on', FIELD.width / 2, FIELD.height / 2 + 36, 19, PALETTE.muted, 0.9);
  }

  function draw(state, screen, breath, muted) {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const offsetX = (canvas.width - FIELD.width * scale) / 2;
    const offsetY = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b0b1e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);

    drawSky(state.dusk);
    drawStars(state);
    if (screen !== SCREEN_BREATH && screen !== SCREEN_GOODNIGHT) {
      drawMoon(state.dusk);
      drawRingAndPetals(state, screen);
    }
    if (screen === SCREEN_TITLE) drawTitle(state, muted);
    if (screen === SCREEN_PLAY) drawPlayHint(state);

    // The dimming: a night veil that deepens with the session. On the breathing and
    // goodnight screens the veil goes down first, so the breathing circle and its words
    // stay bright on top of the dark; during play it settles over the scene instead.
    if (screen === SCREEN_BREATH || screen === SCREEN_GOODNIGHT) {
      ctx.fillStyle = 'rgba(6, 6, 26, 0.5)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      if (screen === SCREEN_BREATH && breath) drawBreath(breath);
      if (screen === SCREEN_GOODNIGHT) drawGoodnight();
    } else {
      if (screen === SCREEN_PLAY || screen === SCREEN_TITLE) drawProgress(state);
      const veil = state.dusk * 0.34;
      if (veil > 0) {
        ctx.fillStyle = `rgba(6, 6, 26, ${veil})`;
        ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      }
    }
    if (screen === SCREEN_PAUSED) drawPaused();
    if (muted) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `300 15px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = 0.7;
      ctx.fillText('muted — M for sound', FIELD.width - 24, 28);
      ctx.globalAlpha = 1;
    }
  }

  return { draw };
}
