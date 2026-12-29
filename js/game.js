import { H, W, VERSION, bossPoint, clamp, dist, angDiff, mulberry32, HISCORE_KEY } from "./config.js";
import { STAGE_NAMES, STAGE3, wavesFor } from "./stage.js";

const LOOP_TIME = 1.2;
const LOOP_FILL = 6;
const LOOP_READY = 0.999;
const PLAYER_SPEED = 312;

function loadHigh() {
  try {
    if (typeof localStorage === "undefined") return 0;
    return Number(localStorage.getItem(HISCORE_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveHigh(score) {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(HISCORE_KEY, String(score));
  } catch {
    /* private mode */
  }
}

function makeScenery(rand) {
  const islands = [];
  let x = 80;
  for (let i = 0; i < 26; i++) {
    const r = 26 + rand() * 78;
    const n = 7 + (rand() * 4) | 0;
    const pts = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const rr = r * (0.62 + rand() * 0.5);
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr * 0.7]);
    }
    islands.push({
      x,
      y: 28 + rand() * (W - 56),
      pts,
      far: rand() > 0.45,
      sand: rand() > 0.4,
      palms: rand() > 0.55,
    });
    x += 170 + rand() * 250;
  }
  const clouds = [];
  let cx = 40;
  for (let i = 0; i < 16; i++) {
    clouds.push({
      x: cx,
      y: 24 + rand() * (W - 48),
      s: 0.7 + rand() * 1.35,
      puffs: [0, 1, 2, 3].map(() => [
        (rand() - 0.5) * 46,
        (rand() - 0.5) * 18,
        14 + rand() * 18,
      ]),
    });
    cx += 200 + rand() * 220;
  }
  return { islands, clouds, span: x };
}

