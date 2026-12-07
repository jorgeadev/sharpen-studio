/**
 * The models that ship with the app, in the order the picker lists them.
 * `nonCommercial`: the model's licence forbids paid work (see MODEL_LICENSES.md);
 * the picker and the sidebar show it as a badge.
 */
export const MODELS = {
  "upscayl-standard-4x": {
    id: "upscayl-standard-4x",
    nonCommercial: false,
  },
  "upscayl-lite-4x": {
    id: "upscayl-lite-4x",
    nonCommercial: false,
  },
  "high-fidelity-4x": {
    id: "high-fidelity-4x",
    nonCommercial: false,
  },
  "digital-art-4x": {
    id: "digital-art-4x",
    nonCommercial: false,
  },
  "remacri-4x": {
    id: "remacri-4x",
    nonCommercial: true,
  },
  "ultramix-balanced-4x": {
    id: "ultramix-balanced-4x",
    nonCommercial: true,
  },
  "ultrasharp-4x": {
    id: "ultrasharp-4x",
    nonCommercial: true,
  },
};

export type ModelId = keyof typeof MODELS;

export const isBuiltInModel = (id: string): id is ModelId => id in MODELS;
