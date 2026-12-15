import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { WordTiming } from "./EditorialHud";
import type { SceneTiming } from "../scenes/EditorialTouchScene";

interface StardustHudProps {
  scenes: SceneTiming[];
  words: WordTiming[];
  spaceProgress: number;
}

export const StardustHud: React.FC<StardustHudProps> = ({
  scenes,
  words,
  spaceProgress,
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

  const fadeEnter = spring({
    frame: Math.round(sceneElapsed * fps),
    fps,
    config: { damping: 18, stiffness: 160, mass: 0.8 },
  });

  const textColor = spaceProgress > 0.5 ? "#F8FAFC" : "#3D3835";
  const accentColor = "#E85D2A";
  const goldColor = "#F7B32B";

  // Scene 2: Age counter 0.0 -> 13.8 billion years (finishes cleanly on 13.8)
  const ageBillion = interpolate(sceneElapsed, [0.3, 2.5], [0, 13.8], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  }).toFixed(1);

  // Scene 4: Supernova flying element labels synced to explosion at +2.16s (~16.0s)
  const supernovaFly =
    activeScene?.id === "supernova"
      ? interpolate(sceneElapsed, [2.16, 3.65], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.out(Easing.cubic),
        })
      : 0;

  // Scene 6: Closing text fade-up
  const closingOpacity =
    activeScene?.id === "closing"
      ? interpolate(sceneElapsed, [1.2, 2.0], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  // Group words into 3-word synced caption chunks
  const captionChunks = useMemo(() => {
    const chunks: Array<{ start: number; end: number; items: WordTiming[] }> =
      [];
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

  const activeChunk = captionChunks.find((c) => t >= c.start && t <= c.end);

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* SCENE 1: Hook Title ("forged" orange italic) */}
      {activeScene?.id === "hook" && (
        <div
          style={{
            position: "absolute",
            top: 300,
            left: 84,
            right: 84,
            textAlign: "center",
            opacity: fadeEnter,
            transform: `translateY(${(1 - fadeEnter) * 28}px)`,
            fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
            fontWeight: 700,
            fontSize: 54,
            lineHeight: 1.18,
            color: textColor,
          }}
        >
          <span>your body was </span>
          <span
            style={{
              fontFamily: "Georgia, 'Times New Roman', serif",
              fontStyle: "italic",
              fontWeight: 500,
              color: accentColor,
            }}
          >
            forged
          </span>
          <span> inside a star</span>
        </div>
      )}

      {/* SCENE 2: Big Bang Age Badge (13.8 billion years) + H Labels */}
      {activeScene?.id === "hydrogen" && (
        <>
          <div
            style={{
              position: "absolute",
              top: 310,
              left: 0,
              right: 0,
              display: "flex",
              justifyContent: "center",
              opacity: fadeEnter,
            }}
          >
            <div
              style={{
                padding: "14px 32px",
                borderRadius: 999,
                backgroundColor: "#FFFDF9",
                boxShadow: "0 20px 50px rgba(0, 0, 0, 0.35)",
                fontFamily: "Inter, sans-serif",
                fontWeight: 800,
                fontSize: 34,
                color: "#3D3835",
              }}
            >
              <span style={{ color: accentColor }}>{ageBillion}</span>{" "}
              <span
                style={{
                  fontFamily: "Georgia, serif",
                  fontStyle: "italic",
                  fontWeight: 400,
                }}
              >
                billion years
              </span>
            </div>
          </div>

          {/* Floating H Atom Badges */}
          {[
            { x: 240, y: 740 },
            { x: 810, y: 780 },
            { x: 290, y: 1090 },
          ].map((pos, idx) => (
            <div
              key={idx}
              style={{
                position: "absolute",
                left: pos.x,
                top: pos.y,
                width: 44,
                height: 44,
                borderRadius: "50%",
                backgroundColor: "rgba(248, 250, 252, 0.16)",
                border: "1.5px solid rgba(248, 250, 252, 0.7)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: "ui-monospace, monospace",
                fontWeight: 700,
                fontSize: 20,
                color: "#F8FAFC",
                opacity: fadeEnter,
              }}
            >
              H
            </div>
          ))}
        </>
      )}

      {/* SCENE 3: Onion Fusion Layer Labels (H -> He -> C -> O -> Fe) + "inside a star" */}
      {activeScene?.id === "star_kitchen" && (
        <>
          <div
            style={{
              position: "absolute",
              top: 310,
              left: 0,
              right: 0,
              display: "flex",
              justifyContent: "center",
              opacity: fadeEnter,
            }}
          >
            <div
              style={{
                padding: "10px 26px",
                borderRadius: 999,
                backgroundColor: "rgba(255, 253, 249, 0.12)",
                border: "1px solid rgba(247, 179, 43, 0.6)",
                fontFamily: "ui-monospace, monospace",
                fontSize: 22,
                letterSpacing: "0.14em",
                color: goldColor,
                textTransform: "uppercase",
              }}
            >
              inside a star
            </div>
          </div>

          <svg
            width="1080"
            height="1920"
            viewBox="0 0 1080 1920"
            style={{ position: "absolute", inset: 0, opacity: fadeEnter }}
          >
            {[
              { el: "H", y: 690, lx: 195, tx: 410 },
              { el: "He", y: 765, lx: 885, tx: 650 },
              { el: "C", y: 840, lx: 195, tx: 455 },
              { el: "O", y: 915, lx: 885, tx: 605 },
              { el: "Fe", y: 980, lx: 215, tx: 525 },
            ].map((item) => (
              <g key={item.el}>
                <line
                  x1={item.lx}
                  y1={item.y}
                  x2={item.tx}
                  y2={item.y}
                  stroke="rgba(248, 250, 252, 0.8)"
                  strokeWidth="3"
                  strokeDasharray="7 7"
                />
                <rect
                  x={item.lx < 540 ? item.lx - 68 : item.lx + 6}
                  y={item.y - 24}
                  width="62"
                  height="48"
                  rx="14"
                  fill="rgba(15, 35, 61, 0.9)"
                  stroke="rgba(247, 179, 43, 0.75)"
                  strokeWidth="2"
                />
                <text
                  x={item.lx < 540 ? item.lx - 37 : item.lx + 37}
                  y={item.y + 10}
                  textAnchor="middle"
                  fill="#F8FAFC"
                  fontSize="30"
                  fontFamily="ui-monospace, monospace"
                  fontWeight="800"
                >
                  {item.el}
                </text>
              </g>
            ))}
          </svg>
        </>
      )}

      {/* SCENE 4: Supernova Scattered Element Labels (C, O, Fe flying outward) */}
      {activeScene?.id === "supernova" && supernovaFly > 0.02 && (
        <svg
          width="1080"
          height="1920"
          viewBox="0 0 1080 1920"
          style={{
            position: "absolute",
            inset: 0,
            opacity: Math.min(1, supernovaFly * 3),
          }}
        >
          {[
            { el: "C", dx: -340, dy: -360, color: "#EA580C" },
            { el: "O", dx: 330, dy: -310, color: "#DC2626" },
            { el: "Fe", dx: 290, dy: 240, color: "#F7B32B" },
          ].map((item) => {
            const x = 540 + item.dx * supernovaFly;
            const y = 940 + item.dy * supernovaFly;
            return (
              <g key={item.el} transform={`translate(${x}, ${y})`}>
                <circle
                  cx="0"
                  cy="0"
                  r="34"
                  fill="rgba(15, 35, 61, 0.9)"
                  stroke={item.color}
                  strokeWidth="3"
                />
                <text
                  x="0"
                  y="10"
                  textAnchor="middle"
                  fill="#F8FAFC"
                  fontSize="28"
                  fontFamily="ui-monospace, monospace"
                  fontWeight="800"
                >
                  {item.el}
                </text>
              </g>
            );
          })}
        </svg>
      )}

      {/* SCENE 6: Closing Reflective Text ("stardust, aware of itself") + @PlainSight */}
      {activeScene?.id === "closing" && (
        <div
          style={{
            position: "absolute",
            top: 410,
            left: 90,
            right: 90,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            gap: 24,
            opacity: closingOpacity,
            transform: `translateY(${(1 - closingOpacity) * 24}px)`,
          }}
        >
          <div
            style={{
              fontFamily:
                "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
              fontWeight: 800,
              fontSize: 60,
              lineHeight: 1.15,
              color: "#F8FAFC",
            }}
          >
            <span>stardust, </span>
            <span
              style={{
                fontFamily: "Georgia, 'Times New Roman', serif",
                fontStyle: "italic",
                fontWeight: 500,
                color: goldColor,
              }}
            >
              aware
            </span>
            <span> of itself</span>
          </div>
          <div
            style={{
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              fontSize: 24,
              letterSpacing: "0.14em",
              color: "rgba(248, 250, 252, 0.72)",
            }}
          >
            @PlainSight
          </div>
        </div>
      )}

      {/* Word-by-Word Synced Captions */}
      {activeChunk && closingOpacity < 0.35 && (
        <div
          style={{
            position: "absolute",
            bottom: 420,
            left: 110,
            right: 150,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <div
            style={{
              display: "inline-flex",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: "8px 14px",
              padding: "14px 28px",
              borderRadius: 24,
              backgroundColor:
                spaceProgress > 0.5
                  ? "rgba(15, 35, 61, 0.8)"
                  : "rgba(255, 253, 249, 0.85)",
              boxShadow: "0 16px 40px rgba(0, 0, 0, 0.14)",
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
                    color: isSpoken
                      ? spaceProgress > 0.5
                        ? goldColor
                        : accentColor
                      : textColor,
                    transform: isSpoken ? "scale(1.06)" : "scale(1)",
                  }}
                >
                  {w.word}
                </span>
              );
            })}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
