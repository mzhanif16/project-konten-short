import React, { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Hand3D } from "../components/EditorialObjects3D";
import { Starfield3D } from "../components/SunObjects3D";
import type { SceneTiming } from "./EditorialTouchScene";

interface StardustSceneProps {
  scenes: SceneTiming[];
}

const seeded = (n: number): number => {
  const x = Math.sin(n * 73.13 + 31.7) * 43758.5453;
  return x - Math.floor(x);
};

// 3D stepped clay discs (thick cylinders stacked in Z) with glowing molten Fe core
const ONION_LAYERS = [
  { label: "H", radius: 2.1, depth: 0.14, z: 0.0, color: "#F7B32B", emissive: "#F59E0B", glow: 0.25 },
  { label: "He", radius: 1.68, depth: 0.16, z: 0.1, color: "#F59E0B", emissive: "#EA580C", glow: 0.3 },
  { label: "C", radius: 1.28, depth: 0.18, z: 0.2, color: "#EA580C", emissive: "#DC2626", glow: 0.35 },
  { label: "O", radius: 0.88, depth: 0.2, z: 0.3, color: "#DC2626", emissive: "#B91C1C", glow: 0.4 },
  { label: "Fe", radius: 0.46, depth: 0.24, z: 0.42, color: "#FBBF24", emissive: "#F59E0B", glow: 1.15 },
];

const CameraRig: React.FC<{
  scenes: SceneTiming[];
  shakeX: number;
  shakeY: number;
}> = ({ scenes, shakeX, shakeY }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const camera = useThree((s) => s.camera);
  const t = frame / fps;

  const s1End = scenes[0]?.endSec ?? 3.6;
  const s2End = scenes[1]?.endSec ?? 8.5;
  const s3End = scenes[2]?.endSec ?? 13.8;
  const s4End = scenes[3]?.endSec ?? 19.2;
  const s5End = scenes[4]?.endSec ?? 24.8;
  const s6End = scenes[5]?.endSec ?? 30.0;

  const camZ = interpolate(
    t,
    [0, s1End, s2End, s3End, s4End, s5End, s6End],
    [8.6, 7.2, 8.4, 7.4, 8.8, 8.2, 8.4],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );

  camera.position.set(shakeX, 0.2 + shakeY, camZ);
  camera.lookAt(0, 0, 0);
  return null;
};

