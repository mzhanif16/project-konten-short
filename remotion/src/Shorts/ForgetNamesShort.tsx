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
import { AlexVector } from "./components/AlexVector";
import nameManifest from "./data/nameManifest.json";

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
  "hand",
  "smile",
  "forget",
  "name",
  "two",
  "seconds",
  "bad",
  "memory",
  "next-in-line",
  "effect",
  "listening",
  "95%",
  "bandwidth",
  "rehearsing",
  "normal",
  "saved",
  "lock",
  "effortlessly",
  "alex",
  "echo",
  "autopilot",
  "active",
  "storage",
  "sticks",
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
  backgroundColor: "rgba(15, 23, 42, 0.86)",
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
  backgroundColor: "rgba(15, 23, 42, 0.90)",
  border: "1px solid rgba(255, 255, 255, 0.18)",
  boxShadow: "0 12px 32px rgba(0, 0, 0, 0.45)",
  backdropFilter: "blur(10px)",
};

const DUST = Array.from({ length: 18 }).map((_, i) => ({
  x: ((i * 179) % 980) + 50,
  y: ((i * 257) % 1760) + 80,
  size: 3 + (i % 3) * 1.5,
  speed: 0.45 + (i % 4) * 0.15,
  color: i % 2 === 0 ? "rgba(56,189,248,0.32)" : "rgba(232,106,51,0.28)",
}));

const ForgetNamesContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;

  const lines = useMemo(() => {
    const map: Record<string, (typeof nameManifest.lines)[number]> = {};
    for (const l of nameManifest.lines) {
      map[l.id] = l;
    }
    return map;
  }, []);

  // Scene & beat frame boundaries synced strictly to nameManifest.json
  const fAlexSpeak = Math.round((lines["01a"].startSec + 1.2) * fps);
  const fTagBounce = Math.round((lines["01a"].startSec + 3.7) * fps);
  const fPushIn = Math.round((lines["01a"].startSec + 4.8) * fps);

  const fS2 = Math.round(lines["02a"].startSec * fps);
  const fS2c = Math.round(lines["02c"].startSec * fps);
  const fS2d = Math.round(lines["02d"].startSec * fps);

  const fS3 = Math.round(lines["03a"].startSec * fps);
  const fToggleActive = Math.round((lines["03a"].endSec - 0.15) * fps);
  const fHostEcho = Math.round((lines["03b"].startSec + 2.7) * fps);

  const fS4 = Math.round(lines["04a"].startSec * fps);
  const fS4Beat2 = Math.round((lines["04a"].startSec + 4.0) * fps);

  const phrases = useMemo(() => buildPhrases(nameManifest.words as WordTiming[]), []);
  const activePhrase = phrases.find((p) => t >= p.start && t <= p.end);

  // Periodic blink + Scene 1 double-blink
  const periodicBlink = frame % 150 > 142 ? 0.15 : 1;
  const s1DoubleBlink =
    (frame >= fPushIn + 40 && frame <= fPushIn + 46) || (frame >= fPushIn + 65 && frame <= fPushIn + 71)
      ? 0.15
      : periodicBlink;

  // Scene 1: Handshake bob + ALEX tag float/bounce + close-up push-in
  const handshakeBob = Math.sin(t * 7.5) * 4;
  const alexTagX =
    frame < fTagBounce
      ? interpolate(frame, [fAlexSpeak + 14, fTagBounce], [625, 485], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
      : interpolate(frame, [fTagBounce, fTagBounce + 24], [485, 585], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const alexTagY =
    frame < fTagBounce
      ? interpolate(frame, [fAlexSpeak + 14, fTagBounce], [840, 815], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
      : interpolate(frame, [fTagBounce, fTagBounce + 24], [815, 920], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const alexTagOp =
    frame < fAlexSpeak + 14
      ? 0
      : frame < fTagBounce
        ? 1
        : interpolate(frame, [fTagBounce, fTagBounce + 24], [1, 0], { extrapolateRight: "clamp" });

  const s1Zoom = interpolate(frame, [fPushIn, fPushIn + 18], [1, 1.85], {
    easing: WHIP_EASE,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s1PanX = interpolate(frame, [fPushIn, fPushIn + 18], [0, 112], {
    easing: WHIP_EASE,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s1PanY = interpolate(frame, [fPushIn, fPushIn + 18], [0, -85], {
    easing: WHIP_EASE,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Scene 2: 2.5D Isometric Bandwidth Split (40%->95% vs 50%->5%)
  const s2Enter = spring({
    frame: Math.max(0, frame - fS2),
    fps,
    config: { damping: 15, stiffness: 170, mass: 0.85 },
  });
  const rehearsePct = Math.round(
    interpolate(frame, [fS2, fS2c + 180], [40, 95], {
      easing: Easing.out(Easing.quad),
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );
  const listenPct = Math.round(
    interpolate(frame, [fS2, fS2c + 180], [50, 5], {
      easing: Easing.out(Easing.quad),
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );
  const packetDropProg = interpolate(frame, [fS2d, fS2d + 75], [0, 1], {
    easing: Easing.in(Easing.quad),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Scene 3: Active Echo Fix (5% -> 98% MEMORY LOCK)
  const isActiveStorage = frame >= fToggleActive;
  const echoWaveProg = interpolate(frame, [fHostEcho + 12, fHostEcho + 65], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const memoryLockPct = Math.round(
    interpolate(frame, [fHostEcho + 15, fS4 - 8], [5, 98], {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );

  // Scene 4: PlainSight wordmark fade in final 1.5s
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
      {/* Architectural Lounge Overhead Light Pool */}
      <div
        style={{
          position: "absolute",
          top: 200,
          left: "50%",
          transform: "translateX(-50%)",
          width: 800,
          height: 540,
          borderRadius: "50%",
          background:
            frame >= fS2 && frame < fToggleActive
              ? "radial-gradient(circle, rgba(232,106,51,0.14) 0%, transparent 70%)"
              : frame >= fToggleActive && frame < fS4
                ? "radial-gradient(circle, rgba(56,189,248,0.16) 0%, transparent 70%)"
                : "radial-gradient(circle, rgba(232,106,51,0.11) 0%, transparent 70%)",
          pointerEvents: "none",
        }}
      />

      {/* Floating Dust */}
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

      {/* ==================== SCENE 1: HANDSHAKE & INSTANT WIPEOUT ==================== */}
      {frame < fS2 + 8 && (
        <AbsoluteFill
          style={{
            opacity: interpolate(frame, [fS2 - 6, fS2 + 8], [1, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          {/* Camera Zoom Container */}
          <div
            style={{
              width: "100%",
              height: "100%",
              transform: `translate(${s1PanX}px, ${s1PanY}px) scale(${s1Zoom})`,
              transformOrigin: "50% 55%",
            }}
          >
            <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
              {/* Minimalist Lounge Floor */}
              <ellipse cx={540} cy={1210} rx={420} ry={48} fill="rgba(56,189,248,0.06)" stroke="rgba(255,255,255,0.08)" strokeWidth={2} />

              {/* PlainSight Host (Left) */}
              <PlainSightHost
                x={428}
                y={990}
                scale={1.04}
                facing={1}
                rightArmDeg={-46 + handshakeBob}
                leftArmDeg={10}
                pose={frame >= fPushIn ? "freeze" : "walk"}
                browMood={frame >= fPushIn ? "confused" : "neutral"}
                eyeScaleY={frame >= fPushIn ? 1.16 * s1DoubleBlink : s1DoubleBlink}
              />

              {/* Alex (Right) */}
              <AlexVector
                x={652}
                y={990}
                scale={1.04}
                facing={-1}
                rightArmDeg={-46 - handshakeBob}
                leftArmDeg={10}
                eyeScaleY={periodicBlink}
              />

              {/* Alex Speech Pill: "Hi, I'm ALEX!" */}
              {frame >= fAlexSpeak && frame < fPushIn && (
                <g
                  transform={`translate(690, 765) scale(${spring({
                    frame: frame - fAlexSpeak,
                    fps,
                    config: { damping: 14, stiffness: 240 },
                  })})`}
                >
                  <rect x={-118} y={-28} width={236} height={56} rx={28} fill="#0F172A" stroke={CYAN} strokeWidth={2.5} />
                  <text y={8} textAnchor="middle" fontFamily={SANS_FONT} fontWeight={800} fontSize={23} fill={CREAM_INK}>
                    Hi, I&apos;m <tspan fill={CYAN}>ALEX!</tspan>
                  </text>
                </g>
              )}

              {/* Invisible Orange Shield Arc */}
              {frame >= fTagBounce - 6 && frame < fTagBounce + 20 && (
                <path
                  d="M 435 765 Q 475 820 435 875"
                  fill="none"
                  stroke={ORANGE}
                  strokeWidth={6}
                  strokeLinecap="round"
                  opacity={interpolate(frame, [fTagBounce - 6, fTagBounce, fTagBounce + 20], [0, 1, 0], {
                    extrapolateRight: "clamp",
                  })}
                />
              )}

              {/* Floating ALEX Name-Tag Bouncing Off */}
              {alexTagOp > 0.02 && (
                <g
                  transform={`translate(${alexTagX}, ${alexTagY}) rotate(${
                    frame >= fTagBounce ? interpolate(frame, [fTagBounce, fTagBounce + 24], [0, 38]) : 0
                  })`}
                  opacity={alexTagOp}
                >
                  <rect x={-64} y={-24} width={128} height={48} rx={24} fill="#0F172A" stroke={CYAN} strokeWidth={2.5} />
                  <text y={8} textAnchor="middle" fontFamily={SANS_FONT} fontWeight={900} fontSize={22} fill={CYAN}>
                    ALEX
                  </text>
                </g>
              )}
            </svg>
          </div>

          {/* Floating Pill Anchored >= 40px Above Host's Hair: BRAIN: ELEVATOR MUSIC */}
          {frame >= fPushIn && (
            <div
              style={{
                position: "absolute",
                top: 400,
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
                  border: "1.5px solid rgba(232, 106, 51, 0.70)",
                  transform: `scale(${spring({
                    frame: frame - fPushIn,
                    fps,
                    config: { damping: 14, stiffness: 260 },
                  })})`,
                }}
              >
                <span style={{ fontSize: 24, color: ORANGE }}>♪</span>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 23, color: CREAM_INK, letterSpacing: "0.04em" }}>
                  BRAIN: ELEVATOR MUSIC
                </span>
                <span style={{ fontSize: 24, color: CYAN }}>♫</span>
              </div>
            </div>
          )}
        </AbsoluteFill>
      )}

      {/* ==================== SCENE 2: 2.5D ISOMETRIC NEXT-IN-LINE BANDWIDTH SPLIT ==================== */}
      {frame >= fS2 && frame < fS3 + 8 && (
        <AbsoluteFill
          style={{
            opacity: interpolate(frame, [fS2, fS2 + 10, fS3 - 4, fS3 + 8], [0, 1, 1, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          {/* Top-Center Header Pill */}
          <div
            style={{
              position: "absolute",
              top: 375,
              left: 64,
              right: 64,
              display: "flex",
              justifyContent: "center",
              transform: `translateY(${interpolate(s2Enter, [0, 1], [20, 0])}px)`,
            }}
          >
            <div style={{ ...pillStyle, border: "1.5px solid rgba(232,106,51,0.55)" }}>
              <span style={{ width: 12, height: 12, borderRadius: "50%", backgroundColor: ORANGE }} />
              <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 23, color: CREAM_INK, letterSpacing: "0.05em" }}>
                NEXT-IN-LINE EFFECT
              </span>
            </div>
          </div>

          {/* 2.5D Isometric Brain Bandwidth Stage */}
          <div
            style={{
              position: "absolute",
              top: 455,
              left: 90,
              right: 90,
              height: 410,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                width: 760,
                height: 360,
                borderRadius: 30,
                backgroundColor: "rgba(17, 28, 56, 0.92)",
                border: "2px solid rgba(56, 189, 248, 0.25)",
                boxShadow: "0 34px 74px rgba(0, 0, 0, 0.65)",
                transform: `perspective(1200px) rotateX(52deg) rotateZ(-24deg) scale(${interpolate(s2Enter, [0, 1], [0.88, 1])})`,
              }}
            >
              <svg width={760} height={360} viewBox="0 0 760 360">
                {/* Isometric Track */}
                <line x1={80} y1={180} x2={680} y2={180} stroke="rgba(255,255,255,0.14)" strokeWidth={6} strokeDasharray="12 10" />

                {/* Glowing Red Barrier: STORAGE: BYPASSED */}
                <line x1={470} y1={70} x2={470} y2={290} stroke={ALERT_RED} strokeWidth={8} strokeLinecap="round" />
                <g transform="translate(470, 52)">
                  <rect x={-135} y={-22} width={270} height={44} rx={22} fill="#0F172A" stroke={ALERT_RED} strokeWidth={2.5} />
                  <text y={7} textAnchor="middle" fontFamily={SANS_FONT} fontWeight={800} fontSize={19} fill={ALERT_RED}>
                    STORAGE: BYPASSED
                  </text>
                </g>

                {/* Incoming ALEX packet hitting barrier and dropping */}
                <g
                  transform={`translate(${
                    frame < fS2d
                      ? interpolate(frame, [fS2, fS2d], [140, 410], { extrapolateRight: "clamp" })
                      : interpolate(packetDropProg, [0, 1], [410, 455])
                  }, ${frame < fS2d ? 180 : interpolate(packetDropProg, [0, 1], [180, 345])})`}
                  opacity={1 - packetDropProg}
                >
                  <rect x={-62} y={-24} width={124} height={48} rx={24} fill="#0F172A" stroke={CYAN} strokeWidth={3} />
                  <text y={8} textAnchor="middle" fontFamily={SANS_FONT} fontWeight={900} fontSize={22} fill={CYAN}>
                    ALEX
                  </text>
                </g>
              </svg>
            </div>
          </div>

          {/* Two Parallel Synchronized Telemetry Meters */}
          <div
            style={{
              ...glassCardStyle,
              position: "absolute",
              top: 890,
              left: 76,
              right: 76,
              padding: "28px 34px",
              display: "flex",
              flexDirection: "column",
              gap: 24,
            }}
          >
            {/* Row 1: REHEARSING YOUR OWN LINE (40% -> 95%) */}
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 23, color: CREAM_INK }}>
                  REHEARSING YOUR OWN LINE
                </span>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 900, fontSize: 26, color: ORANGE }}>
                  {rehearsePct}%
                </span>
              </div>
              <div style={{ width: "100%", height: 18, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.10)", overflow: "hidden" }}>
                <div
                  style={{
                    width: `${rehearsePct}%`,
                    height: "100%",
                    borderRadius: 999,
                    background: `linear-gradient(90deg, #FBBF24 0%, ${ORANGE} 100%)`,
                  }}
                />
              </div>

              {/* Humorous Floating Thought Chips */}
              {frame >= fS2c + 30 && (
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 14 }}>
                  {[
                    { label: "SAY YOUR NAME", start: fS2c + 30 },
                    { label: "ACT NORMAL", start: fS2c + 95 },
                    { label: "DON'T BLINK WEIRD", start: fS2c + 150 },
                  ].map((chip) => (
                    <span
                      key={chip.label}
                      style={{
                        padding: "6px 14px",
                        borderRadius: 999,
                        backgroundColor: "rgba(232, 106, 51, 0.16)",
                        border: "1px solid rgba(232, 106, 51, 0.45)",
                        fontFamily: SANS_FONT,
                        fontWeight: 700,
                        fontSize: 17,
                        color: ORANGE,
                        opacity: interpolate(frame, [chip.start, chip.start + 12], [0, 1], {
                          extrapolateLeft: "clamp",
                          extrapolateRight: "clamp",
                        }),
                      }}
                    >
                      {chip.label}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Row 2: LISTENING TO THEIR NAME (50% -> 5%) */}
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 23, color: CREAM_INK }}>
                  LISTENING TO THEIR NAME
                </span>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 900, fontSize: 26, color: ALERT_RED }}>
                  {listenPct}%
                </span>
              </div>
              <div style={{ width: "100%", height: 18, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.10)", overflow: "hidden" }}>
                <div
                  style={{
                    width: `${listenPct}%`,
                    height: "100%",
                    borderRadius: 999,
                    backgroundColor: ALERT_RED,
                  }}
                />
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* ==================== SCENE 3: THE ACTIVE ECHO FIX ==================== */}
      {frame >= fS3 && frame < fS4 + 8 && (
        <AbsoluteFill
          style={{
            opacity: interpolate(frame, [fS3, fS3 + 10, fS4 - 6, fS4 + 8], [0, 1, 1, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          {/* Top-Center HUD Toggle: AUTOPILOT -> ACTIVE STORAGE */}
          <div
            style={{
              position: "absolute",
              top: 375,
              left: 64,
              right: 64,
              display: "flex",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                ...pillStyle,
                border: isActiveStorage
                  ? "2px solid rgba(56, 189, 248, 0.72)"
                  : "2px solid rgba(232, 106, 51, 0.72)",
              }}
            >
              <span
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: "50%",
                  backgroundColor: isActiveStorage ? CYAN : ORANGE,
                  boxShadow: `0 0 12px ${isActiveStorage ? CYAN : ORANGE}`,
                }}
              />
              <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 24, color: CREAM_INK }}>
                {isActiveStorage ? "ACTIVE STORAGE" : "AUTOPILOT"}
              </span>
            </div>
          </div>

          <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
            <ellipse
              cx={540}
              cy={1140}
              rx={420}
              ry={46}
              fill={isActiveStorage ? "rgba(56,189,248,0.08)" : "rgba(232,106,51,0.08)"}
              stroke={isActiveStorage ? "rgba(56,189,248,0.22)" : "rgba(232,106,51,0.22)"}
              strokeWidth={2}
            />

            {/* Host (Left, relaxed genuine smile) */}
            <PlainSightHost
              x={365}
              y={920}
              scale={1.02}
              facing={1}
              rightArmDeg={-44 + handshakeBob * 0.5}
              leftArmDeg={12}
              pose="walk"
              browMood="aha"
              eyeScaleY={periodicBlink}
            />

            {/* Alex (Right) */}
            <AlexVector
              x={715}
              y={920}
              scale={1.02}
              facing={-1}
              rightArmDeg={-44 - handshakeBob * 0.5}
              leftArmDeg={12}
              browMood="aha"
              eyeScaleY={periodicBlink}
            />

            {/* Gentle Cyan Echo Wave Rippling Back to Host's Head */}
            {frame >= fHostEcho + 12 && (
              <circle
                cx={365}
                cy={805}
                r={interpolate(echoWaveProg, [0, 1], [30, 145])}
                fill="none"
                stroke={CYAN}
                strokeWidth={4}
                opacity={1 - echoWaveProg}
              />
            )}

            {/* Host Speech Pill: "Nice to meet you, Alex." */}
            {frame >= fHostEcho && (
              <g
                transform={`translate(540, 575) scale(${spring({
                  frame: frame - fHostEcho,
                  fps,
                  config: { damping: 14, stiffness: 230 },
                })})`}
              >
                <rect x={-190} y={-28} width={380} height={56} rx={28} fill="#0F172A" stroke={CYAN} strokeWidth={2.5} />
                <text y={8} textAnchor="middle" fontFamily={SANS_FONT} fontWeight={800} fontSize={23} fill={CREAM_INK}>
                  Nice to meet you, <tspan fill={CYAN}>Alex.</tspan>
                </text>
              </g>
            )}

            {/* Vault Badge Anchored >= 40px Above Host's Hair: ALEX • SAVED ✓ (Host hairTop = 920 - 174*1.02 = 742; pill center = 678 -> 42px clearance) */}
            {frame >= fHostEcho + 15 && (
              <g
                transform={`translate(365, 678) scale(${spring({
                  frame: frame - (fHostEcho + 15),
                  fps,
                  config: { damping: 14, stiffness: 250 },
                })})`}
              >
                <rect x={-124} y={-24} width={248} height={48} rx={24} fill="#059669" stroke="#34D399" strokeWidth={2} />
                <text y={8} textAnchor="middle" fontFamily={SANS_FONT} fontWeight={900} fontSize={21} fill="#FFFFFF">
                  ALEX • SAVED ✓
                </text>
              </g>
            )}
          </svg>

          {/* Synchronized MEMORY LOCK Bar (5% -> 98%) */}
          {frame >= fHostEcho + 15 && (
            <div
              style={{
                ...glassCardStyle,
                position: "absolute",
                top: 1220,
                left: 88,
                right: 88,
                padding: "24px 32px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 24, color: CREAM_INK }}>
                  MEMORY LOCK
                </span>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 900, fontSize: 26, color: CYAN }}>
                  {memoryLockPct}%
                </span>
              </div>
              <div style={{ width: "100%", height: 16, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.10)", overflow: "hidden" }}>
                <div
                  style={{
                    width: `${memoryLockPct}%`,
                    height: "100%",
                    borderRadius: 999,
                    background: `linear-gradient(90deg, ${CYAN} 0%, #34D399 100%)`,
                  }}
                />
              </div>
            </div>
          )}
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
          {/* Expanding Concentric Cyan-and-Orange Echo Rings */}
          <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, opacity: 0.35 }}>
            {[0, 1, 2].map((i) => {
              const p = ((t * 0.45 + i * 0.33) % 1 + 1) % 1;
              return (
                <circle
                  key={i}
                  cx={540}
                  cy={840}
                  r={interpolate(p, [0, 1], [120, 560])}
                  fill="none"
                  stroke={i % 2 === 0 ? CYAN : ORANGE}
                  strokeWidth={4}
                  opacity={1 - p}
                />
              );
            })}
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
              Switch from autopilot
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
                to active storage—
                <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE }}>
                  so it actually sticks.
                </span>
              </div>
            )}
          </div>
        </AbsoluteFill>
      )}

      {/* WORD-BY-WORD KINETIC CAPTIONS (Hidden cleanly right after "Nice to meet you, Alex.") */}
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

export const ForgetNamesShort: React.FC = () => {
  const { durationInFrames } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: NAVY_BG }}>
      <Audio src={staticFile("vo-name.mp3")} />
      <Audio src={staticFile("sfx/name_sfx.mp3")} volume={0.36} />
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
        <ForgetNamesContent />
      </CameraMotionBlur>
    </AbsoluteFill>
  );
};
