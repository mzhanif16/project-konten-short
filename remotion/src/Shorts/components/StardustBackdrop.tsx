import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

interface StardustBackdropProps {
  spaceProgress: number; // 0 = warm peach, 1 = deep space blue
  supernovaFlash: number; // 0..1 white-orange flash overlay
}

export const StardustBackdrop: React.FC<StardustBackdropProps> = ({
  spaceProgress,
  supernovaFlash,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const driftX = Math.sin(t * 0.45) * 24;
  const driftY = Math.cos(t * 0.35) * 18;

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      {/* Warm Peach Gradient */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 50% 40%, #FBD9C4 0%, #F9C8AC 52%, #F7B79A 100%)",
        }}
      />

      {/* Deep Space Gradient */}
      <AbsoluteFill
        style={{
          opacity: spaceProgress,
          background:
            "radial-gradient(circle at 50% 42%, #183659 0%, #0F233D 54%, #081221 100%)",
        }}
      />

      {/* Subtle Radial Grid */}
      <AbsoluteFill
        style={{
          opacity: interpolate(spaceProgress, [0, 1], [0.26, 0.14]),
          backgroundImage: `
            linear-gradient(to right, ${spaceProgress > 0.5 ? "rgba(248,250,252,0.14)" : "rgba(90,85,82,0.1)"} 1px, transparent 1px),
            linear-gradient(to bottom, ${spaceProgress > 0.5 ? "rgba(248,250,252,0.14)" : "rgba(90,85,82,0.1)"} 1px, transparent 1px)
          `,
          backgroundSize: "54px 54px",
          maskImage:
            "radial-gradient(circle at 50% 50%, rgba(0,0,0,1) 24%, rgba(0,0,0,0) 76%)",
          WebkitMaskImage:
            "radial-gradient(circle at 50% 50%, rgba(0,0,0,1) 24%, rgba(0,0,0,0) 76%)",
        }}
      />

      {/* Soft Orange Bokeh on Peach Scenes */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: 1 - spaceProgress,
          transform: `translate(${driftX}px, ${driftY}px)`,
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 260,
            left: 110,
            width: 240,
            height: 240,
            borderRadius: "50%",
            background: "rgba(232, 93, 42, 0.16)",
            filter: "blur(40px)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: 340,
            right: 90,
            width: 280,
            height: 280,
            borderRadius: "50%",
            background: "rgba(247, 179, 43, 0.22)",
            filter: "blur(45px)",
          }}
        />
      </div>

      {/* Full-Screen Supernova / Big Bang Hot Cream-White Flash */}
      {supernovaFlash > 0.01 && (
        <AbsoluteFill
          style={{
            opacity: Math.min(1, supernovaFlash * 1.15),
            background:
              "radial-gradient(circle at 50% 48%, #FFFFFF 0%, #FFF6E0 62%, #F7B32B 100%)",
          }}
        />
      )}
    </AbsoluteFill>
  );
};
