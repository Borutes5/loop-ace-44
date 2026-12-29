import assert from "node:assert/strict";
import test from "node:test";
import { HISCORE_KEY, VERSION } from "../js/config.js";
import { createGame } from "../js/game.js";
import { STAGE3, WAVES_3, wavesFor } from "../js/stage.js";

function memoryStorage() {
  const data = new Map();
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, String(value));
    },
    removeItem(key) {
      data.delete(key);
    },
  };
}

function mockAudio() {
  const noop = () => {};
  return {
    medal: noop,
    explodeHeavy: noop,
    explodeSmall: noop,
    hitTick: noop,
    blast: noop,
    bossBoom: noop,
    hit: noop,
    ready: noop,
    shoot: noop,
    spread: noop,
    wingman: noop,
    loop: noop,
    siren: noop,
    stageClear: noop,
    fanfare: noop,
    toggleMute: () => false,
    setQuiet: noop,
  };
}

function makeGame() {
  globalThis.localStorage = memoryStorage();
  return createGame(mockAudio());
}

test("version and Stage 3 wave/boss config", () => {
  assert.equal(VERSION, "v0.9");
  assert.equal(STAGE3.name, "STORMFRONT SKIES");
  assert.equal(STAGE3.interceptor.kind, "ace");
  assert.equal(STAGE3.cruiser.guns, 2);
  assert.ok(STAGE3.cruiser.score > 1000);
  assert.equal(STAGE3.boss.name, "IRON ZEPHYR");
  assert.equal(STAGE3.boss.kind, "zephyr");
  assert.equal(STAGE3.boss.segments, 6);
  assert.equal(STAGE3.boss.phase2At, 0.5);
  assert.equal(wavesFor(3), WAVES_3);
  assert.ok(WAVES_3.some((wave) => wave.type === "interceptor"));
  assert.ok(WAVES_3.some((wave) => wave.type === "cruiser"));
  assert.equal(WAVES_3.at(-2).type, "warning");
  assert.equal(WAVES_3.at(-1).type, "boss");
});

test("Stage 3 spawns Interceptor Aces and Twin-Gun Cruisers", () => {
  const game = makeGame();
  game.start(3);
  const opened = game.snapshot();
  assert.equal(opened.stage, 3);
  assert.equal(opened.phase, "play");
  game.advance(5.2);
  const mid = game.snapshot();
  assert.equal(mid.stage, 3);
  assert.ok(mid.enemies.some((e) => e.kind === "ace" || e.kind === "cruiser"));
  game.advance(36);
  const boss = game.snapshot();
  assert.equal(boss.boss?.name, "IRON ZEPHYR");
  assert.equal(boss.boss?.kind, "zephyr");
  assert.equal(boss.boss?.segments, 6);
  assert.equal(boss.boss?.turrets.length, 4);
  assert.ok(boss.boss.state === "enter" || boss.boss.state === "fight");
});

test("Iron Zephyr shifts from flak fan phase to twin-core phase", () => {
  const game = makeGame();
  game.start(3);
  game.advance(44);
  let snap = game.snapshot();
  assert.equal(snap.boss?.name, "IRON ZEPHYR");
  if (snap.boss.state === "enter") game.advance(2);
  snap = game.snapshot();
  assert.equal(snap.boss.state, "fight");
  assert.equal(snap.boss.phase, 1);
  const half = Math.ceil(snap.boss.coreMax * 0.55);
  game.strikeBoss(half);
  game.advance(0.05);
  snap = game.snapshot();
  assert.ok(snap.boss.coreHp / snap.boss.coreMax <= 0.5 || snap.boss.phase === 2);
  if (snap.boss.phase !== 2 && snap.boss.state === "fight") {
    game.strikeBoss(40);
    game.advance(0.05);
    snap = game.snapshot();
  }
  assert.equal(snap.boss.phase, 2);
});

test("Stage 2 clear carries score, lives, wingmen, and weapon into Stage 3", () => {
  const game = makeGame();
  game.start(2);
  game.advance(42);
  let snap = game.snapshot();
  assert.equal(snap.boss?.name, "CRIMSON DREADNOUGHT");
  game.state.score = 6400;
  game.state.lives = 2;
  game.state.weapon = 3;
  game.state.wingmen = [{ slot: -1, x: 240, y: 740 }];
  game.state.loop = 0.8;
  game.strikeBoss(9000);
  game.advance(7);
  snap = game.snapshot();
  assert.equal(snap.stage, 3);
  assert.equal(snap.phase, "play");
  assert.equal(snap.boss, null);
  assert.ok(snap.score >= 6400);
  assert.equal(snap.lives, 2);
  assert.equal(snap.weapon, 3);
  assert.equal(snap.wingmen, 1);
});

test("Stage 3 clear opens victory and persists Best Score", () => {
  const game = makeGame();
  game.start(3);
  game.advance(44);
  if (game.snapshot().boss?.state === "enter") game.advance(2);
  game.state.score = 22000;
  game.state.maxMultiplier = 4;
  game.strikeBoss(9000);
  game.advance(4);
  const snap = game.snapshot();
  assert.equal(snap.phase, "clear");
  assert.equal(snap.stageCleared, 3);
  assert.ok(snap.clearBonus >= STAGE3.boss.clearBonus);
  assert.ok(snap.score > 22000);
  assert.equal(snap.high, snap.score);
  assert.equal(Number(localStorage.getItem(HISCORE_KEY)), snap.score);
  const again = createGame(mockAudio());
  assert.equal(again.snapshot().high, snap.score);
});

test("Stage Select can jump straight into Stage 3", () => {
  const game = makeGame();
  assert.equal(game.selectStage(3), 3);
  game.start(game.snapshot().selectedStage);
  const snap = game.snapshot();
  assert.equal(snap.stage, 3);
  assert.equal(snap.phase, "play");
  assert.equal(snap.score, 0);
  assert.equal(snap.lives, 3);
});
