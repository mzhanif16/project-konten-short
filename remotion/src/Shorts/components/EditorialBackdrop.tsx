import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

interface EditorialBackdropProps {
  isContrastScene: boolean;
  contrastProgress: number;
}

export const EditorialBackdrop: React.FC<EditorialBackdropProps> = ({
  contrastProgress,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // Gentle parallax drift for ribbons and DoF foreground framing
  const ribbonShiftX = Math.sin(t * 0.45) * 36;
  const ribbonShiftY = Math.cos(t * 0.35) * 24;
  const dofDrift = Math.sin(t * 0.6) * 18;

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      {/* Warm Peach / Blush / Cream Editorial Gradient */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 52% 38%, #FAF3EE 0%, #F7D9C8 46%, #F3C4A8 100%)",
        }}
      />

      {/* Contrast Beat: Deep Moody Navy-to-Dark-Teal Gradient */}
      <AbsoluteFill
        style={{
          opacity: contrastProgress,
          background:
            "radial-gradient(circle at 50% 45%, #17456B 0%, #0E2A42 52%, #0A1922 100%)",
        }}
      />

      {/* Subtle Radial-Faded Square Graph Grid */}
      <AbsoluteFill
        style={{
          opacity: interpolate(contrastProgress, [0, 1], [0.38, 0.18]),
          backgroundImage: `
            linear-gradient(to right, ${contrastProgress > 0.5 ? "rgba(148,163,184,0.16)" : "rgba(90,85,82,0.12)"} 1px, transparent 1px),
            linear-gradient(to bottom, ${contrastProgress > 0.5 ? "rgba(148,163,184,0.16)" : "rgba(90,85,82,0.12)"} 1px, transparent 1px)
          `,
          backgroundSize: "54px 54px",
          maskImage:
            "radial-gradient(circle at 50% 50%, rgba(0,0,0,1) 25%, rgba(0,0,0,0) 78%)",
          WebkitMaskImage:
            "radial-gradient(circle at 50% 50%, rgba(0,0,0,1) 25%, rgba(0,0,0,0) 78%)",
        }}
      />

      {/* Sweeping Curved Apricot/Peach Ribbons (Warm Scenes) */}
      <svg
        width="1080"
        height="1920"
        viewBox="0 0 1080 1920"
        style={{
          position: "absolute",
          inset: 0,
          opacity: 1 - contrastProgress,
          transform: `translate(${ribbonShiftX}px, ${ribbonShiftY}px)`,
        }}
      >
        <path
          d="M -120 520 Q 480 280 1200 760"
          fill="none"
          stroke="rgba(235, 168, 122, 0.34)"
          strokeWidth="120"
          strokeLinecap="round"
        />
        <path
          d="M -160 1320 Q 520 1020 1220 1440"
          fill="none"
          stroke="rgba(224, 145, 50, 0.14)"
          strokeWidth="170"
          strokeLinecap="round"
        />
      </svg>

      {/* Winding Perspective Curve (Contrast Scene) */}
      <svg
        width="1080"
        height="1920"
        viewBox="0 0 1080 1920"
        style={{
          position: "absolute",
          inset: 0,
          opacity: contrastProgress * 0.45,
        }}
      >
        <path
          d="M 540 1940 C 320 1480, 820 1120, 540 760"
          fill="none"
          stroke="#2E6F9E"
          strokeWidth="80"
          strokeLinecap="round"
        />
      </svg>

      {/* Shallow DoF Blurred Foreground Corner Framing (Parallax) */}
      <div
        style={{
          position: "absolute",
          top: 120,
          left: -70,
          width: 210,
          height: 210,
          borderRadius: "42% 58% 65% 35%",
          background:
            contrastProgress > 0.5
              ? "rgba(56, 189, 248, 0.16)"
              : "rgba(217, 138, 43, 0.24)",
          filter: "blur(24px)",
          transform: `translate(${dofDrift}px, ${-dofDrift * 0.6}px) rotate(${t * 6}deg)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: 160,
          right: -60,
          width: 250,
          height: 250,
          borderRadius: "58% 42% 38% 62%",
          background:
            contrastProgress > 0.5
              ? "rgba(224, 145, 50, 0.18)"
              : "rgba(134, 163, 126, 0.25)",
          filter: "blur(28px)",
          transform: `translate(${-dofDrift}px, ${dofDrift * 0.7}px) rotate(${-t * 5}deg)`,
        }}
      />
    </AbsoluteFill>
  );
};
