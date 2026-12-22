import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const FPS = 30;
const TOTAL_SEC = 24.22;

interface SubLine {
  s: number;
  e: number;
  text: string;
}

const SUBTITLES: SubLine[] = [
  { s: 0.0, e: 1.4, text: "kasus apa?" },
  { s: 1.85, e: 3.35, text: "kasus kejahatan bang" },
  { s: 3.9, e: 5.5, text: "orang masuk sini\npasti kejahatan" },
  { s: 5.5, e: 6.75, text: "tidak mungkin\njual olimpiade" },
  { s: 6.8, e: 8.1, text: "kejahatan apa?" },
  { s: 8.75, e: 9.6, text: "maling bang" },
  { s: 9.65, e: 11.0, text: "iya maling apa?" },
  { s: 11.4, e: 12.6, text: "maling ayam" },
  { s: 12.65, e: 13.8, text: "hmm..." },
  { s: 14.7, e: 16.0, text: "buat dokter sekali" },
  { s: 17.0, e: 18.5, text: "bagi lebih nah" },
  { s: 18.95, e: 20.25, text: "babi haram bos" },
  { s: 20.25, e: 21.95, text: "tuh maling juga\ntau kali" },
  { s: 21.95, e: 23.45, text: "saya kristen bang" },
];

type ShotKind = "wide2" | "cu44" | "cu55" | "wide3";
interface Shot {
  t0: number;
  t1: number;
  kind: ShotKind;
  zoom?: number;
}

// 13 exact camera cuts detected from ssstik.io_1797914939776.mp4
const SHOTS: Shot[] = [
  { t0: 0.0, t1: 1.8, kind: "wide2" },
  { t0: 1.8, t1: 3.47, kind: "cu55" },
  { t0: 3.47, t1: 8.67, kind: "cu44" },
  { t0: 8.67, t1: 9.73, kind: "cu55" },
  { t0: 9.73, t1: 11.4, kind: "cu44" },
  { t0: 11.4, t1: 12.63, kind: "cu55" },
  { t0: 12.63, t1: 13.97, kind: "cu44", zoom: 1.1 },
  { t0: 13.97, t1: 14.83, kind: "cu55" },
  { t0: 14.83, t1: 16.07, kind: "cu44" },
  { t0: 16.07, t1: 16.83, kind: "cu55" },
  { t0: 16.83, t1: 20.37, kind: "wide3" },
  { t0: 20.37, t1: 22.07, kind: "wide3", zoom: 1.04 },
  { t0: 22.07, t1: TOTAL_SEC + 0.2, kind: "wide3" },
];

const TALK_44: [number, number][] = [
  [0.0, 1.2],
  [4.0, 7.9],
  [9.5, 10.85],
  [12.7, 13.6],
  [14.7, 15.95],
  [17.05, 18.4],
  [19.0, 20.15],
  [20.2, 21.8],
];
const TALK_55: [number, number][] = [
  [1.9, 3.25],
  [8.8, 9.5],
  [11.4, 12.5],
];
const TALK_76: [number, number][] = [[21.85, 23.25]];

const isTalking = (t: number, ranges: [number, number][]) =>
  ranges.some(([a, b]) => t >= a && t <= b);

const talkBounce = (t: number, talking: boolean, phase: number) => {
  const breath = 1 + Math.sin(t * 2.6 + phase) * 0.006;
  if (!talking) {
    return { scaleX: 1, scaleY: breath, ty: 0 };
  }
  const pulse = Math.abs(Math.sin(t * 18 + phase));
  return {
    scaleX: 1 - pulse * 0.012,
    scaleY: breath + pulse * 0.022,
    ty: -pulse * 4,
  };
};

interface MouthSpec {
  leftPct: number;
  topPct: number;
  wPct: number;
  hPct: number;
  rotateDeg?: number;
  maskColor: string;
}

