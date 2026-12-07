import { useAtom, useAtomValue } from "jotai";
import { AlertCircle, ArrowUpCircle, CheckCircle2, Loader2 } from "lucide-react";
import { translationAtom } from "@/atoms/translations-atom";
import { autoUpdateAtom } from "@/atoms/user-settings-atom";
import useUpdates from "@/components/hooks/use-updates";
import { Button, Toggle } from "@/components/sharpen/controls";
import { SettingRow } from "./setting-row";

const AutoUpdateToggle = () => {
  const [autoUpdate, setAutoUpdate] = useAtom(autoUpdateAtom);
  const t = useAtomValue(translationAtom);
  const { supported, state, check } = useUpdates();

  const status =
    state.phase === "checking"
      ? { icon: <Loader2 className="animate-spin" aria-hidden />, text: t("UPDATES.CHECKING"), tone: "" }
      : state.phase === "upToDate"
        ? { icon: <CheckCircle2 aria-hidden />, text: t("UPDATES.UP_TO_DATE"), tone: "ss-status-ok" }
        : state.phase === "available" || state.phase === "installing"
          ? {
              icon: <ArrowUpCircle aria-hidden />,
              text: t("UPDATES.AVAILABLE_TITLE", { version: state.info.version }),
              tone: "ss-status-ok",
            }
          : state.phase === "error"
            ? { icon: <AlertCircle aria-hidden />, text: state.message, tone: "ss-status-error" }
            : null;

  return (
    <SettingRow
      title={t("SETTINGS.AUTO_UPDATE.TITLE")}
      description={t("SETTINGS.AUTO_UPDATE.DESCRIPTION")}
      control={
        <Toggle
          label={t("SETTINGS.AUTO_UPDATE.TITLE")}
          checked={autoUpdate}
          onChange={() => setAutoUpdate((prev) => !prev)}
        />
      }
    >
      {supported && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button
            size="sm"
            disabled={state.phase === "checking" || state.phase === "installing"}
            onClick={() => void check()}
          >
            {t("UPDATES.CHECK_NOW")}
          </Button>
          {/* Always in the page, so screen readers hear each change. */}
          <div role="status">
            {status && (
              <p className={`ss-status ${status.tone}`}>
                {status.icon}
                <span>{status.text}</span>
              </p>
            )}
          </div>
        </div>
      )}
    </SettingRow>
  );
};

export default AutoUpdateToggle;
