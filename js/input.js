import { clamp } from "./config.js";

const FIRE_CODES = new Set(["KeyZ", "KeyJ", "Space"]);
const LOOP_CODES = new Set(["KeyX", "KeyK", "ShiftLeft", "ShiftRight"]);
const PAUSE_CODES = new Set(["KeyP", "Escape"]);
const LEFT_CODES = new Set(["ArrowLeft", "KeyA"]);
const RIGHT_CODES = new Set(["ArrowRight", "KeyD"]);
const UP_CODES = new Set(["ArrowUp", "KeyW"]);
const DOWN_CODES = new Set(["ArrowDown", "KeyS"]);

function has(set, codes) {
  for (const code of codes) if (set.has(code)) return true;
  return false;
}

function blankEdges() {
  return {
    loop: false,
    pause: false,
    mute: false,
    start: false,
    firePressed: false,
    fireReleased: false,
    chargeTap: false,
  };
}

export function createInput(canvas, unlock = () => {}) {
  const held = new Set();
  const prev = { loop: false, pause: false, mute: false, manual: false, start: false };
  let edges = blankEdges();
  let ax = 0;
  let ay = 0;
  let auto = typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;
  let btnFire = false;
  let manualLive = false;
  let touch = null;
  let touchId = null;
  const latches = { loop: false, start: false };

  function canvasPos(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * canvas.width) / r.width,
      y: ((e.clientY - r.top) * canvas.height) / r.height,
    };
  }

  function readPad() {
    const out = { ax: 0, ay: 0, fire: false, loop: false, pause: false };
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp) continue;
      const dz = 0.28;
      if (Math.abs(gp.axes[0] || 0) > dz) out.ax += gp.axes[0];
      if (Math.abs(gp.axes[1] || 0) > dz) out.ay += gp.axes[1];
      const b = gp.buttons;
      if (b[14]?.pressed) out.ax -= 1;
      if (b[15]?.pressed) out.ax += 1;
      if (b[12]?.pressed) out.ay -= 1;
      if (b[13]?.pressed) out.ay += 1;
      if (b[0]?.pressed) out.fire = true;
      if (b[1]?.pressed) out.loop = true;
      if (b[9]?.pressed || b[8]?.pressed) out.pause = true;
    }
    out.ax = clamp(out.ax, -1, 1);
    out.ay = clamp(out.ay, -1, 1);
    return out;
  }

  window.addEventListener("keydown", (e) => {
    unlock();
    const block = [
      "Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
      "KeyZ", "KeyX", "KeyJ", "KeyK", "KeyP", "Escape", "Enter",
      "ShiftLeft", "ShiftRight",
    ];
    if (block.includes(e.code)) e.preventDefault();
    if (e.repeat || held.has(e.code)) return;
    const wasFire = has(held, FIRE_CODES) || btnFire || readPad().fire;
    held.add(e.code);
    if (FIRE_CODES.has(e.code) && !wasFire) edges.firePressed = true;
    if (LOOP_CODES.has(e.code)) edges.loop = true;
    if (PAUSE_CODES.has(e.code)) edges.pause = true;
    if (e.code === "KeyM") edges.mute = true;
    if (FIRE_CODES.has(e.code) || e.code === "Enter") edges.start = true;
  }, true);

  window.addEventListener("keyup", (e) => {
    if (!held.has(e.code)) return;
    held.delete(e.code);
    if (FIRE_CODES.has(e.code) && !has(held, FIRE_CODES) && !btnFire && !readPad().fire) {
      edges.fireReleased = true;
    }
  });

  window.addEventListener("blur", () => {
    held.clear();
    btnFire = false;
    touch = null;
    touchId = null;
  });

  canvas.addEventListener("pointerdown", (e) => {
    unlock();
    if (e.pointerType === "mouse" && e.button !== 0) return;
    canvas.focus({ preventScroll: true });
    if (e.pointerType === "touch" || e.pointerType === "pen") {
      auto = true;
      const p = canvasPos(e);
      touchId = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
      touch = { x: p.x, y: p.y - 55 };
      e.preventDefault();
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    if (touchId !== e.pointerId) return;
    const p = canvasPos(e);
    touch = { x: p.x, y: p.y - 55 };
  });

  function endPointer(e) {
    if (e.pointerType === "mouse" || e.pointerType === "touch" || e.pointerType === "pen") {
      latches.start = true;
    }
    if (touchId === e.pointerId) {
      touch = null;
      touchId = null;
    }
  }

  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", (e) => {
    if (touchId === e.pointerId) {
      touch = null;
      touchId = null;
    }
  });

  return {
    setFireHeld(down) {
      if (down === btnFire) return;
      if (down) edges.firePressed = true;
      else edges.fireReleased = true;
      btnFire = down;
    },
    pulseCharge() {
      edges.chargeTap = true;
    },
    pulseLoop() {
      latches.loop = true;
    },
    toggleAuto() {
      auto = !auto;
      return auto;
    },
    get auto() {
      return auto;
    },
    sample() {
      const pad = readPad();
      let mx = 0;
      let my = 0;
      if (has(held, LEFT_CODES)) mx -= 1;
      if (has(held, RIGHT_CODES)) mx += 1;
      if (has(held, UP_CODES)) my -= 1;
      if (has(held, DOWN_CODES)) my += 1;
      mx = clamp(mx + pad.ax, -1, 1);
      my = clamp(my + pad.ay, -1, 1);
      if (touch) {
        mx = 0;
        my = 0;
      }
      ax = mx;
      ay = my;

      const manual = has(held, FIRE_CODES) || pad.fire || btnFire;
      const loopDown = has(held, LOOP_CODES) || pad.loop;
      const pauseDown = has(held, PAUSE_CODES) || pad.pause;
      const muteDown = held.has("KeyM");
      const startDown = manual || held.has("Enter") || pad.fire || latches.start;

      if (loopDown && !prev.loop) edges.loop = true;
      if (pauseDown && !prev.pause) edges.pause = true;
      if (muteDown && !prev.mute) edges.mute = true;
      if (startDown && !prev.start) edges.start = true;
      if (manual && !prev.manual) edges.firePressed = true;
      if (!manual && prev.manual) edges.fireReleased = true;
      if (latches.loop) edges.loop = true;
      if (latches.start) edges.start = true;

      prev.loop = loopDown;
      prev.pause = pauseDown;
      prev.mute = muteDown;
      prev.manual = manual;
      prev.start = startDown;
      manualLive = manual;
      latches.loop = false;
      latches.start = false;
    },
    consume() {
      const packet = {
        ax,
        ay,
        fire: manualLive || auto,
        manual: manualLive,
        touch,
        loop: edges.loop,
        pause: edges.pause,
        mute: edges.mute,
        start: edges.start,
        firePressed: edges.firePressed,
        fireReleased: edges.fireReleased,
        chargeTap: edges.chargeTap,
        auto,
      };
      edges = blankEdges();
      return packet;
    },
  };
}
