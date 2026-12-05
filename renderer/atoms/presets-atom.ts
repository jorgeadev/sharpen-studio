import { atomWithStorage } from "jotai/utils";
import type { ImageFormat } from "@/lib/valid-formats";

/** A saved set of upscale choices, applied in one click from the Upscale tab. */
export type Preset = {
  id: string;
  name: string;
  model: string;
  scale: string;
  saveImageAs: ImageFormat;
  compression: number;
  /** A fixed output folder, or null to save next to the original. */
  outputFolder: string | null;
};

export const presetsAtom = atomWithStorage<Preset[]>("presets", []);

export const PRESET_NAME_MAX = 40;
