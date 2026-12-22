// PlainSight EP23 — Why Tall Skyscrapers Have a Giant Golden Ball Inside (Tuned Mass Damper)
export const FPS = 30;
export const DURATION = 69.6;

export const E = {
  typhoonStart: 6.0,
  openCutaway: 18.3,
  ballDrop: 21.0,
  damperLabel: 26.6,
  oppositePull: 29.8,
  damperPistons: 42.0,
  coffeeSteady: 51.9,
  congrats: 56.5,
  outro: 66.4,
};

export const SHOTS = [
  // 01: Towering 500m glass skyscraper (0.0 - 6.0)
  { t0: 0.0, t1: 6.0, fov: 48, keys: [
    { t: 0.0, p: [4.2, 2.2, 11.8], l: [0.0, 4.5, 0.0] },
    { t: 6.0, p: [2.8, 5.2, 12.2], l: [0.0, 5.2, 0.0] },
  ]},
  // 02: Typhoon hits — top floor swings like a pirate ship! (6.0 - 13.8)
  { t0: 6.0, t1: 13.8, fov: 48, keys: [
    { t: 6.0, p: [2.2, 6.2, 12.4], l: [0.0, 5.5, 0.0] },
    { t: 13.8, p: [-2.0, 6.8, 11.6], l: [0.0, 5.8, 0.0] },
  ]},
  // 03: Coffee desk & mug sliding wildly! (13.8 - 18.3)
  { t0: 13.8, t1: 18.3, fov: 44, cut: true, keys: [
    { t: 13.8, p: [-0.2, 8.6, 4.8], l: [0.0, 7.9, 1.48] },
    { t: 18.3, p: [0.4, 8.5, 4.4], l: [0.0, 7.9, 1.48] },
  ]},
  // 04: Engineers open top floors & drop 660-ton golden ball! (18.3 - 29.0)
  { t0: 18.3, t1: 29.0, fov: 42, cut: true, keys: [
    { t: 18.3, p: [1.6, 6.2, 7.6], l: [0.0, 6.0, 0.0] },
    { t: 24.5, p: [-0.8, 6.1, 5.8], l: [0.0, 6.0, 0.0] },
    { t: 29.0, p: [0.5, 6.2, 5.6], l: [0.0, 6.0, 0.0] },
  ]},
  // 05: Opposite pull cancels the sway! (29.0 - 42.0)
  { t0: 29.0, t1: 42.0, fov: 46, keys: [
    { t: 29.0, p: [0.8, 6.1, 8.4], l: [0.0, 6.0, 0.0] },
    { t: 36.0, p: [-1.4, 6.3, 8.8], l: [0.0, 6.0, 0.0] },
    { t: 42.0, p: [1.0, 6.0, 7.8], l: [0.0, 6.0, 0.0] },
  ]},
  // 06: 8 giant hydraulic shock absorbers underneath! (42.0 - 51.9)
  { t0: 42.0, t1: 51.9, fov: 40, cut: true, keys: [
    { t: 42.0, p: [0.8, 5.3, 5.0], l: [0.0, 5.4, 0.0] },
    { t: 47.5, p: [-0.8, 5.2, 4.4], l: [0.0, 5.4, 0.0] },
    { t: 51.9, p: [0.2, 5.6, 5.2], l: [0.0, 5.6, 0.0] },
  ]},
  // 07: Roaring typhoon, yet coffee stays completely flat! (51.9 - 56.5)
  { t0: 51.9, t1: 56.5, fov: 40, cut: true, keys: [
    { t: 51.9, p: [-0.6, 8.5, 4.0], l: [-0.1, 7.9, 0.7] },
    { t: 56.5, p: [0.4, 8.4, 3.6], l: [-0.1, 7.9, 0.7] },
  ]},
  // 08: Congrats + confetti celebration + outro (56.5 - 69.6)
  { t0: 56.5, t1: 69.6, fov: 48, cut: true, keys: [
    { t: 56.5, p: [2.2, 2.2, 8.6], l: [0.0, 1.5, 0.0] },
    { t: 63.0, p: [0.0, 4.4, 12.2], l: [0.0, 4.5, 0.0] },
    { t: 69.6, p: [-1.8, 2.6, 9.2], l: [0.0, 2.2, 0.0] },
  ]},
];

export const CHARS = {
  raka: { scale: 1, track: [
    [0.0, 6.0, -2.4, 0.0, 1.8, 'grin', 'point'],
    [6.0, 13.8, -2.5, 0.0, 1.8, 'shock', 'down'],
    [56.5, 69.6, -1.3, 0.0, 2.1, 'grin', 'cheer'],
  ]},
  darto: { scale: 1, track: [
    [0.0, 6.0, 2.4, 0.0, 1.8, 'smug', 'hip'],
    [56.5, 69.6, 1.3, 0.0, 2.1, 'grin', 'cheer'],
  ]},
  ucup: { scale: 1, track: [
    [56.5, 69.6, 2.6, 0.0, 1.7, 'grin', 'cheer'],
  ]},
  lastri: { scale: 1, track: [
    [56.5, 69.6, -2.6, 0.0, 1.7, 'smile', 'wave'],
  ]},
  kiki: { scale: 0.72, track: [
    [56.5, 69.6, 0.0, 0.0, 2.4, 'grin', 'cheer'],
  ]},
};

export const LABELS = [
  { t0: 2.0, t1: 5.5, text: '500M SKYSCRAPER', bg: '#bfe6ff' },
  { t0: 6.5, t1: 13.4, text: 'TYPHOON SWAY!', bg: '#ff7a6b' },
  { t0: 22.0, t1: 26.2, text: '660-TON GOLDEN BALL', bg: '#fde047' },
  { t0: 26.6, t1: 29.2, text: 'TUNED MASS DAMPER', bg: '#ffffff' },
  { t0: 33.2, t1: 41.2, text: 'OPPOSITE INERTIA', bg: '#fde047' },
  { t0: 42.6, t1: 50.8, text: '8 HYDRAULIC SHOCKS', bg: '#ff9f43' },
  { t0: 52.5, t1: 56.2, text: 'ROCK STEADY ✓', bg: '#7bed9f' },
  { t0: 56.5, t1: 60.5, text: 'WIND-PROOF TOWER ✓', bg: '#7bed9f' },
];
