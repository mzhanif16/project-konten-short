// PlainSight EP21 — Why Bridges Have Weird Metal Teeth (Expansion Joints)
// Coordinates in meters; cutaway bridge centered at x = 0, deck top y = 1.98, z = 0.
export const FPS = 30;
export const DURATION = 75.3;

export const E = {
  heatBuckle: 6.2,
  rampCar: 8.0,
  bucklePeak: 16.3,
  cutGap: 18.4,
  controlGapLabel: 23.2,
  gapFail: 27.6,
  jointInstall: 33.4,
  jointLabel: 38.7,
  summerStart: 41.3,
  winterStart: 48.7,
  smoothCross: 56.8,
  congrats: 63.3,
  outro: 72.0,
};

export const SHOTS = [
  // 01: Smooth concrete bridge with zero gaps (0.0 - 6.2)
  { t0: 0.0, t1: 6.2, fov: 46, keys: [
    { t: 0.0, p: [3.2, 3.6, 8.8], l: [0.0, 1.8, 0.0] },
    { t: 6.2, p: [2.0, 3.2, 7.6], l: [0.0, 1.9, 0.0] },
  ]},
  // 02: Scorching summer bends bridge upward like a skateboard ramp + car launches! (6.2 - 18.4)
  { t0: 6.2, t1: 11.4, fov: 48, keys: [
    { t: 6.2, p: [0.8, 2.8, 8.2], l: [0.0, 2.3, 0.0] },
    { t: 11.4, p: [2.2, 3.1, 8.6], l: [0.4, 2.5, 0.0] },
  ]},
  { t0: 11.4, t1: 18.4, fov: 44, keys: [
    { t: 11.4, p: [-1.4, 2.5, 6.2], l: [0.0, 2.1, 0.0] },
    { t: 18.4, p: [1.1, 2.7, 5.8], l: [0.0, 2.1, 0.0] },
  ]},
  // 03: Saw a 10 cm Control Gap across middle (18.4 - 25.5)
  { t0: 18.4, t1: 25.5, fov: 42, cut: true, keys: [
    { t: 18.4, p: [0.4, 3.2, 5.4], l: [0.0, 1.9, 0.0] },
    { t: 23.0, p: [0.0, 3.6, 4.8], l: [0.0, 1.95, 0.0] },
    { t: 25.5, p: [0.3, 3.5, 4.9], l: [0.0, 1.95, 0.0] },
  ]},
  // 04: Tiny blue car hits trench and swallows its own bumper! (25.5 - 32.1)
  { t0: 25.5, t1: 32.1, fov: 42, keys: [
    { t: 25.5, p: [-1.8, 2.7, 5.8], l: [-0.2, 1.9, 0.0] },
    { t: 29.8, p: [0.6, 2.4, 4.8], l: [-0.1, 1.6, 0.0] },
    { t: 32.1, p: [0.9, 2.3, 4.9], l: [0.0, 1.4, 0.0] },
  ]},
  // 05: Interlocking steel combs -> Expansion Joint! (32.1 - 41.3)
  { t0: 32.1, t1: 41.3, fov: 38, cut: true, keys: [
    { t: 32.1, p: [0.0, 3.8, 3.8], l: [0.0, 1.98, 0.0] },
    { t: 37.5, p: [0.8, 3.6, 3.2], l: [0.0, 2.0, 0.0] },
    { t: 41.3, p: [1.1, 3.5, 3.4], l: [0.0, 2.0, 0.0] },
  ]},
  // 06: 50C Summer expansion -> teeth slide tightly together! (41.3 - 48.7)
  { t0: 41.3, t1: 48.7, fov: 40, keys: [
    { t: 41.3, p: [0.4, 4.0, 3.8], l: [0.0, 2.0, 0.0] },
    { t: 45.8, p: [-0.3, 3.9, 3.5], l: [0.0, 2.0, 0.0] },
    { t: 48.7, p: [-0.5, 3.8, 3.6], l: [0.0, 2.0, 0.0] },
  ]},
  // 07: Freezing winter contraction -> teeth glide apart cleanly! (48.7 - 56.8)
  { t0: 48.7, t1: 56.8, fov: 40, cut: true, keys: [
    { t: 48.7, p: [0.5, 3.8, 4.2], l: [0.0, 2.0, 0.0] },
    { t: 54.0, p: [-0.4, 3.7, 3.6], l: [0.0, 2.0, 0.0] },
    { t: 56.8, p: [-0.6, 3.6, 3.8], l: [0.0, 2.0, 0.0] },
  ]},
  // 08: Ba-dump smooth crossing! (56.8 - 63.3)
  { t0: 56.8, t1: 63.3, fov: 44, cut: true, keys: [
    { t: 56.8, p: [-2.2, 2.9, 6.2], l: [-0.4, 2.0, 0.0] },
    { t: 60.2, p: [0.8, 2.7, 5.2], l: [0.2, 2.0, 0.0] },
    { t: 63.3, p: [2.2, 2.9, 6.4], l: [0.4, 2.0, 0.0] },
  ]},
  // 09: Congrats + Celebration + Outro (63.3 - 75.3)
  { t0: 63.3, t1: 75.3, fov: 48, cut: true, keys: [
    { t: 63.3, p: [1.8, 3.6, 8.2], l: [0.0, 2.2, 0.0] },
    { t: 70.0, p: [-1.2, 3.4, 7.6], l: [0.0, 2.2, 0.0] },
    { t: 75.3, p: [0.0, 3.2, 6.8], l: [0.0, 2.1, 0.0] },
  ]},
];

