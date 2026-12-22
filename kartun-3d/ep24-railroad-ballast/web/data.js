// PlainSight EP24 — Why Train Tracks Are Built on Crushed Rocks (Railroad Ballast)
export const FPS = 30;
export const DURATION = 75.4;

export const E = {
  mudSink: 6.2,
  pebbleStart: 18.4,
  pebbleRoll: 22.0,
  ballastDrop: 28.0,
  ballastLabel: 33.9,
  puzzleLock: 39.8,
  rainStart: 47.9,
  expressRun: 57.8,
  congrats: 62.6,
  outro: 72.0,
};

export const SHOTS = [
  // 01: Tracks straight on soft dirt (0.0 - 5.2)
  { t0: 0.0, t1: 5.2, fov: 44, keys: [
    { t: 0.0, p: [3.6, 2.2, 7.6], l: [0.0, 0.3, 0.0] },
    { t: 5.2, p: [1.8, 1.8, 6.4], l: [0.0, 0.2, 0.0] },
  ]},
  // 02: Train sinks & twists rails in mud! (5.2 - 18.4)
  { t0: 5.2, t1: 12.0, fov: 46, keys: [
    { t: 5.2, p: [2.8, 2.1, 7.8], l: [-0.8, 0.5, 0.0] },
    { t: 12.0, p: [1.2, 1.9, 6.8], l: [0.0, 0.4, 0.0] },
  ]},
  { t0: 12.0, t1: 18.4, fov: 42, keys: [
    { t: 12.0, p: [1.6, 1.6, 5.2], l: [0.0, 0.2, 0.0] },
    { t: 18.4, p: [-1.2, 1.7, 5.0], l: [0.0, 0.2, 0.0] },
  ]},
  // 03: Round river pebbles roll apart like marbles! (18.4 - 28.0)
  { t0: 18.4, t1: 28.0, fov: 42, cut: true, keys: [
    { t: 18.4, p: [0.8, 2.3, 5.8], l: [0.0, 0.2, 0.0] },
    { t: 23.0, p: [2.2, 1.8, 5.2], l: [0.2, 0.3, 0.0] },
    { t: 28.0, p: [1.8, 2.0, 5.6], l: [0.0, 0.3, 0.0] },
  ]},
  // 04: Dump sharp crushed granite -> Railroad Ballast! (28.0 - 36.4)
  { t0: 28.0, t1: 36.4, fov: 40, cut: true, keys: [
    { t: 28.0, p: [0.6, 1.8, 4.6], l: [0.0, 0.45, 0.0] },
    { t: 33.0, p: [-0.8, 1.5, 3.9], l: [0.0, 0.45, 0.0] },
    { t: 36.4, p: [0.4, 1.4, 3.6], l: [0.0, 0.45, 0.0] },
  ]},
  // 05: 3D puzzle lock + weight-spreading force arrows! (36.4 - 47.9)
  { t0: 36.4, t1: 47.9, fov: 42, keys: [
    { t: 36.4, p: [0.5, 1.3, 4.2], l: [0.0, 0.35, 0.0] },
    { t: 42.5, p: [2.8, 1.1, 4.8], l: [0.0, 0.2, 0.0] },
    { t: 47.9, p: [2.2, 1.3, 5.0], l: [0.0, 0.2, 0.0] },
  ]},
  // 06: Brutal rainstorm drains straight through to side pipes! (47.9 - 57.8)
  { t0: 47.9, t1: 57.8, fov: 46, cut: true, keys: [
    { t: 47.9, p: [0.0, 1.3, 7.2], l: [0.0, 0.0, 1.0] },
    { t: 53.5, p: [1.4, 0.9, 6.8], l: [0.2, -0.1, 1.4] },
    { t: 57.8, p: [0.6, 1.2, 7.0], l: [0.0, 0.1, 1.0] },
  ]},
  // 07: Express train rockets smoothly across! (57.8 - 62.6)
  { t0: 57.8, t1: 62.6, fov: 46, cut: true, keys: [
    { t: 57.8, p: [3.2, 2.2, 8.2], l: [-0.8, 0.8, 0.0] },
    { t: 62.6, p: [-2.4, 2.4, 8.0], l: [1.2, 0.8, 0.0] },
  ]},
  // 08: Congrats + celebration + outro (62.6 - 75.4)
  { t0: 62.6, t1: 75.4, fov: 48, cut: true, keys: [
    { t: 62.6, p: [1.8, 2.4, 7.6], l: [0.0, 1.0, 0.0] },
    { t: 69.5, p: [-1.4, 2.2, 7.2], l: [0.0, 1.0, 0.0] },
    { t: 75.4, p: [0.0, 2.0, 6.2], l: [0.0, 0.9, 0.0] },
  ]},
];

export const CHARS = {
  raka: { scale: 1, track: [
    [0.0, 5.2, -2.5, 0.0, 2.2, 'grin', 'point'],
    [5.2, 18.4, -2.6, 0.0, 2.2, 'shock', 'down'],
    [18.4, 28.0, -2.5, 0.0, 2.2, 'worry', 'hip'],
    [28.0, 36.4, -2.4, 0.0, 2.2, 'grin', 'point'],
    [62.6, 75.4, -1.4, 0.0, 2.2, 'grin', 'cheer'],
  ]},
  darto: { scale: 1, track: [
    [0.0, 5.2, 2.5, 0.0, 2.2, 'smug', 'hip'],
    [62.6, 75.4, 1.4, 0.0, 2.2, 'grin', 'cheer'],
  ]},
  ucup: { scale: 1, track: [
    [62.6, 75.4, 2.7, 0.0, 2.0, 'grin', 'cheer'],
  ]},
  lastri: { scale: 1, track: [
    [62.6, 75.4, -2.7, 0.0, 2.0, 'smile', 'wave'],
  ]},
  kiki: { scale: 0.72, track: [
    [62.6, 75.4, 0.0, 0.0, 2.3, 'grin', 'cheer'],
  ]},
};

export const LABELS = [
  { t0: 6.4, t1: 12.2, text: 'SINKING IN MUD!', bg: '#ff7a6b' },
  { t0: 19.2, t1: 26.2, text: 'ROUND PEBBLES ROLL!', bg: '#ff9f43' },
  { t0: 29.0, t1: 33.6, text: 'CRUSHED GRANITE', bg: '#cbd5e1' },
  { t0: 33.9, t1: 36.8, text: 'RAILROAD BALLAST', bg: '#ffffff' },
  { t0: 40.5, t1: 47.2, text: 'WEIGHT DISTRIBUTED ↓', bg: '#ffd84a' },
  { t0: 48.8, t1: 56.8, text: 'FAST DRAINAGE ✓', bg: '#8fd8ff' },
  { t0: 58.2, t1: 62.2, text: 'ROCK SOLID ✓', bg: '#7bed9f' },
  { t0: 62.6, t1: 66.2, text: 'UNSHAKEABLE RAIL ✓', bg: '#7bed9f' },
];
