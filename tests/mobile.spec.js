import { expect, test } from "@playwright/test";

function overlaps(a, b) {
  return !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
}

function canvasBand(canvas, y, h) {
  return {
    x: canvas.x,
    y: canvas.y + (y / 960) * canvas.height,
    width: canvas.width,
    height: (h / 960) * canvas.height,
  };
}

function canvasRect(canvas, x, y, w, h) {
  return {
    x: canvas.x + (x / 540) * canvas.width,
    y: canvas.y + (y / 960) * canvas.height,
    width: (w / 540) * canvas.width,
    height: (h / 960) * canvas.height,
  };
}

async function startPlay(page) {
  await page.goto("/");
  await page.locator("#game").focus();
  await page.waitForFunction(() => window.__ACE && window.__ACE.snapshot().phase === "title");
  await page.keyboard.press("Space");
  await page.waitForFunction(() => window.__ACE.snapshot().phase === "play");
}

async function assertHudLayout(page) {
  const stage = await page.locator("#stage").boundingBox();
  const canvas = await page.locator("#game").boundingBox();
  const mute = await page.locator("#btn-mute").boundingBox();
  const pause = await page.locator("#btn-pause").boundingBox();
  const auto = await page.locator("#btn-auto").boundingBox();
  const loop = await page.locator("#btn-loop").boundingBox();
  const hint = await page.locator("#touch-hint").boundingBox();
  const player = await page.evaluate(() => window.__ACE.snapshot().player);

  for (const box of [mute, pause, auto, loop]) {
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }

  const hud = canvasBand(canvas, 74, 72);
  const lowerHud = canvasBand(canvas, 808, 24);
  const spawn = canvasRect(canvas, player.x - 28, player.y - 24, 56, 48);

  expect(hint.y).toBeGreaterThanOrEqual(hud.y + hud.height - 1);
  expect(overlaps(hint, hud)).toBeFalsy();
  expect(overlaps(pause, hud)).toBeFalsy();
  expect(overlaps(mute, hud)).toBeFalsy();
  expect(overlaps(loop, lowerHud)).toBeFalsy();
  expect(overlaps(loop, spawn)).toBeFalsy();
  expect(overlaps(auto, loop)).toBeFalsy();
  expect(Math.abs((loop.x + loop.width / 2) - (stage.x + stage.width / 2))).toBeLessThan(8);
  expect(loop.y).toBeGreaterThan(stage.y + stage.height * 0.7);
  expect(loop.height).toBeGreaterThanOrEqual(44);
  expect(spawn.y + spawn.height).toBeLessThan(loop.y);
}

