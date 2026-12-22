import { Composition, Folder } from "remotion";
import { HelloWorld } from "./HelloWorld";
import { Logo } from "./HelloWorld/Logo";
import { Title } from "./HelloWorld/Title";
import { MainVideo } from "./MainVideo";
import { ChannelAvatar } from "./Shorts/ChannelAvatar";
import { THEME } from "./theme";
import { NeverTouchedShort } from "./Shorts/NeverTouchedShort";
import { StardustShort } from "./Shorts/StardustShort";
import { SunPastShort } from "./Shorts/SunPastShort";
import { GravityShort } from "./Shorts/GravityShort";
import { MirrorsShort } from "./Shorts/MirrorsShort";
import { MetalColdShort } from "./Shorts/MetalColdShort";
import { MagentaShort } from "./Shorts/MagentaShort";
import { BlindSpotShort } from "./Shorts/BlindSpotShort";
import { NostrilShort } from "./Shorts/NostrilShort";
import { TimeFasterShort } from "./Shorts/TimeFasterShort";
import { VoiceWeirdShort } from "./Shorts/VoiceWeirdShort";
import { Day14Short } from "./Shorts/Day14Short";
import { ScrollTiredShort } from "./Shorts/ScrollTiredShort";
import { SleepParadoxShort } from "./Shorts/SleepParadoxShort";
import { DoorwayEffectShort } from "./Shorts/DoorwayEffectShort";
import { SidewalkDanceShort } from "./Shorts/SidewalkDanceShort";
import { ForgetNamesShort } from "./Shorts/ForgetNamesShort";
import { DisciplineReplicaShort } from "./Shorts/DisciplineReplicaShort";
import {
  PenjaraReplicaShort,
  PENJARA_REPLICA_FRAMES,
} from "./Shorts/PenjaraReplicaShort";
import narrationManifest from "./Shorts/data/narrationManifest.json";
import stardustManifest from "./Shorts/data/stardustManifest.json";
import sunPastManifest from "./Shorts/data/sunPastManifest.json";
import mirrorsV2Manifest from "./Shorts/data/mirrorsV2Manifest.json";
import metalManifest from "./Shorts/data/metalManifest.json";
import magentaManifest from "./Shorts/data/magentaManifest.json";
import blindspotManifest from "./Shorts/data/blindspotManifest.json";
import nostrilManifest from "./Shorts/data/nostrilManifest.json";
import timeManifest from "./Shorts/data/timeManifest.json";
import voiceManifest from "./Shorts/data/voiceManifest.json";
import day14Manifest from "./Shorts/data/day14Manifest.json";
import scrollManifest from "./Shorts/data/scrollManifest.json";
import sleepManifest from "./Shorts/data/sleepManifest.json";
import doorwayManifest from "./Shorts/data/doorwayManifest.json";
import sidewalkManifest from "./Shorts/data/sidewalkManifest.json";
import nameManifest from "./Shorts/data/nameManifest.json";

const SHORTS_FPS = 60;
const SHORTS_DURATION_FRAMES = Math.ceil(
  (narrationManifest.durationSec + 0.35) * SHORTS_FPS,
);
const SUN_DURATION_FRAMES = Math.ceil(
  Math.max(30, sunPastManifest.durationSec + 2.2) * SHORTS_FPS,
);
const STARDUST_DURATION_FRAMES = Math.ceil(
  Math.max(30, stardustManifest.durationSec + 1.7) * SHORTS_FPS,
);
const MIRRORS_DURATION_FRAMES =
  Math.ceil(mirrorsV2Manifest.durationSec * SHORTS_FPS) + 120;
const METAL_DURATION_FRAMES =
  Math.ceil(metalManifest.durationSec * SHORTS_FPS) + 120;
const MAGENTA_DURATION_FRAMES =
  Math.ceil(magentaManifest.durationSec * SHORTS_FPS) + 120;
const BLINDSPOT_DURATION_FRAMES =
  Math.ceil(blindspotManifest.durationSec * SHORTS_FPS) + 120;
const NOSTRIL_DURATION_FRAMES = Math.ceil(
  nostrilManifest.durationSec * SHORTS_FPS,
);
const TIME_DURATION_FRAMES =
  Math.ceil(timeManifest.durationSec * SHORTS_FPS) + 12;
const VOICE_DURATION_FRAMES =
  Math.ceil(voiceManifest.durationSec * SHORTS_FPS) + 12;
const DAY14_DURATION_FRAMES =
  Math.ceil(day14Manifest.durationSec * SHORTS_FPS) + 12;
const SCROLL_DURATION_FRAMES =
  Math.ceil(scrollManifest.durationSec * SHORTS_FPS) + 12;
const SLEEP_DURATION_FRAMES =
  Math.ceil(sleepManifest.durationSec * SHORTS_FPS) + 12;
const DOORWAY_DURATION_FRAMES =
  Math.ceil(doorwayManifest.durationSec * SHORTS_FPS) + 12;
const SIDEWALK_DURATION_FRAMES =
  Math.ceil(sidewalkManifest.durationSec * SHORTS_FPS) + 12;
const NAME_DURATION_FRAMES =
  Math.ceil(nameManifest.durationSec * SHORTS_FPS) + 12;

