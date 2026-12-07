import { useAtomValue } from "jotai";
import { translationAtom } from "@/atoms/translations-atom";
import { Button } from "@/components/sharpen/controls";
import { toast } from "@/components/sharpen/glass";
import { api } from "@/lib/api";
import { SettingRow } from "./setting-row";

type CustomModelsFolderSelectProps = {
  customModelsPath: string;
  setCustomModelsPath: (arg: string) => void;
};

export function CustomModelsFolderSelect({ customModelsPath, setCustomModelsPath }: CustomModelsFolderSelectProps) {
  const t = useAtomValue(translationAtom);

  return (
    <SettingRow
      title={t("SETTINGS.CUSTOM_MODELS.TITLE")}
      description={
        <>
          {t("SETTINGS.CUSTOM_MODELS.DESCRIPTION")}{" "}
          <a
            href="https://github.com/upscayl/custom-models/blob/main/README.md"
            className="ss-link"
            target="_blank"
            rel="noopener"
          >
            {t("SETTINGS.CUSTOM_MODELS.LINK_TITLE")}
          </a>
        </>
      }
      control={
        <Button
          size="sm"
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
          }}
        >
          {t("SETTINGS.CUSTOM_MODELS.BUTTON_FOLDER")}
        </Button>
      }
    >
      {customModelsPath && <p className="ss-path">{customModelsPath}</p>}
    </SettingRow>
  );
}
