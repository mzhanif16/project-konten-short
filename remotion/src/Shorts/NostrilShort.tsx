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
import nostrilManifest from "./data/nostrilManifest.json";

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
const MUTED = "#94A3B8";
const DARK_INK = "#0F172A";
const CREAM_INK = "#FAF8F5";
const NAVY_BG = "#0B132B";

const EMPHASIS_WORDS = new Set([
  "finger",
  "exhale",
  "eighty",
  "percent",
  "airflow",
  "sick",
  "swells",
  "swaps",
  "nasal",
  "cycle",
  "energy",
  "molecules",
  "fast-absorbing",
  "wide",
  "slow-absorbing",
  "narrow",
  "sensors",
  "clogged",
  "hd",
  "stereo",
  "smell",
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
    const end = nextWord ? Math.min(rawEnd + 0.12, nextWord.startSec) : rawEnd + 0.25;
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
        background: "radial-gradient(circle, rgba(56,189,248,0.10) 0%, rgba(56,189,248,0) 70%)",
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

export const NostrilShort: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;

  const lines = useMemo(() => {
    const map: Record<string, (typeof nostrilManifest.lines)[number]> = {};
    for (const l of nostrilManifest.lines) {
      map[l.id] = l;
    }
    return map;
  }, []);

  const fS2 = Math.round(lines["02a"].startSec * fps);
  const fSwapStart = Math.round((lines["02b"].startSec + 3.0) * fps);
  const fWhy = Math.round(lines["02d"].startSec * fps);
  const fS3 = Math.round(lines["03a"].startSec * fps);
  const fS3_B = Math.round(lines["03c"].startSec * fps);
  const fS4 = Math.round(lines["04a"].startSec * fps);
  const fS4_B = Math.round(lines["04b"].startSec * fps);
  const fWatermark = Math.max(fS4, durationInFrames - Math.round(1.5 * fps));

  const phrases = useMemo(() => buildPhrases(nostrilManifest.words as WordTiming[]), []);
  const activePhrase = phrases.find((p) => t >= p.start - 0.04 && t <= p.end);

  const isNavy = frame >= fS3;
  const textColor = isNavy ? CREAM_INK : DARK_INK;

  // Scene 1: 0:00 Instant Airflow Meter
  const s1CardIn = spring({ frame, fps, config: { damping: 14, stiffness: 180 } });
  const leftMeter = interpolate(frame, [10, 85], [0, 80], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const rightMeter = interpolate(frame, [10, 85], [0, 20], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // Scene 2: Nasal Cycle Swap
  const s2Local = Math.max(0, frame - fS2);
  const s2CardIn = spring({ frame: s2Local, fps, config: { damping: 14, stiffness: 180 } });
  const swapProg = interpolate(frame, [fSwapStart, fSwapStart + 36], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const dialRot = interpolate(s2Local, [0, fS3 - fS2], [0, 220], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s2LeftVal = Math.round(interpolate(swapProg, [0, 1], [80, 20]));
  const s2RightVal = Math.round(interpolate(swapProg, [0, 1], [20, 80]));
  const whyPop = spring({
    frame: Math.max(0, frame - fWhy),
    fps,
    config: { damping: 14, stiffness: 180 },
  });

  // Scene 3: Channel Pills
  const pillAIn = spring({
    frame: Math.max(0, frame - (fS3 + 24)),
    fps,
    config: { damping: 14, stiffness: 180 },
  });
  const pillBIn = spring({
    frame: Math.max(0, frame - fS3_B),
    fps,
    config: { damping: 14, stiffness: 180 },
  });

  // Scene 4: Stereo Waveform & Watermark
  const s4Local = Math.max(0, frame - fS4);
  const beat1Op = interpolate(frame, [fS4, fS4 + 12, fS4_B - 10, fS4_B], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const beat2Op = interpolate(frame, [fS4_B - 4, fS4_B + 14], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const wmOp = interpolate(frame, [fWatermark, fWatermark + 24], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Top persistent headline (hidden in Scene 4 so watermark has room)
  const headlineOpacity =
    interpolate(frame, [0, 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
    interpolate(frame, [fS4 - 14, fS4], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ backgroundColor: NAVY_BG }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@700;800&family=Playfair+Display:ital,wght@0,700;1,700&display=swap');
      `}</style>

      {/* AUDIO LAYERS — clean trim at "HD stereo smell." + 0.25s BGM micro fade-out */}
      <Audio src={staticFile("vo-nostril-v2.mp3")} />
      <Audio src={staticFile("sfx/nostril_sfx.mp3")} volume={0.34} />
      <Audio
        src={staticFile("bgm-pulse.mp3")}
        volume={(f) =>
          interpolate(f, [Math.max(0, durationInFrames - 15), durationInFrames], [0.17, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })
        }
      />

      {/* SCENE 1: INSTANT LIVE AIRFLOW METER (0:00) */}
      {frame < fS2 && (
        <LightCanvas>
          <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
            <div
              style={{
                ...cardStyle,
                width: 880,
                padding: "40px 48px",
                transform: `scale(${interpolate(s1CardIn, [0, 1], [0.92, 1])})`,
                opacity: s1CardIn,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 34 }}>
                <div
                  style={{
                    backgroundColor: "rgba(56, 189, 248, 0.14)",
                    color: "#0284C7",
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 22,
                    letterSpacing: "0.08em",
                    padding: "10px 24px",
                    borderRadius: 999,
                  }}
                >
                  TEST NOW &bull; EXHALE
                </div>
                <div
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 22,
                    color: "rgba(15, 23, 42, 0.5)",
                  }}
                >
                  AIRFLOW SPLIT
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "space-around", alignItems: "flex-end", height: 340 }}>
                {/* LEFT NOSTRIL */}
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 280 }}>
                  <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 44, color: CYAN, marginBottom: 12 }}>
                    {Math.round(leftMeter)}%
                  </div>
                  <div
                    style={{
                      width: 140,
                      height: 220,
                      borderRadius: 24,
                      backgroundColor: "rgba(15, 23, 42, 0.06)",
                      display: "flex",
                      alignItems: "flex-end",
                      overflow: "hidden",
                      padding: 8,
                    }}
                  >
                    <div
                      style={{
                        width: "100%",
                        height: `${leftMeter}%`,
                        borderRadius: 18,
                        backgroundColor: CYAN,
                        boxShadow: "0 8px 24px rgba(56, 189, 248, 0.4)",
                      }}
                    />
                  </div>
                  <div style={{ marginTop: 16, fontFamily: SANS_FONT, fontWeight: 800, fontSize: 22, color: DARK_INK }}>
                    LEFT NOSTRIL
                  </div>
                </div>

                {/* RIGHT NOSTRIL */}
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 280 }}>
                  <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 44, color: MUTED, marginBottom: 12 }}>
                    {Math.round(rightMeter)}%
                  </div>
                  <div
                    style={{
                      width: 140,
                      height: 220,
                      borderRadius: 24,
                      backgroundColor: "rgba(15, 23, 42, 0.06)",
                      display: "flex",
                      alignItems: "flex-end",
                      overflow: "hidden",
                      padding: 8,
                    }}
                  >
                    <div
                      style={{
                        width: "100%",
                        height: `${rightMeter}%`,
                        borderRadius: 18,
                        backgroundColor: MUTED,
                      }}
                    />
                  </div>
                  <div style={{ marginTop: 16, fontFamily: SANS_FONT, fontWeight: 800, fontSize: 22, color: DARK_INK }}>
                    RIGHT NOSTRIL
                  </div>
                </div>
              </div>
            </div>
          </AbsoluteFill>
        </LightCanvas>
      )}

      {/* SCENE 2: NASAL CYCLE CLOCK & SWAP */}
      {frame >= fS2 && frame < fS3 && (
        <LightCanvas>
          <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
            <div
              style={{
                ...cardStyle,
                width: 880,
                padding: "36px 46px",
                transform: `scale(${interpolate(s2CardIn, [0, 1], [0.92, 1])})`,
                opacity: s2CardIn,
              }}
            >
              {/* Status Flip Header */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 28 }}>
                <div
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 22,
                    color: "rgba(15, 23, 42, 0.35)",
                    textDecoration: "line-through",
                  }}
                >
                  CONGESTED?
                </div>
                <div
                  style={{
                    backgroundColor: "rgba(232, 106, 51, 0.14)",
                    color: ORANGE,
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 22,
                    letterSpacing: "0.06em",
                    padding: "10px 24px",
                    borderRadius: 999,
                  }}
                >
                  NORMAL &bull; NASAL CYCLE
                </div>
              </div>

              {/* Clock Dial + Swapping Meters */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px" }}>
                {/* Left Meter */}
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 200 }}>
                  <div
                    style={{
                      fontFamily: SANS_FONT,
                      fontWeight: 800,
                      fontSize: 38,
                      color: swapProg < 0.5 ? CYAN : MUTED,
                      marginBottom: 8,
                    }}
                  >
                    {s2LeftVal}%
                  </div>
                  <div
                    style={{
                      width: 110,
                      height: 190,
                      borderRadius: 20,
                      backgroundColor: "rgba(15, 23, 42, 0.06)",
                      display: "flex",
                      alignItems: "flex-end",
                      padding: 6,
                    }}
                  >
                    <div
                      style={{
                        width: "100%",
                        height: `${s2LeftVal}%`,
                        borderRadius: 14,
                        backgroundColor: swapProg < 0.5 ? CYAN : MUTED,
                      }}
                    />
                  </div>
                  <div style={{ marginTop: 12, fontFamily: SANS_FONT, fontWeight: 800, fontSize: 18, color: DARK_INK }}>
                    LEFT
                  </div>
                </div>

                {/* Center Circular 2-4 HRS Dial */}
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                  <svg width={180} height={180} viewBox="0 0 120 120">
                    <circle cx="60" cy="60" r="50" fill="none" stroke="rgba(15,23,42,0.1)" strokeWidth="6" />
                    <circle
                      cx="60"
                      cy="60"
                      r="50"
                      fill="none"
                      stroke={ORANGE}
                      strokeWidth="6"
                      strokeDasharray="314"
                      strokeDashoffset={314 * (1 - dialRot / 360)}
                      strokeLinecap="round"
                    />
                    <line
                      x1="60"
                      y1="60"
                      x2={60 + 34 * Math.sin((dialRot * Math.PI) / 180)}
                      y2={60 - 34 * Math.cos((dialRot * Math.PI) / 180)}
                      stroke={DARK_INK}
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                    <circle cx="60" cy="60" r="5" fill={ORANGE} />
                  </svg>
                  <div style={{ marginTop: 8, fontFamily: SANS_FONT, fontWeight: 800, fontSize: 24, color: DARK_INK }}>
                    2&ndash;4 HRS
                  </div>
                </div>

                {/* Right Meter */}
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 200 }}>
                  <div
                    style={{
                      fontFamily: SANS_FONT,
                      fontWeight: 800,
                      fontSize: 38,
                      color: swapProg >= 0.5 ? ORANGE : MUTED,
                      marginBottom: 8,
                    }}
                  >
                    {s2RightVal}%
                  </div>
                  <div
                    style={{
                      width: 110,
                      height: 190,
                      borderRadius: 20,
                      backgroundColor: "rgba(15, 23, 42, 0.06)",
                      display: "flex",
                      alignItems: "flex-end",
                      padding: 6,
                    }}
                  >
                    <div
                      style={{
                        width: "100%",
                        height: `${s2RightVal}%`,
                        borderRadius: 14,
                        backgroundColor: swapProg >= 0.5 ? ORANGE : MUTED,
                      }}
                    />
                  </div>
                  <div style={{ marginTop: 12, fontFamily: SANS_FONT, fontWeight: 800, fontSize: 18, color: DARK_INK }}>
                    RIGHT
                  </div>
                </div>
              </div>

              {/* WHY SWAP? Kinetic Badge */}
              {frame >= fWhy && (
                <div style={{ display: "flex", justifyContent: "center", marginTop: 22 }}>
                  <div
                    style={{
                      backgroundColor: NAVY_BG,
                      color: CREAM_INK,
                      fontFamily: SANS_FONT,
                      fontWeight: 800,
                      fontSize: 28,
                      letterSpacing: "0.08em",
                      padding: "12px 34px",
                      borderRadius: 999,
                      border: `2px solid ${ORANGE}`,
                      transform: `scale(${interpolate(whyPop, [0, 1], [0.8, 1])})`,
                    }}
                  >
                    WHY SWAP?
                  </div>
                </div>
              )}
            </div>
          </AbsoluteFill>
        </LightCanvas>
      )}

      {/* SCENE 3: 3D HERO SHOT — FAST VS. SLOW TUNNELS */}
      {frame >= fS3 && frame < fS4 && (
        <Sequence from={fS3} durationInFrames={fS4 - fS3}>
          <OffthreadVideo
            src={staticFile("PlainSight_EP09_Hero3D.mp4")}
            startFrom={0}
            endAt={660}
            playbackRate={660 / Math.max(1, fS4 - fS3)}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
          {/* Channel Pills */}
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
            {frame < fS3_B ? (
              <div
                style={{
                  backgroundColor: "rgba(11, 19, 43, 0.82)",
                  border: `2px solid ${CYAN}`,
                  color: CREAM_INK,
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 26,
                  letterSpacing: "0.07em",
                  padding: "12px 30px",
                  borderRadius: 999,
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  opacity: pillAIn,
                  transform: `scale(${interpolate(pillAIn, [0, 1], [0.85, 1])})`,
                }}
              >
                <span style={{ width: 14, height: 14, borderRadius: "50%", backgroundColor: CYAN }} />
                FAST SCENTS &bull; WIDE CHANNEL
              </div>
            ) : (
              <div
                style={{
                  backgroundColor: "rgba(11, 19, 43, 0.82)",
                  border: `2px solid ${ORANGE}`,
                  color: CREAM_INK,
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 26,
                  letterSpacing: "0.07em",
                  padding: "12px 30px",
                  borderRadius: 999,
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  opacity: pillBIn,
                  transform: `scale(${interpolate(pillBIn, [0, 1], [0.85, 1])})`,
                }}
              >
                <span style={{ width: 14, height: 14, borderRadius: "50%", backgroundColor: ORANGE }} />
                SLOW SCENTS &bull; NARROW CHANNEL
              </div>
            )}
          </div>
        </Sequence>
      )}

      {/* SCENE 4: STEREO HD PAYOFF & SEAMLESS LOOP */}
      {frame >= fS4 && (
        <AbsoluteFill
          style={{
            backgroundColor: NAVY_BG,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          {/* 2-Stage Kinetic Headline above waveform */}
          <div style={{ marginBottom: 56, textAlign: "center", padding: "0 80px" }}>
            {frame < fS4_B ? (
              <div
                style={{
                  opacity: beat1Op,
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 72,
                  color: CREAM_INK,
                }}
              >
                Not clogged.
              </div>
            ) : (
              <div
                style={{
                  opacity: beat2Op,
                  fontFamily: SANS_FONT,
                  fontWeight: 800,
                  fontSize: 72,
                  color: CREAM_INK,
                  lineHeight: 1.15,
                }}
              >
                HD{" "}
                <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE }}>
                  stereo smell
                </span>
              </div>
            )}
          </div>

          {/* Dual-Channel Stereo Waveform Visualizer */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, height: 180 }}>
            {Array.from({ length: 18 }).map((_, idx) => {
              const isLeft = idx < 9;
              const phase = s4Local * 0.22 + idx * 0.55;
              const barH = 38 + 110 * Math.abs(Math.sin(phase));
              return (
                <div
                  key={idx}
                  style={{
                    width: 18,
                    height: barH,
                    borderRadius: 999,
                    backgroundColor: isLeft ? CYAN : ORANGE,
                    boxShadow: `0 0 18px ${isLeft ? "rgba(56,189,248,0.45)" : "rgba(232,106,51,0.45)"}`,
                  }}
                />
              );
            })}
          </div>

          <div
            style={{
              marginTop: 42,
              backgroundColor: "rgba(250, 248, 245, 0.08)",
              border: `2px solid ${ORANGE}`,
              color: CREAM_INK,
              fontFamily: SANS_FONT,
              fontWeight: 800,
              fontSize: 24,
              letterSpacing: "0.1em",
              padding: "12px 32px",
              borderRadius: 999,
            }}
          >
            HD STEREO SMELL
          </div>

          {/* Subtle Closing Watermark in Final 1.8s (No Silent Outro) */}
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
              color: textColor,
            }}
          >
            <div>
              You&rsquo;re Breathing Through{" "}
              <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE }}>
                One
              </span>
            </div>
            <div>Nostril Right Now</div>
          </div>
        </div>
      )}

      {/* WORD-BY-WORD CAPTIONS */}
      {activePhrase && (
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
            const clean = w.word.replace(/[.,!?;:"']/g, "").toLowerCase();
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
    </AbsoluteFill>
  );
};
