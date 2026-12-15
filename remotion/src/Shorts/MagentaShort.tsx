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
import magentaManifest from "./data/magentaManifest.json";

interface WordTiming {
  word: string;
  start: number;
  end: number;
}

interface CaptionPhrase {
  words: WordTiming[];
  start: number;
  end: number;
}

const SANS_FONT = "'Montserrat', 'Inter', 'Plus Jakarta Sans', -apple-system, sans-serif";
const SERIF_FONT = "'Playfair Display', 'Georgia', serif";

const MAGENTA = "#FF0090";
const MAGENTA_SOFT = "#EC4899";
const ORANGE = "#E86A33";
const DARK_INK = "#0F172A";
const CREAM_INK = "#FAF8F5";

const EMPHASIS_WORDS = new Set([
  "pink",
  "magenta",
  "everywhere",
  "physics",
  "exist",
  "rainbow",
  "wavelength",
  "red",
  "violet",
  "never",
  "seeing",
  "sensors",
  "green",
  "blue",
  "panics",
  "invents",
  "brand-new",
  "bridge",
  "gap",
  "hallucination",
  "close",
  "circle",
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
    const start = chunk[0].start;
    const nextWord = words[i + chunk.length];
    const rawEnd = chunk[chunk.length - 1].end;
    const end = nextWord ? Math.min(rawEnd + 0.12, nextWord.start) : rawEnd + 0.30;
    phrases.push({ words: chunk, start, end });
    i += chunk.length;
  }
  return phrases;
}

