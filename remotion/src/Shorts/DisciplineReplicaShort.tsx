import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const SANS_FONT = "'Inter', 'Montserrat', -apple-system, sans-serif";

interface PoseAngles {
  torsoTilt: number;
  lArm1: number;
  lArm2: number;
  rArm1: number;
  rArm2: number;
  lLeg1: number;
  lLeg2: number;
  rLeg1: number;
  rLeg2: number;
  bobY: number;
}

function getPose(mode: string, t: number): PoseAngles {
  const step = Math.sin(t * 9.5);
  if (mode === "kick") {
    return {
      torsoTilt: -18,
      lArm1: -45,
      lArm2: -30,
      rArm1: 50,
      rArm2: 20,
      lLeg1: 12,
      lLeg2: 8,
      rLeg1: -88,
      rLeg2: 12,
      bobY: -8,
    };
  }
  if (mode === "punch") {
    return {
      torsoTilt: 20,
      lArm1: -55,
      lArm2: -45,
      rArm1: -85,
      rArm2: -10,
      lLeg1: -28,
      lLeg2: 22,
      rLeg1: 30,
      rLeg2: 10,
      bobY: -4,
    };
  }
  if (mode === "block") {
    return {
      torsoTilt: -8,
      lArm1: -75,
      lArm2: -65,
      rArm1: -85,
      rArm2: -55,
      lLeg1: -24,
      lLeg2: 28,
      rLeg1: 28,
      rLeg2: 16,
      bobY: 0,
    };
  }
  if (mode === "tug") {
    return {
      torsoTilt: 34,
      lArm1: 42,
      lArm2: 15,
      rArm1: -65,
      rArm2: -18,
      lLeg1: -32,
      lLeg2: 34,
      rLeg1: 36,
      rLeg2: 18,
      bobY: Math.abs(step) * -4,
    };
  }
  if (mode === "lift") {
    return {
      torsoTilt: -10,
      lArm1: -145,
      lArm2: -25,
      rArm1: -145,
      rArm2: -25,
      lLeg1: -20,
      lLeg2: 28,
      rLeg1: 24,
      rLeg2: 20,
      bobY: -4,
    };
  }
  if (mode === "summon") {
    return {
      torsoTilt: -4,
      lArm1: -68 + Math.sin(t * 6) * 8,
      lArm2: -18,
      rArm1: -82 + Math.cos(t * 6) * 8,
      rArm2: -14,
      lLeg1: -12,
      lLeg2: 16,
      rLeg1: 14,
      rLeg2: 12,
      bobY: Math.sin(t * 3) * 3,
    };
  }
  if (mode === "fall") {
    return {
      torsoTilt: 115,
      lArm1: -120,
      lArm2: -30,
      rArm1: 70,
      rArm2: 35,
      lLeg1: -45,
      lLeg2: 40,
      rLeg1: 35,
      rLeg2: 50,
      bobY: 0,
    };
  }
  // Default: climb stairs
  return {
    torsoTilt: 12,
    lArm1: step * 34,
    lArm2: -38,
    rArm1: -step * 34,
    rArm2: -38,
    lLeg1: -step * 32 - 14,
    lLeg2: Math.max(0, step * 38) + 18,
    rLeg1: step * 32 - 14,
    rLeg2: Math.max(0, -step * 38) + 18,
    bobY: Math.abs(step) * -7,
  };
}

interface StickFighterProps {
  x: number;
  y: number;
  scale?: number;
  facing?: 1 | -1;
  variant: "discipline" | "shadow";
  mode: string;
  label?: string;
  opacity?: number;
  t: number;
  rotDeg?: number;
}

