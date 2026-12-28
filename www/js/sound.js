/* Lightweight Web Audio API Synthesizer + Android Haptics */
window.SoundFX = (function () {
  let ctx = null;
  let enabled = true;
  let hapticEnabled = true;

  function ensureCtx() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type = "sine", vol = 0.08, delay = 0) {
    const ac = ensureCtx();
    if (!ac) return;
    const t = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function vib(pattern) {
    if (!hapticEnabled) return;
    if (navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch (_) {}
    }
  }

  return {
    setSound(v) { enabled = !!v; },
    setHaptic(v) { hapticEnabled = !!v; },
    tap() {
      tone(520, 0.045, "triangle", 0.05);
      vib(8);
    },
    type() {
      tone(660, 0.05, "sine", 0.055);
      vib(10);
    },
    erase() {
      tone(320, 0.05, "sine", 0.045);
      vib(8);
    },
    hint() {
      tone(740, 0.1, "triangle", 0.07, 0);
      tone(1046, 0.16, "sine", 0.08, 0.08);
      vib([15, 25, 15]);
    },
    wrong() {
      tone(220, 0.14, "sawtooth", 0.05, 0);
      tone(175, 0.18, "sawtooth", 0.05, 0.1);
      vib([40, 30, 40]);
    },
    wordSolved() {
      tone(523, 0.11, "triangle", 0.075, 0);
      tone(659, 0.11, "triangle", 0.075, 0.07);
      tone(784, 0.18, "sine", 0.085, 0.14);
      vib([18, 25, 32]);
    },
    levelWin() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
      const times = [0, 0.09, 0.18, 0.28, 0.42, 0.52];
      notes.forEach((n, i) => tone(n, i === 5 ? 0.42 : 0.14, "triangle", 0.09, times[i]));
      vib([30, 40, 30, 40, 70]);
    }
  };
})();
