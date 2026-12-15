import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { SceneTiming } from "../scenes/EditorialTouchScene";

export interface WordTiming {
  word: string;
  start: number;
  end: number;
}

interface EditorialHudProps {
  scenes: SceneTiming[];
  words: WordTiming[];
  contrastProgress: number;
}

const OdometerNumber: React.FC<{
  target: string;
  progress: number;
  color: string;
}> = ({ target, progress, color }) => {
  return (
    <span
      style={{
        display: "inline-flex",
        overflow: "hidden",
        height: 62,
        lineHeight: "62px",
        color,
        fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
        fontWeight: 800,
        fontSize: 52,
        letterSpacing: "-0.03em",
      }}
    >
      {target.split("").map((char, idx) => {
        const isDigit = /[0-9]/.test(char);
        if (!isDigit) {
          return <span key={idx}>{char}</span>;
        }
        const digit = Number(char);
        const offset = progress * (10 + digit) * 62;
        const blur = (1 - progress) * 4;
        return (
          <span
            key={idx}
            style={{
              display: "inline-block",
              transform: `translateY(${-offset}px)`,
              filter: `blur(${blur}px)`,
            }}
          >
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(
              (n, i) => (
                <div key={i} style={{ height: 62, lineHeight: "62px" }}>
                  {n}
                </div>
              ),
            )}
          </span>
        );
      })}
    </span>
  );
};

