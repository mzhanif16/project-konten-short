import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { THEME } from "../theme";

export const Scene5Payoff: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Phase 1: Frames 0..260 (41.0s..45.3s) - Raining 50ms blocks filling 40 MIN / DAY bar
  const barPhaseOpacity = interpolate(frame, [0, 15, 240, 268], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const fillProgress = interpolate(frame, [10, 210], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: THEME.motion.smoothEasing,
  });
  const minsVal = Math.round(fillProgress * 40);

  // Phase 2: Frames 260..540 (45.3s..50.0s) - Director's Cut Punchline
  const punchOpacity = interpolate(frame, [260, 290], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const liveSpring = spring({
    frame: Math.max(0, frame - 315),
    fps,
    config: THEME.motion.springConfig,
  });
  const filmFrameOpacity = interpolate(frame, [355, 395], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 50% 45%, #162247 0%, ${THEME.colors.navyBg} 70%)`,
      }}
    >
      {/* Subtle Warm Rim Glow */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 50% 50%, rgba(232, 106, 51, 0.14) 0%, rgba(11, 19, 43, 0) 62%)",
        }}
      />

      {/* PHASE 1: Stacking 50ms Blocks -> 40 MIN / DAY */}
      {barPhaseOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            opacity: barPhaseOpacity,
            justifyContent: "center",
            alignItems: "center",
            gap: 32,
          }}
        >
          <div
            style={{
              width: 140,
              height: 540,
              borderRadius: 24,
              border: `3px solid ${THEME.colors.offWhite}`,
              padding: 10,
              display: "flex",
              flexDirection: "column",
              justifyContent: "flex-end",
              gap: 6,
              overflow: "hidden",
              backgroundColor: "rgba(250, 248, 245, 0.05)",
            }}
          >
            {Array.from({ length: 16 }, (_, idx) => {
              const threshold = idx / 16;
              const isFilled = fillProgress >= threshold;
              return (
                <div
                  key={idx}
                  style={{
                    width: "100%",
                    height: 24,
                    borderRadius: 6,
                    backgroundColor: isFilled
                      ? THEME.colors.accentOrange
                      : "rgba(100, 116, 139, 0.18)",
                    opacity: isFilled ? 1 : 0.4,
                  }}
                />
              );
            })}
          </div>

          <div
            style={{
              fontFamily: THEME.fonts.mono,
              fontWeight: 800,
              fontSize: 54,
              color: THEME.colors.offWhite,
              letterSpacing: "0.04em",
            }}
          >
            <span style={{ color: THEME.colors.accentOrange }}>
              {String(minsVal).padStart(2, "0")} MIN
            </span>{" "}
            / DAY
          </div>
        </AbsoluteFill>
      )}

      {/* PHASE 2: "You aren't watching reality live." + Film Border */}
      {punchOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            opacity: punchOpacity,
            justifyContent: "center",
            alignItems: "center",
            padding: "0 90px",
            textAlign: "center",
          }}
        >
          <div
            style={{
              fontFamily: THEME.fonts.sans,
              fontWeight: 800,
              fontSize: 64,
              lineHeight: 1.18,
              letterSpacing: "-0.025em",
              color: THEME.colors.offWhite,
            }}
          >
            You aren&apos;t watching reality
          </div>
          <div
            style={{
              marginTop: 10,
              fontFamily: THEME.fonts.serifItalic,
              fontStyle: "italic",
              fontWeight: 600,
              fontSize: 96,
              color: THEME.colors.accentOrange,
              transform: `scale(${interpolate(liveSpring, [0, 1], [0.7, 1])})`,
              opacity: liveSpring,
              textShadow: "0 0 36px rgba(232, 106, 51, 0.55)",
            }}
          >
            live.
          </div>

          {/* Subtle Film-Frame Border + DIRECTOR'S CUT Indicator */}
          {filmFrameOpacity > 0.01 && (
            <div
              style={{
                position: "absolute",
                inset: 52,
                borderRadius: 16,
                border: `2px solid rgba(250, 248, 245, 0.28)`,
                opacity: filmFrameOpacity,
                pointerEvents: "none",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: 26,
                  left: 32,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  fontFamily: THEME.fonts.mono,
                  fontSize: 20,
                  fontWeight: 700,
                  letterSpacing: "0.14em",
                  color: THEME.colors.accentOrange,
                }}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    backgroundColor: THEME.colors.accentOrange,
                  }}
                />
                <span>DIRECTOR&apos;S CUT</span>
              </div>
            </div>
          )}
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
