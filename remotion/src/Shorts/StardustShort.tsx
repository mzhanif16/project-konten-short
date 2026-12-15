import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { StardustBackdrop } from "./components/StardustBackdrop";
import { StardustHud } from "./components/StardustHud";
import stardustManifest from "./data/stardustManifest.json";
import { StardustScene } from "./scenes/StardustScene";

export const StardustShort: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const { scenes, words, audioFile } = stardustManifest;
  const s1End = scenes[0]?.endSec ?? 3.4;
  const s3End = scenes[2]?.endSec ?? 13.6;
  const s4End = scenes[3]?.endSec ?? 19.0;
  const s5End = scenes[4]?.endSec ?? 24.5;

  // Space blue during Scenes 2..4 & first half of Scene 5, smooth 0.5s crossfade at ~22s to peach for Hand, then starry night
  const spaceProgress = interpolate(
    t,
    [
      s1End - 0.15,
      s1End + 0.35,
      s4End + 2.75,
      s4End + 3.25,
      s5End + 0.2,
      s5End + 1.4,
    ],
    [0, 1, 1, 0, 0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );

  // Big Bang flash at start of Scene 2 + Supernova full-screen white flash (4 frames) at 16.0s ("exploded")
  const bigBangFlash = interpolate(
    t,
    [s1End - 0.05, s1End + 0.08, s1End + 0.55],
    [0, 0.95, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const explodeAt = s3End + 2.38; // ~16.0s
  const supernovaFlash = Math.max(
    bigBangFlash,
    interpolate(
      t,
      [explodeAt - 0.03, explodeAt, explodeAt + 0.07, explodeAt + 0.48],
      [0, 1.0, 1.0, 0],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    ),
  );

  return (
    <AbsoluteFill>
      <Audio src={staticFile(audioFile)} />

      <StardustBackdrop
        spaceProgress={spaceProgress}
        supernovaFlash={supernovaFlash}
      />

      <AbsoluteFill>
        <StardustScene scenes={scenes} />
      </AbsoluteFill>

      <StardustHud
        scenes={scenes}
        words={words}
        spaceProgress={spaceProgress}
      />
    </AbsoluteFill>
  );
};