export const EditorialHud: React.FC<EditorialHudProps> = ({
  scenes,
  words,
  contrastProgress,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const activeSceneIndex = Math.max(
    0,
    scenes.findIndex((s, i) =>
      i === scenes.length - 1
        ? t >= s.startSec
        : t >= s.startSec && t < scenes[i + 1].startSec,
    ),
  );
  const activeScene = scenes[activeSceneIndex] ?? scenes[0];
  const sceneElapsed = Math.max(0, t - (activeScene?.startSec ?? 0));

  const titleEnter = spring({
    frame: Math.round(sceneElapsed * fps),
    fps,
    config: { damping: 18, stiffness: 160, mass: 0.8 },
  });
  const titleBlur = interpolate(titleEnter, [0, 1], [12, 0]);

  const textColor = contrastProgress > 0.5 ? "#F8FAFC" : "#3D3835";
  const subTextColor = contrastProgress > 0.5 ? "#CBD5E1" : "#6B6460";
  const accentColor = contrastProgress > 0.5 ? "#FBBF24" : "#D98A2B";

  // Group words into clean 3-word editorial caption chunks
  const captionChunks = useMemo(() => {
    const chunks: Array<{
      start: number;
      end: number;
      items: WordTiming[];
    }> = [];
    for (let i = 0; i < words.length; i += 3) {
      const slice = words.slice(i, i + 3);
      if (slice.length > 0) {
        chunks.push({
          start: slice[0].start,
          end: slice[slice.length - 1].end + 0.18,
          items: slice,
        });
      }
    }
    return chunks;
  }, [words]);

  const activeChunk = captionChunks.find(
    (c) => t >= c.start && t <= c.end,
  );

  // Scene-specific editorial motifs
  const isBoundingScene = activeScene?.id === "bounding_zoom";
  const isPillScene =
    activeScene?.id === "empty_space" || activeScene?.id === "reveal";
  const isCalloutScene =
    activeScene?.id === "repulsion" || activeScene?.id === "reveal";

  const cursorDrag = interpolate(sceneElapsed, [0.3, 1.8], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

  const odometerProgress = interpolate(sceneElapsed, [0.15, 1.35], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  const renderEditorialHeadline = () => {
    switch (activeScene?.id) {
      case "hook":
        return (
          <>
            <span>you&apos;ve never </span>
            <span
              style={{
                fontFamily: "Georgia, 'Times New Roman', serif",
                fontStyle: "italic",
                fontWeight: 400,
                color: accentColor,
              }}
            >
              actually
            </span>
            <span> touched anything</span>
          </>
        );
      case "empty_space":
        return (
          <>
            <span>an atom is </span>
            <span
              style={{
                fontFamily: "Georgia, 'Times New Roman', serif",
                fontStyle: "italic",
                fontWeight: 400,
                color: accentColor,
              }}
            >
              almost pure
            </span>
            <span> empty space</span>
          </>
        );
      case "bounding_zoom":
        return (
          <>
            <span>zoom into </span>
            <span
              style={{
                fontFamily: "Georgia, 'Times New Roman', serif",
                fontStyle: "italic",
                fontWeight: 400,
                color: accentColor,
              }}
            >
              your hand
            </span>
          </>
        );
      case "orbitals":
        return (
          <>
            <span>a cloud of </span>
            <span
              style={{
                fontFamily: "Georgia, 'Times New Roman', serif",
                fontStyle: "italic",
                fontWeight: 400,
                color: accentColor,
              }}
            >
              negative
            </span>
            <span> electrons</span>
          </>
        );
      case "repulsion":
        return (
          <>
            <span>electrons </span>
            <span
              style={{
                fontFamily: "Georgia, 'Times New Roman', serif",
                fontStyle: "italic",
                fontWeight: 400,
                color: accentColor,
              }}
            >
              violently
            </span>
            <span> repel</span>
          </>
        );
      case "reveal":
      default:
        return (
          <>
            <span>you are </span>
            <span
              style={{
                fontFamily: "Georgia, 'Times New Roman', serif",
                fontStyle: "italic",
                fontWeight: 400,
                color: accentColor,
              }}
            >
              always
            </span>
            <span> hovering</span>
          </>
        );
    }
  };

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Upper-Third Editorial Headline (Blur-to-Sharp + Mixed Font Pairing) */}
      <div
        style={{
          position: "absolute",
          top: 300,
          left: 84,
          right: 84,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          gap: 24,
          transform: `translateY(${(1 - titleEnter) * 26}px)`,
          opacity: titleEnter,
          filter: `blur(${titleBlur}px)`,
        }}
      >
        <div
          style={{
            fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
            fontWeight: 700,
            fontSize: 54,
            lineHeight: 1.15,
            letterSpacing: "-0.025em",
            color: textColor,
          }}
        >
          {renderEditorialHeadline()}
        </div>

        {/* Shadowed Cream Pill Badge + Odometer Counter (Scenes 2 & 6) */}
        {isPillScene && (
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 16,
              padding: "14px 36px",
              borderRadius: 999,
              backgroundColor: "#FFFDF9",
              boxShadow: "0 24px 60px rgba(61, 56, 53, 0.16)",
              transform: `scale(${0.92 + titleEnter * 0.08})`,
            }}
          >
            <OdometerNumber
              target={activeScene?.id === "empty_space" ? "99.9%" : "0.1"}
              progress={odometerProgress}
              color="#D98A2B"
            />
            <span
              style={{
                fontFamily: "Georgia, 'Times New Roman', serif",
                fontStyle: "italic",
                fontSize: 36,
                color: "#5A5552",
              }}
            >
              {activeScene?.id === "empty_space" ? "empty" : "nanometers"}
            </span>
          </div>
        )}

        {/* Interactive Bounding Box Motif with 4 Amber Handles & Cursor (Scene 3) */}
        {isBoundingScene && (
          <div
            style={{
              position: "relative",
              padding: "14px 32px",
              border: "2px solid #5A5552",
              transform: `scale(${0.94 + cursorDrag * 0.08})`,
            }}
          >
            <span
              style={{
                fontFamily:
                  "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
                fontWeight: 600,
                fontSize: 30,
                color: "#5A5552",
                letterSpacing: "0.02em",
              }}
            >
              atomic level
            </span>
            {/* 4 Amber Square Corner Handles */}
            {[
              { top: -6, left: -6 },
              { top: -6, right: -6 },
              { bottom: -6, left: -6 },
              { bottom: -6, right: -6 },
            ].map((pos, idx) => (
              <div
                key={idx}
                style={{
                  position: "absolute",
                  width: 12,
                  height: 12,
                  backgroundColor: "#D98A2B",
                  ...pos,
                }}
              />
            ))}
            {/* Animated Mouse Cursor */}
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              style={{
                position: "absolute",
                bottom: -24 + (1 - cursorDrag) * 14,
                right: -22 + (1 - cursorDrag) * 14,
              }}
            >
              <path
                d="M4 2 L20 12 L12 14 L9 21 Z"
                fill="#3D3835"
                stroke="#FFFDF9"
                strokeWidth="1.5"
              />
            </svg>
          </div>
        )}
      </div>

      {/* Dashed Curved Callout Leader Line pointing to 3D Focal Gap */}
      {isCalloutScene && (
        <svg
          width="1080"
          height="1920"
          viewBox="0 0 1080 1920"
          style={{
            position: "absolute",
            inset: 0,
            opacity: titleEnter * 0.9,
          }}
        >
          <path
            d={
              activeScene?.id === "repulsion"
                ? "M 790 760 Q 680 860 565 935"
                : "M 885 900 Q 790 985 620 1020"
            }
            fill="none"
            stroke={contrastProgress > 0.5 ? "#94A3B8" : "#5A5552"}
            strokeWidth="2.5"
            strokeDasharray="8 8"
          />
          <circle
            cx={activeScene?.id === "repulsion" ? 565 : 620}
            cy={activeScene?.id === "repulsion" ? 935 : 1020}
            r="6"
            fill={accentColor}
          />
          <text
            x={activeScene?.id === "repulsion" ? 790 : 885}
            y={activeScene?.id === "repulsion" ? 742 : 882}
            textAnchor="middle"
            fill={subTextColor}
            fontSize="24"
            fontFamily="Inter, sans-serif"
            fontWeight="600"
          >
            {activeScene?.id === "repulsion" ? "repulsion field" : "0.1 nm gap"}
          </text>
        </svg>
      )}

      {/* Word-by-Word Synced Editorial Captions (Safe Zone Lower Third) */}
      <div
        style={{
          position: "absolute",
          bottom: 420,
          left: 110,
          right: 150,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: 110,
        }}
      >
        {activeChunk && (
          <div
            style={{
              display: "inline-flex",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: "8px 14px",
              padding: "14px 28px",
              borderRadius: 24,
              backgroundColor:
                contrastProgress > 0.5
                  ? "rgba(10, 25, 34, 0.72)"
                  : "rgba(255, 253, 249, 0.82)",
              boxShadow: "0 16px 40px rgba(61, 56, 53, 0.12)",
              backdropFilter: "blur(10px)",
            }}
          >
            {activeChunk.items.map((w, idx) => {
              const isSpoken = t >= w.start && t <= w.end + 0.08;
              return (
                <span
                  key={`${w.word}-${idx}`}
                  style={{
                    fontFamily:
                      "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
                    fontWeight: isSpoken ? 800 : 600,
                    fontSize: 38,
                    lineHeight: 1.2,
                    color: isSpoken ? accentColor : textColor,
                    transform: isSpoken ? "scale(1.06)" : "scale(1)",
                  }}
                >
                  {w.word}
                </span>
              );
            })}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
