/** Scripted Stage 1. `y` is the horizontal lane on the portrait playfield. Boss arrives just after one minute. */
export const WAVES = [
  { t: 0.7, type: "v", y: 220, n: 5, speed: 150, hp: 2, fireT: 1.7, fireEvery: 1.35, amp: 0, score: 100 },
  { t: 4.1, type: "lane", ys: [168, 372], n: 4, speed: 168, hp: 2, fireT: 1.25, fireEvery: 1.2, score: 100 },
  { t: 7.6, type: "red", id: "red-1", y: 270, n: 6, speed: 96, hp: 1, fireT: 5.5, fireEvery: 1.15, score: 150 },
  { t: 14.2, type: "gunboat", y: 458, hp: 22, score: 700, spread: true },
  { t: 17.0, type: "v", y: 150, n: 5, speed: 172, hp: 2, fireT: 0.85, fireEvery: 1.15, amp: 12, score: 100 },
  { t: 20.6, type: "bomber", y: 118, hp: 14, score: 900, spread: true },
  { t: 24.2, type: "pincer", speed: 142, hp: 3, score: 120 },
  { t: 28.6, type: "red", id: "red-2", y: 310, n: 6, speed: 128, hp: 2, fireT: 0.85, fireEvery: 1.05, score: 150, spread: true },
  { t: 34.2, type: "gunboat", y: 92, hp: 22, score: 700 },
  { t: 37.4, type: "lane", ys: [200, 270, 350], n: 3, speed: 188, hp: 2, fireT: 0.5, fireEvery: 1.05, score: 100 },
  { t: 41.6, type: "bomber", y: 400, hp: 14, score: 900 },
  { t: 45.2, type: "pincer", speed: 150, hp: 3, score: 120, n: 2 },
  { t: 49.4, type: "v", y: 270, n: 5, speed: 168, hp: 3, fireT: 0.85, fireEvery: 1.25, amp: 14, score: 100 },
  { t: 54.6, type: "gunboat", y: 478, hp: 24, score: 700 },
  { t: 58.4, type: "bomber", y: 246, hp: 16, score: 900 },
  { t: 62.0, type: "warning" },
  { t: 65.2, type: "boss" },
];

/** Stage 2, Sunset Harbor. Clock restarts when the stage begins. */
export const WAVES_2 = [
  { t: 0.6, type: "dive", n: 3, y: 200, hp: 2, score: 150 },
  { t: 4.2, type: "destroyer", y: 280, hp: 26, score: 900, spread: true },
  { t: 8.4, type: "armor", n: 3, y: 250, speed: 64, hp: 8, score: 240 },
  { t: 12.8, type: "red", id: "red-h1", y: 230, n: 5, speed: 108, hp: 2, fireT: 0.8, fireEvery: 1.05, score: 170, spread: true },
  { t: 17.4, type: "dive", n: 4, y: 340, hp: 2, score: 160 },
  { t: 21.2, type: "destroyer", y: 150, hp: 30, score: 950 },
  { t: 25.6, type: "armor", n: 4, y: 180, speed: 72, hp: 9, score: 260 },
  { t: 30.2, type: "red", id: "red-h2", y: 300, n: 6, speed: 118, hp: 2, fireT: 0.7, fireEvery: 0.95, score: 180 },
  { t: 36.0, type: "warning" },
  { t: 39.2, type: "boss" },
];

export const STAGE_NAMES = {
  1: "SOLARA SEA",
  2: "SUNSET HARBOR",
  3: "STORMFRONT SKIES",
};

/** Stage 3 enemy and boss numbers. Tests read these so wave tuning stays honest. */
export const STAGE3 = {
  name: "STORMFRONT SKIES",
  interceptor: { kind: "ace", hp: 2, score: 220, speed: 310 },
  cruiser: { kind: "cruiser", hp: 38, score: 1400, guns: 2 },
  boss: {
    name: "IRON ZEPHYR",
    subtitle: "SKY FORTRESS",
    kind: "zephyr",
    coreHp: 360,
    segments: 6,
    phase2At: 0.5,
    clearBonus: 15000,
  },
};

/** Stage 3, Stormfront Skies. Clock restarts when the stage begins. */
export const WAVES_3 = [
  { t: 0.5, type: "interceptor", n: 4, y: 220, hp: STAGE3.interceptor.hp, score: STAGE3.interceptor.score },
  { t: 4.0, type: "cruiser", y: 300, hp: STAGE3.cruiser.hp, score: STAGE3.cruiser.score, spread: true },
  { t: 8.2, type: "armor", n: 3, y: 240, speed: 78, hp: 9, score: 260 },
  { t: 12.4, type: "red", id: "red-s1", y: 250, n: 5, speed: 120, hp: 2, fireT: 0.7, fireEvery: 1.0, score: 180, spread: true },
  { t: 16.8, type: "interceptor", n: 5, y: 160, hp: STAGE3.interceptor.hp, score: STAGE3.interceptor.score + 10 },
  { t: 20.6, type: "cruiser", y: 140, hp: STAGE3.cruiser.hp + 2, score: STAGE3.cruiser.score + 100 },
  { t: 25.2, type: "armor", n: 4, y: 200, speed: 84, hp: 10, score: 280 },
  { t: 29.4, type: "red", id: "red-s2", y: 310, n: 6, speed: 128, hp: 2, fireT: 0.65, fireEvery: 0.9, score: 190 },
  { t: 33.2, type: "interceptor", n: 4, y: 280, hp: STAGE3.interceptor.hp, score: STAGE3.interceptor.score },
  { t: 36.4, type: "warning" },
  { t: 39.6, type: "boss" },
];

export function wavesFor(stage) {
  if (stage === 3) return WAVES_3;
  if (stage === 2) return WAVES_2;
  return WAVES;
}
