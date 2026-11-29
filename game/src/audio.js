// All sound is generated with WebAudio: a low, slow pad, a soft chime when a petal settles,
// and a tone that rises and falls with the closing breaths. No audio files exist, so nothing
// is fetched. Audio only starts after a user gesture, and every call is guarded so a browser
// without audio (or a headless one) simply stays silent.

export function createAudio() {
  let ctx = null;
  let master = null;
  let padGain = null;
  let breathOsc = null;
  let breathGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (started) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);
      // The pad: two low sines, a fifth apart, through a low-pass filter — barely there.
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      padGain = ctx.createGain();
      padGain.gain.value = 0.035;
      filter.connect(padGain);
      padGain.connect(master);
      for (const freq of [110, 164.81]) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        osc.connect(filter);
        osc.start();
      }
      started = true;
      return true;
    } catch {
      return false;
    }
  }

  /** Call on the first gesture: start the pad and resume a suspended context. */
  function unlock() {
    if (!ensure()) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
    } catch {
      // A context that will not resume stays silent.
    }
  }

  /** The scene's quieting: dusk 0 is full volume, dusk 1 is barely a whisper. */
  function setDusk(dusk) {
    if (!master || !ctx) return;
    try {
      const target = muted ? 0 : 0.9 * (1 - dusk * 0.62);
      master.gain.setTargetAtTime(target, ctx.currentTime, 0.8);
    } catch {
      // Ignore audio errors: the game plays on silently.
    }
  }

  function setMuted(value) {
    muted = value;
  }

  function isMuted() {
    return muted;
  }

  /** One soft chime: two sines a fifth apart, fading out over two and a half seconds. */
  function chime() {
    if (!ctx || !master || muted) return;
    try {
      const now = ctx.currentTime;
      for (const [freq, level] of [[523.25, 0.11], [783.99, 0.06]]) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(level, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.5);
        osc.connect(gain);
        gain.connect(master);
        osc.start(now);
        osc.stop(now + 2.6);
      }
    } catch {
      // Ignore audio errors: the game plays on silently.
    }
  }

  /** Start the breathing tone: one sine that follows the breath, in and out. */
  function startBreath() {
    if (!ctx || !master) return;
    try {
      stopBreath();
      breathOsc = ctx.createOscillator();
      breathOsc.type = 'sine';
      breathOsc.frequency.value = 196;
      breathGain = ctx.createGain();
      breathGain.gain.value = muted ? 0 : 0.045;
      breathOsc.connect(breathGain);
      breathGain.connect(master);
      breathOsc.start();
    } catch {
      // Ignore audio errors: the game plays on silently.
    }
  }

  /** phase 0..1 through the current half-breath, rising on inhale, falling on exhale. */
  function breathPhase(phase, inhaling) {
    if (!breathOsc || !ctx) return;
    try {
      const freq = inhaling ? 196 + 50.9 * phase : 246.9 - 50.9 * phase;
      breathOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.4);
    } catch {
      // Ignore audio errors: the game plays on silently.
    }
  }

  function stopBreath() {
    try {
      if (breathOsc) breathOsc.stop();
    } catch {
      // Already stopped.
    }
    breathOsc = null;
    breathGain = null;
  }

  return { unlock, setDusk, setMuted, isMuted, chime, startBreath, breathPhase, stopBreath };
}
