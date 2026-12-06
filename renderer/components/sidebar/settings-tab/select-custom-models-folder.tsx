import React from "react";
import { useAtomValue } from "jotai";
import { translationAtom } from "@/atoms/translations-atom";
import { Button } from "@/components/sharpen/controls";
import { api } from "@/lib/api";
import { toast } from "@/components/sharpen/glass";

type CustomModelsFolderSelectProps = {
  customModelsPath: string;
  setCustomModelsPath: (arg: string) => void;
};

export function CustomModelsFolderSelect({
  customModelsPath,
  setCustomModelsPath,
}: CustomModelsFolderSelectProps) {
  const t = useAtomValue(translationAtom);

  return (
    <div className="flex flex-col items-start gap-2">
      <p className="text-sm font-medium">{t("SETTINGS.CUSTOM_MODELS.TITLE")}</p>
      <p className="text-xs text-base-content/80">
        {t("SETTINGS.CUSTOM_MODELS.DESCRIPTION")}{" "}
        <a
          href="https://github.com/upscayl/custom-models/blob/main/README.md"
          className="ss-link uppercase"
          target="_blank"
        >
          {t("SETTINGS.CUSTOM_MODELS.LINK_TITLE")}
        </a>
      </p>
      <p className="text-sm text-base-content/60">{customModelsPath}</p>
      <Button
        
        onClick={async () => {
          const customModelPath = await api.selectCustomModelsFolder();

          if (customModelPath !== null) {
            setCustomModelsPath(customModelPath);
            toast(t("SETTINGS.CUSTOM_MODELS.LICENSE_WARNING_TITLE"), {
              description: t("SETTINGS.CUSTOM_MODELS.LICENSE_WARNING"),
            });
            api.requestCustomModels(customModelPath);
          } else {
            setCustomModelsPath("");
          }
        }}>
        {t("SETTINGS.CUSTOM_MODELS.BUTTON_FOLDER")}
      </Button>
    </div>
  );
}