export function createGame(audio) {
  const rand = mulberry32(0xace1944);
  const scenery = makeScenery(rand);
  let uid = 1;
  const pools = {
    bullet: [],
    enemyBullet: [],
    particle: [],
    explosion: [],
    muzzle: [],
    popup: [],
  };

  function take(pool) {
    return pool.pop() || {};
  }

  function recycle(pool, obj) {
    if (pool.length < 280) pool.push(obj);
  }

  const state = {
    phase: "title",
    paused: false,
    time: 0,
    anim: 0,
    world: 0,
    score: 0,
    high: loadHigh(),
    lives: 3,
    multiplier: 1,
    medalChain: 0,
    maxMultiplier: 1,
    maxCombo: 0,
    stage: 1,
    selectedStage: 1,
    stageCleared: 0,
    clearBonus: 0,
    bridge: 0,
    lightning: 0,
    lightningCue: 0,
    stormT: 1.2,
    loop: 1,
    weapon: 1,
    hitStop: 0,
    hitTick: 0,
    player: null,
    wingmen: [],
    bullets: [],
    enemyBullets: [],
    enemies: [],
    medals: [],
    pickups: [],
    particles: [],
    shockwaves: [],
    explosions: [],
    popups: [],
    muzzles: [],
    trail: [],
    groups: {},
    boss: null,
    warningOn: false,
    waveIndex: 0,
    shake: 0,
    deathTimer: 0,
    banner: null,
    flash: 0,
    scenery,
    muted: false,
    stats: emptyStats(),
    fps: 60,
  };

  function emptyStats() {
    return {
      shots: 0,
      loops: 0,
      wingmenCollected: 0,
      medalsCollected: 0,
      medalsMissed: 0,
    };
  }

  function reset() {
    uid = 1;
    state.phase = "title";
    state.paused = false;
    state.time = 0;
    state.world = 0;
    state.score = 0;
    state.lives = 3;
    state.multiplier = 1;
    state.medalChain = 0;
    state.maxMultiplier = 1;
    state.maxCombo = 0;
    state.stage = 1;
    state.selectedStage = state.selectedStage || 1;
    state.stageCleared = 0;
    state.clearBonus = 0;
    state.bridge = 0;
    state.lightning = 0;
    state.lightningCue = 0;
    state.stormT = 1.2;
    state.loop = 1;
    state.weapon = 1;
    state.hitStop = 0;
    state.hitTick = 0;
    releaseAll(state.bullets, pools.bullet);
    releaseAll(state.enemyBullets, pools.enemyBullet);
    releaseAll(state.particles, pools.particle);
    releaseAll(state.explosions, pools.explosion);
    releaseAll(state.muzzles, pools.muzzle);
    releaseAll(state.popups, pools.popup);
    state.player = {
      x: W / 2,
      y: H - 210,
      vx: 0,
      vy: 0,
      bank: 0,
      prop: 0,
      cooldown: 0,
      looping: 0,
      loopAge: 0,
      invuln: 0,
    };
    state.wingmen = [];
    state.bullets = [];
    state.enemyBullets = [];
    state.enemies = [];
    state.medals = [];
    state.pickups = [];
    state.particles = [];
    state.shockwaves = [];
    state.explosions = [];
    state.popups = [];
    state.muzzles = [];
    state.trail = [];
    state.groups = {};
    state.boss = null;
    state.warningOn = false;
    state.waveIndex = 0;
    state.shake = 0;
    state.deathTimer = 0;
    state.banner = null;
    state.flash = 0;
    state.stats = emptyStats();
  }

  function noteHigh() {
    if (state.score > state.high) {
      state.high = state.score;
      saveHigh(state.high);
    }
  }

  function releaseAll(arr, pool) {
    if (!arr) return;
    for (let i = 0; i < arr.length; i++) recycle(pool, arr[i]);
    arr.length = 0;
  }

  function popup(x, y, text, color = "#ffe7a0") {
    const pop = take(pools.popup);
    pop.x = x;
    pop.y = y;
    pop.text = text;
    pop.t = 0.75;
    pop.max = 0.75;
    pop.color = color;
    state.popups.push(pop);
    if (state.popups.length > 12) recycle(pools.popup, state.popups.shift());
  }

  function hitStop(ms) {
    state.hitStop = Math.max(state.hitStop, ms / 1000);
  }

  function shake(amount) {
    state.shake = Math.max(state.shake, amount);
  }

  function banner(text, dur = 1.5) {
    state.banner = { text, t: dur, max: dur };
  }

  function addScore(base, x, y) {
    const pts = Math.round(base * state.multiplier);
    state.score += pts;
    noteHigh();
    if (x != null) popup(x, y, String(pts));
    return pts;
  }

  function bumpMultiplier() {
    state.medalChain += 1;
    const steps = [1, 2, 4, 8];
    state.multiplier = steps[Math.min(3, state.medalChain)];
    if (state.multiplier > state.maxMultiplier) state.maxMultiplier = state.multiplier;
    if (state.medalChain > state.maxCombo) state.maxCombo = state.medalChain;
    if (state.player) popup(state.player.x, state.player.y - 34, `${state.multiplier}x`, "#ffd56a");
    audio.medal(state.multiplier);
  }

  function breakChain() {
    state.stats.medalsMissed += 1;
    if (state.medalChain > 0 || state.multiplier > 1) {
      state.medalChain = 0;
      state.multiplier = 1;
      banner("CHAIN LOST", 0.9);
    }
  }

  function puff(x, y, vx, vy, life, size, color, smoke = false) {
    if (state.particles.length > 140) {
      recycle(pools.particle, state.particles.shift());
    }
    const part = take(pools.particle);
    part.x = x;
    part.y = y;
    part.vx = vx;
    part.vy = vy;
    part.t = 0;
    part.life = life;
    part.size = size;
    part.color = color;
    part.smoke = smoke;
    state.particles.push(part);
  }

  function boom(x, y, size, heavy = false) {
    const ex = take(pools.explosion);
    ex.x = x;
    ex.y = y;
    ex.t = 0;
    ex.life = heavy ? 0.58 : 0.36;
    ex.size = size;
    ex.heavy = heavy;
    state.explosions.push(ex);
    const n = heavy ? 12 : 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const sp = 40 + Math.random() * (heavy ? 160 : 90);
      puff(
        x,
        y,
        Math.cos(a) * sp,
        Math.sin(a) * sp,
        0.26 + Math.random() * 0.22,
        1.4 + Math.random() * 2,
        Math.random() > 0.45 ? "#ffd56a" : "#ff5a32",
      );
    }
    if (heavy) {
      for (let i = 0; i < 5; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 20 + Math.random() * 50;
        puff(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 18, 0.5, 3 + Math.random() * 3, "rgba(90,86,82,0.9)", true);
      }
    }
    shake(heavy ? 8 : 2.4);
  }

  function eBullet(x, y, vx, vy, r = 4.2) {
    if (state.enemyBullets.length > 96) return;
    const b = take(pools.enemyBullet);
    b.x = x;
    b.y = y;
    b.px = x;
    b.py = y;
    b.vx = vx;
    b.vy = vy;
    b.r = r;
    b.dead = false;
    state.enemyBullets.push(b);
  }

  function spawnEnemy(spec) {
    state.enemies.push({
      id: uid++,
      dead: false,
      retired: false,
      hitFlash: 0,
      turret: Math.PI,
      phase: Math.random() * Math.PI * 2,
      ...spec,
    });
  }

  function spawnWave(wave) {
    if (wave.type === "warning") {
      state.warningOn = true;
      banner("WARNING!", 2.4);
      audio.siren();
      return;
    }
    if (wave.type === "boss") {
      if (state.stage === 3) beginZephyr();
      else if (state.stage === 2) beginDreadnought();
      else beginBoss();
      return;
    }
    if (wave.type === "interceptor") {
      const count = wave.n || 4;
      const speed = STAGE3.interceptor.speed;
      for (let i = 0; i < count; i++) {
        const fromLeft = i % 2 === 0;
        const laneY = 36 + i * 18;
        spawnEnemy({
          kind: "ace",
          x: fromLeft ? -28 : W + 28,
          y: -20 - laneY,
          baseX: fromLeft ? 70 : W - 70,
          vx: fromLeft ? speed * 0.72 : -speed * 0.72,
          vy: speed * 0.62,
          hp: wave.hp || STAGE3.interceptor.hp,
          r: 15,
          fireT: 8,
          fireEvery: 8,
          score: wave.score || STAGE3.interceptor.score,
          medals: 1,
          group: null,
          amp: 0,
          freq: 1,
          pattern: "swoop",
          swoop: 0,
          burst: false,
          fromLeft,
        });
      }
      return;
    }
    if (wave.type === "cruiser") {
      const x = clamp(wave.y, 90, W - 90);
      spawnEnemy({
        kind: "cruiser",
        x,
        y: -100,
        baseX: x,
        vx: 0,
        vy: 26,
        hp: wave.hp || STAGE3.cruiser.hp,
        r: 40,
        fireT: 0.85,
        fireEvery: 1.15,
        score: wave.score || STAGE3.cruiser.score,
        medals: 3,
        group: null,
        amp: 0,
        freq: 1,
        pattern: "boat",
        turret: Math.PI / 2,
        guns: [
          { ox: -22, oy: -6, hp: 14, alive: true, aim: Math.PI / 2 },
          { ox: 22, oy: -6, hp: 14, alive: true, aim: Math.PI / 2 },
        ],
        spread: !!wave.spread,
      });
      return;
    }
    if (wave.type === "dive") {
      const count = wave.n || 3;
      for (let i = 0; i < count; i++) {
        const lane = clamp((wave.y || 270) + (i - (count - 1) / 2) * 70, 48, W - 48);
        spawnEnemy({
          kind: "dive",
          x: lane,
          y: -30 - i * 36,
          baseX: lane,
          vx: 0,
          vy: 110,
          hp: wave.hp || 2,
          r: 16,
          fireT: 8,
          fireEvery: 8,
          score: wave.score || 150,
          medals: 1,
          group: null,
          amp: 0,
          freq: 1,
          pattern: "dive",
          dive: 0,
          diveT: 0,
        });
      }
      return;
    }
    if (wave.type === "destroyer") {
      const x = clamp(wave.y, 70, W - 70);
      spawnEnemy({
        kind: "destroyer",
        x,
        y: -80,
        baseX: x,
        vx: 0,
        vy: 32,
        hp: wave.hp || 26,
        r: 34,
        fireT: 1.1,
        fireEvery: 1.35,
        score: wave.score || 900,
        medals: 2,
        group: null,
        amp: 0,
        freq: 1,
        pattern: "boat",
        turret: Math.PI / 2,
        turretHp: 16,
        turretAlive: true,
        spread: !!wave.spread,
      });
      return;
    }
    if (wave.type === "armor") {
      const count = wave.n || 3;
      for (let i = 0; i < count; i++) {
        const lane = clamp((wave.y || 270) + (i - (count - 1) / 2) * 64, 48, W - 48);
        spawnEnemy({
          kind: "armor",
          x: lane,
          y: -40 - i * 48,
          baseX: lane,
          vx: 0,
          vy: wave.speed || 68,
          hp: wave.hp || 8,
          r: 22,
          fireT: 1.2,
          fireEvery: 1.4,
          score: wave.score || 240,
          medals: 1,
          group: null,
          amp: 0,
          freq: 1,
          pattern: "plane",
        });
      }
      return;
    }
    if (wave.type === "v" || wave.type === "red") {
      const n = wave.n;
      const mid = (n - 1) / 2;
      const group = wave.type === "red" ? wave.id : null;
      if (group) {
        state.groups[group] = {
          kind: "red",
          total: n,
          left: n,
          killed: 0,
          done: false,
          lastX: wave.y,
          lastY: 80,
          spread: !!wave.spread,
        };
        banner("RED BONUS SQUADRON", 1.6);
      }
      for (let i = 0; i < n; i++) {
        const row = Math.abs(i - mid);
        const lane = clamp(wave.y + (i - mid) * 30, 36, W - 36);
        spawnEnemy({
          kind: wave.type === "red" ? "red" : "scout",
          x: lane,
          y: -36 - row * 42,
          baseX: lane,
          vx: 0,
          vy: wave.speed,
          hp: wave.hp,
          r: 15,
          fireT: wave.fireT + row * 0.08,
          fireEvery: wave.fireEvery,
          score: wave.score,
          medals: 1,
          group,
          amp: wave.amp || 0,
          freq: 2.2,
          pattern: "plane",
        });
      }
      return;
    }
    if (wave.type === "lane") {
      wave.ys.forEach((laneX, lane) => {
        for (let i = 0; i < wave.n; i++) {
          const x = clamp(laneX, 36, W - 36);
          spawnEnemy({
            kind: "scout",
            x,
            y: -28 - i * 52 - lane * 18,
            baseX: x,
            vx: 0,
            vy: wave.speed,
            hp: wave.hp,
            r: 15,
            fireT: wave.fireT + i * 0.12,
            fireEvery: wave.fireEvery,
            score: wave.score,
            medals: 1,
            group: null,
            amp: 0,
            freq: 2,
            pattern: "plane",
          });
        }
      });
      return;
    }
    if (wave.type === "gunboat") {
      spawnEnemy({
        kind: "gunboat",
        x: clamp(wave.y, 48, W - 48),
        y: -100,
        baseX: clamp(wave.y, 48, W - 48),
        vx: 0,
        vy: 34,
        hp: wave.hp,
        r: 28,
        fireT: 1.1,
        fireEvery: 1.45,
        score: wave.score,
        medals: 2,
        group: null,
        amp: 0,
        freq: 1,
        pattern: "boat",
        turret: Math.PI / 2,
        spread: !!wave.spread,
      });
      return;
    }
    if (wave.type === "bomber") {
      const x = clamp(wave.y, 48, W - 48);
      spawnEnemy({
        kind: "bomber",
        x,
        y: -80,
        baseX: x,
        vx: 0,
        vy: 56,
        hp: wave.hp,
        r: 26,
        fireT: 0.7,
        fireEvery: 1.25,
        score: wave.score,
        medals: 2,
        group: null,
        amp: 18,
        freq: 1.1,
        pattern: "plane",
        spread: !!wave.spread,
      });
      return;
    }
    if (wave.type === "pincer") {
      const count = wave.n || 3;
      for (let i = 0; i < count; i++) {
        spawnEnemy({
          kind: "scout",
          x: -16,
          y: -40 - i * 56,
          baseX: 70,
          vx: 120,
          vy: wave.speed,
          hp: wave.hp,
          r: 15,
          fireT: 0.7,
          fireEvery: 1.15,
          score: wave.score,
          medals: 1,
          group: null,
          amp: 0,
          freq: 1,
          pattern: "pincer",
          stopX: 78 + i * 36,
        });
        spawnEnemy({
          kind: "scout",
          x: W + 16,
          y: -40 - i * 56,
          baseX: W - 70,
          vx: -120,
          vy: wave.speed,
          hp: wave.hp,
          r: 15,
          fireT: 0.7,
          fireEvery: 1.15,
          score: wave.score,
          medals: 1,
          group: null,
          amp: 0,
          freq: 1,
          pattern: "pincer",
          stopX: W - 78 - i * 36,
        });
      }
    }
  }

  function beginBoss() {
    state.warningOn = true;
    for (const e of state.enemies) boom(e.x, e.y, 10, false);
    state.enemies = [];
    releaseAll(state.enemyBullets, pools.enemyBullet);
    state.boss = {
      x: W / 2,
      y: -170,
      state: "enter",
      coreHp: 240,
      coreMax: 240,
      pattern: 0,
      telegraph: 0,
      cooldown: 0.4,
      pending: 0,
      dying: 0,
      explodeT: 0,
      name: "IRON ALBATROSS",
      screen: false,
      enterY: 210,
      turrets: [
        { name: "NOSE", ox: -78, oy: 0, hp: 50, max: 50, alive: true, r: 18, aim: Math.PI / 2 },
        { name: "UPPER", ox: 18, oy: -50, hp: 42, max: 42, alive: true, r: 16, aim: Math.PI / 2 },
        { name: "LOWER", ox: 18, oy: 50, hp: 42, max: 42, alive: true, r: 16, aim: Math.PI / 2 },
      ],
    };
    banner("IRON ALBATROSS", 1.8);
  }

  function beginDreadnought() {
    state.warningOn = true;
    for (const e of state.enemies) boom(e.x, e.y, 10, false);
    state.enemies = [];
    releaseAll(state.enemyBullets, pools.enemyBullet);
    state.boss = {
      x: W / 2,
      y: -40,
      state: "enter",
      name: "CRIMSON DREADNOUGHT",
      screen: true,
      enterY: 168,
      coreHp: 280,
      coreMax: 280,
      pattern: 0,
      telegraph: 0,
      cooldown: 0.6,
      pending: 0,
      dying: 0,
      explodeT: 0,
      turrets: [
        { name: "PORT", ox: -120, oy: -6, hp: 46, max: 46, alive: true, r: 18, aim: Math.PI / 2 },
        { name: "CITADEL", ox: 0, oy: 8, hp: 54, max: 54, alive: true, r: 22, aim: Math.PI / 2 },
        { name: "STARBOARD", ox: 120, oy: -6, hp: 46, max: 46, alive: true, r: 18, aim: Math.PI / 2 },
      ],
    };
    banner("CRIMSON DREADNOUGHT", 1.8);
  }

  function beginZephyr() {
    state.warningOn = true;
    for (const e of state.enemies) boom(e.x, e.y, 12, false);
    state.enemies = [];
    releaseAll(state.enemyBullets, pools.enemyBullet);
    const spec = STAGE3.boss;
    state.boss = {
      x: W / 2,
      y: -80,
      state: "enter",
      name: spec.name,
      subtitle: spec.subtitle,
      kind: spec.kind,
      screen: true,
      enterY: 176,
      coreHp: spec.coreHp,
      coreMax: spec.coreHp,
      segments: spec.segments,
      phase: 1,
      pattern: 0,
      telegraph: 0,
      cooldown: 0.5,
      pending: 0,
      dying: 0,
      explodeT: 0,
      burstN: 0,
      turrets: [
        { name: "PORT", ox: -118, oy: -10, hp: 48, max: 48, alive: true, r: 18, aim: Math.PI / 2 },
        { name: "CORE L", ox: -36, oy: 10, hp: 40, max: 40, alive: true, r: 16, aim: Math.PI / 2 },
        { name: "CORE R", ox: 36, oy: 10, hp: 40, max: 40, alive: true, r: 16, aim: Math.PI / 2 },
        { name: "STARBOARD", ox: 118, oy: -10, hp: 48, max: 48, alive: true, r: 18, aim: Math.PI / 2 },
      ],
    };
    banner("IRON ZEPHYR", 1.8);
  }

  function finishBoss() {
    const b = state.boss;
    if (b) b.state = "dead";
    const stage = state.stage || 1;
    state.stageCleared = stage;
    if (stage >= 3) {
      const bonus = STAGE3.boss.clearBonus + state.lives * 2500 + state.wingmen.length * 2000;
      state.clearBonus = bonus;
      addScore(bonus);
      banner("STAGE CLEAR BONUS", 1.6);
    }
    noteHigh();
    audio.stageClear();
    if (stage < 3) {
      state.phase = "bridge";
      state.bridge = 2.5;
      banner(stage === 2 ? "STAGE 2 CLEAR" : "STAGE 1 CLEAR", 2.3);
    } else {
      state.phase = "clear";
      state.banner = null;
    }
  }

  function layoutWingmen() {
    const p = state.player;
    for (const w of state.wingmen) {
      if (p.looping > 0) {
        const u = p.loopAge / LOOP_TIME;
        const ang = u * Math.PI * 2 * w.slot;
        w.x = p.x + Math.cos(ang) * 40;
        w.y = p.y + Math.sin(ang) * 40;
      } else {
        w.x = p.x + w.slot * 48 + Math.sin(state.anim * 3 + w.slot) * 2;
        w.y = p.y + 22;
      }
    }
  }

  function shootFrom(x, y, ang, dmg) {
    if (state.bullets.length >= 160) return;
    const speed = 980;
    const b = take(pools.bullet);
    b.x = x;
    b.y = y;
    b.px = x;
    b.py = y;
    b.vx = Math.sin(ang) * speed;
    b.vy = -Math.cos(ang) * speed;
    b.r = dmg > 1 ? 4.2 : 3.4;
    b.dmg = dmg;
    b.pierce = false;
    b.kind = "twin";
    b.life = 1.2;
    b.dead = false;
    b.hits = null;
    state.bullets.push(b);
    if (state.muzzles.length < 24) {
      const m = take(pools.muzzle);
      m.x = x;
      m.y = y - 8;
      m.t = 0;
      m.life = 0.045;
      state.muzzles.push(m);
    }
  }

  function fireTwin() {
    const p = state.player;
    const level = state.weapon || 1;
    if (level <= 1) {
      shootFrom(p.x - 11, p.y - 22, 0, 1);
      shootFrom(p.x + 11, p.y - 22, 0, 1);
    } else {
      const angles = level === 2 ? [-0.18, 0, 0.18] : [-0.32, -0.16, 0, 0.16, 0.32];
      for (const ang of angles) shootFrom(p.x, p.y - 24, ang, level === 3 && ang === 0 ? 2 : 1);
    }
    for (const w of state.wingmen) shootFrom(w.x, w.y - 16, 0, 1);
    state.stats.shots += 1;
    audio.shoot(level);
    p.cooldown = 0.085;
  }

  function boostLoop(amount) {
    const p = state.player;
    if (!p || p.looping > 0 || state.phase !== "play" || state.paused) return;
    const prev = state.loop;
    state.loop = Math.min(1, state.loop + amount);
    if (prev < LOOP_READY && state.loop >= LOOP_READY) audio.ready();
  }

  function spawnS(x, y) {
    state.pickups.push({
      kind: "S",
      x: clamp(x, 36, W - 36),
      y: clamp(y, 48, H - 168),
      vx: 0,
      vy: 150,
      arm: 0.15,
      dead: false,
    });
    banner("SPREAD", 1.1);
    popup(x, y - 16, "S", "#9ee7ff");
  }

  function grantSpread(x, y) {
    if (state.weapon >= 3) {
      addScore(1500, x, y);
      boostLoop(0.2);
      popup(x, y - 20, "S MAX", "#9ee7ff");
    } else {
      state.weapon += 1;
      popup(x, y - 20, `S${state.weapon}`, "#9ee7ff");
    }
    audio.spread();
  }

  function dropMedals(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.7;
      state.medals.push({
        x,
        y: Math.max(28, y),
        vx: Math.cos(a) * 60,
        vy: Math.max(130, Math.sin(a) * 40 + 150),
        spin: Math.random() * Math.PI,
        arm: 0.2,
        dead: false,
      });
    }
  }

  function spawnW(x, y) {
    state.pickups.push({
      x: clamp(x, 36, W - 36),
      y: clamp(y, 48, H - 168),
      vx: 0,
      vy: 150,
      arm: 0.15,
      dead: false,
    });
    banner("WINGMAN", 1.2);
    popup(x, y - 16, "W", "#e9fbff");
  }

  function onKill(e) {
    if (e.retired) return;
    e.retired = true;
    e.dead = true;
    const heavy = e.kind === "gunboat" || e.kind === "bomber" || e.kind === "destroyer" || e.kind === "cruiser" || e.kind === "armor";
    addScore(e.score, e.x, e.y);
    boom(e.x, e.y, heavy ? 22 : 14, heavy);
    dropMedals(e.x, e.y, e.medals || 1);
    if (heavy) {
      audio.explodeHeavy();
      hitStop(36);
    } else audio.explodeSmall();
    boostLoop(heavy ? 0.08 : 0.045);
    if (e.spread) spawnS(e.x, e.y);
    if (e.group && state.groups[e.group]) {
      const grp = state.groups[e.group];
      grp.lastX = e.x;
      grp.lastY = e.y;
      grp.left -= 1;
      grp.killed += 1;
      if (grp.left <= 0 && !grp.done) {
        grp.done = true;
        if (grp.kind === "red" && grp.killed >= grp.total) {
          spawnW(grp.lastX, grp.lastY);
          if (grp.spread) spawnS(grp.lastX, grp.lastY + 28);
        }
      }
    }
  }

  function retireEscape(e) {
    if (e.retired) return;
    e.retired = true;
    e.dead = true;
    if (e.group && state.groups[e.group]) {
      const grp = state.groups[e.group];
      grp.left -= 1;
      if (grp.left <= 0) grp.done = true;
    }
  }

  function damageEnemy(e, dmg) {
    if (!e || e.dead) return;
    e.hp -= dmg;
    e.hitFlash = 0.1;
    if (state.hitTick <= 0) {
      audio.hitTick();
      state.hitTick = 0.045;
    }
    if (e.hp <= 0) onKill(e);
  }

  function coreExposed() {
    const b = state.boss;
    return b && b.turrets.every((t) => !t.alive);
  }

  function hurtTurret(t, dmg, ox, oy) {
    if (!t.alive) return;
    t.hp -= dmg;
    if (t.hp <= 0) {
      t.alive = false;
      t.hp = 0;
      const spot = place(state.boss, t.ox, t.oy);
      boom(spot.x, spot.y, 18, true);
      addScore(2000, spot.x, spot.y);
      audio.explodeHeavy();
      hitStop(32);
      shake(10);
      popup(spot.x, spot.y - 18, t.name, "#ffd0b0");
      if (coreExposed()) {
        banner("CORE EXPOSED", 1.4);
        popup(state.boss.x, state.boss.y - 30, "CORE", "#ffb15a");
        audio.blast();
        hitStop(42);
        shake(12);
      }
    } else {
      t.flash = 0.08;
      const nick = place(state.boss, ox ?? t.ox, oy ?? t.oy);
      const spark = take(pools.explosion);
      spark.x = nick.x;
      spark.y = nick.y;
      spark.t = 0;
      spark.life = 0.16;
      spark.size = 8;
      spark.heavy = false;
      state.explosions.push(spark);
    }
  }

  function hurtCore(dmg) {
    const b = state.boss;
    if (!b || b.state === "dying" || b.state === "dead") return;
    if (b.state !== "fight") return;
    const mul = coreExposed() ? 1 : 0.35;
    b.coreHp -= dmg * mul;
    b.coreFlash = 0.08;
    if (b.coreHp <= 0) {
      b.coreHp = 0;
      b.state = "dying";
      b.dying = 3.15;
      b.explodeT = 0;
      releaseAll(state.enemyBullets, pools.enemyBullet);
      addScore(20000, b.x, b.y);
      audio.bossBoom();
      hitStop(45);
      shake(16);
      popup(b.x, b.y - 24, "DOWN", "#ffb0a4");
    }
  }

  function strikeBoss(dmg) {
    const b = state.boss;
    if (!b || b.state === "dying" || b.state === "dead") return;
    if (b.state !== "fight") b.state = "fight";
    for (const t of b.turrets) hurtTurret(t, dmg);
    hurtCore(dmg);
  }

  function hurtPlayer(x, y) {
    const p = state.player;
    if (!p || p.invuln > 0 || p.looping > 0 || state.lives <= 0) return;
    if (state.wingmen.length) {
      let idx = 0;
      let best = Infinity;
      state.wingmen.forEach((w, i) => {
        const d = dist(w.x, w.y, x, y);
        if (d < best) {
          best = d;
          idx = i;
        }
      });
      const [w] = state.wingmen.splice(idx, 1);
      boom(w.x, w.y, 12, false);
      audio.hit();
      p.invuln = 0.65;
      banner("WINGMAN LOST", 0.8);
      shake(7);
      state.flash = 0.22;
      return;
    }
    state.lives -= 1;
    if (state.weapon > 1) {
      state.weapon -= 1;
      popup(p.x, p.y - 30, `S${state.weapon}`, "#9ee7ff");
    }
    p.invuln = 2;
    boom(p.x, p.y, 20, true);
    audio.hit();
    state.flash = 0.45;
    shake(11);
    if (state.lives <= 0) {
      state.deathTimer = 1.05;
      p.invuln = 99;
    }
  }

  function playerCockpit() {
    const p = state.player;
    return { x: p.x, y: p.y - 6, r: 9 };
  }

  function hitsPlayerSwept(px, py, x, y, r) {
    const c = playerCockpit();
    if (swept(c.x, c.y, px, py, x, y) < c.r + r) return "player";
    for (const w of state.wingmen) {
      if (swept(w.x, w.y, px, py, x, y) < 11 + r) return "wing";
    }
    return null;
  }

  function activateLoop() {
    const p = state.player;
    if (state.loop < LOOP_READY || p.looping > 0) return;
    state.loop = 0;
    p.looping = LOOP_TIME;
    p.loopAge = 0;
    p.invuln = Math.max(p.invuln, LOOP_TIME);
    state.stats.loops += 1;
    releaseAll(state.enemyBullets, pools.enemyBullet);
    for (const e of state.enemies) {
      const dmg = e.kind === "gunboat" || e.kind === "destroyer" || e.kind === "cruiser" ? 18 : e.kind === "bomber" || e.kind === "armor" ? 20 : 99;
      damageEnemy(e, dmg);
    }
    if (state.boss && (state.boss.state === "fight" || state.boss.state === "enter")) {
      if (state.boss.state === "enter") {
        /* intro armor holds — shockwave still reaches a fighting boss only */
      } else {
        for (const t of state.boss.turrets) hurtTurret(t, 26);
        hurtCore(20);
      }
    }
    state.shockwaves.push({ x: p.x, y: p.y, r: 12, t: 0, life: 0.55 });
    audio.loop();
    shake(9);
  }

  function place(b, lx, ly) {
    if (b && b.screen) return { x: b.x + lx, y: b.y + ly };
    return bossPoint(b.x, b.y, lx, ly);
  }

  function swept(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const l2 = dx * dx + dy * dy || 1;
    let t = ((px - x1) * dx + (py - y1) * dy) / l2;
    t = clamp(t, 0, 1);
    const x = x1 + t * dx;
    const y = y1 + t * dy;
    return Math.hypot(px - x, py - y);
  }

  function updateWaves(dt) {
    const list = wavesFor(state.stage || 1);
    while (state.waveIndex < list.length && list[state.waveIndex].t <= state.time) {
      spawnWave(list[state.waveIndex]);
      state.waveIndex += 1;
    }
  }

  function updateBoss(dt) {
    const b = state.boss;
    if (!b) return;
    const p = state.player;
    if (b.state === "enter") {
      const goal = b.enterY || 210;
      b.y += (b.screen ? 100 : 120) * dt;
      if (!b.screen) b.x = W / 2 + Math.sin(state.time * 1.3) * 24;
      if (b.y >= goal) {
        b.y = goal;
        b.state = "fight";
        b.cooldown = 0.45;
        state.warningOn = false;
      }
      return;
    }
    if (b.state === "dying") {
      b.dying -= dt;
      b.explodeT -= dt;
      b.x = W / 2 + Math.sin(state.anim * 4) * 10;
      if (b.explodeT <= 0) {
        b.explodeT = b.kind === "zephyr" ? 0.08 : 0.1;
        b.burstN = (b.burstN || 0) + 1;
        boom(b.x + (Math.random() - 0.5) * 180, b.y + (Math.random() - 0.5) * 120, 18 + Math.random() * 16, true);
        if (Math.random() > 0.45 || b.kind === "zephyr") {
          boom(b.x + (Math.random() - 0.5) * 90, b.y + (Math.random() - 0.5) * 70, 12, true);
        }
        if (b.kind === "zephyr" && b.burstN % 3 === 0) {
          boom(b.x - 90, b.y + 8, 16, true);
          boom(b.x + 90, b.y + 8, 16, true);
        }
        audio.bossBoom();
        shake(8);
      }
      if (b.dying <= 0) finishBoss();
      return;
    }

    const xTarget = b.screen
      ? (b.pattern % 4 === 1 ? 150 : b.pattern % 4 === 3 ? W - 150 : W / 2)
      : (b.pattern % 4 === 1 ? 130 : b.pattern % 4 === 3 ? W - 130 : W / 2);
    b.x += clamp(xTarget - b.x, -80, 80) * dt;
    for (const t of b.turrets) {
      if (!t.alive) continue;
      const pos = place(b, t.ox, t.oy);
      const want = Math.atan2(p.y - pos.y, p.x - pos.x);
      t.aim += angDiff(want, t.aim) * Math.min(1, dt * 4);
      t.flash = Math.max(0, (t.flash || 0) - dt);
    }
    b.coreFlash = Math.max(0, (b.coreFlash || 0) - dt);
    const ratio = b.coreHp / b.coreMax;
    if (b.kind === "zephyr" && b.state === "fight" && b.phase === 1 && ratio <= STAGE3.boss.phase2At) {
      b.phase = 2;
      banner("PHASE 2  ·  TWIN CORES", 1.5);
      audio.siren();
      shake(8);
    }
    if (b.state === "fight" && ratio < 0.5) {
      b.smokeT = (b.smokeT || 0) - dt;
      if (b.smokeT <= 0) {
        b.smokeT = ratio < 0.25 ? 0.045 : 0.09;
        puff(b.x + (Math.random() - 0.5) * 40, b.y + 20, (Math.random() - 0.5) * 24, 30, 0.55, ratio < 0.25 ? 5 : 3.5, "rgba(120,116,112,0.85)", true);
      }
    }
    if (b.telegraph > 0) {
      b.telegraph -= dt;
      if (b.telegraph <= 0) {
        fireBossPattern(b.pending);
        b.pattern += 1;
        const fast = b.coreHp < b.coreMax * 0.45;
        b.cooldown = fast ? 1.05 : 1.55;
      }
      return;
    }
    b.cooldown -= dt;
    if (b.cooldown <= 0) {
      b.pending = b.kind === "zephyr" ? (b.phase === 2 ? 1 : 0) : b.pattern % 3;
      b.telegraph = b.kind === "zephyr" ? 0.72 : 0.62;
    }
  }

  function fireBossPattern(kind) {
    const b = state.boss;
    const p = state.player;
    if (b.kind === "zephyr") {
      if (b.phase === 2 || kind === 1) {
        for (const ox of [-36, 36]) {
          const ang = Math.atan2(p.y - (b.y + 18), p.x - (b.x + ox));
          for (let i = -2; i <= 2; i++) {
            const a = ang + i * 0.12;
            eBullet(b.x + ox, b.y + 22, Math.cos(a) * 270, Math.sin(a) * 270, 4.8);
          }
        }
        return;
      }
      const sweep = ((b.pattern % 7) - 3) * 0.16;
      for (let i = -5; i <= 5; i++) {
        const a = Math.PI / 2 + sweep + i * 0.13;
        eBullet(b.x, b.y + 16, Math.cos(a) * 245, Math.sin(a) * 245, 4.5);
      }
      for (const ox of [-118, 118]) {
        const a = Math.PI / 2 + sweep * 0.6;
        eBullet(b.x + ox, b.y + 8, Math.cos(a) * 220, Math.sin(a) * 220, 4.6);
      }
      return;
    }
    if (b.screen) {
      if (kind === 0) {
        for (const ox of [-120, 120]) {
          for (let i = -2; i <= 2; i++) {
            const a = Math.PI / 2 + i * 0.2;
            eBullet(b.x + ox, b.y + 12, Math.cos(a) * 240, Math.sin(a) * 240, 5);
          }
        }
        return;
      }
      if (kind === 1) {
        const ang = Math.atan2(p.y - (b.y + 16), p.x - b.x);
        for (let i = -3; i <= 3; i++) {
          const a = ang + i * 0.11;
          eBullet(b.x, b.y + 18, Math.cos(a) * 270, Math.sin(a) * 270, 4.6);
        }
        return;
      }
      const slide = b.pattern % 2 === 0 ? -1 : 1;
      for (let i = 0; i < 8; i++) {
        eBullet(b.x - 150 + i * 42, b.y + 26, slide * 36, 220, 4.5);
      }
      return;
    }
    if (kind === 0) {
      const nose = place(b, -78, 0);
      const ang = Math.atan2(p.y - nose.y, p.x - nose.x);
      for (let i = -2; i <= 2; i++) {
        const a = ang + i * 0.16;
        eBullet(nose.x, nose.y, Math.cos(a) * 250, Math.sin(a) * 250, 5);
      }
      return;
    }
    if (kind === 1) {
      const core = place(b, 12, 0);
      const spin = b.pattern * 0.2;
      for (let i = 0; i < 12; i++) {
        const a = spin + (i / 12) * Math.PI * 2;
        eBullet(core.x, core.y, Math.cos(a) * 165, Math.sin(a) * 165, 4.4);
      }
      return;
    }
    for (const t of b.turrets) {
      if (!t.alive) continue;
      const pos = place(b, t.ox, t.oy);
      for (const s of [-0.22, 0, 0.22]) {
        const a = Math.PI / 2 + s;
        eBullet(pos.x, pos.y, Math.cos(a) * 270, Math.sin(a) * 270, 4.4);
      }
    }
  }

  function updateFX(dt) {
    state.anim += dt;
    state.shake = Math.max(0, state.shake - dt * 14);
    state.flash = Math.max(0, state.flash - dt);
    if (state.banner) {
      state.banner.t -= dt;
      if (state.banner.t <= 0) state.banner = null;
    }
    state.hitTick = Math.max(0, state.hitTick - dt);
    for (const ex of state.explosions) ex.t += dt;
    expire(state.explosions, pools.explosion);
    for (const p of state.particles) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
    }
    expire(state.particles, pools.particle);
    for (const m of state.muzzles) m.t += dt;
    expire(state.muzzles, pools.muzzle);
    for (const s of state.shockwaves) s.t += dt;
    state.shockwaves = state.shockwaves.filter((s) => s.t < s.life);
    for (const pop of state.popups) pop.t -= dt;
    expireDown(state.popups, pools.popup);
    if (state.player) state.player.prop += dt * 46;
  }

  function update(dt, input) {
    if (input.mute) state.muted = audio.toggleMute();
    if (input.pause && state.phase === "play" && state.deathTimer <= 0) {
      state.paused = !state.paused;
    }

    if (state.phase === "title") {
      state.world += dt * 38;
      updateFX(dt);
      if (state.player) state.player.bank = Math.sin(state.anim * 0.9) * 0.45;
      if (input.start) start(state.selectedStage || 1);
      return;
    }

    if (state.phase === "clear" || state.phase === "over") {
      updateFX(dt);
      if (input.start) start(1);
      return;
    }

    if (state.phase === "bridge") {
      updateFX(dt);
      state.bridge -= dt;
      if (state.bridge <= 0) enterStage((state.stage || 1) + 1);
      return;
    }

    if (state.paused) return;

    if (state.hitStop > 0) {
      state.hitStop = Math.max(0, state.hitStop - dt);
      return;
    }

    updateFX(dt);

    if (state.deathTimer > 0) {
      state.deathTimer -= dt;
      if (state.deathTimer <= 0) {
        state.phase = "over";
        noteHigh();
      }
      return;
    }

    const p = state.player;
    state.time += dt;
    state.world += dt * 86;
    if ((state.stage || 1) === 3) {
      state.lightning = Math.max(0, (state.lightning || 0) - dt);
      state.lightningCue = Math.max(0, (state.lightningCue || 0) - dt);
      state.stormT = (state.stormT || 1.2) - dt;
      if (state.stormT <= 0.32 && state.lightningCue <= 0 && state.lightning <= 0) {
        state.lightningCue = 0.32;
      }
      if (state.stormT <= 0) {
        state.stormT = 2.4 + Math.random() * 2.4;
        state.lightning = 0.11;
        state.lightningCue = 0;
      }
    }

    if (input.touch && p.looping <= 0) {
      const prevX = p.x;
      const prevY = p.y;
      p.x += input.touch.dx || 0;
      p.y += input.touch.dy || 0;
      p.vx = (p.x - prevX) / Math.max(dt, 0.001);
      p.vy = (p.y - prevY) / Math.max(dt, 0.001);
    } else if (p.looping <= 0) {
      let mx = input.ax;
      let my = input.ay;
      const m = Math.hypot(mx, my);
      if (m > 1) {
        mx /= m;
        my /= m;
      }
      p.x += mx * PLAYER_SPEED * dt;
      p.y += my * PLAYER_SPEED * dt;
      p.vx = mx * PLAYER_SPEED;
      p.vy = my * PLAYER_SPEED;
    }
    p.x = clamp(p.x, 28, W - 28);
    p.y = clamp(p.y, 148, H - 156);
    const targetBank = clamp(p.vx / PLAYER_SPEED, -1, 1);
    p.bank += (targetBank - p.bank) * Math.min(1, dt * 10);

    if (p.looping > 0) {
      p.looping -= dt;
      p.loopAge += dt;
      if (p.looping <= 0) {
        p.looping = 0;
        p.invuln = Math.max(0, p.invuln);
      }
    }
    if (p.invuln > 0 && p.looping <= 0) p.invuln = Math.max(0, p.invuln - dt);

    const prevLoop = state.loop;
    if (state.loop < 1 && p.looping <= 0) state.loop = Math.min(1, state.loop + dt / LOOP_FILL);
    if (prevLoop < LOOP_READY && state.loop >= LOOP_READY) audio.ready();
    state.trail.push({ x: p.x, y: p.y });
    if (state.trail.length > 5) state.trail.shift();
    if (p.looping <= 0) {
      const trigger = input.firePressed || (input.fire && p.cooldown <= 0);
      if (trigger) fireTwin();
      else if (input.fire) p.cooldown -= dt;
      else p.cooldown = Math.min(p.cooldown, 0.02);
    } else {
      p.cooldown = 0;
    }
    if (input.loop) activateLoop();

    layoutWingmen();
    updateWaves(dt);
    updateBoss(dt);

    for (const e of state.enemies) {
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.phase += dt;
      if (e.pattern === "swoop") {
        if (e.swoop === 0) {
          e.y += 150 * dt;
          e.x += (e.fromLeft ? 40 : -40) * dt;
          if (e.y > 70) e.swoop = 1;
        } else {
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          if (!e.burst && e.y > 140) {
            e.burst = true;
            const ang = Math.atan2(p.y - e.y, p.x - e.x);
            for (const s of [-0.12, 0, 0.12]) {
              eBullet(e.x, e.y + 10, Math.cos(ang + s) * 250, Math.sin(ang + s) * 250, 4.2);
            }
          }
        }
      } else if (e.pattern === "dive") {
        if (e.dive === 0) {
          e.y += 100 * dt;
          if (e.y > 80) {
            e.dive = 1;
            e.diveT = 0.42;
          }
        } else if (e.dive === 1) {
          e.diveT -= dt;
          e.y += 22 * dt;
          e.hitFlash = Math.max(e.hitFlash, 0.05);
          if (e.diveT <= 0) {
            e.dive = 2;
            const ang = Math.atan2(p.y - e.y, p.x - e.x);
            const spd = 360;
            e.vx = Math.cos(ang) * spd;
            e.vy = Math.max(240, Math.sin(ang) * spd);
          }
        } else {
          e.x += e.vx * dt;
          e.y += e.vy * dt;
        }
      } else if (e.pattern === "pincer") {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.vx > 0 && e.x >= e.stopX) e.vx = 0;
        if (e.vx < 0 && e.x <= e.stopX) e.vx = 0;
      } else if (e.pattern === "boat") {
        e.y += e.vy * dt;
        const want = Math.atan2(p.y - e.y, p.x - e.x);
        e.turret += angDiff(want, e.turret) * Math.min(1, dt * 0.9);
        if (e.guns) {
          for (const g of e.guns) {
            if (!g.alive) continue;
            const gx = e.x + g.ox;
            const gy = e.y + g.oy;
            const gWant = Math.atan2(p.y - gy, p.x - gx);
            g.aim += angDiff(gWant, g.aim) * Math.min(1, dt * 1.4);
          }
        }
      } else {
        e.y += e.vy * dt;
        e.x = e.baseX + Math.sin(e.phase * e.freq) * e.amp;
      }
      e.fireT -= dt;
      if (e.fireT <= 0 && e.y > -10 && e.y < H - 30) {
        e.fireT = e.fireEvery;
        if (e.kind === "ace") {
          /* aimed burst is fired from the swoop, not the generic timer */
        } else if (e.kind === "cruiser") {
          for (const g of e.guns || []) {
            if (!g.alive) continue;
            const gx = e.x + g.ox;
            const gy = e.y + g.oy;
            for (const s of [-0.22, 0, 0.22]) {
              eBullet(gx, gy + 6, Math.cos(g.aim + s) * 205, Math.sin(g.aim + s) * 205, 4.6);
            }
          }
        } else if (e.kind === "destroyer") {
          if (e.turretAlive) {
            const a = Math.atan2(p.y - (e.y - 8), p.x - e.x);
            for (const s of [-0.18, 0, 0.18]) {
              eBullet(e.x, e.y - 6, Math.cos(a + s) * 210, Math.sin(a + s) * 210, 4.6);
            }
          }
        } else if (e.kind === "gunboat") {
          for (const s of [-0.18, 0, 0.18]) {
            const a = e.turret + s;
            eBullet(e.x, e.y + 10, Math.cos(a) * 175, Math.sin(a) * 175, 4.5);
          }
        } else if (e.kind === "bomber") {
          eBullet(e.x - 12, e.y + 16, -20, 185, 4.4);
          eBullet(e.x + 12, e.y + 16, 20, 185, 4.4);
          if (e.phase % 2 > 1) {
            const a = Math.atan2(p.y - e.y, p.x - e.x);
            eBullet(e.x, e.y + 12, Math.cos(a) * 180, Math.sin(a) * 180, 4.4);
          }
        } else {
          eBullet(e.x, e.y + 16, 0, 195, 4);
        }
      }
      if (e.y > H + 90 || e.x < -90 || e.x > W + 90) retireEscape(e);
    }

    for (const b of state.bullets) {
      b.px = b.x;
      b.py = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.y < -50 || b.y > H + 40 || b.x < -40 || b.x > W + 40) b.dead = true;
    }

    for (const b of state.bullets) {
      if (b.dead) continue;
      for (const e of state.enemies) {
        if (e.dead) continue;
        if (b.hits && b.hits.has(e.id)) continue;
        const reach = swept(e.x, e.y, b.px, b.py, b.x, b.y);
        if (e.kind === "destroyer" && e.turretAlive && swept(e.x, e.y - 12, b.px, b.py, b.x, b.y) < 16 + b.r) {
          if (b.hits) b.hits.add(e.id);
          e.turretHp -= b.dmg;
          e.hitFlash = 0.1;
          if (e.turretHp <= 0) {
            e.turretAlive = false;
            boom(e.x, e.y - 12, 12, false);
            popup(e.x, e.y - 28, "FLAK", "#ffd0b0");
          }
          if (!b.pierce) {
            b.dead = true;
            break;
          }
          continue;
        }
        if (e.kind === "cruiser" && e.guns) {
          let hitGun = false;
          for (let gi = 0; gi < e.guns.length; gi++) {
            const g = e.guns[gi];
            if (!g.alive) continue;
            if (swept(e.x + g.ox, e.y + g.oy, b.px, b.py, b.x, b.y) < 14 + b.r) {
              if (b.hits) b.hits.add(`${e.id}-g${gi}`);
              g.hp -= b.dmg;
              e.hitFlash = 0.1;
              if (g.hp <= 0) {
                g.alive = false;
                g.hp = 0;
                boom(e.x + g.ox, e.y + g.oy, 12, false);
                popup(e.x + g.ox, e.y + g.oy - 18, "GUN", "#ffd0b0");
              }
              hitGun = true;
              break;
            }
          }
          if (hitGun) {
            if (!b.pierce) {
              b.dead = true;
              break;
            }
            continue;
          }
        }
        if (reach < e.r + b.r) {
          if (b.hits) b.hits.add(e.id);
          damageEnemy(e, b.dmg);
          if (!b.pierce) {
            b.dead = true;
            break;
          }
        }
      }
      const boss = state.boss;
      if (!b.dead && boss && (boss.state === "fight" || boss.state === "dying")) {
        for (const t of boss.turrets) {
          if (!t.alive) continue;
          const key = `t${t.name}`;
          if (b.hits && b.hits.has(key)) continue;
          const spot = place(boss, t.ox, t.oy);
          const tx = spot.x;
          const ty = spot.y;
          if (swept(tx, ty, b.px, b.py, b.x, b.y) < t.r + b.r) {
            if (b.hits) b.hits.add(key);
            hurtTurret(t, b.dmg);
            if (!b.pierce) {
              b.dead = true;
              break;
            }
          }
        }
        if (!b.dead) {
          const key = "core";
          if (!(b.hits && b.hits.has(key))) {
            const core = boss.screen ? place(boss, 0, 22) : place(boss, 12, 0);
            const cx = core.x;
            const cy = core.y;
            const coreR = boss.screen ? 30 : 22;
            if (swept(cx, cy, b.px, b.py, b.x, b.y) < coreR + b.r) {
              if (b.hits) b.hits.add(key);
              hurtCore(b.dmg);
              if (!b.pierce) b.dead = true;
            }
          }
        }
      }
    }

    for (const b of state.enemyBullets) {
      b.px = b.x;
      b.py = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < -20 || b.x > W + 30 || b.y < -20 || b.y > H + 20) b.dead = true;
      if (!b.dead) {
        const hit = hitsPlayerSwept(b.px, b.py, b.x, b.y, b.r);
        if (hit) {
          b.dead = true;
          hurtPlayer(b.x, b.y);
        }
      }
    }

    const cockpit = playerCockpit();
    for (const e of state.enemies) {
      if (e.dead) continue;
      if (dist(e.x, e.y, cockpit.x, cockpit.y) < e.r + cockpit.r) {
        hurtPlayer(e.x, e.y);
        if (e.kind === "scout" || e.kind === "red") damageEnemy(e, 99);
      }
    }
    if (state.boss && state.boss.state === "fight") {
      const b = state.boss;
      const spots = b.kind === "zephyr"
        ? [
            [b.x - 118, b.y, 34],
            [b.x - 36, b.y + 12, 28],
            [b.x + 36, b.y + 12, 28],
            [b.x + 118, b.y, 34],
            [b.x, b.y + 6, 42],
          ]
        : b.screen
        ? [
            [b.x - 110, b.y, 36],
            [b.x, b.y + 8, 40],
            [b.x + 110, b.y, 36],
          ]
        : [
            [place(b, -70, 0).x, place(b, -70, 0).y, 28],
            [place(b, 8, 0).x, place(b, 8, 0).y, 32],
            [place(b, 16, -46).x, place(b, 16, -46).y, 26],
            [place(b, 16, 46).x, place(b, 16, 46).y, 26],
          ];
      for (const [x, y, r] of spots) {
        if (dist(x, y, cockpit.x, cockpit.y) < r + cockpit.r) hurtPlayer(x, y);
      }
    }

    for (const m of state.medals) {
      m.arm -= dt;
      m.spin += dt * 6;
      m.vx *= 0.99;
      const floor = m.y < 300 ? 170 : 95;
      m.vy = Math.max(floor, m.vy * 0.98 + 48 * dt);
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x < 16) {
        m.x = 16;
        m.vx = Math.abs(m.vx);
      } else if (m.x > W - 16) {
        m.x = W - 16;
        m.vx = -Math.abs(m.vx);
      }
      const md = dist(m.x, m.y, p.x, p.y);
      if (md < 105 && md > 0.01) {
        const pull = 210;
        m.x += ((p.x - m.x) / md) * pull * dt;
        if (m.y >= 280) m.y += ((p.y - m.y) / md) * pull * dt;
      }
      if (m.arm <= 0) {
        const d = dist(m.x, m.y, p.x, p.y);
        if (d < 22) {
          m.dead = true;
          bumpMultiplier();
          state.stats.medalsCollected += 1;
          addScore(200, m.x, m.y);
          boostLoop(0.04);
        }
      }
      if (m.y > H + 28) {
        if (!m.dead) breakChain();
        m.dead = true;
      }
    }

    for (const w of state.pickups) {
      w.arm -= dt;
      const floor = w.y < 320 ? 160 : 100;
      w.vy = Math.max(floor, w.vy || 0);
      w.y += w.vy * dt;
      w.x += Math.sin(state.anim * 4 + w.y * 0.01) * 10 * dt;
      const pd = dist(w.x, w.y, p.x, p.y);
      if (pd < 105 && pd > 0.01) {
        const pull = 220;
        w.x += ((p.x - w.x) / pd) * pull * dt;
        if (w.y >= 280) w.y += ((p.y - w.y) / pd) * pull * dt;
      }
      if (w.arm <= 0) {
        const d = dist(w.x, w.y, p.x, p.y);
        if (d < 26) {
          w.dead = true;
          if (w.kind === "S") {
            grantSpread(w.x, w.y);
          } else if (state.wingmen.length < 2) {
            const slot = state.wingmen.some((wm) => wm.slot === -1) ? 1 : -1;
            state.wingmen.push({ slot, x: p.x, y: p.y });
            state.stats.wingmenCollected += 1;
            audio.wingman();
          } else {
            addScore(2000, w.x, w.y);
            audio.wingman();
          }
        }
      }
      if (w.y > H + 36) w.dead = true;
    }

    compact(state.enemies);
    compact(state.bullets, pools.bullet);
    compact(state.enemyBullets, pools.enemyBullet);
    compact(state.medals);
    compact(state.pickups);
  }

  function expire(arr, pool) {
    let w = 0;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i].t < arr[i].life) arr[w++] = arr[i];
      else recycle(pool, arr[i]);
    }
    arr.length = w;
  }

  function expireDown(arr, pool) {
    let w = 0;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i].t > 0) arr[w++] = arr[i];
      else recycle(pool, arr[i]);
    }
    arr.length = w;
  }

  function compact(arr, pool) {
    let w = 0;
    for (let i = 0; i < arr.length; i++) {
      if (!arr[i].dead) arr[w++] = arr[i];
      else if (pool) recycle(pool, arr[i]);
    }
    arr.length = w;
  }

  function enterStage(n) {
    releaseAll(state.bullets, pools.bullet);
    releaseAll(state.enemyBullets, pools.enemyBullet);
    releaseAll(state.particles, pools.particle);
    releaseAll(state.explosions, pools.explosion);
    releaseAll(state.muzzles, pools.muzzle);
    state.bullets = [];
    state.enemyBullets = [];
    state.particles = [];
    state.explosions = [];
    state.muzzles = [];
    state.enemies = [];
    state.medals = [];
    state.pickups = [];
    state.shockwaves = [];
    state.groups = {};
    state.boss = null;
    state.warningOn = false;
    state.waveIndex = 0;
    state.time = 0;
    state.stage = n;
    state.phase = "play";
    state.bridge = 0;
    if (state.player) {
      state.player.x = W / 2;
      state.player.y = H - 210;
      state.player.invuln = 1.5;
      state.player.looping = 0;
    }
    const intro = `STAGE ${n}  ·  ${STAGE_NAMES[n] || STAGE_NAMES[1]}`;
    banner(intro, 2.2);
    audio.fanfare();
  }

  function start(stage = 1) {
    const pick = clamp(Number(stage) || 1, 1, 3);
    state.selectedStage = pick;
    reset();
    state.selectedStage = pick;
    state.phase = "play";
    state.player.invuln = 1.35;
    if (pick > 1) enterStage(pick);
    else {
      banner(`STAGE 1  ·  ${STAGE_NAMES[1]}`, 2.2);
      audio.fanfare();
    }
  }

  function selectStage(n) {
    state.selectedStage = clamp(Number(n) || 1, 1, 3);
    return state.selectedStage;
  }

  function advance(seconds) {
    audio.setQuiet(true);
    const input = {
      ax: 0,
      ay: 0,
      fire: false,
      manual: false,
      auto: false,
      touch: null,
      loop: false,
      pause: false,
      mute: false,
      start: false,
      firePressed: false,
      fireReleased: false,
    };
    const steps = Math.max(0, Math.round(seconds * 60));
    for (let i = 0; i < steps; i++) {
      if (state.player) state.player.invuln = Math.max(state.player.invuln, 0.2);
      update(1 / 60, input);
    }
    audio.setQuiet(false);
  }

  function playAgain() {
    start(1);
  }

  function snapshot() {
    const p = state.player;
    return {
      phase: state.phase,
      paused: state.paused,
      time: state.time,
      score: state.score,
      high: state.high,
      lives: state.lives,
      multiplier: state.multiplier,
      medalChain: state.medalChain,
      maxMultiplier: state.maxMultiplier,
      maxCombo: state.maxCombo,
      stage: state.stage || 1,
      selectedStage: state.selectedStage || 1,
      stageCleared: state.stageCleared || 0,
      clearBonus: state.clearBonus || 0,
      lightning: state.lightning || 0,
      lightningCue: state.lightningCue || 0,
      loopGauge: state.loop,
      weapon: state.weapon || 1,
      version: VERSION,
      fps: state.fps,
      looping: !!(p && p.looping > 0),
      invuln: p ? p.invuln : 0,
      wingmen: state.wingmen.length,
      player: p ? { x: p.x, y: p.y } : null,
      bullets: state.bullets.length,
      enemyBulletCount: state.enemyBullets.length,
      enemyBullets: state.enemyBullets.map((b) => ({ x: b.x, y: b.y, vx: b.vx, vy: b.vy })),
      world: state.world,
      autoFire: !!state.autoFire,
      enemies: state.enemies.map((e) => ({ x: e.x, y: e.y, vx: e.vx, vy: e.vy, kind: e.kind, hp: e.hp, id: e.id })),
      bulletSample: state.bullets[0] ? { vx: state.bullets[0].vx, vy: state.bullets[0].vy } : null,
      medals: state.medals.map((m) => ({ x: m.x, y: m.y, vy: m.vy })),
      pickups: state.pickups.map((w) => ({ x: w.x, y: w.y, vy: w.vy, kind: w.kind || "W" })),
      boss: state.boss
        ? {
            x: state.boss.x,
            y: state.boss.y,
            coreHp: state.boss.coreHp,
            coreMax: state.boss.coreMax,
            name: state.boss.name || "IRON ALBATROSS",
            kind: state.boss.kind || null,
            state: state.boss.state,
            phase: state.boss.phase || 1,
            segments: state.boss.segments || 0,
            telegraph: state.boss.telegraph || 0,
            turrets: state.boss.turrets.map((t) => ({ name: t.name, alive: t.alive, hp: t.hp })),
          }
        : null,
      warningOn: state.warningOn,
      stats: { ...state.stats },
    };
  }

  reset();
  state.phase = "title";

  return { state, update, start, playAgain, snapshot, strikeBoss, advance, selectStage };
}
