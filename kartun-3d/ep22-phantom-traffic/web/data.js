// PlainSight EP22 — Why Traffic Jams Happen for Literally NO Reason (Phantom Traffic Jam)
export const FPS = 30;
export const DURATION = 76.5;

export const E = {
  pigeonTap: 10.9,
  chainReact: 17.2,
  deadStop: 27.2,
  phantomLabel: 28.5,
  backWave: 34.4,
  pigeonFly: 41.2,
  bufferFix: 52.0,
  smoothGreen: 61.5,
  congrats: 64.6,
  outro: 73.2,
};

export const SHOTS = [
  // 01: Smooth 12 cars cruising around empty loop (0.0 - 9.2)
  { t0: 0.0, t1: 9.2, fov: 46, keys: [
    { t: 0.0, p: [0.0, 9.5, 11.2], l: [0.0, 0.0, 0.0] },
    { t: 9.2, p: [2.8, 8.2, 10.6], l: [0.0, 0.0, 0.0] },
  ]},
  // 02: Sleepy driver taps brake for pigeon! (9.2 - 17.2)
  { t0: 9.2, t1: 17.2, fov: 40, cut: true, keys: [
    { t: 9.2, p: [0.6, 3.2, 8.8], l: [0.2, 0.3, 4.0] },
    { t: 14.5, p: [2.4, 2.5, 7.6], l: [0.5, 0.3, 4.1] },
    { t: 17.2, p: [3.0, 2.8, 8.2], l: [0.3, 0.3, 3.8] },
  ]},
  // 03: Chain reaction slowdown -> dead stop! (17.2 - 28.2)
  { t0: 17.2, t1: 28.2, fov: 46, keys: [
    { t: 17.2, p: [3.5, 8.5, 9.5], l: [0.0, 0.0, 0.0] },
    { t: 23.0, p: [-1.5, 11.2, 8.8], l: [0.0, 0.0, 0.0] },
    { t: 28.2, p: [-0.8, 12.2, 8.2], l: [0.0, 0.0, 0.0] },
  ]},
  // 04: Phantom Traffic Jam — backward glowing red wave! (28.2 - 40.6)
  { t0: 28.2, t1: 40.6, fov: 48, cut: true, keys: [
    { t: 28.2, p: [0.0, 14.2, 5.5], l: [0.0, 0.0, 0.0] },
    { t: 35.0, p: [2.2, 13.8, 6.2], l: [0.0, 0.0, 0.0] },
    { t: 40.6, p: [3.0, 12.6, 7.5], l: [0.0, 0.0, 0.0] },
  ]},
  // 05: Pigeon flies away — traffic caused by literally nothing (40.6 - 49.4)
  { t0: 40.6, t1: 49.4, fov: 44, cut: true, keys: [
    { t: 40.6, p: [3.2, 4.2, 9.4], l: [1.0, 1.5, 2.2] },
    { t: 45.5, p: [0.0, 9.8, 10.6], l: [0.0, 0.0, 0.0] },
    { t: 49.4, p: [-1.2, 10.4, 10.2], l: [0.0, 0.0, 0.0] },
  ]},
  // 06: Steady buffer gap fix absorbs the brake ripple like a sponge! (49.4 - 64.6)
  { t0: 49.4, t1: 64.6, fov: 46, cut: true, keys: [
    { t: 49.4, p: [-2.2, 9.2, 10.4], l: [0.0, 0.0, 0.0] },
    { t: 57.5, p: [1.8, 11.4, 8.6], l: [0.0, 0.0, 0.0] },
    { t: 64.6, p: [0.0, 12.0, 8.2], l: [0.0, 0.0, 0.0] },
  ]},
  // 07: Congrats + celebration + outro (64.6 - 76.5)
  { t0: 64.6, t1: 76.5, fov: 48, cut: true, keys: [
    { t: 64.6, p: [0.0, 5.2, 9.2], l: [0.0, 0.9, 0.0] },
    { t: 71.0, p: [-2.0, 4.8, 8.4], l: [0.0, 0.9, 0.0] },
    { t: 76.5, p: [0.0, 4.2, 7.6], l: [0.0, 0.9, 0.0] },
  ]},
];

export const CHARS = {
  raka: { scale: 1, track: [
    [0.0, 9.2, 0.0, 0.0, 0.0, 'grin', 'point'],
    [17.2, 28.2, 0.0, 0.0, 0.0, 'shock', 'down'],
    [28.2, 40.6, 0.0, 0.0, 0.0, 'worry', 'hip'],
    [49.4, 64.6, 0.0, 0.0, 0.0, 'smile', 'point'],
    [64.6, 76.5, -0.8, 0.0, 0.3, 'grin', 'cheer'],
  ]},
  darto: { scale: 1, track: [
    [28.2, 40.6, 1.4, 0.0, 0.6, 'smug', 'hip'],
    [64.6, 76.5, 0.9, 0.0, 0.3, 'grin', 'cheer'],
  ]},
  ucup: { scale: 1, track: [
    [64.6, 76.5, 1.8, 0.0, -0.4, 'grin', 'cheer'],
  ]},
  lastri: { scale: 1, track: [
    [64.6, 76.5, -1.8, 0.0, -0.4, 'smile', 'wave'],
  ]},
  kiki: { scale: 0.72, track: [
    [64.6, 76.5, 0.0, 0.0, 1.1, 'grin', 'cheer'],
  ]},
};

export const LABELS = [
  { t0: 1.5, t1: 5.5, text: '12 CARS • ZERO STOPS', bg: '#7bed9f' },
  { t0: 11.2, t1: 16.5, text: '0.5S BRAKE TAP!', bg: '#ffd84a' },
  { t0: 23.0, t1: 28.0, text: 'CHAIN REACTION!', bg: '#ff9f43' },
  { t0: 28.5, t1: 34.0, text: 'PHANTOM TRAFFIC JAM', bg: '#ff7a6b' },
  { t0: 34.5, t1: 40.4, text: 'WAVE MOVES BACKWARD ←', bg: '#ff7a6b' },
  { t0: 42.5, t1: 48.0, text: 'CAUSED BY NOTHING', bg: '#ffffff' },
  { t0: 52.2, t1: 60.5, text: 'BUFFER GAP FIX', bg: '#7bed9f' },
  { t0: 61.5, t1: 64.5, text: 'SMOOTH GREEN FLOW ✓', bg: '#7bed9f' },
  { t0: 64.6, t1: 68.5, text: 'JAM DELETED ✓', bg: '#7bed9f' },
];
