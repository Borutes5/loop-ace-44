/** Procedural Web Audio. Context is created on the first gesture (iOS-safe). */
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let quiet = false;
  let charge = null;
  const voices = [];

  function ensure() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.42;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 8;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.003;
    comp.release.value = 0.12;
    master.connect(comp);
    comp.connect(ctx.destination);
  }

  function unlock() {
    try {
      ensure();
      if (!ctx) return;
      if (ctx.state === "suspended") ctx.resume();
      const buf = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(master);
      src.start();
    } catch {
      /* audio is optional */
    }
  }

  function reap() {
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let i = voices.length - 1; i >= 0; i--) {
      if (voices[i].end > now) continue;
      try { voices[i].node.disconnect(); } catch { /* already stopped */ }
      try { voices[i].gain.disconnect(); } catch { /* already stopped */ }
      voices.splice(i, 1);
    }
  }

  function track(node, gain, end) {
    voices.push({ node, gain, end });
    reap();
  }

  function envGain(peak, dur) {
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(Math.max(0.0001, peak), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(master);
    return { g, t };
  }

  function tone({ freq, freq2, dur, type = "square", gain = 0.12, delay = 0 }) {
    if (!ctx || muted || quiet) return;
    try {
      const { g, t } = envGain(gain, dur);
      const start = t + delay;
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(freq, start);
      if (freq2) o.frequency.exponentialRampToValueAtTime(Math.max(28, freq2), start + dur);
      o.connect(g);
      o.start(start);
      const end = start + dur + 0.02;
      o.stop(end);
      track(o, g, end);
    } catch {
      /* ignore */
    }
  }

  function noise({ dur, gain = 0.2, freq = 700, type = "bandpass", delay = 0 }) {
    if (!ctx || muted || quiet) return;
    try {
      const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, n, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      const { g, t } = envGain(gain, dur);
      src.connect(filter);
      filter.connect(g);
      const start = t + delay;
      src.start(start);
      track(src, g, start + dur);
    } catch {
      /* ignore */
    }
  }

  return {
    unlock,
    tick() {
      try { reap(); } catch { /* ignore */ }
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.42;
      return muted;
    },
    setQuiet(value) {
      quiet = !!value;
      if (quiet) this.chargeStop();
    },
    shoot() {
      tone({ freq: 880, freq2: 520, dur: 0.045, type: "square", gain: 0.055 });
    },
    charge(level) {
      if (!ctx || quiet) return;
      try {
        if (!charge) {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = "sawtooth";
          g.gain.value = 0.0001;
          o.connect(g);
          g.connect(master);
          o.start();
          charge = { o, g };
        }
        const t = ctx.currentTime;
        charge.o.frequency.setTargetAtTime(90 + level * 340, t, 0.04);
        charge.g.gain.setTargetAtTime(muted ? 0 : 0.012 + level * 0.045, t, 0.05);
      } catch {
        /* ignore */
      }
    },
    chargeStop() {
      if (!charge || !ctx) return;
      try {
        const { o, g } = charge;
        charge = null;
        const t = ctx.currentTime;
        g.gain.cancelScheduledValues(t);
        g.gain.setTargetAtTime(0.0001, t, 0.03);
        const end = t + 0.12;
        o.stop(end);
        track(o, g, end);
      } catch {
        charge = null;
      }
    },
    blast() {
      noise({ dur: 0.28, gain: 0.32, freq: 280, type: "lowpass" });
      tone({ freq: 220, freq2: 55, dur: 0.32, type: "sawtooth", gain: 0.14 });
    },
    explode() {
      noise({ dur: 0.22, gain: 0.22, freq: 480 });
      tone({ freq: 160, freq2: 48, dur: 0.18, type: "triangle", gain: 0.08 });
    },
    medal() {
      tone({ freq: 880, dur: 0.06, type: "square", gain: 0.06 });
      tone({ freq: 1320, dur: 0.09, type: "square", gain: 0.05, delay: 0.05 });
    },
    pickup() {
      tone({ freq: 523, dur: 0.07, type: "square", gain: 0.06 });
      tone({ freq: 659, dur: 0.07, type: "square", gain: 0.06, delay: 0.07 });
      tone({ freq: 784, dur: 0.12, type: "square", gain: 0.06, delay: 0.14 });
    },
    loop() {
      noise({ dur: 0.42, gain: 0.16, freq: 1400 });
      tone({ freq: 180, freq2: 880, dur: 0.48, type: "sawtooth", gain: 0.06 });
    },
    siren() {
      for (let i = 0; i < 4; i++) {
        tone({
          freq: i % 2 === 0 ? 740 : 520,
          dur: 0.16,
          type: "square",
          gain: 0.05,
          delay: i * 0.18,
        });
      }
    },
    bossBoom() {
      noise({ dur: 0.45, gain: 0.34, freq: 140, type: "lowpass" });
      tone({ freq: 70, freq2: 32, dur: 0.48, type: "sine", gain: 0.2 });
    },
    hit() {
      noise({ dur: 0.14, gain: 0.22, freq: 220, type: "lowpass" });
      tone({ freq: 110, freq2: 50, dur: 0.14, type: "square", gain: 0.08 });
    },
    fanfare() {
      const notes = [523, 659, 784, 1046];
      notes.forEach((freq, i) => {
        tone({ freq, dur: 0.16, type: "square", gain: 0.06, delay: i * 0.11 });
      });
    },
  };
}