export const StardustScene: React.FC<StardustSceneProps> = ({ scenes }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const t = frame / fps;

  const s1End = scenes[0]?.endSec ?? 3.6;
  const s2End = scenes[1]?.endSec ?? 8.5;
  const s3End = scenes[2]?.endSec ?? 13.8;
  const s4End = scenes[3]?.endSec ?? 19.2;
  const s5End = scenes[4]?.endSec ?? 24.8;
  const s6End = scenes[5]?.endSec ?? 30.0;

  // SCENE 1: Hand3D rotating slowly + rising ember particles
  const s1Opacity = interpolate(t, [0, s1End - 0.25, s1End + 0.25], [1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // SCENE 2: Big Bang flash -> grouped H atoms flying onto clear Hand silhouette
  const s2Opacity = interpolate(
    t,
    [s1End - 0.1, s1End + 0.25, s2End - 0.25, s2End + 0.25],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const bigBangFly = interpolate(t, [s1End + 0.35, s2End - 0.5], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

  // SCENE 3: 3D Clay Stepped Onion Star Cross-Section (scaled down 15% for clean margins)
  const s3Opacity = interpolate(
    t,
    [s2End - 0.1, s2End + 0.3, s3End - 0.25, s3End + 0.25],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const fusionLayerProgress = interpolate(
    t,
    [s2End + 0.2, s3End - 0.5],
    [0, 5],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  // SCENE 4: Supernova pulse -> 0.6s collapse -> EXPLOSION right on "exploded" (16.0s)
  const s4Opacity = interpolate(
    t,
    [s3End - 0.1, s3End + 0.3, s4End - 0.25, s4End + 0.25],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const collapseStart = s3End + 1.55; // ~15.17s
  const explodeStart = s3End + 2.38; // ~16.00s (right on "exploded")
  const starPulse = 1 + Math.sin(t * 14) * 0.06;
  const starCoreScale = interpolate(
    t,
    [s3End, collapseStart, explodeStart - 0.05, explodeStart + 0.08],
    [0.95 * starPulse, 1.05 * starPulse, 0.14, 0.001],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const explodeProgress = interpolate(
    t,
    [explodeStart, s4End - 0.1],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    },
  );
  const shakeEnv = interpolate(
    t,
    [explodeStart, explodeStart + 0.1, explodeStart + 1.0],
    [0, 0.28, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const shakeX = Math.sin(t * 62) * shakeEnv;
  const shakeY = Math.cos(t * 51) * shakeEnv;

  // SCENE 5: Swirling dust cloud -> coalescing into ringless Planet -> 0.5s particle stream into Hand3D
  const s5Opacity = interpolate(
    t,
    [s4End - 0.1, s4End + 0.3, s5End - 0.25, s5End + 0.25],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const dustGather = interpolate(t, [s4End + 0.1, s4End + 1.6], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const planetScale = interpolate(
    t,
    [s4End + 0.9, s4End + 1.8, s4End + 2.65, s4End + 3.15],
    [0.01, 0.78, 0.78, 0.01],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const handFormPhase = interpolate(t, [s4End + 2.75, s4End + 3.6], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // SCENE 6: Open Hand at bottom + golden stardust rising (delayed 0.5s so closing text settles cleanly)
  const s6Opacity = interpolate(
    t,
    [s5End - 0.1, s5End + 0.3, s6End + 2.2],
    [0, 1, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const riseProgress = interpolate(t, [s5End + 0.5, s6End + 2.0], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // 54 deterministic particles with varied speeds & sizes
  const particles = useMemo(() => {
    return Array.from({ length: 54 }, (_, i) => ({
      angle: seeded(i * 3 + 1) * Math.PI * 2,
      zSpread: (seeded(i * 3 + 2) - 0.5) * 3.5,
      speedMult: 0.65 + seeded(i * 5 + 1) * 1.45,
      dist: 1.8 + seeded(i * 5 + 2) * 3.4,
      xOff: (seeded(i * 7 + 1) - 0.5) * 2.4,
      r: 0.04 + seeded(i * 7 + 2) * 0.085,
    }));
  }, []);

  return (
    <ThreeCanvas
      width={width}
      height={height}
      camera={{ position: [0, 0.2, 8.6], fov: 42 }}
      style={{ backgroundColor: "transparent" }}
    >
      <CameraRig scenes={scenes} shakeX={shakeX} shakeY={shakeY} />

      <ambientLight intensity={0.95} color="#FFF8F0" />
      <directionalLight position={[6, 8, 6]} intensity={1.75} color="#FFF5E8" />
      <directionalLight position={[-5, 3, -3]} intensity={0.85} color="#DCEEF8" />

      {/* SCENE 1: Hand3D with warm pulsing ember glow & rising embers */}
      {s1Opacity > 0.01 && (
        <group>
          <Hand3D
            position={[0, -0.15, 0.2]}
            rotation={[0.25, t * 0.55, Math.PI - 0.1]}
            scale={0.85}
            opacity={s1Opacity}
            pressProgress={0.1}
          />
          <pointLight
            position={[0, 0, 0.6]}
            color="#E85D2A"
            intensity={1.2 + Math.sin(t * 5) * 0.5}
            distance={4}
          />
          {particles.slice(0, 18).map((p, idx) => {
            const y = ((t * p.speedMult * 0.7 + idx * 0.2) % 3.2) - 0.8;
            return (
              <mesh key={idx} position={[p.xOff * 0.65, y, 0.5]}>
                <sphereGeometry args={[p.r, 10, 10]} />
                <meshStandardMaterial
                  color="#F7B32B"
                  emissive="#E85D2A"
                  emissiveIntensity={2.0}
                  transparent
                  opacity={s1Opacity * (1 - (y + 0.8) / 3.2)}
                />
              </mesh>
            );
          })}
        </group>
      )}

      {/* SCENE 2: Big Bang -> Coherent Streams of H Atoms flying onto Hand3D */}
      {s2Opacity > 0.01 && (
        <group>
          <Hand3D
            position={[0, -0.2, 0]}
            rotation={[0.22, 0.15, Math.PI - 0.08]}
            scale={0.78}
            opacity={s2Opacity * 0.68}
          />
          {/* Coherent stream of H atoms flying from outer universe inward onto hand */}
          {particles.slice(0, 20).map((p, idx) => {
            const startR = 3.2 + (idx % 3) * 0.5;
            const endR = 0.2 + (idx % 4) * 0.16;
            const r = interpolate(bigBangFly, [0, 1], [startR, endR]);
            return (
              <mesh
                key={idx}
                position={[
                  Math.cos(p.angle) * r,
                  Math.sin(p.angle) * r - 0.15,
                  0.35,
                ]}
              >
                <sphereGeometry args={[0.1, 16, 16]} />
                <meshStandardMaterial
                  color="#FFFDF9"
                  emissive="#F7B32B"
                  emissiveIntensity={1.1}
                  transparent
                  opacity={s2Opacity}
                />
              </mesh>
            );
          })}
        </group>
      )}

      {/* SCENE 3: 3D Clay Stepped Onion Star Cross-Section (face-on with gentle tilt) */}
      {s3Opacity > 0.01 && (
        <group rotation={[0.18, Math.sin(t * 0.8) * 0.22, 0]} scale={0.58}>
          {ONION_LAYERS.map((layer, idx) => {
            const isLit = fusionLayerProgress >= idx;
            return (
              <mesh
                key={layer.label}
                position={[0, 0, layer.z]}
                rotation={[Math.PI / 2, 0, 0]}
              >
                <cylinderGeometry
                  args={[layer.radius, layer.radius, layer.depth, 64]}
                />
                <meshStandardMaterial
                  color={layer.color}
                  emissive={layer.emissive}
                  emissiveIntensity={isLit ? layer.glow : 0.05}
                  roughness={layer.label === "Fe" ? 0.2 : 0.34}
                  metalness={layer.label === "Fe" ? 0.45 : 0.08}
                  transparent
                  opacity={s3Opacity * (isLit ? 0.98 : 0.45)}
                />
              </mesh>
            );
          })}
        </group>
      )}

      {/* SCENE 4: Supernova Collapse -> Explosive Multi-Shockwave + 54 Particles */}
      {s4Opacity > 0.01 && (
        <group>
          <Starfield3D opacity={s4Opacity * 0.75} frame={frame} fps={fps} />
          {starCoreScale > 0.02 && (
            <group scale={starCoreScale}>
              <mesh>
                <sphereGeometry args={[1, 36, 36]} />
                <meshStandardMaterial
                  color="#F7B32B"
                  emissive="#E85D2A"
                  emissiveIntensity={2.0}
                  transparent
                  opacity={s4Opacity}
                />
              </mesh>
              {/* Soft Outer Glow Halo */}
              <mesh scale={1.26}>
                <sphereGeometry args={[1, 32, 32]} />
                <meshBasicMaterial
                  color="#FFF6E0"
                  transparent
                  opacity={s4Opacity * 0.25}
                />
              </mesh>
            </group>
          )}
          {explodeProgress > 0.01 && (
            <>
              {/* 2 Thin Bright White-Orange Shockwaves expanding from 0.01 */}
              {[0, 0.15].map((delay, idx) => {
                const waveP = Math.max(
                  0,
                  Math.min(1, (explodeProgress - delay) / (1 - delay)),
                );
                if (waveP <= 0.005) return null;
                return (
                  <mesh
                    key={idx}
                    rotation={[idx * 0.35, idx * -0.25, 0]}
                    scale={0.01 + waveP * 4.8}
                  >
                    <torusGeometry args={[1, 0.014, 16, 96]} />
                    <meshBasicMaterial
                      color={idx === 0 ? "#FFFFFF" : "#F7B32B"}
                      toneMapped={false}
                      transparent
                      opacity={s4Opacity * Math.pow(1 - waveP, 1.35)}
                    />
                  </mesh>
                );
              })}
              {/* 54 Varied-Speed Supernova Debris Particles */}
              {particles.map((p, idx) => {
                const dist = explodeProgress * p.dist * p.speedMult * 1.35;
                const colors = ["#FFFDF9", "#F7B32B", "#EA580C", "#DC2626"];
                return (
                  <mesh
                    key={idx}
                    position={[
                      Math.cos(p.angle) * dist,
                      Math.sin(p.angle) * dist,
                      p.zSpread * explodeProgress,
                    ]}
                  >
                    <sphereGeometry args={[p.r * 1.45, 14, 14]} />
                    <meshStandardMaterial
                      color={colors[idx % 4]}
                      emissive={colors[idx % 4]}
                      emissiveIntensity={2.2}
                      transparent
                      opacity={s4Opacity * Math.max(0.2, 1 - explodeProgress * 0.45)}
                    />
                  </mesh>
                );
              })}
            </>
          )}
        </group>
      )}

      {/* SCENE 5: Swirling Dust Cloud -> Ringless Clay Planet -> Particle Stream to Hand3D */}
      {s5Opacity > 0.01 && (
        <group>
          {/* Swirling protoplanetary dust particles coalescing, then streaming to hand */}
          {particles.slice(0, 36).map((p, idx) => {
            const spinAngle = p.angle + t * 2.2 * p.speedMult;
            const radius = interpolate(
              dustGather,
              [0, 1],
              [2.6 + (idx % 3) * 0.4, 0.35],
            );
            const streamAlpha = interpolate(
              t,
              [s4End + 2.4, s4End + 3.4],
              [1, 0],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
            );
            if (streamAlpha <= 0.02) return null;
            return (
              <mesh
                key={idx}
                position={[
                  Math.cos(spinAngle) * radius,
                  Math.sin(spinAngle) * radius * 0.45,
                  Math.sin(spinAngle) * 0.5,
                ]}
              >
                <sphereGeometry args={[0.065, 12, 12]} />
                <meshStandardMaterial
                  color={idx % 2 === 0 ? "#E8962E" : "#C9B4A4"}
                  emissive="#E8962E"
                  emissiveIntensity={0.8}
                  transparent
                  opacity={s5Opacity * streamAlpha}
                />
              </mesh>
            );
          })}

          {/* Clean Clay Planet (no ambiguous green blobs) */}
          {planetScale > 0.02 && (
            <group scale={planetScale} rotation={[0.15, t * 0.5, 0]}>
              <mesh>
                <sphereGeometry args={[1, 44, 44]} />
                <meshStandardMaterial
                  color="#C96A4B"
                  roughness={0.36}
                  metalness={0.08}
                  transparent
                  opacity={s5Opacity}
                />
              </mesh>
              <mesh rotation={[0.2, 0.3, 0]} scale={[1.01, 0.22, 1.01]}>
                <sphereGeometry args={[1, 36, 20]} />
                <meshStandardMaterial
                  color="#E8962E"
                  roughness={0.4}
                  transparent
                  opacity={s5Opacity * 0.55}
                />
              </mesh>
            </group>
          )}

          {/* Smooth 0.5s Hand3D Assembly */}
          {handFormPhase > 0.02 && (
            <Hand3D
              position={[0, -0.2, 0.2]}
              rotation={[0.22, 0.15, Math.PI - 0.1]}
              scale={0.45 + handFormPhase * 0.4}
              opacity={s5Opacity * handFormPhase}
              pressProgress={0.1}
            />
          )}
        </group>
      )}

      {/* SCENE 6: Open Hand at bottom + Golden Stardust Rising along outer lanes */}
      {s6Opacity > 0.01 && (
        <group>
          <Starfield3D
            opacity={s6Opacity * riseProgress}
            frame={frame}
            fps={fps}
          />
          <Hand3D
            position={[0, -1.25, 0.3]}
            rotation={[-0.35, 0.1, Math.PI]}
            scale={0.72}
            opacity={s6Opacity * (1 - riseProgress * 0.35)}
          />
          {particles.slice(0, 18).map((p, idx) => {
            const py = -0.8 + riseProgress * (2.2 + p.dist * 0.85);
            const sideSign = idx % 2 === 0 ? 1 : -1;
            const px = sideSign * (0.55 + Math.abs(p.xOff) * (0.65 + riseProgress * 0.9));
            return (
              <mesh key={idx} position={[px, py, 0.2]}>
                <sphereGeometry args={[p.r * 1.1, 12, 12]} />
                <meshStandardMaterial
                  color="#F7B32B"
                  emissive="#F7B32B"
                  emissiveIntensity={2.0}
                  transparent
                  opacity={s6Opacity * 0.65}
                />
              </mesh>
            );
          })}
        </group>
      )}
    </ThreeCanvas>
  );
};
