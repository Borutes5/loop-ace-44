/** Procedural Web Audio. Context is created on the first gesture (iOS-safe). */
import { MUTE_KEY } from "./config.js";

function readMuted() {
  try { return localStorage.getItem(MUTE_KEY) === "1"; } catch { return false; }
}

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = readMuted();
  let quiet = false;
  let charge = null;
  const voices = [];

  function ensure() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.34;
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

  function jitter(freq, amount) {
    if (!amount) return freq;
    return freq * (1 + (Math.random() * 2 - 1) * amount);
  }

  function tone({ freq, freq2, dur, type = "square", gain = 0.08, delay = 0, vary = 0.035 }) {
    if (!ctx || muted || quiet) return;
    try {
      const wobble = jitter(1, vary);
      const f1 = Math.max(28, freq * wobble);
      const f2 = freq2 ? Math.max(28, freq2 * wobble) : 0;
      const { g, t } = envGain(Math.min(0.16, gain), dur);
      const start = t + delay;
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f1, start);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, start + dur);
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
      return this.setMuted(!muted);
    },
    setMuted(value) {
      muted = !!value;
      if (master) master.gain.value = muted ? 0 : 0.34;
      try { localStorage.setItem(MUTE_KEY, muted ? "1" : "0"); } catch { /* private mode */ }
      if (muted) this.chargeStop();
      return muted;
    },
    setQuiet(value) {
      quiet = !!value;
      if (quiet) this.chargeStop();
    },
    shoot(level = 1) {
      const base = level >= 3 ? 760 : level === 2 ? 820 : 920;
      tone({ freq: base, freq2: base * 0.62, dur: 0.04, type: "square", gain: 0.045, vary: 0.05 });
      if (level > 1) {
        tone({ freq: base * 1.35, freq2: base, dur: 0.03, type: "triangle", gain: 0.02, vary: 0.04 });
      }
    },
    hitTick() {
      tone({ freq: 1480, freq2: 420, dur: 0.035, type: "square", gain: 0.03, vary: 0.08 });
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
      this.explodeSmall();
    },
    explodeSmall() {
      noise({ dur: 0.16, gain: 0.12, freq: 620 });
      tone({ freq: 210, freq2: 70, dur: 0.14, type: "triangle", gain: 0.05, vary: 0.06 });
    },
    explodeHeavy() {
      noise({ dur: 0.32, gain: 0.16, freq: 240, type: "lowpass" });
      tone({ freq: 140, freq2: 36, dur: 0.28, type: "sawtooth", gain: 0.07, vary: 0.04 });
      tone({ freq: 320, freq2: 90, dur: 0.12, type: "square", gain: 0.03, delay: 0.02, vary: 0.05 });
    },
    medal(mult = 1) {
      const root = ({ 1: 660, 2: 880, 4: 1174, 8: 1568 })[mult] || 880;
      tone({ freq: root, dur: 0.07, type: "square", gain: 0.045, vary: 0.01 });
      tone({ freq: root * 1.5, dur: 0.09, type: "triangle", gain: 0.03, delay: 0.05, vary: 0.01 });
    },
    pickup() {
      this.wingman();
    },
    wingman() {
      tone({ freq: 523, dur: 0.07, type: "square", gain: 0.05, vary: 0.015 });
      tone({ freq: 659, dur: 0.07, type: "square", gain: 0.045, delay: 0.07, vary: 0.015 });
      tone({ freq: 784, dur: 0.12, type: "triangle", gain: 0.04, delay: 0.14, vary: 0.015 });
    },
    spread() {
      tone({ freq: 494, dur: 0.06, type: "square", gain: 0.045, vary: 0.02 });
      tone({ freq: 740, dur: 0.08, type: "square", gain: 0.04, delay: 0.06, vary: 0.02 });
      tone({ freq: 988, dur: 0.1, type: "triangle", gain: 0.035, delay: 0.12, vary: 0.02 });
    },
    ready() {
      tone({ freq: 1046, dur: 0.05, type: "sine", gain: 0.03, vary: 0 });
      tone({ freq: 1568, dur: 0.08, type: "sine", gain: 0.025, delay: 0.05, vary: 0 });
    },
    loop() {
      noise({ dur: 0.36, gain: 0.1, freq: 1600 });
      tone({ freq: 160, freq2: 920, dur: 0.42, type: "sawtooth", gain: 0.045, vary: 0.02 });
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
      noise({ dur: 0.4, gain: 0.18, freq: 120, type: "lowpass" });
      tone({ freq: 64, freq2: 30, dur: 0.42, type: "sine", gain: 0.09, vary: 0.02 });
    },
    hit() {
      noise({ dur: 0.12, gain: 0.12, freq: 200, type: "lowpass" });
      tone({ freq: 110, freq2: 48, dur: 0.12, type: "square", gain: 0.05, vary: 0.04 });
    },
    fanfare() {
      [523, 659, 784, 1046].forEach((freq, i) => {
        tone({ freq, dur: 0.14, type: "square", gain: 0.04, delay: i * 0.1, vary: 0.01 });
      });
    },
    stageClear() {
      [523, 659, 784, 1046, 1318].forEach((freq, i) => {
        tone({ freq, dur: 0.18, type: "triangle", gain: 0.045, delay: i * 0.12, vary: 0 });
        tone({ freq: freq / 2, dur: 0.2, type: "sine", gain: 0.02, delay: i * 0.12, vary: 0 });
      });
    },
  };
}
