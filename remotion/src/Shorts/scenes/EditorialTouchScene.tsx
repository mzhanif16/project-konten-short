import React from "react";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Atom3D, RepulsionField } from "../components/Atom3D";
import { Chair3D, Hand3D, Table3D } from "../components/EditorialObjects3D";

export interface SceneTiming {
  id: string;
  text: string;
  startSec: number;
  endSec: number;
}

interface EditorialTouchSceneProps {
  scenes: SceneTiming[];
}

const CameraRig: React.FC<{ scenes: SceneTiming[] }> = ({ scenes }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const camera = useThree((state) => state.camera);
  const t = frame / fps;

  const s1End = scenes[0]?.endSec ?? 3.7;
  const s2End = scenes[1]?.endSec ?? 9.4;
  const s3End = scenes[2]?.endSec ?? 13.8;
  const s4End = scenes[3]?.endSec ?? 18.4;
  const s5End = scenes[4]?.endSec ?? 24.0;
  const s6End = scenes[5]?.endSec ?? 29.8;

  const camZ = interpolate(
    t,
    [0, s1End, s2End, s3End, s4End, s5End, s6End],
    [8.4, 7.6, 8.0, 5.8, 7.2, 7.8, 8.2],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );

  const camY = interpolate(
    t,
    [0, s1End, s2End, s3End, s4End, s5End, s6End],
    [1.1, 0.7, 1.2, 0.4, 0.9, 0.4, 1.35],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );

  const camX = Math.sin(t * 0.4) * 0.65;
  camera.position.set(camX, camY, camZ);
  camera.lookAt(0, -0.25, 0);

  return null;
};