const LightCanvas: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ backgroundColor: "#FAF7F2" }}>
    {/* Soft corner glows */}
    <div
      style={{
        position: "absolute",
        top: -220,
        right: -220,
        width: 820,
        height: 820,
        borderRadius: "50%",
        background: "radial-gradient(circle, rgba(232,106,51,0.14) 0%, rgba(232,106,51,0) 70%)",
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
        background: "radial-gradient(circle, rgba(236,72,153,0.12) 0%, rgba(236,72,153,0) 70%)",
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

export const MagentaShort: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;

  const sc = magentaManifest.scenes;
  const fS2_2D = Math.round(((sc.scene1.endSec + sc.scene2_2d.startSec) * 0.5) * fps);
  const fS2_3D = Math.round(((sc.scene2_2d.endSec + sc.scene2_3d.startSec) * 0.5) * fps);
  const fS3 = Math.round(((sc.scene2_3d.endSec + sc.scene3.startSec) * 0.5) * fps);
  const fS4 = Math.round(((sc.scene3.endSec + sc.scene4.startSec) * 0.5) * fps);
  const fS5 = Math.round(((sc.scene4.endSec + sc.scene5.startSec) * 0.5) * fps);
  const fOutro = Math.round(magentaManifest.durationSec * fps);

  const isNavy = (frame >= fS2_3D && frame < fS3) || frame >= fS4;
  const textColor = isNavy ? CREAM_INK : DARK_INK;

  const phrases = useMemo(() => buildPhrases(magentaManifest.words), []);
  const activePhrase = phrases.find((p) => t >= p.start && t <= p.end);

  // BGM volume: fade in at 0:01, duck slightly on Scene 5 punchline, fade out on Outro
  const bgmVol = interpolate(
    frame,
    [45, 90, fS5, fS5 + 30, fOutro, durationInFrames],
    [0.0, 0.15, 0.15, 0.10, 0.08, 0.0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  // Scene 1 animations
  const s1CardSpring = spring({ frame, fps, config: { damping: 14, stiffness: 180 } });
  const s1ErrorFrame = Math.round((sc.scene1.endSec - 2.3) * fps);
  const isError = frame >= s1ErrorFrame;
  const shakeX = isError
    ? Math.sin((frame - s1ErrorFrame) * 1.8) *
      interpolate(frame, [s1ErrorFrame, s1ErrorFrame + 18], [14, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 0;

  // Scene 2 2D Wavelength Slider
  const s2Local = Math.max(0, frame - fS2_2D);
  const s2Dur = Math.max(1, fS2_3D - fS2_2D);
  const sliderProg = interpolate(s2Local, [10, s2Dur - 25], [0.05, 0.96], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const nmValue = Math.round(400 + sliderProg * 300);
  const s2NotFound = s2Local > s2Dur * 0.65;

  // Scene 3 RGB Eye Sensors
  const s3Local = Math.max(0, frame - fS3);
  const s3PanicFrame = Math.round((sc.scene3.endSec - 3.6) * fps) - fS3;
  const rLevel = interpolate(s3Local, [30, 75, s3PanicFrame, s3PanicFrame + 22], [0.25, 0.45, 0.45, 1.0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const gLevel = interpolate(s3Local, [30, 75, s3PanicFrame, s3PanicFrame + 22], [0.25, 0.45, 0.45, 0.0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const bLevel = interpolate(s3Local, [30, 75, s3PanicFrame, s3PanicFrame + 22], [0.25, 0.45, 0.45, 1.0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const brainPanic = s3Local >= s3PanicFrame;

  // Scene 5 Reframe
  const s5Local = Math.max(0, frame - fS5);
  const s5RingProg = interpolate(s5Local, [15, 70], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const s5Text1Op = interpolate(s5Local, [0, 18, 95, 115], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const s5Text2Op = interpolate(s5Local, [105, 130], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Scene 6 Outro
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

  // Top Headline
  const headlineOpacity =
    interpolate(frame, [0, 15], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
    interpolate(frame, [fS5 - 20, fS5], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ backgroundColor: "#0B132B" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@700;800&family=Playfair+Display:ital,wght@0,700;1,700&display=swap');
      `}</style>

      {/* Audio Layers */}
      <Audio src={staticFile(magentaManifest.audioFile)} />
      <Audio src={staticFile("sfx/magenta_sfx.mp3")} volume={0.32} />
      <Audio src={staticFile("bgm-pulse.mp3")} volume={bgmVol} />

      {/* SCENE 1: HOOK (2D Swatch Card + Badges + REAL->ERROR Toggle) */}
      {frame < fS2_2D && (
        <LightCanvas>
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              transform: `scale(${interpolate(s1CardSpring, [0, 1], [0.85, 1])}) translateX(${shakeX}px)`,
            }}
          >
            {/* Floating micro-badges */}
            <div style={{ display: "flex", gap: 16, marginBottom: 28 }}>
              {[
                { label: "FLOWERS", delay: 120 },
                { label: "NEON", delay: 165 },
                { label: "PIXELS", delay: 205 },
              ].map((b) => {
                const sp = spring({ frame: Math.max(0, frame - b.delay), fps, config: { damping: 14, stiffness: 200 } });
                return (
                  <div
                    key={b.label}
                    style={{
                      ...cardStyle,
                      padding: "10px 22px",
                      borderRadius: 999,
                      fontFamily: SANS_FONT,
                      fontWeight: 800,
                      fontSize: 22,
                      letterSpacing: "0.12em",
                      color: DARK_INK,
                      opacity: frame >= b.delay ? sp : 0,
                      transform: `translateY(${interpolate(sp, [0, 1], [20, 0])}px)`,
                    }}
                  >
                    {b.label}
                  </div>
                );
              })}
            </div>

            {/* Swatch Card */}
            <div style={{ ...cardStyle, width: 640, padding: 28 }}>
              <div
                style={{
                  width: "100%",
                  height: 400,
                  borderRadius: 20,
                  background: "linear-gradient(135deg, #FF0090 0%, #EC4899 55%, #DB2777 100%)",
                  boxShadow: "inset 0 2px 12px rgba(255,255,255,0.35), 0 16px 36px rgba(255,0,144,0.28)",
                }}
              />
              <div
                style={{
                  marginTop: 24,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div>
                  <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 34, color: DARK_INK }}>
                    MAGENTA
                  </div>
                  <div style={{ fontFamily: SANS_FONT, fontWeight: 700, fontSize: 22, color: "#64748B", marginTop: 4 }}>
                    #FF0090 &bull; RGB(255, 0, 144)
                  </div>
                </div>
                <div
                  style={{
                    padding: "12px 22px",
                    borderRadius: 999,
                    backgroundColor: isError ? "#FEF2F2" : "#ECFDF5",
                    border: `2px solid ${isError ? "#EF4444" : "#22C55E"}`,
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 22,
                    color: isError ? "#DC2626" : "#16A34A",
                  }}
                >
                  {isError ? "ERROR: NO WAVELENGTH" : "REAL COLOR"}
                </div>
              </div>
            </div>
          </div>
        </LightCanvas>
      )}

      {/* SCENE 2A: SPECTRUM WAVELENGTH SLIDER (2D) */}
      {frame >= fS2_2D && frame < fS2_3D && (
        <LightCanvas>
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div style={{ ...cardStyle, width: 780, padding: "42px 40px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 28 }}>
                <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 28, color: DARK_INK }}>
                  VISIBLE SPECTRUM
                </span>
                <span
                  style={{
                    fontFamily: SERIF_FONT,
                    fontStyle: "italic",
                    fontWeight: 700,
                    fontSize: 44,
                    color: s2NotFound ? MAGENTA : ORANGE,
                  }}
                >
                  {s2NotFound ? "NOT FOUND" : `${nmValue} nm`}
                </span>
              </div>

              {/* Rainbow bar + scrub needle */}
              <div style={{ position: "relative", height: 64, borderRadius: 18, overflow: "visible" }}>
                <div
                  style={{
                    width: "100%",
                    height: "100%",
                    borderRadius: 18,
                    background:
                      "linear-gradient(90deg, #8B5CF6 0%, #3B82F6 20%, #06B6D4 38%, #22C55E 54%, #EAB308 72%, #F97316 86%, #EF4444 100%)",
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    top: -12,
                    bottom: -12,
                    left: `${sliderProg * 100}%`,
                    width: 10,
                    transform: "translateX(-50%)",
                    borderRadius: 99,
                    backgroundColor: DARK_INK,
                    boxShadow: "0 4px 14px rgba(15,23,42,0.45)",
                  }}
                />
              </div>

              <div
                style={{
                  marginTop: 22,
                  display: "flex",
                  justifyContent: "space-between",
                  fontFamily: SANS_FONT,
                  fontWeight: 700,
                  fontSize: 22,
                  color: "#64748B",
                }}
              >
                <span>400 nm (Violet)</span>
                <span>550 nm (Green)</span>
                <span>700 nm (Red)</span>
              </div>
            </div>
          </div>
        </LightCanvas>
      )}

      {/* SCENE 2B: 3D HERO PART A — PRISM DISPERSION (Frames 0..480) */}
      {frame >= fS2_3D && frame < fS3 && (
        <Sequence from={fS2_3D} durationInFrames={fS3 - fS2_3D}>
          <OffthreadVideo
            src={staticFile(magentaManifest.videoFile)}
            startFrom={0}
            endAt={480}
            playbackRate={480 / Math.max(1, fS3 - fS2_3D)}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </Sequence>
      )}

      {/* SCENE 3: RGB EYE SENSORS DASHBOARD (2D) */}
      {frame >= fS3 && frame < fS4 && (
        <LightCanvas>
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {/* Kinetic brain status above card */}
            <div style={{ marginBottom: 32, textAlign: "center" }}>
              <span style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 42, color: DARK_INK }}>
                BRAIN:{" "}
              </span>
              <span
                style={{
                  fontFamily: SERIF_FONT,
                  fontStyle: "italic",
                  fontWeight: 700,
                  fontSize: 46,
                  color: brainPanic ? MAGENTA : ORANGE,
                }}
              >
                {brainPanic ? "PANIC!" : "READING..."}
              </span>
            </div>

            <div style={{ ...cardStyle, width: 760, padding: "42px 48px" }}>
              <div style={{ display: "flex", justifyContent: "space-around", alignItems: "flex-end", height: 340 }}>
                {[
                  { name: "RED", col: "#EF4444", val: rLevel },
                  { name: "GREEN", col: "#22C55E", val: gLevel },
                  { name: "BLUE", col: "#3B82F6", val: bLevel },
                ].map((ch) => (
                  <div key={ch.name} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
                    <div
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: 800,
                        fontSize: 28,
                        color: ch.val < 0.05 && brainPanic ? "#DC2626" : DARK_INK,
                      }}
                    >
                      {Math.round(ch.val * 100)}%
                    </div>
                    <div
                      style={{
                        width: 110,
                        height: 240,
                        borderRadius: 24,
                        backgroundColor: "#F1F5F9",
                        padding: 8,
                        display: "flex",
                        alignItems: "flex-end",
                      }}
                    >
                      <div
                        style={{
                          width: "100%",
                          height: `${Math.max(8, ch.val * 100)}%`,
                          borderRadius: 18,
                          backgroundColor: ch.col,
                        }}
                      />
                    </div>
                    <div style={{ fontFamily: SANS_FONT, fontWeight: 800, fontSize: 24, color: DARK_INK }}>
                      {ch.name}
                    </div>
                  </div>
                ))}
              </div>
              {brainPanic && (
                <div
                  style={{
                    marginTop: 26,
                    textAlign: "center",
                    fontFamily: SANS_FONT,
                    fontWeight: 800,
                    fontSize: 24,
                    letterSpacing: "0.12em",
                    color: "#DC2626",
                  }}
                >
                  NO GREEN SIGNAL DETECTED
                </div>
              )}
            </div>
          </div>
        </LightCanvas>
      )}

      {/* SCENE 4: 3D HERO PART B — CLOSING THE CIRCLE (Frames 481..960) */}
      {frame >= fS4 && frame < fS5 && (
        <Sequence from={fS4} durationInFrames={fS5 - fS4}>
          <OffthreadVideo
            src={staticFile(magentaManifest.videoFile)}
            startFrom={481}
            endAt={960}
            playbackRate={479 / Math.max(1, fS5 - fS4)}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </Sequence>
      )}

      {/* SCENE 5: PUNCHLINE REFRAME (2D Kinetic Editorial on Deep Navy) */}
      {frame >= fS5 && frame < fOutro && (
        <AbsoluteFill
          style={{
            backgroundColor: "#0B132B",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          {/* Minimalist glowing 2D vector ring */}
          <svg width={520} height={520} viewBox="0 0 200 200" style={{ position: "absolute", opacity: 0.35 }}>
            <circle
              cx="100"
              cy="100"
              r="82"
              fill="none"
              stroke={MAGENTA}
              strokeWidth="4"
              strokeDasharray="515"
              strokeDashoffset={515 * (1 - s5RingProg)}
            />
          </svg>

          {s5Local < 115 && (
            <div
              style={{
                opacity: s5Text1Op,
                fontFamily: SANS_FONT,
                fontWeight: 800,
                fontSize: 64,
                color: CREAM_INK,
                textAlign: "center",
                padding: "0 80px",
              }}
            >
              Not a wavelength.
            </div>
          )}

          {s5Local >= 105 && (
            <div
              style={{
                opacity: s5Text2Op,
                fontFamily: SANS_FONT,
                fontWeight: 800,
                fontSize: 64,
                lineHeight: 1.22,
                color: CREAM_INK,
                textAlign: "center",
                padding: "0 80px",
              }}
            >
              A{" "}
              <span
                style={{
                  fontFamily: SERIF_FONT,
                  fontStyle: "italic",
                  fontWeight: 700,
                  color: MAGENTA,
                }}
              >
                hallucination
              </span>
              <br />
              to close the circle.
            </div>
          )}
        </AbsoluteFill>
      )}

      {/* Top Editorial Headline (Scenes 1-4) */}
      {frame < fS5 && (
        <div
          style={{
            position: "absolute",
            top: "11%",
            left: 80,
            right: 80,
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
              The Color{" "}
              <span style={{ fontFamily: SERIF_FONT, fontStyle: "italic", fontWeight: 700, color: MAGENTA_SOFT }}>
                Magenta
              </span>
            </div>
            <div>Doesn&rsquo;t Actually Exist</div>
          </div>
        </div>
      )}

      {/* Word-by-Word Captions (hidden during Scene 5 center kinetic beat & Outro) */}
      {activePhrase && frame < fS5 && (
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
            const isSpoken = t >= w.start && t <= w.end + 0.08;
            const clean = w.word.replace(/[.,!?;:"']/g, "").toLowerCase();
            const isKey = EMPHASIS_WORDS.has(clean);
            const pop = spring({
              frame: Math.max(0, Math.round((t - w.start) * fps)),
              fps,
              config: { damping: 16, stiffness: 260, mass: 0.6 },
            });
            const scale = isSpoken ? interpolate(pop, [0, 1], [0.92, 1.07]) : 1.0;

            return (
              <span
                key={`${w.start}-${idx}`}
                style={{
                  display: "inline-block",
                  transform: `scale(${scale})`,
                  fontFamily: isKey && isSpoken ? SERIF_FONT : SANS_FONT,
                  fontStyle: isKey && isSpoken ? "italic" : "normal",
                  fontWeight: 800,
                  fontSize: 64,
                  lineHeight: 1.15,
                  letterSpacing: "-0.015em",
                  color: isSpoken ? (clean === "magenta" ? MAGENTA : ORANGE) : textColor,
                  opacity: t >= w.start - 0.04 ? 1 : 0.45,
                }}
              >
                {w.word}
              </span>
            );
          })}
        </div>
      )}

      {/* SCENE 6: BRAND OUTRO (2s / 120 frames) */}
      {frame >= fOutro && (
        <AbsoluteFill
          style={{
            backgroundColor: "#0B132B",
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