const StickFighter: React.FC<StickFighterProps> = ({
  x,
  y,
  scale = 1,
  facing = 1,
  variant,
  mode,
  label,
  opacity = 1,
  t,
  rotDeg = 0,
}) => {
  const p = getPose(mode, t);
  const stroke = variant === "discipline" ? "#FFFFFF" : "#8B78B8";
  const headFill = variant === "discipline" ? "#F8FAFC" : "#433663";
  const headStroke = variant === "discipline" ? "#FFFFFF" : "#A78BFA";
  const limbW = 11;

  return (
    <g transform={`translate(${x}, ${y + p.bobY})`} opacity={opacity}>
      {label && (
        <text
          x={0}
          y={-188 * scale}
          textAnchor="middle"
          fontFamily={SANS_FONT}
          fontWeight={800}
          fontSize={22}
          letterSpacing="0.08em"
          fill={variant === "discipline" ? "#FFFFFF" : "#C4B5FD"}
          style={{
            filter: variant === "discipline" ? "drop-shadow(0 0 8px rgba(255,255,255,0.6))" : "drop-shadow(0 0 8px rgba(139,92,246,0.7))",
          }}
        >
          {label}
        </text>
      )}

      <g
        transform={`scale(${scale * facing}, ${scale}) rotate(${rotDeg})`}
        style={{
          filter:
            variant === "discipline"
              ? "drop-shadow(0 0 10px rgba(255,255,255,0.55))"
              : "drop-shadow(0 0 12px rgba(139,92,246,0.55))",
        }}
      >
        {/* Floor Shadow */}
        <ellipse cx={0} cy={8} rx={36} ry={8} fill="rgba(0,0,0,0.55)" />

        {/* Back Leg */}
        <g transform={`translate(0, -68) rotate(${p.lLeg1})`}>
          <line x1={0} y1={0} x2={0} y2={36} stroke={stroke} strokeWidth={limbW} strokeLinecap="round" />
          <g transform={`translate(0, 36) rotate(${p.lLeg2})`}>
            <line x1={0} y1={0} x2={0} y2={34} stroke={stroke} strokeWidth={limbW} strokeLinecap="round" />
          </g>
        </g>

        {/* Front Leg */}
        <g transform={`translate(0, -68) rotate(${p.rLeg1})`}>
          <line x1={0} y1={0} x2={0} y2={36} stroke={stroke} strokeWidth={limbW} strokeLinecap="round" />
          <g transform={`translate(0, 36) rotate(${p.rLeg2})`}>
            <line x1={0} y1={0} x2={0} y2={34} stroke={stroke} strokeWidth={limbW} strokeLinecap="round" />
          </g>
        </g>

        {/* Torso + Arms + Head */}
        <g transform={`translate(0, -68) rotate(${p.torsoTilt})`}>
          {/* Back Arm */}
          <g transform={`translate(0, -52) rotate(${p.lArm1})`}>
            <line x1={0} y1={0} x2={0} y2={32} stroke={stroke} strokeWidth={limbW - 1} strokeLinecap="round" />
            <g transform={`translate(0, 32) rotate(${p.lArm2})`}>
              <line x1={0} y1={0} x2={0} y2={30} stroke={stroke} strokeWidth={limbW - 1} strokeLinecap="round" />
            </g>
          </g>

          {/* Spine */}
          <line x1={0} y1={0} x2={0} y2={-60} stroke={stroke} strokeWidth={limbW + 2} strokeLinecap="round" />

          {/* Head */}
          <circle cx={0} cy={-82} r={22} fill={headFill} stroke={headStroke} strokeWidth={4} />

          {/* Front Arm */}
          <g transform={`translate(0, -52) rotate(${p.rArm1})`}>
            <line x1={0} y1={0} x2={0} y2={32} stroke={stroke} strokeWidth={limbW - 1} strokeLinecap="round" />
            <g transform={`translate(0, 32) rotate(${p.rArm2})`}>
              <line x1={0} y1={0} x2={0} y2={30} stroke={stroke} strokeWidth={limbW - 1} strokeLinecap="round" />
            </g>
          </g>
        </g>
      </g>
    </g>
  );
};

const SparkBurst: React.FC<{ x: number; y: number; prog: number; color?: string }> = ({
  x,
  y,
  prog,
  color = "#FFFFFF",
}) => {
  if (prog <= 0 || prog >= 1) return null;
  const op = 1 - prog;
  return (
    <g transform={`translate(${x}, ${y})`} opacity={op}>
      {Array.from({ length: 10 }).map((_, i) => {
        const ang = (i / 10) * Math.PI * 2 + 0.3;
        const r1 = 18 + prog * 45;
        const r2 = 42 + prog * 115;
        return (
          <line
            key={i}
            x1={Math.cos(ang) * r1}
            y1={Math.sin(ang) * r1}
            x2={Math.cos(ang) * r2}
            y2={Math.sin(ang) * r2}
            stroke={i % 2 === 0 ? color : "#FBBF24"}
            strokeWidth={4}
            strokeLinecap="round"
          />
        );
      })}
    </g>
  );
};

