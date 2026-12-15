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
import voiceManifest from "./data/voiceManifest.json";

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

const SANS_FONT = "'Montserrat', 'Inter', 'Plus Jakarta Sans', -apple-system, sans-serif";
const SERIF_FONT = "'Playfair Display', 'Georgia', serif";

const ORANGE = "#E86A33";
const CYAN = "#38BDF8";
const CREAM_INK = "#FAF8F5";
const NAVY_BG = "#0B132B";

const WHIP_EASE = Easing.bezier(0.22, 1, 0.36, 1);

const EMPHASIS_WORDS = new Set([
  "voice",
  "memo",
  "instant",
  "cringe,",
  "microphone's",
  "two",
  "paths",
  "air",
  "vibrations",
  "bones",
  "skull.",
  "deep,",
  "low",
  "secret,",
  "built-in",
  "bass",
  "boost",
  "recording",
  "strips",
  "thin",
  "weird.",
  "everyone",
  "else",
]);

function buildPhrases(words: WordTiming[]): CaptionPhrase[] {
  const phrases: CaptionPhrase[] = [];
  let i = 0;
  while (i < words.length) {
    const chunk: WordTiming[] = [];
    for (let k = 0; k < 3 && i + k < words.length; k++) {
      const w = words[i + k];
      chunk.push(w);
      if (w.word.endsWith(".") || w.word.endsWith("?")) {
        break;
      }
      if (w.word.endsWith(",")) {
        if (chunk.length >= 2) break;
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
  backgroundColor: "rgba(15, 23, 42, 0.78)",
  border: "1px solid rgba(255, 255, 255, 0.12)",
  borderRadius: 28,
  boxShadow: "0 24px 60px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.08)",
  backdropFilter: "blur(14px)",
};

const DUST_PARTICLES = Array.from({ length: 18 }).map((_, i) => ({
  x: (i * 173) % 1000 + 40,
  y: (i * 257) % 1750 + 80,
  size: 4 + (i % 4) * 2,
  speed: 0.45 + (i % 5) * 0.18,
  color: i % 2 === 0 ? "rgba(232,106,51,0.35)" : "rgba(56,189,248,0.30)",
}));

const VoiceWeirdContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;

  const lines = useMemo(() => {
    const map: Record<string, (typeof voiceManifest.lines)[number]> = {};
    for (const l of voiceManifest.lines) {
      map[l.id] = l;
    }
    return map;
  }, []);

  const fCringe = Math.round(3.45 * fps);
  const fMicFine = Math.round(lines["01b"].startSec * fps);
  const fS2 = Math.round(lines["02a"].startSec * fps);
  const fAirWave = Math.round(lines["02b"].startSec * fps);
  const fBoneWave = Math.round(lines["02c"].startSec * fps);
  const fS3 = Math.round(lines["03a"].startSec * fps);
  const fBassSurge = Math.round((lines["03a"].startSec + 5.0) * fps);
  const fS4 = Math.round(lines["04a"].startSec * fps);
  const fS5 = Math.round(lines["05a"].startSec * fps);
  const fS5_B = Math.round(lines["05b"].startSec * fps);
  const fWatermark = Math.max(fS5, durationInFrames - Math.round(1.5 * fps));

  const phrases = useMemo(() => buildPhrases(voiceManifest.words as WordTiming[]), []);
  const activePhrase = phrases.find((p) => t >= p.start - 0.04 && t <= p.end);

  // Parallax drift
  const bgShiftY = interpolate(frame, [0, durationInFrames], [0, -140]);
  const midShiftX = Math.sin(frame * 0.015) * 24;

  // Scene 1: Whip-in + micro-shake on "instant cringe"
  const s1Whip = interpolate(frame, [0, 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const cringeShake =
    frame >= fCringe && frame < fCringe + 18
      ? Math.sin((frame - fCringe) * 1.9) * interpolate(frame, [fCringe, fCringe + 18], [10, 0])
      : 0;
  const cringePop = spring({
    frame: Math.max(0, frame - fCringe),
    fps,
    config: { damping: 14, stiffness: 200 },
  });
  const micFinePop = spring({
    frame: Math.max(0, frame - fMicFine),
    fps,
    config: { damping: 14, stiffness: 180 },
  });
  const playheadPct = interpolate(frame, [0, fS2], [4, 94], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Scene 2: 2.5D Isometric Stage
  const s2Local = Math.max(0, frame - fS2);
  const s2In = interpolate(s2Local, [0, 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const airDraw = interpolate(frame, [fAirWave, fAirWave + 55], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const boneDraw = interpolate(frame, [fBoneWave, fBoneWave + 55], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const airPillIn = spring({
    frame: Math.max(0, frame - fAirWave),
    fps,
    config: { damping: 14, stiffness: 180 },
  });
  const bonePillIn = spring({
    frame: Math.max(0, frame - fBoneWave),
    fps,
    config: { damping: 14, stiffness: 180 },
  });

  // Scene 3 & 4: Interactive EQ Card
  const s3Local = Math.max(0, frame - fS3);
  const s3In = interpolate(s3Local, [0, 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const isRecording = frame >= fS4 + 22;
  const bassDb =
    frame < fBassSurge
      ? interpolate(frame, [fS3, fBassSurge], [4, 6], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
      : frame < fS4 + 22
      ? interpolate(frame, [fBassSurge, fBassSurge + 24], [6, 12], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: WHIP_EASE,
        })
      : interpolate(frame, [fS4 + 22, fS4 + 54], [12, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: WHIP_EASE,
        });
  const bassRingScale = 1 + 0.16 * Math.abs(Math.sin(Math.max(0, frame - fBassSurge) * 0.14));

  // Scene 5: Masked Kinetic Payoff
  const s5Local = Math.max(0, frame - fS5);
  const beat1Prog = interpolate(frame, [fS5, fS5 + 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const beat1Out = interpolate(frame, [fS5_B - 14, fS5_B], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const beat2Prog = interpolate(frame, [fS5_B, fS5_B + 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const wmOp = interpolate(frame, [fWatermark, fWatermark + 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Top persistent headline (masked reveal, hidden in Scene 5)
  const headlineIn = interpolate(frame, [0, 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const headlineOpacity =
    headlineIn *
    interpolate(frame, [fS5 - 14, fS5], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ backgroundColor: NAVY_BG, overflow: "hidden" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@700;800&family=Playfair+Display:ital,wght@0,700;1,700&display=swap');
      `}</style>

      {/* LAYER 1: BACKGROUND AMBIENT GLOWS & DRIFTING PARTICLES */}
      <div
        style={{
          position: "absolute",
          top: -180 + bgShiftY * 0.4,
          right: -180,
          width: 780,
          height: 780,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(232,106,51,0.14) 0%, rgba(232,106,51,0) 70%)",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: -200 - bgShiftY * 0.3,
          left: -180,
          width: 820,
          height: 820,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(56,189,248,0.12) 0%, rgba(56,189,248,0) 70%)",
          pointerEvents: "none",
        }}
      />
      {DUST_PARTICLES.map((p, idx) => (
        <div
          key={idx}
          style={{
            position: "absolute",
            left: p.x,
            top: (p.y - frame * p.speed + 1920) % 1920,
            width: p.size,
            height: p.size,
            borderRadius: "50%",
            backgroundColor: p.color,
            pointerEvents: "none",
          }}
        />
      ))}

      {/* LAYER 2: PARALLAX MID-BACK GLASS CARDS (with faint skeleton UI meters) */}
      <div
        style={{
          position: "absolute",
          top: 460 + bgShiftY * 0.25,
          left: -70 + midShiftX * 0.8,
          width: 340,
          height: 220,
          borderRadius: 24,
          backgroundColor: "rgba(30, 41, 59, 0.45)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          opacity: 0.25,
          filter: "blur(4px)",
          padding: 28,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          pointerEvents: "none",
        }}
      >
        <div style={{ width: "45%", height: 12, borderRadius: 6, backgroundColor: "rgba(255,255,255,0.22)" }} />
        <div style={{ display: "flex", alignItems: "flex-end", gap: 10, height: 96 }}>
          {[35, 65, 90, 50, 78, 42, 85, 60].map((h, idx) => (
            <div
              key={idx}
              style={{
                flex: 1,
                height: `${h}%`,
                borderRadius: 6,
                backgroundColor: idx % 3 === 0 ? "rgba(232,106,51,0.55)" : "rgba(255,255,255,0.20)",
              }}
            />
          ))}
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          bottom: 430 - bgShiftY * 0.2,
          right: -60 - midShiftX,
          width: 380,
          height: 240,
          borderRadius: 24,
          backgroundColor: "rgba(30, 41, 59, 0.45)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          opacity: 0.25,
          filter: "blur(4px)",
          padding: 28,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          pointerEvents: "none",
        }}
      >
        <div style={{ width: "52%", height: 12, borderRadius: 6, backgroundColor: "rgba(56,189,248,0.35)" }} />
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ width: "85%", height: 10, borderRadius: 5, backgroundColor: "rgba(255,255,255,0.18)" }} />
          <div style={{ width: "68%", height: 10, borderRadius: 5, backgroundColor: "rgba(255,255,255,0.14)" }} />
          <div style={{ width: "92%", height: 10, borderRadius: 5, backgroundColor: "rgba(232,106,51,0.35)" }} />
        </div>
      </div>

      {/* LAYER 3: HERO FOREGROUND SCENES */}

      {/* SCENE 1: VOICE MEMO PLAYER CARD */}
      {frame < fS2 && (
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          {/* Floating notification pill */}
          {frame >= fCringe && (
            <div
              style={{
                position: "absolute",
                top: 440,
                backgroundColor: frame >= fMicFine ? "rgba(56, 189, 248, 0.16)" : "rgba(232, 106, 51, 0.18)",
                border: `2px solid ${frame >= fMicFine ? CYAN : ORANGE}`,
                color: CREAM_INK,
                fontFamily: SANS_FONT,
                fontWeight: 800,
                fontSize: 24,
                letterSpacing: "0.06em",
                padding: "12px 28px",
                borderRadius: 999,
                transform: `scale(${interpolate(frame >= fMicFine ? micFinePop : cringePop, [0, 1], [0.8, 1])})`,
              }}
            >
              {frame >= fMicFine ? "✓ MIC: 100% FINE" : "WAIT… IS THAT ME?"}
            </div>
          )}

          <div
            style={{
              ...glassCardStyle,
              width: 880,
              padding: "38px 44px",
              transform: `translateY(${interpolate(s1Whip, [0, 1], [140, 0])}px) translateX(${cringeShake}px) scale(${interpolate(
                s1Whip,
                [0, 1],
                [0.92, 1]
              )})`,
              opacity: s1Whip,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 28 }}>
              <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 24, color: CREAM_INK }}>
                MY_VOICE_01.m4a
              </div>
              <div
                style={{
                  backgroundColor: frame >= fCringe && frame < fMicFine ? ORANGE : "rgba(255,255,255,0.10)",
                  color: CREAM_INK,
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 20,
                  padding: "8px 20px",
                  borderRadius: 999,
                }}
              >
                PLAYING
              </div>
            </div>

            {/* Live bouncing waveform + orange playhead */}
            <div
              style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                height: 170,
                padding: "0 8px",
              }}
            >
              {Array.from({ length: 28 }).map((_, i) => {
                const isPast = (i / 28) * 100 <= playheadPct;
                const spike = frame >= fCringe && frame < fMicFine ? 1.45 : 1.0;
                const h = Math.min(160, (28 + 82 * Math.abs(Math.sin(frame * 0.18 + i * 0.6))) * spike);
                return (
                  <div
                    key={i}
                    style={{
                      width: 14,
                      height: h,
                      borderRadius: 999,
                      backgroundColor: isPast ? ORANGE : "rgba(255, 255, 255, 0.22)",
                    }}
                  />
                );
              })}

              {/* Playhead line */}
              <div
                style={{
                  position: "absolute",
                  left: `${playheadPct}%`,
                  top: 0,
                  bottom: 0,
                  width: 4,
                  backgroundColor: CREAM_INK,
                  boxShadow: `0 0 16px ${ORANGE}`,
                  borderRadius: 4,
                }}
              />
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* SCENE 2: 2.5D ISOMETRIC DUAL-PATHWAY STAGE */}
      {frame >= fS2 && frame < fS3 && (
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          {/* Floating Pathway Pills */}
          <div
            style={{
              position: "absolute",
              top: 430,
              left: 0,
              right: 0,
              display: "flex",
              justifyContent: "center",
              gap: 20,
            }}
          >
            {frame >= fAirWave && (
              <div
                style={{
                  backgroundColor: "rgba(15, 23, 42, 0.85)",
                  border: `2px solid ${CYAN}`,
                  color: CREAM_INK,
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 22,
                  padding: "10px 24px",
                  borderRadius: 999,
                  opacity: airPillIn,
                  transform: `scale(${interpolate(airPillIn, [0, 1], [0.85, 1])})`,
                }}
              >
                AIR CONDUCTION
              </div>
            )}
            {frame >= fBoneWave && (
              <div
                style={{
                  backgroundColor: "rgba(15, 23, 42, 0.85)",
                  border: `2px solid ${ORANGE}`,
                  color: CREAM_INK,
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 22,
                  padding: "10px 24px",
                  borderRadius: 999,
                  opacity: bonePillIn,
                  transform: `scale(${interpolate(bonePillIn, [0, 1], [0.85, 1])})`,
                }}
              >
                BONE CONDUCTION
              </div>
            )}
          </div>

          {/* 2.5D Isometric CSS Stage with gentle continuous 3D camera drift */}
          <div
            style={{
              width: 780,
              height: 540,
              transform: `perspective(1200px) rotateX(${52 + Math.sin(s2Local * 0.03) * 2.5}deg) rotateZ(${
                -26 + Math.cos(s2Local * 0.025) * 3.0
              }deg) scale(${interpolate(s2In, [0, 1], [0.86, 1])})`,
              opacity: s2In,
              backgroundColor: "rgba(15, 23, 42, 0.72)",
              border: "2px solid rgba(255, 255, 255, 0.14)",
              borderRadius: 36,
              boxShadow: "0 40px 80px rgba(0, 0, 0, 0.6)",
              backgroundImage:
                "linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)",
              backgroundSize: "48px 48px",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <svg width={700} height={460} viewBox="0 0 700 460">
              {/* Concentric sonar pulse rings radiating immediately from VOICE node */}
              {[0, 1].map((ringIdx) => {
                const cycle = ((s2Local + ringIdx * 45) % 90) / 90;
                const r = 36 + cycle * 96;
                const op = (1 - cycle) * 0.55;
                return (
                  <circle
                    key={ringIdx}
                    cx="140"
                    cy="230"
                    r={r}
                    fill="none"
                    stroke={ORANGE}
                    strokeWidth="2.5"
                    opacity={op}
                  />
                );
              })}

              {/* Source Node: VOICE (Left) */}
              <circle cx="140" cy="230" r="36" fill="rgba(250,248,245,0.12)" stroke={CREAM_INK} strokeWidth="3" />
              <rect x="134" y="214" width="12" height="20" rx="6" fill={CREAM_INK} />
              <path d="M 127 228 Q 140 242 153 228" fill="none" stroke={CREAM_INK} strokeWidth="2.5" strokeLinecap="round" />
              <text
                x="140"
                y="292"
                textAnchor="middle"
                fill={CREAM_INK}
                fontSize="20"
                fontWeight="800"
                fontFamily={SANS_FONT}
                letterSpacing="2"
              >
                VOICE
              </text>

              {/* Target Node: INNER EAR (Right) */}
              <circle cx="560" cy="230" r="38" fill="rgba(250,248,245,0.12)" stroke={CREAM_INK} strokeWidth="3" />
              <circle cx="560" cy="230" r="18" fill="none" stroke={CYAN} strokeWidth="2.5" />
              <circle cx="560" cy="230" r="7" fill={ORANGE} />
              <text
                x="560"
                y="294"
                textAnchor="middle"
                fill={CREAM_INK}
                fontSize="20"
                fontWeight="800"
                fontFamily={SANS_FONT}
                letterSpacing="2"
              >
                INNER EAR
              </text>

              {/* Path 1: Air Conduction (Cyan Arc) */}
              <path
                d="M 160 205 Q 350 40 540 205"
                fill="none"
                stroke={CYAN}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray="520"
                strokeDashoffset={520 * airDraw}
                style={{ filter: `drop-shadow(0 0 14px ${CYAN})` }}
              />

              {/* Path 2: Bone Conduction (Thick Burnt-Orange Straight Core) */}
              <path
                d="M 174 230 L 522 230"
                fill="none"
                stroke={ORANGE}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray="360"
                strokeDashoffset={360 * boneDraw}
                style={{ filter: `drop-shadow(0 0 18px ${ORANGE})` }}
              />
            </svg>
          </div>
        </AbsoluteFill>
      )}

      {/* SCENE 3 & 4: INTERACTIVE LIVE AUDIO EQUALIZER */}
      {frame >= fS3 && frame < fS5 && (
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          {/* Pulsing Bass Rings behind card during SKULL BASS: ON */}
          {frame >= fBassSurge && !isRecording && (
            <div
              style={{
                position: "absolute",
                width: 820,
                height: 540,
                borderRadius: 40,
                border: `3px solid ${ORANGE}`,
                opacity: 0.35,
                transform: `scale(${bassRingScale})`,
                pointerEvents: "none",
              }}
            />
          )}

          <div
            style={{
              ...glassCardStyle,
              width: 880,
              padding: "38px 46px",
              transform: `scale(${interpolate(s3In, [0, 1], [0.9, 1])})`,
              opacity: s3In,
            }}
          >
            {/* Top Source Toggle */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 34 }}>
              <div style={{ display: "flex", gap: 12 }}>
                <div
                  style={{
                    backgroundColor: !isRecording ? ORANGE : "rgba(255,255,255,0.08)",
                    color: CREAM_INK,
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 20,
                    padding: "10px 22px",
                    borderRadius: 999,
                  }}
                >
                  YOUR HEAD
                </div>
                <div
                  style={{
                    backgroundColor: isRecording ? CYAN : "rgba(255,255,255,0.08)",
                    color: isRecording ? NAVY_BG : "rgba(255,255,255,0.5)",
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 20,
                    padding: "10px 22px",
                    borderRadius: 999,
                  }}
                >
                  RECORDING
                </div>
              </div>

              <div
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 20,
                  color: isRecording ? CYAN : frame >= fBassSurge ? ORANGE : CREAM_INK,
                }}
              >
                {isRecording ? "SKULL BASS: OFF" : frame >= fBassSurge ? "SKULL BASS: ON" : "EQ LIVE"}
              </div>
            </div>

            {/* 3 Vertical EQ Faders */}
            <div style={{ display: "flex", justifyContent: "space-around", alignItems: "flex-end", height: 300 }}>
              {[
                {
                  label: "LOW / BASS",
                  db: bassDb,
                  pct: Math.round((bassDb / 14) * 85 + 10),
                  color: isRecording ? "rgba(148,163,184,0.45)" : ORANGE,
                },
                {
                  label: "MID",
                  db: 4.0 + Math.sin(frame * 0.14) * 0.6,
                  pct: 48 + Math.sin(frame * 0.14) * 5,
                  color: CREAM_INK,
                },
                {
                  label: "HIGH",
                  db: 6.0 + Math.cos(frame * 0.16) * 0.8,
                  pct: 60 + Math.cos(frame * 0.16) * 6,
                  color: CYAN,
                },
              ].map((band) => (
                <div key={band.label} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 210 }}>
                  <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 32, color: band.color, marginBottom: 14 }}>
                    +{Math.round(band.db)} dB
                  </div>
                  <div
                    style={{
                      width: 84,
                      height: 200,
                      borderRadius: 20,
                      backgroundColor: "rgba(255, 255, 255, 0.06)",
                      display: "flex",
                      alignItems: "flex-end",
                      padding: 6,
                    }}
                  >
                    <div
                      style={{
                        width: "100%",
                        height: `${band.pct}%`,
                        borderRadius: 14,
                        backgroundColor: band.color,
                        boxShadow: band.label === "LOW / BASS" && !isRecording ? `0 0 24px ${ORANGE}` : "none",
                      }}
                    />
                  </div>
                  <div style={{ marginTop: 14, fontFamily: SANS_FONT, fontWeight: 800, fontSize: 20, color: CREAM_INK }}>
                    {band.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* SCENE 5: MASKED KINETIC PAYOFF */}
      {frame >= fS5 && (
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          {/* Dual subtle breathing soundwave rings */}
          <svg
            width={620}
            height={620}
            viewBox="0 0 200 200"
            style={{
              position: "absolute",
              opacity: 0.28,
              transform: `scale(${1 + 0.05 * Math.sin(s5Local * 0.07)})`,
            }}
          >
            <circle cx="100" cy="100" r="88" fill="none" stroke={ORANGE} strokeWidth="2.5" strokeDasharray="10 8" />
            <circle cx="100" cy="100" r="66" fill="none" stroke={CYAN} strokeWidth="2" />
          </svg>

          {frame < fS5_B ? (
            <div
              style={{
                opacity: beat1Out,
                clipPath: `inset(0 ${Math.round((1 - beat1Prog) * 100)}% 0 0)`,
                filter: `blur(${(1 - beat1Prog) * 8}px)`,
                fontFamily: SANS_FONT,
                fontWeight: 800,
                fontSize: 68,
                color: CREAM_INK,
                textAlign: "center",
                padding: "0 80px",
              }}
            >
              You don&rsquo;t sound weird.
            </div>
          ) : (
            <div
              style={{
                clipPath: `inset(0 ${Math.round((1 - beat2Prog) * 100)}% 0 0)`,
                filter: `blur(${(1 - beat2Prog) * 8}px)`,
                fontFamily: SANS_FONT,
                fontWeight: 800,
                fontSize: 68,
                lineHeight: 1.24,
                color: CREAM_INK,
                textAlign: "center",
                padding: "0 80px",
              }}
            >
              <div>That&rsquo;s how</div>
              <div>
                <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE }}>
                  everyone else
                </span>
              </div>
              <div>hears you.</div>
            </div>
          )}

          {/* Subtle Closing Watermark in Final 1.5s */}
          {frame >= fWatermark && (
            <div
              style={{
                position: "absolute",
                top: 165,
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
      {headlineOpacity > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 170,
            left: 64,
            right: 64,
            textAlign: "center",
            opacity: headlineOpacity,
            clipPath: `inset(0 ${Math.round((1 - headlineIn) * 100)}% 0 0)`,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              fontFamily: SANS_FONT,
              fontWeight: 800,
              fontSize: 52,
              lineHeight: 1.18,
              letterSpacing: "-0.02em",
              color: CREAM_INK,
            }}
          >
            <div>
              Why Your Voice Sounds{" "}
              <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE }}>
                Weird
              </span>
            </div>
            <div>on Recordings</div>
          </div>
        </div>
      )}

      {/* WORD-BY-WORD CAPTIONS (stop cleanly right after "waves.") */}
      {activePhrase && frame < Math.round(39.3 * fps) && (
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
            gap: "14px 26px",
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
                  fontSize: 64,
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

export const VoiceWeirdShort: React.FC = () => {
  const { durationInFrames } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: NAVY_BG }}>
      {/* AUDIO LAYERS */}
      <Audio src={staticFile("vo-voice.mp3")} />
      <Audio src={staticFile("sfx/voice_sfx.mp3")} volume={0.34} />
      <Audio
        src={staticFile("bgm-pulse.mp3")}
        startFrom={9 * 60}
        loop
        volume={(f) =>
          interpolate(f, [Math.max(0, durationInFrames - 15), durationInFrames], [0.48, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })
        }
      />

      <CameraMotionBlur shutterAngle={180} samples={8}>
        <VoiceWeirdContent />
      </CameraMotionBlur>
    </AbsoluteFill>
  );
};
