import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  NEVER_TOUCHED_CAPTIONS,
  SCALE_KEYFRAMES,
} from "../data/neverTouchedScript";

const getCurrentTelemetry = (t: number) => {
  const times = SCALE_KEYFRAMES.map((k) => k.sec);
  const exponents = SCALE_KEYFRAMES.map((k) => k.exponent);

  const currentExp = interpolate(t, times, exponents, {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  let activeLabel = SCALE_KEYFRAMES[0].label;
  for (const kf of SCALE_KEYFRAMES) {
    if (t >= kf.sec) {
      activeLabel = kf.label;
    }
  }

  return {
    exponent: Math.round(currentExp),
    rawExponent: currentExp,
    label: activeLabel,
  };
};

export const ChannelHud: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;

  const telemetry = getCurrentTelemetry(t);

  // Scale needle position (0 at 10^0, 1 at 10^-10)
  const needleProgress = interpolate(telemetry.rawExponent, [-10, 0], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Subtle progress bar at very top of safe area
  const totalProgress = frame / durationInFrames;

  // Find active caption beat
  const activeBeat = NEVER_TOUCHED_CAPTIONS.find(
    (b) => t >= b.startSec && t < b.endSec,
  );

  const beatEnter = activeBeat
    ? spring({
        frame: Math.max(0, Math.round((t - activeBeat.startSec) * fps)),
        fps,
        config: { damping: 16, stiffness: 220, mass: 0.7 },
      })
    : 0;

  const dotPulse = 0.55 + Math.sin(t * 5) * 0.45;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Top Signature Experiment Pill (below 15% top danger zone) */}
      <div
        style={{
          position: "absolute",
          top: 296,
          left: 0,
          right: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 10,
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 12,
            padding: "10px 22px",
            borderRadius: 999,
            backgroundColor: "rgba(13, 19, 33, 0.72)",
            border: "1px solid rgba(34, 211, 238, 0.35)",
            backdropFilter: "blur(8px)",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: 20,
            letterSpacing: "0.14em",
            color: "#E2E8F0",
          }}
        >
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: "50%",
              backgroundColor: "#22D3EE",
              opacity: dotPulse,
              boxShadow: "0 0 12px #22D3EE",
            }}
          />
          <span>PRECISION LAB // EXP 001</span>
        </div>

        {/* Live Phase Subtitle */}
        <div
          style={{
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: 17,
            letterSpacing: "0.2em",
            color: "#22D3EE",
            opacity: 0.85,
          }}
        >
          {telemetry.label}
        </div>
      </div>

      {/* Left-Side Micro-Telemetry Scale Ruler */}
      <div
        style={{
          position: "absolute",
          left: 38,
          top: 490,
          height: 680,
          width: 96,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        }}
      >
        {/* Vertical Track */}
        <div
          style={{
            position: "absolute",
            left: 10,
            top: 8,
            bottom: 8,
            width: 2,
            background:
              "linear-gradient(180deg, rgba(34,211,238,0.5) 0%, rgba(245,158,11,0.5) 100%)",
          }}
        />

        {/* Animated Needle */}
        <div
          style={{
            position: "absolute",
            left: 2,
            top: 8 + needleProgress * 654,
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
        >
          <div
            style={{
              width: 18,
              height: 4,
              borderRadius: 2,
              backgroundColor: "#F59E0B",
              boxShadow: "0 0 12px #F59E0B",
            }}
          />
          <div
            style={{
              padding: "4px 10px",
              borderRadius: 6,
              backgroundColor: "rgba(13, 19, 33, 0.88)",
              border: "1px solid rgba(245, 158, 11, 0.55)",
              color: "#F8FAFC",
              fontSize: 19,
              fontWeight: 700,
              whiteSpace: "nowrap",
            }}
          >
            10^{telemetry.exponent} m
          </div>
        </div>

        {/* Tick Marks */}
        {[0, -2, -4, -6, -8, -10].map((exp) => (
          <div
            key={exp}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              opacity: 0.45,
            }}
          >
            <div
              style={{
                width: 12,
                height: 1.5,
                marginLeft: 5,
                backgroundColor: "#94A3B8",
              }}
            />
            <span style={{ fontSize: 14, color: "#94A3B8" }}>10^{exp}</span>
          </div>
        ))}
      </div>

      {/* Nanoscale Gap Readout (Act 5 Reveal) */}
      {t >= 34.4 && (
        <div
          style={{
            position: "absolute",
            top: 720,
            right: 120,
            padding: "8px 16px",
            borderRadius: 8,
            backgroundColor: "rgba(13, 19, 33, 0.8)",
            border: "1px solid rgba(245, 158, 11, 0.6)",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: 20,
            color: "#F59E0B",
            letterSpacing: "0.08em",
            opacity: interpolate(t, [34.4, 35.1], [0, 1], {
              extrapolateRight: "clamp",
            }),
          }}
        >
          GAP ≈ 0.1 nm
        </div>
      )}

      {/* Kinetic Captions (Safe Zone: above 20% bottom & clear of right 15% buttons) */}
      <div
        style={{
          position: "absolute",
          bottom: 430,
          left: 110,
          right: 145,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: 150,
        }}
      >
        {activeBeat && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: "10px 16px",
              transform: `translateY(${(1 - beatEnter) * 18}px) scale(${0.94 + beatEnter * 0.06})`,
              opacity: beatEnter,
            }}
          >
            {activeBeat.words.map((word, idx) => {
              const color =
                word.accent === "amber"
                  ? "#F59E0B"
                  : word.accent === "cyan"
                    ? "#22D3EE"
                    : "#F8FAFC";

              return (
                <span
                  key={idx}
                  style={{
                    fontFamily:
                      "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
                    fontWeight: 900,
                    fontSize: 54,
                    lineHeight: 1.15,
                    letterSpacing: "-0.02em",
                    color,
                    textTransform: "uppercase",
                    textShadow:
                      "0 4px 24px rgba(7, 9, 15, 0.95), 0 2px 6px rgba(0, 0, 0, 0.9)",
                  }}
                >
                  {word.text}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Subtle Bottom Safe-Zone Telemetry Progress Line */}
      <div
        style={{
          position: "absolute",
          bottom: 394,
          left: 140,
          right: 165,
          height: 3,
          borderRadius: 2,
          backgroundColor: "rgba(148, 163, 184, 0.2)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${totalProgress * 100}%`,
            height: "100%",
            background: "linear-gradient(90deg, #22D3EE 0%, #F59E0B 100%)",
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
