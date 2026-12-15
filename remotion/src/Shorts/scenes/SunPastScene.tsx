import React from "react";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import {
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Hand3D } from "../components/EditorialObjects3D";
import {
  Earth3D,
  Eye3D,
  Starfield3D,
  Sun3D,
} from "../components/SunObjects3D";
import type { SceneTiming } from "./EditorialTouchScene";

interface SunPastSceneProps {
  scenes: SceneTiming[];
}

const CameraRig: React.FC<{ scenes: SceneTiming[] }> = ({ scenes }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const camera = useThree((s) => s.camera);
  const t = frame / fps;

  const s1End = scenes[0]?.endSec ?? 4.0;
  const s2End = scenes[1]?.endSec ?? 9.0;
  const s3End = scenes[2]?.endSec ?? 14.0;
  const s4End = scenes[3]?.endSec ?? 20.0;
  const s5End = scenes[4]?.endSec ?? 26.0;
  const s6End = scenes[5]?.endSec ?? 30.0;

  // Dolly-in during Scene 1, zoom-out during Scene 4 night sky
  const camZ = interpolate(
    t,
    [0, s1End, s2End, s3End, s4End - 0.5, s5End, s6End],
    [8.8, 7.1, 8.4, 7.8, 10.2, 8.2, 7.6],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );

  const camY = interpolate(
    t,
    [0, s1End, s2End, s3End, s4End, s5End, s6End],
    [0.2, 0.15, 0.0, 0.15, 0.25, 0.1, 0.15],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  camera.position.set(0, camY, camZ);
  camera.lookAt(0, 0, 0);
  return null;
};

export const SunPastScene: React.FC<SunPastSceneProps> = ({ scenes }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const t = frame / fps;

  const s1End = scenes[0]?.endSec ?? 4.0;
  const s2End = scenes[1]?.endSec ?? 9.0;
  const s3End = scenes[2]?.endSec ?? 14.0;
  const s4End = scenes[3]?.endSec ?? 20.0;
  const s5End = scenes[4]?.endSec ?? 26.0;

  // SCENE 1: Eye3D spring scale-in + floating + Sun behind
  const s1Opacity = interpolate(t, [0, s1End - 0.25, s1End + 0.25], [1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const eyeSpring = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 140, mass: 0.9 },
  });
  const s1FloatY = Math.sin(t * 2.5) * 0.1;

  // SCENE 2: Sun (top-left) -> Linear Light Particle -> Earth (bottom-right)
  const s2Opacity = interpolate(
    t,
    [s1End - 0.1, s1End + 0.3, s2End - 0.25, s2End + 0.25],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const travelLinear = interpolate(t, [s1End + 0.3, s2End - 0.3], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.linear,
  });
  const sunPos2: [number, number, number] = [-1.45, 1.35, -0.4];
  const earthPos2: [number, number, number] = [1.45, -1.25, 0];

  // SCENE 3: Two Suns ("now" silhouette vs "8 min ago" glowing) + Eye looking at glowing sun
  const s3Opacity = interpolate(
    t,
    [s2End - 0.1, s2End + 0.3, s3End - 0.25, s3End + 0.25],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const s3Shift = interpolate(t, [s2End + 0.6, s2End + 2.2], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const s3LookX = interpolate(t, [s2End + 1.5, s2End + 2.8], [0, 0.75], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // SCENE 4: Night Sky Starfield + Sirius & Polaris -> Small Eye at Bottom
  const s4Opacity = interpolate(
    t,
    [s3End - 0.1, s3End + 0.5, s4End - 0.3, s4End + 0.3],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const siriusGlow = interpolate(t, [s3End + 0.8, s3End + 1.5], [0.2, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const polarisGlow = interpolate(t, [s3End + 2.3, s3End + 3.0], [0.2, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // SCENE 5: Hand enters from bottom + Eye behind
  const s5Opacity = interpolate(
    t,
    [s4End - 0.1, s4End + 0.35, s5End - 0.25, s5End + 0.25],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const handEnterY = interpolate(t, [s4End + 0.2, s4End + 1.5], [-2.5, -0.72], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // SCENE 6: Closing — Eye slowly closes eyelids, then fades to clean peach
  const s6Opacity = interpolate(
    t,
    [s5End - 0.1, s5End + 0.25, s5End + 1.8, s5End + 2.3],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const eyelidClose = interpolate(t, [s5End + 0.3, s5End + 1.4], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

  return (
    <ThreeCanvas
      width={width}
      height={height}
      camera={{ position: [0, 0.2, 8.8], fov: 42 }}
      style={{ backgroundColor: "transparent" }}
    >
      <CameraRig scenes={scenes} />

      <ambientLight intensity={0.95} color="#FFF8F0" />
      <directionalLight position={[6, 8, 6]} intensity={1.7} color="#FFF5E8" />
      <directionalLight position={[-5, 3, -3]} intensity={0.8} color="#DCEEF8" />

      {/* SCENE 1: Clay Eye 3D + Glowing Sun Behind */}
      {s1Opacity > 0.01 && (
        <group>
          <Sun3D
            position={[0.7, 0.85, -2.4]}
            scale={1.85}
            opacity={s1Opacity}
            frame={frame}
            fps={fps}
          />
          <Eye3D
            position={[0, s1FloatY, 0.4]}
            scale={0.3 + eyeSpring * 0.72}
            opacity={s1Opacity}
            lookOffset={[Math.sin(t * 1.4) * 0.25, 0.1]}
          />
        </group>
      )}

      {/* SCENE 2: Sun (top-left) -> Linear Light Particle -> Earth (bottom-right) */}
      {s2Opacity > 0.01 && (
        <group>
          <Sun3D
            position={sunPos2}
            scale={1.05}
            opacity={s2Opacity}
            frame={frame}
            fps={fps}
          />
          <Earth3D
            position={earthPos2}
            scale={0.62}
            opacity={s2Opacity}
            frame={frame}
            fps={fps}
          />
          {/* Linearly moving light particle + fading trail */}
          {[0, 0.05, 0.1, 0.15].map((lag, idx) => {
            const p = Math.max(0, Math.min(1, travelLinear - lag));
            const px = sunPos2[0] + (earthPos2[0] - sunPos2[0]) * p;
            const py = sunPos2[1] + (earthPos2[1] - sunPos2[1]) * p;
            const pz = sunPos2[2] + (earthPos2[2] - sunPos2[2]) * p;
            const radius = 0.14 - idx * 0.025;
            return (
              <mesh key={idx} position={[px, py, pz]}>
                <sphereGeometry args={[radius, 20, 20]} />
                <meshStandardMaterial
                  color="#FFFDF9"
                  emissive="#E8962E"
                  emissiveIntensity={2.2 - idx * 0.45}
                  transparent
                  opacity={s2Opacity * (1 - idx * 0.24)}
                />
              </mesh>
            );
          })}
        </group>
      )}

      {/* SCENE 3: Two Suns ("now" silhouette vs "8 min ago" glowing) + Eye */}
      {s3Opacity > 0.01 && (
        <group>
          {/* Dim Silhouette Sun ("now") */}
          <Sun3D
            position={[-0.65, 1.05, -2.2]}
            scale={1.05}
            opacity={s3Opacity}
            dimmed
            frame={frame}
            fps={fps}
          />
          {/* Bright Glowing Sun ("8 min ago") shifting behind/beside */}
          <Sun3D
            position={[-0.65 + s3Shift * 1.85, 1.05 - s3Shift * 0.2, -1.7]}
            scale={1.12}
            opacity={s3Opacity}
            frame={frame}
            fps={fps}
          />
          <Eye3D
            position={[0, -0.85, 0.3]}
            scale={0.92}
            opacity={s3Opacity}
            lookOffset={[s3LookX, 0.45]}
          />
        </group>
      )}

      {/* SCENE 4: Night Sky Starfield + Sirius & Polaris -> Small Eye */}
      {s4Opacity > 0.01 && (
        <group>
          <Starfield3D opacity={s4Opacity} frame={frame} fps={fps} />
          {/* Sirius */}
          <mesh position={[-1.35, 1.45, -1.2]} scale={0.18 + siriusGlow * 0.16}>
            <sphereGeometry args={[1, 24, 24]} />
            <meshStandardMaterial
              color="#FFFDF9"
              emissive="#7DD3FC"
              emissiveIntensity={2.2 * siriusGlow}
              transparent
              opacity={s4Opacity}
            />
          </mesh>
          {/* Polaris */}
          <mesh position={[1.35, 2.05, -1.2]} scale={0.18 + polarisGlow * 0.18}>
            <sphereGeometry args={[1, 24, 24]} />
            <meshStandardMaterial
              color="#FFFDF9"
              emissive="#E8962E"
              emissiveIntensity={2.2 * polarisGlow}
              transparent
              opacity={s4Opacity}
            />
          </mesh>
          {/* Small Eye at bottom (above caption safe zone) */}
          <Eye3D
            position={[0, -1.05, 0.2]}
            scale={0.54}
            opacity={s4Opacity}
            lookOffset={[0, 0.65]}
          />
        </group>
      )}

      {/* SCENE 5: Hand enters from bottom (fingers pointing UP), Eye behind */}
      {s5Opacity > 0.01 && (
        <group>
          <Eye3D
            position={[0.35, 0.92, -0.8]}
            scale={0.76}
            opacity={s5Opacity}
            lookOffset={[-0.45, -0.55]}
          />
          <Hand3D
            position={[-0.45, handEnterY, 0.85]}
            rotation={[0.22, 0.28, Math.PI - 0.15]}
            scale={0.68}
            opacity={s5Opacity}
            pressProgress={0.15}
          />
        </group>
      )}

      {/* SCENE 6: Closing — Eye closes eyelids smoothly */}
      {s6Opacity > 0.01 && (
        <Eye3D
          position={[0, 0.1, 0.3]}
          scale={1.0}
          opacity={s6Opacity}
          eyelidClose={eyelidClose}
        />
      )}
    </ThreeCanvas>
  );
};
