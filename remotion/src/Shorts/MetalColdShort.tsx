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
import metalManifest from "./data/metalManifest.json";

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
  "wooden",
  "metal",
  "freezing",
  "warm",
  "same",
  "temperature",
  "thermometer",
  "seventy",
  "degrees",
  "lying",
  "heat",
  "leaving",
  "insulator",
  "slowly",
  "conductor",
  "electrons",
  "thermal",
  "highway",
  "ripping",
  "instant",
  "colder",
  "faster",
  "thief",
  "cold",
  "speed",
  "escaping",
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

export const MetalColdShort: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;

  const sc = metalManifest.scenes;
  const fS2 = Math.round(((sc.scene1.endSec + sc.scene2.startSec) * 0.5) * fps);
  const fS3 = Math.round(((sc.scene2.endSec + sc.scene3.startSec) * 0.5) * fps);
  const fS4a = Math.round(((sc.scene3.endSec + sc.scene4a.startSec) * 0.5) * fps);
  const fS4b = Math.round(((sc.scene4a.endSec + sc.scene4b.startSec) * 0.5) * fps);
  const fS5 = Math.round(((sc.scene4b.endSec + sc.scene5.startSec) * 0.5) * fps);
  const fOutro = Math.round(metalManifest.durationSec * fps);

  const segments = [
    { outFrom: 0, outDur: fS2, srcStart: 0, srcEnd: 420 },
    { outFrom: fS2, outDur: fS3 - fS2, srcStart: 421, srcEnd: 900 },
    { outFrom: fS3, outDur: fS4a - fS3, srcStart: 901, srcEnd: 1500 },
    { outFrom: fS4a, outDur: fS4b - fS4a, srcStart: 1501, srcEnd: 1920 },
    { outFrom: fS4b, outDur: fS5 - fS4b, srcStart: 1921, srcEnd: 2400 },
    { outFrom: fS5, outDur: fOutro - fS5, srcStart: 2401, srcEnd: 2880 },
    { outFrom: fOutro, outDur: durationInFrames - fOutro, srcStart: 2881, srcEnd: 3000 },
  ];

  const isNavy = frame >= fS3;
  const textColor = isNavy ? NAVY_TEXT : PEACH_TEXT;

  const phrases = useMemo(() => buildPhrases(metalManifest.words), []);
  const activePhrase = phrases.find((p) => t >= p.start && t <= p.end);

  const headlineOpacity =
    interpolate(frame, [0, 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
    interpolate(frame, [fOutro - 40, fOutro - 5], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // Scene 1 WOOD / METAL labels
  const s1LabelOpacity =
    interpolate(frame, [20, 45], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
    interpolate(frame, [fS2 - 20, fS2], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // Scene 2 70°F badges
  const f70Lock = fS2 + Math.round((fS3 - fS2) * 0.35);
  const badge70Opacity =
    interpolate(frame, [f70Lock, f70Lock + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
    interpolate(frame, [fS3 - 20, fS3], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // Scene 4A INSULATOR & Scene 4B CONDUCTOR pills
  const insOpacity =
    interpolate(frame, [fS4a + 12, fS4a + 30], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
    interpolate(frame, [fS4b - 15, fS4b], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const condOpacity =
    interpolate(frame, [fS4b + 12, fS4b + 30], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
    interpolate(frame, [fS5 - 15, fS5], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const outroOpacity = interpolate(frame, [fOutro, fOutro + 30], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const outroScale = interpolate(frame, [fOutro, fOutro + 40], [0.94, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#0B132B" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@700;800&family=Playfair+Display:ital,wght@0,700;1,700&display=swap');
      `}</style>

      {segments.map((seg, i) => {
        const srcLen = seg.srcEnd - seg.srcStart;
        const rate = srcLen / Math.max(1, seg.outDur);
        return (
          <Sequence key={i} from={seg.outFrom} durationInFrames={seg.outDur}>
            <OffthreadVideo
              src={staticFile(metalManifest.videoFile)}
              startFrom={seg.srcStart}
              endAt={seg.srcEnd}
              playbackRate={rate}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </Sequence>
        );
      })}

      {/* Voiceover + SFX + Subtle Ambient BGM */}
      <Audio src={staticFile(metalManifest.audioFile)} />
      <Audio src={staticFile("sfx/metal_sfx.mp3")} volume={0.30} />
      <Audio src={staticFile("bgm-minimal.mp3")} volume={0.11} />

      {/* Top Editorial Headline (Safe Zone Top 10%-18%) */}
      <div
        style={{
          position: "absolute",
          top: "11%",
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
              : "0 2px 14px rgba(247, 223, 208, 0.85)",
          }}
        >
          <div>Metal doesn&rsquo;t actually</div>
          <div>
            <span
              style={{
                fontFamily: SERIF_FONT,
                fontStyle: "italic",
                fontWeight: 700,
                color: ACCENT_ORANGE,
              }}
            >
              feel
            </span>{" "}
            cold
          </div>
        </div>
      </div>

      {/* Scene 1: Minimalist WOOD / METAL Labels */}
      {frame < fS2 && (
        <div
          style={{
            position: "absolute",
            top: "68%",
            left: 110,
            right: 110,
            display: "flex",
            justifyContent: "space-between",
            opacity: s1LabelOpacity,
            pointerEvents: "none",
          }}
        >
          {["WOOD", "METAL"].map((lbl) => (
            <div
              key={lbl}
              style={{
                width: 240,
                textAlign: "center",
                fontFamily: SANS_FONT,
                fontWeight: 800,
                fontSize: 28,
                letterSpacing: "0.14em",
                color: PEACH_TEXT,
                opacity: 0.78,
              }}
            >
              {lbl}
            </div>
          ))}
        </div>
      )}

      {/* Scene 2: 70°F Badges beside thermometer peaks */}
      {frame >= fS2 && frame < fS3 && (
        <div
          style={{
            position: "absolute",
            top: "43%",
            left: 90,
            right: 90,
            display: "flex",
            justifyContent: "space-between",
            opacity: badge70Opacity,
            pointerEvents: "none",
          }}
        >
          {[0, 1].map((idx) => (
            <div
              key={idx}
              style={{
                backgroundColor: "#FAF8F5",
                color: PEACH_TEXT,
                fontFamily: SANS_FONT,
                fontWeight: 800,
                fontSize: 30,
                padding: "10px 22px",
                borderRadius: 999,
                boxShadow: "0 8px 24px rgba(24, 24, 27, 0.14)",
              }}
            >
              70&deg;F
            </div>
          ))}
        </div>
      )}

      {/* Scene 4A: INSULATOR Pill */}
      {frame >= fS4a && frame < fS4b && (
        <div
          style={{
            position: "absolute",
            top: "24%",
            left: 0,
            right: 0,
            display: "flex",
            justifyContent: "center",
            opacity: insOpacity,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              backgroundColor: "rgba(250, 248, 245, 0.14)",
              border: "1.5px solid rgba(250, 248, 245, 0.35)",
              color: NAVY_TEXT,
              fontFamily: SANS_FONT,
              fontWeight: 800,
              fontSize: 26,
              letterSpacing: "0.16em",
              padding: "10px 26px",
              borderRadius: 999,
            }}
          >
            INSULATOR
          </div>
        </div>
      )}

      {/* Scene 4B: CONDUCTOR Pill */}
      {frame >= fS4b && frame < fS5 && (
        <div
          style={{
            position: "absolute",
            top: "24%",
            left: 0,
            right: 0,
            display: "flex",
            justifyContent: "center",
            opacity: condOpacity,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              backgroundColor: "rgba(232, 106, 51, 0.22)",
              border: "1.5px solid rgba(232, 106, 51, 0.75)",
              color: "#FAF8F5",
              fontFamily: SANS_FONT,
              fontWeight: 800,
              fontSize: 26,
              letterSpacing: "0.16em",
              padding: "10px 26px",
              borderRadius: 999,
            }}
          >
            CONDUCTOR
          </div>
        </div>
      )}

      {/* Word-by-Word Kinetic Captions (~320px above bottom) */}
      {activePhrase && frame < fOutro - 5 && (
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
                  color: isSpoken ? ACCENT_ORANGE : textColor,
                  opacity: t >= w.start - 0.04 ? 1 : 0.45,
                  textShadow: isNavy
                    ? "0 6px 24px rgba(11, 19, 43, 0.9)"
                    : "0 4px 16px rgba(247, 223, 208, 0.95)",
                }}
              >
                {w.word}
              </span>
            );
          })}
        </div>
      )}

      {/* Outro Wordmark (2s PlainSight) */}
      {frame >= fOutro && (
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
