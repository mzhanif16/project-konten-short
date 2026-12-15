import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import blindspotManifest from "./data/blindspotManifest.json";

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
const DARK_INK = "#0F172A";
const CREAM_INK = "#FAF8F5";
const NAVY_BG = "#0B132B";

const EMPHASIS_WORDS = new Set([
  "literal",
  "hole",
  "vision",
  "prove",
  "left",
  "plus",
  "orange",
  "dot",
  "vanish",
  "gone",
  "blind",
  "spot",
  "gap",
  "optic",
  "nerve",
  "retina",
  "zero",
  "pitch-black",
  "missing",
  "data",
  "photoshop",
  "auto-fill",
  "seamless",
  "editing",
  "reality",
]);

function buildPhrases(words: WordTiming[]): CaptionPhrase[] {
  const phrases: CaptionPhrase[] = [];
  let i = 0;
  while (i < words.length) {
    const chunk: WordTiming[] = [];
    for (let k = 0; k < 3 && i + k < words.length; k++) {
      const w = words[i + k];
      chunk.push(w);
      if (w.word.endsWith(".") || w.word.endsWith("?") || w.word.endsWith(",")) {
        if (chunk.length >= 2) break;
      }
    }
    const start = chunk[0].startSec;
    const nextWord = words[i + chunk.length];
    const rawEnd = chunk[chunk.length - 1].endSec;
    const end = nextWord ? Math.min(rawEnd + 0.12, nextWord.startSec) : rawEnd + 0.30;
    phrases.push({ words: chunk, start, end });
    i += chunk.length;
  }
  return phrases;
}

const LightCanvas: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ backgroundColor: "#FAF7F2" }}>
    <div
      style={{
        position: "absolute",
        top: -220,
        right: -220,
        width: 820,
        height: 820,
        borderRadius: "50%",
        background: "radial-gradient(circle, rgba(232,106,51,0.12) 0%, rgba(232,106,51,0) 70%)",
        pointerEvents: "none",
      }}
    />
    <div
      style={{
        position: "absolute",
        bottom: -240,
        left: -240,
        width: 860,
        height: 860,
        borderRadius: "50%",
        background: "radial-gradient(circle, rgba(59,130,246,0.08) 0%, rgba(59,130,246,0) 70%)",
        pointerEvents: "none",
      }}
    />
    {children}
  </AbsoluteFill>
);

const cardStyle: React.CSSProperties = {
  backgroundColor: "#FFFFFF",
  borderRadius: 28,
  border: "1px solid rgba(0, 0, 0, 0.06)",
  boxShadow: "0 20px 50px rgba(11, 19, 43, 0.08)",
};

