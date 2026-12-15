import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  OffthreadVideo,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import gravityManifest from "./data/gravityManifest.json";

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

const SANS_FONT = "'Montserrat', 'Inter', 'Helvetica Neue', -apple-system, sans-serif";
const SERIF_FONT = "'Playfair Display', 'Georgia', serif";

const ACCENT_ORANGE = "#E86A33";
const PEACH_TEXT = "#18181B";
const NAVY_TEXT = "#FAF8F5";

const EMPHASIS_WORDS = new Set([
  "drop",
  "gravity",
  "force",
  "pulling",
  "invisible",
  "rope",
  "einstein",
  "shattered",
  "flexible",
  "fabric",
  "bend",
  "sliding",
  "space-time",
  "heavy",
  "ground",
  "accelerating",
  "upward",
  "chair",
  "pushing",
  "universe",
  "second",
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
    const end = nextWord ? Math.min(rawEnd + 0.14, nextWord.start) : rawEnd + 0.35;
    phrases.push({ words: chunk, start, end });
    i += chunk.length;
  }
  return phrases;
}

export const GravityShort: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const isNavy = frame > 780;
  const textColor = isNavy ? NAVY_TEXT : PEACH_TEXT;

  const phrases = useMemo(() => buildPhrases(gravityManifest.words), []);
  const activePhrase = phrases.find((p) => t >= p.start && t <= p.end);

  // Top headline visibility: fade in at start, fade out smoothly before outro (frames 2840..2880)
  const headlineOpacity =
    interpolate(frame, [0, 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
    interpolate(frame, [2840, 2878], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // Outro wordmark (frames 2880..3000)
  const outroOpacity = interpolate(frame, [2880, 2915], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const outroScale = interpolate(frame, [2880, 2925], [0.94, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#0B132B" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@700;800&family=Playfair+Display:ital,wght@0,700;1,700&display=swap');
      `}</style>

      {/* Clean 3D Plate */}
      <OffthreadVideo
        src={staticFile(gravityManifest.videoFile)}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />

      {/* Cloned Voiceover + Subtle Sound Design Bed */}
      <Audio src={staticFile(gravityManifest.audioFile)} />
      <Audio src={staticFile("sfx/gravity_sfx_bed.mp3")} volume={0.30} />

      {/* 1. Top Editorial Headline (Safe Zone Top 12%) */}
      <div
        style={{
          position: "absolute",
          top: "12%",
          left: 84,
          right: 84,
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
            textShadow: isNavy
              ? "0 4px 20px rgba(11, 19, 43, 0.75)"
              : "0 2px 14px rgba(245, 234, 224, 0.85)",
          }}
        >
          Gravity Isn&rsquo;t Actually{" "}
          <span
            style={{
              fontFamily: SERIF_FONT,
              fontStyle: "italic",
              fontWeight: 700,
              color: ACCENT_ORANGE,
            }}
          >
            Pulling
          </span>{" "}
          You Down
        </div>
      </div>

      {/* 2. Word-by-Word Kinetic Captions (Lower-Third Safe Zone ~320px from bottom; 250px during Scene 4 chevrons) */}
      {activePhrase && frame < 2875 && (
        <div
          style={{
            position: "absolute",
            bottom: frame >= 1501 && frame <= 2280 ? 255 : 320,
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
                  color: isSpoken ? ACCENT_ORANGE : textColor,
                  opacity: t >= w.start - 0.04 ? 1 : 0.45,
                  textShadow: isNavy
                    ? "0 6px 24px rgba(11, 19, 43, 0.9)"
                    : "0 4px 16px rgba(245, 234, 224, 0.95)",
                }}
              >
                {w.word}
              </span>
            );
          })}
        </div>
      )}

      {/* 3. Outro Wordmark (Frames 2880..3000) */}
      {frame >= 2880 && (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            opacity: outroOpacity,
            transform: `scale(${outroScale})`,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "baseline",
              fontSize: 108,
              lineHeight: 1,
              letterSpacing: "-0.025em",
            }}
          >
            <span
              style={{
                fontFamily: SANS_FONT,
                fontWeight: 800,
                color: NAVY_TEXT,
              }}
            >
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
                    backgroundColor: ACCENT_ORANGE,
                  }}
                />
              </span>
              n
            </span>
            <span
              style={{
                fontFamily: SERIF_FONT,
                fontStyle: "italic",
                fontWeight: 700,
                color: ACCENT_ORANGE,
                marginLeft: 2,
              }}
            >
              Sight
            </span>
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
