import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { CameraMotionBlur } from "@remotion/motion-blur";
import day14Manifest from "./data/day14Manifest.json";

interface WordTiming {
  word: string;
  startSec: number;
  endSec: number;
}

interface CaptionPhrase {
  words: WordTiming[];
  start: number;
  end: number;
}

const SANS_FONT = "'Inter', 'Plus Jakarta Sans', 'Montserrat', -apple-system, sans-serif";
const SERIF_FONT = "'Playfair Display', 'Georgia', serif";

const ORANGE = "#E86A33";
const RED_ORANGE = "#F97316";
const CYAN = "#38BDF8";
const GOLD = "#FBBF24";
const CREAM_INK = "#FAF8F5";
const SLATE_DEAD = "#475569";
const NAVY_WARM = "#0B132B";
const NAVY_STORM = "#070D1F";

const WHIP_EASE = Easing.bezier(0.22, 1, 0.36, 1);

const EMPHASIS_WORDS = new Set([
  "quit",
  "day",
  "14",
  "lazy",
  "dopamine",
  "dopamine—a",
  "surge",
  "effortless",
  "crashes",
  "basal",
  "ganglia",
  "ganglia—hasn't",
  "rewiring",
  "biological",
  "gap",
  "zero",
  "autopilot",
  "dies",
  "survive",
  "shrink",
  "easy",
  "wiring",
]);

function buildPhrases(words: WordTiming[]): CaptionPhrase[] {
  const phrases: CaptionPhrase[] = [];
  let i = 0;
  while (i < words.length) {
    const chunk: WordTiming[] = [];
    for (let k = 0; k < 3 && i + k < words.length; k++) {
      const w = words[i + k];
      chunk.push(w);
      if (w.word.endsWith(".") || w.word.endsWith("?") || w.word.endsWith(":")) {
        break;
      }
      if (w.word.endsWith(",") && chunk.length >= 2) {
        break;
      }
    }
    const start = chunk[0].startSec;
    const nextWord = words[i + chunk.length];
    const rawEnd = chunk[chunk.length - 1].endSec;
    const end = nextWord ? Math.min(rawEnd + 0.12, nextWord.startSec) : rawEnd + 0.25;
    phrases.push({ words: chunk, start, end });
    i += chunk.length;
  }
  return phrases;
}

const glassCardStyle: React.CSSProperties = {
  backgroundColor: "rgba(15, 23, 42, 0.80)",
  border: "1px solid rgba(255, 255, 255, 0.14)",
  borderRadius: 28,
  boxShadow: "0 24px 60px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.08)",
  backdropFilter: "blur(14px)",
};

const SPARKS = Array.from({ length: 20 }).map((_, i) => ({
  x: ((i * 179) % 980) + 50,
  y: ((i * 263) % 1760) + 80,
  size: 4 + (i % 4) * 2,
  speed: 0.7 + (i % 5) * 0.25,
  color: i % 3 === 0 ? "rgba(232,106,51,0.55)" : i % 3 === 1 ? "rgba(56,189,248,0.45)" : "rgba(251,191,36,0.45)",
}));

const RAIN_DROPS = Array.from({ length: 42 }).map((_, i) => ({
  x: ((i * 197) % 1240) - 80,
  yOffset: (i * 317) % 1920,
  len: 46 + (i % 4) * 22,
  speed: 24 + (i % 5) * 5,
  opacity: 0.18 + (i % 4) * 0.08,
}));

function padDay(n: number): string {
  const rounded = Math.max(1, Math.round(n));
  return rounded < 10 ? `0${rounded}` : `${rounded}`;
}

