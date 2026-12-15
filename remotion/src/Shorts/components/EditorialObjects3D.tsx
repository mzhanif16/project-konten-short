import React from "react";

interface Hand3DProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  opacity?: number;
  pressProgress?: number; // 0 = relaxed open, 1 = reaching/hovering
}

interface FingerSpec {
  name: string;
  x: number;
  y: number;
  z: number;
  splayZ: number;
  baseRadius: number;
  lengths: [number, number, number];
  curls: [number, number, number];
}

const ANATOMICAL_FINGERS: FingerSpec[] = [
  {
    name: "index",
    x: -0.41,
    y: -0.34,
    z: 0.04,
    splayZ: -0.06,
    baseRadius: 0.105,
    lengths: [0.42, 0.28, 0.22],
    curls: [0.16, 0.18, 0.12],
  },
  {
    name: "middle",
    x: -0.13,
    y: -0.38,
    z: 0.06,
    splayZ: -0.01,
    baseRadius: 0.11,
    lengths: [0.47, 0.31, 0.23],
    curls: [0.13, 0.15, 0.1],
  },
  {
    name: "ring",
    x: 0.15,
    y: -0.35,
    z: 0.04,
    splayZ: 0.04,
    baseRadius: 0.102,
    lengths: [0.43, 0.28, 0.21],
    curls: [0.18, 0.2, 0.14],
  },
  {
    name: "pinky",
    x: 0.41,
    y: -0.28,
    z: 0.0,
    splayZ: 0.1,
    baseRadius: 0.088,
    lengths: [0.34, 0.22, 0.18],
    curls: [0.24, 0.24, 0.18],
  },
];

export const Hand3D: React.FC<Hand3DProps> = ({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  opacity = 1,
  pressProgress = 0,
}) => {
  if (opacity <= 0.01) {
    return null;
  }

  const skinColor = "#ECC3AA";
  const warmShadowColor = "#E3B295";
  const nailColor = "#F8E5D8";

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* Clean Short Rounded Wrist (does not collide with top headline) */}
      <mesh position={[0, 0.62, -0.02]}>
        <capsuleGeometry args={[0.31, 0.34, 24, 36]} />
        <meshStandardMaterial
          color={skinColor}
          roughness={0.44}
          metalness={0.03}
          transparent
          opacity={opacity}
        />
      </mesh>

      {/* Seamless Anatomical Palm */}
      <mesh position={[0, 0.08, 0]} scale={[1.06, 0.96, 0.4]}>
        <sphereGeometry args={[0.56, 48, 48]} />
        <meshStandardMaterial
          color={skinColor}
          roughness={0.42}
          metalness={0.03}
          transparent
          opacity={opacity}
        />
      </mesh>

      {/* Articulated 2-Joint Thumb clearly splayed outward (no palm collision) */}
      <group
        position={[-0.54, -0.02, 0.1]}
        rotation={[0.15, 0.1, -0.58 + pressProgress * 0.12]}
      >
        <mesh position={[0, -0.15, 0]}>
          <capsuleGeometry args={[0.115, 0.3, 24, 32]} />
          <meshStandardMaterial
            color={skinColor}
            roughness={0.4}
            transparent
            opacity={opacity}
          />
        </mesh>
        <group position={[0, -0.28, 0]} rotation={[0.12, 0, 0.16]}>
          <mesh position={[0, -0.12, 0]}>
            <capsuleGeometry args={[0.102, 0.24, 24, 32]} />
            <meshStandardMaterial
              color={warmShadowColor}
              roughness={0.38}
              transparent
              opacity={opacity}
            />
          </mesh>
        </group>
      </group>

      {/* Four Continuous Smooth 3-Phalanx Fingers (overlapping capsules = no gaps) */}
      {ANATOMICAL_FINGERS.map((f, idx) => {
        const pFactor = pressProgress * (idx === 0 ? 0.05 : 0.14);
        const c1 = f.curls[0] + pFactor;
        const c2 = f.curls[1] + pFactor * 0.7;
        const c3 = f.curls[2] + pFactor * 0.4;
        const [l1, l2, l3] = f.lengths;

        return (
          <group
            key={f.name}
            position={[f.x, f.y + 0.08, f.z]}
            rotation={[c1, 0, f.splayZ]}
          >
            {/* Proximal Phalanx */}
            <mesh position={[0, -l1 * 0.45, 0]}>
              <capsuleGeometry args={[f.baseRadius, l1 * 0.92, 24, 32]} />
              <meshStandardMaterial
                color={skinColor}
                roughness={0.38}
                transparent
                opacity={opacity}
              />
            </mesh>

            {/* Middle Phalanx (overlapped smoothly) */}
            <group position={[0, -l1 * 0.92, 0]} rotation={[c2, 0, 0]}>
              <mesh position={[0, -l2 * 0.45, 0]}>
                <capsuleGeometry
                  args={[f.baseRadius * 0.92, l2 * 0.92, 24, 32]}
                />
                <meshStandardMaterial
                  color={skinColor}
                  roughness={0.38}
                  transparent
                  opacity={opacity}
                />
              </mesh>

              {/* Distal Phalanx + Fingertip */}
              <group position={[0, -l2 * 0.92, 0]} rotation={[c3, 0, 0]}>
                <mesh position={[0, -l3 * 0.45, 0]}>
                  <capsuleGeometry
                    args={[f.baseRadius * 0.84, l3 * 0.9, 24, 32]}
                  />
                  <meshStandardMaterial
                    color={warmShadowColor}
                    roughness={0.36}
                    transparent
                    opacity={opacity}
                  />
                </mesh>
                <mesh
                  position={[0, -l3 * 0.58, -f.baseRadius * 0.56]}
                  scale={[0.68, 0.82, 0.25]}
                >
                  <sphereGeometry args={[f.baseRadius * 0.72, 20, 20]} />
                  <meshStandardMaterial
                    color={nailColor}
                    roughness={0.22}
                    transparent
                    opacity={opacity * 0.85}
                  />
                </mesh>
              </group>
            </group>
          </group>
        );
      })}
    </group>
  );
};