export const BlindSpotShort: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const lines = useMemo(() => {
    const map: Record<string, (typeof blindspotManifest.lines)[number]> = {};
    for (const l of blindspotManifest.lines) {
      map[l.id] = l;
    }
    return map;
  }, []);

  // Scene frame boundaries derived directly from blindspotManifest
  const fHookEnd = Math.round(4.0 * fps); // Snappy 4.0s transition into test card
  const fPauseStart = Math.round(lines["01d"].endSec * fps);
  const fPauseEnd = Math.round(lines["01e"].startSec * fps);
  const fS2 = Math.round(lines["02a"].startSec * fps); // 3D Hero Part A
  const fS3_2d = Math.round(lines["03a"].startSec * fps); // 2D Photoshop Auto-Fill
  const fS3_3d = Math.round(lines["03d"].startSec * fps); // 3D Hero Part B
  const fS4 = Math.round(lines["04a"].startSec * fps); // Reframe
  const fS4_b = Math.round(lines["04b"].startSec * fps);
  const fOutro = Math.round(blindspotManifest.durationSec * fps);

  const phrases = useMemo(() => buildPhrases(blindspotManifest.words as WordTiming[]), []);
  const activePhrase = phrases.find((p) => t >= p.start - 0.04 && t <= p.end);

  const isNavy = (frame >= fS2 && frame < fS3_2d) || frame >= fS3_3d;
  const textColor = isNavy ? CREAM_INK : DARK_INK;

  // Scene 1 Hook kinetic pop + gentle continuous scale-in -> slide to top safe zone
  const hookPop = spring({ frame, fps, config: { damping: 14, stiffness: 180 } });
  const hookBreath = interpolate(frame, [0, fHookEnd], [0.96, 1.05], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const hookSlide = interpolate(frame, [fHookEnd - 22, fHookEnd], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

  // Scene 1 Interactive Test Card
  const testCardIn = spring({
    frame: Math.max(0, frame - fHookEnd),
    fps,
    config: { damping: 14, stiffness: 180 },
  });
  const pauseProg = interpolate(frame, [fPauseStart - 30, fPauseEnd], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const isReveal = frame >= fPauseEnd;
  const revealPop = spring({
    frame: Math.max(0, frame - fPauseEnd),
    fps,
    config: { damping: 14, stiffness: 180 },
  });

  // Scene 2 3D Callout ("0 LIGHT SENSORS")
  const s2Local = Math.max(0, frame - fS2);
  const s2PillIn = spring({
    frame: Math.max(0, s2Local - 120),
    fps,
    config: { damping: 14, stiffness: 180 },
  });

  // Scene 3 2D Photoshop Auto-Fill
  const s3Local = Math.max(0, frame - fS3_2d);
  const s3CardIn = spring({ frame: s3Local, fps, config: { damping: 14, stiffness: 180 } });
  const clickSec = lines["03c"].startSec + 1.2;
  const fClick = Math.round(clickSec * fps);
  const scanProg = interpolate(frame, [fClick + 4, fClick + 42], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const isAutoFillDone = frame >= fClick + 42;
  const patchedPop = spring({
    frame: Math.max(0, frame - (fClick + 42)),
    fps,
    config: { damping: 14, stiffness: 180 },
  });

  // Scene 4 Reframe continuous breathing ring + 2-stage kinetic text
  const s4Local = Math.max(0, frame - fS4);
  const breath = 1 + 0.045 * Math.sin(s4Local * 0.06);
  const s4Rot = s4Local * 0.25;
  const beat1Op = interpolate(frame, [fS4, fS4 + 16, fS4_b - 14, fS4_b], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const beat2Op = interpolate(frame, [fS4_b - 6, fS4_b + 16], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Scene 5 Outro
  const outroOpacity = interpolate(frame, [fOutro, fOutro + 28], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const outroScale = interpolate(frame, [fOutro, fOutro + 38], [0.94, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // Top persistent headline (shown after Hook slides up, hidden during Scene 4 & Outro)
  const headlineOpacity =
    interpolate(frame, [fHookEnd - 10, fHookEnd + 10], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }) *
    interpolate(frame, [fS4 - 16, fS4], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

  // Hide captions during 2.5s interactive test pause and Scene 4 kinetic reframe
  const inInteractivePause = frame >= fPauseStart && frame < fPauseEnd;
  const showCaptions = Boolean(activePhrase) && !inInteractivePause && frame < fS4 && frame >= fHookEnd;

  return (
    <AbsoluteFill style={{ backgroundColor: NAVY_BG }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@700;800&family=Playfair+Display:ital,wght@0,700;1,700&display=swap');
      `}</style>

      {/* AUDIO LAYERS */}
      <Audio src={staticFile("vo-blindspot.mp3")} />
      <Audio src={staticFile("sfx/blindspot_sfx.mp3")} volume={0.34} />
      <Sequence from={60}>
        <Audio
          src={staticFile("bgm-pulse.mp3")}
          volume={(f) => {
            const absF = f + 60;
            if (absF >= fOutro) {
              return interpolate(absF, [fOutro, fOutro + 75], [0.13, 0], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });
            }
            if (absF >= fPauseStart && absF < fPauseEnd) {
              return 0.10;
            }
            if (absF >= fS4) {
              return 0.13;
            }
            if (absF >= fS2) {
              return 0.17;
            }
            return interpolate(f, [0, 30], [0, 0.14], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
          }}
        />
      </Sequence>

      {/* SCENE 1A: OPENING HOOK (2D Kinetic Center -> Top) */}
      {frame < fHookEnd && (
        <LightCanvas>
          <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 80px" }}>
            <div
              style={{
                transform: `translateY(${interpolate(hookSlide, [0, 1], [0, -640])}px) scale(${
                  interpolate(hookPop, [0, 1], [0.86, 1]) * hookBreath
                })`,
                opacity: interpolate(hookSlide, [0.7, 1], [1, 0], { extrapolateLeft: "clamp" }),
                fontFamily: SANS_FONT,
                fontWeight: 800,
                fontSize: 72,
                lineHeight: 1.15,
                letterSpacing: "-0.025em",
                color: DARK_INK,
                textAlign: "center",
              }}
            >
              <div>
                A literal{" "}
                <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE }}>
                  hole
                </span>
              </div>
              <div>in your vision</div>
            </div>
          </AbsoluteFill>
        </LightCanvas>
      )}

      {/* SCENE 1B: INTERACTIVE BLIND SPOT TEST CARD */}
      {frame >= fHookEnd && frame < fS2 && (
        <LightCanvas>
          <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
            <div
              style={{
                ...cardStyle,
                width: 960,
                height: 520,
                padding: "36px 44px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                position: "relative",
                overflow: "hidden",
                transform: `scale(${interpolate(testCardIn, [0, 1], [0.92, 1])})`,
                opacity: testCardIn,
              }}
            >
              {/* Top Pill Badge */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div
                  style={{
                    backgroundColor: "rgba(11, 19, 43, 0.06)",
                    color: DARK_INK,
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 22,
                    letterSpacing: "0.08em",
                    padding: "10px 22px",
                    borderRadius: 999,
                  }}
                >
                  LIVE TEST &bull; COVER LEFT EYE
                </div>

                {isReveal && (
                  <div
                    style={{
                      backgroundColor: "rgba(232, 106, 51, 0.14)",
                      color: ORANGE,
                      fontFamily: SANS_FONT,
                      fontWeight: 800,
                      fontSize: 22,
                      letterSpacing: "0.06em",
                      padding: "10px 22px",
                      borderRadius: 999,
                      transform: `scale(${interpolate(revealPop, [0, 1], [0.8, 1])})`,
                    }}
                  >
                    BLIND SPOT DETECTED
                  </div>
                )}
              </div>

              {/* ROCK-STEADY ANATOMICALLY EXACT TARGETS (+ left, ● right) */}
              <div style={{ position: "relative", width: "100%", height: 220 }}>
                {/* LEFT TARGET: + */}
                <div
                  style={{
                    position: "absolute",
                    left: "16%",
                    top: "50%",
                    transform: "translate(-50%, -50%)",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                  }}
                >
                  <div
                    style={{
                      fontFamily: SANS_FONT,
                      fontWeight: 800,
                      fontSize: 82,
                      lineHeight: 1,
                      color: NAVY_BG,
                    }}
                  >
                    +
                  </div>
                  <div
                    style={{
                      marginTop: 10,
                      fontFamily: SANS_FONT,
                      fontWeight: 800,
                      fontSize: 18,
                      letterSpacing: "0.1em",
                      color: "rgba(15, 23, 42, 0.55)",
                    }}
                  >
                    STARE HERE
                  </div>
                </div>

                {/* RIGHT TARGET: Solid Burnt-Orange Circle (100% STILL during 2.5s pause) */}
                <div
                  style={{
                    position: "absolute",
                    left: "84%",
                    top: "50%",
                    transform: "translate(-50%, -50%)",
                    width: 52,
                    height: 52,
                    borderRadius: "50%",
                    backgroundColor: ORANGE,
                  }}
                />

                {/* Reveal Dashed Ring around ● */}
                {isReveal && (
                  <div
                    style={{
                      position: "absolute",
                      left: "84%",
                      top: "50%",
                      transform: `translate(-50%, -50%) scale(${interpolate(revealPop, [0, 1], [0.6, 1])})`,
                      width: 104,
                      height: 104,
                      borderRadius: "50%",
                      border: `4px dashed ${ORANGE}`,
                      opacity: revealPop,
                    }}
                  />
                )}
              </div>

              {/* Bottom Progress Bar */}
              <div>
                <div
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 20,
                    letterSpacing: "0.08em",
                    color: isReveal ? ORANGE : "rgba(15, 23, 42, 0.5)",
                    marginBottom: 10,
                  }}
                >
                  {isReveal ? "OPTIC DISC ALIGNED" : "MOVE PHONE CLOSER..."}
                </div>
                <div
                  style={{
                    width: "100%",
                    height: 8,
                    borderRadius: 999,
                    backgroundColor: "rgba(15, 23, 42, 0.08)",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      width: `${Math.round(pauseProg * 100)}%`,
                      height: "100%",
                      backgroundColor: ORANGE,
                      borderRadius: 999,
                    }}
                  />
                </div>
              </div>
            </div>
          </AbsoluteFill>
        </LightCanvas>
      )}

      {/* SCENE 2: 3D HERO PART A — RETINA & OPTIC NERVE GAP (Frames 0..480) */}
      {frame >= fS2 && frame < fS3_2d && (
        <Sequence from={fS2} durationInFrames={fS3_2d - fS2}>
          <OffthreadVideo
            src={staticFile("PlainSight_EP08_Hero3D.mp4")}
            startFrom={0}
            endAt={480}
            playbackRate={480 / Math.max(1, fS3_2d - fS2)}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
          <div
            style={{
              position: "absolute",
              top: 420,
              left: 0,
              right: 0,
              display: "flex",
              justifyContent: "center",
              pointerEvents: "none",
              opacity: s2PillIn,
              transform: `scale(${interpolate(s2PillIn, [0, 1], [0.85, 1])})`,
            }}
          >
            <div
              style={{
                backgroundColor: "rgba(11, 19, 43, 0.78)",
                border: `2px solid ${ORANGE}`,
                color: CREAM_INK,
                fontFamily: SANS_FONT,
                fontWeight: 800,
                fontSize: 28,
                letterSpacing: "0.08em",
                padding: "14px 32px",
                borderRadius: 999,
                boxShadow: "0 12px 32px rgba(0, 0, 0, 0.35)",
              }}
            >
              0 LIGHT SENSORS
            </div>
          </div>
        </Sequence>
      )}

      {/* SCENE 3A: 2D PHOTOSHOP AUTO-FILL DEMO */}
      {frame >= fS3_2d && frame < fS3_3d && (
        <LightCanvas>
          <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
            <div
              style={{
                ...cardStyle,
                width: 900,
                padding: 36,
                transform: `scale(${interpolate(s3CardIn, [0, 1], [0.92, 1])})`,
                opacity: s3CardIn,
              }}
            >
              {/* Editor Toolbar Header */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 24,
                }}
              >
                <div
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 24,
                    color: DARK_INK,
                    letterSpacing: "0.05em",
                  }}
                >
                  VISUAL CORTEX EDITOR
                </div>
                <div
                  style={{
                    backgroundColor: frame >= fClick ? ORANGE : "rgba(15, 23, 42, 0.08)",
                    color: frame >= fClick ? "#FFFFFF" : DARK_INK,
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 22,
                    padding: "10px 24px",
                    borderRadius: 999,
                    boxShadow: frame >= fClick ? "0 8px 24px rgba(232, 106, 51, 0.38)" : "none",
                  }}
                >
                  {frame >= fClick ? "AUTO-FILL: ON" : "AUTO-FILL: OFF"}
                </div>
              </div>

              {/* Striped Pattern Canvas with Black Hole -> Patched seamlessly */}
              <div
                style={{
                  position: "relative",
                  width: "100%",
                  height: 380,
                  borderRadius: 20,
                  overflow: "hidden",
                  background:
                    "repeating-linear-gradient(45deg, #1E293B, #1E293B 24px, #E2E8F0 24px, #E2E8F0 48px)",
                }}
              >
                {/* Black Blind-Spot Hole */}
                <div
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: "50%",
                    transform: "translate(-50%, -50%)",
                    width: 170,
                    height: 170,
                    borderRadius: "50%",
                    backgroundColor: "#090D16",
                    opacity: isAutoFillDone ? 0 : 1 - scanProg * 0.9,
                    border: `3px solid ${ORANGE}`,
                  }}
                />

                {/* Scanline Sweep */}
                {frame >= fClick && !isAutoFillDone && (
                  <div
                    style={{
                      position: "absolute",
                      top: 0,
                      bottom: 0,
                      left: `${scanProg * 100}%`,
                      width: 8,
                      backgroundColor: ORANGE,
                      boxShadow: `0 0 28px 10px ${ORANGE}`,
                    }}
                  />
                )}

                {/* 100% Patched Badge */}
                {isAutoFillDone && (
                  <div
                    style={{
                      position: "absolute",
                      bottom: 20,
                      right: 20,
                      backgroundColor: NAVY_BG,
                      color: CREAM_INK,
                      border: `2px solid ${ORANGE}`,
                      fontFamily: SANS_FONT,
                      fontWeight: 800,
                      fontSize: 22,
                      padding: "10px 24px",
                      borderRadius: 999,
                      transform: `scale(${interpolate(patchedPop, [0, 1], [0.8, 1])})`,
                    }}
                  >
                    100% PATCHED
                  </div>
                )}
              </div>
            </div>
          </AbsoluteFill>
        </LightCanvas>
      )}

      {/* SCENE 3B: 3D HERO PART B — WIREFRAME PATCH (Frames 481..840) */}
      {frame >= fS3_3d && frame < fS4 && (
        <Sequence from={fS3_3d} durationInFrames={fS4 - fS3_3d}>
          <OffthreadVideo
            src={staticFile("PlainSight_EP08_Hero3D.mp4")}
            startFrom={481}
            endAt={840}
            playbackRate={359 / Math.max(1, fS4 - fS3_3d)}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </Sequence>
      )}

      {/* SCENE 4: CONTINUOUS BREATHING REFRAME */}
      {frame >= fS4 && frame < fOutro && (
        <AbsoluteFill
          style={{
            backgroundColor: NAVY_BG,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          {/* Continuously breathing geometric iris/grid ring */}
          <svg
            width={640}
            height={640}
            viewBox="0 0 200 200"
            style={{
              position: "absolute",
              opacity: 0.28,
              transform: `scale(${breath}) rotate(${s4Rot}deg)`,
            }}
          >
            <circle cx="100" cy="100" r="88" fill="none" stroke={ORANGE} strokeWidth="2.5" strokeDasharray="10 8" />
            <circle cx="100" cy="100" r="64" fill="none" stroke={CREAM_INK} strokeWidth="1.5" strokeDasharray="4 6" />
          </svg>

          {frame < fS4_b ? (
            <div
              style={{
                opacity: beat1Op,
                fontFamily: SANS_FONT,
                fontWeight: 800,
                fontSize: 64,
                lineHeight: 1.2,
                color: CREAM_INK,
                textAlign: "center",
                padding: "0 80px",
              }}
            >
              You aren&rsquo;t seeing the full world.
            </div>
          ) : (
            <div
              style={{
                opacity: beat2Op,
                fontFamily: SANS_FONT,
                fontWeight: 800,
                fontSize: 64,
                lineHeight: 1.24,
                color: CREAM_INK,
                textAlign: "center",
                padding: "0 80px",
              }}
            >
              <div>Your brain is quietly</div>
              <div>
                <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE }}>
                  editing reality
                </span>
              </div>
              <div style={{ fontSize: 50, marginTop: 12, opacity: 0.9 }}>&hellip;right in front of your eyes.</div>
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
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              fontFamily: SANS_FONT,
              fontWeight: 800,
              fontSize: 54,
              lineHeight: 1.18,
              letterSpacing: "-0.02em",
              color: textColor,
            }}
          >
            <div>
              You Have a{" "}
              <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE }}>
                Literal Hole
              </span>
            </div>
            <div>in Your Vision</div>
          </div>
        </div>
      )}

      {/* WORD-BY-WORD CAPTIONS */}
      {showCaptions && activePhrase && (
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
            gap: "12px 18px",
            pointerEvents: "none",
          }}
        >
          {activePhrase.words.map((w, idx) => {
            const isSpoken = t >= w.startSec && t <= w.endSec + 0.08;
            const clean = w.word.replace(/[.,!?;:"']/g, "").toLowerCase();
            const isKey = EMPHASIS_WORDS.has(clean);
            const pop = spring({
              frame: Math.max(0, Math.round((t - w.startSec) * fps)),
              fps,
              config: { damping: 16, stiffness: 260, mass: 0.6 },
            });
            const scale = isSpoken ? interpolate(pop, [0, 1], [0.92, 1.07]) : 1.0;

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
                  color: isSpoken ? ORANGE : textColor,
                  opacity: t >= w.startSec - 0.04 ? 1 : 0.45,
                }}
              >
                {w.word}
              </span>
            );
          })}
        </div>
      )}

      {/* SCENE 5: BRAND OUTRO (2s / 120 frames) */}
      {frame >= fOutro && (
        <AbsoluteFill
          style={{
            backgroundColor: NAVY_BG,
            justifyContent: "center",
            alignItems: "center",
            opacity: outroOpacity,
            transform: `scale(${outroScale})`,
            pointerEvents: "none",
          }}
        >
          <div style={{ display: "inline-flex", alignItems: "baseline", fontSize: 108, lineHeight: 1, letterSpacing: "-0.025em" }}>
            <span style={{ fontFamily: SANS_FONT, fontWeight: 800, color: CREAM_INK }}>
              Pla
              <span style={{ position: "relative", display: "inline-block" }}>
                ı
                <span
                  style={{
                    position: "absolute",
                    top: 10,
                    left: "50%",
                    transform: "translateX(-50%)",
                    width: 19,
                    height: 19,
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
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
