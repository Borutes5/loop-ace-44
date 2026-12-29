import { BOSS_SX, BOSS_SY, H, W, VERSION, bossPoint } from "./config.js";

const PAL = {
  player: { body: "#9ec4d6", dark: "#243848", light: "#e7f6ff", accent: "#e25b2a" },
  wing: { body: "#f2d15a", dark: "#8a5a12", light: "#fff4c4", accent: "#fff" },
  scout: { body: "#c6db62", dark: "#24300e", light: "#f4ffc8", accent: "#1b2414" },
  red: { body: "#ff4d45", dark: "#4a0c10", light: "#ffe6e0", accent: "#2a0608" },
  bomber: { body: "#b7cce0", dark: "#1a222a", light: "#f7fbff", accent: "#101418" },
};

let oceanGrad = null;
let oceanStage = 0;

function font(ctx, size) {
  ctx.font = `700 ${size}px "Courier New", Courier, monospace`;
  ctx.textBaseline = "top";
}

function label(ctx, text, x, y, size, fill, align = "left") {
  font(ctx, size);
  ctx.textAlign = align;
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(4, size / 5);
  ctx.strokeStyle = "rgba(0,0,0,0.78)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function blob(ctx, pts, x, y, scale) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const px = x + pts[i][0] * scale;
    const py = y + pts[i][1] * scale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function rim(ctx, flash, light = "#f4fbff") {
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;
  ctx.strokeStyle = flash ? "#ffffff" : "#070d12";
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.strokeStyle = flash ? "#ffffff" : light;
  ctx.lineWidth = 1.25;
  ctx.stroke();
}

function bankFrame(bank) {
  if (bank >= 0.62) return 2;
  if (bank >= 0.22) return 1;
  if (bank <= -0.62) return -2;
  if (bank <= -0.22) return -1;
  return 0;
}

function drawProp(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = "rgba(236,244,248,0.95)";
  ctx.fillRect(-9, -1.15, 18, 2.3);
  ctx.rotate(Math.PI / 2);
  ctx.fillRect(-9, -1.15, 18, 2.3);
  ctx.restore();
  ctx.fillStyle = "#1b2830";
  ctx.beginPath();
  ctx.arc(x, y, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

function drawTwinBoom(ctx, frame, prop, pal, flash) {
  const lift = frame * 3.2;
  const upperY = -14 - lift;
  const lowerY = 14 + lift * 0.15;
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath();
  ctx.ellipse(2, 16, 24, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = flash ? "#ffffff" : pal.dark;
  roundRect(ctx, -34, -15, 8, 30, 2);
  ctx.fill();

  ctx.fillStyle = flash ? "#ffffff" : pal.body;
  ctx.strokeStyle = flash ? "#ffffff" : "#061018";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-8, upperY - 7);
  ctx.lineTo(18, upperY + 1);
  ctx.lineTo(12, -3);
  ctx.lineTo(12, 3);
  ctx.lineTo(18, lowerY - 1);
  ctx.lineTo(-8, lowerY + 7);
  ctx.lineTo(-16, 7);
  ctx.lineTo(-16, -7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = flash ? "#ffffff" : pal.dark;
  ctx.fillRect(-4, -2, 14, 4);

  for (const y of [upperY, lowerY]) {
    ctx.fillStyle = flash ? "#ffffff" : pal.body;
    roundRect(ctx, -30, y - 3.4, 46, 6.8, 2.4);
    ctx.fill();
    ctx.fillStyle = flash ? "#ffffff" : pal.dark;
    ctx.beginPath();
    ctx.moveTo(-28, y);
    ctx.lineTo(-42, y + (y < 0 ? -9 : 9));
    ctx.lineTo(-24, y + (y < 0 ? -2 : 2));
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = flash ? "#fff1d2" : "#ffb15a";
    ctx.fillRect(-32, y - 1.2, 4, 2.4);
  }

  ctx.fillStyle = flash ? "#ffffff" : pal.light;
  roundRect(ctx, -14, -5, 38, 10, 4);
  ctx.fill();
  ctx.fillStyle = pal.accent;
  ctx.fillRect(18, -1.7, 8, 3.4);

  ctx.fillStyle = "#102838";
  ctx.beginPath();
  ctx.ellipse(8, 0, 6.2, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(198, 238, 255, 0.95)";
  ctx.beginPath();
  ctx.ellipse(10, -0.8, 2.4, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = flash ? "#ffffff" : "rgba(255,255,255,0.45)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-6, -3);
  ctx.lineTo(16, -1);
  ctx.moveTo(-6, 3);
  ctx.lineTo(16, 1);
  ctx.stroke();
  ctx.fillStyle = flash ? "#ffffff" : "rgba(255, 186, 90, 0.95)";
  ctx.fillRect(15, upperY - 1.4, 7, 2.6);
  ctx.fillRect(15, lowerY - 1.4, 7, 2.6);
  drawProp(ctx, 16, upperY, prop, pal);
  drawProp(ctx, 16, lowerY, prop + 0.6, pal);
}

function drawScout(ctx, prop, pal, flash) {
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.beginPath();
  ctx.ellipse(2, 15, 16, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-2, 0);
  ctx.lineTo(8, -15);
  ctx.lineTo(14, -12);
  ctx.lineTo(6, 0);
  ctx.lineTo(14, 12);
  ctx.lineTo(8, 15);
  ctx.closePath();
  ctx.fillStyle = flash ? "#ffffff" : pal.body;
  ctx.fill();
  rim(ctx, flash, pal.light);
  ctx.fillStyle = flash ? "#ffffff" : pal.light;
  ctx.beginPath();
  ctx.moveTo(4, -1);
  ctx.lineTo(10, -11);
  ctx.lineTo(13, -9);
  ctx.lineTo(7, 0);
  ctx.closePath();
  ctx.fill();
  roundRect(ctx, -16, -3.2, 30, 6.4, 2.5);
  ctx.fillStyle = flash ? "#ffffff" : pal.body;
  ctx.fill();
  rim(ctx, flash, pal.light);
  ctx.fillStyle = flash ? "#ffffff" : pal.light;
  ctx.fillRect(4, -2.2, 8, 4.4);
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(20, -6);
  ctx.lineTo(20, 6);
  ctx.closePath();
  ctx.fillStyle = flash ? "#ffffff" : pal.dark;
  ctx.fill();
  rim(ctx, flash, pal.light);
  ctx.fillStyle = flash ? "#ffffff" : "#102838";
  ctx.beginPath();
  ctx.ellipse(-2, 0, 3.4, 2.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = pal.light;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = pal.light;
  ctx.beginPath();
  ctx.ellipse(-1, -0.4, 1.3, 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  drawProp(ctx, -16, 0, prop);
}

function drawBomber(ctx, prop, flash) {
  ctx.fillStyle = "rgba(0,0,0,0.52)";
  ctx.beginPath();
  ctx.ellipse(1, 20, 26, 6.2, 0, 0, Math.PI * 2);
  ctx.fill();
  const pal = PAL.bomber;
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(10, -22);
  ctx.lineTo(22, -18);
  ctx.lineTo(8, -4);
  ctx.lineTo(8, 4);
  ctx.lineTo(22, 18);
  ctx.lineTo(10, 22);
  ctx.closePath();
  ctx.fillStyle = flash ? "#ffffff" : pal.body;
  ctx.fill();
  rim(ctx, flash, pal.light);
  ctx.fillStyle = flash ? "#ffffff" : pal.light;
  ctx.beginPath();
  ctx.moveTo(2, -2);
  ctx.lineTo(12, -16);
  ctx.lineTo(18, -14);
  ctx.lineTo(8, -3);
  ctx.closePath();
  ctx.fill();
  roundRect(ctx, -20, -5, 40, 10, 4);
  ctx.fillStyle = flash ? "#ffffff" : pal.body;
  ctx.fill();
  rim(ctx, flash, pal.light);
  ctx.fillStyle = flash ? "#ffffff" : pal.light;
  ctx.fillRect(6, -3.2, 12, 6.4);
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(28, -8);
  ctx.lineTo(28, 8);
  ctx.closePath();
  ctx.fillStyle = flash ? "#ffffff" : pal.dark;
  ctx.fill();
  rim(ctx, flash, pal.light);
  for (const y of [-12, 12]) {
    roundRect(ctx, -8, y - 3, 16, 6, 2);
    ctx.fillStyle = flash ? "#ffffff" : "#7e92a2";
    ctx.fill();
    rim(ctx, flash, pal.light);
    drawProp(ctx, -10, y, prop + y);
  }
  ctx.fillStyle = "#102838";
  ctx.beginPath();
  ctx.ellipse(-4, 0, 4.4, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = pal.light;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.fillStyle = "#f7fbff";
  ctx.beginPath();
  ctx.ellipse(-3, -0.5, 1.6, 1, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawGunboat(ctx, turret, flash, t) {
  ctx.strokeStyle = "rgba(150, 176, 172, 0.22)";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(24, -7);
  ctx.quadraticCurveTo(48, -2 + Math.sin(t * 6) * 2, 78, -6);
  ctx.moveTo(24, 7);
  ctx.quadraticCurveTo(52, 3, 84, 9);
  ctx.stroke();
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.beginPath();
  ctx.ellipse(0, 16, 28, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-40, 0);
  ctx.lineTo(-24, -13);
  ctx.lineTo(30, -11);
  ctx.lineTo(40, 0);
  ctx.lineTo(30, 11);
  ctx.lineTo(-24, 13);
  ctx.closePath();
  ctx.fillStyle = flash ? "#ffffff" : "#7ea48a";
  ctx.fill();
  rim(ctx, flash, "#e9fff2");
  roundRect(ctx, -10, -7, 24, 14, 2);
  ctx.fillStyle = flash ? "#ffffff" : "#d7f6e4";
  ctx.fill();
  rim(ctx, flash, "#f4fff8");
  ctx.fillStyle = flash ? "#ffffff" : "#fffef6";
  ctx.fillRect(-6, -2.2, 14, 4.4);
  ctx.save();
  ctx.translate(-4, 0);
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(1, 5, 9, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#070d10";
  ctx.beginPath();
  ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? "#ffffff" : "#d5e8de";
  ctx.beginPath();
  ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#f4fff8";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.rotate(turret);
  ctx.fillStyle = "#071014";
  ctx.fillRect(0, -2.4, 18, 4.8);
  ctx.fillStyle = "#f7fffb";
  ctx.fillRect(1, -1.5, 16, 3);
  ctx.restore();
}

function drawBoss(ctx, boss, anim) {
  const exposed = boss.turrets.every((t) => !t.alive);
  ctx.save();
  ctx.translate(boss.x, boss.y);
  ctx.rotate(-Math.PI / 2);
  ctx.scale(BOSS_SX, BOSS_SY);
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.beginPath();
  ctx.ellipse(14, 28, 86, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-108, 0);
  ctx.lineTo(-46, -24);
  ctx.lineTo(8, -82);
  ctx.lineTo(86, -64);
  ctx.lineTo(40, -20);
  ctx.lineTo(104, -14);
  ctx.lineTo(104, 14);
  ctx.lineTo(40, 20);
  ctx.lineTo(86, 64);
  ctx.lineTo(8, 82);
  ctx.lineTo(-46, 24);
  ctx.closePath();
  ctx.fillStyle = "#73889a";
  ctx.fill();
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#070b10";
  ctx.lineWidth = 4.2;
  ctx.stroke();
  ctx.strokeStyle = "#e7f4fc";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.strokeStyle = "rgba(232, 244, 252, 0.7)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-70, 0);
  ctx.lineTo(90, 0);
  ctx.moveTo(-10, -40);
  ctx.lineTo(50, -10);
  ctx.moveTo(-10, 40);
  ctx.lineTo(50, 10);
  ctx.stroke();
  ctx.fillStyle = "rgba(244, 252, 255, 0.85)";
  ctx.beginPath();
  ctx.moveTo(20, -8);
  ctx.lineTo(70, -16);
  ctx.lineTo(78, -8);
  ctx.lineTo(28, -2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#070b10";
  ctx.beginPath();
  ctx.arc(12, 0, exposed ? 19 : 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = exposed ? "#ffb15a" : "#9af6ff";
  ctx.beginPath();
  ctx.arc(12, 0, exposed ? 15 + Math.sin(anim * 10) * 1.5 : 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#fffef8";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = exposed ? "#fff6e4" : "#ffffff";
  ctx.beginPath();
  ctx.arc(12, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  if (boss.coreFlash > 0) {
    ctx.globalAlpha = Math.min(1, boss.coreFlash * 10);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(12, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (boss.telegraph > 0) {
    const u = 1 - boss.telegraph / 0.62;
    ctx.strokeStyle = `rgba(255, 210, 140, ${0.35 + u * 0.6})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(12, 0, 16 + u * 18, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(8, 18, 26, 0.55)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-60, -18);
  ctx.lineTo(70, -8);
  ctx.moveTo(-60, 18);
  ctx.lineTo(70, 8);
  ctx.moveTo(-20, -55);
  ctx.lineTo(30, -16);
  ctx.moveTo(-20, 55);
  ctx.lineTo(30, 16);
  ctx.stroke();
  ctx.fillStyle = "#102028";
  for (let i = 0; i < 7; i++) ctx.fillRect(-36 + i * 14, -1.2, 2.2, 2.2);
  const glow = 0.55 + Math.sin(anim * 14) * 0.35;
  ctx.fillStyle = `rgba(255, ${120 + glow * 80}, 50, ${0.75 + glow * 0.2})`;
  ctx.beginPath();
  ctx.ellipse(84, -36, 9, 4.2, 0, 0, Math.PI * 2);
  ctx.ellipse(84, 36, 9, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  const ratio = boss.coreHp / boss.coreMax;
  if (ratio < 0.5) {
    ctx.strokeStyle = ratio < 0.25 ? "rgba(40, 16, 10, 0.95)" : "rgba(50, 28, 18, 0.75)";
    ctx.lineWidth = ratio < 0.25 ? 2 : 1.3;
    ctx.beginPath();
    ctx.moveTo(-30, -40);
    ctx.lineTo(10, -8);
    ctx.moveTo(20, -60);
    ctx.lineTo(50, -16);
    ctx.moveTo(-10, 36);
    ctx.lineTo(24, 8);
    ctx.stroke();
  }
  ctx.restore();

  for (const t of boss.turrets) {
    const at = bossPoint(boss.x, boss.y, t.ox, t.oy);
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.beginPath();
    ctx.ellipse(2, 7, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!t.alive) {
      ctx.fillStyle = "#07090c";
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffb0a4";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, -6);
      ctx.lineTo(6, 6);
      ctx.moveTo(6, -6);
      ctx.lineTo(-6, 6);
      ctx.stroke();
    } else {
      const hot = boss.telegraph > 0 && Math.sin(anim * 40) > 0;
      ctx.fillStyle = "#070b10";
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hot ? "#fff2c8" : "#d5e2ec";
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.rotate(t.aim);
      ctx.fillStyle = "#070b10";
      ctx.fillRect(2, -2.6, 18, 5.2);
      ctx.fillStyle = hot ? "#ffe0b8" : "#f7fbff";
      ctx.fillRect(3, -1.6, 16, 3.2);
      if (t.flash > 0) {
        ctx.rotate(-t.aim);
        ctx.globalAlpha = Math.min(1, t.flash * 10);
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }
}

function drawMedal(ctx, m) {
  const pulse = 1 + Math.sin(m.spin * 2.4) * 0.07;
  const w = Math.max(2.4, Math.abs(Math.cos(m.spin)) * 8);
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = "rgba(255, 220, 90, 0.28)";
  ctx.beginPath();
  ctx.ellipse(0, 0, w + 12, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 236, 150, 0.55)";
  ctx.beginPath();
  ctx.ellipse(0, 0, w + 7, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.beginPath();
  ctx.ellipse(1.2, 9, w + 1.4, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2a1a04";
  ctx.beginPath();
  ctx.ellipse(0, 0, w + 3, 9.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffd24a";
  ctx.beginPath();
  ctx.ellipse(0, 0, w + 1.3, 7.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff4b4";
  ctx.beginPath();
  ctx.ellipse(0, 0, Math.max(1.2, w - 0.4), 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fffef6";
  ctx.fillRect(-1.2, -3.2, 2.4, 6.4);
  ctx.restore();
}

function drawPickup(ctx, w, anim) {
  const spread = w.kind === "S";
  const pulse = 1 + Math.sin(anim * (spread ? 9 : 7)) * 0.11;
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(1, 14, 12, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = spread ? "rgba(80, 190, 255, 0.38)" : "rgba(170, 245, 255, 0.32)";
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = spread ? "rgba(120, 210, 255, 0.95)" : "rgba(236, 255, 255, 0.92)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = spread ? "#062033" : "#07141c";
  ctx.strokeStyle = spread ? "#041018" : "#05080c";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = spread ? "#7ad7ff" : "#f4feff";
  ctx.lineWidth = spread ? 2.4 : 2;
  ctx.stroke();
  label(ctx, spread ? "S" : "W", -7, -8, 16, spread ? "#d7f4ff" : "#ffffff");
  ctx.restore();
}

function drawBulletP(ctx, b) {
  if (b.kind !== "charge") {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(Math.atan2(b.vx, -b.vy));
    const wide = b.dmg > 1;
    ctx.fillStyle = "rgba(255, 214, 60, 0.55)";
    ctx.fillRect(wide ? -3.2 : -2.2, 0, wide ? 6.4 : 4.4, 14);
    ctx.fillStyle = "#fff6c2";
    ctx.fillRect(-1.2, 1, 2.4, 7);
    ctx.restore();
    return;
  }
  const vertical = Math.abs(b.vy) >= Math.abs(b.vx);
  if (b.kind === "charge") {
    const len = b.len || 48;
    if (vertical) {
      const dir = b.vy < 0 ? 1 : -1;
      ctx.fillStyle = "rgba(126, 240, 255, 0.35)";
      ctx.fillRect(b.x - b.r, Math.min(b.y, b.y + len * dir), b.r * 2, len);
      ctx.fillStyle = "#f4ffff";
      ctx.fillRect(b.x - 3, Math.min(b.y, b.y + (len - 8) * dir), 6, len - 8);
      ctx.fillStyle = "#fff";
      ctx.fillRect(b.x - 2, b.y - 2, 4, 8);
      return;
    }
    ctx.fillStyle = "rgba(126, 240, 255, 0.35)";
    ctx.fillRect(b.x - len, b.y - b.r, len, b.r * 2);
    ctx.fillStyle = "#f4ffff";
    ctx.fillRect(b.x - len + 6, b.y - 3, len - 8, 6);
    ctx.fillStyle = "#fff";
    ctx.fillRect(b.x - 6, b.y - 2, 8, 4);
    return;
  }
  if (vertical) {
    ctx.fillStyle = "rgba(255, 214, 60, 0.55)";
    ctx.fillRect(b.x - 3.5, b.y, 7, 16);
    ctx.fillStyle = "#ffe14a";
    ctx.fillRect(b.x - 2, b.y + 2, 4, 12);
    ctx.fillStyle = "#fffef2";
    ctx.fillRect(b.x - 1, b.y + 3, 2, 6);
    return;
  }
  ctx.fillStyle = "rgba(255, 214, 60, 0.55)";
  ctx.fillRect(b.x - 16, b.y - 3.5, 20, 7);
  ctx.fillStyle = "#ffe14a";
  ctx.fillRect(b.x - 12, b.y - 2, 14, 4);
  ctx.fillStyle = "#fffef2";
  ctx.fillRect(b.x - 4, b.y - 1, 6, 2);
}

function drawBulletE(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.fillStyle = "rgba(255, 70, 40, 0.38)";
  ctx.beginPath();
  ctx.arc(0, 0, b.r + 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#140604";
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(8, 0);
  ctx.lineTo(0, 9);
  ctx.lineTo(-8, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ff3b24";
  ctx.beginPath();
  ctx.moveTo(0, -6.2);
  ctx.lineTo(5.5, 0);
  ctx.lineTo(0, 6.2);
  ctx.lineTo(-5.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#fff6c4";
  ctx.beginPath();
  ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(0, 0, 1.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawExplosion(ctx, ex) {
  const p = ex.t / ex.life;
  const rad = ex.size * (0.28 + p * 1.15);
  ctx.save();
  ctx.globalAlpha = (1 - p) * 0.45;
  ctx.fillStyle = ex.heavy ? "rgba(70, 66, 62, 0.9)" : "rgba(90, 70, 60, 0.55)";
  ctx.beginPath();
  ctx.arc(ex.x, ex.y + 3, rad * 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1 - p;
  ctx.strokeStyle = p < 0.35 ? "#fff6d4" : "#ffb03a";
  ctx.lineWidth = ex.heavy ? 3.2 : 2;
  ctx.beginPath();
  ctx.arc(ex.x, ex.y, rad * 1.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = p < 0.18 ? "#fffef6" : p < 0.5 ? "#ffb03a" : "#e23a24";
  ctx.beginPath();
  ctx.arc(ex.x, ex.y, Math.max(2, rad * 0.42), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawOcean(ctx, state) {
  const stage = state.stage || 1;
  if (!oceanGrad || oceanStage !== stage) {
    oceanStage = stage;
    oceanGrad = ctx.createLinearGradient(0, 0, 0, H);
    if (stage === 3) {
      oceanGrad.addColorStop(0, "#12081c");
      oceanGrad.addColorStop(0.38, "#1a1430");
      oceanGrad.addColorStop(0.72, "#0c1424");
      oceanGrad.addColorStop(1, "#070b14");
    } else if (stage === 2) {
      oceanGrad.addColorStop(0, "#2a1848");
      oceanGrad.addColorStop(0.42, "#3a2460");
      oceanGrad.addColorStop(1, "#1a2438");
    } else {
      oceanGrad.addColorStop(0, "#031820");
      oceanGrad.addColorStop(0.5, "#052a38");
      oceanGrad.addColorStop(1, "#021218");
    }
  }
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(-8, -8, W + 16, H + 16);

  const t = state.world;
  const gx = ((W * 0.78 - t * 0.05) % (W + 500) + (W + 500)) % (W + 500) - 200;
  const sun = ctx.createRadialGradient(gx, stage === 2 ? 120 : 70, 8, gx, stage === 2 ? 180 : 110, 240);
  sun.addColorStop(0, stage === 3 ? "rgba(170, 190, 255, 0.16)" : stage === 2 ? "rgba(255, 168, 70, 0.34)" : "rgba(210, 180, 130, 0.12)");
  sun.addColorStop(1, "rgba(255, 168, 70, 0)");
  ctx.fillStyle = sun;
  ctx.fillRect(gx - 240, 0, 480, 340);

  ctx.fillStyle = "rgba(140, 170, 180, 0.028)";
  for (let i = 0; i < 7; i++) {
    const y = ((i * 78 + t * 0.15) % (H + 30)) - 10;
    ctx.fillRect(0, y, W, 8);
  }
  ctx.fillStyle = "rgba(190, 210, 214, 0.16)";
  for (let i = 0; i < 36; i++) {
    const x = (i * 149 + t * (0.35 + (i % 4) * 0.12)) % (W + 16) - 8;
    const y = (i * 97) % H;
    ctx.fillRect(x, y, i % 3 === 0 ? 3 : 2, 1);
  }
}

function drawIslands(ctx, state, far) {
  const span = state.scenery.span;
  const parallax = state.world * (far ? 0.18 : 0.46);
  for (const isl of state.scenery.islands) {
    if (isl.far !== far) continue;
    let sy = isl.x - parallax;
    sy = ((sy % span) + span) % span;
    if (sy > H + 180) sy -= span;
    if (sy < -180 || sy > H + 180) continue;
    const sx = isl.y;
    blob(ctx, isl.pts, sx, sy, 1.05);
    ctx.fillStyle = isl.sand ? (far ? "#5a4d34" : "#6c5b3c") : (far ? "#0c3424" : "#103e2a");
    ctx.fill();
    ctx.strokeStyle = "rgba(2, 8, 10, 0.55)";
    ctx.lineWidth = far ? 2 : 2.6;
    ctx.stroke();
    blob(ctx, isl.pts, sx, sy, 0.74);
    ctx.fillStyle = far ? "#0c3022" : "#0d3826";
    ctx.fill();
    blob(ctx, isl.pts, sx, sy, 0.4);
    ctx.fillStyle = "#081e16";
    ctx.fill();
    if (isl.palms && !far) {
      ctx.strokeStyle = "#041810";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 2, sy - 14);
      ctx.moveTo(sx - 2, sy - 14);
      ctx.lineTo(sx - 8, sy - 18);
      ctx.moveTo(sx - 2, sy - 14);
      ctx.lineTo(sx + 4, sy - 19);
      ctx.stroke();
    }
  }
}

function drawWaves(ctx, state, crest) {
  const speed = state.world * (crest ? 1.05 : 0.48);
  const rows = crest ? 8 : 5;
  const gap = crest ? 120 : 190;
  for (let row = 0; row < rows; row++) {
    let base = 18 + row * gap + speed;
    base = ((base % (H + gap)) + (H + gap)) % (H + gap) - 30;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 8) {
      const y = base
        + Math.sin((x + speed) * 0.02 + row * 1.3) * (crest ? 4 : 7)
        + Math.sin((x * 0.007) + row) * 8;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    const dusk = (state.stage || 1) === 2;
    ctx.strokeStyle = crest
      ? (dusk ? "rgba(255, 196, 120, 0.28)" : "rgba(168, 186, 186, 0.2)")
      : (dusk ? "rgba(120, 80, 90, 0.1)" : "rgba(80, 110, 118, 0.07)");
    ctx.lineWidth = crest ? 1.15 : 2.2;
    ctx.stroke();
  }
}

function drawClouds(ctx, state) {
  const span = state.scenery.span;
  const parallax = state.world * 0.12;
  for (const c of state.scenery.clouds) {
    let sy = c.x - parallax;
    sy = ((sy % span) + span) % span;
    if (sy > H + 160) sy -= span;
    if (sy < -160 || sy > H + 160) continue;
    const stage = state.stage || 1;
    ctx.fillStyle = stage === 3 ? "rgba(168, 186, 220, 0.16)" : stage === 2 ? "rgba(255, 206, 140, 0.1)" : "rgba(186, 198, 204, 0.07)";
    for (const puff of c.puffs) {
      ctx.beginPath();
      ctx.ellipse(c.y + puff[0] * c.s, sy + puff[1] * c.s, puff[2] * c.s, puff[2] * c.s * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawHarbor(ctx, state) {
  const scroll = state.world * 0.42;
  for (let i = 0; i < 7; i++) {
    const y = ((i * 210 - scroll) % (H + 240) + (H + 240)) % (H + 240) - 100;
    ctx.fillStyle = "#16101c";
    ctx.fillRect(-8, y, 86, 14);
    ctx.fillRect(W - 78, y + 36, 90, 12);
    ctx.fillStyle = "#0c0a12";
    for (let p = 0; p < 4; p++) ctx.fillRect(8 + p * 18, y + 14, 5, 22);
    for (let p = 0; p < 3; p++) ctx.fillRect(W - 64 + p * 18, y + 48, 5, 18);
    ctx.fillStyle = "#241820";
    ctx.fillRect(0, y + 90, W, 8);
  }
}

function drawDestroyer(ctx, e, flash) {
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(0, 18, 36, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-46, 0);
  ctx.lineTo(-28, -16);
  ctx.lineTo(36, -12);
  ctx.lineTo(48, 0);
  ctx.lineTo(36, 12);
  ctx.lineTo(-28, 16);
  ctx.closePath();
  ctx.fillStyle = flash ? "#ffffff" : "#8a3a3a";
  ctx.fill();
  rim(ctx, flash, "#ffd0b0");
  ctx.fillStyle = flash ? "#ffffff" : "#f0c8a8";
  ctx.fillRect(-8, -5, 22, 10);
  if (e.turretAlive) {
    ctx.fillStyle = "#1a0c0c";
    ctx.beginPath();
    ctx.arc(-6, -2, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffe7c4";
    ctx.fillRect(-4, -3, 16, 3);
  } else {
    ctx.strokeStyle = "#ffb0a4";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.lineTo(0, 4);
    ctx.moveTo(0, -8);
    ctx.lineTo(-12, 4);
    ctx.stroke();
  }
}

function drawDreadnought(ctx, boss, anim) {
  ctx.save();
  ctx.translate(boss.x, boss.y);
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(0, 28, 150, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-170, 0);
  ctx.lineTo(-150, -28);
  ctx.lineTo(120, -24);
  ctx.lineTo(168, 0);
  ctx.lineTo(120, 26);
  ctx.lineTo(-150, 28);
  ctx.closePath();
  ctx.fillStyle = boss.coreFlash > 0 ? "#fff4ea" : "#7a2430";
  ctx.fill();
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#14060a";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = "#ffd0a8";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = "#2a1218";
  ctx.fillRect(-40, -16, 70, 32);
  ctx.fillStyle = "#ffb15a";
  ctx.fillRect(-30, -6, 48, 8);
  ctx.strokeStyle = "rgba(255, 220, 180, 0.45)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-140, -8);
  ctx.lineTo(100, -8);
  ctx.moveTo(-140, 8);
  ctx.lineTo(100, 8);
  ctx.stroke();
  ctx.fillStyle = "#1a0c10";
  for (let i = 0; i < 8; i++) ctx.fillRect(-120 + i * 28, -2, 6, 3);
  ctx.fillStyle = `rgba(255, 150, 60, ${0.55 + Math.sin(anim * 10) * 0.3})`;
  ctx.fillRect(-168, -4, 16, 8);
  const hull = boss.coreHp / boss.coreMax;
  if (hull < 0.5) {
    ctx.strokeStyle = hull < 0.25 ? "#3a140c" : "#5a2418";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-80, -16);
    ctx.lineTo(-20, 10);
    ctx.moveTo(20, -18);
    ctx.lineTo(70, 6);
    ctx.stroke();
  }
  if (boss.telegraph > 0) {
    const u = 1 - Math.min(1, boss.telegraph / 0.62);
    ctx.strokeStyle = `rgba(255, 210, 120, ${0.35 + u * 0.55})`;
    ctx.lineWidth = 3;
    ctx.strokeRect(-168, -30, 336, 60);
  }
  ctx.restore();
  for (const t of boss.turrets) {
    const x = boss.x + t.ox;
    const y = boss.y + t.oy;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = t.alive ? (boss.telegraph > 0 ? "#ffe7b0" : "#f0d2b0") : "#2a1418";
    ctx.beginPath();
    ctx.arc(0, 0, t.r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff6ea";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    if (t.alive) {
      ctx.rotate(t.aim - Math.PI / 2);
      ctx.fillStyle = "#1a0c0c";
      ctx.fillRect(0, -3, 18, 6);
    }
    ctx.restore();
  }
  const ratio = boss.coreHp / boss.coreMax;
  if (ratio < 0.5 && boss.state !== "dead") {
    ctx.fillStyle = "rgba(80,70,68,0.45)";
    ctx.beginPath();
    ctx.arc(boss.x + Math.sin(anim * 3) * 20, boss.y + 24, ratio < 0.25 ? 18 : 10, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAce(ctx, flash) {
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.beginPath();
  ctx.ellipse(2, 14, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.lineTo(10, -18);
  ctx.lineTo(16, -12);
  ctx.lineTo(6, 0);
  ctx.lineTo(16, 12);
  ctx.lineTo(10, 18);
  ctx.closePath();
  ctx.fillStyle = flash ? "#ffffff" : "#7ad7ff";
  ctx.fill();
  rim(ctx, flash, "#f4feff");
  roundRect(ctx, -18, -3.4, 34, 6.8, 2.4);
  ctx.fillStyle = flash ? "#ffffff" : "#d7f4ff";
  ctx.fill();
  rim(ctx, flash, "#ffffff");
  ctx.fillStyle = flash ? "#ffffff" : "#123044";
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(24, -5);
  ctx.lineTo(24, 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#041018";
  ctx.beginPath();
  ctx.ellipse(-2, 0, 3.2, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#f4feff";
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function drawCruiser(ctx, e, flash) {
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.beginPath();
  ctx.ellipse(0, 20, 42, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-52, 0);
  ctx.lineTo(-32, -18);
  ctx.lineTo(40, -14);
  ctx.lineTo(54, 0);
  ctx.lineTo(40, 14);
  ctx.lineTo(-32, 18);
  ctx.closePath();
  ctx.fillStyle = flash ? "#ffffff" : "#5a6a88";
  ctx.fill();
  rim(ctx, flash, "#e7f2ff");
  ctx.fillStyle = flash ? "#ffffff" : "#c5d4ea";
  ctx.fillRect(-10, -6, 28, 12);
  ctx.fillStyle = flash ? "#ffffff" : "#1a2434";
  ctx.fillRect(-46, -4, 16, 8);
  for (const g of e.guns || []) {
    ctx.save();
    ctx.translate(g.ox, g.oy);
    if (!g.alive) {
      ctx.strokeStyle = "#ffb0a4";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, -6);
      ctx.lineTo(6, 6);
      ctx.moveTo(6, -6);
      ctx.lineTo(-6, 6);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#070b10";
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? "#ffffff" : "#ffe7b0";
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate((g.aim || Math.PI / 2) + Math.PI / 2);
      ctx.fillStyle = "#071014";
      ctx.fillRect(0, -2.2, 16, 4.4);
      ctx.fillStyle = "#fff6d8";
      ctx.fillRect(1, -1.3, 14, 2.6);
    }
    ctx.restore();
  }
}

function drawZephyr(ctx, boss, anim) {
  const ratio = boss.coreHp / boss.coreMax;
  const phase2 = (boss.phase || 1) >= 2;
  ctx.save();
  ctx.translate(boss.x, boss.y);
  ctx.fillStyle = "rgba(0,0,0,0.52)";
  ctx.beginPath();
  ctx.ellipse(0, 38, 168, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-48, -70);
  ctx.lineTo(48, -70);
  ctx.lineTo(78, -18);
  ctx.lineTo(188, 4);
  ctx.lineTo(154, 36);
  ctx.lineTo(-154, 36);
  ctx.lineTo(-188, 4);
  ctx.lineTo(-78, -18);
  ctx.closePath();
  ctx.fillStyle = boss.coreFlash > 0 ? "#f4f7ff" : phase2 ? "#3a2a48" : "#2a3450";
  ctx.fill();
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#070b12";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = "#e7f2ff";
  ctx.lineWidth = 1.7;
  ctx.stroke();
  ctx.fillStyle = "#121820";
  ctx.fillRect(-34, -62, 68, 72);
  ctx.fillStyle = phase2 ? "#ffb15a" : "#9ee7ff";
  ctx.fillRect(-18, -54, 36, 10);
  ctx.strokeStyle = "rgba(220, 236, 255, 0.45)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-160, 10);
  ctx.lineTo(160, 10);
  ctx.moveTo(-120, 22);
  ctx.lineTo(120, 22);
  ctx.stroke();
  const pulse = 0.5 + Math.sin(anim * 16) * 0.4;
  for (const ox of [-36, 36]) {
    ctx.fillStyle = `rgba(${phase2 ? "255, 170, 70" : "120, 220, 255"}, ${0.5 + pulse * 0.4})`;
    ctx.beginPath();
    ctx.arc(ox, 12, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  if (ratio < 0.5) {
    ctx.strokeStyle = ratio < 0.25 ? "#ffb15a" : "#8a5a38";
    ctx.lineWidth = ratio < 0.25 ? 2 : 1.4;
    ctx.beginPath();
    ctx.moveTo(-90, -8);
    ctx.lineTo(-20, 18);
    ctx.moveTo(30, -14);
    ctx.lineTo(96, 14);
    ctx.stroke();
  }
  if (boss.telegraph > 0) {
    const u = 1 - Math.min(1, boss.telegraph / 0.72);
    ctx.strokeStyle = phase2
      ? `rgba(255, 190, 90, ${0.35 + u * 0.6})`
      : `rgba(170, 230, 255, ${0.35 + u * 0.6})`;
    ctx.lineWidth = 3;
    ctx.strokeRect(-186, -74, 372, 116);
    ctx.beginPath();
    ctx.arc(-36, 12, 16 + u * 10, 0, Math.PI * 2);
    ctx.arc(36, 12, 16 + u * 10, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  for (const t of boss.turrets) {
    ctx.save();
    ctx.translate(boss.x + t.ox, boss.y + t.oy);
    ctx.fillStyle = "#070b10";
    ctx.beginPath();
    ctx.arc(0, 0, t.r * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = t.alive ? (boss.telegraph > 0 ? "#fff1c4" : "#d5e6f4") : "#1a2228";
    ctx.beginPath();
    ctx.arc(0, 0, t.r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (t.alive) {
      ctx.rotate(t.aim - Math.PI / 2);
      ctx.fillStyle = boss.telegraph > 0 ? "#ffe08a" : "#f4fbff";
      ctx.fillRect(2, -2.4, 20, 4.8);
    }
    ctx.restore();
  }
}

function drawStormClouds(ctx, state) {
  const span = state.scenery.span;
  const far = state.world * 0.1;
  const near = state.world * 0.22;
  for (const layer of [
    { parallax: far, fill: "rgba(78, 92, 132, 0.62)", scale: 1.15, rim: "rgba(214, 230, 255, 0.82)" },
    { parallax: near, fill: "rgba(108, 124, 168, 0.7)", scale: 0.92, rim: "rgba(244, 250, 255, 0.92)" },
  ]) {
    for (const c of state.scenery.clouds) {
      let sy = c.x - layer.parallax;
      sy = ((sy % span) + span) % span;
      if (sy > H + 180) sy -= span;
      if (sy < -180 || sy > H + 180) continue;
      for (const puff of c.puffs) {
        const x = c.y + puff[0] * c.s * layer.scale;
        const y = sy + puff[1] * c.s * layer.scale;
        const rx = puff[2] * c.s * layer.scale * 1.15;
        const ry = puff[2] * c.s * layer.scale * 0.7;
        ctx.fillStyle = layer.fill;
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = layer.rim;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }
  }
}

function drawStorm(ctx, state) {
  const scroll = state.world * 0.9;
  ctx.strokeStyle = "rgba(190, 214, 240, 0.22)";
  ctx.lineWidth = 1.15;
  for (let i = 0; i < 42; i++) {
    const x = (i * 37 + scroll * 0.2) % (W + 30) - 10;
    const y = (i * 53 + scroll) % (H + 40) - 20;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 18);
    ctx.stroke();
  }
  const cue = state.lightningCue || 0;
  const flash = state.lightning || 0;
  if (cue > 0 || flash > 0) {
    const boltX = 90 + ((Math.floor(state.world / 40) * 73) % 340);
    ctx.save();
    ctx.strokeStyle = cue > 0 ? "rgba(210, 230, 255, 0.55)" : "rgba(236, 246, 255, 0.85)";
    ctx.lineWidth = cue > 0 ? 1.6 : 2.4;
    ctx.beginPath();
    ctx.moveTo(boltX, 8);
    ctx.lineTo(boltX - 18, 70);
    ctx.lineTo(boltX + 10, 78);
    ctx.lineTo(boltX - 22, 150);
    ctx.stroke();
    ctx.restore();
  }
  if (flash > 0) {
    ctx.fillStyle = `rgba(186, 210, 255, ${Math.min(0.12, flash * 0.9)})`;
    ctx.fillRect(0, 0, W, 120);
  }
}

function touchHud() {
  return typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse), (max-width: 860px)").matches;
}

function drawBars(ctx, state) {
  const ready = state.loop >= 0.999;
  const weapon = `S${state.weapon || 1}`;
  const weaponFill = (state.weapon || 1) > 1 ? "#9ee7ff" : "#9fd0e2";
  if (touchHud()) {
    label(ctx, weapon, W - 16, H - 148, 12, weaponFill, "right");
    return;
  }
  const x = 16;
  const y = H - 108;
  label(ctx, "LOOP", x, y, 11, ready ? "#fff1c4" : "#d7f6ff");
  bar(ctx, x + 48, y + 1, 120, 12, state.loop, ready ? "#fff6d0" : "#3ec2ff");
  if (ready) {
    const pulse = 0.35 + Math.sin(state.anim * 8) * 0.35;
    ctx.strokeStyle = `rgba(255, 236, 170, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 46, y - 1, 124, 16);
  }
  label(ctx, weapon, x + 178, y, 12, weaponFill);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function bar(ctx, x, y, w, h, t, color) {
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = "#102028";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, t)) * w, h);
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function drawLives(ctx, lives, x, y) {
  for (let i = 0; i < lives; i++) {
    ctx.save();
    ctx.translate(x + i * 22, y);
    ctx.rotate(-Math.PI / 2);
    ctx.scale(0.38, 0.38);
    drawScout(ctx, 0, PAL.player, false);
    ctx.restore();
  }
}

function drawHUD(ctx, state) {
  const score = String(state.score).padStart(8, "0");
  const high = String(state.high).padStart(8, "0");
  const top = 76;
  label(ctx, "SCORE", 16, top + 4, 11, "#9fd0e2");
  label(ctx, score, 68, top, 18, "#f4fbff");
  label(ctx, `x${state.multiplier}`, 188, top + 2, 16, state.multiplier > 1 ? "#ffd56a" : "#9fb4c0");
  label(ctx, "HI", 16, top + 28, 11, "#9fd0e2");
  label(ctx, high, 42, top + 24, 16, "#f4fbff");
  label(ctx, "LIVES", 200, top + 28, 11, "#9fd0e2");
  drawLives(ctx, state.lives, 258, top + 40);
  label(ctx, VERSION, 16, touchHud() ? H - 148 : H - 128, 11, "#7f9eac");
  label(ctx, `STAGE ${state.stage || 1}`, 330, top + 6, 12, (state.stage || 1) === 3 ? "#c9d8ff" : (state.stage || 1) === 2 ? "#ffd7a8" : "#9fd0e2");
  drawBars(ctx, state);

  if (state.boss && state.boss.state !== "dead") {
    const b = state.boss;
    const bw = W - 36;
    const bx = 18;
    label(ctx, b.name || "IRON ALBATROSS", W / 2, top + 54, 12, "#ffd0b0", "center");
    const segs = b.segments || 0;
    if (segs > 1) {
      const gap = 3;
      const sw = (bw - 28 - gap * (segs - 1)) / segs;
      const filled = (b.coreHp / b.coreMax) * segs;
      for (let i = 0; i < segs; i++) {
        const x = bx + i * (sw + gap);
        ctx.fillStyle = "rgba(0,0,0,0.55)";
        ctx.fillRect(x - 1, top + 71, sw + 2, 14);
        ctx.fillStyle = "#102028";
        ctx.fillRect(x, top + 72, sw, 12);
        const amt = clamp01(filled - i);
        if (amt > 0) {
          ctx.fillStyle = b.phase >= 2 ? "#ff9a3a" : "#ff5a4a";
          ctx.fillRect(x, top + 72, sw * amt, 12);
        }
        ctx.strokeStyle = "rgba(255,255,255,0.4)";
        ctx.strokeRect(x + 0.5, top + 72.5, sw - 1, 11);
      }
    } else {
      bar(ctx, bx, top + 72, bw - 28, 12, b.coreHp / b.coreMax, b.turrets.every((t) => !t.alive) ? "#ff9a3a" : "#ff5a4a");
    }
    b.turrets.forEach((t, i) => {
      ctx.fillStyle = t.alive ? "#ffe08a" : "#3a2a28";
      ctx.fillRect(bx + bw - 22, top + 72 + i * 5, 10, 3);
    });
    if (b.kind === "zephyr") {
      label(ctx, b.phase >= 2 ? "PHASE 2" : "PHASE 1", W - 18, top + 54, 11, "#9ee7ff", "right");
    }
  }
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const a = Math.min(1, state.banner.t * 2, (state.banner.max - state.banner.t) * 4 + 0.2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, a));
  label(ctx, state.banner.text, W / 2, 188, state.banner.text === "WARNING!" ? 48 : 28, "#ffe27a", "center");
  ctx.restore();
}

function drawWarning(ctx, state) {
  if (!state.warningOn || state.phase !== "play") return;
  if (Math.sin(state.anim * 18) > 0) {
    ctx.strokeStyle = "rgba(255, 50, 40, 0.9)";
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, W - 12, H - 12);
    label(ctx, "WARNING!", W / 2, H / 2 - 36, 52, "#ff3b32", "center");
    const warn = (state.stage || 1) === 3 ? "IRON ZEPHYR" : (state.stage || 1) === 2 ? "CRIMSON DREADNOUGHT" : "HEAVY FLYING WING";
    label(ctx, warn, W / 2, H / 2 + 28, 20, "#ffd0c8", "center");
  }
}

function drawTitle(ctx, state) {
  ctx.fillStyle = "rgba(2, 10, 16, 0.38)";
  ctx.fillRect(0, 0, W, H);
  const p = state.player;
  ctx.save();
  ctx.translate(W / 2, 700);
  ctx.rotate(-Math.PI / 2);
  ctx.scale(1.25, 1.25);
  drawTwinBoom(ctx, bankFrame(p.bank), p.prop, PAL.player, false);
  ctx.restore();
  ctx.save();
  ctx.translate(W / 2 - 54, 748);
  ctx.rotate(-Math.PI / 2);
  ctx.scale(0.72, 0.72);
  drawTwinBoom(ctx, 1, p.prop, PAL.wing, false);
  ctx.restore();
  ctx.save();
  ctx.translate(W / 2 + 54, 748);
  ctx.rotate(-Math.PI / 2);
  ctx.scale(0.72, 0.72);
  drawTwinBoom(ctx, -1, p.prop + 0.4, PAL.wing, false);
  ctx.restore();

  label(ctx, "Loop Ace '44", W / 2, 96, 48, "#f6fbff", "center");
  label(ctx, "SOLARA SEA PATROL", W / 2, 158, 20, "#ffd56a", "center");
  const pick = state.selectedStage || 1;
  const stageName = pick === 3 ? "STORMFRONT SKIES" : pick === 2 ? "SUNSET HARBOR" : "SOLARA SEA";
  label(ctx, `STAGE ${pick}  ·  ${stageName}`, W / 2, 190, 20, "#9fd0e2", "center");
  label(ctx, VERSION, W / 2, 220, 16, "#7f9eac", "center");
  label(ctx, "TAP TO START", W / 2, 258, 22, "#fff1c4", "center");
  const lines = [
    "ARROWS / WASD MOVE",
    "Z J SPACE RAPID FIRE",
    "X K SHIFT WHEN LOOP IS READY",
    "DRAG TO STEER  ·  AUTO-FIRE",
    "LOOP GLOWS READY · TAP TO ROLL",
    "PAUSE IN THE HUD · TAP TO RESUME",
    "GAMEPAD STICK + A / B",
  ];
  lines.forEach((line, i) => label(ctx, line, W / 2, 312 + i * 28, 16, "#d5eaf3", "center"));
  label(ctx, `HI ${String(state.high).padStart(8, "0")}`, W / 2, 500, 18, "#9fd0e2", "center");
}

function drawEnd(ctx, state) {
  ctx.fillStyle = "rgba(2, 8, 12, 0.68)";
  ctx.fillRect(0, 0, W, H);
  const clear = state.phase === "clear";
  label(ctx, clear ? "MISSION COMPLETE" : "GAME OVER", W / 2, 188, 40, clear ? "#c8ffd8" : "#ffb0a4", "center");
  label(ctx, clear ? "VICTORY" : "THE SEA KEEPS ITS DEAD", W / 2, 240, 22, "#ffe7b0", "center");
  label(ctx, `FINAL SCORE  ${String(state.score).padStart(8, "0")}`, W / 2, 292, 24, "#f4fbff", "center");
  label(ctx, `BEST SCORE   ${String(state.high).padStart(8, "0")}`, W / 2, 332, 22, "#9fd0e2", "center");
  label(ctx, `STAGE CLEARED  ${state.stageCleared || (clear ? 3 : state.stage || 1)}`, W / 2, 372, 20, "#c8ffd8", "center");
  label(ctx, `MAX COMBO  x${state.maxMultiplier || 1}`, W / 2, 408, 20, "#ffd56a", "center");
  if (clear && state.clearBonus) {
    label(ctx, `STAGE BONUS  ${state.clearBonus}`, W / 2, 444, 16, "#ffe7a0", "center");
  }
}

function drawBridge(ctx, state) {
  ctx.fillStyle = "rgba(2, 8, 12, 0.55)";
  ctx.fillRect(0, 0, W, H);
  const stage = state.stage || 1;
  label(ctx, stage >= 2 ? "STAGE 2 CLEAR" : "STAGE 1 CLEAR", W / 2, 220, 42, "#c8ffd8", "center");
  label(ctx, "BONUS TALLY", W / 2, 286, 18, "#ffe7b0", "center");
  label(ctx, `SCORE  ${String(state.score).padStart(8, "0")}`, W / 2, 332, 26, "#f4fbff", "center");
  label(ctx, `CHAIN x${state.multiplier}   LIVES ${state.lives}`, W / 2, 376, 20, "#ffd56a", "center");
  label(ctx, `WINGMEN ${state.wingmen.length}   S${state.weapon || 1}`, W / 2, 414, 20, "#9ee7ff", "center");
  label(ctx, stage >= 2 ? "STORMFRONT SKIES AHEAD" : "SUNSET HARBOR AHEAD", W / 2, 468, 18, "#ffd7a8", "center");
}

function placePlane(ctx, e, draw) {
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(-Math.PI / 2);
  if (e.hitFlash > 0) draw(true);
  else draw(false);
  ctx.restore();
}

export function render(ctx, state) {
  ctx.save();
  if (state.shake > 0.4) {
    const s = state.shake;
    ctx.translate((Math.random() - 0.5) * s * 2, (Math.random() - 0.5) * s * 2);
  }

  drawOcean(ctx, state);
  if ((state.stage || 1) === 3) {
    drawStorm(ctx, state);
    drawStormClouds(ctx, state);
    drawWaves(ctx, state, false);
    drawWaves(ctx, state, true);
  } else if ((state.stage || 1) === 2) {
    drawHarbor(ctx, state);
    drawWaves(ctx, state, false);
    drawWaves(ctx, state, true);
  } else {
    drawIslands(ctx, state, true);
    drawWaves(ctx, state, false);
    drawIslands(ctx, state, false);
    drawWaves(ctx, state, true);
  }
  if ((state.stage || 1) !== 3) drawClouds(ctx, state);

  if (state.phase !== "title") {
    for (const e of state.enemies) {
      if (e.kind !== "gunboat" && e.kind !== "destroyer" && e.kind !== "cruiser") continue;
      if (e.kind === "cruiser") {
        ctx.save();
        ctx.translate(e.x, e.y);
        drawCruiser(ctx, e, e.hitFlash > 0);
        ctx.restore();
      } else if (e.kind === "destroyer") {
        placePlane(ctx, e, (flash) => drawDestroyer(ctx, e, flash));
      } else {
        placePlane(ctx, e, (flash) => drawGunboat(ctx, e.turret + Math.PI / 2, flash, state.anim));
      }
    }
    for (const m of state.medals) drawMedal(ctx, m);
    for (const w of state.pickups) drawPickup(ctx, w, state.anim);
    for (const e of state.enemies) {
      if (e.kind === "gunboat") continue;
      placePlane(ctx, e, (flash) => {
        if (e.kind === "bomber" || e.kind === "armor") drawBomber(ctx, state.anim * 30, flash);
        else if (e.kind === "ace") drawAce(ctx, flash);
        else if (e.kind === "red") drawScout(ctx, state.anim * 34, PAL.red, flash);
        else if (e.kind === "dive") drawScout(ctx, state.anim * 34, PAL.red, flash || e.dive === 1);
        else drawScout(ctx, state.anim * 34, PAL.scout, flash);
      });
    }
    if (state.boss && state.boss.state !== "dead") {
      if (state.boss.kind === "zephyr") drawZephyr(ctx, state.boss, state.anim);
      else if (state.boss.screen) drawDreadnought(ctx, state.boss, state.anim);
      else drawBoss(ctx, state.boss, state.anim);
    }
    const p = state.player;
    const blink = p.invuln > 0 && p.looping <= 0 && Math.floor(state.anim * 16) % 2 === 0;
    if (p && p.looping > 0 && state.trail) {
      for (let i = 0; i < state.trail.length; i++) {
        const g = state.trail[i];
        ctx.save();
        ctx.globalAlpha = 0.08 + (i / state.trail.length) * 0.22;
        ctx.translate(g.x, g.y);
        ctx.rotate(-Math.PI / 2);
        ctx.scale(1.02, 1.02);
        drawTwinBoom(ctx, bankFrame(p.bank), p.prop, PAL.player, false);
        ctx.restore();
      }
    }
    if (p && state.lives > 0 && !blink) {
      const frame = bankFrame(p.bank);
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.looping > 0) {
        const u = p.loopAge / 1.2;
        ctx.rotate(u * Math.PI * 2);
        const sc = 1 + Math.sin(Math.min(1, u) * Math.PI) * 0.38;
        ctx.scale(sc, sc);
        ctx.globalAlpha = 0.35;
        ctx.save();
        ctx.rotate(-0.45);
        ctx.rotate(-Math.PI / 2);
        drawTwinBoom(ctx, frame, p.prop, PAL.player, false);
        ctx.restore();
        ctx.save();
        ctx.rotate(0.45);
        ctx.rotate(-Math.PI / 2);
        drawTwinBoom(ctx, frame, p.prop, PAL.player, false);
        ctx.restore();
        ctx.globalAlpha = 1;
      }
      ctx.rotate(-Math.PI / 2 + frame * 0.2);
      ctx.scale(1.08, 1.08);
      drawTwinBoom(ctx, frame, p.prop, PAL.player, false);
      ctx.restore();
    }
    for (const w of state.wingmen) {
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.rotate(-Math.PI / 2 + bankFrame(p.bank) * 0.2);
      ctx.scale(0.72, 0.72);
      drawTwinBoom(ctx, bankFrame(p.bank), p.prop + w.slot, PAL.wing, false);
      ctx.restore();
    }
    for (const m of state.muzzles || []) {
      const a = 1 - m.t / m.life;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = "#fff6c8";
      ctx.fillRect(m.x - 2, m.y - 12, 4, 12);
      ctx.fillStyle = "#ffe14a";
      ctx.fillRect(m.x - 5, m.y - 6, 10, 5);
      ctx.globalAlpha = 1;
    }
    for (const b of state.enemyBullets) drawBulletE(ctx, b);
    for (const b of state.bullets) drawBulletP(ctx, b);
    for (const ex of state.explosions) drawExplosion(ctx, ex);
    for (const part of state.particles) {
      const a = 1 - part.t / part.life;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = part.color;
      if (part.smoke) {
        ctx.beginPath();
        ctx.arc(part.x, part.y, part.size, 0, Math.PI * 2);
        ctx.fill();
      } else ctx.fillRect(part.x, part.y, part.size, part.size);
      ctx.globalAlpha = 1;
    }
    for (const s of state.shockwaves) {
      const p = s.t / s.life;
      ctx.save();
      ctx.globalAlpha = 1 - p;
      ctx.strokeStyle = "#e8fbff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 20 + p * 280, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(120, 220, 255, 0.8)";
      ctx.beginPath();
      ctx.arc(s.x, s.y, 8 + p * 200, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const pop of state.popups) {
      ctx.globalAlpha = Math.max(0, pop.t / pop.max);
      label(ctx, pop.text, pop.x, pop.y - (1 - pop.t / pop.max) * 16, 12, pop.color || "#ffe7a0");
      ctx.globalAlpha = 1;
    }
  }

  if (state.flash > 0) {
    const alpha = Math.min(0.72, state.flash);
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, H * 0.62);
    g.addColorStop(0, "rgba(255, 40, 30, 0)");
    g.addColorStop(0.72, `rgba(180, 16, 12, ${alpha * 0.15})`);
    g.addColorStop(1, `rgba(255, 24, 16, ${alpha})`);
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, W + 40, H + 40);
  }
  ctx.restore();

  if (state.phase === "play" || state.phase === "clear" || state.paused) {
    if (state.phase === "play" || state.paused) drawHUD(ctx, state);
  }
  if (state.phase === "play") {
    drawBanner(ctx, state);
    drawWarning(ctx, state);
  }
  if (state.phase === "bridge") drawBridge(ctx, state);
  if (state.paused && state.phase === "play") {
    ctx.fillStyle = "rgba(2, 8, 12, 0.28)";
    ctx.fillRect(0, 0, W, H);
  }
  if (state.phase === "title") drawTitle(ctx, state);
  if (state.phase === "clear" || state.phase === "over") drawEnd(ctx, state);
}
