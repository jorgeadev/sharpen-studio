import { translationAtom } from "@/atoms/translations-atom";
import { autoUpdateAtom } from "@/atoms/user-settings-atom";
import { useAtom, useAtomValue } from "jotai";
import { Button, Toggle } from "@/components/sharpen/controls";
import useUpdates from "@/components/hooks/use-updates";

const AutoUpdateToggle = () => {
  const [autoUpdate, setAutoUpdate] = useAtom(autoUpdateAtom);
  const t = useAtomValue(translationAtom);
  const { supported, state, check } = useUpdates();

  const status =
    state.phase === "checking"
      ? t("UPDATES.CHECKING")
      : state.phase === "upToDate"
        ? t("UPDATES.UP_TO_DATE")
        : state.phase === "available" || state.phase === "installing"
          ? t("UPDATES.AVAILABLE_TITLE", { version: state.info.version })
          : state.phase === "error"
            ? state.message
            : "";

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">{t("SETTINGS.AUTO_UPDATE.TITLE")}</p>
      <p className="text-xs text-base-content/80">
        {t("SETTINGS.AUTO_UPDATE.DESCRIPTION")}
      </p>
      <Toggle label={t("SETTINGS.AUTO_UPDATE.TITLE")} checked={autoUpdate} onChange={() => {
          setAutoUpdate((prev) => !prev);
        }} />
      {supported && (
        <div className="flex items-center gap-3">
          <Button size="sm" disabled={state.phase === "checking" || state.phase === "installing"} onClick={() => void check()}>
            {t("UPDATES.CHECK_NOW")}
          </Button>
          <p role="status" className={`text-xs ${state.phase === "error" ? "text-error" : "text-base-content/70"}`}>
            {status}
          </p>
        </div>
      )}
    </div>
  );
};

export default AutoUpdateToggle;
