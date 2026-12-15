export interface CaptionBeat {
  startSec: number;
  endSec: number;
  words: Array<{
    text: string;
    accent?: "cyan" | "amber";
  }>;
}

export interface ScaleKeyframe {
  sec: number;
  exponent: number; // e.g. 0 -> 10^0 m, -10 -> 10^-10 m
  label: string;
}

export const SHORTS_FPS = 60;
export const SHORTS_DURATION_SEC = 40.5;
export const SHORTS_DURATION_FRAMES = Math.ceil(
  SHORTS_DURATION_SEC * SHORTS_FPS,
);

export const SCALE_KEYFRAMES: ScaleKeyframe[] = [
  { sec: 0, exponent: 0, label: "MACRO // SURFACE" },
  { sec: 5.5, exponent: -4, label: "MICRO // TEXTURE" },
  { sec: 10.5, exponent: -6, label: "CELLULAR // LATTICE" },
  { sec: 14.5, exponent: -10, label: "ATOMIC // ORBITAL" },
  { sec: 25.0, exponent: -10, label: "FORCE // REPULSION" },
  { sec: 35.0, exponent: -9, label: "NANOSCALE // GAP" },
];

export const NEVER_TOUCHED_CAPTIONS: CaptionBeat[] = [
  {
    startSec: 0.2,
    endSec: 1.6,
    words: [{ text: "WAIT..." }],
  },
  {
    startSec: 1.6,
    endSec: 3.4,
    words: [
      { text: "YOU'VE" },
      { text: "NEVER", accent: "amber" },
      { text: "TOUCHED" },
    ],
  },
  {
    startSec: 3.4,
    endSec: 5.3,
    words: [
      { text: "ANYTHING", accent: "cyan" },
      { text: "IN YOUR LIFE." },
    ],
  },
  {
    startSec: 5.8,
    endSec: 7.4,
    words: [{ text: "SERIOUSLY." }],
  },
  {
    startSec: 7.4,
    endSec: 9.6,
    words: [
      { text: "LOOK AT" },
      { text: "YOUR HAND", accent: "cyan" },
      { text: "NOW." },
    ],
  },
  {
    startSec: 9.6,
    endSec: 12.2,
    words: [
      { text: "ZOOM PAST" },
      { text: "YOUR SKIN...", accent: "cyan" },
    ],
  },
  {
    startSec: 12.2,
    endSec: 14.6,
    words: [
      { text: "PAST" },
      { text: "YOUR CELLS...", accent: "cyan" },
    ],
  },
  {
    startSec: 14.6,
    endSec: 17.6,
    words: [
      { text: "DOWN TO THE" },
      { text: "ATOMS.", accent: "amber" },
    ],
  },
  {
    startSec: 18.0,
    endSec: 21.4,
    words: [
      { text: "EACH ATOM" },
      { text: "HAS" },
      { text: "ELECTRONS", accent: "cyan" },
    ],
  },
  {
    startSec: 21.4,
    endSec: 24.4,
    words: [
      { text: "WITH A" },
      { text: "NEGATIVE", accent: "amber" },
      { text: "CHARGE." },
    ],
  },
  {
    startSec: 24.8,
    endSec: 27.8,
    words: [
      { text: "WHEN YOU" },
      { text: "TOUCH A TABLE", accent: "cyan" },
    ],
  },
  {
    startSec: 27.8,
    endSec: 31.2,
    words: [
      { text: "THE ELECTRONS" },
      { text: "REPEL", accent: "amber" },
      { text: "EACH OTHER" },
    ],
  },
  {
    startSec: 31.2,
    endSec: 34.2,
    words: [
      { text: "LIKE TWO" },
      { text: "MAGNETS", accent: "amber" },
      { text: "PUSHING APART." },
    ],
  },
  {
    startSec: 34.6,
    endSec: 37.8,
    words: [
      { text: "YOU'RE ACTUALLY" },
      { text: "HOVERING", accent: "cyan" },
    ],
  },
  {
    startSec: 37.8,
    endSec: 40.3,
    words: [
      { text: "0.1 NANOMETERS", accent: "amber" },
      { text: "ABOVE IT." },
    ],
  },
];