const SmokePuffs: React.FC<{ x: number; y: number; intensity: number; t: number }> = ({
  x,
  y,
  intensity,
  t,
}) => {
  if (intensity <= 0.02) return null;
  return (
    <g transform={`translate(${x}, ${y})`} opacity={intensity * 0.55}>
      {[0, 1, 2, 3, 4].map((i) => {
        const dx = Math.sin(t * 2.5 + i * 1.4) * 48;
        const dy = -i * 22 + Math.cos(t * 2.1 + i) * 18;
        return <circle key={i} cx={dx} cy={dy} r={42 + (i % 3) * 18} fill="#A855F7" style={{ filter: "blur(18px)" }} />;
      })}
    </g>
  );
};

export const DisciplineReplicaShort: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;

  // Staircase coordinates: diagonal from bottom-left to top-right
  const STEP_DX = 48;
  const STEP_DY = -38;
  const climbSpeed = 2.15;
  const stairOffset = (t * climbSpeed) % 1;

  // Helper: position on stairs relative to Discipline's anchor
  const discX = 330;
  const discY = 1230;
  const distX = 760;
  const distY = 890;

  // 10 Beats timing across 36.9s
  const hitDoor = 2.4;
  const hitTV = 5.4;
  const breakTug = 10.4;
  const hitPhone = 13.1;
  const hitBurger = 15.8;
  const fightFearStart = 16.6;
  const blockFear = 17.8;
  const slamDoubt = 21.5;
  const hitSlot = 26.8;
  const hitBar = 29.8;
  const throwBed = 32.3;
  const throwDistraction = 34.4;

  // Impact camera shake
  const impactTimes = [hitDoor, hitTV, breakTug, hitPhone, hitBurger, blockFear, slamDoubt, hitSlot, hitBar, throwBed, throwDistraction];
  let shakeX = 0;
  let shakeY = 0;
  let activeSpark: { x: number; y: number; prog: number; color?: string } | null = null;
  for (const it of impactTimes) {
    const dt = t - it;
    if (dt >= 0 && dt < 0.35) {
      const mag = (1 - dt / 0.35) * 14;
      shakeX += Math.sin(dt * 85) * mag;
      shakeY += Math.cos(dt * 95) * mag;
      activeSpark = {
        x: discX + 120,
        y: discY - 95,
        prog: dt / 0.35,
        color: it === hitSlot ? "#FBBF24" : "#FFFFFF",
      };
    }
  }

  // Determine Discipline's current mode
  let discMode = "climb";
  if (Math.abs(t - hitDoor) < 0.35 || Math.abs(t - hitPhone) < 0.35 || Math.abs(t - hitBurger) < 0.35 || Math.abs(t - hitBar) < 0.35) {
    discMode = "kick";
  } else if (Math.abs(t - hitTV) < 0.35 || Math.abs(t - hitSlot) < 0.35) {
    discMode = "punch";
  } else if (t >= 6.4 && t < breakTug) {
    discMode = "tug";
  } else if (t >= blockFear - 0.2 && t < blockFear + 0.9) {
    discMode = "block";
  } else if ((t >= slamDoubt - 0.5 && t < slamDoubt + 0.4) || (t >= throwBed - 0.5 && t < throwBed + 0.4) || (t >= throwDistraction - 0.4 && t < throwDistraction + 0.4)) {
    discMode = "lift";
  }

  // Final fade to black in last 1.2s
  const endFade = interpolate(frame, [durationInFrames - 36, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Distraction position (stays ahead until 33.2s, then gets thrown down stairs!)
  const distFallProg = interpolate(t, [throwDistraction, throwDistraction + 1.4], [0, 1], {
    easing: Easing.in(Easing.quad),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const curDistX = t < 33.2 ? distX : interpolate(t, [33.2, throwDistraction], [distX, discX + 85], { extrapolateRight: "clamp" }) - distFallProg * 520;
  const curDistY = t < 33.2 ? distY : interpolate(t, [33.2, throwDistraction], [distY, discY - 65], { extrapolateRight: "clamp" }) + distFallProg * 480;

  return (
    <AbsoluteFill style={{ backgroundColor: "#06070A", overflow: "hidden" }}>
      <Audio src={staticFile("audio-discipline-ref.mp3")} />

      <div
        style={{
          width: "100%",
          height: "100%",
          transform: `translate(${shakeX}px, ${shakeY}px)`,
          opacity: endFade,
        }}
      >
        <svg width={1080} height={1920} viewBox="0 0 1080 1920">
          <defs>
            <linearGradient id="bgDark" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#07080C" />
              <stop offset="60%" stopColor="#12141C" />
              <stop offset="100%" stopColor="#08090D" />
            </linearGradient>
            <linearGradient id="treadGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#949BA8" />
              <stop offset="100%" stopColor="#4B515E" />
            </linearGradient>
          </defs>

          {/* Dark Architectural Background + Vertical Pillars */}
          <rect width={1080} height={1920} fill="url(#bgDark)" />
          {[90, 260, 440, 620, 810, 980].map((px, i) => (
            <rect key={i} x={px} y={0} width={58} height={1920} fill="rgba(255,255,255,0.022)" />
          ))}

          {/* 2.5D Diagonal Staircase */}
          <g>
            {Array.from({ length: 34 }).map((_, i) => {
              const idx = i - 4 - stairOffset;
              const sx = 60 + idx * STEP_DX;
              const sy = 1520 + idx * STEP_DY;
              return (
                <g key={i}>
                  {/* Dark Riser / Under-wall */}
                  <polygon
                    points={`${sx},${sy} ${sx + 210},${sy + 115} ${sx + 210},${sy + 900} ${sx},${sy + 900}`}
                    fill="#14161D"
                  />
                  {/* Step Top Tread */}
                  <polygon
                    points={`${sx},${sy} ${sx + STEP_DX},${sy + STEP_DY} ${sx + STEP_DX + 210},${sy + STEP_DY + 115} ${sx + 210},${sy + 115}`}
                    fill="url(#treadGrad)"
                    stroke="#2B303A"
                    strokeWidth={2}
                  />
                  {/* Step Front Edge */}
                  <polygon
                    points={`${sx},${sy} ${sx + 210},${sy + 115} ${sx + 210},${sy + 150} ${sx},${sy + 35}`}
                    fill="#262A34"
                  />
                </g>
              );
            })}
          </g>

          {/* Purple Summoning Smoke around Distraction */}
          {t < 33.2 && <SmokePuffs x={distX - 110} y={distY - 40} intensity={0.85} t={t} />}

          {/* ==================== 10 TEMPTATION PROPS ==================== */}
          {/* 1. Party Door (0.0 - 3.2s) */}
          {t < 3.4 && (() => {
            const fly = interpolate(t, [hitDoor, hitDoor + 0.9], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return (
              <g transform={`translate(${540 - fly * 380}, ${1030 + fly * 340}) rotate(${-fly * 65})`} opacity={1 - fly}>
                <rect x={-70} y={-145} width={140} height={220} fill="#4C1D95" stroke="#78350F" strokeWidth={12} rx={6} />
                <circle cx={-20} cy={-60} r={18} fill="#E879F9" opacity={0.8} />
                <circle cx={24} cy={-45} r={16} fill="#C084FC" opacity={0.8} />
                <path d="M-40 40 L-20 -35 L0 40 M10 40 L26 -25 L42 40" stroke="#F0ABFC" strokeWidth={12} strokeLinecap="round" />
              </g>
            );
          })()}

          {/* 2. NEXT EPISODE TV (3.2 - 6.2s) */}
          {t >= 3.0 && t < 6.4 && (() => {
            const fly = interpolate(t, [hitTV, hitTV + 0.8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return (
              <g transform={`translate(${530 - fly * 360}, ${1040 + fly * 320}) rotate(${fly * 50})`} opacity={1 - fly}>
                <rect x={-110} y={-95} width={220} height={135} rx={12} fill="#1E1B4B" stroke="#A855F7" strokeWidth={5} />
                <text x={0} y={-32} textAnchor="middle" fontFamily={SANS_FONT} fontWeight={800} fontSize={22} fill="#F5D0FE">
                  NEXT EPISODE
                </text>
                <polygon points="-14,-12 22,8 -14,28" fill="#E879F9" />
              </g>
            );
          })()}

          {/* 3. Party Crowd / Temptresses Tug-of-War (6.2 - 11.2s) */}
          {t >= 6.2 && t < 11.3 && (() => {
            const breakAway = interpolate(t, [breakTug, breakTug + 0.8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return (
              <g opacity={1 - breakAway}>
                <SmokePuffs x={discX - 95} y={discY - 80} intensity={0.9} t={t} />
                <StickFighter
                  x={discX - 115 - breakAway * 180}
                  y={discY + 75 + breakAway * 160}
                  facing={1}
                  variant="shadow"
                  mode="tug"
                  t={t}
                />
                <StickFighter
                  x={discX - 195 - breakAway * 220}
                  y={discY + 135 + breakAway * 190}
                  facing={1}
                  variant="shadow"
                  mode="tug"
                  t={t + 0.3}
                />
              </g>
            );
          })()}

          {/* 4. Social Media Phone (11.2 - 14.0s) */}
          {t >= 11.1 && t < 14.1 && (() => {
            const fly = interpolate(t, [hitPhone, hitPhone + 0.8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return (
              <g transform={`translate(${515 - fly * 360}, ${1055 + fly * 330}) rotate(${-fly * 95})`} opacity={1 - fly}>
                <rect x={-48} y={-90} width={96} height={170} rx={16} fill="#0F172A" stroke="#38BDF8" strokeWidth={5} />
                <circle cx={0} cy={-25} r={24} fill="#EF4444" />
                <text x={0} y={-17} textAnchor="middle" fontFamily={SANS_FONT} fontWeight={900} fontSize={20} fill="#FFFFFF">
                  99+
                </text>
                <rect x={-30} y={20} width={60} height={10} rx={5} fill="#38BDF8" opacity={0.7} />
                <rect x={-30} y={40} width={45} height={10} rx={5} fill="#A855F7" opacity={0.7} />
              </g>
            );
          })()}

          {/* 5. Burger & Soda Cup (14.0 - 16.6s) */}
          {t >= 13.9 && t < 16.7 && (() => {
            const fly = interpolate(t, [hitBurger, hitBurger + 0.8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return (
              <g transform={`translate(${525 - fly * 380}, ${1070 + fly * 340}) rotate(${fly * 80})`} opacity={1 - fly}>
                {/* Burger */}
                <path d="M-45 -10 Q0 -62 45 -10 Z" fill="#F59E0B" stroke="#78350F" strokeWidth={4} />
                <rect x={-48} y={-10} width={96} height={14} rx={6} fill="#78350F" />
                <rect x={-45} y={4} width={90} height={10} rx={4} fill="#22C55E" />
                <rect x={-44} y={14} width={88} height={16} rx={8} fill="#F59E0B" stroke="#78350F" strokeWidth={4} />
                {/* Soda Cup */}
                <polygon points="-92,-38 -56,-38 -62,32 -86,32" fill="#EF4444" stroke="#FFFFFF" strokeWidth={3} />
                <line x1={-74} y1={-38} x2={-64} y2={-72} stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" />
              </g>
            );
          })()}

          {/* 6. FEAR & DOUBT Shadow Fighters (16.5 - 24.4s) */}
          {t >= fightFearStart && t < 24.5 && (() => {
            const fearKnock = interpolate(t, [blockFear, blockFear + 0.9], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            const doubtThrow = interpolate(t, [slamDoubt, slamDoubt + 1.2], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return (
              <g>
                {fearKnock < 1 && (
                  <StickFighter
                    x={interpolate(t, [fightFearStart, blockFear], [660, discX + 95], { extrapolateRight: "clamp" }) + fearKnock * 240}
                    y={interpolate(t, [fightFearStart, blockFear], [970, discY - 70], { extrapolateRight: "clamp" }) - fearKnock * 120}
                    facing={-1}
                    variant="shadow"
                    mode={fearKnock > 0 ? "fall" : "punch"}
                    label="FEAR"
                    opacity={1 - fearKnock}
                    t={t}
                  />
                )}
                {doubtThrow < 1 && (
                  <StickFighter
                    x={
                      t < slamDoubt - 0.5
                        ? interpolate(t, [fightFearStart, slamDoubt - 0.5], [750, discX + 100], { extrapolateRight: "clamp" })
                        : t < slamDoubt
                          ? discX + 20
                          : discX - doubtThrow * 450
                    }
                    y={
                      t < slamDoubt - 0.5
                        ? interpolate(t, [fightFearStart, slamDoubt - 0.5], [900, discY - 75], { extrapolateRight: "clamp" })
                        : t < slamDoubt
                          ? discY - 125
                          : discY - 125 + doubtThrow * 460
                    }
                    facing={-1}
                    variant="shadow"
                    mode={doubtThrow > 0 ? "fall" : "punch"}
                    label="DOUBT"
                    opacity={1 - doubtThrow}
                    rotDeg={doubtThrow * -140}
                    t={t}
                  />
                )}
              </g>
            );
          })()}

          {/* 7. 777 Slot Machine (24.2 - 28.1s) */}
          {t >= 24.2 && t < 28.2 && (() => {
            const fly = interpolate(t, [hitSlot, hitSlot + 0.9], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return (
              <g transform={`translate(${545 - fly * 380}, ${1035 + fly * 350}) rotate(${fly * 70})`} opacity={1 - fly}>
                <rect x={-72} y={-110} width={144} height={175} rx={16} fill="#991B1B" stroke="#FBBF24" strokeWidth={6} />
                <rect x={-54} y={-78} width={108} height={54} rx={8} fill="#FEF3C7" />
                <text x={0} y={-40} textAnchor="middle" fontFamily={SANS_FONT} fontWeight={900} fontSize={32} fill="#DC2626">
                  7 7 7
                </text>
                {/* Gold Coins */}
                <circle cx={-35} cy={35} r={12} fill="#FBBF24" stroke="#B45309" strokeWidth={3} />
                <circle cx={0} cy={42} r={12} fill="#FBBF24" stroke="#B45309" strokeWidth={3} />
                <circle cx={34} cy={32} r={12} fill="#FBBF24" stroke="#B45309" strokeWidth={3} />
              </g>
            );
          })()}

          {/* 8. Bar Table + Bottles (28.0 - 30.6s) */}
          {t >= 27.9 && t < 30.7 && (() => {
            const fly = interpolate(t, [hitBar, hitBar + 0.8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return (
              <g transform={`translate(${530 - fly * 380}, ${1070 + fly * 350}) rotate(${-fly * 75})`} opacity={1 - fly}>
                <rect x={-62} y={-20} width={124} height={14} rx={4} fill="#78350F" />
                <line x1={0} y1={-6} x2={0} y2={62} stroke="#451A03" strokeWidth={10} />
                <line x1={-32} y1={62} x2={32} y2={62} stroke="#451A03" strokeWidth={8} strokeLinecap="round" />
                <rect x={-32} y={-62} width={16} height={42} rx={3} fill="#22C55E" />
                <rect x={8} y={-56} width={16} height={36} rx={3} fill="#FBBF24" />
              </g>
            );
          })()}

          {/* 9. Bed & Alarm Clock (30.5 - 33.4s) */}
          {t >= 30.4 && t < 33.5 && (() => {
            const fly = interpolate(t, [throwBed, throwBed + 0.9], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return (
              <g
                transform={`translate(${t < throwBed - 0.4 ? 545 : discX - fly * 420}, ${
                  t < throwBed - 0.4 ? 1055 : discY - 120 + fly * 400
                }) rotate(${-22 - fly * 95})`}
                opacity={1 - fly}
              >
                <rect x={-85} y={-20} width={170} height={46} rx={8} fill="#78350F" />
                <rect x={-78} y={-36} width={156} height={24} rx={8} fill="#E2E8F0" />
                <rect x={-74} y={-52} width={44} height={20} rx={8} fill="#FFFFFF" />
                <circle cx={-105} cy={-40} r={18} fill="#EF4444" stroke="#FFFFFF" strokeWidth={3} />
              </g>
            );
          })()}

          {/* ==================== CHARACTERS ==================== */}
          {/* DISTRACTION */}
          {distFallProg < 1 && (
            <StickFighter
              x={curDistX}
              y={curDistY}
              facing={-1}
              variant="shadow"
              mode={distFallProg > 0 ? "fall" : "summon"}
              label="DISTRACTION"
              opacity={1 - distFallProg}
              rotDeg={distFallProg * -150}
              t={t}
            />
          )}

          {/* DISCIPLINE (Relentless White Warrior) */}
          <StickFighter
            x={t > throwDistraction ? discX + (t - throwDistraction) * 55 : discX}
            y={t > throwDistraction ? discY - (t - throwDistraction) * 44 : discY}
            facing={1}
            variant="discipline"
            mode={discMode}
            label="DISCIPLINE"
            t={t}
          />

          {/* Impact Sparks */}
          {activeSpark && <SparkBurst x={activeSpark.x} y={activeSpark.y} prog={activeSpark.prog} color={activeSpark.color} />}
        </svg>
      </div>
    </AbsoluteFill>
  );
};
