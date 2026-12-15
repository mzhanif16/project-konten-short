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
import timeManifest from "./data/timeManifest.json";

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
const SLATE = "#64748B";
const MUTED = "#94A3B8";
const DARK_INK = "#0F172A";
const CREAM_INK = "#FAF8F5";
const NAVY_BG = "#0B132B";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

const EMPHASIS_WORDS = new Set([
  "summer",
  "endless",
  "vanishes",
  "blink",
  "twenty",
  "percent",
  "two-point-five",
  "compresses",
  "routine",
  "new",
  "memories—",
  "stretching",
  "autopilot",
  "zips",
  "tiny",
  "file",
  "break",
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
        background: "radial-gradient(circle, rgba(56,189,248,0.09) 0%, rgba(56,189,248,0) 70%)",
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

export const TimeFasterShort: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;

  const lines = useMemo(() => {
    const map: Record<string, (typeof timeManifest.lines)[number]> = {};
    for (const l of timeManifest.lines) {
      map[l.id] = l;
    }
    return map;
  }, []);

  const fBlink = Math.round(lines["01b"].startSec * fps);
  const fS2 = Math.round(lines["02a"].startSec * fps);
  const fAge5 = Math.round(lines["02b"].startSec * fps);
  const fAge40 = Math.round(lines["02c"].startSec * fps);
  const fZip = Math.round(lines["02d"].startSec * fps);
  const fS3 = Math.round(lines["03a"].startSec * fps); // 3D Hero Part A
  const fS3_B = Math.round(lines["03b"].startSec * fps); // 3D Hero Part B
  const fS4_C = Math.round(lines["04a"].startSec * fps); // 3D Hero Part C
  const fS4_Reframe = Math.round(lines["04b"].startSec * fps); // 2D Kinetic Reframe
  const fS4_Break = Math.round(lines["04c"].startSec * fps);
  const fWatermark = Math.max(fS4_Reframe, durationInFrames - Math.round(1.5 * fps));

  const phrases = useMemo(() => buildPhrases(timeManifest.words as WordTiming[]), []);
  const activePhrase = phrases.find((p) => t >= p.start - 0.04 && t <= p.end);

  const isNavy = frame >= fS3;
  const textColor = isNavy ? CREAM_INK : DARK_INK;

  // Scene 1: Time Perception Card
  const s1CardIn = spring({ frame, fps, config: { damping: 14, stiffness: 180 } });
  const summerProg = interpolate(frame, [0, fS2], [18, 92], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const monthIdx = Math.min(
    11,
    Math.floor(
      interpolate(frame, [fBlink + 20, fBlink + 75], [0, 11.99], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    )
  );
  const isYearGone = frame >= fBlink + 75;
  const gonePop = spring({
    frame: Math.max(0, frame - (fBlink + 75)),
    fps,
    config: { damping: 14, stiffness: 180 },
  });

  // Scene 2: Life Ratio Math + ROUTINE_MONTHS.ZIP
  const s2Local = Math.max(0, frame - fS2);
  const s2CardIn = spring({ frame: s2Local, fps, config: { damping: 14, stiffness: 180 } });
  const bar20 = interpolate(frame, [fAge5 + 15, fAge5 + 65], [0, 20], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const bar25 = interpolate(frame, [fAge40 + 15, fAge40 + 65], [0, 2.5], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const zipPop = spring({
    frame: Math.max(0, frame - fZip),
    fps,
    config: { damping: 14, stiffness: 180 },
  });

  // Scene 3: 3D Hero Pills
  const pillAIn = spring({
    frame: Math.max(0, frame - (fS3 + 18)),
    fps,
    config: { damping: 14, stiffness: 180 },
  });
  const pillBIn = spring({
    frame: Math.max(0, frame - (fS3_B + 18)),
    fps,
    config: { damping: 14, stiffness: 180 },
  });

  // Scene 4: Breathing Clock Ring + 2-Stage Reframe
  const s4Local = Math.max(0, frame - fS4_Reframe);
  const breath = 1 + 0.045 * Math.sin(s4Local * 0.06);
  const clockRot = s4Local * 0.45;
  const beat1Op = interpolate(frame, [fS4_Reframe, fS4_Reframe + 14, fS4_Break - 12, fS4_Break], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const beat2Op = interpolate(frame, [fS4_Break - 4, fS4_Break + 14], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const wmOp = interpolate(frame, [fWatermark, fWatermark + 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const headlineOpacity =
    interpolate(frame, [0, 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
    interpolate(frame, [fS4_Reframe - 14, fS4_Reframe], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ backgroundColor: NAVY_BG }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@700;800&family=Playfair+Display:ital,wght@0,700;1,700&display=swap');
      `}</style>

      {/* AUDIO LAYERS — 0.25s micro fade-out on final 15 frames */}
      <Audio src={staticFile("vo-time.mp3")} />
      <Audio src={staticFile("sfx/time_sfx.mp3")} volume={0.34} />
      <Audio
        src={staticFile("bgm-pulse.mp3")}
        volume={(f) =>
          interpolate(f, [Math.max(0, durationInFrames - 15), durationInFrames], [0.50, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })
        }
      />

      {/* SCENE 1: 0:00 TIME PERCEPTION CARD */}
      {frame < fS2 && (
        <LightCanvas>
          <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
            <div
              style={{
                ...cardStyle,
                width: 900,
                padding: "40px 44px",
                transform: `scale(${interpolate(s1CardIn, [0, 1], [0.92, 1])})`,
                opacity: s1CardIn,
                display: "flex",
                flexDirection: "column",
                gap: 36,
              }}
            >
              {/* Row 1: Childhood Summer */}
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                  <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 22, color: DARK_INK }}>
                    CHILDHOOD SUMMER
                  </div>
                  <div
                    style={{
                      backgroundColor: "rgba(232, 106, 51, 0.14)",
                      color: ORANGE,
                      fontFamily: SANS_FONT,
                      fontWeight: 800,
                      fontSize: 20,
                      padding: "8px 20px",
                      borderRadius: 999,
                    }}
                  >
                    FEELS ENDLESS
                  </div>
                </div>
                <div
                  style={{
                    width: "100%",
                    height: 32,
                    borderRadius: 999,
                    backgroundColor: "rgba(15, 23, 42, 0.06)",
                    overflow: "hidden",
                    padding: 4,
                  }}
                >
                  <div
                    style={{
                      width: `${summerProg}%`,
                      height: "100%",
                      borderRadius: 999,
                      backgroundColor: ORANGE,
                      boxShadow: "0 4px 16px rgba(232, 106, 51, 0.45)",
                    }}
                  />
                </div>
              </div>

              {/* Row 2: Adult Year */}
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                  <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 22, color: DARK_INK }}>
                    ADULT YEAR
                  </div>
                  {isYearGone ? (
                    <div
                      style={{
                        backgroundColor: NAVY_BG,
                        color: CREAM_INK,
                        fontFamily: SANS_FONT,
                        fontWeight: 800,
                        fontSize: 20,
                        padding: "8px 22px",
                        borderRadius: 999,
                        transform: `scale(${interpolate(gonePop, [0, 1], [0.8, 1])})`,
                      }}
                    >
                      1 YEAR &bull; GONE
                    </div>
                  ) : (
                    <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 22, color: SLATE }}>
                      {frame >= fBlink ? MONTHS[monthIdx] : "JAN"}
                    </div>
                  )}
                </div>
                <div
                  style={{
                    width: "100%",
                    height: 32,
                    borderRadius: 999,
                    backgroundColor: "rgba(15, 23, 42, 0.06)",
                    overflow: "hidden",
                    padding: 4,
                  }}
                >
                  <div
                    style={{
                      width: frame < fBlink ? "8%" : isYearGone ? "100%" : `${Math.round(((monthIdx + 1) / 12) * 100)}%`,
                      height: "100%",
                      borderRadius: 999,
                      backgroundColor: isYearGone ? NAVY_BG : SLATE,
                    }}
                  />
                </div>
              </div>
            </div>
          </AbsoluteFill>
        </LightCanvas>
      )}

      {/* SCENE 2: LIFE RATIO MATH + ROUTINE_MONTHS.ZIP */}
      {frame >= fS2 && frame < fS3 && (
        <LightCanvas>
          <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
            <div
              style={{
                ...cardStyle,
                width: 900,
                padding: "40px 44px",
                transform: `scale(${interpolate(s2CardIn, [0, 1], [0.92, 1])})`,
                opacity: s2CardIn,
                display: "flex",
                flexDirection: "column",
                gap: 32,
              }}
            >
              {/* Row 1: Age 5 (20%) */}
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 12 }}>
                  <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 24, color: DARK_INK }}>
                    AGE 5 &bull; 1 YEAR
                  </div>
                  <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 36, color: ORANGE }}>
                    {Math.round(bar20)}%
                  </div>
                </div>
                <div
                  style={{
                    width: "100%",
                    height: 34,
                    borderRadius: 999,
                    backgroundColor: "rgba(15, 23, 42, 0.06)",
                    padding: 4,
                  }}
                >
                  <div
                    style={{
                      width: `${Math.max(4, bar20 * 3.8)}%`,
                      height: "100%",
                      borderRadius: 999,
                      backgroundColor: ORANGE,
                    }}
                  />
                </div>
              </div>

              {/* Row 2: Age 40 (2.5%) */}
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 12 }}>
                  <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 24, color: DARK_INK }}>
                    AGE 40 &bull; 1 YEAR
                  </div>
                  <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 36, color: SLATE }}>
                    {bar25.toFixed(1)}%
                  </div>
                </div>
                <div
                  style={{
                    width: "100%",
                    height: 34,
                    borderRadius: 999,
                    backgroundColor: "rgba(15, 23, 42, 0.06)",
                    padding: 4,
                  }}
                >
                  <div
                    style={{
                      width: `${bar25 <= 0 ? 0 : Math.max(2.5, bar25 * 3.8)}%`,
                      height: "100%",
                      borderRadius: 999,
                      backgroundColor: SLATE,
                    }}
                  />
                </div>
              </div>

              {/* ROUTINE_MONTHS.ZIP Pill */}
              {frame >= fZip && (
                <div
                  style={{
                    marginTop: 8,
                    backgroundColor: NAVY_BG,
                    borderRadius: 20,
                    padding: "18px 28px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    border: `2px solid ${ORANGE}`,
                    transform: `scale(${interpolate(zipPop, [0, 1], [0.85, 1])})`,
                  }}
                >
                  <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 24, color: CREAM_INK }}>
                    ROUTINE_MONTHS.ZIP
                  </div>
                  <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 22, color: ORANGE }}>
                    98% COMPRESSED
                  </div>
                </div>
              )}
            </div>
          </AbsoluteFill>
        </LightCanvas>
      )}

      {/* SCENE 3 & 4A: 3D HERO SHOT (Frames 0..720) */}
      {frame >= fS3 && frame < fS4_Reframe && (
        <Sequence from={fS3} durationInFrames={fS4_Reframe - fS3}>
          <OffthreadVideo
            src={staticFile("PlainSight_EP10_Hero3D.mp4")}
            startFrom={0}
            endAt={720}
            playbackRate={720 / Math.max(1, fS4_Reframe - fS3)}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
          {/* Floating Safe-Zone Pills */}
          {frame < fS4_C && (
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
                    border: `2px solid ${ORANGE}`,
                    color: CREAM_INK,
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 25,
                    letterSpacing: "0.06em",
                    padding: "12px 28px",
                    borderRadius: 999,
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    opacity: pillAIn,
                    transform: `scale(${interpolate(pillAIn, [0, 1], [0.85, 1])})`,
                  }}
                >
                  <span style={{ width: 14, height: 14, borderRadius: "50%", backgroundColor: ORANGE }} />
                  NEW EXPERIENCES &bull; HIGH DETAIL
                </div>
              ) : (
                <div
                  style={{
                    backgroundColor: "rgba(11, 19, 43, 0.82)",
                    border: `2px solid ${MUTED}`,
                    color: CREAM_INK,
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 25,
                    letterSpacing: "0.06em",
                    padding: "12px 28px",
                    borderRadius: 999,
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    opacity: pillBIn,
                    transform: `scale(${interpolate(pillBIn, [0, 1], [0.85, 1])})`,
                  }}
                >
                  <span style={{ width: 14, height: 14, borderRadius: "50%", backgroundColor: MUTED }} />
                  AUTOPILOT &bull; COMPRESSED.ZIP
                </div>
              )}
            </div>
          )}
        </Sequence>
      )}

      {/* SCENE 4B: BREATHING GEOMETRIC CLOCK REFRAME */}
      {frame >= fS4_Reframe && (
        <AbsoluteFill
          style={{
            backgroundColor: NAVY_BG,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <svg
            width={640}
            height={640}
            viewBox="0 0 200 200"
            style={{
              position: "absolute",
              opacity: 0.25,
              transform: `scale(${breath}) rotate(${clockRot}deg)`,
            }}
          >
            <circle cx="100" cy="100" r="88" fill="none" stroke={ORANGE} strokeWidth="2.5" strokeDasharray="8 8" />
            <circle cx="100" cy="100" r="64" fill="none" stroke={CREAM_INK} strokeWidth="1.5" />
            <line x1="100" y1="100" x2="100" y2="48" stroke={ORANGE} strokeWidth="3" strokeLinecap="round" />
            <line x1="100" y1="100" x2="132" y2="100" stroke={CREAM_INK} strokeWidth="2.5" strokeLinecap="round" />
          </svg>

          {frame < fS4_Break ? (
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
              You&rsquo;re experiencing fewer new things.
            </div>
          ) : (
            <div
              style={{
                opacity: beat2Op,
                fontFamily: SANS_FONT,
                fontWeight: 800,
                fontSize: 64,
                lineHeight: 1.25,
                color: CREAM_INK,
                textAlign: "center",
                padding: "0 80px",
              }}
            >
              <div>Want to slow life down?</div>
              <div style={{ marginTop: 12 }}>
                <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE, fontSize: 76 }}>
                  Break the routine.
                </span>
              </div>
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
              Why Time Feels{" "}
              <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: ORANGE }}>
                Faster
              </span>
            </div>
            <div>as You Get Older</div>
          </div>
        </div>
      )}

      {/* WORD-BY-WORD CAPTIONS (hidden during Scene 4B center kinetic beat) */}
      {activePhrase && frame < fS4_Reframe && (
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
