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

interface SunHudProps {
  scenes: SceneTiming[];
  words: WordTiming[];
  nightProgress: number;
}

export const SunHud: React.FC<SunHudProps> = ({
  scenes,
  words,
  nightProgress,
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
  const sceneDur = Math.max(
    1,
    (activeScene?.endSec ?? t + 1) - (activeScene?.startSec ?? 0),
  );

  const fadeEnter = spring({
    frame: Math.round(sceneElapsed * fps),
    fps,
    config: { damping: 18, stiffness: 160, mass: 0.8 },
  });

  const textColor = nightProgress > 0.5 ? "#F8FAFC" : "#3D3835";
  const accentColor = "#E8962E";

  // Scene 1: "right now" turns orange italic near end of hook
  const hookEmphasis = interpolate(
    sceneElapsed,
    [sceneDur * 0.55, sceneDur * 0.8],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  // Scene 2: Timer 00:00 -> 08:20 (500 seconds)
  const totalSecCount = Math.round(
    interpolate(t, [(scenes[0]?.endSec ?? 4) + 0.3, (scenes[1]?.endSec ?? 9) - 0.3], [0, 500], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.linear,
    }),
  );
  const mins = String(Math.floor(totalSecCount / 60)).padStart(2, "0");
  const secs = String(totalSecCount % 60).padStart(2, "0");

  // Scene 3: Clock hand spinning backward fast
  const clockAngle = -sceneElapsed * 420;

  // Scene 6: Closing text appears after eye closes (~1.6s into closing)
  const closingTextOpacity =
    activeScene?.id === "closing"
      ? interpolate(sceneElapsed, [1.5, 2.2], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  // Group words into 3-word synced caption pills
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
      {/* SCENE 1 HOOK TITLE */}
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
            fontSize: 52,
            lineHeight: 1.18,
            color: textColor,
          }}
        >
          <span>you&apos;ve never seen the sun as it is </span>
          <span
            style={{
              fontFamily:
                hookEmphasis > 0.4
                  ? "Georgia, 'Times New Roman', serif"
                  : "Inter, sans-serif",
              fontStyle: hookEmphasis > 0.4 ? "italic" : "normal",
              fontWeight: hookEmphasis > 0.4 ? 500 : 700,
              color: hookEmphasis > 0.4 ? accentColor : textColor,
            }}
          >
            right now
          </span>
        </div>
      )}

      {/* SCENE 2: Diagonal Light Path + 00:00 -> 08:20 Timer Pill */}
      {activeScene?.id === "light_travel" && (
        <>
          <svg
            width="1080"
            height="1920"
            viewBox="0 0 1080 1920"
            style={{ position: "absolute", inset: 0, opacity: fadeEnter * 0.7 }}
          >
            <line
              x1="310"
              y1="720"
              x2="770"
              y2="1170"
              stroke="#E8962E"
              strokeWidth="2.5"
              strokeDasharray="10 10"
            />
          </svg>
          <div
            style={{
              position: "absolute",
              top: 320,
              left: 0,
              right: 0,
              display: "flex",
              justifyContent: "center",
              opacity: fadeEnter,
            }}
          >
            <div
              style={{
                padding: "14px 36px",
                borderRadius: 999,
                backgroundColor: "#FFFDF9",
                boxShadow: "0 20px 50px rgba(61, 56, 53, 0.14)",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                fontWeight: 800,
                fontSize: 48,
                color: accentColor,
                letterSpacing: "0.06em",
              }}
            >
              {mins}:{secs}
            </div>
          </div>
        </>
      )}

      {/* SCENE 3: Two Suns Annotations ("now" vs "8 min ago") + Rewinding Clock */}
      {activeScene?.id === "past_sun" && (
        <>
          <svg
            width="1080"
            height="1920"
            viewBox="0 0 1080 1920"
            style={{ position: "absolute", inset: 0, opacity: fadeEnter }}
          >
            {/* Annotation for "now" silhouette sun */}
            <line
              x1="415"
              y1="700"
              x2="310"
              y2="560"
              stroke="#5A5552"
              strokeWidth="2"
            />
            <text
              x="290"
              y="545"
              textAnchor="end"
              fill="#5A5552"
              fontSize="26"
              fontFamily="Inter, sans-serif"
              fontWeight="600"
            >
              now
            </text>

            {/* Annotation for "8 min ago" bright sun */}
            <line
              x1="710"
              y1="730"
              x2="810"
              y2="585"
              stroke="#E8962E"
              strokeWidth="2.5"
            />
            <text
              x="815"
              y="570"
              textAnchor="start"
              fill="#E8962E"
              fontSize="28"
              fontFamily="Georgia, serif"
              fontStyle="italic"
              fontWeight="600"
            >
              8 min ago
            </text>

            {/* Rewinding Clock Icon in Top-Right Safe Zone */}
            <g transform="translate(880, 340)">
              <circle
                cx="0"
                cy="0"
                r="38"
                fill="#FFFDF9"
                stroke="#3D3835"
                strokeWidth="3"
              />
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="-24"
                stroke="#E8962E"
                strokeWidth="3.5"
                strokeLinecap="round"
                transform={`rotate(${clockAngle})`}
              />
              <line
                x1="0"
                y1="0"
                x2="16"
                y2="0"
                stroke="#3D3835"
                strokeWidth="3"
                strokeLinecap="round"
                transform={`rotate(${clockAngle * 0.2})`}
              />
            </g>
          </svg>
        </>
      )}

      {/* SCENE 4: Night Sky Starlight Beams + Sirius & Polaris Distance Badges */}
      {activeScene?.id === "night_sky" && (
        <svg
          width="1080"
          height="1920"
          viewBox="0 0 1080 1920"
          style={{ position: "absolute", inset: 0, opacity: fadeEnter }}
        >
          {/* Beam from Sirius -> Eye at bottom */}
          <line
            x1="365"
            y1="720"
            x2="540"
            y2="1220"
            stroke="#7DD3FC"
            strokeWidth="2.5"
            strokeDasharray="8 8"
            opacity="0.75"
          />
          {/* Beam from Polaris -> Eye at bottom */}
          <line
            x1="715"
            y1="620"
            x2="540"
            y2="1220"
            stroke="#E8962E"
            strokeWidth="2.5"
            strokeDasharray="8 8"
            opacity="0.85"
          />

          {/* Sirius Label + Badge */}
          <g transform="translate(215, 675)">
            <rect
              x="-105"
              y="-36"
              width="210"
              height="68"
              rx="18"
              fill="rgba(15, 39, 68, 0.85)"
              stroke="#7DD3FC"
              strokeWidth="1.5"
            />
            <text
              x="0"
              y="-6"
              textAnchor="middle"
              fill="#F8FAFC"
              fontSize="24"
              fontFamily="Inter, sans-serif"
              fontWeight="700"
            >
              Sirius
            </text>
            <text
              x="0"
              y="20"
              textAnchor="middle"
              fill="#7DD3FC"
              fontSize="19"
              fontFamily="ui-monospace, monospace"
            >
              ~9 light years
            </text>
          </g>

          {/* Polaris Label + Badge */}
          <g transform="translate(835, 575)">
            <rect
              x="-115"
              y="-36"
              width="230"
              height="68"
              rx="18"
              fill="rgba(15, 39, 68, 0.85)"
              stroke="#E8962E"
              strokeWidth="1.5"
            />
            <text
              x="0"
              y="-6"
              textAnchor="middle"
              fill="#F8FAFC"
              fontSize="24"
              fontFamily="Inter, sans-serif"
              fontWeight="700"
            >
              Polaris
            </text>
            <text
              x="0"
              y="20"
              textAnchor="middle"
              fill="#E8962E"
              fontSize="19"
              fontFamily="ui-monospace, monospace"
            >
              ~430 light years
            </text>
          </g>
        </svg>
      )}

      {/* SCENE 5: 3 Converging Orange Light Lines + "~1 nanosecond late" Badge */}
      {activeScene?.id === "delayed_hand" && (
        <>
          <svg
            width="1080"
            height="1920"
            viewBox="0 0 1080 1920"
            style={{ position: "absolute", inset: 0, opacity: fadeEnter }}
          >
            {/* Sun -> Eye */}
            <line
              x1="210"
              y1="420"
              x2="585"
              y2="785"
              stroke="#E8962E"
              strokeWidth="2.5"
              opacity="0.85"
            />
            <circle cx="210" cy="420" r="14" fill="#E8962E" />
            <text
              x="210"
              y="392"
              textAnchor="middle"
              fill="#5A5552"
              fontSize="20"
              fontFamily="Inter, sans-serif"
              fontWeight="600"
            >
              sun
            </text>

            {/* Star -> Eye */}
            <line
              x1="870"
              y1="420"
              x2="585"
              y2="785"
              stroke="#E8962E"
              strokeWidth="2.5"
              opacity="0.85"
            />
            <circle cx="870" cy="420" r="10" fill="#FFFDF9" stroke="#E8962E" strokeWidth="3" />
            <text
              x="870"
              y="392"
              textAnchor="middle"
              fill="#5A5552"
              fontSize="20"
              fontFamily="Inter, sans-serif"
              fontWeight="600"
            >
              star
            </text>

            {/* Hand -> Eye (dashed) */}
            <line
              x1="440"
              y1="1080"
              x2="585"
              y2="785"
              stroke="#E8962E"
              strokeWidth="3"
              strokeDasharray="8 8"
            />
            <circle cx="585" cy="785" r="7" fill="#E8962E" />
          </svg>

          <div
            style={{
              position: "absolute",
              top: 1090,
              right: 95,
              padding: "10px 22px",
              borderRadius: 999,
              backgroundColor: "#FFFDF9",
              boxShadow: "0 16px 36px rgba(61, 56, 53, 0.14)",
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              fontSize: 22,
              fontWeight: 700,
              color: accentColor,
              opacity: fadeEnter,
            }}
          >
            ~1 nanosecond late
          </div>
        </>
      )}

      {/* SCENE 6: Closing Reflective Text + Channel Handle */}
      {activeScene?.id === "closing" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "0 90px",
            textAlign: "center",
            gap: 28,
            opacity: closingTextOpacity,
            transform: `translateY(${(1 - closingTextOpacity) * 24}px)`,
          }}
        >
          <div
            style={{
              fontFamily:
                "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
              fontWeight: 800,
              fontSize: 64,
              lineHeight: 1.15,
              color: "#3D3835",
            }}
          >
            <span>you always see the </span>
            <span
              style={{
                fontFamily: "Georgia, 'Times New Roman', serif",
                fontStyle: "italic",
                fontWeight: 500,
                color: accentColor,
              }}
            >
              past
            </span>
          </div>
          <div
            style={{
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              fontSize: 24,
              letterSpacing: "0.14em",
              color: "#6B6460",
            }}
          >
            @PlainSight
          </div>
        </div>
      )}

      {/* Word-by-Word Synced Captions (Lower Safe Zone, hidden on final text card) */}
      {activeChunk && closingTextOpacity < 0.3 && (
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
                nightProgress > 0.5
                  ? "rgba(15, 39, 68, 0.78)"
                  : "rgba(255, 253, 249, 0.85)",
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
        </div>
      )}
    </AbsoluteFill>
  );
};
