import { createAudio } from "./audio.js";
import { H, W } from "./config.js";
import { createGame } from "./game.js";
import { createInput } from "./input.js";
import { render } from "./draw.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d", { alpha: false });
const stage = document.getElementById("stage");
const btnMute = document.getElementById("btn-mute");
const btnPause = document.getElementById("btn-pause");
const btnLoop = document.getElementById("btn-loop");
const btnAuto = document.getElementById("btn-auto");
const btnAgain = document.getElementById("btn-again");
const btnResume = document.getElementById("btn-resume");
const btnRestart = document.getElementById("btn-restart");
const pauseUi = document.getElementById("pause-ui");
const stageSelect = document.getElementById("stage-select");
const stagePills = [...stageSelect.querySelectorAll("button[data-stage]")];
const touchHint = document.getElementById("touch-hint");
const rotatePrompt = document.getElementById("rotate-prompt");

const audio = createAudio();
let hintDone = false;

function unlock() {
  audio.unlock();
}

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const bw = Math.round(W * dpr);
  const bh = Math.round(H * dpr);
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function hideHint() {
  if (hintDone) return;
  hintDone = true;
  touchHint.classList.add("is-hidden");
}

function syncRotatePrompt() {
  const landscape = window.matchMedia("(orientation: landscape) and (max-height: 540px)").matches;
  rotatePrompt.hidden = !landscape;
  if (landscape && game.state.phase === "play" && game.state.deathTimer <= 0) {
    setPaused(true);
  }
}

function setPaused(paused) {
  game.state.paused = paused;
  if (paused) audio.suspend();
  else audio.resume();
}

window.addEventListener("touchstart", unlock, { capture: true, passive: true });
window.addEventListener("pointerdown", unlock, { capture: true, passive: true });
window.addEventListener("mousedown", unlock, { capture: true, passive: true });
window.addEventListener("keydown", unlock, { capture: true });
window.addEventListener("resize", () => {
  fitCanvas();
  syncRotatePrompt();
});
window.addEventListener("orientationchange", () => {
  fitCanvas();
  syncRotatePrompt();
});

const input = createInput(canvas, unlock);
const game = createGame(audio);
fitCanvas();
syncRotatePrompt();

btnMute.addEventListener("click", () => {
  unlock();
  game.state.muted = audio.toggleMute();
});

btnPause.addEventListener("pointerdown", (e) => {
  unlock();
  e.preventDefault();
  if (game.state.phase === "play" && game.state.deathTimer <= 0) {
    input.pulsePause();
  }
});

btnResume.addEventListener("click", () => {
  unlock();
  if (game.state.paused) setPaused(false);
});

btnRestart.addEventListener("click", () => {
  unlock();
  setPaused(false);
  game.playAgain();
});

pauseUi.addEventListener("pointerdown", (e) => {
  if (e.target === btnResume || e.target === btnRestart) return;
  unlock();
  if (game.state.paused) setPaused(false);
});

const loopLabel = btnLoop.querySelector("span");

function paintLoopButton() {
  const gauge = game.state.loop;
  const ready = gauge >= 0.999;
  btnLoop.style.setProperty("--charge", gauge.toFixed(4));
  btnLoop.classList.toggle("is-ready", ready);
  btnLoop.classList.toggle("is-charging", !ready);
  btnLoop.setAttribute("aria-pressed", String(ready));
  btnLoop.setAttribute("aria-disabled", String(!ready));
  loopLabel.textContent = ready ? "READY" : `${Math.round(gauge * 100)}%`;
}

btnLoop.addEventListener("pointerdown", (e) => {
  unlock();
  e.preventDefault();
  e.stopPropagation();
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

function paintStageSelect() {
  const pick = game.state.selectedStage || 1;
  for (const btn of stagePills) {
    btn.setAttribute("aria-pressed", String(Number(btn.dataset.stage) === pick));
  }
}

for (const btn of stagePills) {
  btn.addEventListener("pointerdown", (e) => {
    unlock();
    e.preventDefault();
    e.stopPropagation();
    const n = game.selectStage(btn.dataset.stage);
    paintStageSelect();
    game.start(n);
  });
}

canvas.addEventListener("pointerdown", (e) => {
  if (game.state.phase === "play") hideHint();
  if (game.state.paused && game.state.phase === "play") {
    e.preventDefault();
    e.stopPropagation();
    setPaused(false);
  }
}, true);

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (game.state.phase === "play" && game.state.deathTimer <= 0) {
      setPaused(true);
    } else {
      audio.suspend();
    }
  }
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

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
    touch: packet.touch ? { dx: 0, dy: 0 } : null,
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

  const wasPaused = game.state.paused;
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

  if (game.state.paused !== wasPaused) {
    if (game.state.paused) audio.suspend();
    else audio.resume();
  } else if (document.hidden || game.state.paused) {
    audio.suspend();
  }

  render(ctx, game.state);

  const phase = game.state.phase;
  const paused = game.state.paused && phase === "play";
  btnAgain.hidden = !(phase === "over" || phase === "clear");
  stageSelect.hidden = phase !== "title";
  if (phase === "title") paintStageSelect();
  btnPause.hidden = phase !== "play" || paused;
  pauseUi.hidden = !paused;
  const muted = audio.muted;
  game.state.muted = muted;
  btnAuto.setAttribute("aria-pressed", String(input.auto));
  btnAuto.textContent = input.auto ? "AUTO ON" : "AUTO-FIRE";
  btnMute.textContent = muted ? "MUTED" : "SOUND";
  btnMute.setAttribute("aria-pressed", String(muted));
  paintLoopButton();
  stage.dataset.phase = phase;
  stage.dataset.paused = paused ? "true" : "false";
  if (game.state.boss) stage.dataset.boss = game.state.boss.state;
  else delete stage.dataset.boss;
}

requestAnimationFrame(frame);
canvas.focus({ preventScroll: true });

window.__ACE = {
  snapshot: () => game.snapshot(),
  start: (stage) => game.start(stage),
  selectStage: (stage) => game.selectStage(stage),
  playAgain: () => game.playAgain(),
  strikeBoss: (amount) => game.strikeBoss(amount),
  advance: (seconds) => game.advance(seconds),
  audioState: () => audio.state,
};
