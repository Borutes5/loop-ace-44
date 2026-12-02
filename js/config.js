export const W = 540;
export const H = 960;
export const VERSION = "v0.6";
export const BOSS_SX = 1.15;
export const BOSS_SY = 2.35;

/** Local boss point (nose at -x) after the craft is turned to face down. */
export function bossPoint(bx, by, lx, ly) {
  return { x: bx + ly * BOSS_SY, y: by - lx * BOSS_SX };
}
export const HISCORE_KEY = "loop-ace-44-high-score";
export const MUTE_KEY = "loop-ace-44-muted";

export function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
