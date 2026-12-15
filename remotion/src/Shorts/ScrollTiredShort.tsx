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
import scrollManifest from "./data/scrollManifest.json";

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
const ALERT_RED = "#EF4444";
const CYAN = "#38BDF8";
const GOLD = "#FBBF24";
const CREAM_INK = "#FAF8F5";
const NAVY_BG = "#0B132B";

const WHIP_EASE = Easing.bezier(0.22, 1, 0.36, 1);

const EMPHASIS_WORDS = new Set([
  "rest",
  "thirty",
  "exhausted",
  "working",
  "rested—but",
  "sprint",
  "swipe",
  "prefrontal",
  "cortex",
  "joke",
  "bad",
  "news",
  "ad",
  "debate—dozens",
  "glucose",
  "blocks",
  "default",
  "mode",
  "network",
  "nothing",
  "scrolling",
  "stimulation",
  "disguise",
  "energy",
  "five",
  "quiet",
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
  backgroundColor: "rgba(15, 23, 42, 0.82)",
  border: "1px solid rgba(255, 255, 255, 0.14)",
  borderRadius: 28,
  boxShadow: "0 24px 60px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.08)",
  backdropFilter: "blur(14px)",
};

const PARTICLES = Array.from({ length: 18 }).map((_, i) => ({
  x: ((i * 181) % 980) + 50,
  y: ((i * 251) % 1760) + 80,
  size: 4 + (i % 4) * 2,
  speed: 0.55 + (i % 5) * 0.2,
  color: i % 2 === 0 ? "rgba(56,189,248,0.42)" : "rgba(251,191,36,0.38)",
}));

const CONTEXT_CARDS = [
  { tag: "JOKE", title: "Viral Meme Clip", color: GOLD, bg: "rgba(251,191,36,0.16)", border: "rgba(251,191,36,0.55)" },
  { tag: "BAD NEWS", title: "Breaking Crisis Alert", color: ALERT_RED, bg: "rgba(239,68,68,0.16)", border: "rgba(239,68,68,0.55)" },
  { tag: "AD", title: "Sponsored Offer", color: "#94A3B8", bg: "rgba(148,163,184,0.16)", border: "rgba(148,163,184,0.45)" },
  { tag: "DEBATE", title: "412 Angry Replies", color: ORANGE, bg: "rgba(232,106,51,0.18)", border: "rgba(232,106,51,0.60)" },
];

function formatTimer(minutes: number): string {
  const m = Math.max(0, Math.min(30, Math.floor(minutes)));
  const s = Math.floor((minutes - Math.floor(minutes)) * 60) % 60;
  return `${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`;
}

const ScrollTiredContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;

  const lines = useMemo(() => {
    const map: Record<string, (typeof scrollManifest.lines)[number]> = {};
    for (const l of scrollManifest.lines) {
      map[l.id] = l;
    }
    return map;
  }, []);

  // Scene frame anchors
  const fS1DrainEnd = Math.round((lines["01a"].endSec - 0.3) * fps);
  const fS1Sprint = Math.round(lines["01b"].startSec * fps);

  const fS2 = Math.round(lines["02a"].startSec * fps);
  const fS2CtxStart = Math.round((lines["02a"].startSec + 3.4) * fps);

  const fS3 = Math.round(lines["03a"].startSec * fps);
  const fS4 = Math.round(lines["04a"].startSec * fps);
  const fS4Switch = Math.round((lines["04b"].startSec + 0.3) * fps);

  const fS5 = Math.round(lines["05a"].startSec * fps);
  const fS5Beat2 = Math.round(lines["05b"].startSec * fps);
  const fWatermark = Math.max(fS5Beat2, durationInFrames - Math.round(1.5 * fps));

  const phrases = useMemo(() => buildPhrases(scrollManifest.words as WordTiming[]), []);
  const activePhrase = phrases.find((p) => t >= p.start - 0.04 && t <= p.end);

  // Environmental storytelling: Overload (Scenes 1-3) vs Calm Recharge (Scenes 4-5)
  const calmFactor = interpolate(frame, [fS4Switch, fS4Switch + 30], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const overloadPulse =
    frame < fS4
      ? 0.5 + 0.5 * Math.sin(frame * 0.22)
      : interpolate(frame, [fS4, fS4 + 24], [0.4, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // 3-layer parallax drift (faster during overload, serene during calm)
  const bgShiftY = interpolate(frame, [0, durationInFrames], [0, -140]);
  const feedDriftY = (frame * (1 - calmFactor * 0.7) * 2.4) % 360;

  // Scene 1 animations
  const s1In = interpolate(frame, [0, 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const s1Out = interpolate(frame, [fS2 - 14, fS2], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const timerMins = interpolate(frame, [4, fS1DrainEnd], [0, 30], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s1BatteryPct = Math.round(
    interpolate(frame, [12, fS1DrainEnd], [45, 14], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    })
  );
  const s1Shake =
    frame >= fS1DrainEnd - 18 && frame < fS1DrainEnd
      ? Math.sin((frame - (fS1DrainEnd - 18)) * 2.1) * 7
      : 0;
  const sprintPop = spring({ frame: Math.max(0, frame - fS1Sprint), fps, config: { damping: 14, stiffness: 190 } });

  // Scene 2 animations
  const s2In = interpolate(frame, [fS2, fS2 + 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const s2Out = interpolate(frame, [fS3 - 14, fS3], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const ctxSwitches = Math.round(
    interpolate(frame, [fS2 + 10, fS3 - 20], [0, 38], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );
  const pfcLoad = Math.round(
    interpolate(frame, [fS2 + 10, fS3 - 20], [32, 96], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    })
  );
  const activeCtxIdx =
    frame < fS2CtxStart
      ? 0
      : Math.min(3, Math.floor(((frame - fS2CtxStart) / fps) / 0.95));

  // Scene 3: 2.5D Isometric Neural Platform
  const s3In = interpolate(frame, [fS3, fS3 + 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const s3Out = interpolate(frame, [fS4 - 14, fS4], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const packetDash = interpolate(frame, [fS3, fS4], [0, -320]);

  // Scene 4: Energy Recovery Split-Card (14% -> 85%)
  const s4In = interpolate(frame, [fS4, fS4 + 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const s4Out = interpolate(frame, [fS5 - 14, fS5], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const screenOff = frame >= fS4Switch;
  const s4BatteryPct = Math.round(
    interpolate(frame, [fS4Switch, fS5 - 8], [14, 85], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    })
  );

  // Scene 5: Clean Editorial Payoff
  const beat1In = interpolate(frame, [fS5, fS5 + 18], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const beat1Out = interpolate(frame, [fS5Beat2 - 12, fS5Beat2], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const beat2In = interpolate(frame, [fS5Beat2, fS5Beat2 + 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const wmOp = interpolate(frame, [fWatermark, fWatermark + 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Top persistent editorial headline (hidden during Scene 5 payoff)
  const headlineIn = interpolate(frame, [0, 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const headlineOp =
    headlineIn *
    interpolate(frame, [fS5 - 14, fS5], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

  return (
    <AbsoluteFill style={{ backgroundColor: NAVY_BG, overflow: "hidden" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@700;800&family=Playfair+Display:ital,wght@0,700;1,700&display=swap');
      `}</style>

      {/* LAYER 1: DYNAMIC ENVIRONMENTAL LIGHTING */}
      <div
        style={{
          position: "absolute",
          top: -160 + bgShiftY * 0.4,
          right: -160,
          width: 780,
          height: 780,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(232,106,51,0.18) 0%, rgba(232,106,51,0) 70%)",
          opacity: 1 - calmFactor * 0.75,
          pointerEvents: "none",
        }}
      />
      {/* Flickering Alert-Red Overload Edge Pulse (Scenes 1-3) */}
      {overloadPulse > 0.01 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            boxShadow: `inset 0 0 130px rgba(239,68,68,${0.22 * overloadPulse})`,
            pointerEvents: "none",
          }}
        />
      )}
      {/* Serene Cyan & Gold Horizon Glow (Scenes 4-5) */}
      {calmFactor > 0.01 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse 90% 48% at 50% 60%, rgba(56,189,248,0.22) 0%, rgba(251,191,36,0.10) 45%, rgba(11,19,43,0) 78%)",
            opacity: calmFactor,
            pointerEvents: "none",
          }}
        />
      )}

      {/* Gentle Rising Particles (Calm Finale) */}
      {calmFactor > 0.05 &&
        PARTICLES.map((p, idx) => (
          <div
            key={`p-${idx}`}
            style={{
              position: "absolute",
              left: p.x,
              top: (p.y - frame * p.speed + 1920) % 1920,
              width: p.size,
              height: p.size,
              borderRadius: "50%",
              backgroundColor: p.color,
              opacity: calmFactor * 0.85,
              pointerEvents: "none",
            }}
          />
        ))}

      {/* LAYER 2: BLURRED SKELETON FEED CARDS IN PARALLAX (fade out when calm) */}
      {calmFactor < 0.95 && (
        <AbsoluteFill style={{ opacity: (1 - calmFactor) * 0.25, pointerEvents: "none" }}>
          <div
            style={{
              position: "absolute",
              top: 430 - feedDriftY * 0.35,
              left: -65,
              width: 330,
              height: 220,
              borderRadius: 24,
              backgroundColor: "rgba(30, 41, 59, 0.55)",
              border: "1px solid rgba(255, 255, 255, 0.09)",
              filter: "blur(4px)",
              padding: 24,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <div style={{ width: 42, height: 42, borderRadius: "50%", backgroundColor: "rgba(232,106,51,0.45)" }} />
              <div style={{ width: "55%", height: 12, borderRadius: 6, backgroundColor: "rgba(255,255,255,0.24)" }} />
            </div>
            <div style={{ width: "100%", height: 90, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.12)" }} />
          </div>

          <div
            style={{
              position: "absolute",
              bottom: 430 + feedDriftY * 0.3,
              right: -70,
              width: 340,
              height: 205,
              borderRadius: 24,
              backgroundColor: "rgba(30, 41, 59, 0.55)",
              border: "1px solid rgba(255, 255, 255, 0.09)",
              filter: "blur(5px)",
              padding: 24,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div style={{ width: "60%", height: 12, borderRadius: 6, backgroundColor: "rgba(239,68,68,0.45)" }} />
            <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 88 }}>
              {[75, 45, 90, 35, 82, 60, 95].map((h, idx) => (
                <div
                  key={idx}
                  style={{
                    flex: 1,
                    height: `${h}%`,
                    borderRadius: 5,
                    backgroundColor: "rgba(255,255,255,0.20)",
                  }}
                />
              ))}
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* ===================================================================== */}
      {/* SCENE 1: REST VS. SCROLL COMPARISON CARD (0s .. 14.4s)                */}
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
              padding: "44px 46px 42px",
              display: "flex",
              flexDirection: "column",
              gap: 28,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 23, letterSpacing: "0.08em", color: "rgba(250,248,245,0.65)" }}>
                REST VS. SCROLL RACE
              </span>
              <div
                style={{
                  padding: "8px 20px",
                  borderRadius: 999,
                  backgroundColor: "rgba(255,255,255,0.08)",
                  border: "1px solid rgba(255,255,255,0.16)",
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 24,
                  color: CREAM_INK,
                }}
              >
                {formatTimer(timerMins)} / 30:00
              </div>
            </div>

            {/* Row 1: BODY • LYING DOWN */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "20px 24px",
                borderRadius: 18,
                backgroundColor: "rgba(56,189,248,0.08)",
                border: "1px solid rgba(56,189,248,0.28)",
              }}
            >
              <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 24, color: CREAM_INK }}>
                BODY • LYING DOWN
              </span>
              <span
                style={{
                  padding: "8px 20px",
                  borderRadius: 999,
                  backgroundColor: "rgba(56,189,248,0.18)",
                  border: `1.5px solid ${CYAN}`,
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 20,
                  color: CYAN,
                }}
              >
                RESTING
              </span>
            </div>

            {/* Row 2: BRAIN • 30 MIN SCROLL (Synchronized 45% -> 14%) */}
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 24, color: ORANGE }}>
                  BRAIN • 30 MIN SCROLL
                </span>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 26, color: s1BatteryPct <= 20 ? ALERT_RED : ORANGE }}>
                  {s1BatteryPct}% {s1BatteryPct <= 20 ? "LOW ENERGY" : ""}
                </span>
              </div>
              <div style={{ height: 30, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.08)" }}>
                <div
                  style={{
                    width: `${s1BatteryPct}%`,
                    height: "100%",
                    borderRadius: 999,
                    background:
                      s1BatteryPct <= 20
                        ? `linear-gradient(90deg, ${ALERT_RED} 0%, ${ORANGE} 100%)`
                        : `linear-gradient(90deg, ${ORANGE} 0%, ${GOLD} 100%)`,
                    boxShadow: "0 0 20px rgba(232,106,51,0.5)",
                  }}
                />
              </div>
            </div>

            {frame >= fS1Sprint && (
              <div
                style={{
                  alignSelf: "center",
                  transform: `scale(${sprintPop})`,
                  padding: "14px 32px",
                  borderRadius: 18,
                  backgroundColor: "rgba(232,106,51,0.14)",
                  border: "2px solid rgba(232,106,51,0.65)",
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 26,
                  letterSpacing: "0.06em",
                  color: CREAM_INK,
                }}
              >
                BODY: IDLE • BRAIN: SPRINTING
              </div>
            )}
          </div>
        </AbsoluteFill>
      )}

      {/* ===================================================================== */}
      {/* SCENE 2: LIVE VERTICAL FEED OVERLOAD (14.6s .. 27.1s)                 */}
      {/* ===================================================================== */}
      {frame >= fS2 - 4 && frame < fS3 + 4 && (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            opacity: s2In * s2Out,
            transform: `scale(${0.92 + s2In * 0.08})`,
          }}
        >
          <div
            style={{
              ...glassCardStyle,
              width: 900,
              padding: "40px 46px",
              display: "flex",
              flexDirection: "column",
              gap: 24,
            }}
          >
            {/* Top Telemetry: Context Switches & PFC Load */}
            <div style={{ display: "flex", gap: 20 }}>
              <div style={{ flex: 1, padding: "18px 22px", borderRadius: 20, backgroundColor: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.10)" }}>
                <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 18, color: "rgba(250,248,245,0.60)" }}>
                  CONTEXT SWITCHES / MIN
                </div>
                <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 44, color: CREAM_INK, marginTop: 4 }}>
                  {ctxSwitches}+
                </div>
              </div>
              <div style={{ flex: 1, padding: "18px 22px", borderRadius: 20, backgroundColor: "rgba(239,68,68,0.10)", border: "1px solid rgba(239,68,68,0.35)" }}>
                <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 18, color: ALERT_RED }}>
                  PREFRONTAL CORTEX
                </div>
                <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 44, color: CREAM_INK, marginTop: 4 }}>
                  {pfcLoad}% <span style={{ fontSize: 22, color: ALERT_RED }}>OVERLOAD</span>
                </div>
              </div>
            </div>

            {/* Rapid Cycling Context Cards */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18 }}>
              {CONTEXT_CARDS.map((card, idx) => {
                const isActive = idx === activeCtxIdx;
                return (
                  <div
                    key={card.tag}
                    style={{
                      padding: "24px 26px",
                      borderRadius: 20,
                      backgroundColor: isActive ? card.bg : "rgba(255,255,255,0.04)",
                      border: `2px solid ${isActive ? card.border : "rgba(255,255,255,0.08)"}`,
                      transform: isActive ? "scale(1.03)" : "scale(0.98)",
                      opacity: isActive ? 1 : 0.45,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 20, color: card.color }}>
                      {card.tag}
                    </span>
                    <span style={{ fontFamily: SANS_FONT, fontWeight: 700, fontSize: 26, color: CREAM_INK }}>
                      {card.title}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* ===================================================================== */}
      {/* SCENE 3: 2.5D ISOMETRIC BRAIN RECHARGE STAGE (27.4s .. 41.7s)         */}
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
          <div style={{ width: 920, display: "flex", flexDirection: "column", alignItems: "center", gap: 28 }}>
            {/* Top Status Badges */}
            <div style={{ display: "flex", gap: 24, width: "100%" }}>
              <div style={{ ...glassCardStyle, flex: 1, padding: "22px 26px", borderColor: "rgba(232,106,51,0.5)" }}>
                <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 20, color: ORANGE }}>
                  PREFRONTAL CORTEX
                </div>
                <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 28, color: CREAM_INK, marginTop: 6 }}>
                  BURNING GLUCOSE
                </div>
              </div>
              <div style={{ ...glassCardStyle, flex: 1, padding: "22px 26px", borderColor: "rgba(56,189,248,0.4)" }}>
                <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 20, color: CYAN }}>
                  DEFAULT MODE NETWORK
                </div>
                <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 28, color: ALERT_RED, marginTop: 6 }}>
                  RECHARGE: BLOCKED
                </div>
              </div>
            </div>

            {/* 2.5D Isometric Stage */}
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
                  width: 780,
                  height: 360,
                  padding: "36px 44px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  backgroundColor: "rgba(10, 18, 38, 0.90)",
                  border: "2px solid rgba(232,106,51,0.32)",
                }}
              >
                {/* Left Node: PFC */}
                <div
                  style={{
                    width: 110,
                    height: 110,
                    borderRadius: "50%",
                    backgroundColor: "rgba(232,106,51,0.22)",
                    border: `4px solid ${ORANGE}`,
                    boxShadow: `0 0 36px ${ORANGE}`,
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 26,
                    color: CREAM_INK,
                  }}
                >
                  PFC
                </div>

                {/* Animated SVG Swipe-Packets hitting glowing Barrier Wall */}
                <svg width={320} height={80} viewBox="0 0 320 80">
                  <line
                    x1={0}
                    y1={40}
                    x2={210}
                    y2={40}
                    stroke={ORANGE}
                    strokeWidth={8}
                    strokeDasharray="18 16"
                    strokeDashoffset={packetDash}
                    strokeLinecap="round"
                  />
                  {/* Barrier Wall */}
                  <line x1={222} y1={6} x2={222} y2={74} stroke={ALERT_RED} strokeWidth={8} strokeLinecap="round" />
                  {/* Blocked path */}
                  <line x1={242} y1={40} x2={320} y2={40} stroke="rgba(56,189,248,0.20)" strokeWidth={6} strokeDasharray="8 10" />
                </svg>

                {/* Right Node: DMN + Lock Icon */}
                <div
                  style={{
                    width: 110,
                    height: 110,
                    borderRadius: "50%",
                    backgroundColor: "rgba(56,189,248,0.10)",
                    border: "3px solid rgba(56,189,248,0.45)",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  <svg width={32} height={32} viewBox="0 0 24 24" fill="none">
                    <rect x={5} y={11} width={14} height={10} rx={2} stroke={CYAN} strokeWidth={2.2} />
                    <path d="M8 11V7a4 4 0 0 1 8 0v4" stroke={CYAN} strokeWidth={2.2} strokeLinecap="round" />
                  </svg>
                  <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 18, color: CYAN }}>DMN</span>
                </div>
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* ===================================================================== */}
      {/* SCENE 4: ENERGY RECOVERY SPLIT-CARD (42.0s .. 46.5s)                  */}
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
              padding: "44px 46px",
              display: "flex",
              flexDirection: "column",
              gap: 30,
              borderColor: screenOff ? "rgba(56,189,248,0.45)" : "rgba(255,255,255,0.14)",
            }}
          >
            {/* Row A: 30 MIN SCROLL */}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 24, color: ALERT_RED }}>
                  30 MIN SCROLL • STIMULATION
                </span>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 24, color: ALERT_RED }}>
                  14%
                </span>
              </div>
              <div style={{ height: 24, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.08)" }}>
                <div style={{ width: "14%", height: "100%", borderRadius: 999, backgroundColor: ALERT_RED }} />
              </div>
            </div>

            {/* Toggle Switch: SCREEN ON -> SCREEN OFF */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "20px 28px",
                borderRadius: 20,
                backgroundColor: screenOff ? "rgba(56,189,248,0.14)" : "rgba(255,255,255,0.06)",
                border: `2px solid ${screenOff ? CYAN : "rgba(255,255,255,0.16)"}`,
              }}
            >
              <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 26, color: CREAM_INK }}>
                5 MIN QUIET
              </span>
              <span
                style={{
                  padding: "10px 24px",
                  borderRadius: 999,
                  backgroundColor: screenOff ? CYAN : "rgba(232,106,51,0.22)",
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 22,
                  color: screenOff ? NAVY_BG : ORANGE,
                }}
              >
                {screenOff ? "SCREEN: OFF" : "SCREEN: ON"}
              </span>
            </div>

            {/* Brain Battery Climbing 14% -> 85% */}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 24, color: CYAN }}>
                  BRAIN BATTERY {screenOff ? "• RECHARGING" : ""}
                </span>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 26, color: CYAN }}>
                  {s4BatteryPct}%
                </span>
              </div>
              <div style={{ height: 28, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.08)" }}>
                <div
                  style={{
                    width: `${s4BatteryPct}%`,
                    height: "100%",
                    borderRadius: 999,
                    background: `linear-gradient(90deg, ${CYAN} 0%, ${GOLD} 100%)`,
                    boxShadow: "0 0 24px rgba(56,189,248,0.5)",
                  }}
                />
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* ===================================================================== */}
      {/* SCENE 5: CLEAN EDITORIAL PAYOFF (46.5s .. 52.2s)                      */}
      {/* ===================================================================== */}
      {frame >= fS5 && (
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          {[0, 1, 2].map((r) => {
            const pulse = 1 + 0.05 * Math.sin(frame * 0.07 + r * 1.3);
            return (
              <div
                key={`ring-${r}`}
                style={{
                  position: "absolute",
                  width: 440 + r * 180,
                  height: 440 + r * 180,
                  borderRadius: "50%",
                  border: `1.5px solid ${r % 2 === 0 ? "rgba(56,189,248,0.24)" : "rgba(232,106,51,0.20)"}`,
                  transform: `scale(${pulse})`,
                  pointerEvents: "none",
                }}
              />
            );
          })}

          {frame < fS5Beat2 && (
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
              Want real energy back?
            </div>
          )}

          {frame >= fS5Beat2 && (
            <div
              style={{
                opacity: beat2In,
                clipPath: `inset(0 ${Math.round((1 - beat2In) * 100)}% 0 0)`,
                fontFamily: SANS_FONT,
                fontWeight: 800,
                fontSize: 68,
                lineHeight: 1.24,
                color: CREAM_INK,
                textAlign: "center",
                padding: "0 80px",
              }}
            >
              <div>Put the screen down.</div>
              <div>
                <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE }}>
                  Five quiet minutes.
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
              fontSize: 48,
              lineHeight: 1.18,
              letterSpacing: "-0.02em",
              color: CREAM_INK,
            }}
          >
            <div>Why Scrolling Makes You</div>
            <div>
              More{" "}
              <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE }}>
                Tired
              </span>{" "}
              Than Working
            </div>
          </div>
        </div>
      )}

      {/* WORD-BY-WORD CAPTIONS (hidden cleanly right after "It's stimulation in disguise.") */}
      {activePhrase && frame < fS5 - 4 && (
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

export const ScrollTiredShort: React.FC = () => {
  const { durationInFrames } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: NAVY_BG }}>
      <Audio src={staticFile("vo-scroll.mp3")} />
      <Audio src={staticFile("sfx/scroll_sfx.mp3")} volume={0.34} />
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
        <ScrollTiredContent />
      </CameraMotionBlur>
    </AbsoluteFill>
  );
};
