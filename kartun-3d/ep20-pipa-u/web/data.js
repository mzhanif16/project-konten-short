// PlainSight EP20 — Why Sink Pipes Are Shaped Like a U (P-Trap)
// Coordinates in meters; house cutaway centered at x = 0, front cut plane z = 1.6.
export const FPS = 30;
export const DURATION = 82.1;

export const E = {
  sinkPop: 1.4,
  straightPipe: 3.3,
  gasStart: 6.4,
  smellHouse: 7.7,
  gasRise: 11.0,
  cutPipe: 16.4,
  bendPipe: 17.3,
  measure5cm: 19.0,
  pTrapLabel: 22.3,
  gasSneak: 24.5,
  tapOn: 29.6,
  fillCurve: 31.3,
  waterSealLabel: 36.3,
  dump20L: 38.9,
  siphonDry: 42.3,
  ventPipe: 47.3,
  pressureBalance: 50.5,
  ventLabel: 53.1,
  heatStart: 55.0,
  heatPeak: 58.2,
  gasBlocked: 64.1,
  congrats: 68.9,
  detour: 72.3,
  outro: 78.8,
};

export const SHOTS = [
  // 01: Brand-new sink + straight pipe into sewer (0.0 - 6.4)
  { t0: 0.0, t1: 3.3, fov: 44, keys: [
    { t: 0.0, p: [1.6, 2.5, 6.2], l: [0.0, 1.7, 0.2] },
    { t: 3.3, p: [1.2, 2.3, 5.4], l: [-0.2, 1.6, 0.2] },
  ]},
  { t0: 3.3, t1: 6.4, fov: 46, keys: [
    { t: 3.3, p: [0.8, 1.2, 5.2], l: [-0.1, 0.4, 0.2] },
    { t: 6.4, p: [0.4, 0.7, 5.0], l: [0.1, 0.1, 0.2] },
  ]},
  // 02: Whole house smells like a swamp + toxic gas rises straight up (6.4 - 16.4)
  { t0: 6.4, t1: 11.0, fov: 48, keys: [
    { t: 6.4, p: [2.4, 2.2, 7.2], l: [0.2, 1.9, 0.0] },
    { t: 11.0, p: [2.9, 2.5, 7.8], l: [0.3, 2.1, 0.0] },
  ]},
  { t0: 11.0, t1: 16.4, fov: 44, keys: [
    { t: 11.0, p: [0.6, 0.3, 4.6], l: [-0.3, 0.5, 0.2] },
    { t: 14.2, p: [0.5, 1.8, 4.4], l: [-0.4, 1.7, 0.2] },
    { t: 16.4, p: [0.5, 2.2, 4.2], l: [-0.4, 2.0, 0.2] },
  ]},
  // 03: Cut pipe & bend into U-shape (5 cm deep) -> P-Trap (16.4 - 24.2)
  { t0: 16.4, t1: 22.3, fov: 40, cut: true, keys: [
    { t: 16.4, p: [0.3, 1.6, 3.8], l: [-0.3, 1.4, 0.2] },
    { t: 19.5, p: [-0.05, 1.45, 3.4], l: [-0.3, 1.35, 0.2] },
    { t: 22.3, p: [0.2, 1.5, 3.4], l: [-0.3, 1.38, 0.2] },
  ]},
  { t0: 22.3, t1: 24.2, fov: 40, keys: [
    { t: 22.3, p: [0.5, 1.55, 3.3], l: [-0.3, 1.42, 0.2] },
    { t: 24.2, p: [0.7, 1.6, 3.5], l: [-0.25, 1.45, 0.2] },
  ]},
  // 04: Empty bent pipe lets foul gas sneak right through (24.2 - 29.6)
  { t0: 24.2, t1: 29.6, fov: 40, keys: [
    { t: 24.2, p: [0.9, 1.55, 3.6], l: [-0.3, 1.45, 0.2] },
    { t: 27.5, p: [0.6, 2.0, 3.8], l: [-0.35, 1.85, 0.2] },
    { t: 29.6, p: [0.5, 2.3, 3.7], l: [-0.45, 2.1, 0.2] },
  ]},
  // 05: Turn on tap, pour 0.5L clean water -> Water Seal (29.6 - 38.4)
  { t0: 29.6, t1: 33.5, fov: 38, keys: [
    { t: 29.6, p: [0.2, 2.65, 3.0], l: [-0.5, 2.28, 0.2] },
    { t: 33.5, p: [0.3, 1.7, 3.1], l: [-0.35, 1.5, 0.2] },
  ]},
  { t0: 33.5, t1: 38.4, fov: 38, keys: [
    { t: 33.5, p: [0.4, 1.5, 3.0], l: [-0.3, 1.38, 0.2] },
    { t: 38.4, p: [0.65, 1.55, 3.3], l: [-0.25, 1.4, 0.2] },
  ]},
  // 06: Dump 20L water at once -> heavy suction siphons curve dry (38.4 - 46.8)
  { t0: 38.4, t1: 42.3, fov: 42, cut: true, keys: [
    { t: 38.4, p: [-1.1, 2.8, 3.8], l: [-0.5, 2.35, 0.2] },
    { t: 42.3, p: [0.3, 2.1, 3.9], l: [-0.3, 1.75, 0.2] },
  ]},
  { t0: 42.3, t1: 46.8, fov: 38, keys: [
    { t: 42.3, p: [0.4, 1.5, 3.2], l: [-0.25, 1.38, 0.2] },
    { t: 46.8, p: [0.7, 1.65, 3.6], l: [-0.2, 1.5, 0.2] },
  ]},
  // 07: Add 2m vertical Vent Pipe up to roof -> balance pressure (46.8 - 55.0)
  { t0: 46.8, t1: 52.0, fov: 48, keys: [
    { t: 46.8, p: [1.6, 2.1, 5.2], l: [0.2, 2.3, 0.2] },
    { t: 50.0, p: [1.9, 3.5, 6.2], l: [0.35, 3.2, 0.2] },
    { t: 52.0, p: [1.8, 3.8, 6.0], l: [0.35, 3.3, 0.2] },
  ]},
  { t0: 52.0, t1: 55.0, fov: 44, keys: [
    { t: 52.0, p: [1.3, 2.2, 4.9], l: [0.1, 1.9, 0.2] },
    { t: 55.0, p: [1.1, 2.0, 4.6], l: [0.0, 1.7, 0.2] },
  ]},
  // 08: Leave house empty for 3 weeks of scorching heat -> 100% blocked! (55.0 - 68.9)
  { t0: 55.0, t1: 58.5, fov: 48, cut: true, keys: [
    { t: 55.0, p: [3.2, 2.3, 7.6], l: [0.8, 1.8, 0.2] },
    { t: 58.5, p: [2.6, 2.2, 6.8], l: [0.4, 1.8, 0.2] },
  ]},
  { t0: 58.5, t1: 64.1, fov: 40, keys: [
    { t: 58.5, p: [0.6, 1.55, 3.3], l: [-0.3, 1.38, 0.2] },
    { t: 64.1, p: [0.4, 1.48, 2.9], l: [-0.3, 1.36, 0.2] },
  ]},
  { t0: 64.1, t1: 68.9, fov: 38, keys: [
    { t: 64.1, p: [0.45, 1.48, 3.0], l: [-0.25, 1.38, 0.2] },
    { t: 68.9, p: [0.75, 1.65, 3.5], l: [-0.15, 1.45, 0.2] },
  ]},
  // 09: Congrats + Detour message + Outro (68.9 - 82.1)
  { t0: 68.9, t1: 75.5, fov: 48, cut: true, keys: [
    { t: 68.9, p: [2.6, 2.3, 7.2], l: [0.2, 1.8, 0.4] },
    { t: 75.5, p: [1.6, 2.1, 6.4], l: [0.1, 1.7, 0.4] },
  ]},
  { t0: 75.5, t1: 82.1, fov: 44, keys: [
    { t: 75.5, p: [1.6, 2.0, 6.2], l: [0.2, 1.55, 0.4] },
    { t: 82.1, p: [1.3, 1.85, 5.2], l: [0.2, 1.45, 0.4] },
  ]},
];

