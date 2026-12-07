import { translationAtom } from "@/atoms/translations-atom";
import { useAtomValue } from "jotai";
import React from "react";
import { Button } from "@/components/sharpen/controls";
import { toast } from "@/components/sharpen/glass";
import { SettingRow } from "./setting-row";

export function ResetSettingsButton({
  hideLabel = false,
}: {
  hideLabel?: boolean;
}) {
  const t = useAtomValue(translationAtom);
  const button = (
    <Button
      size={hideLabel ? "md" : "sm"}
      onClick={async () => {
        localStorage.clear();
        toast(t("SETTINGS.RESET_SETTINGS.ALERT"));
      }}
    >
      {t("SETTINGS.RESET_SETTINGS.BUTTON_TITLE")}
    </Button>
  );
  // The error screen shows the button alone.
  if (hideLabel) return button;
  return (
    <SettingRow
      title={t("SETTINGS.RESET_SETTINGS.BUTTON_TITLE")}
      description={t("SETTINGS.RESET_SETTINGS.DESCRIPTION")}
      control={button}
    />
  );
}
