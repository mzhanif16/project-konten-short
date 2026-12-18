import React, { useMemo } from "react";
import { CameraMotionBlur } from "@remotion/motion-blur";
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
import { PlainSightHost } from "./components/PlainSightHost";
import { StrangerVector } from "./components/StrangerVector";
import sidewalkManifest from "./data/sidewalkManifest.json";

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
const CYAN = "#38BDF8";
const ALERT_RED = "#EF4444";
const CREAM_INK = "#FAF8F5";
const NAVY_BG = "#0B132B";

const WHIP_EASE = Easing.bezier(0.22, 1, 0.36, 1);

const EMPHASIS_WORDS = new Set([
  "stranger",
  "left",
  "right",
  "awkward",
  "sidewalk",
  "dance",
  "mirror",
  "prediction",
  "loop",
  "predict",
  "split",
  "second",
  "eye",
  "contact",
  "signal",
  "micro-hesitations",
  "sync",
  "dodge",
  "break",
  "instantly",
  "stop",
  "eyes",
  "lock",
  "gaze",
  "shoulder",
  "subconsciously",
  "automatically",
  "way",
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
  backgroundColor: "rgba(15, 23, 42, 0.84)",
  border: "1px solid rgba(255, 255, 255, 0.16)",
  borderRadius: 24,
  boxShadow: "0 20px 52px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(255, 255, 255, 0.10)",
  backdropFilter: "blur(12px)",
};

const pillStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 12,
  padding: "12px 24px",
  borderRadius: 999,
  backgroundColor: "rgba(15, 23, 42, 0.88)",
  border: "1px solid rgba(255, 255, 255, 0.18)",
  boxShadow: "0 12px 32px rgba(0, 0, 0, 0.45)",
  backdropFilter: "blur(10px)",
};

const DUST = Array.from({ length: 18 }).map((_, i) => ({
  x: ((i * 179) % 980) + 50,
  y: ((i * 257) % 1760) + 80,
  size: 3 + (i % 3) * 1.5,
  speed: 0.45 + (i % 4) * 0.15,
  color: i % 2 === 0 ? "rgba(56,189,248,0.34)" : "rgba(232,106,51,0.30)",
}));

const SidewalkContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;

  const lines = useMemo(() => {
    const map: Record<string, (typeof sidewalkManifest.lines)[number]> = {};
    for (const l of sidewalkManifest.lines) {
      map[l.id] = l;
    }
    return map;
  }, []);

  // Scene & beat frame boundaries strictly synced to sidewalkManifest.json
  const fWalkStop = Math.round((lines["01a"].startSec + 1.8) * fps);
  const fStepLeft = Math.round((lines["01a"].startSec + 2.35) * fps);
  const fStepRight = Math.round(lines["01b"].startSec * fps);
  const fMicroDodge = Math.round(lines["01c"].startSec * fps);
  const fPushIn = Math.round((lines["01c"].startSec + 1.1) * fps);

  const fS2 = Math.round(lines["02a"].startSec * fps);
  const fS2b = Math.round(lines["03a"].startSec * fps);
  const fS2c = Math.round(lines["03b"].startSec * fps);

  const fS3 = Math.round(lines["04a"].startSec * fps);
  const fToggleOff = Math.round(lines["04b"].startSec * fps);
  const fGazeLock = Math.round(lines["05a"].startSec * fps);

  const fS4 = Math.round(lines["05b"].startSec * fps);
  const fS4Beat2 = Math.round((lines["05b"].startSec + 3.2) * fps);

  const phrases = useMemo(() => buildPhrases(sidewalkManifest.words as WordTiming[]), []);
  const activePhrase = phrases.find((p) => t >= p.start && t <= p.end);

  // Scene 1: Walk toward each other -> halt -> left -> right -> 3rd micro-dodge -> push-in
  const walkApproach = interpolate(frame, [0, fWalkStop], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const dodgeLeft = interpolate(frame, [fStepLeft, fStepLeft + 13], [0, -115], {
    easing: WHIP_EASE,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const dodgeRight = interpolate(frame, [fStepRight, fStepRight + 13], [0, 230], {
    easing: WHIP_EASE,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const dodgeThird = interpolate(frame, [fMicroDodge, fMicroDodge + 12], [0, -115], {
    easing: WHIP_EASE,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const danceOffset = dodgeLeft + dodgeRight + dodgeThird;

  const isWalkingS1 = frame < fWalkStop;
  const isAwkwardFreeze = frame >= fPushIn && frame < fS2;
  const walkCycle = Math.sin(t * 9.0);
  const s1PushZoom = interpolate(frame, [fPushIn, fPushIn + 18], [1, 1.92], {
    easing: WHIP_EASE,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s1PushY = interpolate(frame, [fPushIn, fPushIn + 18], [0, -180], {
    easing: WHIP_EASE,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Periodic natural blink
  const blinkFrame = frame % 150;
  const eyeBlink = blinkFrame > 142 ? 0.15 : 1;

  // Scene 2: 2.5D Isometric Mirror Prediction Loop + strictly synced meter (28% -> 98%)
  const s2Enter = spring({
    frame: Math.max(0, frame - fS2),
    fps,
    config: { damping: 15, stiffness: 170, mass: 0.85 },
  });
  const mirrorSyncPct = Math.round(
    interpolate(frame, [fS2, fS2c + 120], [28, 98], {
      easing: Easing.out(Easing.quad),
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );
  const packetPhase = ((t * 2.4) % 1 + 1) % 1;
  const jitterX = Math.sin(t * 14) * (frame >= fS2b ? 28 : 14);

  // Scene 3: Eye Contact OFF -> Gaze Vector Past Shoulder
  const isEyeContactOff = frame >= fToggleOff;
  const toggleMix = interpolate(frame, [fToggleOff, fToggleOff + 14], [0, 1], {
    easing: WHIP_EASE,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const gazeBeamProg = interpolate(frame, [fGazeLock, fGazeLock + 24], [0, 1], {
    easing: WHIP_EASE,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const glideProg = interpolate(frame, [fGazeLock + 36, fS4 - 6], [0, 1], {
    easing: Easing.bezier(0.25, 0.85, 0.25, 1),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Scene 4: Clean Editorial Payoff + PlainSight wordmark in final 1.5s
  const wordmarkOp = interpolate(
    frame,
    [Math.max(0, durationInFrames - 90), Math.max(1, durationInFrames - 55)],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  return (
    <AbsoluteFill
      style={{
        background: "radial-gradient(circle at 50% 38%, #162544 0%, #0B132B 58%, #070C1B 100%)",
        overflow: "hidden",
      }}
    >
      {/* Overhead Streetlamp / Hallway Light Pools */}
      <div
        style={{
          position: "absolute",
          top: 220,
          left: "50%",
          transform: "translateX(-50%)",
          width: 780,
          height: 520,
          borderRadius: "50%",
          background:
            frame >= fS2 && frame < fToggleOff
              ? "radial-gradient(circle, rgba(239,68,68,0.14) 0%, transparent 70%)"
              : frame >= fToggleOff && frame < fS4
                ? "radial-gradient(circle, rgba(56,189,248,0.16) 0%, transparent 70%)"
                : "radial-gradient(circle, rgba(232,106,51,0.12) 0%, transparent 70%)",
          pointerEvents: "none",
        }}
      />

      {/* Ambient Floating Dust */}
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {DUST.map((d, idx) => (
          <circle
            key={idx}
            cx={d.x + Math.sin(t * d.speed + idx) * 14}
            cy={((d.y - t * 18 * d.speed) % 1920 + 1920) % 1920}
            r={d.size}
            fill={d.color}
            opacity={0.55}
          />
        ))}
      </svg>

      {/* ==================== SCENE 1: AWKWARD SIDEWALK DANCE GAG ==================== */}
      {frame < fS2 + 8 && (
        <AbsoluteFill
          style={{
            opacity: interpolate(frame, [fS2 - 6, fS2 + 8], [1, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          {/* Camera Push-In Container */}
          <div
            style={{
              width: "100%",
              height: "100%",
              transform: `translateY(${s1PushY}px) scale(${s1PushZoom})`,
              transformOrigin: "50% 62%",
            }}
          >
            <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
              {/* Perspective Architectural Sidewalk Floor Tiles */}
              <polygon
                points="60,1480 1020,1480 780,700 300,700"
                fill="#111C38"
                stroke="rgba(56,189,248,0.18)"
                strokeWidth={2}
              />
              {[0.2, 0.4, 0.6, 0.8].map((r, idx) => {
                const y = 700 + r * 780;
                const xL = 300 - r * 240;
                const xR = 780 + r * 240;
                return (
                  <line
                    key={idx}
                    x1={xL}
                    y1={y}
                    x2={xR}
                    y2={y}
                    stroke="rgba(255,255,255,0.07)"
                    strokeWidth={2}
                  />
                );
              })}
              <line
                x1={540}
                y1={700}
                x2={540}
                y2={1480}
                stroke="rgba(232,106,51,0.28)"
                strokeWidth={3}
                strokeDasharray="16 14"
              />

              {/* Flashing Neon Directional Chevrons */}
              {frame >= fStepLeft && frame < fStepRight && (
                <g opacity={0.92}>
                  <text
                    x={280}
                    y={920}
                    textAnchor="middle"
                    fontFamily={SANS_FONT}
                    fontWeight={900}
                    fontSize={68}
                    fill={CYAN}
                  >
                    ← ←
                  </text>
                </g>
              )}
              {frame >= fStepRight && frame < fMicroDodge && (
                <g opacity={0.92}>
                  <text
                    x={800}
                    y={920}
                    textAnchor="middle"
                    fontFamily={SANS_FONT}
                    fontWeight={900}
                    fontSize={68}
                    fill={ORANGE}
                  >
                    → →
                  </text>
                </g>
              )}

              {/* Stranger (Mid-ground, facing camera/Host) */}
              <StrangerVector
                x={540 + danceOffset * 0.88}
                y={interpolate(walkApproach, [0, 1], [760, 860])}
                scale={interpolate(walkApproach, [0, 1], [0.68, 0.78])}
                facing={-1}
                bounceY={isWalkingS1 ? Math.abs(walkCycle) * -5 : 0}
                leftLegDeg={isWalkingS1 ? -walkCycle * 18 : 0}
                rightLegDeg={isWalkingS1 ? walkCycle * 18 : 0}
                pose={frame >= fStepLeft ? "shrug" : "walk"}
                browMood={frame >= fStepLeft ? "confused" : "neutral"}
                eyeScaleY={eyeBlink}
              />

              {/* PlainSight Host (Foreground) */}
              <PlainSightHost
                x={540 + danceOffset}
                y={interpolate(walkApproach, [0, 1], [1220, 1080])}
                scale={interpolate(walkApproach, [0, 1], [1.14, 1.06])}
                facing={1}
                bounceY={isWalkingS1 ? Math.abs(walkCycle) * -7 : 0}
                leftLegDeg={isWalkingS1 ? walkCycle * 18 : 0}
                rightLegDeg={isWalkingS1 ? -walkCycle * 18 : 0}
                pose={isAwkwardFreeze ? "freeze" : frame >= fStepLeft ? "shrug" : "walk"}
                browMood={frame >= fStepLeft ? "confused" : "neutral"}
                eyeScaleY={isAwkwardFreeze ? 1.18 : eyeBlink}
                headTiltDeg={isAwkwardFreeze ? 4 : 0}
              />

              {/* Sweat Drop on Host's face during awkward freeze */}
              {isAwkwardFreeze && (
                <path
                  d="M 594 940 Q 604 958 594 968 Q 584 958 594 940 Z"
                  fill={CYAN}
                  opacity={0.9}
                />
              )}
            </svg>
          </div>

          {/* Frosted Pill centered cleanly above Host's hair during push-in */}
          {isAwkwardFreeze && (
            <div
              style={{
                position: "absolute",
                top: 390,
                left: 0,
                right: 0,
                display: "flex",
                justifyContent: "center",
                pointerEvents: "none",
              }}
            >
              <div
                style={{
                  ...pillStyle,
                  border: "1.5px solid rgba(232, 106, 51, 0.65)",
                  transform: `scale(${spring({
                    frame: frame - fPushIn,
                    fps,
                    config: { damping: 14, stiffness: 260 },
                  })})`,
                }}
              >
                <span
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: "50%",
                    backgroundColor: ORANGE,
                    boxShadow: `0 0 12px ${ORANGE}`,
                  }}
                />
                <span
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 24,
                    color: CREAM_INK,
                    letterSpacing: "0.04em",
                  }}
                >
                  AWKWARD LOOP: LOCKED
                </span>
              </div>
            </div>
          )}
        </AbsoluteFill>
      )}

      {/* ==================== SCENE 2: 2.5D ISOMETRIC MIRROR PREDICTION LOOP ==================== */}
      {frame >= fS2 && frame < fS3 + 8 && (
        <AbsoluteFill
          style={{
            opacity: interpolate(frame, [fS2, fS2 + 10, fS3 - 4, fS3 + 8], [0, 1, 1, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          {/* Top-center pill */}
          <div
            style={{
              position: "absolute",
              top: 390,
              left: 64,
              right: 64,
              display: "flex",
              justifyContent: "center",
              transform: `translateY(${interpolate(s2Enter, [0, 1], [24, 0])}px)`,
            }}
          >
            <div style={{ ...pillStyle, border: "1px solid rgba(239,68,68,0.45)" }}>
              <span style={{ width: 12, height: 12, borderRadius: "50%", backgroundColor: ALERT_RED }} />
              <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 22, color: CREAM_INK, letterSpacing: "0.04em" }}>
                REACTING TO MICRO-HESITATIONS
              </span>
            </div>
          </div>

          {/* 2.5D Isometric Vector Corridor Stage */}
          <div
            style={{
              position: "absolute",
              top: 500,
              left: 90,
              right: 90,
              height: 540,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                width: 780,
                height: 480,
                borderRadius: 32,
                backgroundColor: "rgba(17, 28, 56, 0.92)",
                border: "2px solid rgba(56, 189, 248, 0.25)",
                boxShadow: "0 36px 80px rgba(0, 0, 0, 0.65)",
                transform: `perspective(1200px) rotateX(52deg) rotateZ(-24deg) scale(${interpolate(s2Enter, [0, 1], [0.86, 1])})`,
                position: "relative",
              }}
            >
              <svg width={780} height={480} viewBox="0 0 780 480">
                {/* Corridor Grid */}
                {[120, 240, 360].map((y) => (
                  <line key={y} x1={40} y1={y} x2={740} y2={y} stroke="rgba(255,255,255,0.07)" strokeWidth={2} />
                ))}
                {[195, 390, 585].map((x) => (
                  <line key={x} x1={x} y1={40} x2={x} y2={440} stroke="rgba(255,255,255,0.07)" strokeWidth={2} />
                ))}

                {/* Alert-Red Dashed Gaze Beam */}
                <line
                  x1={200}
                  y1={350}
                  x2={580}
                  y2={130}
                  stroke={ALERT_RED}
                  strokeWidth={6}
                  strokeDasharray="14 10"
                  strokeDashoffset={-frame * 3}
                />

                {/* Signal Packets Pinging Back and Forth */}
                <circle
                  cx={interpolate(packetPhase, [0, 1], [200, 580])}
                  cy={interpolate(packetPhase, [0, 1], [350, 130])}
                  r={11}
                  fill={ORANGE}
                />
                <circle
                  cx={interpolate(packetPhase, [0, 1], [580, 200])}
                  cy={interpolate(packetPhase, [0, 1], [130, 350])}
                  r={11}
                  fill={CYAN}
                />

                {/* Beam Label */}
                <g transform="translate(390, 240) rotate(-30)">
                  <rect x={-165} y={-24} width={330} height={48} rx={24} fill="#0F172A" stroke={ALERT_RED} strokeWidth={2.5} />
                  <text y={8} textAnchor="middle" fontFamily={SANS_FONT} fontWeight={800} fontSize={20} fill={ALERT_RED}>
                    EYE CONTACT: SIGNAL LOOP
                  </text>
                </g>

                {/* Bottom-Left Node: YOU (with jittering mirror path arrow) */}
                <g transform={`translate(${200 + jitterX}, 350)`}>
                  <line x1={0} y1={0} x2={jitterX * 1.4} y2={-70} stroke={ORANGE} strokeWidth={5} strokeDasharray="8 6" />
                  <circle r={42} fill="#1E293B" stroke={ORANGE} strokeWidth={5} />
                  <text y={8} textAnchor="middle" fontFamily={SANS_FONT} fontWeight={900} fontSize={22} fill={CREAM_INK}>
                    YOU
                  </text>
                </g>

                {/* Top-Right Node: STRANGER (identical mirror jitter) */}
                <g transform={`translate(${580 + jitterX}, 130)`}>
                  <line x1={0} y1={0} x2={jitterX * 1.4} y2={70} stroke={CYAN} strokeWidth={5} strokeDasharray="8 6" />
                  <circle r={48} fill="#1E293B" stroke={CYAN} strokeWidth={5} />
                  <text y={5} textAnchor="middle" fontFamily={SANS_FONT} fontWeight={900} fontSize={14} fill={CREAM_INK}>
                    STRANGER
                  </text>
                </g>
              </svg>
            </div>
          </div>

          {/* Floating Frosted-Glass Telemetry Card (100% Synced Bar & Number) */}
          <div
            style={{
              ...glassCardStyle,
              position: "absolute",
              top: 1080,
              left: 88,
              right: 88,
              padding: "28px 34px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 26, color: CREAM_INK }}>
                MIRROR SYNC
              </span>
              <span style={{ fontFamily: SANS_FONT, fontWeight: 900, fontSize: 28, color: ALERT_RED }}>
                {mirrorSyncPct}% COLLISION
              </span>
            </div>
            <div
              style={{
                width: "100%",
                height: 18,
                borderRadius: 999,
                backgroundColor: "rgba(255, 255, 255, 0.10)",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${mirrorSyncPct}%`,
                  height: "100%",
                  borderRadius: 999,
                  background: `linear-gradient(90deg, ${ORANGE} 0%, ${ALERT_RED} 100%)`,
                }}
              />
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* ==================== SCENE 3: THE GAZE-LOCK FIX ==================== */}
      {frame >= fS3 && frame < fS4 + 8 && (
        <AbsoluteFill
          style={{
            opacity: interpolate(frame, [fS3, fS3 + 10, fS4 - 6, fS4 + 8], [0, 1, 1, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          {/* Top-Center HUD Toggle: EYE CONTACT ON -> OFF */}
          <div
            style={{
              position: "absolute",
              top: 390,
              left: 64,
              right: 64,
              display: "flex",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                ...pillStyle,
                border: isEyeContactOff
                  ? "2px solid rgba(56, 189, 248, 0.70)"
                  : "2px solid rgba(239, 68, 68, 0.70)",
              }}
            >
              <span
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: "50%",
                  backgroundColor: isEyeContactOff ? CYAN : ALERT_RED,
                  boxShadow: `0 0 12px ${isEyeContactOff ? CYAN : ALERT_RED}`,
                }}
              />
              <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 25, color: CREAM_INK }}>
                {isEyeContactOff ? "EYE CONTACT: OFF" : "EYE CONTACT: ON"}
              </span>
            </div>
          </div>

          {/* 2D Character Corridor */}
          <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
            <polygon
              points="100,1420 980,1420 780,660 300,660"
              fill="#111C38"
              stroke={isEyeContactOff ? "rgba(56,189,248,0.28)" : "rgba(239,68,68,0.28)"}
              strokeWidth={2}
            />
            <line
              x1={540}
              y1={660}
              x2={540}
              y2={1420}
              stroke={isEyeContactOff ? "rgba(56,189,248,0.25)" : "rgba(239,68,68,0.25)"}
              strokeWidth={3}
              strokeDasharray="16 14"
            />

            {/* Tense Red Gaze Beam (fades out on EYE CONTACT OFF) */}
            {toggleMix < 0.95 && (
              <line
                x1={540}
                y1={1010}
                x2={540}
                y2={840}
                stroke={ALERT_RED}
                strokeWidth={5}
                strokeDasharray="10 8"
                opacity={1 - toggleMix}
              />
            )}

            {/* Stranger Sidestepping Cleanly to Left Lane */}
            <StrangerVector
              x={interpolate(glideProg, [0, 1], [540, 360])}
              y={interpolate(glideProg, [0, 1], [850, 1020])}
              scale={interpolate(glideProg, [0, 1], [0.78, 0.88])}
              facing={-1}
              pose={glideProg > 0.1 ? "sidestep" : "walk"}
              browMood="neutral"
              eyeScaleY={eyeBlink}
            />

            {/* Cyan Ping Ring Above Stranger's Head: PATH READ ✓ */}
            {glideProg > 0.05 && (
              <g
                transform={`translate(${interpolate(glideProg, [0, 1], [540, 360])}, ${
                  interpolate(glideProg, [0, 1], [705, 865])
                })`}
                opacity={interpolate(glideProg, [0.05, 0.25], [0, 1], { extrapolateRight: "clamp" })}
              >
                <rect x={-98} y={-22} width={196} height={44} rx={22} fill="#0F172A" stroke={CYAN} strokeWidth={2} />
                <text y={7} textAnchor="middle" fontFamily={SANS_FONT} fontWeight={800} fontSize={19} fill={CYAN}>
                  PATH READ ✓
                </text>
              </g>
            )}

            {/* Host Gliding Past Into Open Right Lane */}
            <PlainSightHost
              x={interpolate(glideProg, [0, 1], [540, 660])}
              y={interpolate(glideProg, [0, 1], [1080, 880])}
              scale={interpolate(glideProg, [0, 1], [1.06, 0.94])}
              facing={1}
              leftLegDeg={glideProg > 0.05 ? Math.sin(t * 7) * 16 : 0}
              rightLegDeg={glideProg > 0.05 ? -Math.sin(t * 7) * 16 : 0}
              pose={glideProg > 0.65 ? "aha" : "walk"}
              browMood="aha"
              headTiltDeg={frame >= fGazeLock ? 8 : 0}
              eyeScaleY={eyeBlink}
            />

            {/* Calm Cyan Gaze Vector + PATH: LOCKED Pill Strictly Above Host's Head */}
            {frame >= fGazeLock && (() => {
              const hostX = interpolate(glideProg, [0, 1], [540, 660]);
              const hostY = interpolate(glideProg, [0, 1], [1080, 880]);
              const hostScale = interpolate(glideProg, [0, 1], [1.06, 0.94]);
              const hairTopY = hostY - 174 * hostScale;
              const pillCenterY = hairTopY - 68; // >= 44px clearance above hair
              const pillCenterX = hostX + 36;
              const arrowTipY = pillCenterY - 82;
              const arrowTipX = pillCenterX + 12;
              return (
                <g opacity={gazeBeamProg}>
                  <line
                    x1={pillCenterX - 6}
                    y1={pillCenterY - 26}
                    x2={interpolate(gazeBeamProg, [0, 1], [pillCenterX - 6, arrowTipX])}
                    y2={interpolate(gazeBeamProg, [0, 1], [pillCenterY - 26, arrowTipY + 14])}
                    stroke={CYAN}
                    strokeWidth={6}
                    strokeDasharray="12 8"
                  />
                  <polygon
                    points={`${arrowTipX},${arrowTipY} ${arrowTipX - 14},${arrowTipY + 26} ${arrowTipX + 14},${arrowTipY + 26}`}
                    fill={CYAN}
                    opacity={gazeBeamProg}
                  />

                  {/* PATH: LOCKED Pill */}
                  <g transform={`translate(${pillCenterX}, ${pillCenterY})`}>
                    <rect x={-110} y={-24} width={220} height={48} rx={24} fill="#0F172A" stroke={CYAN} strokeWidth={2} />
                    <text y={8} textAnchor="middle" fontFamily={SANS_FONT} fontWeight={800} fontSize={20} fill={CYAN}>
                      PATH: LOCKED
                    </text>
                  </g>
                </g>
              );
            })()}
          </svg>
        </AbsoluteFill>
      )}

      {/* ==================== SCENE 4: CLEAN EDITORIAL PAYOFF ==================== */}
      {frame >= fS4 && (
        <AbsoluteFill
          style={{
            opacity: interpolate(frame, [fS4, fS4 + 14], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          {/* Parallel Non-Colliding Glowing Pathways in Background */}
          <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, opacity: 0.48 }}>
            <path
              d="M 330 1920 C 330 1300 330 620 330 0"
              fill="none"
              stroke={CYAN}
              strokeWidth={10}
              strokeDasharray="28 20"
              strokeDashoffset={frame * 4}
            />
            <path
              d="M 750 1920 C 750 1300 750 620 750 0"
              fill="none"
              stroke={ORANGE}
              strokeWidth={10}
              strokeDasharray="28 20"
              strokeDashoffset={-frame * 4}
            />
          </svg>

          {/* Subtle PlainSight Wordmark near top safe zone in final 1.5s */}
          <div
            style={{
              position: "absolute",
              top: 310,
              left: 0,
              right: 0,
              textAlign: "center",
              opacity: wordmarkOp,
            }}
          >
            <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 38, color: CREAM_INK, letterSpacing: "-0.02em" }}>
              Pla
              <span style={{ position: "relative", display: "inline-block" }}>
                ı
                <span
                  style={{
                    position: "absolute",
                    top: 3,
                    left: "50%",
                    transform: "translateX(-50%)",
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    backgroundColor: ORANGE,
                  }}
                />
              </span>
              n
            </span>
            <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, fontSize: 40, color: ORANGE }}>
              Sight
            </span>
          </div>

          {/* 2-Stage Masked Kinetic Typography */}
          <div
            style={{
              position: "absolute",
              top: 660,
              left: 84,
              right: 84,
              textAlign: "center",
              display: "flex",
              flexDirection: "column",
              gap: 36,
            }}
          >
            <div
              style={{
                fontFamily: SANS_FONT,
                fontWeight: 800,
                fontSize: 56,
                lineHeight: 1.18,
                color: CREAM_INK,
                opacity: interpolate(frame, [fS4, fS4 + 16], [0, 1], { extrapolateRight: "clamp" }),
                transform: `translateY(${interpolate(frame, [fS4, fS4 + 16], [24, 0], {
                  easing: WHIP_EASE,
                  extrapolateRight: "clamp",
                })}px)`,
              }}
            >
              Their brain reads your path.
            </div>

            {frame >= fS4Beat2 && (
              <div
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 60,
                  lineHeight: 1.18,
                  color: CREAM_INK,
                  opacity: interpolate(frame, [fS4Beat2, fS4Beat2 + 16], [0, 1], { extrapolateRight: "clamp" }),
                  transform: `translateY(${interpolate(frame, [fS4Beat2, fS4Beat2 + 16], [28, 0], {
                    easing: WHIP_EASE,
                    extrapolateRight: "clamp",
                  })}px)`,
                }}
              >
                They automatically{" "}
                <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE }}>
                  step out of your way.
                </span>
              </div>
            )}
          </div>
        </AbsoluteFill>
      )}

      {/* WORD-BY-WORD KINETIC CAPTIONS (Hidden cleanly right after "exact side you want to walk.") */}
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
            const scale = isSpoken ? interpolate(pop, [0, 1], [0.94, 1.05]) : 1.0;

            return (
              <span
                key={`${w.startSec}-${idx}`}
                style={{
                  display: "inline-block",
                  transform: `scale(${scale})`,
                  fontFamily: isKey && isSpoken ? SERIF_FONT : SANS_FONT,
                  fontStyle: isKey && isSpoken ? "italic" : "normal",
                  fontWeight: 800,
                  fontSize: 60,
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

export const SidewalkDanceShort: React.FC = () => {
  const { durationInFrames } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: NAVY_BG }}>
      <Audio src={staticFile("vo-sidewalk.mp3")} />
      <Audio src={staticFile("sfx/sidewalk_sfx.mp3")} volume={0.36} />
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
        <SidewalkContent />
      </CameraMotionBlur>
    </AbsoluteFill>
  );
};
