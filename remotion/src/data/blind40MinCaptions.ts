import rawCaptions from "./blind40MinCaptions.json";

export interface CaptionWord {
  word: string;
  startFrame: number;
  endFrame: number;
}

export interface CaptionPhrase {
  startFrame: number;
  endFrame: number;
  darkTheme?: boolean;
  words: CaptionWord[];
}

export const BLIND_40MIN_CAPTIONS: CaptionPhrase[] =
  rawCaptions as CaptionPhrase[];
