import { useMemo, useState } from "react";
import { useAtom, useAtomValue } from "jotai";
import { toast } from "@/components/sharpen/glass";
import {
  PRESET_NAME_MAX,
  presetsAtom,
  type Preset,
} from "@/atoms/presets-atom";
import {
  compressionAtom,
  rememberOutputFolderAtom,
  saveImageAsAtom,
  savedOutputPathAtom,
  scaleAtom,
  selectedModelIdAtom,
} from "@/atoms/user-settings-atom";
import { customModelIdsAtom } from "@/atoms/models-list-atom";
import { MODELS } from "@common/models-list";
import useTranslation from "@/components/hooks/use-translation";
import { Button, Select } from "@/components/sharpen/controls";

const NONE = "__none__";

/**
 * Presets: save the model, scale, format, compression and output folder,
 * and apply them again in one step. A preset with a folder also turns on
 * "remember output folder", or picking an image would replace the folder.
 */
export function Presets() {
  const t = useTranslation();
  const [presets, setPresets] = useAtom(presetsAtom);
  const [model, setModel] = useAtom(selectedModelIdAtom);
  const [scale, setScale] = useAtom(scaleAtom);
  const [format, setFormat] = useAtom(saveImageAsAtom);
  const [compression, setCompression] = useAtom(compressionAtom);
  const [outputPath, setOutputPath] = useAtom(savedOutputPathAtom);
  const [remember, setRemember] = useAtom(rememberOutputFolderAtom);
  const customModels = useAtomValue(customModelIdsAtom);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");

  const current = {
    model,
    scale,
    saveImageAs: format,
    compression,
    outputFolder: remember && outputPath ? outputPath : null,
  };

  // The preset that matches the current choices, if any.
  const active = useMemo(
    () =>
      presets.find(
        (p) =>
          p.model === current.model &&
          p.scale === current.scale &&
          p.saveImageAs === current.saveImageAs &&
          p.compression === current.compression &&
          p.outputFolder === current.outputFolder,
      ),
    [presets, model, scale, format, compression, outputPath, remember],
  );

  const apply = (preset: Preset) => {
    const known = preset.model in MODELS || customModels.includes(preset.model);
    if (!known) {
      toast(t("APP.PRESETS.MISSING_MODEL_TITLE"), {
        description: t("APP.PRESETS.MISSING_MODEL", { model: preset.model }),
      });
    } else {
      setModel(preset.model);
    }
    setScale(preset.scale);
    setFormat(preset.saveImageAs);
    setCompression(preset.compression);
    setOutputPath(preset.outputFolder);
    setRemember(preset.outputFolder !== null);
  };

  const save = () => {
    const trimmed = name.trim().slice(0, PRESET_NAME_MAX);
    if (!trimmed) return;
    const existing = presets.find(
      (p) => p.name.toLowerCase() === trimmed.toLowerCase(),
    );
    const preset: Preset = {
      id: existing?.id ?? crypto.randomUUID(),
      name: trimmed,
      ...current,
    };
    // Saving under an existing name replaces that preset.
    setPresets(
      existing
        ? presets.map((p) => (p.id === existing.id ? preset : p))
        : [...presets, preset],
    );
    setNaming(false);
    setName("");
    toast(t("APP.PRESETS.SAVED", { name: trimmed }));
  };

  const remove = (preset: Preset) => {
    setPresets(presets.filter((p) => p.id !== preset.id));
    toast(t("APP.PRESETS.DELETED", { name: preset.name }));
  };

  return (
    <div className="flex flex-col gap-2">
      {naming ? (
        <form
          aria-labelledby="presets-label"
          className="flex flex-col gap-0"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <p className="step-heading" id="presets-label">
            {t("APP.PRESETS.TITLE")}
          </p>
          <div className="flex items-center gap-2">
            <input
              autoFocus
              className="ss-input min-w-0 flex-1"
              aria-label={t("APP.PRESETS.NAME_LABEL")}
              placeholder={t("APP.PRESETS.NAME_PLACEHOLDER")}
              maxLength={PRESET_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setNaming(false)}
            />
            <Button
              type="submit"
              size="sm"
              variant="primary"
              disabled={!name.trim()}
            >
              {t("APP.PRESETS.SAVE")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setNaming(false)}>
              {t("APP.PRESETS.CANCEL")}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex items-end gap-2">
          <Select
            label={t("APP.PRESETS.TITLE")}
            className="flex-1"
            value={active?.id ?? NONE}
            onChange={(id) => {
              const preset = presets.find((p) => p.id === id);
              if (preset) apply(preset);
            }}
            disabled={presets.length === 0}
            options={[
              {
                value: NONE,
                label:
                  presets.length === 0
                    ? t("APP.PRESETS.EMPTY")
                    : t("APP.PRESETS.CUSTOM"),
                disabled: true,
              },
              ...presets.map((p) => ({ value: p.id, label: p.name })),
            ]}
          />
          {active ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => remove(active)}
              aria-label={t("APP.PRESETS.DELETE_LABEL", { name: active.name })}
            >
              {t("APP.PRESETS.DELETE")}
            </Button>
          ) : (
            <Button size="sm" onClick={() => setNaming(true)}>
              {t("APP.PRESETS.SAVE_AS")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