const Day14Content: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;

  const lines = useMemo(() => {
    const map: Record<string, (typeof day14Manifest.lines)[number]> = {};
    for (const l of day14Manifest.lines) {
      map[l.id] = l;
    }
    return map;
  }, []);

  // Scene & beat frame anchors
  const fS1End = Math.round(lines["01b"].endSec * fps);
  const fFracture = Math.round((lines["01a"].endSec - 0.55) * fps);
  const fNotLazy = Math.round(lines["01b"].startSec * fps);

  const fS2 = Math.round(lines["02a"].startSec * fps);
  const fS2Peak = Math.round((lines["02a"].startSec + 4.4) * fps);

  const fS3 = Math.round(lines["03a"].startSec * fps);
  const fS3Crash = Math.round((lines["03a"].startSec + 1.8) * fps);
  const fS3Basal = Math.round(lines["03b"].startSec * fps);

  const fS4 = Math.round(lines["04a"].startSec * fps);
  const fS4Dies = Math.round(lines["04b"].startSec * fps);

  const fS5 = Math.round(lines["05a"].startSec * fps);
  const fShrink = Math.round(lines["05b"].startSec * fps);
  const fPayoffText = Math.round((lines["05b"].startSec + 2.35) * fps);
  const fPayoffBeat2 = Math.round((lines["05b"].startSec + 4.35) * fps);
  const fWatermark = Math.max(fPayoffText, durationInFrames - Math.round(1.5 * fps));

  const phrases = useMemo(() => buildPhrases(day14Manifest.words as WordTiming[]), []);
  const activePhrase = phrases.find((p) => t >= p.start - 0.04 && t <= p.end);

  // Environmental storytelling: Warm Navy -> Cold Storm -> Luminous Autopilot Horizon
  const stormFactor =
    frame < fS3 - 10
      ? 0
      : frame < fShrink
      ? interpolate(frame, [fS3 - 10, fS3 + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
      : interpolate(frame, [fShrink, fShrink + 26], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const horizonFactor = interpolate(frame, [fShrink, fShrink + 32], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // 3-layer parallax drift
  const bgShiftY = interpolate(frame, [0, durationInFrames], [0, -140]);
  const midShiftX = Math.sin(frame * 0.015) * 24;

  // Live DAY XX counter across scenes
  let dayValue = 1;
  if (frame < fS2) {
    dayValue = interpolate(frame, [4, fFracture], [1, 14], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
  } else if (frame < fS3) {
    dayValue = interpolate(frame, [fS2, fS3 - 15], [1, 7], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  } else if (frame < fShrink) {
    dayValue = 14;
  } else {
    dayValue =
      frame < fPayoffText - 10
        ? interpolate(frame, [fShrink, fShrink + 42], [14, 66], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.out(Easing.cubic),
          })
        : interpolate(frame, [fPayoffText - 10, fPayoffText + 26], [66, 365], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.out(Easing.cubic),
          });
  }

  // Scene 1: Whip-in + fracture shake
  const s1In = interpolate(frame, [0, 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const s1Out = interpolate(frame, [fS2 - 14, fS2], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s1Shake =
    frame >= fFracture && frame < fFracture + 16
      ? Math.sin((frame - fFracture) * 2.1) * interpolate(frame, [fFracture, fFracture + 16], [10, 0])
      : 0;
  const quitPop = spring({ frame: Math.max(0, frame - fFracture), fps, config: { damping: 14, stiffness: 210 } });
  const notLazyPop = spring({ frame: Math.max(0, frame - fNotLazy), fps, config: { damping: 14, stiffness: 190 } });

  // Scene 2: Brain Chemistry Card
  const s2In = interpolate(frame, [fS2, fS2 + 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const s2Out = interpolate(frame, [fS3 - 14, fS3], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const dopaDraw = interpolate(frame, [fS2 + 12, fS2Peak], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const dopaPct = Math.round(
    interpolate(frame, [fS2 + 12, fS2Peak], [28, 98], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
  );
  const noveltyPop = spring({ frame: Math.max(0, frame - (fS2Peak - 14)), fps, config: { damping: 14, stiffness: 190 } });

  // Scene 3: 2.5D Isometric Neural Stage + Rainstorm
  const s3In = interpolate(frame, [fS3, fS3 + 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const s3Out = interpolate(frame, [fS4 - 14, fS4], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s3DopaLevel = interpolate(frame, [fS3 + 10, fS3Crash + 24], [88, 12], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const s3BasalPct = Math.round(
    interpolate(frame, [fS3Basal, fS4 - 18], [14, 35], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
  );
  const s3BasalDashOffset = interpolate(frame, [fS3, fS4], [0, -220]);

  // Scene 4: The Biological Gap + Motivation Dies
  const s4In = interpolate(frame, [fS4, fS4 + 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const s4Out = interpolate(frame, [fS5 - 14, fS5], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const diesFade = interpolate(frame, [fS4Dies, fS4Dies + 24], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Scene 5: Habit Goal Slider -> Tiny Habit -> Highway -> Kinetic Payoff
  const s5In = interpolate(frame, [fS5, fS5 + 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const s5CardOut = interpolate(frame, [fPayoffText - 14, fPayoffText], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const shrinkSlider = interpolate(frame, [fShrink, fShrink + 26], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const highwayFuse = interpolate(frame, [fShrink + 12, fShrink + 52], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // Kinetic Payoff Beats (Scene 5 finale)
  const beat1In = interpolate(frame, [fPayoffText, fPayoffText + 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const beat1Out = interpolate(frame, [fPayoffBeat2 - 14, fPayoffBeat2], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const beat2In = interpolate(frame, [fPayoffBeat2, fPayoffBeat2 + 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const wmOp = interpolate(frame, [fWatermark, fWatermark + 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Top persistent editorial headline (hidden during finale kinetic payoff)
  const headlineIn = interpolate(frame, [0, 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const headlineOp =
    headlineIn *
    interpolate(frame, [fPayoffText - 16, fPayoffText], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

  // Day Pill visibility (visible across all visual race scenes, fades out on kinetic payoff)
  const dayPillOp = interpolate(frame, [fPayoffText - 14, fPayoffText], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const bgColor = stormFactor > 0.5 ? NAVY_STORM : NAVY_WARM;

  return (
    <AbsoluteFill style={{ backgroundColor: bgColor, overflow: "hidden" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@700;800&family=Playfair+Display:ital,wght@0,700;1,700&display=swap');
      `}</style>

      {/* LAYER 1: DYNAMIC ENVIRONMENTAL ATMOSPHERE */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: NAVY_STORM,
          opacity: stormFactor * 0.92,
          pointerEvents: "none",
        }}
      />
      {/* Warm / Cyan Glows (fade down in storm, bloom in horizon) */}
      <div
        style={{
          position: "absolute",
          top: -160 + bgShiftY * 0.4,
          right: -160,
          width: 780,
          height: 780,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(232,106,51,0.20) 0%, rgba(232,106,51,0) 70%)",
          opacity: 1 - stormFactor * 0.85,
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: -200 - bgShiftY * 0.3,
          left: -160,
          width: 820,
          height: 820,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(56,189,248,0.16) 0%, rgba(56,189,248,0) 70%)",
          opacity: 1 - stormFactor * 0.65 + horizonFactor * 0.4,
          pointerEvents: "none",
        }}
      />
      {/* Autopilot Cyan-Gold Horizon Glow (Scene 5) */}
      {horizonFactor > 0.01 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse 90% 45% at 50% 62%, rgba(56,189,248,0.22) 0%, rgba(251,191,36,0.12) 42%, rgba(11,19,43,0) 78%)",
            opacity: horizonFactor,
            pointerEvents: "none",
          }}
        />
      )}

      {/* Rising Sparks (Day 1-10 & Autopilot) */}
      {stormFactor < 0.85 &&
        SPARKS.map((p, idx) => (
          <div
            key={`spark-${idx}`}
            style={{
              position: "absolute",
              left: p.x,
              top: (p.y - frame * p.speed * 1.4 + 1920) % 1920,
              width: p.size,
              height: p.size,
              borderRadius: "50%",
              backgroundColor: p.color,
              opacity: (1 - stormFactor) * 0.85,
              pointerEvents: "none",
            }}
          />
        ))}

      {/* Diagonal SVG Rainstorm + Fog Drift (Scenes 3–4) */}
      {stormFactor > 0.02 && (
        <AbsoluteFill style={{ opacity: stormFactor, pointerEvents: "none" }}>
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "radial-gradient(ellipse 110% 45% at 50% 58%, rgba(148,163,184,0.10) 0%, rgba(7,13,31,0) 72%)",
              transform: `translateX(${Math.sin(frame * 0.02) * 36}px)`,
            }}
          />
          <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
            {RAIN_DROPS.map((d, i) => {
              const y = ((d.yOffset + frame * d.speed) % 2100) - 100;
              const x = d.x - ((frame * d.speed * 0.28) % 240);
              return (
                <line
                  key={`rain-${i}`}
                  x1={x}
                  y1={y}
                  x2={x - d.len * 0.28}
                  y2={y + d.len}
                  stroke="#94A3B8"
                  strokeWidth={2}
                  strokeLinecap="round"
                  opacity={d.opacity}
                />
              );
            })}
          </svg>
        </AbsoluteFill>
      )}

      {/* LAYER 2: BLURRED FROSTED GLASS SKELETON CARDS (Parallax Mid-Back) */}
      <div
        style={{
          position: "absolute",
          top: 470 + bgShiftY * 0.22,
          left: -70 + midShiftX * 0.8,
          width: 340,
          height: 220,
          borderRadius: 24,
          backgroundColor: "rgba(30, 41, 59, 0.45)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          opacity: 0.26,
          filter: "blur(4px)",
          padding: 28,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          pointerEvents: "none",
        }}
      >
        <div style={{ width: "48%", height: 12, borderRadius: 6, backgroundColor: "rgba(255,255,255,0.22)" }} />
        <div style={{ display: "flex", alignItems: "flex-end", gap: 10, height: 92 }}>
          {[42, 74, 92, 30, 22, 58, 86, 96].map((h, idx) => (
            <div
              key={idx}
              style={{
                flex: 1,
                height: `${h}%`,
                borderRadius: 6,
                backgroundColor: idx < 3 ? "rgba(232,106,51,0.55)" : "rgba(56,189,248,0.35)",
              }}
            />
          ))}
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          bottom: 430 - bgShiftY * 0.25,
          right: -75 - midShiftX * 0.7,
          width: 350,
          height: 205,
          borderRadius: 24,
          backgroundColor: "rgba(30, 41, 59, 0.45)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          opacity: 0.24,
          filter: "blur(5px)",
          padding: 26,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          pointerEvents: "none",
        }}
      >
        <div style={{ width: "55%", height: 12, borderRadius: 6, backgroundColor: "rgba(56,189,248,0.38)" }} />
        <svg width="100%" height="90" viewBox="0 0 280 90">
          <path
            d="M 0 70 Q 50 15, 110 55 T 210 30 T 280 18"
            fill="none"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth={5}
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* LIVE ESCALATING DAY COUNTER PILL (Upper-Middle Safe Zone) */}
      {dayPillOp > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 355,
            left: 0,
            right: 0,
            display: "flex",
            justifyContent: "center",
            opacity: dayPillOp,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 14,
              padding: "12px 28px",
              borderRadius: 999,
              backgroundColor: "rgba(15, 23, 42, 0.88)",
              border: `1.5px solid ${stormFactor > 0.5 ? "rgba(249,115,22,0.55)" : horizonFactor > 0.4 ? "rgba(56,189,248,0.65)" : "rgba(255,255,255,0.18)"}`,
              boxShadow: "0 12px 32px rgba(0,0,0,0.35)",
            }}
          >
            <div
              style={{
                width: 11,
                height: 11,
                borderRadius: "50%",
                backgroundColor: stormFactor > 0.5 ? RED_ORANGE : horizonFactor > 0.4 ? CYAN : ORANGE,
              }}
            />
            <span
              style={{
                fontFamily: SANS_FONT,
                fontWeight: 800,
                fontSize: 28,
                letterSpacing: "0.08em",
                color: CREAM_INK,
              }}
            >
              DAY {padDay(dayValue)}
            </span>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SCENE 1: THE DAY 14 HOOK & SPLIT-PATH TRACKER CARD (0s .. 8.0s)       */}
      {/* ===================================================================== */}
      {frame < fS2 && (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            opacity: s1Out,
            transform: `translateX(${(1 - s1In) * 140 + s1Shake}px) scale(${0.95 + s1In * 0.05})`,
          }}
        >
          <div
            style={{
              ...glassCardStyle,
              width: 900,
              padding: "46px 46px 44px",
              display: "flex",
              flexDirection: "column",
              gap: 30,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 24,
                  letterSpacing: "0.08em",
                  color: "rgba(250,248,245,0.65)",
                }}
              >
                SPLIT-PATH HABIT RACE
              </span>
              <span
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 22,
                  color: ORANGE,
                  letterSpacing: "0.05em",
                }}
              >
                DAY 01 → DAY 14
              </span>
            </div>

            {/* Parallel Race Tracks */}
            {(() => {
              const motiPct = interpolate(frame, [4, fFracture], [8, 56], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.out(Easing.cubic),
              });
              const habitPct = interpolate(frame, [4, fS1End], [6, 38], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });
              const hitFracture = frame >= fFracture;

              return (
                <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
                  {/* Track 1: MOTIVATION */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 24, color: ORANGE }}>
                        MOTIVATION
                      </span>
                      {hitFracture && (
                        <div
                          style={{
                            transform: `scale(${quitPop})`,
                            padding: "6px 16px",
                            borderRadius: 999,
                            backgroundColor: "rgba(249,115,22,0.18)",
                            border: "1.5px solid #F97316",
                            fontFamily: SANS_FONT,
                            fontWeight: 800,
                            fontSize: 20,
                            color: "#FDBA74",
                          }}
                        >
                          QUIT: DAY 14
                        </div>
                      )}
                    </div>
                    <div
                      style={{
                        position: "relative",
                        height: 30,
                        borderRadius: 999,
                        backgroundColor: "rgba(255,255,255,0.08)",
                        overflow: "visible",
                      }}
                    >
                      <div
                        style={{
                          width: `${motiPct}%`,
                          height: "100%",
                          borderRadius: 999,
                          background: hitFracture
                            ? "linear-gradient(90deg, #E86A33 0%, #EF4444 100%)"
                            : "linear-gradient(90deg, #E86A33 0%, #FBBF24 100%)",
                          boxShadow: "0 0 22px rgba(232,106,51,0.55)",
                        }}
                      />
                      {/* Glowing Fracture Line at 56% */}
                      <div
                        style={{
                          position: "absolute",
                          left: "56%",
                          top: -12,
                          bottom: -12,
                          width: 4,
                          backgroundColor: hitFracture ? "#EF4444" : "rgba(255,255,255,0.22)",
                          boxShadow: hitFracture ? "0 0 18px #EF4444" : "none",
                          borderRadius: 2,
                        }}
                      />
                    </div>
                  </div>

                  {/* Track 2: HABIT */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 24, color: CYAN }}>
                        HABIT SYSTEM
                      </span>
                      <span style={{ fontFamily: SANS_FONT, fontWeight: 700, fontSize: 20, color: "rgba(56,189,248,0.8)" }}>
                        STEADY
                      </span>
                    </div>
                    <div
                      style={{
                        position: "relative",
                        height: 30,
                        borderRadius: 999,
                        backgroundColor: "rgba(255,255,255,0.08)",
                      }}
                    >
                      <div
                        style={{
                          width: `${habitPct}%`,
                          height: "100%",
                          borderRadius: 999,
                          background: "linear-gradient(90deg, #0284C7 0%, #38BDF8 100%)",
                          boxShadow: "0 0 18px rgba(56,189,248,0.45)",
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Stamp Badge on "not because you're lazy." */}
            {frame >= fNotLazy && (
              <div
                style={{
                  alignSelf: "center",
                  transform: `scale(${notLazyPop})`,
                  padding: "14px 32px",
                  borderRadius: 18,
                  backgroundColor: "rgba(56,189,248,0.14)",
                  border: "2px solid rgba(56,189,248,0.65)",
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 26,
                  letterSpacing: "0.08em",
                  color: CREAM_INK,
                }}
              >
                NOT LAZINESS • BIOLOGY
              </div>
            )}
          </div>
        </AbsoluteFill>
      )}

      {/* ===================================================================== */}
      {/* SCENE 2: LIVE BRAIN CHEMISTRY CARD — DOPAMINE SURGE (8.2s .. 18.3s)   */}
      {/* ===================================================================== */}
      {frame >= fS2 - 4 && frame < fS3 + 4 && (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            opacity: s2In * s2Out,
            transform: `scale(${0.90 + s2In * 0.10})`,
          }}
        >
          <div
            style={{
              ...glassCardStyle,
              width: 900,
              padding: "42px 46px 40px",
              display: "flex",
              flexDirection: "column",
              gap: 24,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 22, letterSpacing: "0.08em", color: "rgba(250,248,245,0.60)" }}>
                  BRAIN CHEMISTRY
                </div>
                <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 38, color: ORANGE, marginTop: 4 }}>
                  DOPAMINE {dopaPct}%
                </div>
              </div>
              <div
                style={{
                  transform: `scale(${noveltyPop})`,
                  padding: "12px 24px",
                  borderRadius: 999,
                  backgroundColor: "rgba(232,106,51,0.18)",
                  border: "1.5px solid #E86A33",
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 22,
                  color: "#FDBA74",
                }}
              >
                NOVELTY BOOST: HIGH
              </div>
            </div>

            {/* Radiant Dopamine Curve SVG */}
            <svg width={808} height={270} viewBox="0 0 808 270">
              <defs>
                <linearGradient id="dopaGrad" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0%" stopColor="#E86A33" />
                  <stop offset="100%" stopColor="#FBBF24" />
                </linearGradient>
                <linearGradient id="dopaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgba(232,106,51,0.34)" />
                  <stop offset="100%" stopColor="rgba(232,106,51,0)" />
                </linearGradient>
              </defs>
              {/* Subtle horizontal grid */}
              {[50, 120, 190].map((y) => (
                <line key={y} x1={0} y1={y} x2={808} y2={y} stroke="rgba(255,255,255,0.08)" strokeWidth={1.5} />
              ))}
              <path
                d="M 24 236 C 170 230, 320 190, 470 98 C 575 34, 680 28, 780 26"
                fill="none"
                stroke="url(#dopaGrad)"
                strokeWidth={10}
                strokeLinecap="round"
                strokeDasharray={920}
                strokeDashoffset={920 * dopaDraw}
              />
              {dopaDraw < 0.15 && (
                <circle cx={780} cy={26} r={14} fill={GOLD} stroke={CREAM_INK} strokeWidth={4} />
              )}
            </svg>

            {/* Effortless Twin Tracks Footer */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: 6 }}>
              <span style={{ fontFamily: SANS_FONT, fontWeight: 700, fontSize: 22, color: CREAM_INK }}>
                98% PEAK EXCITEMENT
              </span>
              <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, fontSize: 26, color: ORANGE }}>
                feels effortless
              </span>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* ===================================================================== */}
      {/* SCENE 3: 2.5D ISOMETRIC NEURAL STAGE & RAINSTORM (18.5s .. 31.6s)     */}
      {/* ===================================================================== */}
      {frame >= fS3 - 4 && frame < fS4 + 4 && (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            opacity: s3In * s3Out,
            transform: `scale(${0.92 + s3In * 0.08})`,
          }}
        >
          <div style={{ width: 920, display: "flex", flexDirection: "column", alignItems: "center", gap: 32 }}>
            {/* Top Telemetry Readout */}
            <div style={{ display: "flex", gap: 24, width: "100%", justifyContent: "center" }}>
              <div
                style={{
                  ...glassCardStyle,
                  flex: 1,
                  padding: "22px 28px",
                  borderColor: "rgba(232,106,51,0.45)",
                }}
              >
                <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 20, color: ORANGE }}>
                  DOPAMINE
                </div>
                <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 44, color: CREAM_INK, marginTop: 4 }}>
                  {Math.round(s3DopaLevel)}%
                </div>
              </div>
              <div
                style={{
                  ...glassCardStyle,
                  flex: 1,
                  padding: "22px 28px",
                  borderColor: "rgba(56,189,248,0.45)",
                }}
              >
                <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 20, color: CYAN }}>
                  BASAL GANGLIA
                </div>
                <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 44, color: CREAM_INK, marginTop: 4 }}>
                  {s3BasalPct}% WIRED
                </div>
              </div>
            </div>

            {/* 2.5D Isometric Neural Stage */}
            <div
              style={{
                width: 820,
                height: 410,
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                transform: "perspective(1200px) rotateX(52deg) rotateZ(-24deg)",
                transformStyle: "preserve-3d",
              }}
            >
              <div
                style={{
                  ...glassCardStyle,
                  width: 760,
                  height: 360,
                  padding: 36,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-around",
                  backgroundColor: "rgba(10, 18, 38, 0.88)",
                  border: "2px solid rgba(56,189,248,0.28)",
                }}
              >
                {/* Node 1: DOPAMINE CRASHING */}
                <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
                  <div
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: "50%",
                      backgroundColor: ORANGE,
                      opacity: Math.max(0.25, s3DopaLevel / 100),
                      boxShadow: `0 0 18px ${ORANGE}`,
                    }}
                  />
                  <div style={{ flex: 1, height: 18, borderRadius: 9, backgroundColor: "rgba(255,255,255,0.08)" }}>
                    <div
                      style={{
                        width: `${s3DopaLevel}%`,
                        height: "100%",
                        borderRadius: 9,
                        backgroundColor: ORANGE,
                        opacity: 0.85,
                      }}
                    />
                  </div>
                </div>

                {/* Node 2: BASAL GANGLIA DASHED REWIRING */}
                <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
                  <div
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: "50%",
                      backgroundColor: CYAN,
                      boxShadow: `0 0 22px ${CYAN}`,
                    }}
                  />
                  <svg width={620} height={42} viewBox="0 0 620 42">
                    <line
                      x1={0}
                      y1={21}
                      x2={620}
                      y2={21}
                      stroke="rgba(56,189,248,0.18)"
                      strokeWidth={10}
                      strokeLinecap="round"
                    />
                    <line
                      x1={0}
                      y1={21}
                      x2={(620 * s3BasalPct) / 100 + 160}
                      y2={21}
                      stroke={CYAN}
                      strokeWidth={10}
                      strokeDasharray="24 18"
                      strokeDashoffset={s3BasalDashOffset}
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* ===================================================================== */}
      {/* SCENE 4: THE BIOLOGICAL GAP & MOTIVATION DIES (31.8s .. 40.3s)        */}
      {/* ===================================================================== */}
      {frame >= fS4 - 4 && frame < fS5 + 4 && (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            opacity: s4In * s4Out,
            transform: `scale(${0.92 + s4In * 0.08})`,
          }}
        >
          <div
            style={{
              ...glassCardStyle,
              width: 900,
              padding: "46px 46px 44px",
              display: "flex",
              flexDirection: "column",
              gap: 30,
              backgroundColor: "rgba(10, 15, 30, 0.88)",
            }}
          >
            {/* Crashed Motivation Bar */}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 24,
                    color: diesFade > 0.5 ? SLATE_DEAD : ORANGE,
                  }}
                >
                  MOTIVATION (DOPAMINE)
                </span>
                <span
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 24,
                    color: diesFade > 0.5 ? SLATE_DEAD : ORANGE,
                  }}
                >
                  {Math.round(interpolate(diesFade, [0, 1], [12, 0]))}%
                </span>
              </div>
              <div style={{ height: 26, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.06)", position: "relative" }}>
                <div
                  style={{
                    width: `${interpolate(diesFade, [0, 1], [12, 0])}%`,
                    height: "100%",
                    borderRadius: 999,
                    backgroundColor: diesFade > 0.5 ? SLATE_DEAD : ORANGE,
                    opacity: interpolate(diesFade, [0, 1], [0.95, 0.25]),
                  }}
                />
              </div>
            </div>

            {/* Glowing Bracket Pill: THE BIOLOGICAL GAP */}
            <div
              style={{
                borderTop: "2px dashed rgba(249,115,22,0.45)",
                borderBottom: "2px dashed rgba(56,189,248,0.45)",
                padding: "26px 0",
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <div
                style={{
                  padding: "14px 36px",
                  borderRadius: 999,
                  backgroundColor: "rgba(249,115,22,0.14)",
                  border: "2px solid rgba(249,115,22,0.65)",
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 30,
                  letterSpacing: "0.08em",
                  color: CREAM_INK,
                  boxShadow: "0 0 32px rgba(249,115,22,0.22)",
                }}
              >
                THE BIOLOGICAL GAP
              </div>
            </div>

            {/* Unfinished Autopilot Bar */}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 24, color: CYAN }}>
                  AUTOPILOT (BASAL GANGLIA)
                </span>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 24, color: CYAN }}>
                  35%
                </span>
              </div>
              <div style={{ height: 26, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.06)" }}>
                <div
                  style={{
                    width: "35%",
                    height: "100%",
                    borderRadius: 999,
                    background: "linear-gradient(90deg, #0284C7 0%, #38BDF8 100%)",
                    opacity: 0.75,
                  }}
                />
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* ===================================================================== */}
      {/* SCENE 5A: SHRINK THE HABIT SLIDER -> 100% AUTOPILOT HIGHWAY           */}
      {/* ===================================================================== */}
      {frame >= fS5 - 4 && frame < fPayoffText + 6 && (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            opacity: s5In * s5CardOut,
            transform: `scale(${0.92 + s5In * 0.08})`,
          }}
        >
          <div
            style={{
              ...glassCardStyle,
              width: 900,
              padding: "46px 46px 44px",
              display: "flex",
              flexDirection: "column",
              gap: 32,
              borderColor: "rgba(56,189,248,0.38)",
            }}
          >
            {/* Habit Goal Slider */}
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 22, letterSpacing: "0.08em", color: "rgba(250,248,245,0.65)" }}>
                  HABIT GOAL SIZE
                </span>
                <span
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 28,
                    color: shrinkSlider > 0.5 ? CYAN : ORANGE,
                  }}
                >
                  {shrinkSlider > 0.5 ? "TINY HABIT (2 MIN)" : "BIG GOAL (60 MIN)"}
                </span>
              </div>

              <div
                style={{
                  position: "relative",
                  height: 30,
                  borderRadius: 999,
                  backgroundColor: "rgba(255,255,255,0.08)",
                }}
              >
                <div
                  style={{
                    width: `${interpolate(shrinkSlider, [0, 1], [88, 16])}%`,
                    height: "100%",
                    borderRadius: 999,
                    background:
                      shrinkSlider > 0.5
                        ? "linear-gradient(90deg, #0284C7 0%, #38BDF8 100%)"
                        : "linear-gradient(90deg, #E86A33 0%, #FBBF24 100%)",
                    boxShadow: shrinkSlider > 0.5 ? "0 0 24px rgba(56,189,248,0.65)" : "none",
                  }}
                />
              </div>
            </div>

            {/* Blazing Neural Highway (35% -> 100% AUTOPILOT) */}
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 24, color: CREAM_INK }}>
                  NEURAL WIRING
                </span>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 26, color: CYAN }}>
                  {Math.round(interpolate(highwayFuse, [0, 1], [35, 100]))}% AUTOPILOT
                </span>
              </div>
              <div style={{ height: 34, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.08)" }}>
                <div
                  style={{
                    width: `${interpolate(highwayFuse, [0, 1], [35, 100])}%`,
                    height: "100%",
                    borderRadius: 999,
                    background: "linear-gradient(90deg, #38BDF8 0%, #E86A33 55%, #FBBF24 100%)",
                    boxShadow: "0 0 28px rgba(56,189,248,0.55)",
                  }}
                />
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* ===================================================================== */}
      {/* SCENE 5B: MASKED KINETIC PAYOFF & EDITORIAL WATERMARK                 */}
      {/* ===================================================================== */}
      {frame >= fPayoffText && (
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          {/* Softly pulsing neural rings behind payoff typography */}
          {[0, 1, 2].map((r) => {
            const pulse = 1 + 0.05 * Math.sin(frame * 0.08 + r * 1.4);
            return (
              <div
                key={`ring-${r}`}
                style={{
                  position: "absolute",
                  width: 440 + r * 180,
                  height: 440 + r * 180,
                  borderRadius: "50%",
                  border: `1.5px solid ${r % 2 === 0 ? "rgba(56,189,248,0.22)" : "rgba(232,106,51,0.20)"}`,
                  transform: `scale(${pulse})`,
                  pointerEvents: "none",
                }}
              />
            );
          })}

          {frame < fPayoffBeat2 && (
            <div
              style={{
                opacity: beat1In * beat1Out,
                clipPath: `inset(0 ${Math.round((1 - beat1In) * 100)}% 0 0)`,
                fontFamily: SANS_FONT,
                fontWeight: 800,
                fontSize: 70,
                lineHeight: 1.2,
                color: CREAM_INK,
                textAlign: "center",
                padding: "0 90px",
              }}
            >
              Make it{" "}
              <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE }}>
                too easy
              </span>{" "}
              to skip.
            </div>
          )}

          {frame >= fPayoffBeat2 && (
            <div
              style={{
                opacity: beat2In,
                clipPath: `inset(0 ${Math.round((1 - beat2In) * 100)}% 0 0)`,
                fontFamily: SANS_FONT,
                fontWeight: 800,
                fontSize: 70,
                lineHeight: 1.24,
                color: CREAM_INK,
                textAlign: "center",
                padding: "0 80px",
              }}
            >
              <div>Shrink the habit.</div>
              <div>
                <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE }}>
                  Finish the wiring.
                </span>
              </div>
            </div>
          )}

          {/* Subtle Closing PlainSight Wordmark in Final 1.5s */}
          {frame >= fWatermark && (
            <div
              style={{
                position: "absolute",
                top: 170,
                opacity: wmOp,
                display: "inline-flex",
                alignItems: "baseline",
                fontSize: 52,
                lineHeight: 1,
                letterSpacing: "-0.02em",
              }}
            >
              <span style={{ fontFamily: SANS_FONT, fontWeight: 800, color: CREAM_INK }}>
                Pla
                <span style={{ position: "relative", display: "inline-block" }}>
                  ı
                  <span
                    style={{
                      position: "absolute",
                      top: 4,
                      left: "50%",
                      transform: "translateX(-50%)",
                      width: 10,
                      height: 10,
                      borderRadius: "50%",
                      backgroundColor: ORANGE,
                    }}
                  />
                </span>
                n
              </span>
              <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE, marginLeft: 2 }}>
                Sight
              </span>
            </div>
          )}
        </AbsoluteFill>
      )}

      {/* TOP PERSISTENT EDITORIAL HEADLINE */}
      {headlineOp > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 170,
            left: 64,
            right: 64,
            textAlign: "center",
            opacity: headlineOp,
            clipPath: `inset(0 ${Math.round((1 - headlineIn) * 100)}% 0 0)`,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              fontFamily: SANS_FONT,
              fontWeight: 800,
              fontSize: 50,
              lineHeight: 1.18,
              letterSpacing: "-0.02em",
              color: CREAM_INK,
            }}
          >
            <div>Why You Always Quit</div>
            <div>
              on{" "}
              <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE }}>
                Day 14
              </span>
            </div>
          </div>
        </div>
      )}

      {/* WORD-BY-WORD CAPTIONS (hidden cleanly right before Scene 5's center kinetic typography) */}
      {activePhrase && frame < fPayoffText - 8 && (
        <div
          style={{
            position: "absolute",
            bottom: 320,
            left: 72,
            right: 72,
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            alignItems: "baseline",
            gap: "14px 24px",
            pointerEvents: "none",
          }}
        >
          {activePhrase.words.map((w, idx) => {
            const isSpoken = t >= w.startSec && t <= w.endSec + 0.08;
            const clean = w.word.replace(/[.,!?;:"'—]/g, "").toLowerCase();
            const isKey = EMPHASIS_WORDS.has(clean);
            const pop = spring({
              frame: Math.max(0, Math.round((t - w.startSec) * fps)),
              fps,
              config: { damping: 16, stiffness: 260, mass: 0.6 },
            });
            const scale = isSpoken ? interpolate(pop, [0, 1], [0.94, 1.04]) : 1.0;

            return (
              <span
                key={`${w.startSec}-${idx}`}
                style={{
                  display: "inline-block",
                  transform: `scale(${scale})`,
                  fontFamily: isKey && isSpoken ? SERIF_FONT : SANS_FONT,
                  fontStyle: isKey && isSpoken ? "italic" : "normal",
                  fontWeight: 800,
                  fontSize: 62,
                  lineHeight: 1.15,
                  letterSpacing: "-0.015em",
                  color: isSpoken ? ORANGE : CREAM_INK,
                  opacity: t >= w.startSec - 0.04 ? 1 : 0.45,
                }}
              >
                {w.word}
              </span>
            );
          })}
        </div>
      )}
    </AbsoluteFill>
  );
};

export const Day14Short: React.FC = () => {
  const { durationInFrames } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: NAVY_WARM }}>
      <Audio src={staticFile("vo-day14.mp3")} />
      <Audio src={staticFile("sfx/day14_sfx.mp3")} volume={0.34} />
      <Audio
        src={staticFile("bgm-pulse.mp3")}
        startFrom={9 * 60}
        loop
        volume={(f) =>
          interpolate(f, [Math.max(0, durationInFrames - 15), durationInFrames], [0.18, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })
        }
      />

      <CameraMotionBlur shutterAngle={180} samples={8}>
        <Day14Content />
      </CameraMotionBlur>
    </AbsoluteFill>
  );
};
