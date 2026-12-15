import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { THEME } from "../theme";

export const Scene1Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Eye opens smoothly at frame 0 with 60 FPS spring bounce
  const openSpring = spring({
    frame,
    fps,
    config: THEME.motion.springConfig,
  });

  // Title fade-up
  const titleSpring = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: THEME.motion.springConfig,
  });

  // At frame 90 (1.5s), circular progress ring fills clockwise & counter ticks 00 -> 40 MIN
  const ringProgress = interpolate(frame, [90, 175], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: THEME.motion.smoothEasing,
  });
  const counterVal = Math.round(ringProgress * 40);
  const ringOpacity = interpolate(frame, [85, 100], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // At frame 180 (3.0s), eyelid snaps shut for 12 frames (180..192), then opens
  const blinkShut =
    frame >= 180 && frame <= 192
      ? interpolate(frame, [180, 183, 189, 192], [0, 1, 1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  const ringRadius = 215;
  const ringCirc = 2 * Math.PI * ringRadius;
  const eyeScaleY = interpolate(openSpring, [0, 1], [0.05, 1]) * (1 - blinkShut * 0.96);

  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.peachBg }}>
      {/* Top Headline */}
      <div
        style={{
          position: "absolute",
          top: 290,
          left: 80,
          right: 80,
          textAlign: "center",
          opacity: titleSpring,
          transform: `translateY(${interpolate(titleSpring, [0, 1], [32, 0])}px)`,
        }}
      >
        <div
          style={{
            fontFamily: THEME.fonts.sans,
            fontWeight: 800,
            fontSize: 64,
            lineHeight: 1.12,
            letterSpacing: "-0.03em",
            color: THEME.colors.inkDark,
          }}
        >
          You go completely
        </div>
        <div
          style={{
            fontFamily: THEME.fonts.sans,
            fontWeight: 800,
            fontSize: 64,
            lineHeight: 1.15,
            letterSpacing: "-0.03em",
            color: THEME.colors.inkDark,
          }}
        >
          <span
            style={{
              fontFamily: THEME.fonts.serifItalic,
              fontStyle: "italic",
              fontWeight: 600,
              color: THEME.colors.accentOrange,
            }}
          >
            blind
          </span>{" "}
          for 40 minutes
        </div>
      </div>

      {/* Centerpiece Geometric Eye + Circular Progress Ring */}
      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: "center",
          paddingTop: 60,
        }}
      >
        <svg width="560" height="560" viewBox="0 0 560 560">
          {/* Progress Ring */}
          <g opacity={ringOpacity} transform="rotate(-90 280 280)">
            <circle
              cx="280"
              cy="280"
              r={ringRadius}
              fill="none"
              stroke="rgba(100, 116, 139, 0.2)"
              strokeWidth="10"
            />
            <circle
              cx="280"
              cy="280"
              r={ringRadius}
              fill="none"
              stroke={THEME.colors.accentOrange}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={ringCirc}
              strokeDashoffset={ringCirc * (1 - ringProgress)}
            />
          </g>

          {/* Minimalist Geometric Eye */}
          <g
            transform={`translate(280, 280) scale(${interpolate(openSpring, [0, 1], [0.75, 1])}, ${eyeScaleY}) translate(-280, -280)`}
          >
            <path
              d="M 110 280 Q 280 155 450 280 Q 280 405 110 280 Z"
              fill={THEME.colors.offWhite}
              stroke={THEME.colors.inkDark}
              strokeWidth="9"
              strokeLinejoin="round"
            />
            <circle
              cx="280"
              cy="280"
              r="58"
              fill={THEME.colors.accentOrange}
              stroke={THEME.colors.inkDark}
              strokeWidth="6"
            />
            <circle cx="280" cy="280" r="25" fill={THEME.colors.inkDark} />
            <circle cx="298" cy="262" r="9" fill={THEME.colors.offWhite} />
          </g>
        </svg>

        {/* 00 -> 40 MIN Counter Badge */}
        <div
          style={{
            marginTop: -24,
            opacity: ringOpacity,
            padding: "12px 34px",
            borderRadius: 999,
            backgroundColor: THEME.colors.offWhite,
            border: `2px solid ${THEME.colors.inkDark}`,
            boxShadow: "0 16px 36px rgba(24, 24, 27, 0.12)",
            fontFamily: THEME.fonts.mono,
            fontWeight: 800,
            fontSize: 38,
            color: THEME.colors.accentOrange,
            letterSpacing: "0.06em",
          }}
        >
          {String(counterVal).padStart(2, "0")} MIN
        </div>
      </AbsoluteFill>

      {/* Sudden 12-frame Blind Gap Dark Mask */}
      {blinkShut > 0.01 && (
        <AbsoluteFill
          style={{
            backgroundColor: THEME.colors.navyBg,
            opacity: blinkShut * 0.94,
          }}
        />
      )}
    </AbsoluteFill>
  );
};
