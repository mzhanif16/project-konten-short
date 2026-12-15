import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { THEME } from "../theme";

export const Scene6Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const eyeOpen = spring({
    frame,
    fps,
    config: THEME.motion.springConfig,
  });

  // Smooth fade-out ending at frame 120
  const fadeOut = interpolate(frame, [90, 120], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: THEME.colors.navyBg,
        justifyContent: "center",
        alignItems: "center",
        opacity: fadeOut,
      }}
    >
      <div
        style={{
          fontFamily: THEME.fonts.mono,
          fontWeight: 700,
          fontSize: 42,
          letterSpacing: "0.14em",
          color: THEME.colors.offWhite,
          opacity: eyeOpen,
        }}
      >
        @PlainSight
      </div>
    </AbsoluteFill>
  );
};
