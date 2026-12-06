import { translationAtom } from "@/atoms/translations-atom";
import { useAtomValue } from "jotai";
import React from "react";
import { Button } from "@/components/sharpen/controls";
import { toast } from "@/components/sharpen/glass";

export function ResetSettingsButton({
  hideLabel = false,
}: {
  hideLabel?: boolean;
}) {
  const t = useAtomValue(translationAtom);
  return (
    <div className="flex flex-col items-start gap-2">
      {!hideLabel && (
        <p className="ss-setting-title">
          {t("SETTINGS.RESET_SETTINGS.BUTTON_TITLE")}
        </p>
      )}
      <Button
        
        onClick={async () => {
          localStorage.clear();
          toast(t("SETTINGS.RESET_SETTINGS.ALERT"));
        }}>
        {t("SETTINGS.RESET_SETTINGS.BUTTON_TITLE")}
      </Button>
    </div>
  );
}
