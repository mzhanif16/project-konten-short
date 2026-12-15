import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { THEME } from "../theme";

export const Scene4Escalation: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Phase 1: Frames 0..420 (Timeline Retroactive Paste)
  const timelineOpacity = interpolate(frame, [0, 20, 390, 425], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Arc backward paste (frames 210..330)
  const pasteProgress = interpolate(frame, [210, 325], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: THEME.motion.smoothEasing,
  });
  const pasteX = interpolate(pasteProgress, [0, 1], [190, 0]);
  const pasteY = -Math.sin(pasteProgress * Math.PI) * 165;
  const pasteScale = 1 + Math.sin(pasteProgress * Math.PI) * 0.12;
  const isSealed = pasteProgress >= 0.96;

  // Phase 2: Frames 400..840 (Chronostasis Frozen Clock)
  const clockOpacity = interpolate(frame, [395, 430], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Chronostasis tick choreography:
  // 420..450: normal tick 0 -> 6 deg
  // 450..540: FROZEN for 90 frames (1.5s) at 6 deg!
  // 540..840: resumes normal 60-frame (1s) ticks (6 -> 12 -> 18 -> 24 -> 30 deg)
  let secondAngle = 0;
  if (frame >= 420 && frame < 450) {
    const p = spring({
      frame: frame - 420,
      fps,
      config: THEME.motion.snappySpring,
    });
    secondAngle = p * 6;
  } else if (frame >= 450 && frame < 540) {
    secondAngle = 6;
  } else if (frame >= 540) {
    const elapsedAfter = frame - 540;
    const tickIndex = Math.floor(elapsedAfter / 60);
    const tickLocal = elapsedAfter % 60;
    const stepSpring = spring({
      frame: tickLocal,
      fps,
      config: THEME.motion.snappySpring,
    });
    secondAngle = 6 + tickIndex * 6 + stepSpring * 6;
  }

  const isFrozen = frame >= 450 && frame < 540;
  const freezePulse = isFrozen
    ? 0.5 + Math.sin((frame - 450) * 0.25) * 0.5
    : 0;
  const freezeBadgeOpacity = interpolate(
    frame,
    [455, 475, 530, 550],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.navyBg }}>
      {/* PHASE 1: Video-Editor Style Timeline */}
      {timelineOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            opacity: timelineOpacity,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <svg width="1000" height="520" viewBox="0 0 1000 520">
            {/* Curved Backward Paste Arrow */}
            {pasteProgress > 0.02 && !isSealed && (
              <path
                d="M 690 210 Q 595 75 500 210"
                fill="none"
                stroke={THEME.colors.accentOrange}
                strokeWidth="4"
                strokeDasharray="10 10"
              />
            )}

            {/* Left Frame Blocks */}
            {[120, 310].map((x, idx) => (
              <rect
                key={idx}
                x={x}
                y="230"
                width="165"
                height="120"
                rx="16"
                fill="rgba(250, 248, 245, 0.16)"
                stroke={THEME.colors.offWhite}
                strokeWidth="3"
              />
            ))}

            {/* Center BLIND GAP (50ms) Slot */}
            <rect
              x="500"
              y="230"
              width="165"
              height="120"
              rx="16"
              fill={isSealed ? THEME.colors.accentOrange : "rgba(0, 0, 0, 0.55)"}
              stroke={THEME.colors.accentOrange}
              strokeWidth="3"
              strokeDasharray={isSealed ? "0" : "10 8"}
            />
            {!isSealed && (
              <text
                x="582"
                y="296"
                textAnchor="middle"
                fill={THEME.colors.accentOrange}
                fontSize="20"
                fontFamily={THEME.fonts.mono}
                fontWeight="700"
              >
                BLIND GAP
              </text>
            )}
            <text
              x="582"
              y="388"
              textAnchor="middle"
              fill={THEME.colors.mutedSlate}
              fontSize="22"
              fontFamily={THEME.fonts.mono}
            >
              50ms
            </text>

            {/* Right AFTER LANDING Source Block */}
            <rect
              x="690"
              y="230"
              width="165"
              height="120"
              rx="16"
              fill={THEME.colors.accentOrange}
              stroke={THEME.colors.offWhite}
              strokeWidth="3"
            />
            <text
              x="772"
              y="296"
              textAnchor="middle"
              fill={THEME.colors.offWhite}
              fontSize="18"
              fontFamily={THEME.fonts.mono}
              fontWeight="700"
            >
              AFTER LANDING
            </text>

            {/* Duplicated Arcing Block */}
            {pasteProgress > 0.01 && !isSealed && (
              <g
                transform={`translate(${500 + pasteX}, ${230 + pasteY}) scale(${pasteScale})`}
              >
                <rect
                  x="0"
                  y="0"
                  width="165"
                  height="120"
                  rx="16"
                  fill={THEME.colors.accentOrange}
                  stroke={THEME.colors.offWhite}
                  strokeWidth="4"
                />
              </g>
            )}
          </svg>
        </AbsoluteFill>
      )}

      {/* PHASE 2: Minimalist Analog Wall Clock (Chronostasis) */}
      {clockOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            opacity: clockOpacity,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <svg width="640" height="640" viewBox="0 0 640 640">
            {/* Subtle Ripple during Freeze */}
            {isFrozen && (
              <circle
                cx="320"
                cy="320"
                r={240 + freezePulse * 35}
                fill="none"
                stroke={THEME.colors.accentOrange}
                strokeWidth="4"
                opacity={0.55 * (1 - freezePulse)}
              />
            )}

            {/* Outer Clock Ring */}
            <circle
              cx="320"
              cy="320"
              r="230"
              fill="rgba(250, 248, 245, 0.04)"
              stroke={THEME.colors.offWhite}
              strokeWidth="6"
            />

            {/* 12 Hour Tick Marks */}
            {Array.from({ length: 12 }, (_, i) => {
              const angle = i * 30;
              return (
                <line
                  key={i}
                  x1="320"
                  y1="108"
                  x2="320"
                  y2="128"
                  stroke={THEME.colors.offWhite}
                  strokeWidth={i % 3 === 0 ? "6" : "3"}
                  strokeLinecap="round"
                  transform={`rotate(${angle} 320 320)`}
                />
              );
            })}

            {/* Hour & Minute Hands */}
            <line
              x1="320"
              y1="320"
              x2="320"
              y2="215"
              stroke={THEME.colors.mutedSlate}
              strokeWidth="8"
              strokeLinecap="round"
              transform="rotate(-55 320 320)"
            />
            <line
              x1="320"
              y1="320"
              x2="320"
              y2="165"
              stroke={THEME.colors.offWhite}
              strokeWidth="6"
              strokeLinecap="round"
              transform="rotate(42 320 320)"
            />

            {/* Bold AccentOrange Second Hand */}
            <line
              x1="320"
              y1="350"
              x2="320"
              y2="132"
              stroke={THEME.colors.accentOrange}
              strokeWidth="6"
              strokeLinecap="round"
              transform={`rotate(${secondAngle} 320 320)`}
            />
            <circle cx="320" cy="320" r="12" fill={THEME.colors.accentOrange} />
          </svg>

          {/* PERCEIVED: ~1.4s Freeze Pulse Badge */}
          {freezeBadgeOpacity > 0.01 && (
            <div
              style={{
                marginTop: 20,
                opacity: freezeBadgeOpacity,
                padding: "12px 30px",
                borderRadius: 999,
                backgroundColor: "rgba(232, 106, 51, 0.14)",
                border: `2px solid ${THEME.colors.accentOrange}`,
                fontFamily: THEME.fonts.mono,
                fontWeight: 700,
                fontSize: 28,
                color: THEME.colors.accentOrange,
                letterSpacing: "0.08em",
              }}
            >
              PERCEIVED: ~1.4s
            </div>
          )}
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