const MouthOverlay: React.FC<{
  spec: MouthSpec;
  talking: boolean;
  t: number;
  phase: number;
}> = ({ spec, talking, t, phase }) => {
  if (!talking) return null;
  const open = Math.abs(Math.sin(t * 21 + phase)); // 0..1 syllable modulation
  const wide = 0.85 + Math.abs(Math.cos(t * 13 + phase)) * 0.25;
  return (
    <div
      style={{
        position: "absolute",
        left: `${spec.leftPct}%`,
        top: `${spec.topPct}%`,
        width: `${spec.wPct}%`,
        height: `${spec.hPct}%`,
        transform: `translate(-50%, -50%) rotate(${spec.rotateDeg ?? 0}deg)`,
        pointerEvents: "none",
      }}
    >
      <svg
        viewBox="0 0 100 60"
        style={{ width: "100%", height: "100%", overflow: "visible" }}
      >
        {/* Tiny skin/beard mask patch so old mouth never double-renders */}
        <ellipse cx="50" cy="30" rx="52" ry="30" fill={spec.maskColor} />
        {/* Animated comic talking mouth */}
        <rect
          x={50 - 38 * wide}
          y={30 - (10 + open * 18)}
          width={76 * wide}
          height={20 + open * 36}
          rx={16}
          fill="#3b1111"
          stroke="#141414"
          strokeWidth={6}
        />
        {/* Upper white teeth bar */}
        <rect
          x={50 - 32 * wide}
          y={30 - (7 + open * 15)}
          width={64 * wide}
          height={10 + open * 4}
          rx={5}
          fill="#ffffff"
        />
        {/* Lower tongue peeking out on wide vowels */}
        {open > 0.35 && (
          <ellipse
            cx="50"
            cy={30 + open * 12}
            rx={22 * wide}
            ry={6 + open * 4}
            fill="#e85d5d"
          />
        )}
      </svg>
    </div>
  );
};

const CharacterSprite: React.FC<{
  src: string;
  left: number;
  top: number;
  width: number;
  height: number;
  talking: boolean;
  t: number;
  phase: number;
  shadowRx: number;
  shadowBottomPx: number;
  mouth: MouthSpec;
}> = ({
  src,
  left,
  top,
  width,
  height,
  talking,
  t,
  phase,
  shadowRx,
  shadowBottomPx,
  mouth,
}) => {
  const { scaleX, scaleY, ty } = talkBounce(t, talking, phase);
  return (
    <div style={{ position: "absolute", left, top, width, height }}>
      {/* Grounded contact shadow sitting directly on concrete floor */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          bottom: shadowBottomPx,
          width: shadowRx * 2,
          height: 36,
          marginLeft: -shadowRx,
          borderRadius: "50%",
          background: "rgba(0,0,0,0.42)",
          filter: "blur(8px)",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          transformOrigin: "bottom center",
          transform: `translateY(${ty}px) scale(${scaleX}, ${scaleY})`,
        }}
      >
        <Img
          src={staticFile(src)}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "fill",
          }}
        />
        <MouthOverlay spec={mouth} talking={talking} t={t} phase={phase} />
      </div>
    </div>
  );
};

// Tuned percentage mouth centers matching exact asset aspect ratios
const MOUTH_44: MouthSpec = {
  leftPct: 59.5,
  topPct: 30.8,
  wPct: 12.0,
  hPct: 4.8,
  rotateDeg: -6,
  maskColor: "#1e1a18",
};
const MOUTH_55: MouthSpec = {
  leftPct: 52.8,
  topPct: 38.6,
  wPct: 10.5,
  hPct: 4.2,
  rotateDeg: -4,
  maskColor: "#f3cdb4",
};
const MOUTH_76: MouthSpec = {
  leftPct: 53.5,
  topPct: 28.8,
  wPct: 10.5,
  hPct: 4.2,
  rotateDeg: -3,
  maskColor: "#e6b898",
};

