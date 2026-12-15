import { Easing } from "remotion";

export const THEME = {
  colors: {
    peachBg: "#F5EAE0",
    navyBg: "#0B132B",
    accentOrange: "#E86A33",
    inkDark: "#18181B",
    offWhite: "#FAF8F5",
    mutedSlate: "#64748B",
  },
  fonts: {
    sans: '"Inter", "Montserrat", -apple-system, BlinkMacSystemFont, sans-serif',
    serifItalic: '"Playfair Display", Georgia, "Times New Roman", serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  },
  motion: {
    fps: 60,
    durationInFrames: 3120,
    width: 1080,
    height: 1920,
    smoothEasing: Easing.bezier(0.22, 1, 0.36, 1),
    springConfig: {
      damping: 18,
      stiffness: 130,
      mass: 0.9,
    },
    snappySpring: {
      damping: 16,
      stiffness: 180,
      mass: 0.7,
    },
  },
} as const;