export const CHARS = {
  raka: { scale: 1, track: [
    [0.0, 6.4, -2.5, 0, 1.0, 'grin', 'point'],
    [6.4, 11.0, -2.4, 0, 1.0, 'shock', 'down'],
    [11.0, 16.4, -2.4, 0, 1.0, 'worry', 'hip'],
    [16.4, 24.2, -2.3, 0, 0.9, 'grin', 'point'],
    [24.2, 29.6, -2.3, 0, 0.9, 'worry', 'down'],
    [29.6, 38.4, -2.2, 0, 0.9, 'smile', 'point'],
    [38.4, 46.8, -2.4, 0, 0.9, 'shock', 'down'],
    [46.8, 55.0, -2.3, 0, 0.9, 'grin', 'point'],
    [55.0, 58.5, 2.8, 0, 1.2, 'smile', 'wave'],
    [68.9, 75.5, -1.6, 0, 1.3, 'grin', 'cheer'],
    [75.5, 82.1, -0.5, 0, 1.35, 'grin', 'wave'],
  ]},
  darto: { scale: 1, track: [
    [6.4, 11.0, 2.5, 0, 1.0, 'shock', 'down'],
    [24.2, 29.6, 2.4, 0, 0.9, 'smug', 'hip'],
    [46.8, 55.0, 2.4, 0, 0.9, 'smug', 'point'],
    [68.9, 75.5, 1.9, 0, 1.3, 'grin', 'cheer'],
  ]},
  ucup: { scale: 1, track: [
    [6.4, 11.0, 1.4, 0, 1.3, 'shock', 'cheer'],
    [38.4, 46.8, 2.4, 0, 1.0, 'shock', 'down'],
    [68.9, 75.5, 2.9, 0, 1.2, 'grin', 'cheer'],
  ]},
  lastri: { scale: 1, track: [
    [68.9, 75.5, -2.8, 0, 1.2, 'smile', 'wave'],
    [75.5, 82.1, 1.1, 0, 1.3, 'smile', 'wave'],
  ]},
  kiki: { scale: 0.72, track: [
    [68.9, 75.5, 0.5, 0, 1.45, 'grin', 'cheer'],
    [75.5, 82.1, 2.2, 0, 1.35, 'grin', 'cheer'],
  ]},
};

