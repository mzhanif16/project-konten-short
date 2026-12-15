import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { THEME } from "../theme";

export const Scene3Conflict: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Frames 0..300 (14.0s..19.0s): Violent horizontal smear on peachBg
  const blurAmount = interpolate(frame, [20, 120, 260], [0, 28, 22], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const whipX = Math.sin(frame * 0.45) * 180;
  const shakeEnv = interpolate(frame, [20, 80, 290], [0, 14, 10], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const shakeX = Math.sin(frame * 1.9) * shakeEnv;
  const shakeY = Math.cos(frame * 2.3) * shakeEnv;

  // Radial wipe into navyBg at frame 300 (19.0s)
  const wipeProgress = interpolate(frame, [295, 345], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: THEME.motion.smoothEasing,
  });

  // Frames 300..780: Neural signal line & cut at frame 600 (24.0s global)
  const isCut = frame >= 600;
  const cutSpring = spring({
    frame: Math.max(0, frame - 600),
    fps,
    config: THEME.motion.snappySpring,
  });

  // Brief dark flicker at cut moment (frames 600..612)
  const cutFlicker =
    frame >= 600 && frame <= 610
      ? interpolate(frame, [600, 604, 610], [0, 0.85, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  const packetProgress = ((frame - 300) % 45) / 45;

  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.peachBg }}>
      {/* PHASE 1 (Frames 0..330): Nauseating Motion-Blur Smear */}
      {wipeProgress < 0.99 && (
        <AbsoluteFill
          style={{
            transform: `translate(${shakeX}px, ${shakeY}px)`,
          }}
        >
          <svg
            width="1080"
            height="1920"
            viewBox="0 0 1080 1920"
            style={{ position: "absolute", inset: 0 }}
          >
            <defs>
              <filter id="horizontalSmear">
                <feGaussianBlur stdDeviation={`${blurAmount} 0`} />
              </filter>
            </defs>
            <g filter="url(#horizontalSmear)" transform={`translate(${whipX}, 0)`}>
              <line
                x1="120"
                y1="960"
                x2="960"
                y2="960"
                stroke={THEME.colors.mutedSlate}
                strokeWidth="6"
              />
              <rect
                x="220"
                y="760"
                width="140"
                height="200"
                rx="16"
                fill={THEME.colors.accentOrange}
              />
              <circle cx="540" cy="830" r="85" fill="#5B7B6B" />
              <rect
                x="720"
                y="820"
                width="110"
                height="140"
                rx="14"
                fill={THEME.colors.inkDark}
              />
            </g>
          </svg>
        </AbsoluteFill>
      )}

      {/* PHASE 2 (Frames 295..780): Radial Wipe into Deep Midnight Navy */}
      {wipeProgress > 0.01 && (
        <AbsoluteFill
          style={{
            backgroundColor: THEME.colors.navyBg,
            clipPath: `circle(${wipeProgress * 140}% at 50% 50%)`,
          }}
        >
          <svg width="1080" height="1920" viewBox="0 0 1080 1920">
            {/* Minimalist Eye Icon (Top) */}
            <g transform="translate(540, 460)">
              <path
                d="M -120 0 Q 0 -85 120 0 Q 0 85 -120 0 Z"
                fill="none"
                stroke={THEME.colors.offWhite}
                strokeWidth="6"
              />
              <circle
                cx="0"
                cy="0"
                r="34"
                fill={isCut ? THEME.colors.mutedSlate : THEME.colors.accentOrange}
              />
              <circle cx="0" cy="0" r="14" fill={THEME.colors.navyBg} />
            </g>

            {/* Neural Signal Line (Splits in half on cut) */}
            {!isCut ? (
              <>
                <line
                  x1="540"
                  y1="560"
                  x2="540"
                  y2="1120"
                  stroke={THEME.colors.mutedSlate}
                  strokeWidth="5"
                  strokeDasharray="12 12"
                />
                {/* Pulsing Data Packets */}
                {[0, 0.33, 0.66].map((offset, idx) => {
                  const p = (packetProgress + offset) % 1;
                  const py = interpolate(p, [0, 1], [570, 1110]);
                  return (
                    <circle
                      key={idx}
                      cx="540"
                      cy={py}
                      r="12"
                      fill={THEME.colors.accentOrange}
                    />
                  );
                })}
              </>
            ) : (
              <>
                {/* Snapped Top & Bottom Halves */}
                <line
                  x1="540"
                  y1="560"
                  x2="540"
                  y2={810 - cutSpring * 45}
                  stroke={THEME.colors.mutedSlate}
                  strokeWidth="5"
                />
                <line
                  x1="540"
                  y1={870 + cutSpring * 45}
                  x2="540"
                  y2="1120"
                  stroke={THEME.colors.mutedSlate}
                  strokeWidth="5"
                />
                {/* Snap/Switch Indicator */}
                <line
                  x1="470"
                  y1="840"
                  x2="610"
                  y2="840"
                  stroke={THEME.colors.accentOrange}
                  strokeWidth="6"
                  strokeLinecap="round"
                />
              </>
            )}

            {/* Stylized Brain Silhouette (Bottom) */}
            <g transform="translate(540, 1210)">
              <path
                d="M -95 10 C -115 -40, -65 -85, -15 -75 C 0 -95, 45 -90, 60 -65 C 110 -60, 120 0, 85 35 C 95 75, 40 95, 0 75 C -45 95, -105 65, -95 10 Z"
                fill="none"
                stroke={
                  isCut ? THEME.colors.mutedSlate : THEME.colors.offWhite
                }
                strokeWidth="6"
              />
            </g>
          </svg>

          {/* SIGNAL: OFF — SACCADIC MASKING Badge */}
          {isCut && (
            <div
              style={{
                position: "absolute",
                top: 805,
                left: 0,
                right: 0,
                display: "flex",
                justifyContent: "center",
                transform: `scale(${interpolate(cutSpring, [0, 1], [0.8, 1])})`,
                opacity: cutSpring,
              }}
            >
              <div
                style={{
                  padding: "14px 32px",
                  borderRadius: 999,
                  backgroundColor: THEME.colors.navyBg,
                  border: `2px solid ${THEME.colors.accentOrange}`,
                  fontFamily: THEME.fonts.mono,
                  fontWeight: 700,
                  fontSize: 24,
                  letterSpacing: "0.08em",
                  color: THEME.colors.accentOrange,
                }}
              >
                SIGNAL: OFF — SACCADIC MASKING
              </div>
            </div>
          )}

          {/* Brief Dark Flicker on Cut */}
          {cutFlicker > 0.01 && (
            <AbsoluteFill
              style={{ backgroundColor: "#000000", opacity: cutFlicker }}
            />
          )}
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
