import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

interface SunBackdropProps {
  nightProgress: number; // 0 = day peach (#FBD9C4 -> #F7B79A), 1 = night blue (#0F2744 -> #1B4B7A)
  closingPlainProgress: number; // 0 -> 1 fades decorative shapes for clean closing
}

export const SunBackdrop: React.FC<SunBackdropProps> = ({
  nightProgress,
  closingPlainProgress,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const driftX = Math.sin(t * 0.4) * 28;
  const driftY = Math.cos(t * 0.32) * 20;
  const decorOpacity = (1 - nightProgress) * (1 - closingPlainProgress);

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      {/* Warm Day Peach Gradient (#FBD9C4 -> #F7B79A) */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 50% 36%, #FBD9C4 0%, #F9C8AC 52%, #F7B79A 100%)",
        }}
      />

      {/* Deep Night Sky Gradient (#0F2744 -> #1B4B7A) */}
      <AbsoluteFill
        style={{
          opacity: nightProgress,
          background:
            "radial-gradient(circle at 50% 35%, #1B4B7A 0%, #133459 50%, #0F2744 100%)",
        }}
      />

      {/* Subtle Radial Grid */}
      <AbsoluteFill
        style={{
          opacity: interpolate(nightProgress, [0, 1], [0.28, 0.14]) * (1 - closingPlainProgress),
          backgroundImage: `
            linear-gradient(to right, ${nightProgress > 0.5 ? "rgba(248,250,252,0.14)" : "rgba(90,85,82,0.1)"} 1px, transparent 1px),
            linear-gradient(to bottom, ${nightProgress > 0.5 ? "rgba(248,250,252,0.14)" : "rgba(90,85,82,0.1)"} 1px, transparent 1px)
          `,
          backgroundSize: "54px 54px",
          maskImage:
            "radial-gradient(circle at 50% 50%, rgba(0,0,0,1) 24%, rgba(0,0,0,0) 76%)",
          WebkitMaskImage:
            "radial-gradient(circle at 50% 50%, rgba(0,0,0,1) 24%, rgba(0,0,0,0) 76%)",
        }}
      />

      {/* Soft Curved Peach Ribbons */}
      <svg
        width="1080"
        height="1920"
        viewBox="0 0 1080 1920"
        style={{
          position: "absolute",
          inset: 0,
          opacity: decorOpacity,
          transform: `translate(${driftX}px, ${driftY}px)`,
        }}
      >
        <path
          d="M -140 500 Q 480 260 1220 740"
          fill="none"
          stroke="rgba(232, 150, 46, 0.16)"
          strokeWidth="120"
          strokeLinecap="round"
        />
        <path
          d="M -160 1340 Q 540 1060 1240 1440"
          fill="none"
          stroke="rgba(255, 250, 245, 0.28)"
          strokeWidth="150"
          strokeLinecap="round"
        />
      </svg>
    </AbsoluteFill>
  );
};