export const PenjaraReplicaShort: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const shot = SHOTS.find((s) => t >= s.t0 && t < s.t1) || SHOTS[SHOTS.length - 1];
  const sub = SUBTITLES.find((s) => t >= s.s && t <= s.e);

  const talk44 = isTalking(t, TALK_44);
  const talk55 = isTalking(t, TALK_55);
  const talk76 = isTalking(t, TALK_76);

  const driftX = Math.sin(t * 0.9) * 2.5;
  const driftY = Math.cos(t * 1.1) * 1.8;

  let camTransform = `scale(${shot.zoom ?? 1}) translate(${driftX}px, ${driftY}px)`;
  let camOrigin = "50% 68%";

  if (shot.kind === "cu44") {
    camOrigin = "25% 76%";
    camTransform = `scale(${(shot.zoom ?? 1) * 1.92}) translate(${driftX + 24}px, ${driftY - 4}px)`;
  } else if (shot.kind === "cu55") {
    camOrigin = "80% 77%";
    camTransform = `scale(1.98) translate(${driftX - 42}px, ${driftY - 6}px)`;
  }

  return (
    <AbsoluteFill style={{ backgroundColor: "#3a3d3f", overflow: "hidden" }}>
      <Audio src={staticFile("audio-penjara-ref.mp3")} />

      <AbsoluteFill
        style={{
          transformOrigin: camOrigin,
          transform: camTransform,
        }}
      >
        {/* Top half: hand-drawn jail bars, windows & wooden door (cropped at horizon y=1110) */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: "100%",
            height: 1110,
            overflow: "hidden",
          }}
        >
          <Img
            src={staticFile("penjara/cell_bg.jpg")}
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: "100%",
              height: 1920,
              objectFit: "cover",
              objectPosition: "top center",
            }}
          />
        </div>

        {/* Bottom rail threshold line separating back jail bars from open floor */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 1098,
            width: "100%",
            height: 22,
            background: "linear-gradient(180deg, #3c3f42 0%, #252729 100%)",
            borderTop: "3px solid #151618",
            borderBottom: "4px solid #151618",
          }}
        />

        {/* Open, empty concrete cell floor (ZERO bars crossing the floor!) */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 1120,
            width: "100%",
            height: 800,
            background:
              "linear-gradient(180deg, #6d6f69 0%, #7d7e77 28%, #777871 70%, #686962 100%)",
          }}
        >
          {/* Subtle hand-drawn floor cracks & stains */}
          <svg
            viewBox="0 0 1080 800"
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
          >
            <ellipse cx="280" cy="430" rx="190" ry="28" fill="rgba(40,40,36,0.12)" />
            <ellipse cx="770" cy="540" rx="220" ry="30" fill="rgba(40,40,36,0.10)" />
            <path d="M90 260 L155 278 L195 266" stroke="rgba(35,35,32,0.38)" strokeWidth="4" fill="none" strokeLinecap="round" />
            <path d="M840 190 L910 212 L960 200" stroke="rgba(35,35,32,0.34)" strokeWidth="3.5" fill="none" strokeLinecap="round" />
            <path d="M460 640 L520 658 L560 648" stroke="rgba(35,35,32,0.28)" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          </svg>
        </div>

        {/* Grounded characters resting solidly on the OPEN concrete floor */}
        {shot.kind === "wide3" ? (
          <>
            <CharacterSprite
              src="penjara/p76.png"
              left={-12}
              top={1110}
              width={400}
              height={400}
              talking={talk76}
              t={t}
              phase={1.1}
              shadowRx={145}
              shadowBottomPx={18}
              mouth={MOUTH_76}
            />
            <CharacterSprite
              src="penjara/p44.png"
              left={270}
              top={945}
              width={450}
              height={600}
              talking={talk44}
              t={t}
              phase={0.0}
              shadowRx={195}
              shadowBottomPx={74}
              mouth={MOUTH_44}
            />
            <CharacterSprite
              src="penjara/p55.png"
              left={670}
              top={1040}
              width={360}
              height={480}
              talking={talk55}
              t={t}
              phase={2.2}
              shadowRx={130}
              shadowBottomPx={30}
              mouth={MOUTH_55}
            />
          </>
        ) : (
          <>
            <CharacterSprite
              src="penjara/p44.png"
              left={55}
              top={930}
              width={510}
              height={680}
              talking={talk44}
              t={t}
              phase={0.0}
              shadowRx={215}
              shadowBottomPx={80}
              mouth={MOUTH_44}
            />
            <CharacterSprite
              src="penjara/p55.png"
              left={585}
              top={1030}
              width={405}
              height={540}
              talking={talk55}
              t={t}
              phase={2.2}
              shadowRx={150}
              shadowBottomPx={34}
              mouth={MOUTH_55}
            />
          </>
        )}
      </AbsoluteFill>

      {sub && (
        <div
          style={{
            position: "absolute",
            left: 60,
            right: 60,
            bottom: 200,
            textAlign: "center",
            fontFamily: "Inter, Plus Jakarta Sans, Arial Black, sans-serif",
            fontStyle: "italic",
            fontWeight: 900,
            fontSize: 60,
            lineHeight: 1.15,
            color: "#FFFFFF",
            WebkitTextStroke: "11px #111111",
            paintOrder: "stroke fill",
            whiteSpace: "pre-line",
            textShadow: "0 6px 16px rgba(0,0,0,0.5)",
          }}
        >
          {sub.text}
        </div>
      )}
    </AbsoluteFill>
  );
};

export const PENJARA_REPLICA_FRAMES = Math.ceil(TOTAL_SEC * FPS);