test.describe("iPhone 14 Pro Max 430x932 DPR 3", () => {
  test.use({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, hasTouch: true });

  test("pause, resume, hint, steering lock, DPR, and HUD layout", async ({ page }) => {
    test.setTimeout(45000);
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/");
    await page.waitForFunction(() => window.__ACE && window.__ACE.snapshot().phase === "title");
    expect(await page.evaluate(() => window.__ACE.snapshot().version)).toBe("v0.9");
    await expect(page.locator("#btn-loop")).toBeHidden();
    await expect(page.locator("#stage-select")).toBeVisible();
    for (const n of [1, 2, 3]) {
      const pill = page.locator(`#stage-select button[data-stage="${n}"]`);
      await expect(pill).toBeVisible();
      const box = await pill.boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    await page.screenshot({ path: "/opt/cursor/artifacts/loop-ace-v09-iphone-title.png" });
    const dpr = await page.evaluate(() => ({
      ratio: window.devicePixelRatio,
      width: document.getElementById("game").width,
      height: document.getElementById("game").height,
    }));
    expect(dpr.ratio).toBe(3);
    expect(dpr.width).toBe(1080);
    expect(dpr.height).toBe(1920);
    const overflow = await page.evaluate(() => ({
      doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      body: document.body.scrollWidth - document.body.clientWidth,
    }));
    expect(overflow.doc).toBeLessThanOrEqual(0);
    expect(overflow.body).toBeLessThanOrEqual(0);

    const canvasBox = await page.locator("#game").boundingBox();
    await page.touchscreen.tap(canvasBox.x + canvasBox.width * 0.5, canvasBox.y + canvasBox.height * 0.55);
    await page.waitForFunction(() => window.__ACE.snapshot().phase === "play");
    await expect(page.locator("#btn-pause")).toBeVisible();
    await expect(page.locator("#touch-hint")).toBeVisible();
    await expect(page.locator("#touch-hint")).toContainText("DRAG ANYWHERE TO STEER");
    await assertHudLayout(page);
    await page.screenshot({ path: "/opt/cursor/artifacts/loop-ace-v08-iphone-play.png" });

    const steered = await page.evaluate(async () => {
      const canvas = document.getElementById("game");
      const rect = canvas.getBoundingClientRect();
      const before = window.__ACE.snapshot().player;
      const startX = rect.left + (before.x / 540) * rect.width;
      const startY = rect.top + ((before.y + 55) / 960) * rect.height;
      const point = (type, id, x, y) => {
        canvas.dispatchEvent(new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: id,
          pointerType: "touch",
          clientX: x,
          clientY: y,
          isPrimary: id === 1,
          button: 0,
          buttons: type === "pointerup" ? 0 : 1,
        }));
      };
      point("pointerdown", 1, startX, startY);
      point("pointermove", 1, startX + 28, startY);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const mid = window.__ACE.snapshot().player;
      point("pointerdown", 2, startX + 120, startY);
      point("pointermove", 2, startX + 140, startY);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const after = window.__ACE.snapshot().player;
      point("pointerup", 2, startX + 140, startY);
      point("pointerup", 1, startX + 28, startY);
      return { dx: mid.x - before.x, stolen: Math.abs(after.x - mid.x) };
    });
    expect(steered.dx).toBeGreaterThan(12);
    expect(steered.stolen).toBeLessThan(8);
    await expect(page.locator("#touch-hint")).toBeHidden();

    const relative = await page.evaluate(async () => {
      const canvas = document.getElementById("game");
      const rect = canvas.getBoundingClientRect();
      const before = window.__ACE.snapshot().player;
      const tapX = rect.left + rect.width * 0.16;
      const tapY = rect.top + rect.height * 0.30;
      const point = (type, x, y) => {
        canvas.dispatchEvent(new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 4,
          pointerType: "touch",
          clientX: x,
          clientY: y,
          isPrimary: true,
          button: 0,
          buttons: type === "pointerup" ? 0 : 1,
        }));
      };
      point("pointerdown", tapX, tapY);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const tapped = window.__ACE.snapshot().player;
      point("pointermove", tapX + 42, tapY + 18);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const dragged = window.__ACE.snapshot().player;
      point("pointerup", tapX + 42, tapY + 18);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      point("pointerdown", tapX + 90, tapY + 40);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const retap = window.__ACE.snapshot().player;
      point("pointerup", tapX + 90, tapY + 40);
      return {
        tapDx: tapped.x - before.x,
        tapDy: tapped.y - before.y,
        dragDx: dragged.x - tapped.x,
        dragDy: dragged.y - tapped.y,
        retapDx: retap.x - dragged.x,
        retapDy: retap.y - dragged.y,
        expectDx: 42 * (540 / rect.width),
        expectDy: 18 * (960 / rect.height),
      };
    });
    expect(Math.abs(relative.tapDx)).toBeLessThan(1.5);
    expect(Math.abs(relative.tapDy)).toBeLessThan(1.5);
    expect(relative.dragDx).toBeGreaterThan(relative.expectDx * 0.7);
    expect(relative.dragDy).toBeGreaterThan(relative.expectDy * 0.7);
    expect(Math.abs(relative.retapDx)).toBeLessThan(1.5);
    expect(Math.abs(relative.retapDy)).toBeLessThan(1.5);

    const loopTap = await page.evaluate(async () => {
      const canvas = document.getElementById("game");
      const rect = canvas.getBoundingClientRect();
      const loop = document.getElementById("btn-loop").getBoundingClientRect();
      const before = window.__ACE.snapshot().player;
      const startX = rect.left + rect.width * 0.28;
      const startY = rect.top + rect.height * 0.42;
      const point = (type, x, y) => {
        canvas.dispatchEvent(new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 5,
          pointerType: "touch",
          clientX: x,
          clientY: y,
          isPrimary: true,
          button: 0,
          buttons: type === "pointerup" ? 0 : 1,
        }));
      };
      point("pointerdown", startX, startY);
      point("pointermove", startX + 24, startY);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const steered = window.__ACE.snapshot().player;
      document.getElementById("btn-loop").dispatchEvent(new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        pointerId: 6,
        pointerType: "touch",
        clientX: loop.left + loop.width / 2,
        clientY: loop.top + loop.height / 2,
        isPrimary: false,
        button: 0,
        buttons: 1,
      }));
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const afterLoop = window.__ACE.snapshot();
      const waitUntil = performance.now() + 2000;
      while (window.__ACE.snapshot().looping && performance.now() < waitUntil) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      const afterRoll = window.__ACE.snapshot().player;
      point("pointermove", startX + 48, startY);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const afterDrag = window.__ACE.snapshot().player;
      point("pointerup", startX + 48, startY);
      return {
        steerDx: steered.x - before.x,
        jumpDx: afterLoop.player.x - steered.x,
        jumpDy: afterLoop.player.y - steered.y,
        continueDx: afterDrag.x - afterRoll.x,
        loops: afterLoop.stats.loops,
        looping: afterLoop.looping,
      };
    });
    expect(loopTap.steerDx).toBeGreaterThan(8);
    expect(Math.abs(loopTap.jumpDx)).toBeLessThan(2);
    expect(Math.abs(loopTap.jumpDy)).toBeLessThan(2);
    expect(loopTap.continueDx).toBeGreaterThan(8);
    expect(loopTap.loops).toBeGreaterThanOrEqual(1);
    expect(loopTap.looping).toBeTruthy();

    await page.locator("#btn-pause").click();
    await page.waitForFunction(() => window.__ACE.snapshot().paused === true);
    await expect(page.locator("#pause-ui")).toBeVisible();
    await expect(page.locator("#pause-ui")).toContainText("TAP RESUME");
    const frozen = await page.evaluate(() => window.__ACE.snapshot().time);
    await page.waitForTimeout(280);
    const still = await page.evaluate(() => window.__ACE.snapshot());
    expect(still.paused).toBe(true);
    expect(still.time).toBe(frozen);

    await page.locator("#btn-resume").click();
    await page.waitForFunction(() => window.__ACE.snapshot().paused === false);
    await page.waitForTimeout(220);
    const resumed = await page.evaluate(() => window.__ACE.snapshot());
    expect(resumed.paused).toBe(false);
    expect(resumed.time).toBeGreaterThan(frozen + 0.1);

    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.waitForFunction(() => window.__ACE.snapshot().paused === true);
    await page.locator("#btn-resume").tap();
    await page.waitForFunction(() => window.__ACE.snapshot().paused === false);
    await page.waitForTimeout(180);
    const afterBg = await page.evaluate(() => window.__ACE.snapshot());
    expect(afterBg.paused).toBe(false);
    expect(afterBg.time).toBeGreaterThan(resumed.time);

    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("mute persists and the shell reloads offline", async ({ page, context }) => {
    test.setTimeout(45000);
    await page.goto("/");
    await page.waitForFunction(() => window.__ACE && window.__ACE.snapshot().phase === "title");
    await page.locator("#btn-mute").click();
    await expect(page.locator("#btn-mute")).toHaveText("MUTED");
    await page.reload();
    await page.waitForFunction(() => window.__ACE && window.__ACE.snapshot().phase === "title");
    await expect(page.locator("#btn-mute")).toHaveText("MUTED");
    expect(await page.evaluate(() => localStorage.getItem("loop-ace-44-muted"))).toBe("1");

    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(() => window.__ACE && window.__ACE.snapshot().phase === "title");
    expect(await page.evaluate(() => window.__ACE.snapshot().version)).toBe("v0.9");
    await expect(page.locator("#game")).toBeVisible();
    const title = await page.evaluate(() => document.title);
    expect(title).toBe("Loop Ace '44");
    await context.setOffline(false);
  });
});

