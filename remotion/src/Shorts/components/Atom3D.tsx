import React, { useMemo } from "react";

interface Atom3DProps {
  position: [number, number, number];
  scale?: number;
  primaryColor: string;
  coreColor: string;
  frame: number;
  fps: number;
  repelIntensity?: number;
}

const ORBIT_CONFIGS = [
  { tiltX: 0.9, tiltY: 0.3, tiltZ: 0.2, radius: 1.55, speed: 2.2, phase: 0 },
  {
    tiltX: -0.7,
    tiltY: 1.0,
    tiltZ: 0.4,
    radius: 1.72,
    speed: -1.8,
    phase: 2.1,
  },
  {
    tiltX: 0.25,
    tiltY: -0.85,
    tiltZ: 1.1,
    radius: 1.9,
    speed: 1.5,
    phase: 4.2,
  },
];

const NUCLEUS_OFFSETS: Array<[number, number, number]> = [
  [0, 0, 0],
  [0.18, 0.14, 0.08],
  [-0.17, 0.12, -0.1],
  [0.12, -0.18, -0.09],
  [-0.14, -0.13, 0.15],
  [0.04, 0.06, -0.2],
  [-0.05, -0.04, 0.21],
];

export const Atom3D: React.FC<Atom3DProps> = ({
  position,
  scale = 1,
  primaryColor,
  coreColor,
  frame,
  fps,
  repelIntensity = 0,
}) => {
  const t = frame / fps;
  const pulse = 1 + Math.sin(t * 4.5) * 0.04 + repelIntensity * 0.14;

  return (
    <group position={position} scale={scale}>
      {/* Glowing Nucleus Cluster */}
      <group rotation={[t * 0.7, t * 1.1, 0]} scale={pulse}>
        {NUCLEUS_OFFSETS.map((offset, idx) => (
          <mesh key={idx} position={offset}>
            <sphereGeometry args={[0.17, 24, 24]} />
            <meshStandardMaterial
              color={idx % 2 === 0 ? coreColor : primaryColor}
              emissive={idx % 2 === 0 ? coreColor : primaryColor}
              emissiveIntensity={1.4 + repelIntensity * 1.2}
              roughness={0.2}
              metalness={0.5}
            />
          </mesh>
        ))}
        <pointLight
          color={coreColor}
          intensity={2.4 + repelIntensity * 2.5}
          distance={6}
        />
      </group>

      {/* Orbital Rings & Electrons */}
      {ORBIT_CONFIGS.map((orbit, idx) => {
        const angle = t * orbit.speed + orbit.phase;
        const ex = Math.cos(angle) * orbit.radius;
        const ey = Math.sin(angle) * orbit.radius;

        return (
          <group
            key={idx}
            rotation={[orbit.tiltX, orbit.tiltY, orbit.tiltZ + t * 0.15]}
          >
            <mesh>
              <torusGeometry args={[orbit.radius, 0.018, 16, 96]} />
              <meshStandardMaterial
                color={primaryColor}
                emissive={primaryColor}
                emissiveIntensity={0.6 + repelIntensity * 0.8}
                transparent
                opacity={0.55}
              />
            </mesh>
            <mesh position={[ex, ey, 0]}>
              <sphereGeometry args={[0.1, 20, 20]} />
              <meshStandardMaterial
                color="#F8FAFC"
                emissive={primaryColor}
                emissiveIntensity={2.6 + repelIntensity * 1.5}
              />
            </mesh>
          </group>
        );
      })}

      {/* Outer Electron Cloud Shell */}
      <mesh scale={1 + repelIntensity * 0.1}>
        <sphereGeometry args={[2.08, 32, 32]} />
        <meshStandardMaterial
          color={primaryColor}
          emissive={primaryColor}
          emissiveIntensity={0.25 + repelIntensity * 0.5}
          transparent
          opacity={0.08 + repelIntensity * 0.12}
          wireframe
        />
      </mesh>
    </group>
  );
};

interface MolecularLatticeProps {
  yPosition: number;
  color: string;
  opacity: number;
  frame: number;
  fps: number;
}

export const MolecularLattice: React.FC<MolecularLatticeProps> = ({
  yPosition,
  color,
  opacity,
  frame,
  fps,
}) => {
  const t = frame / fps;

  const nodes = useMemo(() => {
    const pts: Array<[number, number, number]> = [];
    const spacing = 1.05;
    for (let gx = -2; gx <= 2; gx++) {
      for (let gz = -2; gz <= 2; gz++) {
        const offsetX = gz % 2 === 0 ? 0 : spacing * 0.5;
        pts.push([gx * spacing + offsetX, 0, gz * spacing * 0.86]);
      }
    }
    return pts;
  }, []);

  if (opacity <= 0.01) {
    return null;
  }

  return (
    <group position={[0, yPosition, 0]}>
      {nodes.map(([x, , z], idx) => {
        const waveY = Math.sin(t * 2.4 + x * 0.9 + z * 0.7) * 0.08;
        return (
          <mesh key={idx} position={[x, waveY, z]}>
            <icosahedronGeometry args={[0.24, 1]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={0.85}
              roughness={0.25}
              metalness={0.7}
              transparent
              opacity={opacity}
            />
          </mesh>
        );
      })}
    </group>
  );
};

interface RepulsionFieldProps {
  intensity: number;
  frame: number;
  fps: number;
}

export const RepulsionField: React.FC<RepulsionFieldProps> = ({
  intensity,
  frame,
  fps,
}) => {
  if (intensity <= 0.02) {
    return null;
  }

  const t = frame / fps;
  const rings = [0, 1, 2];

  return (
    <group position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
      {rings.map((idx) => {
        const cycle = (t * 1.4 + idx * 0.33) % 1;
        const radius = 0.4 + cycle * 2.3;
        const ringOpacity = (1 - cycle) * intensity * 0.9;
        return (
          <mesh key={idx} scale={[radius, radius, 1]}>
            <torusGeometry args={[1, 0.03, 12, 64]} />
            <meshStandardMaterial
              color="#F59E0B"
              emissive="#F59E0B"
              emissiveIntensity={2.5}
              transparent
              opacity={ringOpacity}
            />
          </mesh>
        );
      })}
    </group>
  );
};
