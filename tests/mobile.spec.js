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
  const loopBar = canvasRect(canvas, 16, 852, 180, 18);
  const spawn = canvasRect(canvas, player.x - 28, player.y - 24, 56, 48);

  expect(hint.y).toBeGreaterThanOrEqual(hud.y + hud.height - 1);
  expect(overlaps(hint, hud)).toBeFalsy();
  expect(overlaps(pause, hud)).toBeFalsy();
  expect(overlaps(mute, hud)).toBeFalsy();
  expect(overlaps(loop, loopBar)).toBeFalsy();
  expect(overlaps(loop, spawn)).toBeFalsy();
  expect(overlaps(auto, loop)).toBeFalsy();
  expect(loop.x).toBeGreaterThan(stage.x + stage.width * 0.55);
  expect(loop.y).toBeGreaterThan(stage.y + stage.height * 0.7);
}

test.describe("iPhone 14 Pro Max 430x932 DPR 3", () => {
  test.use({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, hasTouch: true });

  test("pause, resume, hint, steering lock, DPR, and HUD layout", async ({ page }) => {
    test.setTimeout(45000);
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err)));

    await page.goto("/");
    await page.waitForFunction(() => window.__ACE && window.__ACE.snapshot().phase === "title");
    expect(await page.evaluate(() => window.__ACE.snapshot().version)).toBe("v0.7");
    await expect(page.locator("#btn-loop")).toBeHidden();
    const dpr = await page.evaluate(() => ({
      ratio: window.devicePixelRatio,
      width: document.getElementById("game").width,
      height: document.getElementById("game").height,
    }));
    expect(dpr.ratio).toBe(3);
    expect(dpr.width).toBe(1080);
    expect(dpr.height).toBe(1920);

    const canvasBox = await page.locator("#game").boundingBox();
    await page.touchscreen.tap(canvasBox.x + canvasBox.width * 0.5, canvasBox.y + canvasBox.height * 0.55);
    await page.waitForFunction(() => window.__ACE.snapshot().phase === "play");
    await expect(page.locator("#btn-pause")).toBeVisible();
    await expect(page.locator("#touch-hint")).toBeVisible();
    await expect(page.locator("#touch-hint")).toContainText("DRAG ANYWHERE TO STEER");
    await assertHudLayout(page);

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
    expect(await page.evaluate(() => window.__ACE.snapshot().version)).toBe("v0.7");
    await expect(page.locator("#game")).toBeVisible();
    await context.setOffline(false);
  });
});

test.describe("iPad Air 820x1180", () => {
  test.use({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, hasTouch: true });

  test("HUD chrome stays off the playfield and LOOP stays in the thumb zone", async ({ page }) => {
    await startPlay(page);
    await expect(page.locator("#btn-loop")).toBeVisible();
    await assertHudLayout(page);
    const canvas = await page.locator("#game").boundingBox();
    expect(canvas.height).toBeGreaterThan(1000);
    const dpr = await page.evaluate(() => document.getElementById("game").width);
    expect(dpr).toBe(1080);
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