test.describe("iPad Air 820x1180", () => {
  test.use({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, hasTouch: true });

  test("HUD chrome stays off the playfield and LOOP stays centered", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    await startPlay(page);
    await expect(page.locator("#btn-loop")).toBeVisible();
    await assertHudLayout(page);
    const canvas = await page.locator("#game").boundingBox();
    expect(canvas.height).toBeGreaterThan(1000);
    const dpr = await page.evaluate(() => document.getElementById("game").width);
    expect(dpr).toBe(1080);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors, errors.join("\n")).toEqual([]);
    await page.screenshot({ path: "/opt/cursor/artifacts/loop-ace-v09-ipad-play.png" });
  });
});

test.describe("Stage 3 Stormfront on iPhone", () => {
  test.use({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, hasTouch: true });

  test("Stage Select jumps to Stage 3, boss HP bar, and Victory overlay", async ({ page }) => {
    test.setTimeout(60000);
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/");
    await page.waitForFunction(() => window.__ACE && window.__ACE.snapshot().phase === "title");
    await page.locator('#stage-select button[data-stage="3"]').tap();
    await page.waitForFunction(() => {
      const s = window.__ACE.snapshot();
      return s.phase === "play" && s.stage === 3;
    });
    await expect(page.locator("#stage-select")).toBeHidden();
    await expect(page.locator("#btn-loop")).toBeVisible();
    await assertHudLayout(page);

    const relative = await page.evaluate(async () => {
      const canvas = document.getElementById("game");
      const rect = canvas.getBoundingClientRect();
      const before = window.__ACE.snapshot().player;
      const tapX = rect.left + rect.width * 0.18;
      const tapY = rect.top + rect.height * 0.28;
      const point = (type, x, y) => {
        canvas.dispatchEvent(new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 11,
          pointerType: "touch",
          clientX: x,
          clientY: y,
          isPrimary: true,
          button: 0,
          buttons: type === "pointerup" ? 0 : 1,
        }));
      };
      point("pointerdown", tapX, tapY);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const tapped = window.__ACE.snapshot().player;
      point("pointerup", tapX, tapY);
      return { dx: tapped.x - before.x, dy: tapped.y - before.y };
    });
    expect(Math.abs(relative.dx)).toBeLessThan(1.5);
    expect(Math.abs(relative.dy)).toBeLessThan(1.5);

    await page.evaluate(() => window.__ACE.advance(11));
    const fleet = await page.evaluate(() => window.__ACE.snapshot());
    expect(fleet.enemies.some((e) => e.kind === "cruiser" || e.kind === "ace" || e.kind === "armor")).toBeTruthy();
    await page.screenshot({ path: "/opt/cursor/artifacts/loop-ace-v09-iphone-stage3-play.png" });

    await page.evaluate(() => window.__ACE.advance(33));
    await page.waitForFunction(() => {
      const s = window.__ACE.snapshot();
      return s.boss && s.boss.name === "IRON ZEPHYR" && (s.boss.state === "fight" || s.boss.state === "enter");
    });
    const boss = await page.evaluate(() => window.__ACE.snapshot());
    expect(boss.boss.segments).toBe(6);
    expect(boss.boss.turrets).toHaveLength(4);
    await page.screenshot({ path: "/opt/cursor/artifacts/loop-ace-v09-iphone-stage3-boss.png" });

    await page.evaluate(() => window.__ACE.strikeBoss(9000));
    await page.waitForFunction(() => window.__ACE.snapshot().phase === "clear", null, { timeout: 8000 });
    const clear = await page.evaluate(() => window.__ACE.snapshot());
    expect(clear.stageCleared).toBe(3);
    expect(clear.high).toBeGreaterThanOrEqual(clear.score);
    await expect(page.locator("#btn-again")).toBeVisible();
    await expect(page.locator("#btn-again")).toHaveText("PLAY AGAIN");
    const again = await page.locator("#btn-again").boundingBox();
    expect(again.height).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: "/opt/cursor/artifacts/loop-ace-v09-iphone-victory.png" });
    expect(errors, errors.join("\n")).toEqual([]);
  });
});

test("narrow landscape asks to rotate back to portrait", async ({ page }) => {
  await page.setViewportSize({ width: 932, height: 430 });
  await page.goto("/");
  await expect(page.locator("#rotate-prompt")).toBeVisible();
  await expect(page.locator("#rotate-prompt")).toContainText("ROTATE TO PORTRAIT");
  await page.setViewportSize({ width: 430, height: 932 });
  await page.locator("#game").focus();
  await page.keyboard.press("Space");
  await page.waitForFunction(() => window.__ACE.snapshot().phase === "play");
  await page.setViewportSize({ width: 932, height: 430 });
  await expect(page.locator("#rotate-prompt")).toBeVisible();
  await page.waitForFunction(() => window.__ACE.snapshot().paused === true);
});
