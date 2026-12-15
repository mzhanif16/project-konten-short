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
import doorwayManifest from "./data/doorwayManifest.json";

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
const GOLD = "#FBBF24";
const CREAM_INK = "#FAF8F5";
const NAVY_BG = "#0B132B";

const WHIP_EASE = Easing.bezier(0.22, 1, 0.36, 1);

const EMPHASIS_WORDS = new Set([
  "room",
  "mission—and",
  "doorway",
  "blank",
  "memory",
  "event",
  "boundary",
  "effect",
  "chapters",
  "\"save",
  "close\"",
  "button—archiving",
  "ram",
  "fridge",
  "instantly",
  "back",
  "doorway—or",
  "left—and",
  "reopens",
  "closed",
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
  boxShadow: "0 20px 52px rgba(0, 0, 0, 0.50), inset 0 1px 0 rgba(255, 255, 255, 0.10)",
  backdropFilter: "blur(12px)",
};

const DUST = Array.from({ length: 16 }).map((_, i) => ({
  x: ((i * 179) % 980) + 50,
  y: ((i * 257) % 1760) + 80,
  size: 4 + (i % 3) * 2,
  speed: 0.45 + (i % 4) * 0.15,
  color: i % 2 === 0 ? "rgba(56,189,248,0.35)" : "rgba(232,106,51,0.30)",
}));

const Doorway2DContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;

  const lines = useMemo(() => {
    const map: Record<string, (typeof doorwayManifest.lines)[number]> = {};
    for (const l of doorwayManifest.lines) {
      map[l.id] = l;
    }
    return map;
  }, []);

  const fCross = Math.round((lines["01a"].startSec + 4.1) * fps);
  const fCloseUp = Math.round((lines["01a"].endSec - 1.8) * fps);
  const fS2 = Math.round(lines["02a"].startSec * fps);
  const fBoundaryLabel = Math.round(lines["02b"].startSec * fps);
  const fS3 = Math.round(lines["03a"].startSec * fps);
  const fSaveClick = Math.round((lines["03b"].startSec + 3.4) * fps);
  const fS4 = Math.round(lines["04a"].startSec * fps);
  const fS5 = Math.round(lines["05a"].startSec * fps);
  const fStepBack = Math.round(lines["05b"].startSec * fps);
  const fPayoffText = Math.round((lines["05b"].startSec + 3.8) * fps);
  const fPayoffBeat2 = Math.round((lines["05b"].startSec + 6.0) * fps);
  const fWatermark = Math.max(fPayoffText, durationInFrames - Math.round(1.5 * fps));

  const phrases = useMemo(() => buildPhrases(doorwayManifest.words as WordTiming[]), []);
  const activePhrase = phrases.find((p) => t >= p.start - 0.04 && t <= p.end);

  // Scene 1: Walk across doorway (x: 240 -> 680) + fast dolly-zoom close-up
  const s1HostX = interpolate(frame, [0, fCross + 24], [240, 680], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s1WalkPhase = frame < fCross + 24 ? frame * 0.25 : 0;
  const s1Zoom = interpolate(frame, [fCloseUp, fCloseUp + 16], [1, 2.35], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const s1PanX = interpolate(frame, [fCloseUp, fCloseUp + 16], [0, -140], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const s1PanY = interpolate(frame, [fCloseUp, fCloseUp + 16], [0, 60], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const s1Blink1 = Math.abs(frame - (fCloseUp + 18)) < 3 ? 0.1 : 1;
  const s1Blink2 = Math.abs(frame - (fCloseUp + 42)) < 3 ? 0.1 : 1;
  const s1EyeScale = Math.min(s1Blink1, s1Blink2);
  const keysVacuumY =
    frame >= fCross && frame < fCross + 14 ? interpolate(frame, [fCross, fCross + 14], [0, -240]) : 0;
  const keysVacuumOp =
    frame >= fCross && frame < fCross + 14 ? interpolate(frame, [fCross, fCross + 14], [1, 0]) : frame < fCross ? 1 : 0;

  // Scene 3: Isometric RAM Sync (82% -> 12%)
  const s3In = interpolate(frame, [fS3, fS3 + 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const ramPct = Math.round(
    interpolate(frame, [fSaveClick, fSaveClick + 45], [82, 12], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    })
  );
  const archiveSlideY =
    frame >= fSaveClick ? interpolate(frame, [fSaveClick, fSaveClick + 28], [0, 44], { extrapolateRight: "clamp" }) : 0;
  const archiveOp =
    frame >= fSaveClick ? interpolate(frame, [fSaveClick, fSaveClick + 28], [1, 0.35], { extrapolateRight: "clamp" }) : 1;

  // Scene 4: Fridge gag
  const s4Tilt = interpolate(frame, [fS4 + 12, fS4 + 34], [0, -12], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s4Blink = Math.abs(frame - (fS4 + 48)) < 4 ? 0.12 : 1;
  const s4BufferingRot = (frame - fS4) * 5;

  // Scene 5: Step-back rewind
  const s5HostX = interpolate(frame, [fStepBack, fStepBack + 24], [690, 390], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const s5Reopened = frame >= fStepBack + 18;
  const s5Pop = spring({ frame: Math.max(0, frame - (fStepBack + 18)), fps, config: { damping: 14, stiffness: 200 } });

  // Scene 5B: Kinetic Payoff
  const beat1In = interpolate(frame, [fPayoffText, fPayoffText + 18], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: WHIP_EASE,
  });
  const beat1Out = interpolate(frame, [fPayoffBeat2 - 12, fPayoffBeat2], [1, 0], {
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
  const headlineOp = interpolate(frame, [fPayoffText - 14, fPayoffText], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: NAVY_BG, overflow: "hidden" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@700;800&family=Playfair+Display:ital,wght@0,700;1,700&display=swap');
      `}</style>

      {/* BACKGROUND AMBIENT GLOWS & DUST */}
      <div
        style={{
          position: "absolute",
          top: -180,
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
          bottom: -180,
          left: -180,
          width: 820,
          height: 820,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(56,189,248,0.14) 0%, rgba(56,189,248,0) 70%)",
          pointerEvents: "none",
        }}
      />
      {DUST.map((p, idx) => (
        <div
          key={`d-${idx}`}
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

      {/* =================================================================== */}
      {/* SCENE 1 & SCENE 2: 2D VECTOR ARCHITECTURAL ROOMS + DOORWAY PORTAL   */}
      {/* =================================================================== */}
      {frame < fS3 && (
        <AbsoluteFill
          style={{
            transform:
              frame < fS2
                ? `translate(${s1PanX}px, ${s1PanY}px) scale(${s1Zoom})`
                : "scale(1)",
            transformOrigin: "center center",
          }}
        >
          <svg width={1080} height={1920} viewBox="0 0 1080 1920">
            <defs>
              <linearGradient id="floorGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#121D3B" />
                <stop offset="100%" stopColor="#080E20" />
              </linearGradient>
              <linearGradient id="doorBeam" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(56,189,248,0.34)" />
                <stop offset="100%" stopColor="rgba(56,189,248,0)" />
              </linearGradient>
            </defs>

            {/* Room A (warm subtle tint) & Room B (cool slate-navy) */}
            <rect x={40} y={540} width={500} height={680} rx={16} fill="rgba(232,106,51,0.05)" stroke="rgba(232,106,51,0.14)" strokeWidth={1.5} />
            <rect x={540} y={540} width={500} height={680} rx={16} fill="rgba(56,189,248,0.05)" stroke="rgba(56,189,248,0.14)" strokeWidth={1.5} />

            {/* Floor plane */}
            <rect x={0} y={1180} width={1080} height={360} fill="url(#floorGrad)" />
            <line x1={0} y1={1180} x2={1080} y2={1180} stroke="rgba(255,255,255,0.12)" strokeWidth={2} />

            {/* Room Labels (Scene 2 wide shot) */}
            {frame >= fS2 && (
              <>
                <text x={240} y={615} textAnchor="middle" fill="rgba(232,106,51,0.75)" fontFamily={SANS_FONT} fontWeight={800} fontSize={26}>
                  ROOM A (OLD)
                </text>
                <text x={830} y={615} textAnchor="middle" fill="rgba(56,189,248,0.75)" fontFamily={SANS_FONT} fontWeight={800} fontSize={26}>
                  ROOM B (NEW)
                </text>
              </>
            )}

            {/* Volumetric Doorway Light Beam */}
            <polygon points="480,680 600,680 675,1260 405,1260" fill="url(#doorBeam)" />

            {/* Glowing Cyan Architectural Doorway Portal */}
            <g>
              {/* Outer architectural frame trim */}
              <rect x={480} y={648} width={120} height={532} rx={14} fill="none" stroke="rgba(56,189,248,0.28)" strokeWidth={3} />
              {/* Inner glowing portal */}
              <rect x={492} y={660} width={96} height={520} rx={10} fill="url(#doorBeam)" stroke={CYAN} strokeWidth={5} />
              {/* Threshold floor glow line */}
              <line x1={470} y1={1180} x2={610} y2={1180} stroke={CYAN} strokeWidth={5} strokeLinecap="round" opacity={0.9} />
              {/* Laser curtain */}
              <line x1={540} y1={660} x2={540} y2={1180} stroke={CYAN} strokeWidth={frame >= fCross && frame < fCross + 8 ? 10 : 2.5} opacity={0.85} />
            </g>

            {/* Articulated 2D Host */}
            <PlainSightHost
              x={frame < fS2 ? s1HostX : 680}
              y={962}
              scale={1.32}
              facing={frame < fS2 ? 1 : -1}
              bounceY={frame < fCross + 24 ? Math.abs(Math.sin(s1WalkPhase)) * -10 : 0}
              headTiltDeg={frame >= fCloseUp && frame < fS2 ? 9 : 0}
              eyeScaleY={frame < fS2 ? s1EyeScale : 1}
              browMood={frame >= fCloseUp && frame < fS2 ? "confused" : "neutral"}
              leftLegDeg={frame < fS2 ? Math.sin(s1WalkPhase) * 24 : 0}
              rightLegDeg={frame < fS2 ? -Math.sin(s1WalkPhase) * 24 : 0}
              leftArmDeg={frame < fS2 ? -Math.sin(s1WalkPhase) * 26 : 0}
              rightArmDeg={frame < fS2 ? Math.sin(s1WalkPhase) * 26 : 0}
              pose={frame >= fS2 ? "point" : frame >= fCloseUp ? "freeze" : "walk"}
            />

            {/* Floating Hologram Pill: MISSION: GRAB KEYS (vacuumed at doorway) */}
            {frame < fS2 && keysVacuumOp > 0.02 && (
              <g transform={`translate(${s1HostX}, ${695 + keysVacuumY})`} opacity={keysVacuumOp}>
                <rect x={-172} y={-32} width={344} height={64} rx={32} fill="rgba(15,23,42,0.90)" stroke={ORANGE} strokeWidth={2.5} />
                <circle cx={-136} cy={0} r={11} fill="none" stroke={GOLD} strokeWidth={3.5} />
                <path d="M -124 0 L -100 0 L -100 9 M -108 0 L -108 7" fill="none" stroke={GOLD} strokeWidth={3.5} strokeLinecap="round" />
                <text x={-82} y={7} textAnchor="start" fill="#FDBA74" fontFamily={SANS_FONT} fontWeight={800} fontSize={21}>
                  MISSION: GRAB KEYS
                </text>
              </g>
            )}
          </svg>

          {/* Close-up HUD Pill: MEMORY: 404 NOT FOUND */}
          {frame >= fCloseUp && frame < fS2 && (
            <div
              style={{
                position: "absolute",
                top: 410,
                left: 0,
                right: 0,
                display: "flex",
                justifyContent: "center",
                pointerEvents: "none",
              }}
            >
              <div
                style={{
                  ...glassCardStyle,
                  padding: "12px 26px",
                  borderColor: "#EF4444",
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 22,
                  color: "#FCA5A5",
                }}
              >
                MEMORY: 404 NOT FOUND
              </div>
            </div>
          )}

          {/* Scene 2 Callout: EVENT BOUNDARY */}
          {frame >= fBoundaryLabel && frame < fS3 && (
            <div
              style={{
                position: "absolute",
                top: 440,
                left: 0,
                right: 0,
                display: "flex",
                justifyContent: "center",
                pointerEvents: "none",
              }}
            >
              <div
                style={{
                  ...glassCardStyle,
                  padding: "14px 32px",
                  borderColor: CYAN,
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 26,
                  letterSpacing: "0.08em",
                  color: CREAM_INK,
                }}
              >
                EVENT BOUNDARY
              </div>
            </div>
          )}
        </AbsoluteFill>
      )}

      {/* =================================================================== */}
      {/* SCENE 3: 2.5D ISOMETRIC "SAVE & CLOSE" + MENTAL RAM RESET           */}
      {/* =================================================================== */}
      {frame >= fS3 && frame < fS4 && (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            opacity: s3In,
            transform: `scale(${0.92 + s3In * 0.08})`,
          }}
        >
          <div
            style={{
              width: 880,
              height: 460,
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              transform: "perspective(1200px) rotateX(52deg) rotateZ(-24deg)",
            }}
          >
            <div
              style={{
                ...glassCardStyle,
                width: 820,
                height: 400,
                padding: 36,
                display: "flex",
                gap: 28,
                alignItems: "center",
                borderColor: "rgba(56,189,248,0.35)",
              }}
            >
              <div
                style={{
                  flex: 1,
                  height: "100%",
                  borderRadius: 20,
                  backgroundColor: "rgba(232,106,51,0.10)",
                  border: "2px solid rgba(232,106,51,0.45)",
                  padding: 24,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  opacity: archiveOp,
                  transform: `translateY(${archiveSlideY}px)`,
                }}
              >
                <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 22, color: ORANGE }}>
                  ROOM A • CHAPTER 1
                </div>
                <div style={{ fontFamily: SANS_FONT, fontWeight: 700, fontSize: 26, color: CREAM_INK }}>
                  KEYS.file
                </div>
                <div
                  style={{
                    padding: "10px 18px",
                    borderRadius: 12,
                    backgroundColor: frame >= fSaveClick ? ORANGE : "rgba(232,106,51,0.22)",
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 20,
                    color: CREAM_INK,
                    textAlign: "center",
                  }}
                >
                  {frame >= fSaveClick ? "ARCHIVED ✓" : "SAVE & CLOSE"}
                </div>
              </div>

              <div style={{ width: 8, height: "90%", borderRadius: 4, backgroundColor: CYAN, boxShadow: `0 0 22px ${CYAN}` }} />

              <div
                style={{
                  flex: 1,
                  height: "100%",
                  borderRadius: 20,
                  backgroundColor: "rgba(56,189,248,0.10)",
                  border: "2px solid rgba(56,189,248,0.45)",
                  padding: 24,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 22, color: CYAN }}>
                  ROOM B • CHAPTER 2
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 20, color: CREAM_INK }}>MENTAL RAM</span>
                  <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 22, color: CYAN }}>
                    {ramPct}% {ramPct <= 20 ? "CLEARED" : ""}
                  </span>
                </div>
                <div style={{ height: 22, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.08)" }}>
                  <div style={{ width: `${ramPct}%`, height: "100%", borderRadius: 999, backgroundColor: CYAN }} />
                </div>
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* =================================================================== */}
      {/* SCENE 4: FRIDGE STARE COMEDY GAG (2D VECTOR)                        */}
      {/* =================================================================== */}
      {frame >= fS4 && frame < fS5 && (
        <AbsoluteFill>
          <svg width={1080} height={1920} viewBox="0 0 1080 1920">
            <defs>
              <linearGradient id="fridgeCone" x1="1" y1="0.4" x2="0" y2="0.8">
                <stop offset="0%" stopColor="rgba(186,230,253,0.42)" />
                <stop offset="100%" stopColor="rgba(56,189,248,0)" />
              </linearGradient>
            </defs>

            <rect x={0} y={1180} width={1080} height={360} fill="#0F172A" />
            <line x1={0} y1={1180} x2={1080} y2={1180} stroke="rgba(255,255,255,0.12)" strokeWidth={2} />

            <polygon points="730,680 730,1130 220,1260 220,760" fill="url(#fridgeCone)" />

            {/* Stylized Editorial Vector Refrigerator */}
            <g transform="translate(720, 620)">
              <rect x={0} y={0} width={220} height={560} rx={28} fill="#CBD5E1" stroke="#94A3B8" strokeWidth={3} />
              {/* Freezer / Fridge horizontal divider seam */}
              <line x1={6} y1={170} x2={214} y2={170} stroke="#64748B" strokeWidth={3} />
              {/* Brushed-slate vertical handles */}
              <rect x={182} y={56} width={10} height={88} rx={5} fill="#475569" />
              <rect x={182} y={206} width={10} height={140} rx={5} fill="#475569" />
              {/* Glowing Open Interior */}
              <rect x={-22} y={40} width={118} height={350} rx={14} fill="#E0F2FE" stroke="#BAE6FD" strokeWidth={2} />
              <line x1={-16} y1={150} x2={92} y2={150} stroke="#7DD3FC" strokeWidth={4} />
              <rect x={6} y={104} width={22} height={44} rx={6} fill="#38BDF8" />
              <rect x={36} y={92} width={26} height={56} rx={5} fill="#E86A33" opacity={0.88} />
              <rect x={68} y={114} width={18} height={34} rx={4} fill="#64748B" opacity={0.75} />
              <line x1={-16} y1={265} x2={92} y2={265} stroke="#7DD3FC" strokeWidth={4} />
              <rect x={14} y={222} width={30} height={41} rx={6} fill="#FBBF24" opacity={0.88} />
              <rect x={54} y={214} width={22} height={49} rx={5} fill="#38BDF8" opacity={0.85} />
            </g>

            <PlainSightHost
              x={460}
              y={962}
              scale={1.36}
              facing={1}
              headTiltDeg={s4Tilt}
              eyeScaleY={s4Blink}
              browMood="confused"
              fridgeGlow={1}
              pose="fridge"
            />

            <g transform="translate(460, 650)">
              <circle cx={0} cy={0} r={24} fill="none" stroke="rgba(56,189,248,0.22)" strokeWidth={5} />
              <circle
                cx={0}
                cy={0}
                r={24}
                fill="none"
                stroke={CYAN}
                strokeWidth={5}
                strokeDasharray="48 100"
                strokeLinecap="round"
                transform={`rotate(${s4BufferingRot})`}
              />
            </g>
          </svg>

          <div
            style={{
              position: "absolute",
              top: 410,
              left: 0,
              right: 0,
              display: "flex",
              justifyContent: "center",
              pointerEvents: "none",
            }}
          >
            <div
              style={{
                ...glassCardStyle,
                padding: "10px 26px",
                borderColor: CYAN,
                fontFamily: SANS_FONT,
                fontWeight: 800,
                fontSize: 22,
                color: CYAN,
              }}
            >
              BUFFERING...
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* =================================================================== */}
      {/* SCENE 5A: STEP-BACK REWIND GAG (2D VECTOR)                          */}
      {/* =================================================================== */}
      {frame >= fS5 && frame < fPayoffText + 6 && (
        <AbsoluteFill
          style={{
            opacity: interpolate(frame, [fPayoffText - 12, fPayoffText + 4], [1, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          <svg width={1080} height={1920} viewBox="0 0 1080 1920">
            <rect x={0} y={1180} width={1080} height={360} fill="#0F172A" />
            <line x1={0} y1={1180} x2={1080} y2={1180} stroke="rgba(255,255,255,0.12)" strokeWidth={2} />

            <rect x={480} y={648} width={120} height={532} rx={14} fill="none" stroke={s5Reopened ? "rgba(232,106,51,0.32)" : "rgba(56,189,248,0.28)"} strokeWidth={3} />
            <rect
              x={492}
              y={660}
              width={96}
              height={520}
              rx={10}
              fill={s5Reopened ? "rgba(232,106,51,0.16)" : "rgba(56,189,248,0.10)"}
              stroke={s5Reopened ? ORANGE : CYAN}
              strokeWidth={5}
            />
            <line x1={470} y1={1180} x2={610} y2={1180} stroke={s5Reopened ? ORANGE : CYAN} strokeWidth={5} strokeLinecap="round" opacity={0.9} />

            <PlainSightHost
              x={s5HostX}
              y={962}
              scale={1.32}
              facing={-1}
              browMood={s5Reopened ? "aha" : "neutral"}
              pose={s5Reopened ? "aha" : "walk"}
              leftLegDeg={frame >= fStepBack && frame < fStepBack + 24 ? Math.sin(frame * 0.35) * 20 : 0}
              rightLegDeg={frame >= fStepBack && frame < fStepBack + 24 ? -Math.sin(frame * 0.35) * 20 : 0}
            />

            {s5Reopened && (
              <g transform={`translate(${s5HostX}, 685) scale(${s5Pop})`}>
                <rect x={-158} y={-30} width={316} height={60} rx={30} fill="rgba(15,23,42,0.92)" stroke={ORANGE} strokeWidth={2.5} />
                <circle cx={-122} cy={0} r={10} fill="none" stroke={GOLD} strokeWidth={3.5} />
                <path d="M -110 0 L -88 0 L -88 8" fill="none" stroke={GOLD} strokeWidth={3.5} strokeLinecap="round" />
                <text x={-70} y={7} textAnchor="start" fill="#FDBA74" fontFamily={SANS_FONT} fontWeight={800} fontSize={21}>
                  FILE REOPENED ✓
                </text>
              </g>
            )}
          </svg>
        </AbsoluteFill>
      )}

      {/* =================================================================== */}
      {/* SCENE 5B: CLEAN EDITORIAL PAYOFF                                    */}
      {/* =================================================================== */}
      {frame >= fPayoffText && (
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

          {frame < fPayoffBeat2 && (
            <div
              style={{
                opacity: beat1In * beat1Out,
                clipPath: `inset(0 ${Math.round((1 - beat1In) * 100)}% 0 0)`,
                fontFamily: SANS_FONT,
                fontWeight: 800,
                fontSize: 66,
                lineHeight: 1.2,
                color: CREAM_INK,
                textAlign: "center",
                padding: "0 90px",
              }}
            >
              Step back through the doorway.
            </div>
          )}

          {frame >= fPayoffBeat2 && (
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
              <div>Your brain reopens</div>
              <div>
                <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE }}>
                  the exact file.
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

      {/* TOP PERSISTENT HEADLINE */}
      {headlineOp > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 170,
            left: 64,
            right: 64,
            textAlign: "center",
            opacity: headlineOp,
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
            <div>Why You Forget Why You</div>
            <div>
              Walked Into a{" "}
              <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE }}>
                Room
              </span>
            </div>
          </div>
        </div>
      )}

      {/* WORD-BY-WORD CAPTIONS */}
      {activePhrase && frame < fPayoffText - 6 && (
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

export const DoorwayEffectShort: React.FC = () => {
  const { durationInFrames } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: NAVY_BG }}>
      <Audio src={staticFile("vo-doorway.mp3")} />
      <Audio src={staticFile("sfx/doorway_sfx.mp3")} volume={0.34} />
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
        <Doorway2DContent />
      </CameraMotionBlur>
    </AbsoluteFill>
  );
};