export const EditorialTouchScene: React.FC<EditorialTouchSceneProps> = ({
  scenes,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const t = frame / fps;

  const s1Start = scenes[0]?.startSec ?? 0;
  const s1End = scenes[0]?.endSec ?? 3.7;
  const s2End = scenes[1]?.endSec ?? 9.4;
  const s3End = scenes[2]?.endSec ?? 13.8;
  const s4End = scenes[3]?.endSec ?? 18.4;
  const s5End = scenes[4]?.endSec ?? 24.0;
  const s6End = scenes[5]?.endSec ?? 29.8;

  // SCENE 1: 3D Hand reaching down toward 3D Table (stopping just above)
  const s1Opacity = interpolate(
    t,
    [s1Start, s1End - 0.25, s1End + 0.3],
    [1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const handDropY = interpolate(
    t,
    [s1Start, s1Start + 1.8, s1End],
    [1.65, -0.05, -0.12],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    },
  );
  const handPress = interpolate(t, [s1Start, s1Start + 1.8], [0, 0.65], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // SCENE 2: 99.9% Empty Space — Giant Glass Shell + Tiny Amber Nucleus
  const s2Opacity = interpolate(
    t,
    [s1End - 0.1, s1End + 0.35, s2End - 0.25, s2End + 0.3],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  // SCENE 3: Zoom into Your Hand -> Atomic Level
  const s3Opacity = interpolate(
    t,
    [s2End - 0.1, s2End + 0.35, s3End - 0.25, s3End + 0.3],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const s3ZoomScale = interpolate(t, [s2End, s3End], [1.0, 1.48], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

  // SCENE 4: Atom Wrapped in Cloud of Negative Electrons
  const s4Opacity = interpolate(
    t,
    [s3End - 0.1, s3End + 0.35, s4End - 0.25, s4End + 0.3],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  // SCENE 5: Contrast Beat — Hand Atom vs Table Atom Repelling
  const s5Opacity = interpolate(
    t,
    [s4End - 0.1, s4End + 0.3, s5End - 0.25, s5End + 0.3],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const repelCycle = interpolate(
    t,
    [s4End, s4End + 1.4, s4End + 2.3, s5End],
    [2.35, 1.38, 1.92, 1.8],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );
  const repelStrength = interpolate(
    t,
    [s4End + 0.9, s4End + 1.45, s5End],
    [0, 1, 0.78],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  // SCENE 6: 3D Chair + Hovering Object (0.1 nm above your chair)
  const s6Opacity = interpolate(
    t,
    [s5End - 0.1, s5End + 0.35, s6End],
    [0, 1, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  return (
    <ThreeCanvas
      width={width}
      height={height}
      camera={{ position: [0, 1.1, 8.4], fov: 42 }}
      style={{ backgroundColor: "transparent" }}
    >
      <CameraRig scenes={scenes} />

      {/* Warm Studio Three-Point Lighting */}
      <ambientLight intensity={0.98} color="#FFF8F0" />
      <directionalLight position={[6, 9, 6]} intensity={1.75} color="#FFF5E8" />
      <directionalLight position={[-6, 4, -4]} intensity={0.85} color="#DCEEF8" />
      <pointLight position={[0, -2.5, 3]} intensity={0.55} color="#F5C7A9" />

      {/* SCENE 1: 3D Hand Reaching Toward 3D Table */}
      {s1Opacity > 0.01 && (
        <group>
          <Hand3D
            position={[0, handDropY, 0.1]}
            rotation={[0.08, Math.sin(t * 0.8) * 0.15, 0]}
            scale={1.08}
            opacity={s1Opacity}
            pressProgress={handPress}
          />
          {/* Tiny glowing gap indicator right under fingertip */}
          <mesh position={[-0.14, -1.42, 0.25]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.38 + Math.sin(t * 6) * 0.04, 0.025, 16, 48]} />
            <meshStandardMaterial
              color="#D94E41"
              emissive="#D94E41"
              emissiveIntensity={1.2}
              transparent
              opacity={s1Opacity}
            />
          </mesh>
          <Table3D position={[0, -1.68, 0]} opacity={s1Opacity} />
        </group>
      )}

      {/* SCENE 2: 99.9% Empty Space — Huge Outer Shell, Tiny Core */}
      {s2Opacity > 0.01 && (
        <group rotation={[0.2, t * 0.45, 0]}>
          <mesh>
            <sphereGeometry args={[2.05, 48, 48]} />
            <meshStandardMaterial
              color="#FAF3EE"
              roughness={0.1}
              metalness={0.08}
              transparent
              opacity={s2Opacity * 0.24}
            />
          </mesh>
          <mesh rotation={[Math.PI / 3, 0, 0]}>
            <torusGeometry args={[2.06, 0.018, 16, 96]} />
            <meshStandardMaterial
              color="#5A5552"
              transparent
              opacity={s2Opacity * 0.45}
            />
          </mesh>
          {/* Tiny Glowing Nucleus in the Dead Center */}
          <mesh scale={1 + Math.sin(t * 5) * 0.12}>
            <sphereGeometry args={[0.13, 24, 24]} />
            <meshStandardMaterial
              color="#D98A2B"
              emissive="#E09132"
              emissiveIntensity={1.4}
              transparent
              opacity={s2Opacity}
            />
          </mesh>
        </group>
      )}

      {/* SCENE 3: Zoom into Your Hand -> Atomic Level */}
      {s3Opacity > 0.01 && (
        <group scale={s3ZoomScale} position={[0, 0.25, 0]}>
          <Hand3D
            position={[0.15, 0.15, 0]}
            rotation={[0.22, -0.35 + t * 0.1, 0.12]}
            scale={1.15}
            opacity={s3Opacity}
            pressProgress={0.25}
          />
          {/* Emerging Atomic Nodes around Fingertip */}
          {[-0.45, 0.05, 0.42].map((ox, idx) => (
            <mesh
              key={idx}
              position={[
                ox,
                -1.05 + Math.sin(t * 4 + idx) * 0.08,
                0.55,
              ]}
            >
              <sphereGeometry args={[0.12, 20, 20]} />
              <meshStandardMaterial
                color="#D98A2B"
                emissive="#E09132"
                emissiveIntensity={1.2}
                transparent
                opacity={s3Opacity}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* SCENE 4: Atom Wrapped in Cloud of Negative Electrons */}
      {s4Opacity > 0.01 && (
        <group scale={1.1}>
          <Atom3D
            position={[0, 0, 0]}
            primaryColor="#5A5552"
            coreColor="#D98A2B"
            frame={frame}
            fps={fps}
            repelIntensity={0.2}
          />
        </group>
      )}

      {/* SCENE 5: Contrast Beat — Pressing Table, Electrons Repel */}
      {s5Opacity > 0.01 && (
        <group scale={0.92}>
          <Atom3D
            position={[0, repelCycle, 0]}
            primaryColor="#38BDF8"
            coreColor="#7DD3FC"
            frame={frame}
            fps={fps}
            repelIntensity={repelStrength}
          />
          <Atom3D
            position={[0, -repelCycle, 0]}
            primaryColor="#E09132"
            coreColor="#FBBF24"
            frame={frame}
            fps={fps}
            repelIntensity={repelStrength}
          />
          <RepulsionField
            intensity={repelStrength}
            frame={frame}
            fps={fps}
          />
        </group>
      )}

      {/* SCENE 6: Hovering 0.1 nm Above Your Chair */}
      {s6Opacity > 0.01 && (
        <group position={[0, -0.35, 0]} scale={0.78}>
          <Chair3D
            position={[0, -0.42, 0]}
            rotation={[0.14, -0.52 + Math.sin(t * 0.5) * 0.14, 0]}
            opacity={s6Opacity}
          />
          {/* Smooth 3D Hand Hovering Just Above Chair Seat */}
          <Hand3D
            position={[0.05, 0.68 + Math.sin(t * 3.0) * 0.06, 0.2]}
            rotation={[0.25, -0.35 + Math.sin(t * 0.5) * 0.12, 0.12]}
            scale={0.78}
            opacity={s6Opacity}
            pressProgress={0.55}
          />
          {/* Glowing Amber Nanoscale Gap Ring Between Hand & Chair Seat */}
          <mesh position={[0, -0.22, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.72, 0.025, 16, 48]} />
            <meshStandardMaterial
              color="#D98A2B"
              emissive="#E09132"
              emissiveIntensity={1.1}
              transparent
              opacity={s6Opacity}
            />
          </mesh>
        </group>
      )}
    </ThreeCanvas>
  );
};
