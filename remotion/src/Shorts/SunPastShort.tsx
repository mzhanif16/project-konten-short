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
import { SunBackdrop } from "./components/SunBackdrop";
import { SunHud } from "./components/SunHud";
import sunPastManifest from "./data/sunPastManifest.json";
import { SunPastScene } from "./scenes/SunPastScene";

export const SunPastShort: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const { scenes, words, audioFile } = sunPastManifest;
  const nightScene = scenes.find((s) => s.id === "night_sky");
  const closingScene = scenes.find((s) => s.id === "closing");

  const nStart = nightScene?.startSec ?? 13.0;
  const nEnd = nightScene?.endSec ?? 19.0;
  const cStart = closingScene?.startSec ?? 24.0;

  // Smooth 0.6s crossfade from warm peach to deep night blue (#0F2744 -> #1B4B7A)
  const nightProgress = interpolate(
    t,
    [nStart - 0.15, nStart + 0.45, nEnd - 0.15, nEnd + 0.45],
    [0, 1, 1, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );

  // Fade out background shapes to plain peach for reflective closing
  const closingPlainProgress = interpolate(
    t,
    [cStart + 1.1, cStart + 1.8],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  return (
    <AbsoluteFill>
      <Audio src={staticFile(audioFile)} />

      <SunBackdrop
        nightProgress={nightProgress}
        closingPlainProgress={closingPlainProgress}
      />

      <AbsoluteFill>
        <SunPastScene scenes={scenes} />
      </AbsoluteFill>

      <SunHud
        scenes={scenes}
        words={words}
        nightProgress={nightProgress}
      />
    </AbsoluteFill>
  );
};