interface Table3DProps {
  position?: [number, number, number];
  opacity?: number;
}

export const Table3D: React.FC<Table3DProps> = ({
  position = [0, -1.65, 0],
  opacity = 1,
}) => {
  if (opacity <= 0.01) {
    return null;
  }

  return (
    <group position={position}>
      {/* Sleek Rounded Tabletop */}
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[2.35, 2.4, 0.26, 64]} />
        <meshStandardMaterial
          color="#F2E6DC"
          roughness={0.32}
          metalness={0.05}
          transparent
          opacity={opacity}
        />
      </mesh>
      <mesh position={[0, -0.14, 0]}>
        <cylinderGeometry args={[2.25, 2.28, 0.06, 64]} />
        <meshStandardMaterial
          color="#D98A2B"
          roughness={0.28}
          metalness={0.25}
          transparent
          opacity={opacity}
        />
      </mesh>
      {/* Pedestal Column */}
      <mesh position={[0, -1.05, 0]}>
        <cylinderGeometry args={[0.22, 0.3, 1.8, 32]} />
        <meshStandardMaterial
          color="#C9B4A4"
          roughness={0.38}
          transparent
          opacity={opacity}
        />
      </mesh>
    </group>
  );
};

interface Chair3DProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  opacity?: number;
}

export const Chair3D: React.FC<Chair3DProps> = ({
  position = [0, -0.75, 0],
  rotation = [0.12, -0.52, 0],
  scale = 1,
  opacity = 1,
}) => {
  if (opacity <= 0.01) {
    return null;
  }

  const woodColor = "#D98A2B";
  const cushionColor = "#F5EDE6";

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* Seat Cushion */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[1.95, 0.24, 1.85]} />
        <meshStandardMaterial
          color={cushionColor}
          roughness={0.38}
          metalness={0.05}
          transparent
          opacity={opacity}
        />
      </mesh>

      {/* Seat Frame */}
      <mesh position={[0, -0.16, 0]}>
        <boxGeometry args={[2.0, 0.12, 1.9]} />
        <meshStandardMaterial
          color={woodColor}
          roughness={0.35}
          transparent
          opacity={opacity}
        />
      </mesh>

      {/* Backrest Posts */}
      {[-0.82, 0.82].map((x, idx) => (
        <mesh key={idx} position={[x, 0.92, -0.82]} rotation={[-0.08, 0, 0]}>
          <cylinderGeometry args={[0.08, 0.09, 1.95, 24]} />
          <meshStandardMaterial
            color={woodColor}
            roughness={0.35}
            transparent
            opacity={opacity}
          />
        </mesh>
      ))}

      {/* Backrest Cushion */}
      <mesh position={[0, 1.38, -0.85]} rotation={[-0.08, 0, 0]}>
        <boxGeometry args={[1.85, 0.85, 0.2]} />
        <meshStandardMaterial
          color={cushionColor}
          roughness={0.4}
          transparent
          opacity={opacity}
        />
      </mesh>

      {/* 4 Chair Legs */}
      {[
        [-0.8, -0.92, 0.78],
        [0.8, -0.92, 0.78],
        [-0.8, -0.92, -0.78],
        [0.8, -0.92, -0.78],
      ].map(([x, y, z], idx) => (
        <mesh key={idx} position={[x, y, z]}>
          <cylinderGeometry args={[0.08, 0.06, 1.55, 24]} />
          <meshStandardMaterial
            color={woodColor}
            roughness={0.35}
            transparent
            opacity={opacity}
          />
        </mesh>
      ))}
    </group>
  );
};
