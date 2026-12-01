import { createAudio } from "./audio.js";
import { createGame } from "./game.js";
import { createInput } from "./input.js";
import { render } from "./draw.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d", { alpha: false });
const stage = document.getElementById("stage");
const btnMute = document.getElementById("btn-mute");
const btnFire = document.getElementById("btn-fire");
const btnLoop = document.getElementById("btn-loop");
const btnAuto = document.getElementById("btn-auto");
const btnAgain = document.getElementById("btn-again");

const audio = createAudio();

function unlock() {
  audio.unlock();
}

window.addEventListener("touchstart", unlock, { capture: true, passive: true });
window.addEventListener("pointerdown", unlock, { capture: true, passive: true });
window.addEventListener("mousedown", unlock, { capture: true, passive: true });
window.addEventListener("keydown", unlock, { capture: true });

const input = createInput(canvas, unlock);
const game = createGame(audio);

btnMute.addEventListener("click", () => {
  unlock();
  game.state.muted = audio.toggleMute();
});

function bindHold(button, onDown, onUp) {
  const ids = new Set();
  button.addEventListener("pointerdown", (e) => {
    unlock();
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    ids.add(e.pointerId);
    onDown();
  });
  const finish = (e) => {
    if (!ids.has(e.pointerId)) return;
    ids.delete(e.pointerId);
    if (ids.size === 0) onUp();
  };
  button.addEventListener("pointerup", finish);
  button.addEventListener("pointercancel", finish);
}

bindHold(
  btnFire,
  () => {
    input.setFireHeld(true);
    btnFire.classList.add("is-held");
  },
  () => {
    input.setFireHeld(false);
    btnFire.classList.remove("is-held");
  },
);

btnLoop.addEventListener("pointerdown", (e) => {
  unlock();
  e.preventDefault();
  input.pulseLoop();
});

btnAuto.addEventListener("pointerdown", (e) => {
  unlock();
  e.preventDefault();
  const on = input.toggleAuto();
  btnAuto.setAttribute("aria-pressed", String(on));
  btnAuto.textContent = on ? "AUTO ON" : "AUTO-FIRE";
});

btnAgain.addEventListener("click", () => {
  unlock();
  game.playAgain();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && game.state.phase === "play" && game.state.deathTimer <= 0) {
    game.state.paused = true;
  }
});

let last = performance.now();
let acc = 0;
const STEP = 1000 / 60;
const fpsWindow = [];

function stripped(packet) {
  return {
    ...packet,
    loop: false,
    pause: false,
    mute: false,
    start: false,
    firePressed: false,
    fireReleased: false,
  };
}

function frame(now) {
  requestAnimationFrame(frame);
  let dt = now - last;
  last = now;
  if (dt > 100) dt = 100;
  if (dt < 0) dt = 0;
  fpsWindow.push(dt);
  if (fpsWindow.length > 40) fpsWindow.shift();
  const avg = fpsWindow.reduce((sum, n) => sum + n, 0) / fpsWindow.length;
  game.state.fps = avg > 0 ? 1000 / avg : 60;

  audio.tick();
  game.state.autoFire = input.auto;
  input.sample();
  acc += dt;
  if (acc >= STEP) {
    let packet = input.consume();
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      game.update(STEP / 1000, packet);
      packet = stripped(packet);
      acc -= STEP;
      steps += 1;
    }
    if (steps === 5) acc = 0;
  }

  render(ctx, game.state);

  const phase = game.state.phase;
  btnAgain.hidden = !(phase === "over" || phase === "clear");
  const muted = audio.muted;
  game.state.muted = muted;
  btnAuto.setAttribute("aria-pressed", String(input.auto));
  btnAuto.textContent = input.auto ? "AUTO ON" : "AUTO-FIRE";
  btnMute.textContent = muted ? "MUTED" : "SOUND";
  btnMute.setAttribute("aria-pressed", String(muted));
  stage.dataset.phase = phase;
  if (game.state.boss) stage.dataset.boss = game.state.boss.state;
  else delete stage.dataset.boss;
}

requestAnimationFrame(frame);
canvas.focus({ preventScroll: true });

window.__ACE = {
  snapshot: () => game.snapshot(),
  start: () => game.start(),
  playAgain: () => game.playAgain(),
  strikeBoss: (amount) => game.strikeBoss(amount),
  advance: (seconds) => game.advance(seconds),
};
