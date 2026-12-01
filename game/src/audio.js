// Starforge Salvage — synthesized sound effects.
// Every sound is built from oscillators at play time; the game ships no
// audio files. Audio starts only after a user gesture, and M mutes.

export function createAudio() {
  const state = { ctx: null, muted: false };

  function ensure() {
    if (!state.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      state.ctx = new AC();
    }
    if (state.ctx.state === 'suspended') state.ctx.resume();
    return state.ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (state.muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, lowpass) {
    if (state.muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Deterministic hiss: a fixed-seed LCG, not Math.random — the game
    // never reads an unseeded source of randomness.
    let s = 0x9e3779b9;
    for (let i = 0; i < len; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      data[i] = (s / 4294967296 * 2 - 1) * (1 - i / len);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { state.muted = !state.muted; return state.muted; },
    get muted() { return state.muted; },
    catchShard(combo) {
      const base = 520 + Math.min(combo, 12) * 28;
      tone(base, 0.09, 'sine', 0.16, base * 1.6);
    },
    catchCore() {
      tone(660, 0.12, 'triangle', 0.18, 990);
      tone(990, 0.18, 'sine', 0.14, 1320);
    },
    nearMiss() { tone(880, 0.06, 'square', 0.05, 1180); },
    mineHit() {
      noise(0.35, 0.30, 900);
      tone(160, 0.30, 'sawtooth', 0.20, 40);
    },
    pulse() {
      tone(220, 0.25, 'sawtooth', 0.12, 880);
      noise(0.18, 0.10, 2400);
    },
    waveUp() {
      tone(392, 0.10, 'triangle', 0.14);
      tone(523, 0.10, 'triangle', 0.14);
      tone(659, 0.16, 'triangle', 0.16);
    },
    gameOver() {
      tone(392, 0.22, 'triangle', 0.16, 370);
      tone(311, 0.22, 'triangle', 0.16, 294);
      tone(233, 0.45, 'triangle', 0.18, 175);
    },
  };
}
