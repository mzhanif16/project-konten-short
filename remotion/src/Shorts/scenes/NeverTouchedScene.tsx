import React, { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Atom3D, MolecularLattice, RepulsionField } from "../components/Atom3D";

const seededValue = (seed: number): number => {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const CameraRig: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const camera = useThree((state) => state.camera);

  const t = frame / fps;

  // Motivated camera trajectory:
  // Act 1 (0-6s): Macro view orbiting smoothly
  // Act 2 (6-14s): Diving into cellular/molecular lattice
  // Act 3 (14-24s): Deep atomic zoom
  // Act 4 (24-34s): Dynamic side-angle repulsion view
  // Act 5 (34-40.5s): Hero pull-back revealing nanoscale gap
  const camZ = interpolate(
    t,
    [0, 5.5, 13.5, 18, 25, 34, 40.5],
    [9.2, 6.8, 5.6, 7.2, 7.6, 6.4, 8.2],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );

  const camY = interpolate(
    t,
    [0, 5.5, 13.5, 25, 34, 40.5],
    [2.1, 1.3, 1.8, 0.35, 0.85, 1.15],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );

  const orbitX = Math.sin(t * 0.35) * 1.15;

  camera.position.set(orbitX, camY, camZ);
  camera.lookAt(0, 0, 0);

  return null;
};

const AmbientDust: React.FC<{ frame: number; fps: number }> = ({
  frame,
  fps,
}) => {
  const t = frame / fps;
  const particles = useMemo(() => {
    return Array.from({ length: 42 }, (_, i) => ({
      x: (seededValue(i * 3 + 1) - 0.5) * 14,
      y: (seededValue(i * 3 + 2) - 0.5) * 14,
      z: (seededValue(i * 3 + 3) - 0.5) * 10 - 2,
      size: 0.025 + seededValue(i * 7) * 0.035,
      speed: 0.3 + seededValue(i * 11) * 0.5,
    }));
  }, []);

  return (
    <group>
      {particles.map((p, idx) => (
        <mesh
          key={idx}
          position={[
            p.x + Math.sin(t * p.speed + idx) * 0.25,
            p.y + Math.cos(t * p.speed * 0.8 + idx) * 0.25,
            p.z,
          ]}
        >
          <sphereGeometry args={[p.size, 8, 8]} />
          <meshStandardMaterial
            color={idx % 3 === 0 ? "#F59E0B" : "#22D3EE"}
            emissive={idx % 3 === 0 ? "#F59E0B" : "#22D3EE"}
            emissiveIntensity={1.5}
            transparent
            opacity={0.55}
          />
        </mesh>
      ))}
    </group>
  );
};

export const NeverTouchedScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const t = frame / fps;

  // Act 1: Macro contact slabs (0s -> 7.5s)
  const macroOpacity = interpolate(t, [0, 5.5, 7.8], [1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const macroUpperY = interpolate(t, [0, 3.2, 5.5], [2.4, 0.85, 0.72], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // Act 2: Molecular Lattice (5.2s -> 15s)
  const latticeOpacity = interpolate(t, [5.0, 6.8, 12.8, 15.0], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const latticeGap = interpolate(t, [6.0, 12.5], [1.9, 0.85], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.quad),
  });

  // Act 3-5: Atomic Scale & Electromagnetic Repulsion (13.5s -> 40.5s)
  const atomScale = interpolate(t, [13.5, 16.0], [0.001, 1.0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.back(1.4)),
  });

  // Atoms approach at 25s, repel and hover at 28s+
  const atomSeparation = interpolate(
    t,
    [14.0, 24.5, 27.6, 29.5, 34.0, 40.5],
    [2.35, 2.2, 1.48, 1.88, 1.78, 1.82],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );

  const repelIntensity = interpolate(
    t,
    [25.5, 27.8, 30.5, 35.0, 40.5],
    [0, 1, 0.75, 0.55, 0.65],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  return (
    <ThreeCanvas
      width={width}
      height={height}
      camera={{ position: [0, 2.1, 9.2], fov: 44 }}
      style={{ backgroundColor: "transparent" }}
    >
      <CameraRig />

      {/* Three-Point & Rim Lighting */}
      <ambientLight intensity={0.35} />
      <directionalLight position={[5, 8, 6]} intensity={1.8} color="#E2E8F0" />
      <pointLight position={[-5, 3, -3]} intensity={2.2} color="#22D3EE" />
      <pointLight position={[5, -3, -4]} intensity={2.0} color="#F59E0B" />

      {/* Precision Laboratory Floor Grid */}
      <gridHelper
        args={[24, 24, "#1E293B", "#0F172A"]}
        position={[0, -3.6, 0]}
      />

      <AmbientDust frame={frame} fps={fps} />

      {/* ACT 1: Macro Illusion of Contact */}
      {macroOpacity > 0.01 && (
        <group>
          {/* Upper Hand/Object Proxy Sphere */}
          <mesh position={[0, macroUpperY, 0]} rotation={[t * 0.2, t * 0.4, 0]}>
            <sphereGeometry args={[1.15, 48, 48]} />
            <meshStandardMaterial
              color="#0F172A"
              emissive="#22D3EE"
              emissiveIntensity={0.22}
              metalness={0.85}
              roughness={0.2}
              transparent
              opacity={macroOpacity}
            />
          </mesh>
          {/* Lower Surface Slab */}
          <mesh position={[0, -1.05, 0]}>
            <cylinderGeometry args={[2.5, 2.7, 0.35, 64]} />
            <meshStandardMaterial
              color="#111827"
              emissive="#F59E0B"
              emissiveIntensity={0.14}
              metalness={0.8}
              roughness={0.28}
              transparent
              opacity={macroOpacity}
            />
          </mesh>
        </group>
      )}

      {/* ACT 2: Cellular / Molecular Lattice */}
      <MolecularLattice
        yPosition={latticeGap}
        color="#22D3EE"
        opacity={latticeOpacity}
        frame={frame}
        fps={fps}
      />
      <MolecularLattice
        yPosition={-latticeGap}
        color="#F59E0B"
        opacity={latticeOpacity}
        frame={frame}
        fps={fps}
      />

      {/* ACT 3-5: Dual Repelling Atoms */}
      {atomScale > 0.01 && (
        <group scale={atomScale}>
          <Atom3D
            position={[0, atomSeparation, 0]}
            primaryColor="#22D3EE"
            coreColor="#38BDF8"
            frame={frame}
            fps={fps}
            repelIntensity={repelIntensity}
          />
          <Atom3D
            position={[0, -atomSeparation, 0]}
            primaryColor="#F59E0B"
            coreColor="#FB923C"
            frame={frame}
            fps={fps}
            repelIntensity={repelIntensity}
          />
          <RepulsionField
            intensity={repelIntensity}
            frame={frame}
            fps={fps}
          />
        </group>
      )}
    </ThreeCanvas>
  );
};
