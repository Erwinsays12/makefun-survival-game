// Synthesised sound for Ember Isle. No audio files: every effect is built
// from WebAudio oscillators and filtered noise, so the game loads nothing.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let crackleTimer = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.12, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, type) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = type || 'lowpass';
    filter.frequency.value = filterFreq || 800;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol || 0.1, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(c.destination);
    src.start(t0);
  }

  const sfx = {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    chop() {
      noise(0.09, 0.22, 500);
      tone(140, 0.08, 'triangle', 0.14, 70);
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.12, 990);
    },
    eat() {
      tone(320, 0.07, 'sine', 0.1, 240);
      setTimeout(() => tone(420, 0.07, 'sine', 0.09, 300), 90);
    },
    craft() {
      tone(520, 0.1, 'triangle', 0.12, 780);
      setTimeout(() => tone(780, 0.12, 'triangle', 0.1, 1040), 110);
    },
    hurt() {
      tone(220, 0.22, 'sawtooth', 0.14, 90);
      noise(0.15, 0.12, 400);
    },
    wolfHit() {
      tone(180, 0.1, 'square', 0.1, 120);
    },
    wolfDie() {
      tone(300, 0.4, 'sawtooth', 0.12, 60);
    },
    howl() {
      tone(520, 0.9, 'sine', 0.07, 780);
      setTimeout(() => tone(620, 0.7, 'sine', 0.05, 880), 250);
    },
    fire() {
      noise(0.25, 0.05, 1200, 'bandpass');
    },
    denied() {
      tone(160, 0.12, 'square', 0.08, 120);
    },
    victory() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.12), i * 140));
    },
    gameOver() {
      [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.11), i * 180));
    },
    // A soft crackle loop while the player stands near a lit campfire.
    startCrackle() {
      if (crackleTimer) return;
      crackleTimer = setInterval(() => {
        if (!muted) noise(0.12, 0.03, 2400, 'bandpass');
      }, 260);
    },
    stopCrackle() {
      if (crackleTimer) {
        clearInterval(crackleTimer);
        crackleTimer = null;
      }
    },
  };
  return sfx;
}
