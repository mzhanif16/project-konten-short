import React from "react";

export interface MascotPose {
  position?: [number, number, number];
  rotationY?: number;
  headTiltZ?: number;
  headYaw?: number;
  headPitch?: number;
  eyeScaleY?: number;
  browTilt?: number;
  leftArmX?: number;
  leftArmZ?: number;
  rightArmX?: number;
  rightArmZ?: number;
  leftLegX?: number;
  rightLegX?: number;
  torsoLean?: number;
}

const SKIN = "#D99B74";
const HAIR = "#261915";
const GLASSES = "#5A3820";
const SWEATER = "#DEC5A6";
const COLLAR = "#F3ECE1";
const TROUSERS = "#334155";
const SHOE = "#1E293B";

export const PlainSightMascot3D: React.FC<MascotPose> = ({
  position = [0, 0, 0],
  rotationY = 0,
  headTiltZ = 0,
  headYaw = 0,
  headPitch = 0,
  eyeScaleY = 1,
  browTilt = 0,
  leftArmX = 0,
  leftArmZ = 0.14,
  rightArmX = 0,
  rightArmZ = -0.14,
  leftLegX = 0,
  rightLegX = 0,
  torsoLean = 0,
}) => {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* LEGS & SHOES */}
      <group position={[-0.14, 0.85, 0]} rotation={[leftLegX, 0, 0]}>
        <mesh position={[0, -0.38, 0]} castShadow>
          <capsuleGeometry args={[0.105, 0.58, 8, 16]} />
          <meshStandardMaterial color={TROUSERS} roughness={0.78} />
        </mesh>
        <mesh position={[0, -0.78, 0.06]} castShadow>
          <boxGeometry args={[0.16, 0.12, 0.28]} />
          <meshStandardMaterial color={SHOE} roughness={0.55} />
        </mesh>
      </group>

      <group position={[0.14, 0.85, 0]} rotation={[rightLegX, 0, 0]}>
        <mesh position={[0, -0.38, 0]} castShadow>
          <capsuleGeometry args={[0.105, 0.58, 8, 16]} />
          <meshStandardMaterial color={TROUSERS} roughness={0.78} />
        </mesh>
        <mesh position={[0, -0.78, 0.06]} castShadow>
          <boxGeometry args={[0.16, 0.12, 0.28]} />
          <meshStandardMaterial color={SHOE} roughness={0.55} />
        </mesh>
      </group>

      {/* TORSO (Beige Knit Sweater + Collar + Clip-on Lavalier Mic) */}
      <group position={[0, 0.9, 0]} rotation={[torsoLean, 0, 0]}>
        <mesh position={[0, 0.34, 0]} castShadow>
          <capsuleGeometry args={[0.25, 0.42, 10, 20]} />
          <meshStandardMaterial color={SWEATER} roughness={0.86} />
        </mesh>
        {/* Shirt Collar */}
        <mesh position={[0, 0.68, 0.03]} castShadow>
          <cylinderGeometry args={[0.14, 0.17, 0.11, 20]} />
          <meshStandardMaterial color={COLLAR} roughness={0.65} />
        </mesh>
        {/* Lavalier Mic on right chest */}
        <mesh position={[0.09, 0.59, 0.23]} castShadow>
          <boxGeometry args={[0.045, 0.065, 0.035]} />
          <meshStandardMaterial color="#0F172A" roughness={0.35} metalness={0.4} />
        </mesh>

        {/* LEFT ARM */}
        <group position={[-0.31, 0.54, 0]} rotation={[leftArmX, 0, leftArmZ]}>
          <mesh position={[0, -0.22, 0]} castShadow>
            <capsuleGeometry args={[0.085, 0.36, 8, 16]} />
            <meshStandardMaterial color={SWEATER} roughness={0.86} />
          </mesh>
          <mesh position={[0, -0.49, 0]} castShadow>
            <sphereGeometry args={[0.082, 14, 14]} />
            <meshStandardMaterial color={SKIN} roughness={0.6} />
          </mesh>
        </group>

        {/* RIGHT ARM */}
        <group position={[0.31, 0.54, 0]} rotation={[rightArmX, 0, rightArmZ]}>
          <mesh position={[0, -0.22, 0]} castShadow>
            <capsuleGeometry args={[0.085, 0.36, 8, 16]} />
            <meshStandardMaterial color={SWEATER} roughness={0.86} />
          </mesh>
          <mesh position={[0, -0.49, 0]} castShadow>
            <sphereGeometry args={[0.082, 14, 14]} />
            <meshStandardMaterial color={SKIN} roughness={0.6} />
          </mesh>
        </group>

        {/* NECK & HEAD */}
        <mesh position={[0, 0.74, 0]} castShadow>
          <cylinderGeometry args={[0.085, 0.095, 0.16, 16]} />
          <meshStandardMaterial color={SKIN} roughness={0.6} />
        </mesh>

        <group position={[0, 1.0, 0.02]} rotation={[headPitch, headYaw, headTiltZ]}>
          {/* Head sphere */}
          <mesh castShadow>
            <sphereGeometry args={[0.26, 24, 24]} />
            <meshStandardMaterial color={SKIN} roughness={0.58} />
          </mesh>
          {/* Ears */}
          <mesh position={[-0.25, -0.02, -0.01]}>
            <sphereGeometry args={[0.055, 12, 12]} />
            <meshStandardMaterial color={SKIN} roughness={0.6} />
          </mesh>
          <mesh position={[0.25, -0.02, -0.01]}>
            <sphereGeometry args={[0.055, 12, 12]} />
            <meshStandardMaterial color={SKIN} roughness={0.6} />
          </mesh>
          {/* Nose */}
          <mesh position={[0, -0.02, 0.25]}>
            <sphereGeometry args={[0.042, 12, 12]} />
            <meshStandardMaterial color="#CA8B64" roughness={0.55} />
          </mesh>

          {/* Wavy Dark-Brown Hair */}
          <mesh position={[0, 0.14, -0.03]} castShadow>
            <sphereGeometry args={[0.275, 20, 20, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshStandardMaterial color={HAIR} roughness={0.82} />
          </mesh>
          <mesh position={[-0.08, 0.25, 0.06]} rotation={[0.2, 0, 0.25]} castShadow>
            <sphereGeometry args={[0.13, 14, 14]} />
            <meshStandardMaterial color={HAIR} roughness={0.82} />
          </mesh>
          <mesh position={[0.09, 0.26, 0.05]} rotation={[0.15, 0, -0.2]} castShadow>
            <sphereGeometry args={[0.12, 14, 14]} />
            <meshStandardMaterial color={HAIR} roughness={0.82} />
          </mesh>

          {/* Eyes (blinking) */}
          <group position={[-0.09, 0.03, 0.22]} scale={[1, Math.max(0.08, eyeScaleY), 1]}>
            <mesh>
              <sphereGeometry args={[0.044, 14, 14]} />
              <meshStandardMaterial color="#FFFFFF" roughness={0.2} />
            </mesh>
            <mesh position={[0, 0, 0.032]}>
              <sphereGeometry args={[0.024, 12, 12]} />
              <meshStandardMaterial color="#2D1B12" roughness={0.15} />
            </mesh>
          </group>
          <group position={[0.09, 0.03, 0.22]} scale={[1, Math.max(0.08, eyeScaleY), 1]}>
            <mesh>
              <sphereGeometry args={[0.044, 14, 14]} />
              <meshStandardMaterial color="#FFFFFF" roughness={0.2} />
            </mesh>
            <mesh position={[0, 0, 0.032]}>
              <sphereGeometry args={[0.024, 12, 12]} />
              <meshStandardMaterial color="#2D1B12" roughness={0.15} />
            </mesh>
          </group>

          {/* Expressive Eyebrows */}
          <mesh position={[-0.09, 0.11, 0.23]} rotation={[0, 0, browTilt]}>
            <boxGeometry args={[0.08, 0.022, 0.02]} />
            <meshStandardMaterial color={HAIR} roughness={0.85} />
          </mesh>
          <mesh position={[0.09, 0.11, 0.23]} rotation={[0, 0, -browTilt]}>
            <boxGeometry args={[0.08, 0.022, 0.02]} />
            <meshStandardMaterial color={HAIR} roughness={0.85} />
          </mesh>

          {/* Round Tortoiseshell Glasses */}
          <mesh position={[-0.09, 0.03, 0.255]}>
            <torusGeometry args={[0.068, 0.011, 10, 24]} />
            <meshStandardMaterial color={GLASSES} roughness={0.35} metalness={0.2} />
          </mesh>
          <mesh position={[0.09, 0.03, 0.255]}>
            <torusGeometry args={[0.068, 0.011, 10, 24]} />
            <meshStandardMaterial color={GLASSES} roughness={0.35} metalness={0.2} />
          </mesh>
          {/* Glasses Bridge */}
          <mesh position={[0, 0.035, 0.255]}>
            <boxGeometry args={[0.045, 0.014, 0.012]} />
            <meshStandardMaterial color={GLASSES} roughness={0.35} />
          </mesh>

          {/* Subtle Mouth */}
          <mesh position={[0, -0.11, 0.225]}>
            <boxGeometry args={[0.075, 0.014, 0.014]} />
            <meshStandardMaterial color="#8B4E3C" roughness={0.6} />
          </mesh>
        </group>
      </group>
    </group>
  );
};
