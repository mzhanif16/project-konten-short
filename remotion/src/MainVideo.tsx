import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { Captions } from "./components/Captions";
import { BLIND_40MIN_CAPTIONS } from "./data/blind40MinCaptions";
import { Scene1Hook } from "./scenes/Scene1Hook";
import { Scene2Setup } from "./scenes/Scene2Setup";
import { Scene3Conflict } from "./scenes/Scene3Conflict";
import { Scene4Escalation } from "./scenes/Scene4Escalation";
import { Scene5Payoff } from "./scenes/Scene5Payoff";
import { Scene6Outro } from "./scenes/Scene6Outro";

const SFX_CUES: Array<{
  frame: number;
  duration: number;
  src: string;
  volume: number;
}> = [
  { frame: 0, duration: 20, src: "sfx/pop.wav", volume: 0.35 },
  { frame: 90, duration: 20, src: "sfx/pop.wav", volume: 0.28 },
  { frame: 180, duration: 20, src: "sfx/shutter.wav", volume: 0.42 },
  { frame: 270, duration: 35, src: "sfx/whoosh.wav", volume: 0.25 },
  { frame: 295, duration: 35, src: "sfx/whoosh.wav", volume: 0.28 },
  { frame: 480, duration: 20, src: "sfx/shutter.wav", volume: 0.3 },
  { frame: 840, duration: 35, src: "sfx/whoosh.wav", volume: 0.32 },
  { frame: 1140, duration: 75, src: "sfx/swell.wav", volume: 0.45 },
  { frame: 1440, duration: 30, src: "sfx/signal_cut.wav", volume: 0.48 },
  { frame: 1620, duration: 35, src: "sfx/whoosh.wav", volume: 0.25 },
  { frame: 1830, duration: 35, src: "sfx/whoosh.wav", volume: 0.32 },
  { frame: 1945, duration: 20, src: "sfx/pop.wav", volume: 0.42 },
  { frame: 2040, duration: 15, src: "sfx/tick.wav", volume: 0.4 },
  { frame: 2160, duration: 15, src: "sfx/tick.wav", volume: 0.32 },
  { frame: 2220, duration: 15, src: "sfx/tick.wav", volume: 0.32 },
  { frame: 2280, duration: 15, src: "sfx/tick.wav", volume: 0.32 },
  { frame: 2340, duration: 15, src: "sfx/tick.wav", volume: 0.32 },
  { frame: 2400, duration: 15, src: "sfx/tick.wav", volume: 0.32 },
  { frame: 2460, duration: 35, src: "sfx/whoosh.wav", volume: 0.25 },
  { frame: 2720, duration: 75, src: "sfx/swell.wav", volume: 0.45 },
  { frame: 3000, duration: 20, src: "sfx/pop.wav", volume: 0.26 },
];

export const MainVideo: React.FC = () => {
  return (
    <AbsoluteFill>
      {/* Voiceover Track */}
      <Audio src={staticFile("vo-blind-40min.mp3")} volume={1.0} />

      {/* Subtle Warm Minimalist Underscore */}
      <Audio src={staticFile("sfx/ambient_pad.mp3")} volume={0.11} />

      {/* Frame-Synced Animation SFX Cues */}
      {SFX_CUES.map((cue, idx) => (
        <Sequence
          key={`${cue.src}-${cue.frame}-${idx}`}
          from={cue.frame}
          durationInFrames={cue.duration}
        >
          <Audio src={staticFile(cue.src)} volume={cue.volume} />
        </Sequence>
      ))}

      {/* Scene 1: The Anomaly / Hook (0.0s - 4.5s | Frames 0-270) */}
      <Sequence durationInFrames={270}>
        <Scene1Hook />
      </Sequence>

      {/* Scene 2: The Setup (4.5s - 14.0s | Frames 270-840) */}
      <Sequence from={270} durationInFrames={570}>
        <Scene2Setup />
      </Sequence>

      {/* Scene 3: The Conflict / "But" (14.0s - 27.0s | Frames 840-1620) */}
      <Sequence from={840} durationInFrames={780}>
        <Scene3Conflict />
      </Sequence>

      {/* Scene 4: The Escalation / "Because" (27.0s - 41.0s | Frames 1620-2460) */}
      <Sequence from={1620} durationInFrames={840}>
        <Scene4Escalation />
      </Sequence>

      {/* Scene 5: The Payoff & Reframe (41.0s - 50.0s | Frames 2460-3000) */}
      <Sequence from={2460} durationInFrames={540}>
        <Scene5Payoff />
      </Sequence>

      {/* Scene 6: Brand Outro (50.0s - 52.0s | Frames 3000-3120) */}
      <Sequence from={3000} durationInFrames={120}>
        <Scene6Outro />
      </Sequence>

      {/* Dynamic Word-by-Word Captions */}
      <Captions phrases={BLIND_40MIN_CAPTIONS} />
    </AbsoluteFill>
  );
};
