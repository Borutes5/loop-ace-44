import { expect, test } from "@playwright/test";
import fs from "fs";
import path from "path";

const ARTIFACTS = "/opt/cursor/artifacts";
const SHOTS = path.resolve("screenshots");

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
        ty = Math.max(140, Math.min(900, ty));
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

  await page.keyboard.down("z");
  await page.waitForFunction(() => window.__ACE.snapshot().bullets > 0);
  await page.waitForFunction(() => window.__ACE.snapshot().charge >= 0.999, null, { timeout: 4000 });
  const charged = await page.evaluate(() => window.__ACE.snapshot().charge);
  expect(charged).toBeGreaterThanOrEqual(0.999);
  await page.keyboard.up("z");
  await page.waitForFunction(() => window.__ACE.snapshot().stats.chargeShots >= 1);
  const afterCharge = await page.evaluate(() => window.__ACE.snapshot());
  expect(afterCharge.charge).toBe(0);
  expect(afterCharge.stats.shots).toBeGreaterThan(3);
  expect(afterCharge.bulletSample.vy).toBeLessThan(0);
  expect(afterCharge.player.y).toBeGreaterThan(600);
  const worldBefore = afterCharge.world;
  await page.waitForTimeout(280);
  const scrolled = await page.evaluate(() => window.__ACE.snapshot());
  expect(scrolled.world).toBeGreaterThan(worldBefore + 8);

  const dragged = await page.evaluate(async () => {
    const canvas = document.getElementById("game");
    const rect = canvas.getBoundingClientRect();
    const before = window.__ACE.snapshot().player;
    const scaleX = canvas.width / rect.width;
    const startX = rect.left + before.x / scaleX;
    const startY = rect.top + (before.y + 55) / (canvas.height / rect.height);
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
  expect(photo.s.bullets).toBeGreaterThanOrEqual(1);
  expect(photo.s.enemies.some((e) => e.vy > 0) || photo.s.world > 0).toBeTruthy();
  writePng(photo.shot, path.join(ARTIFACTS, "loop-ace-portrait-mid.png"));
  writePng(photo.shot, path.join(ARTIFACTS, "loop-ace-v02-contrast.png"));
  writePng(photo.shot, path.join(SHOTS, "portrait-mid.png"));

  const boss = await fly(page, "boss", 80000);
  expect(boss.ok, JSON.stringify(boss.s || boss)).toBeTruthy();
  expect(boss.s.boss.state).toBe("fight");
  expect(boss.s.boss.turrets).toHaveLength(3);
  expect(boss.s.enemyBulletCount).toBeGreaterThanOrEqual(3);
  expect(boss.s.boss.y).toBeGreaterThan(60);
  expect(boss.s.boss.y).toBeLessThan(480);
  writePng(boss.shot, path.join(ARTIFACTS, "loop-ace-portrait-boss.png"));
  writePng(boss.shot, path.join(SHOTS, "portrait-boss.png"));

  await page.evaluate(() => {
    window.__ACE.strikeBoss(900);
  });
  await page.waitForFunction(() => window.__ACE.snapshot().phase === "clear", null, { timeout: 8000 });
  const cleared = await page.evaluate(() => window.__ACE.snapshot());
  expect(cleared.boss.state).toBe("dead");
  expect(cleared.score).toBeGreaterThan(0);
  await expect(page.locator("#btn-again")).toBeVisible();

  await page.locator("#btn-again").click();
  await page.waitForFunction(() => window.__ACE.snapshot().phase === "play" && window.__ACE.snapshot().time < 1.5);
  const reset = await page.evaluate(() => window.__ACE.snapshot());
  expect(reset.score).toBe(0);
  expect(reset.lives).toBe(3);
  expect(reset.boss).toBeNull();
  expect(reset.wingmen).toBe(0);
  expect(reset.multiplier).toBe(1);
  expect(reset.loopGauge).toBe(1);
  expect(reset.charge).toBe(0);
  expect(reset.bullets).toBe(0);
  expect(reset.stats.loops).toBe(0);
  expect(reset.stats.chargeShots).toBe(0);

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

test("touch auto-charge reaches ready and one CHARGE tap fires", async ({ page }) => {
  test.setTimeout(30000);
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.goto("/");
  await page.locator("#game").focus();
  await page.waitForFunction(() => window.__ACE && window.__ACE.snapshot().phase === "title");

  const metas = await page.evaluate(() => ({
    apple: document.querySelector('meta[name="apple-mobile-web-app-capable"]')?.content,
    mobile: document.querySelector('meta[name="mobile-web-app-capable"]')?.content,
    bar: document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.content,
    title: document.querySelector('meta[name="apple-mobile-web-app-title"]')?.content,
    icon: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href"),
    version: window.__ACE.snapshot().version,
  }));
  expect(metas).toEqual({
    apple: "yes",
    mobile: "yes",
    bar: "black-translucent",
    title: "LOOP ACE '44",
    icon: "apple-touch-icon.png",
    version: "v0.2",
  });

  const icon = await page.request.get("/apple-touch-icon.png");
  expect(icon.status()).toBe(200);
  expect(icon.headers()["content-type"] || "").toContain("image/png");
  const iconBytes = await icon.body();
  expect(iconBytes.readUInt32BE(16)).toBe(180);
  expect(iconBytes.readUInt32BE(20)).toBe(180);

  if (await page.locator("#btn-auto").getAttribute("aria-pressed") === "true") {
    await page.locator("#btn-auto").click();
  }
  await page.keyboard.press("Space");
  await page.waitForFunction(() => window.__ACE.snapshot().phase === "play");
  await page.waitForTimeout(450);
  const idle = await page.evaluate(() => window.__ACE.snapshot());
  expect(idle.autoFire).toBe(false);
  expect(idle.charge).toBe(0);

  const ready = await page.evaluate(() => new Promise((resolve) => {
    document.getElementById("btn-auto").dispatchEvent(new PointerEvent("pointerdown", {
      bubbles: true,
      cancelable: true,
      pointerId: 4,
      pointerType: "touch",
      isPrimary: true,
      button: 0,
      buttons: 1,
    }));
    const t0 = performance.now();
    function tick() {
      const s = window.__ACE.snapshot();
      const btn = document.getElementById("btn-fire");
      const ms = performance.now() - t0;
      if (s.charge >= 0.999 && btn.classList.contains("is-ready") && btn.textContent.includes("READY")) {
        resolve({ ms, charge: s.charge, text: btn.textContent, charging: btn.classList.contains("is-charging") });
        return;
      }
      if (ms > 5000 || s.phase !== "play") {
        resolve({ ms, charge: s.charge, text: btn.textContent, phase: s.phase, fail: true });
        return;
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }));
  expect(ready.fail, JSON.stringify(ready)).toBeFalsy();
  expect(ready.ms).toBeGreaterThan(1600);
  expect(ready.ms).toBeLessThan(3600);
  expect(ready.charging).toBe(false);

  const fired = await page.evaluate(() => new Promise((resolve) => {
    const before = window.__ACE.snapshot().stats.chargeShots;
    const btn = document.getElementById("btn-fire");
    btn.dispatchEvent(new PointerEvent("pointerdown", {
      bubbles: true,
      cancelable: true,
      pointerId: 11,
      pointerType: "touch",
      isPrimary: true,
      button: 0,
      buttons: 1,
    }));
    const t0 = performance.now();
    function tick() {
      const s = window.__ACE.snapshot();
      if (s.stats.chargeShots > before) {
        resolve({
          charge: s.charge,
          shots: s.stats.chargeShots,
          liveCharge: s.liveCharge,
          ready: document.getElementById("btn-fire").classList.contains("is-ready"),
        });
        return;
      }
      if (performance.now() - t0 > 2000) resolve({ fail: true, charge: s.charge, shots: s.stats.chargeShots });
      else requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }));
  expect(fired.fail, JSON.stringify(fired)).toBeFalsy();
  expect(fired.shots).toBe(1);
  expect(fired.charge).toBe(0);
  expect(fired.liveCharge).toBe(true);
  expect(fired.ready).toBe(false);

  const looped = await page.evaluate(() => new Promise((resolve) => {
    function waitFill() {
      const s = window.__ACE.snapshot();
      if (s.phase !== "play") {
        resolve({ fail: true, phase: s.phase });
        return;
      }
      if (s.charge >= 0.3 && s.charge < 0.8 && s.loopGauge >= 0.995 && !s.looping) {
        const before = s.charge;
        window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyX", key: "x", bubbles: true, cancelable: true }));
        window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyX", key: "x", bubbles: true }));
        const start = performance.now();
        function during() {
          const now = window.__ACE.snapshot();
          if (now.looping && performance.now() - start > 400) {
            const mid = now.charge;
            function after() {
              const done = window.__ACE.snapshot();
              if (!done.looping) {
                const base = done.charge;
                const mark = performance.now();
                function later() {
                  const end = window.__ACE.snapshot();
                  if (performance.now() - mark > 360) {
                    resolve({ before, mid, base, after: end.charge, looping: end.stats.loops });
                    return;
                  }
                  requestAnimationFrame(later);
                }
                requestAnimationFrame(later);
                return;
              }
              if (done.phase !== "play") resolve({ fail: true, phase: done.phase, before, mid });
              else requestAnimationFrame(after);
            }
            requestAnimationFrame(after);
            return;
          }
          if (!now.looping && performance.now() - start > 250) {
            resolve({ fail: true, before, charge: now.charge, loopGauge: now.loopGauge, phase: now.phase });
            return;
          }
          requestAnimationFrame(during);
        }
        requestAnimationFrame(during);
        return;
      }
      requestAnimationFrame(waitFill);
    }
    requestAnimationFrame(waitFill);
  }));
  expect(looped.fail, JSON.stringify(looped)).toBeFalsy();
  expect(looped.looping).toBeGreaterThanOrEqual(1);
  expect(looped.mid).toBeLessThan(looped.before + 0.06);
  expect(looped.after).toBeGreaterThan(looped.base + 0.05);

  const keyboard = await page.evaluate(() => new Promise((resolve) => {
    window.__ACE.playAgain();
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyZ", key: "z", bubbles: true, cancelable: true }));
    const t0 = performance.now();
    function tick() {
      const s = window.__ACE.snapshot();
      if (s.charge >= 0.999) {
        const ms = performance.now() - t0;
        window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyZ", key: "z", bubbles: true }));
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const after = window.__ACE.snapshot();
          resolve({ ms, charge: after.charge, shots: after.stats.chargeShots, auto: after.autoFire });
        }));
        return;
      }
      if (performance.now() - t0 > 4000 || s.phase !== "play") {
        resolve({ fail: true, ms: performance.now() - t0, charge: s.charge, phase: s.phase });
        return;
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }));
  expect(keyboard.fail, JSON.stringify(keyboard)).toBeFalsy();
  expect(keyboard.auto).toBe(true);
  expect(keyboard.ms).toBeGreaterThan(700);
  expect(keyboard.ms).toBeLessThan(1700);
  expect(keyboard.charge).toBeLessThan(0.08);
  expect(keyboard.shots).toBeGreaterThanOrEqual(1);

  expect(errors, errors.join("\n")).toEqual([]);
});