// Each <Composition> is an entry in the sidebar!

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Folder name="YouTubeShorts">
        <Composition
          id="Blind40MinShort"
          component={MainVideo}
          durationInFrames={THEME.motion.durationInFrames}
          fps={THEME.motion.fps}
          width={THEME.motion.width}
          height={THEME.motion.height}
        />
        <Composition
          id="StardustShort"
          component={StardustShort}
          durationInFrames={STARDUST_DURATION_FRAMES}
          fps={SHORTS_FPS}
          width={1080}
          height={1920}
        />
        <Composition
          id="SunPastShort"
          component={SunPastShort}
          durationInFrames={SUN_DURATION_FRAMES}
          fps={SHORTS_FPS}
          width={1080}
          height={1920}
        />
        <Composition
          id="ScrollTiredShort"
          component={ScrollTiredShort}
          durationInFrames={SCROLL_DURATION_FRAMES}
          fps={60}
          width={1080}
          height={1920}
        />
        <Composition
          id="DoorwayEffectShort"
          component={DoorwayEffectShort}
          durationInFrames={DOORWAY_DURATION_FRAMES}
          fps={60}
          width={1080}
          height={1920}
        />
        <Composition
          id="SidewalkDanceShort"
          component={SidewalkDanceShort}
          durationInFrames={SIDEWALK_DURATION_FRAMES}
          fps={60}
          width={1080}
          height={1920}
        />
        <Composition
          id="ForgetNamesShort"
          component={ForgetNamesShort}
          durationInFrames={NAME_DURATION_FRAMES}
          fps={60}
          width={1080}
          height={1920}
        />
        <Composition
          id="DisciplineReplicaShort"
          component={DisciplineReplicaShort}
          durationInFrames={1107}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="SleepParadoxShort"
          component={SleepParadoxShort}
          durationInFrames={SLEEP_DURATION_FRAMES}
          fps={60}
          width={1080}
          height={1920}
        />
        <Composition
          id="PenjaraReplicaShort"
          component={PenjaraReplicaShort}
          durationInFrames={PENJARA_REPLICA_FRAMES}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="Day14Short"
          component={Day14Short}
          durationInFrames={DAY14_DURATION_FRAMES}
          fps={60}
          width={1080}
          height={1920}
        />
        <Composition
          id="VoiceWeirdShort"
          component={VoiceWeirdShort}
          durationInFrames={VOICE_DURATION_FRAMES}
          fps={60}
          width={1080}
          height={1920}
        />
        <Composition
          id="TimeFasterShort"
          component={TimeFasterShort}
          durationInFrames={TIME_DURATION_FRAMES}
          fps={60}
          width={1080}
          height={1920}
        />
        <Composition
          id="NostrilShort"
          component={NostrilShort}
          durationInFrames={NOSTRIL_DURATION_FRAMES}
          fps={60}
          width={1080}
          height={1920}
        />
        <Composition
          id="BlindSpotShort"
          component={BlindSpotShort}
          durationInFrames={BLINDSPOT_DURATION_FRAMES}
          fps={60}
          width={1080}
          height={1920}
        />
        <Composition
          id="MagentaShort"
          component={MagentaShort}
          durationInFrames={MAGENTA_DURATION_FRAMES}
          fps={60}
          width={1080}
          height={1920}
        />
        <Composition
          id="MetalColdShort"
          component={MetalColdShort}
          durationInFrames={METAL_DURATION_FRAMES}
          fps={60}
          width={1080}
          height={1920}
        />
        <Composition
          id="MirrorsShort"
          component={MirrorsShort}
          durationInFrames={MIRRORS_DURATION_FRAMES}
          fps={60}
          width={1080}
          height={1920}
        />
        <Composition
          id="GravityShort"
          component={GravityShort}
          durationInFrames={3000}
          fps={60}
          width={1080}
          height={1920}
        />
        <Composition
          id="NeverTouchedShort"
          component={NeverTouchedShort}
          durationInFrames={SHORTS_DURATION_FRAMES}
          fps={SHORTS_FPS}
          width={1080}
          height={1920}
        />
        <Composition
          id="ChannelAvatar"
          component={ChannelAvatar}
          durationInFrames={1}
          fps={60}
          width={1080}
          height={1080}
        />
      </Folder>
      <Folder name="Elements">
        <Composition
          id="Logo"
          component={Logo}
          durationInFrames={150}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{
            logoColor1: "#91EAE4",
            logoColor2: "#86A8E7",
          }}
        />
        <Composition
          id="Title"
          component={Title}
          durationInFrames={115}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{
            titleText: "Welcome to Remotion",
            titleColor: "#000000",
          }}
        />
      </Folder>
      <Composition
        // You can take the "id" to render a video:
        // bunx remotion render HelloWorld
        id="HelloWorld"
        component={HelloWorld}
        durationInFrames={150}
        fps={30}
        width={1920}
        height={1080}
        // You can override these props for each render:
        // https://www.remotion.dev/docs/parametrized-rendering
        defaultProps={{
          titleText: "Welcome to Remotion",
          titleColor: "#000000",
        }}
      />

    </>
  );
};
