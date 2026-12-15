import React, { useMemo } from "react";

interface Eye3DProps {
  position?: [number, number, number];
  scale?: number;
  opacity?: number;
  lookOffset?: [number, number]; // [-1..1, -1..1]
  eyelidClose?: number; // 0 = wide open, 1 = closed
}

export const Eye3D: React.FC<Eye3DProps> = ({
  position = [0, 0, 0],
  scale = 1,
  opacity = 1,
  lookOffset = [0, 0],
  eyelidClose = 0,
}) => {
  if (opacity <= 0.01) {
    return null;
  }

  const yaw = lookOffset[0] * 0.35;
  const pitch = -lookOffset[1] * 0.25;

  // Upper eyelid rotates down from -1.05 rad to -0.02 rad when closing
  const upperLidRot = -1.05 + eyelidClose * 1.03;
  // Lower eyelid rotates up from 1.05 rad to 0.02 rad when closing
  const lowerLidRot = 1.05 - eyelidClose * 1.03;

  return (
    <group position={position} scale={scale}>
      {/* Eyeball & Iris/Pupil Group */}
      <group rotation={[pitch, yaw, 0]}>
        {/* Sclera */}
        <mesh>
          <sphereGeometry args={[0.92, 48, 48]} />
          <meshStandardMaterial
            color="#FAF3EE"
            roughness={0.25}
            metalness={0.04}
            transparent
            opacity={opacity}
          />
        </mesh>

        {/* Iris */}
        <mesh position={[0, 0, 0.84]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.42, 0.42, 0.1, 48]} />
          <meshStandardMaterial
            color="#C97A2E"
            roughness={0.3}
            transparent
            opacity={opacity}
          />
        </mesh>

        {/* Pupil */}
        <mesh position={[0, 0, 0.89]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.2, 0.2, 0.08, 36]} />
          <meshStandardMaterial
            color="#1E1B18"
            roughness={0.18}
            transparent
            opacity={opacity}
          />
        </mesh>

        {/* Glossy Catchlight */}
        <mesh position={[0.14, 0.14, 0.94]}>
          <sphereGeometry args={[0.075, 16, 16]} />
          <meshStandardMaterial
            color="#FFFFFF"
            emissive="#FFFFFF"
            emissiveIntensity={0.8}
            transparent
            opacity={opacity}
          />
        </mesh>
      </group>

      {/* Upper Clay Eyelid */}
      <mesh rotation={[upperLidRot, 0, 0]} scale={[1.03, 1.03, 1.03]}>
        <sphereGeometry
          args={[0.95, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.52]}
        />
        <meshStandardMaterial
          color="#ECC3AA"
          roughness={0.42}
          side={2}
          transparent
          opacity={opacity}
        />
      </mesh>

      {/* Lower Clay Eyelid */}
      <mesh rotation={[lowerLidRot, 0, 0]} scale={[1.02, 1.02, 1.02]}>
        <sphereGeometry
          args={[0.95, 40, 24, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52]}
        />
        <meshStandardMaterial
          color="#E5B69A"
          roughness={0.44}
          side={2}
          transparent
          opacity={opacity}
        />
      </mesh>
    </group>
  );
};

interface Sun3DProps {
  position?: [number, number, number];
  scale?: number;
  opacity?: number;
  dimmed?: boolean;
  frame: number;
  fps: number;
}

export const Sun3D: React.FC<Sun3DProps> = ({
  position = [0, 0, 0],
  scale = 1,
  opacity = 1,
  dimmed = false,
  frame,
  fps,
}) => {
  if (opacity <= 0.01) {
    return null;
  }

  const t = frame / fps;
  const pulse = 1 + Math.sin(t * 3.5) * 0.03;

  return (
    <group position={position} scale={scale * pulse}>
      <mesh>
        <sphereGeometry args={[1, 48, 48]} />
        <meshStandardMaterial
          color={dimmed ? "#D4A383" : "#E8962E"}
          emissive={dimmed ? "#C48A64" : "#F59E0B"}
          emissiveIntensity={dimmed ? 0.15 : 0.95}
          roughness={0.28}
          transparent
          opacity={dimmed ? opacity * 0.42 : opacity}
        />
      </mesh>

      {/* Soft Corona Halo */}
      {!dimmed && (
        <mesh scale={1.18}>
          <sphereGeometry args={[1, 32, 32]} />
          <meshStandardMaterial
            color="#FBD9C4"
            emissive="#E8962E"
            emissiveIntensity={0.5}
            transparent
            opacity={opacity * 0.22}
          />
        </mesh>
      )}
    </group>
  );
};

interface Earth3DProps {
  position?: [number, number, number];
  scale?: number;
  opacity?: number;
  frame: number;
  fps: number;
}

export const Earth3D: React.FC<Earth3DProps> = ({
  position = [0, 0, 0],
  scale = 1,
  opacity = 1,
  frame,
  fps,
}) => {
  if (opacity <= 0.01) {
    return null;
  }

  const t = frame / fps;
  const patches: Array<[number, number, number, number]> = [
    [0.25, 0.35, 0.85, 0.32],
    [-0.45, 0.15, 0.82, 0.26],
    [0.15, -0.45, 0.78, 0.28],
    [-0.2, 0.55, -0.75, 0.3],
  ];

  return (
    <group position={position} scale={scale} rotation={[0.15, t * 0.5, 0]}>
      <mesh>
        <sphereGeometry args={[1, 40, 40]} />
        <meshStandardMaterial
          color="#2E6F9E"
          roughness={0.35}
          transparent
          opacity={opacity}
        />
      </mesh>
      {patches.map(([x, y, z, r], idx) => (
        <mesh key={idx} position={[x, y, z]}>
          <sphereGeometry args={[r, 20, 20]} />
          <meshStandardMaterial
            color="#6E9B74"
            roughness={0.45}
            transparent
            opacity={opacity}
          />
        </mesh>
      ))}
    </group>
  );
};

const seeded = (n: number): number => {
  const x = Math.sin(n * 91.345 + 17.123) * 47583.145;
  return x - Math.floor(x);
};

export const Starfield3D: React.FC<{
  opacity: number;
  frame: number;
  fps: number;
}> = ({ opacity, frame, fps }) => {
  const t = frame / fps;

  const stars = useMemo(() => {
    return Array.from({ length: 120 }, (_, i) => ({
      x: (seeded(i * 4 + 1) - 0.5) * 14,
      y: (seeded(i * 4 + 2) - 0.5) * 20,
      z: -3 - seeded(i * 4 + 3) * 6,
      r: 0.02 + seeded(i * 4 + 4) * 0.045,
      phase: seeded(i * 7) * 6.28,
    }));
  }, []);

  if (opacity <= 0.01) {
    return null;
  }

  return (
    <group>
      {stars.map((s, idx) => {
        const twinkle = 0.65 + Math.sin(t * 3 + s.phase) * 0.35;
        return (
          <mesh key={idx} position={[s.x, s.y, s.z]}>
            <sphereGeometry args={[s.r, 8, 8]} />
            <meshStandardMaterial
              color="#F8FAFC"
              emissive="#E2E8F0"
              emissiveIntensity={1.4 * twinkle}
              transparent
              opacity={opacity * twinkle}
            />
          </mesh>
        );
      })}
    </group>
  );
};
