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
import sleepManifest from "./data/sleepManifest.json";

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
const CREAM_INK = "#FAF8F5";
const NAVY_BG = "#0B132B";

const WHIP_EASE = Easing.bezier(0.22, 1, 0.36, 1);

const EMPHASIS_WORDS = new Set([
  "ceiling",
  "2",
  "am",
  "sleep—only",
  "wide",
  "awake",
  "broken",
  "performance",
  "anxiety",
  "force",
  "threat—triggering",
  "sympathetic",
  "cortisol",
  "adrenaline",
  "wake",
  "paradoxical",
  "intention",
  "dark",
  "stay",
  "fighting",
  "guard—and",
  "takes",
  "over",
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

const CALM_DUST = Array.from({ length: 18 }).map((_, i) => ({
  x: ((i * 183) % 980) + 50,
  y: ((i * 257) % 1760) + 80,
  size: 4 + (i % 4) * 2,
  speed: 0.48 + (i % 5) * 0.18,
  color: i % 2 === 0 ? "rgba(56,189,248,0.38)" : "rgba(250,248,245,0.28)",
}));

function formatClock(totalMins: number): string {
  const m = Math.round(totalMins);
  const hrs = Math.floor(m / 60);
  const mins = m % 60;
  return `0${hrs}:${mins < 10 ? "0" : ""}${mins} AM`;
}

const SleepParadoxContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;

  const lines = useMemo(() => {
    const map: Record<string, (typeof sleepManifest.lines)[number]> = {};
    for (const l of sleepManifest.lines) {
      map[l.id] = l;
    }
    return map;
  }, []);

  // Scene anchors
  const fS1AlertEnd = Math.round((lines["01a"].endSec - 0.3) * fps);
  const fS1Stamp = Math.round(lines["01c"].startSec * fps);

  const fS2 = Math.round(lines["02a"].startSec * fps);
  const fS2Chem = Math.round((lines["02a"].endSec - 3.0) * fps);

  const fS3 = Math.round(lines["03a"].startSec * fps);
  const fS3Toggle = Math.round((lines["03a"].startSec + 2.8) * fps);

  const fS4 = Math.round(lines["04a"].startSec * fps);
  const fS4Beat2 = Math.round((lines["04a"].startSec + 3.45) * fps);
  const fWatermark = Math.max(fS4Beat2, durationInFrames - Math.round(1.5 * fps));

  const phrases = useMemo(() => buildPhrases(sleepManifest.words as WordTiming[]), []);
  const activePhrase = phrases.find((p) => t >= p.start - 0.04 && t <= p.end);

  // Environmental storytelling: 2 AM Threat -> Deep Calm
  const calmFactor = interpolate(frame, [fS3Toggle, fS3Toggle + 30], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const threatPulse =
    frame < fS3Toggle
      ? 0.5 + 0.5 * Math.sin(frame * 0.18)
      : interpolate(frame, [fS3Toggle, fS3Toggle + 24], [0.5, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // 3-layer parallax drift
  const bgShiftY = interpolate(frame, [0, durationInFrames], [0, -140]);
  const midShiftX = Math.sin(frame * 0.015) * 24;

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
  const clockMins = interpolate(frame, [4, fS1AlertEnd], [120, 198], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const effortPct = Math.round(
    interpolate(frame, [10, fS1AlertEnd - 30], [32, 100], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    })
  );
  const alertnessPct = Math.round(
    interpolate(frame, [12, fS1AlertEnd], [40, 94], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    })
  );
  const s1Shake =
    frame >= fS1AlertEnd - 18 && frame < fS1AlertEnd
      ? Math.sin((frame - (fS1AlertEnd - 18)) * 2.1) * 7
      : 0;
  const stampPop = spring({ frame: Math.max(0, frame - fS1Stamp), fps, config: { damping: 14, stiffness: 190 } });

  // Scene 2: 2.5D Isometric Threat Loop
  const s2In = interpolate(frame, [fS2, fS2 + 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const s2Out = interpolate(frame, [fS3 - 14, fS3], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const chemDash = interpolate(frame, [fS2, fS3], [0, -340]);
  const chemPop = spring({ frame: Math.max(0, frame - fS2Chem), fps, config: { damping: 14, stiffness: 185 } });

  // Scene 3: Paradoxical Intention Split-Card
  const s3In = interpolate(frame, [fS3, fS3 + 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const s3Out = interpolate(frame, [fS4 - 14, fS4], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const pressureOff = frame >= fS3Toggle;
  const heartRateBpm = Math.round(
    interpolate(frame, [fS3Toggle, fS4 - 12], [86, 58], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    })
  );
  const brainGuardPct = Math.round(
    interpolate(frame, [fS3Toggle, fS4 - 12], [94, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    })
  );
  const awakeTrackPct = interpolate(frame, [fS3Toggle, fS4 - 8], [22, 96], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // Scene 4: Clean Editorial Payoff
  const beat1In = interpolate(frame, [fS4, fS4 + 18], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const beat1Out = interpolate(frame, [fS4Beat2 - 12, fS4Beat2], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const beat2In = interpolate(frame, [fS4Beat2, fS4Beat2 + 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const wmOp = interpolate(frame, [fWatermark, fWatermark + 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Top persistent editorial headline (hidden during Scene 4 payoff)
  const headlineIn = interpolate(frame, [0, 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const headlineOp =
    headlineIn *
    interpolate(frame, [fS4 - 14, fS4], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

  return (
    <AbsoluteFill style={{ backgroundColor: NAVY_BG, overflow: "hidden" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@700;800&family=Playfair+Display:ital,wght@0,700;1,700&display=swap');
      `}</style>

      {/* LAYER 1: ENVIRONMENTAL LIGHTING */}
      <div
        style={{
          position: "absolute",
          top: -160 + bgShiftY * 0.4,
          right: -160,
          width: 780,
          height: 780,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(232,106,51,0.18) 0%, rgba(232,106,51,0) 70%)",
          opacity: 1 - calmFactor * 0.8,
          pointerEvents: "none",
        }}
      />
      {threatPulse > 0.01 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            boxShadow: `inset 0 0 130px rgba(239,68,68,${0.22 * threatPulse})`,
            pointerEvents: "none",
          }}
        />
      )}
      {calmFactor > 0.01 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse 90% 48% at 50% 60%, rgba(56,189,248,0.20) 0%, rgba(11,19,43,0) 78%)",
            opacity: calmFactor,
            pointerEvents: "none",
          }}
        />
      )}

      {calmFactor > 0.05 &&
        CALM_DUST.map((p, idx) => (
          <div
            key={`dust-${idx}`}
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

      {/* LAYER 2: BLURRED SKELETON TELEMETRY CARDS IN PARALLAX */}
      <div
        style={{
          position: "absolute",
          top: 460 + bgShiftY * 0.25,
          left: -70 + midShiftX * 0.8,
          width: 340,
          height: 215,
          borderRadius: 24,
          backgroundColor: "rgba(30, 41, 59, 0.48)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          opacity: 0.24,
          filter: "blur(4px)",
          padding: 26,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          pointerEvents: "none",
        }}
      >
        <div style={{ width: "50%", height: 12, borderRadius: 6, backgroundColor: "rgba(239,68,68,0.40)" }} />
        <svg width="100%" height="88" viewBox="0 0 280 88">
          <polyline
            points="0,46 48,46 68,14 88,76 108,34 128,46 188,46 208,18 228,70 248,46 280,46"
            fill="none"
            stroke="rgba(232,106,51,0.55)"
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <div
        style={{
          position: "absolute",
          bottom: 430 - bgShiftY * 0.22,
          right: -70 - midShiftX * 0.7,
          width: 340,
          height: 205,
          borderRadius: 24,
          backgroundColor: "rgba(30, 41, 59, 0.48)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          opacity: 0.22,
          filter: "blur(5px)",
          padding: 26,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          pointerEvents: "none",
        }}
      >
        <div style={{ width: "55%", height: 12, borderRadius: 6, backgroundColor: "rgba(56,189,248,0.40)" }} />
        <div style={{ display: "flex", alignItems: "flex-end", gap: 10, height: 86 }}>
          {[32, 60, 88, 70, 44, 24, 52].map((h, idx) => (
            <div
              key={idx}
              style={{
                flex: 1,
                height: `${h}%`,
                borderRadius: 6,
                backgroundColor: "rgba(255,255,255,0.22)",
              }}
            />
          ))}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* SCENE 1: 2 AM BEDSIDE MONITOR CARD (0s .. 12.1s)                      */}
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
              <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 22, letterSpacing: "0.08em", color: "rgba(250,248,245,0.65)" }}>
                BEDSIDE MONITOR
              </span>
              <div
                style={{
                  padding: "10px 24px",
                  borderRadius: 999,
                  backgroundColor: "rgba(239,68,68,0.14)",
                  border: "1.5px solid rgba(239,68,68,0.55)",
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 28,
                  color: "#FCA5A5",
                }}
              >
                {formatClock(clockMins)}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 23, color: ORANGE }}>
                  TRYING TO SLEEP
                </span>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 23, color: ORANGE }}>
                  {effortPct}% {effortPct >= 95 ? "MAX EFFORT" : ""}
                </span>
              </div>
              <div style={{ height: 26, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.08)" }}>
                <div
                  style={{
                    width: `${effortPct}%`,
                    height: "100%",
                    borderRadius: 999,
                    background: "linear-gradient(90deg, #E86A33 0%, #FBBF24 100%)",
                    boxShadow: "0 0 20px rgba(232,106,51,0.45)",
                  }}
                />
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 23, color: ALERT_RED }}>
                  BRAIN ALERTNESS
                </span>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 23, color: ALERT_RED }}>
                  {alertnessPct}% {alertnessPct >= 88 ? "WIDE AWAKE" : ""}
                </span>
              </div>
              <div style={{ height: 26, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.08)" }}>
                <div
                  style={{
                    width: `${alertnessPct}%`,
                    height: "100%",
                    borderRadius: 999,
                    background: "linear-gradient(90deg, #E86A33 0%, #EF4444 100%)",
                    boxShadow: "0 0 22px rgba(239,68,68,0.5)",
                  }}
                />
              </div>
            </div>

            {frame >= fS1Stamp && (
              <div
                style={{
                  alignSelf: "center",
                  transform: `scale(${stampPop})`,
                  padding: "14px 30px",
                  borderRadius: 18,
                  backgroundColor: "rgba(232,106,51,0.14)",
                  border: "2px solid rgba(232,106,51,0.65)",
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 24,
                  letterSpacing: "0.06em",
                  color: CREAM_INK,
                }}
              >
                NOT BROKEN • PERFORMANCE ANXIETY
              </div>
            )}
          </div>
        </AbsoluteFill>
      )}

      {/* ===================================================================== */}
      {/* SCENE 2: 2.5D ISOMETRIC THREAT LOOP (12.3s .. 31.2s)                  */}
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
          <div style={{ width: 920, display: "flex", flexDirection: "column", alignItems: "center", gap: 28 }}>
            <div style={{ display: "flex", gap: 20, width: "100%" }}>
              <div style={{ ...glassCardStyle, flex: 1, padding: "20px 24px", borderColor: "rgba(232,106,51,0.5)" }}>
                <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 19, color: ORANGE }}>
                  BEDTIME PRESSURE
                </div>
                <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 26, color: CREAM_INK, marginTop: 6 }}>
                  THREAT DETECTED
                </div>
              </div>
              <div style={{ ...glassCardStyle, flex: 1, padding: "20px 24px", borderColor: "rgba(239,68,68,0.55)" }}>
                <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 19, color: ALERT_RED }}>
                  SYMPATHETIC SYSTEM
                </div>
                <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 26, color: CREAM_INK, marginTop: 6 }}>
                  WAKE-UP MODE: ACTIVE
                </div>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                gap: 18,
                opacity: frame >= fS2Chem ? chemPop : 0,
                transform: `scale(${frame >= fS2Chem ? chemPop : 0.85})`,
              }}
            >
              <div
                style={{
                  padding: "10px 26px",
                  borderRadius: 999,
                  backgroundColor: "rgba(239,68,68,0.18)",
                  border: `1.5px solid ${ALERT_RED}`,
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 22,
                  color: "#FCA5A5",
                }}
              >
                CORTISOL ↑
              </div>
              <div
                style={{
                  padding: "10px 26px",
                  borderRadius: 999,
                  backgroundColor: "rgba(232,106,51,0.20)",
                  border: `1.5px solid ${ORANGE}`,
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 22,
                  color: "#FDBA74",
                }}
              >
                ADRENALINE ↑
              </div>
            </div>

            <div
              style={{
                width: 820,
                height: 390,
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
                  height: 340,
                  padding: "36px 46px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  backgroundColor: "rgba(10, 18, 38, 0.90)",
                  border: "2px solid rgba(239,68,68,0.35)",
                }}
              >
                <div
                  style={{
                    width: 112,
                    height: 112,
                    borderRadius: "50%",
                    backgroundColor: "rgba(232,106,51,0.22)",
                    border: `4px solid ${ORANGE}`,
                    boxShadow: `0 0 ${24 + 16 * threatPulse}px ${ORANGE}`,
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 22,
                    color: CREAM_INK,
                  }}
                >
                  FORCE
                </div>

                <svg width={320} height={80} viewBox="0 0 320 80">
                  <line
                    x1={0}
                    y1={40}
                    x2={320}
                    y2={40}
                    stroke="rgba(239,68,68,0.22)"
                    strokeWidth={10}
                    strokeLinecap="round"
                  />
                  <line
                    x1={0}
                    y1={40}
                    x2={320}
                    y2={40}
                    stroke={ALERT_RED}
                    strokeWidth={10}
                    strokeDasharray="22 16"
                    strokeDashoffset={chemDash}
                    strokeLinecap="round"
                  />
                </svg>

                <div
                  style={{
                    width: 112,
                    height: 112,
                    borderRadius: "50%",
                    backgroundColor: "rgba(239,68,68,0.24)",
                    border: `4px solid ${ALERT_RED}`,
                    boxShadow: `0 0 ${28 + 18 * threatPulse}px ${ALERT_RED}`,
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 22,
                    color: CREAM_INK,
                  }}
                >
                  ALERT
                </div>
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* ===================================================================== */}
      {/* SCENE 3: PARADOXICAL INTENTION SPLIT-CARD (31.5s .. 41.0s)            */}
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
          <div
            style={{
              ...glassCardStyle,
              width: 900,
              padding: "42px 46px",
              display: "flex",
              flexDirection: "column",
              gap: 26,
              borderColor: pressureOff ? "rgba(56,189,248,0.45)" : "rgba(239,68,68,0.35)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 23, letterSpacing: "0.08em", color: CYAN }}>
                PARADOXICAL INTENTION
              </span>
              <span
                style={{
                  padding: "8px 22px",
                  borderRadius: 999,
                  backgroundColor: pressureOff ? CYAN : "rgba(232,106,51,0.22)",
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 20,
                  color: pressureOff ? NAVY_BG : ORANGE,
                }}
              >
                {pressureOff ? "PRESSURE: OFF" : "PRESSURE: ON"}
              </span>
            </div>

            <div
              style={{
                padding: "18px 24px",
                borderRadius: 18,
                backgroundColor: "rgba(239,68,68,0.08)",
                border: "1px solid rgba(239,68,68,0.28)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                opacity: pressureOff ? 0.45 : 1,
              }}
            >
              <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 22, color: ALERT_RED }}>
                FORCING SLEEP
              </span>
              <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 21, color: "#FCA5A5" }}>
                GUARD: UP • 86 BPM
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 23, color: CYAN }}>
                  TRY TO STAY AWAKE
                </span>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 23, color: CYAN }}>
                  {pressureOff ? "DEEP SLEEP • " : ""}{heartRateBpm} BPM
                </span>
              </div>
              <div style={{ height: 26, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.08)" }}>
                <div
                  style={{
                    width: `${awakeTrackPct}%`,
                    height: "100%",
                    borderRadius: 999,
                    background: "linear-gradient(90deg, #0284C7 0%, #38BDF8 100%)",
                    boxShadow: "0 0 22px rgba(56,189,248,0.5)",
                  }}
                />
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 22, color: CREAM_INK }}>
                  BRAIN GUARD
                </span>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 22, color: brainGuardPct <= 10 ? CYAN : ORANGE }}>
                  {brainGuardPct}% {brainGuardPct <= 5 ? "(DROPPED)" : ""}
                </span>
              </div>
              <div style={{ height: 22, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.08)" }}>
                <div
                  style={{
                    width: `${brainGuardPct}%`,
                    height: "100%",
                    borderRadius: 999,
                    backgroundColor: brainGuardPct <= 10 ? CYAN : ORANGE,
                  }}
                />
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* ===================================================================== */}
      {/* SCENE 4: CLEAN EDITORIAL PAYOFF (41.3s .. 49.5s)                      */}
      {/* ===================================================================== */}
      {frame >= fS4 && (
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

          {frame < fS4Beat2 && (
            <div
              style={{
                opacity: beat1In * beat1Out,
                clipPath: `inset(0 ${Math.round((1 - beat1In) * 100)}% 0 0)`,
                fontFamily: SANS_FONT,
                fontWeight: 800,
                fontSize: 68,
                lineHeight: 1.2,
                color: CREAM_INK,
                textAlign: "center",
                padding: "0 90px",
              }}
            >
              Stop fighting for{" "}
              <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE }}>
                sleep.
              </span>
            </div>
          )}

          {frame >= fS4Beat2 && (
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
              <div>Drop the guard.</div>
              <div>
                <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE }}>
                  Sleep takes over.
                </span>
              </div>
            </div>
          )}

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
            <div>Why Trying Harder to Sleep</div>
            <div>
              Keeps You{" "}
              <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE }}>
                Awake
              </span>
            </div>
          </div>
        </div>
      )}

      {/* WORD-BY-WORD CAPTIONS (hidden cleanly right after "gently try to stay awake.") */}
      {activePhrase && frame < fS4 - 4 && (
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

export const SleepParadoxShort: React.FC = () => {
  const { durationInFrames } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: NAVY_BG }}>
      <Audio src={staticFile("vo-sleep.mp3")} />
      <Audio src={staticFile("sfx/sleep_sfx.mp3")} volume={0.34} />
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
        <SleepParadoxContent />
      </CameraMotionBlur>
    </AbsoluteFill>
  );
};
