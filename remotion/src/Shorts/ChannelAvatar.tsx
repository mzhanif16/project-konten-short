import React from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useVideoConfig } from "remotion";

export const ChannelAvatar: React.FC = () => {
  const { width, height } = useVideoConfig();

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(circle at 50% 44%, #FAF3EE 0%, #F7D9C8 55%, #F0BFA0 100%)",
      }}
    >
      {/* Subtle Radial Grid */}
      <AbsoluteFill
        style={{
          opacity: 0.35,
          backgroundImage: `
            linear-gradient(to right, rgba(90,85,82,0.12) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(90,85,82,0.12) 1px, transparent 1px)
          `,
          backgroundSize: "48px 48px",
          maskImage:
            "radial-gradient(circle at 50% 50%, rgba(0,0,0,1) 20%, rgba(0,0,0,0) 72%)",
          WebkitMaskImage:
            "radial-gradient(circle at 50% 50%, rgba(0,0,0,1) 20%, rgba(0,0,0,0) 72%)",
        }}
      />

      {/* Minimalist Iconic 3D Mark (Unseen Scale / Hovering Core) */}
      <ThreeCanvas
        width={width}
        height={height}
        camera={{ position: [0, 0.4, 5.4], fov: 38 }}
        style={{ backgroundColor: "transparent" }}
      >
        <ambientLight intensity={1.05} color="#FFF8F0" />
        <directionalLight position={[5, 7, 6]} intensity={1.8} color="#FFF5E8" />
        <directionalLight position={[-5, -2, 4]} intensity={0.7} color="#DCEEF8" />

        {/* Outer Sleek Charcoal Orbital Ring */}
        <mesh rotation={[0.55, 0.35, 0.2]}>
          <torusGeometry args={[1.25, 0.085, 32, 96]} />
          <meshStandardMaterial
            color="#3D3835"
            roughness={0.28}
            metalness={0.22}
          />
        </mesh>

        {/* Secondary Sage Tilted Ring */}
        <mesh rotation={[-0.65, 0.6, -0.3]}>
          <torusGeometry args={[0.96, 0.05, 24, 96]} />
          <meshStandardMaterial
            color="#6E8E72"
            roughness={0.32}
            metalness={0.15}
          />
        </mesh>

        {/* Center Warm Amber/Ochre 3D Core */}
        <mesh position={[0, 0.04, 0]}>
          <sphereGeometry args={[0.54, 48, 48]} />
          <meshStandardMaterial
            color="#D98A2B"
            emissive="#E09132"
            emissiveIntensity={0.22}
            roughness={0.22}
            metalness={0.25}
          />
        </mesh>

        {/* Orbiting Pearl Accent */}
        <mesh position={[1.05, 0.56, 0.35]}>
          <sphereGeometry args={[0.16, 32, 32]} />
          <meshStandardMaterial
            color="#FFFDF9"
            roughness={0.18}
            metalness={0.1}
          />
        </mesh>
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
