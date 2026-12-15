import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { CaptionPhrase } from "../data/blind40MinCaptions";
import { THEME } from "../theme";

interface CaptionsProps {
  phrases: CaptionPhrase[];
}

export const Captions: React.FC<CaptionsProps> = ({ phrases }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const active = phrases.find(
    (p) => frame >= p.startFrame && frame <= p.endFrame,
  );

  if (!active) {
    return null;
  }

  const enter = spring({
    frame: Math.max(0, frame - active.startFrame),
    fps,
    config: THEME.motion.snappySpring,
  });

  const isDark = Boolean(active.darkTheme);
  const baseColor = isDark ? THEME.colors.offWhite : THEME.colors.inkDark;
  const pillBg = isDark
    ? "rgba(11, 19, 43, 0.84)"
    : "rgba(250, 248, 245, 0.9)";
  const borderCol = isDark
    ? "rgba(250, 248, 245, 0.14)"
    : "rgba(24, 24, 27, 0.08)";

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          bottom: 320,
          left: 90,
          right: 130,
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
            padding: "16px 30px",
            borderRadius: 24,
            backgroundColor: pillBg,
            border: `1.5px solid ${borderCol}`,
            boxShadow: isDark
              ? "0 18px 42px rgba(0, 0, 0, 0.45)"
              : "0 18px 42px rgba(24, 24, 27, 0.12)",
            transform: `translateY(${interpolate(enter, [0, 1], [16, 0])}px) scale(${interpolate(enter, [0, 1], [0.94, 1])})`,
            opacity: enter,
          }}
        >
          {active.words.map((w, idx) => {
            const isSpoken = frame >= w.startFrame && frame <= w.endFrame + 3;
            return (
              <span
                key={`${w.word}-${idx}`}
                style={{
                  fontFamily: THEME.fonts.sans,
                  fontWeight: isSpoken ? 800 : 600,
                  fontSize: 40,
                  lineHeight: 1.2,
                  color: isSpoken ? THEME.colors.accentOrange : baseColor,
                  transform: isSpoken ? "scale(1.06)" : "scale(1)",
                }}
              >
                {w.word}
              </span>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
