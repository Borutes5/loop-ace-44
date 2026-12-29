import { expect, test } from "@playwright/test";
import fs from "fs";
import path from "path";

const ARTIFACTS = "/opt/cursor/artifacts";

function writePng(dataUrl, file) {
  const b64 = dataUrl.replace(/^data:image\/png;base64,/, "");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(b64, "base64"));
}

async function fly(page, mode, timeout) {
  return page.evaluate(async ({ mode, timeout }) => {
    const held = new Set();
    const keys = {
      ArrowLeft: "ArrowLeft",
      ArrowRight: "ArrowRight",
      ArrowUp: "ArrowUp",
      ArrowDown: "ArrowDown",
      KeyZ: "z",
      KeyX: "x",
    };
    function setKey(code, on) {
      const key = keys[code];
      if (on && !held.has(code)) {
        held.add(code);
        window.dispatchEvent(new KeyboardEvent("keydown", { code, key, bubbles: true, cancelable: true }));
      } else if (!on && held.has(code)) {
        held.delete(code);
        window.dispatchEvent(new KeyboardEvent("keyup", { code, key, bubbles: true, cancelable: true }));
      }
    }
    function release() {
      for (const code of [...held]) setKey(code, false);
    }
    const started = performance.now();
    return await new Promise((resolve) => {
      function tick() {
        const s = window.__ACE.snapshot();
        const photo = s.wingmen >= 1 && s.medals.length >= 1 && s.bullets >= 1 && s.enemyBulletCount >= 1 && !s.looping && s.invuln <= 0 && s.phase === "play";
        const bossReady = s.boss && s.boss.state === "fight" && s.enemyBulletCount >= 3;
        if ((mode === "photo" && photo) || (mode === "boss" && bossReady)) {
          const shot = document.getElementById("game").toDataURL("image/png");
          release();
          resolve({ ok: true, shot, s });
          return;
        }
        if (s.phase === "over" || s.phase === "clear") {
          release();
          resolve({ ok: false, reason: s.phase, s });
          return;
        }
        if (performance.now() - started > timeout) {
          release();
          resolve({ ok: false, reason: "timeout", s });
          return;
        }
        const p = s.player;
        let tx = p.x;
        let ty = 790;
        const above = s.enemies.filter((e) => e.y < p.y - 20);
        above.sort((a, b) => b.y - a.y);
        const reds = above.filter((e) => e.kind === "red");
        if (s.pickups.length) {
          tx = s.pickups[0].x;
          ty = Math.max(560, Math.min(860, s.pickups[0].y + 20));
        } else if (reds.length) {
          tx = reds[0].x + (reds[0].x > 270 ? -16 : 16);
          ty = 760;
        } else if (above.length && !s.boss) {
          tx = above[0].x + (above[0].x > 270 ? -16 : 16);
          ty = 780;
        } else if (s.boss) {
          tx = s.boss.x > 270 ? 100 : 440;
          ty = 820;
        }
        let best = -1e9;
        let chosen = tx;
        for (let x = 36; x <= 504; x += 14) {
          let score = -Math.abs(x - tx) * 0.45;
          for (const b of s.enemyBullets) {
            if (b.vy > 30) {
              const dt = (p.y - b.y) / b.vy;
              if (dt > 0 && dt < 0.7) {
                const bx = b.x + b.vx * dt;
                const d = Math.abs(bx - x);
                if (d < 42) score -= (42 - d) * 6;
              }
            }
            const now = Math.hypot(b.x - x, b.y - ty);
            if (now < 52) score -= (52 - now) * 3;
          }
          for (const e of s.enemies) {
            const reach = e.kind === "gunboat" ? 50 : 28;
            if (Math.hypot(e.x - x, e.y - ty) < reach) score -= 80;
          }
          if (score > best) {
            best = score;
            chosen = x;
          }
        }
        tx = chosen;
        ty = Math.max(160, Math.min(790, ty));
        const danger = s.enemyBulletCount >= 5 || s.enemyBullets.some((b) => Math.hypot(b.x - p.x, b.y - p.y) < 160);
        setKey("KeyX", s.loopGauge >= 0.995 && danger && !s.looping);
        setKey("ArrowRight", tx > p.x + 12);
        setKey("ArrowLeft", tx < p.x - 12);
        setKey("ArrowDown", ty > p.y + 8);
        setKey("ArrowUp", ty < p.y - 8);
        setKey("KeyZ", true);
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }, { mode, timeout });
}

test("stage 1 plays at 60fps through wingmen, boss, clear, and game over", async ({ page }) => {
  test.setTimeout(180000);
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.goto("/");
  await page.locator("#game").focus();
  await page.waitForFunction(() => window.__ACE && window.__ACE.snapshot().phase === "title");

  const fps = await page.evaluate(() => new Promise((resolve) => {
    const samples = [];
    let last = performance.now();
    let n = 0;
    function loop(t) {
      if (n > 0) samples.push(t - last);
      last = t;
      n += 1;
      if (n < 80) requestAnimationFrame(loop);
      else {
        const dts = samples.slice(10);
        const avg = dts.reduce((a, b) => a + b, 0) / dts.length;
        resolve({ fps: 1000 / avg, frames: dts.length });
      }
    }
    requestAnimationFrame(loop);
  }));
  expect(fps.fps).toBeGreaterThan(55);

  await page.keyboard.press("Space");
  await page.waitForFunction(() => window.__ACE.snapshot().phase === "play");

  const readyStart = await page.evaluate(() => window.__ACE.snapshot());
  expect(readyStart.loopGauge).toBeGreaterThanOrEqual(0.999);
  await page.keyboard.down("z");
  await page.waitForFunction(() => window.__ACE.snapshot().bullets > 0);
  await page.waitForTimeout(350);
  const firing = await page.evaluate(() => window.__ACE.snapshot());
  expect(firing.stats.shots).toBeGreaterThan(3);
  expect(firing.loopGauge).toBeGreaterThanOrEqual(0.999);
  expect(firing.bulletSample.vy).toBeLessThan(0);
  expect(firing.player.y).toBeGreaterThan(600);
  await page.keyboard.up("z");
  const worldBefore = firing.world;
  await page.waitForTimeout(280);
  const scrolled = await page.evaluate(() => window.__ACE.snapshot());
  expect(scrolled.world).toBeGreaterThan(worldBefore + 8);

  const dragged = await page.evaluate(async () => {
    const canvas = document.getElementById("game");
    const rect = canvas.getBoundingClientRect();
    const before = window.__ACE.snapshot().player;
    const startX = rect.left + (before.x / 540) * rect.width;
    const startY = rect.top + ((before.y + 55) / 960) * rect.height;
    const point = (type, x, y) => {
      canvas.dispatchEvent(new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 7,
        pointerType: "touch",
        clientX: x,
        clientY: y,
        isPrimary: true,
        button: 0,
        buttons: type === "pointerup" ? 0 : 1,
      }));
    };
    point("pointerdown", startX, startY);
    point("pointermove", startX + 36, startY);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const after = window.__ACE.snapshot();
    point("pointerup", startX + 36, startY);
    return { dx: after.player.x - before.x, auto: after.autoFire };
  });
  expect(dragged.dx).toBeGreaterThan(20);
  expect(dragged.auto).toBe(true);

  await page.keyboard.press("x");
  await page.waitForFunction(() => window.__ACE.snapshot().stats.loops >= 1);
  const looped = await page.evaluate(() => window.__ACE.snapshot());
  expect(looped.stats.loops).toBeGreaterThanOrEqual(1);
  expect(looped.looping || looped.loopGauge < 0.85).toBeTruthy();

  const photo = await fly(page, "photo", 25000);
  expect(photo.ok, JSON.stringify(photo.s || photo)).toBeTruthy();
  expect(photo.s.wingmen).toBeGreaterThanOrEqual(1);
  expect(photo.s.medals.length).toBeGreaterThanOrEqual(1);
  expect(photo.s.medals.every((m) => m.y > 260 || m.vy >= 100)).toBeTruthy();
  expect(photo.s.bullets).toBeGreaterThanOrEqual(1);
  expect(photo.s.enemies.some((e) => e.vy > 0) || photo.s.world > 0).toBeTruthy();
  writePng(photo.shot, path.join(ARTIFACTS, "loop-ace-portrait-mid.png"));
  writePng(photo.shot, path.join(ARTIFACTS, "loop-ace-v02-contrast.png"));

  const boss = await fly(page, "boss", 80000);
  expect(boss.ok, JSON.stringify(boss.s || boss)).toBeTruthy();
  expect(boss.s.boss.state).toBe("fight");
  expect(boss.s.boss.turrets).toHaveLength(3);
  expect(boss.s.enemyBulletCount).toBeGreaterThanOrEqual(3);
  expect(boss.s.boss.y).toBeGreaterThan(60);
  expect(boss.s.boss.y).toBeLessThan(480);
  writePng(boss.shot, path.join(ARTIFACTS, "loop-ace-portrait-boss.png"));

  const carried = await page.evaluate(() => {
    const before = window.__ACE.snapshot();
    return {
      score: before.score,
      lives: before.lives,
      weapon: before.weapon,
      wingmen: before.wingmen,
      loop: before.loopGauge,
    };
  });
  await page.evaluate(() => {
    window.__ACE.strikeBoss(900);
  });
  await page.waitForFunction(() => {
    const s = window.__ACE.snapshot();
    return s.stage === 2 && s.phase === "play" && s.time < 4 && !s.boss;
  }, null, { timeout: 12000 });
  const harbor = await page.evaluate(() => window.__ACE.snapshot());
  expect(harbor.score).toBeGreaterThan(carried.score);
  expect(harbor.lives).toBe(carried.lives);
  expect(harbor.weapon).toBe(carried.weapon);
  expect(harbor.wingmen).toBe(carried.wingmen);
  expect(harbor.version).toBe("v0.9");
  await expect(page.locator("#btn-again")).toBeHidden();

  await page.evaluate(() => window.__ACE.advance(12));
  const fleet = await page.evaluate(() => window.__ACE.snapshot());
  expect(fleet.stage).toBe(2);
  expect(fleet.enemies.some((e) => e.kind === "dive" || e.kind === "destroyer" || e.kind === "armor")).toBeTruthy();
  expect(fleet.pickups.every((w) => w.y > 240 || w.vy >= 100)).toBeTruthy();

  await page.evaluate(() => window.__ACE.advance(32));
  await page.waitForFunction(() => {
    const s = window.__ACE.snapshot();
    return s.boss && s.boss.state === "fight" && s.boss.name === "CRIMSON DREADNOUGHT" && s.enemyBulletCount >= 1;
  }, null, { timeout: 8000 });
  const dread = await page.evaluate(() => window.__ACE.snapshot());
  expect(dread.boss.turrets).toHaveLength(3);
  expect(dread.stage).toBe(2);

  await page.evaluate(() => {
    window.__ACE.strikeBoss(900);
  });
  await page.waitForFunction(() => {
    const s = window.__ACE.snapshot();
    return s.stage === 3 && s.phase === "play" && s.time < 4 && !s.boss;
  }, null, { timeout: 12000 });
  const storm = await page.evaluate(() => window.__ACE.snapshot());
  expect(storm.score).toBeGreaterThan(harbor.score);
  expect(storm.lives).toBe(harbor.lives);
  expect(storm.weapon).toBe(harbor.weapon);

  await page.evaluate(() => window.__ACE.advance(11));
  const night = await page.evaluate(() => window.__ACE.snapshot());
  expect(night.enemies.some((e) => e.kind === "ace" || e.kind === "cruiser" || e.kind === "armor")).toBeTruthy();

  await page.evaluate(() => window.__ACE.advance(36));
  const zephyr = await page.evaluate(() => window.__ACE.snapshot());
  expect(zephyr.stage).toBe(3);
  expect(zephyr.boss && zephyr.boss.name).toBe("IRON ZEPHYR");
  expect(zephyr.boss.state === "fight" || zephyr.boss.state === "enter").toBeTruthy();
  expect(zephyr.boss.turrets).toHaveLength(4);
  expect(zephyr.boss.segments).toBe(6);
  expect(zephyr.boss.phase).toBe(1);

  await page.evaluate(() => {
    window.__ACE.strikeBoss(900);
  });
  await page.waitForFunction(() => window.__ACE.snapshot().phase === "clear", null, { timeout: 8000 });
  const cleared = await page.evaluate(() => window.__ACE.snapshot());
  expect(cleared.boss.state).toBe("dead");
  expect(cleared.score).toBeGreaterThan(0);
  expect(cleared.stage).toBe(3);
  expect(cleared.stageCleared).toBe(3);
  expect(cleared.high).toBeGreaterThanOrEqual(cleared.score);
  expect(await page.evaluate(() => Number(localStorage.getItem("loop-ace-44-high-score")))).toBe(cleared.high);
  await expect(page.locator("#btn-again")).toBeVisible();
  await expect(page.locator("#btn-again")).toHaveText("PLAY AGAIN");

  if (await page.locator("#btn-auto").isVisible() && await page.locator("#btn-auto").getAttribute("aria-pressed") === "true") {
    await page.locator("#btn-auto").click();
  }
  await page.locator("#btn-again").click();
  await page.waitForFunction(() => window.__ACE.snapshot().phase === "play" && window.__ACE.snapshot().time < 1.5);
  const reset = await page.evaluate(() => window.__ACE.snapshot());
  expect(reset.score).toBe(0);
  expect(reset.lives).toBe(3);
  expect(reset.stage).toBe(1);
  expect(reset.boss).toBeNull();
  expect(reset.wingmen).toBe(0);
  expect(reset.multiplier).toBe(1);
  expect(reset.loopGauge).toBe(1);
  expect(reset.bullets).toBe(0);
  expect(reset.stats.loops).toBe(0);

  if (await page.locator("#btn-auto").getAttribute("aria-pressed") === "true") {
    await page.locator("#btn-auto").click();
  }
  const crashed = await page.evaluate(async () => {
    const held = new Set();
    function setKey(code, key, on) {
      if (on && !held.has(code)) {
        held.add(code);
        window.dispatchEvent(new KeyboardEvent("keydown", { code, key, bubbles: true, cancelable: true }));
      } else if (!on && held.has(code)) {
        held.delete(code);
        window.dispatchEvent(new KeyboardEvent("keyup", { code, key, bubbles: true, cancelable: true }));
      }
    }
    const started = performance.now();
    return await new Promise((resolve) => {
      function tick() {
        const s = window.__ACE.snapshot();
        if (s.phase === "over") {
          setKey("ArrowLeft", "ArrowLeft", false);
          setKey("ArrowRight", "ArrowRight", false);
          setKey("ArrowUp", "ArrowUp", false);
          setKey("ArrowDown", "ArrowDown", false);
          resolve({ ok: true, s });
          return;
        }
        if (performance.now() - started > 22000) {
          resolve({ ok: false, s });
          return;
        }
        const p = s.player;
        const target = s.enemies.find((e) => e.kind !== "gunboat") || s.enemies[0];
        if (!target || s.time < 1.2) {
          setKey("ArrowUp", "ArrowUp", false);
          setKey("ArrowDown", "ArrowDown", false);
          setKey("ArrowLeft", "ArrowLeft", false);
          setKey("ArrowRight", "ArrowRight", false);
        } else {
          setKey("ArrowRight", "ArrowRight", target.x > p.x + 6);
          setKey("ArrowLeft", "ArrowLeft", target.x < p.x - 6);
          setKey("ArrowDown", "ArrowDown", target.y > p.y + 4);
          setKey("ArrowUp", "ArrowUp", target.y < p.y - 4);
        }
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  });
  expect(crashed.ok, JSON.stringify(crashed.s)).toBeTruthy();
  expect(crashed.s.lives).toBe(0);
  await expect(page.locator("#btn-again")).toBeVisible();
  await page.locator("#btn-again").click();
  const again = await page.evaluate(() => window.__ACE.snapshot());
  expect(again.phase).toBe("play");
  expect(again.lives).toBe(3);
  expect(again.score).toBe(0);
  expect(again.boss).toBeNull();
  expect(again.time).toBeLessThan(1.5);

  expect(errors, errors.join("\n")).toEqual([]);
});

test("charged loop starts full, blocks until recharged, and the button is centered", async ({ page }) => {
  test.setTimeout(30000);
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.goto("/");
  await page.locator("#game").focus();
  await page.waitForFunction(() => window.__ACE && window.__ACE.snapshot().phase === "title");
  expect(await page.locator("#btn-fire").count()).toBe(0);
  const version = await page.evaluate(() => window.__ACE.snapshot().version);
  expect(version).toBe("v0.9");
  expect(await page.title()).toBe("Loop Ace '44");
  expect(await page.locator('meta[name="apple-mobile-web-app-title"]').getAttribute("content")).toBe("Loop Ace '44");
  await expect(page.locator("#btn-mute")).toBeVisible();

  await page.keyboard.press("Space");
  await page.waitForFunction(() => {
    const s = window.__ACE.snapshot();
    const btn = document.getElementById("btn-loop");
    return s.phase === "play" && s.loopGauge >= 0.999 && btn.classList.contains("is-ready") && btn.textContent.includes("READY");
  });

  const stage = await page.locator("#stage").boundingBox();
  const loop = await page.locator("#btn-loop").boundingBox();
  expect(loop.width).toBeGreaterThanOrEqual(44);
  expect(loop.height).toBeGreaterThanOrEqual(44);
  expect(Math.abs((loop.x + loop.width / 2) - (stage.x + stage.width / 2))).toBeLessThan(8);
  const stageGap = (stage.y + stage.height) - (loop.y + loop.height);
  expect(stageGap).toBeGreaterThanOrEqual(8);
  expect(stageGap).toBeLessThan(40);
  expect(loop.y).toBeGreaterThan(stage.y + stage.height * 0.7);
  const spawn = await page.evaluate(() => window.__ACE.snapshot().player);
  const canvas = await page.locator("#game").boundingBox();
  const spawnY = canvas.y + (spawn.y / 960) * canvas.height;
  expect(spawnY + 28).toBeLessThan(loop.y);
  const hud = {
    x: canvas.x,
    y: canvas.y + (800 / 960) * canvas.height,
    width: canvas.width,
    height: (28 / 960) * canvas.height,
  };
  expect(hud.y + hud.height).toBeLessThan(loop.y);

  await page.screenshot({ path: "/opt/cursor/artifacts/loop-ace-v03-center-loop.png" });

  const spent = await page.evaluate(() => new Promise((resolve) => {
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyX", key: "x", bubbles: true, cancelable: true }));
    window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyX", key: "x", bubbles: true }));
    const t0 = performance.now();
    function tick() {
      const s = window.__ACE.snapshot();
      if (s.stats.loops >= 1 && s.loopGauge < 0.05) {
        requestAnimationFrame(() => {
          window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyX", key: "x", bubbles: true, cancelable: true }));
          window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyX", key: "x", bubbles: true }));
          requestAnimationFrame(() => {
            const mid = window.__ACE.snapshot();
            const btn = document.getElementById("btn-loop");
            resolve({
              loops: mid.stats.loops,
              gauge: mid.loopGauge,
              looping: mid.looping,
              charging: btn.classList.contains("is-charging"),
              ready: btn.classList.contains("is-ready"),
              text: btn.textContent,
            });
          });
        });
        return;
      }
      if (performance.now() - t0 > 2000) resolve({ fail: true, loops: s.stats.loops, gauge: s.loopGauge, phase: s.phase });
      else requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }));
  expect(spent.fail, JSON.stringify(spent)).toBeFalsy();
  expect(spent.loops).toBe(1);
  expect(spent.gauge).toBeLessThan(0.05);
  expect(spent.charging).toBe(true);
  expect(spent.ready).toBe(false);
  expect(spent.text).toMatch(/%/);

  const refill = await page.evaluate(() => new Promise((resolve) => {
    const held = new Set();
    function setKey(code, key, on) {
      if (on && !held.has(code)) {
        held.add(code);
        window.dispatchEvent(new KeyboardEvent("keydown", { code, key, bubbles: true, cancelable: true }));
      } else if (!on && held.has(code)) {
        held.delete(code);
        window.dispatchEvent(new KeyboardEvent("keyup", { code, key, bubbles: true }));
      }
    }
    setKey("ArrowRight", "ArrowRight", true);
    function waitEnd() {
      const s = window.__ACE.snapshot();
      if (s.phase !== "play") {
        setKey("ArrowRight", "ArrowRight", false);
        resolve({ fail: true, phase: s.phase, gauge: s.loopGauge });
        return;
      }
      if (s.looping) {
        if (s.loopGauge > 0.08) {
          setKey("ArrowRight", "ArrowRight", false);
          resolve({ fail: true, reason: "filled during loop", gauge: s.loopGauge });
          return;
        }
        requestAnimationFrame(waitEnd);
        return;
      }
      const atEnd = s.loopGauge;
      const t0 = performance.now();
      function tick() {
        const now = window.__ACE.snapshot();
        const btn = document.getElementById("btn-loop");
        if (now.loopGauge >= 0.999 && btn.classList.contains("is-ready") && btn.textContent.includes("READY")) {
          setKey("ArrowRight", "ArrowRight", false);
          resolve({ ms: performance.now() - t0, atEnd, gauge: now.loopGauge });
          return;
        }
        if (performance.now() - t0 > 9000 || now.phase !== "play") {
          setKey("ArrowRight", "ArrowRight", false);
          resolve({ fail: true, ms: performance.now() - t0, atEnd, gauge: now.loopGauge, phase: now.phase });
          return;
        }
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(waitEnd);
  }));
  expect(refill.fail, JSON.stringify(refill)).toBeFalsy();
  expect(refill.atEnd).toBeLessThan(0.08);
  expect(refill.ms).toBeGreaterThan(4500);
  expect(refill.ms).toBeLessThan(7800);

  const again = await page.evaluate(() => new Promise((resolve) => {
    const before = window.__ACE.snapshot().stats.loops;
    const btn = document.getElementById("btn-loop");
    btn.dispatchEvent(new PointerEvent("pointerdown", {
      bubbles: true,
      cancelable: true,
      pointerId: 9,
      pointerType: "touch",
      isPrimary: true,
      button: 0,
      buttons: 1,
    }));
    const t0 = performance.now();
    function tick() {
      const s = window.__ACE.snapshot();
      if (s.stats.loops > before && s.loopGauge < 0.08) {
        resolve({ loops: s.stats.loops, gauge: s.loopGauge, bullets: s.enemyBulletCount });
        return;
      }
      if (performance.now() - t0 > 2000) resolve({ fail: true, loops: s.stats.loops, gauge: s.loopGauge });
      else requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }));
  expect(again.fail, JSON.stringify(again)).toBeFalsy();
  expect(again.loops).toBe(2);
  expect(again.gauge).toBeLessThan(0.08);
  expect(again.bullets).toBe(0);

  const twins = await page.evaluate(() => new Promise((resolve) => {
    function wait() {
      const s = window.__ACE.snapshot();
      if (s.looping) {
        requestAnimationFrame(wait);
        return;
      }
      const before = s.stats.shots;
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyZ", key: "z", bubbles: true, cancelable: true }));
      const t0 = performance.now();
      function tick() {
        const now = window.__ACE.snapshot();
        if (performance.now() - t0 > 280) {
          window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyZ", key: "z", bubbles: true }));
          resolve({
            shots: now.stats.shots - before,
            loops: now.stats.loops,
            gauge: now.loopGauge,
            vy: now.bulletSample ? now.bulletSample.vy : 0,
          });
          return;
        }
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(wait);
  }));
  expect(twins.shots).toBeGreaterThan(2);
  expect(twins.loops).toBe(2);
  expect(twins.gauge).toBeLessThan(0.25);
  expect(twins.vy).toBeLessThan(0);

  expect(errors, errors.join("\n")).toEqual([]);
});
