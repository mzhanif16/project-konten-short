import React from "react";

export interface AlexVectorProps {
  x?: number;
  y?: number;
  scale?: number;
  facing?: 1 | -1;
  bounceY?: number;
  headTiltDeg?: number;
  eyeScaleY?: number;
  browMood?: "neutral" | "smile" | "aha";
  leftArmDeg?: number;
  rightArmDeg?: number;
}

export const AlexVector: React.FC<AlexVectorProps> = ({
  x = 0,
  y = 0,
  scale = 1,
  facing = -1,
  bounceY = 0,
  headTiltDeg = 0,
  eyeScaleY = 1,
  browMood = "smile",
  leftArmDeg = 10,
  rightArmDeg = -46,
}) => {
  const browLiftY = browMood === "aha" ? -5 : -1;

  return (
    <g transform={`translate(${x}, ${y + bounceY}) scale(${scale * facing}, ${scale})`}>
      <defs>
        <linearGradient id="alexJacket" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        <linearGradient id="alexSkin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#DCA07A" />
          <stop offset="100%" stopColor="#C1825A" />
        </linearGradient>
        <linearGradient id="alexHair" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
      </defs>

      {/* Grounded Floor Shadow */}
      <ellipse cx={0} cy={222} rx={58} ry={12} fill="rgba(0,0,0,0.45)" />

      {/* BACK LEG (Left) */}
      <g transform="translate(-18, 96)">
        <rect x={-14} y={0} width={28} height={106} rx={14} fill="#1E293B" />
        <path d="M -16 98 Q 4 95 24 106 L 26 118 Q 4 120 -18 118 Z" fill="#0F172A" />
        <rect x={-16} y={114} width={42} height={6} rx={3} fill="#94A3B8" opacity={0.8} />
      </g>

      {/* BACK ARM (Left) */}
      <g transform={`translate(-44, -22) rotate(${leftArmDeg})`}>
        <rect x={-12} y={0} width={24} height={82} rx={12} fill="#334155" stroke="#64748B" strokeWidth={2} />
        <circle cx={0} cy={88} r={12} fill="#CC8C66" stroke="#A66844" strokeWidth={1.5} />
      </g>

      {/* FRONT LEG (Right) */}
      <g transform="translate(18, 96)">
        <rect x={-14} y={0} width={28} height={106} rx={14} fill="#0F172A" />
        <path d="M -16 98 Q 4 95 26 106 L 28 118 Q 4 120 -18 118 Z" fill="#1E293B" />
        <rect x={-16} y={114} width={44} height={6} rx={3} fill="#CBD5E1" opacity={0.85} />
      </g>

      {/* TORSO: Cool Slate-Blue Jacket + Crisp Cyan Rim Lighting */}
      <g>
        <path
          d="M -46 -32 Q -48 -46 -22 -52 L 22 -52 Q 48 -46 46 -32 L 42 98 Q 0 106 -42 98 Z"
          fill="url(#alexJacket)"
          stroke="rgba(56,189,248,0.52)"
          strokeWidth={2}
        />
        <path d="M -14 -52 L 0 -24 L 14 -52 Z" fill="#F1F5F9" />
        <line x1={0} y1={-24} x2={0} y2={98} stroke="#1E293B" strokeWidth={3} />
        <rect x={-42} y={86} width={84} height={12} rx={5} fill="#1E293B" />
      </g>

      {/* HEAD & NECK */}
      <g transform={`translate(0, -64) rotate(${headTiltDeg})`}>
        <rect x={-14} y={-8} width={28} height={24} rx={10} fill="#C1825A" />
        <circle cx={-48} cy={-44} r={10} fill="#C98960" />
        <circle cx={48} cy={-44} r={10} fill="#C98960" />
        <rect
          x={-46}
          y={-92}
          width={92}
          height={92}
          rx={42}
          fill="url(#alexSkin)"
          stroke="rgba(56,189,248,0.35)"
          strokeWidth={1.5}
        />

        {/* Hair: Layered wavy slate-dark cut */}
        <path
          d="M -48 -56 Q -52 -106 -10 -110 Q 34 -112 50 -74 Q 52 -56 44 -52 Q 24 -76 -12 -74 Q -36 -72 -48 -56 Z"
          fill="url(#alexHair)"
        />
        <path d="M -30 -96 Q 0 -106 32 -88" fill="none" stroke="#475569" strokeWidth={3} strokeLinecap="round" opacity={0.75} />

        {/* Eyebrows */}
        <g transform={`translate(-18, ${-58 + browLiftY})`}>
          <rect x={-11} y={-3} width={22} height={5} rx={2.5} fill="#0F172A" />
        </g>
        <g transform={`translate(22, ${-58 + browLiftY})`}>
          <rect x={-11} y={-3} width={22} height={5} rx={2.5} fill="#0F172A" />
        </g>

        {/* Eyes */}
        <g transform={`translate(-16, -42) scale(1, ${eyeScaleY})`}>
          <ellipse cx={0} cy={0} rx={6.5} ry={7.5} fill="#0F172A" />
          <circle cx={-2} cy={-2.5} r={2} fill="#FFFFFF" opacity={0.85} />
        </g>
        <g transform={`translate(20, -42) scale(1, ${eyeScaleY})`}>
          <ellipse cx={0} cy={0} rx={6.5} ry={7.5} fill="#0F172A" />
          <circle cx={-2} cy={-2.5} r={2} fill="#FFFFFF" opacity={0.85} />
        </g>

        {/* Nose */}
        <path d="M 3 -40 Q 9 -30 2 -25" fill="none" stroke="#9C5E3A" strokeWidth={2.5} strokeLinecap="round" />

        {/* Polite warm smile */}
        <path d="M -9 -17 Q 2 -8 13 -17" fill="none" stroke="#6E3B23" strokeWidth={3} strokeLinecap="round" />
      </g>

      {/* FRONT ARM (Right — extended for handshake) */}
      <g transform={`translate(44, -22) rotate(${rightArmDeg})`}>
        <rect x={-12} y={0} width={24} height={82} rx={12} fill="#475569" stroke="#64748B" strokeWidth={2} />
        <circle cx={0} cy={88} r={12} fill="#DCA07A" stroke="#A66844" strokeWidth={1.5} />
      </g>
    </g>
  );
};