export const LABELS = [
  { t0: 7.7, t1: 10.6, text: 'TOXIC SEWER GAS', bg: '#a3f759' },
  { t0: 19.0, t1: 22.0, text: '5 CM U-BEND', bg: '#ffd84a' },
  { t0: 22.3, t1: 24.2, text: 'P-TRAP', bg: '#ffffff' },
  { t0: 31.5, t1: 35.8, text: '0.5 L CLEAN WATER', bg: '#bfe6ff' },
  { t0: 36.3, t1: 38.4, text: 'WATER SEAL', bg: '#8fd8ff' },
  { t0: 39.2, t1: 42.1, text: '20 L FLUSH!', bg: '#ff9f43' },
  { t0: 43.2, t1: 46.5, text: 'SIPHONED DRY!', bg: '#ff7a6b' },
  { t0: 53.1, t1: 55.0, text: '2M VENT PIPE', bg: '#8fd8ff' },
  { t0: 57.5, t1: 61.5, text: '3 WEEKS HEAT', bg: '#ffb84d' },
  { t0: 64.5, t1: 68.5, text: '100% BLOCKED ✓', bg: '#7bed9f' },
  { t0: 68.9, t1: 72.2, text: 'ODOR-PROOF SINK ✓', bg: '#7bed9f' },
];
