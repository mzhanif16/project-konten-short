import React from "react";

export interface PlainSightHostProps {
  x?: number;
  y?: number;
  scale?: number;
  facing?: 1 | -1;
  bounceY?: number;
  headTiltDeg?: number;
  eyeScaleY?: number;
  browMood?: "neutral" | "confused" | "aha";
  leftLegDeg?: number;
  rightLegDeg?: number;
  leftArmDeg?: number;
  rightArmDeg?: number;
  fridgeGlow?: number; // 0..1 cool cyan highlight on face & glasses
  pose?: "walk" | "freeze" | "point" | "shrug" | "fridge" | "aha";
}

export const PlainSightHost: React.FC<PlainSightHostProps> = ({
  x = 0,
  y = 0,
  scale = 1,
  facing = 1,
  bounceY = 0,
  headTiltDeg = 0,
  eyeScaleY = 1,
  browMood = "neutral",
  leftLegDeg = 0,
  rightLegDeg = 0,
  leftArmDeg = 0,
  rightArmDeg = 0,
  fridgeGlow = 0,
  pose = "walk",
}) => {
  const browLeftRot = browMood === "confused" ? -14 : browMood === "aha" ? 8 : 0;
  const browRightRot = browMood === "confused" ? 16 : browMood === "aha" ? -8 : 0;
  const browLiftY = browMood === "aha" ? -5 : browMood === "confused" ? -2 : 0;

  const lArm = pose === "shrug" || pose === "fridge" ? -30 : pose === "point" ? 12 : leftArmDeg;
  const rArm = pose === "shrug" ? 28 : pose === "fridge" ? -64 : pose === "point" ? -68 : pose === "aha" ? -128 : rightArmDeg;

  return (
    <g transform={`translate(${x}, ${y + bounceY}) scale(${scale * facing}, ${scale})`}>
      <defs>
        <linearGradient id="hostSweater" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E4D2B8" />
          <stop offset="100%" stopColor="#C9B191" />
        </linearGradient>
        <linearGradient id="hostSkin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E4AA82" />
          <stop offset="100%" stopColor="#CC8C62" />
        </linearGradient>
        <linearGradient id="hostHair" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#262D40" />
          <stop offset="100%" stopColor="#171C28" />
        </linearGradient>
      </defs>

      {/* Grounded Floor Shadow */}
      <ellipse cx={0} cy={222} rx={58} ry={12} fill="rgba(0,0,0,0.42)" />

      {/* BACK LEG (Left) */}
      <g transform={`translate(-18, 96) rotate(${leftLegDeg})`}>
        <rect x={-14} y={0} width={28} height={106} rx={14} fill="#242C3D" />
        <path d="M -16 98 Q 4 95 24 106 L 26 118 Q 4 120 -18 118 Z" fill="#111827" />
        <rect x={-16} y={114} width={42} height={6} rx={3} fill="#E2E8F0" opacity={0.85} />
      </g>

      {/* BACK ARM (Left) */}
      <g transform={`translate(-44, -22) rotate(${lArm})`}>
        <rect x={-12} y={0} width={24} height={82} rx={12} fill="#C6AE8E" stroke="#B8A386" strokeWidth={2} />
        <circle cx={0} cy={88} r={12} fill="#D99B74" stroke="#B6764E" strokeWidth={1.5} />
      </g>

      {/* FRONT LEG (Right) */}
      <g transform={`translate(18, 96) rotate(${rightLegDeg})`}>
        <rect x={-14} y={0} width={28} height={106} rx={14} fill="#2D3748" />
        <path d="M -16 98 Q 4 95 26 106 L 28 118 Q 4 120 -18 118 Z" fill="#1E293B" />
        <rect x={-16} y={114} width={44} height={6} rx={3} fill="#F8FAFC" opacity={0.9} />
      </g>

      {/* TORSO: Beige Knit Sweater + Collared Shirt + Lavalier Mic */}
      <g>
        {/* Sweater body */}
        <path
          d="M -46 -32 Q -48 -46 -22 -52 L 22 -52 Q 48 -46 46 -32 L 42 98 Q 0 106 -42 98 Z"
          fill="url(#hostSweater)"
          stroke="rgba(56,189,248,0.18)"
          strokeWidth={1.5}
        />
        {/* Knit ribbing bottom */}
        <rect x={-42} y={86} width={84} height={12} rx={5} fill="#BEA585" />
        {/* Collared shirt neckline */}
        <path d="M -22 -54 L 0 -34 L 22 -54 L 14 -60 L -14 -60 Z" fill="#F3ECE1" />
        <path d="M -20 -52 L -4 -36 L -12 -30 Z" fill="#E6DDD0" />
        <path d="M 20 -52 L 4 -36 L 12 -30 Z" fill="#E6DDD0" />
        {/* Clip-on Lavalier Mic */}
        <rect x={14} y={-28} width={8} height={13} rx={2.5} fill="#0F172A" />
        <circle cx={18} cy={-26} r={2} fill="#38BDF8" opacity={0.8} />
      </g>

      {/* HEAD & NECK */}
      <g transform={`translate(0, -64) rotate(${headTiltDeg})`}>
        {/* Neck */}
        <rect x={-14} y={-8} width={28} height={24} rx={10} fill="#C98A62" />

        {/* Ears */}
        <circle cx={-48} cy={-44} r={10} fill="#CE8E66" />
        <circle cx={48} cy={-44} r={10} fill="#CE8E66" />

        {/* Head Base */}
        <rect x={-46} y={-92} width={92} height={92} rx={42} fill="url(#hostSkin)" />

        {/* Cool fridge light rim on front of face */}
        {fridgeGlow > 0.01 && (
          <path
            d="M 10 -90 Q 46 -84 46 -44 Q 46 -4 10 -2"
            fill="none"
            stroke="#7DD3FC"
            strokeWidth={4}
            opacity={fridgeGlow * 0.65}
          />
        )}

        {/* Stylized Multi-Curve Wavy Dark Hair Silhouette */}
        <path
          d="M -47 -50 C -55 -68, -54 -94, -36 -108 C -22 -120, -2 -125, 16 -118 C 30 -124, 46 -112, 50 -92 C 56 -78, 52 -58, 46 -48 C 43 -62, 34 -68, 22 -70 C 12 -64, -2 -64, -14 -72 C -26 -64, -38 -66, -47 -50 Z"
          fill="#1E2433"
        />
        {/* Side contour wisps */}
        <path d="M -47 -52 Q -52 -38 -45 -30 L -42 -48 Z" fill="#1E2433" />
        <path d="M 47 -52 Q 52 -38 45 -30 L 42 -48 Z" fill="#1E2433" />
        {/* Subtle Highlight Wave Streaks */}
        <path
          d="M -30 -96 Q -10 -112 14 -102"
          fill="none"
          stroke="#334155"
          strokeWidth={5}
          strokeLinecap="round"
        />
        <path
          d="M -18 -82 Q 8 -94 34 -82"
          fill="none"
          stroke="#334155"
          strokeWidth={4}
          strokeLinecap="round"
        />

        {/* Eyes */}
        <g transform={`translate(-15, -44) scale(1, ${Math.max(0.08, eyeScaleY)})`}>
          <ellipse cx={0} cy={0} rx={10} ry={11} fill="#FFFFFF" />
          <circle cx={2.5} cy={0} r={5.5} fill="#1E1B18" />
          <circle cx={4} cy={-2} r={1.8} fill="#FFFFFF" />
        </g>
        <g transform={`translate(19, -44) scale(1, ${Math.max(0.08, eyeScaleY)})`}>
          <ellipse cx={0} cy={0} rx={10} ry={11} fill="#FFFFFF" />
          <circle cx={2.5} cy={0} r={5.5} fill="#1E1B18" />
          <circle cx={4} cy={-2} r={1.8} fill="#FFFFFF" />
        </g>

        {/* Expressive Eyebrows */}
        <rect
          x={-27}
          y={-64 + browLiftY}
          width={22}
          height={5.5}
          rx={2.75}
          fill="#1B2130"
          transform={`rotate(${browLeftRot} -16 -61)`}
        />
        <rect
          x={9}
          y={-64 + browLiftY}
          width={22}
          height={5.5}
          rx={2.75}
          fill="#1B2130"
          transform={`rotate(${browRightRot} 20 -61)`}
        />

        {/* Nose */}
        <path d="M 3 -42 Q 9 -34 3 -29" fill="none" stroke="#B6764E" strokeWidth={3.5} strokeLinecap="round" />

        {/* Mouth */}
        {browMood === "aha" ? (
          <path d="M -8 -18 Q 3 -10 14 -18" fill="none" stroke="#8C4B3A" strokeWidth={3.5} strokeLinecap="round" />
        ) : (
          <line x1={-7} y1={-17} x2={11} y2={-17} stroke="#8C4B3A" strokeWidth={3.2} strokeLinecap="round" />
        )}

        {/* Round Tortoiseshell Glasses + Subtle Cyan Lens Reflection */}
        <circle cx={-15} cy={-44} r={16.5} fill="rgba(56,189,248,0.08)" stroke="#7C4A2D" strokeWidth={4.5} />
        <circle cx={19} cy={-44} r={16.5} fill="rgba(56,189,248,0.08)" stroke="#7C4A2D" strokeWidth={4.5} />
        <line x1={1.5} y1={-45} x2={2.5} y2={-45} stroke="#7C4A2D" strokeWidth={4} />
        <line x1={-31} y1={-46} x2={-45} y2={-48} stroke="#7C4A2D" strokeWidth={3.5} strokeLinecap="round" />
        {/* Lens specular glint */}
        <line x1={-22} y1={-52} x2={-15} y2={-49} stroke="#E0F2FE" strokeWidth={2} strokeLinecap="round" opacity={0.65 + fridgeGlow * 0.3} />
        <line x1={12} y1={-52} x2={19} y2={-49} stroke="#E0F2FE" strokeWidth={2} strokeLinecap="round" opacity={0.65 + fridgeGlow * 0.3} />
      </g>

      {/* FRONT ARM (Right) */}
      <g transform={`translate(44, -22) rotate(${rArm})`}>
        <rect x={-12} y={0} width={24} height={82} rx={12} fill="#DECBB0" stroke="#B8A386" strokeWidth={2.2} />
        <circle cx={0} cy={88} r={12} fill="#E4AA82" stroke="#B6764E" strokeWidth={1.5} />
      </g>
    </g>
  );
};
