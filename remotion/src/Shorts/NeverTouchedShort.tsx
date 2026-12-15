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
import { EditorialBackdrop } from "./components/EditorialBackdrop";
import { EditorialHud } from "./components/EditorialHud";
import narrationManifest from "./data/narrationManifest.json";
import { EditorialTouchScene } from "./scenes/EditorialTouchScene";

export const NeverTouchedShort: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const { scenes, words, audioFile } = narrationManifest;
  const repulsionScene = scenes.find((s) => s.id === "repulsion");
  const repStart = repulsionScene?.startSec ?? 18.6;
  const repEnd = repulsionScene?.endSec ?? 24.0;

  // Smooth transition into the deep navy-teal contrast beat during 'repulsion'
  const contrastProgress = interpolate(
    t,
    [repStart - 0.25, repStart + 0.25, repEnd - 0.1, repEnd + 0.35],
    [0, 1, 1, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );

  return (
    <AbsoluteFill>
      {/* Cloned Jessa Narration Audio */}
      <Audio src={staticFile(audioFile)} />

      {/* Warm Editorial Peach/Cream Backdrop + Deep Navy Contrast Beat */}
      <EditorialBackdrop
        isContrastScene={contrastProgress > 0.5}
        contrastProgress={contrastProgress}
      />

      {/* Studio-Lit 3D Motion Graphics Scene */}
      <AbsoluteFill>
        <EditorialTouchScene scenes={scenes} />
      </AbsoluteFill>

      {/* Editorial Typography, Pill Badges, Bounding Box & Word-Synced Captions */}
      <EditorialHud
        scenes={scenes}
        words={words}
        contrastProgress={contrastProgress}
      />
    </AbsoluteFill>
  );
};