export const CHARS = {
  raka: { scale: 1, track: [
    [0.0, 6.2, -3.1, 1.98, 0.75, 'grin', 'point'],
    [6.2, 18.4, -3.2, 1.98, 0.75, 'shock', 'down'],
    [18.4, 25.5, -2.5, 1.98, 0.75, 'grin', 'point'],
    [25.5, 32.1, -2.5, 1.98, 0.75, 'shock', 'down'],
    [32.1, 41.3, -2.0, 1.98, 0.75, 'grin', 'point'],
    [41.3, 48.7, -2.2, 1.98, 0.75, 'smile', 'point'],
    [48.7, 56.8, -2.2, 1.98, 0.75, 'worry', 'hip'],
    [63.3, 75.3, -1.5, 1.98, 0.75, 'grin', 'cheer'],
  ]},
  darto: { scale: 1, track: [
    [0.0, 6.2, 3.1, 1.98, 0.75, 'smug', 'hip'],
    [6.2, 18.4, 3.2, 1.98, 0.75, 'shock', 'down'],
    [25.5, 32.1, 2.4, 1.98, 0.75, 'smug', 'hip'],
    [63.3, 75.3, 1.5, 1.98, 0.75, 'grin', 'cheer'],
  ]},
  ucup: { scale: 1, track: [
    [6.2, 11.4, -2.3, 1.98, 0.75, 'shock', 'cheer'],
    [63.3, 75.3, 2.7, 1.98, 0.75, 'grin', 'cheer'],
  ]},
  lastri: { scale: 1, track: [
    [63.3, 75.3, -2.8, 1.98, 0.75, 'smile', 'wave'],
  ]},
  kiki: { scale: 0.72, track: [
    [63.3, 75.3, 0.0, 2.02, 0.75, 'grin', 'cheer'],
  ]},
};

export const LABELS = [
  { t0: 6.4, t1: 11.2, text: 'THERMAL BUCKLE!', bg: '#ff7a6b' },
  { t0: 19.2, t1: 23.0, text: '10 CM GAP', bg: '#ffd84a' },
  { t0: 23.2, t1: 25.5, text: 'CONTROL GAP', bg: '#ffffff' },
  { t0: 28.5, t1: 31.8, text: 'OOPS! BUMPER LOST', bg: '#ff7a6b' },
  { t0: 33.8, t1: 38.2, text: 'STEEL COMBS', bg: '#cbd5e1' },
  { t0: 38.7, t1: 41.2, text: 'EXPANSION JOINT', bg: '#8fd8ff' },
  { t0: 42.6, t1: 48.2, text: '50°C SUMMER HEAT', bg: '#ff9f43' },
  { t0: 49.0, t1: 56.2, text: 'FREEZING WINTER', bg: '#bfe6ff' },
  { t0: 57.5, t1: 62.6, text: 'BA-DUMP! ✓', bg: '#7bed9f' },
  { t0: 63.3, t1: 66.5, text: 'HEAT-PROOF BRIDGE ✓', bg: '#7bed9f' },
];
