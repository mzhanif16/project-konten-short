import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { THEME } from "../theme";

export const Scene2Setup: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Frames 0..210 (4.5s..8.0s): Target dot zips left -> right
  const dotX = interpolate(frame, [25, 195], [140, 940], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: THEME.motion.smoothEasing,
  });

  // Pupils snap with 60 FPS spring physics toward dotX
  const pupilSpring = spring({
    frame: Math.max(0, frame - 25),
    fps,
    config: { damping: 16, stiffness: 140, mass: 0.8 },
  });
  const pupilOffset = interpolate(pupilSpring, [0, 1], [-28, 28]);

  // Frames 210..570 (8.0s..14.0s): Viewfinder zooms into focus & pans across horizon
  const panProgress = interpolate(frame, [210, 560], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: THEME.motion.smoothEasing,
  });
  const viewfinderScale = interpolate(frame, [205, 255], [0.92, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: THEME.motion.smoothEasing,
  });
  const sceneObjectsX = interpolate(panProgress, [0, 1], [260, -280]);
  const recBlink = Math.floor(frame / 20) % 2 === 0 ? 1 : 0.35;

  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.peachBg }}>
      {/* Top Half: Minimalist Camera Viewfinder */}
      <div
        style={{
          position: "absolute",
          top: 280,
          left: 90,
          right: 90,
          height: 540,
          transform: `scale(${viewfinderScale})`,
          overflow: "hidden",
          borderRadius: 24,
          backgroundColor: "rgba(250, 248, 245, 0.55)",
          border: `2px solid rgba(100, 116, 139, 0.25)`,
        }}
      >
        {/* Viewfinder 4 Corner Brackets */}
        {[
          { top: 24, left: 24, bt: true, bl: true },
          { top: 24, right: 24, bt: true, br: true },
          { bottom: 24, left: 24, bb: true, bl: true },
          { bottom: 24, right: 24, bb: true, br: true },
        ].map((c, idx) => (
          <div
            key={idx}
            style={{
              position: "absolute",
              top: c.top,
              bottom: c.bottom,
              left: c.left,
              right: c.right,
              width: 34,
              height: 34,
              borderTop: c.bt ? `4px solid ${THEME.colors.inkDark}` : "none",
              borderBottom: c.bb ? `4px solid ${THEME.colors.inkDark}` : "none",
              borderLeft: c.bl ? `4px solid ${THEME.colors.inkDark}` : "none",
              borderRight: c.br ? `4px solid ${THEME.colors.inkDark}` : "none",
            }}
          />
        ))}

        {/* REC Dot */}
        <div
          style={{
            position: "absolute",
            top: 32,
            right: 76,
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontFamily: THEME.fonts.mono,
            fontWeight: 700,
            fontSize: 20,
            color: THEME.colors.inkDark,
          }}
        >
          <div
            style={{
              width: 14,
              height: 14,
              borderRadius: "50%",
              backgroundColor: THEME.colors.accentOrange,
              opacity: recBlink,
            }}
          />
          <span>REC</span>
        </div>

        {/* Panning Horizon & Minimalist Objects (Lamp, Plant, Coffee Mug) */}
        <svg
          width="900"
          height="540"
          viewBox="0 0 900 540"
          style={{ position: "absolute", inset: 0 }}
        >
          <line
            x1="60"
            y1="400"
            x2="840"
            y2="400"
            stroke={THEME.colors.mutedSlate}
            strokeWidth="3"
          />
          <g transform={`translate(${sceneObjectsX}, 0)`}>
            {/* Lamp */}
            <g transform="translate(170, 250)">
              <polygon
                points="20,40 80,40 95,90 5,90"
                fill={THEME.colors.accentOrange}
                stroke={THEME.colors.inkDark}
                strokeWidth="4"
              />
              <line
                x1="50"
                y1="90"
                x2="50"
                y2="150"
                stroke={THEME.colors.inkDark}
                strokeWidth="5"
              />
              <rect
                x="26"
                y="142"
                width="48"
                height="10"
                rx="4"
                fill={THEME.colors.inkDark}
              />
            </g>

            {/* Plant */}
            <g transform="translate(410, 265)">
              <polygon
                points="20,75 70,75 62,135 28,135"
                fill={THEME.colors.mutedSlate}
                stroke={THEME.colors.inkDark}
                strokeWidth="4"
              />
              <path
                d="M 45 75 Q 15 30 30 15 Q 50 35 45 75 Z"
                fill="#5B7B6B"
                stroke={THEME.colors.inkDark}
                strokeWidth="3"
              />
              <path
                d="M 45 75 Q 75 25 65 10 Q 45 30 45 75 Z"
                fill="#6E9B74"
                stroke={THEME.colors.inkDark}
                strokeWidth="3"
              />
            </g>

            {/* Coffee Mug */}
            <g transform="translate(650, 325)">
              <rect
                x="15"
                y="15"
                width="54"
                height="60"
                rx="8"
                fill={THEME.colors.offWhite}
                stroke={THEME.colors.inkDark}
                strokeWidth="4"
              />
              <path
                d="M 69 26 Q 88 26 88 45 Q 88 64 69 64"
                fill="none"
                stroke={THEME.colors.inkDark}
                strokeWidth="4"
              />
            </g>
          </g>
        </svg>
      </div>

      {/* Glowing Target Dot Zipping Left -> Right */}
      <div
        style={{
          position: "absolute",
          top: 900,
          left: dotX - 18,
          width: 36,
          height: 36,
          borderRadius: "50%",
          backgroundColor: THEME.colors.accentOrange,
          boxShadow: "0 0 24px rgba(232, 106, 51, 0.7)",
        }}
      />

      {/* Bottom Half: Two Minimalist Eyes Tracking Left-to-Right */}
      <div
        style={{
          position: "absolute",
          top: 1010,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          gap: 56,
        }}
      >
        {[0, 1].map((idx) => (
          <svg key={idx} width="220" height="140" viewBox="0 0 220 140">
            <path
              d="M 18 70 Q 110 8 202 70 Q 110 132 18 70 Z"
              fill={THEME.colors.offWhite}
              stroke={THEME.colors.inkDark}
              strokeWidth="6"
            />
            <circle
              cx={110 + pupilOffset}
              cy="70"
              r="30"
              fill={THEME.colors.accentOrange}
              stroke={THEME.colors.inkDark}
              strokeWidth="4"
            />
            <circle
              cx={110 + pupilOffset}
              cy="70"
              r="13"
              fill={THEME.colors.inkDark}
            />
          </svg>
        ))}
      </div>
    </AbsoluteFill>
  );
};
