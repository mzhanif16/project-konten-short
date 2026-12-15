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
import mirrorsManifest from "./data/mirrorsV2Manifest.json";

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
  "mirror",
  "mirrors",
  "right",
  "left",
  "flip",
  "flipped",
  "sideways",
  "top",
  "bottom",
  "up",
  "down",
  "east",
  "backwards",
  "front",
  "back",
  "glass",
  "card",
  "arrow",
  "around",
  "glove",
  "inside",
  "out",
  "imagines",
  "brain",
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

export const MirrorsShort: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;

  const sc = mirrorsManifest.scenes;
  // Exact beat cutpoints in output frames
  const fS2 = Math.round(((sc.scene1.endSec + sc.scene2.startSec) * 0.5) * fps);
  const fS3 = Math.round(((sc.scene2.endSec + sc.scene3.startSec) * 0.5) * fps);
  const fS4a = Math.round(((sc.scene3.endSec + sc.scene4a.startSec) * 0.5) * fps);
  const fS4b = Math.round(((sc.scene4a.endSec + sc.scene4b.startSec) * 0.5) * fps);
  const fS5 = Math.round(((sc.scene4b.endSec + sc.scene5.startSec) * 0.5) * fps);
  const fOutro = Math.round(mirrorsManifest.durationSec * fps);

  const segments = [
    { outFrom: 0, outDur: fS2, srcStart: 0, srcEnd: 270 },
    { outFrom: fS2, outDur: fS3 - fS2, srcStart: 271, srcEnd: 780 },
    { outFrom: fS3, outDur: fS4a - fS3, srcStart: 781, srcEnd: 1500 },
    { outFrom: fS4a, outDur: fS4b - fS4a, srcStart: 1501, srcEnd: 1860 },
    { outFrom: fS4b, outDur: fS5 - fS4b, srcStart: 1861, srcEnd: 2280 },
    { outFrom: fS5, outDur: fOutro - fS5, srcStart: 2281, srcEnd: 2880 },
    { outFrom: fOutro, outDur: durationInFrames - fOutro, srcStart: 2881, srcEnd: 3000 },
  ];

  const isNavy = frame >= fS3;
  const textColor = isNavy ? NAVY_TEXT : PEACH_TEXT;

  const phrases = useMemo(() => buildPhrases(mirrorsManifest.words), []);
  const activePhrase = phrases.find((p) => t >= p.start && t <= p.end);

  const headlineOpacity =
    interpolate(frame, [0, 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
    interpolate(frame, [fOutro - 40, fOutro - 5], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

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

      {/* Scene-by-Scene Time-Mapped 3D Plate (Zero Early Jumps) */}
      {segments.map((seg, i) => {
        const srcLen = seg.srcEnd - seg.srcStart;
        const rate = srcLen / Math.max(1, seg.outDur);
        return (
          <Sequence key={i} from={seg.outFrom} durationInFrames={seg.outDur}>
            <OffthreadVideo
              src={staticFile(mirrorsManifest.videoFile)}
              startFrom={seg.srcStart}
              endAt={seg.srcEnd}
              playbackRate={rate}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </Sequence>
        );
      })}

      {/* Normal-paced Voiceover + Complete Sound Design Bed */}
      <Audio src={staticFile(mirrorsManifest.audioFile)} />
      <Audio src={staticFile("sfx/mirrors_v2_sfx.mp3")} volume={0.30} />

      {/* Top Editorial Headline (Safe Zone Top 12%) */}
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
            fontSize: 52,
            lineHeight: 1.18,
            letterSpacing: "-0.02em",
            color: textColor,
            textShadow: isNavy
              ? "0 4px 20px rgba(11, 19, 43, 0.75)"
              : "0 2px 14px rgba(247, 223, 208, 0.85)",
          }}
        >
          Mirrors Don&rsquo;t Actually{" "}
          <span
            style={{
              fontFamily: SERIF_FONT,
              fontStyle: "italic",
              fontWeight: 700,
              color: ACCENT_ORANGE,
            }}
          >
            Flip
          </span>{" "}
          Left &amp; Right
        </div>
      </div>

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

      {/* Clean 2-Second Outro Wordmark */}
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
