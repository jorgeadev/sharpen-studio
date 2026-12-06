import { translationAtom } from "@/atoms/translations-atom";
import { autoUpdateAtom } from "@/atoms/user-settings-atom";
import { useAtom, useAtomValue } from "jotai";
import { Button, Toggle } from "@/components/sharpen/controls";
import useUpdates from "@/components/hooks/use-updates";
import { AlertCircle, ArrowUpCircle, CheckCircle2, Loader2 } from "lucide-react";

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
          ? { icon: <ArrowUpCircle aria-hidden />, text: t("UPDATES.AVAILABLE_TITLE", { version: state.info.version }), tone: "ss-status-ok" }
          : state.phase === "error"
            ? { icon: <AlertCircle aria-hidden />, text: state.message, tone: "ss-status-error" }
            : null;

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
        <div className="flex flex-col items-start gap-2">
          <Button size="sm" disabled={state.phase === "checking" || state.phase === "installing"} onClick={() => void check()}>
            {t("UPDATES.CHECK_NOW")}
          </Button>
          {/* Always in the page, so screen readers hear each change. */}
          <div role="status" className="w-full">
            {status && (
              <p className={`ss-status ${status.tone}`}>
                {status.icon}
                <span>{status.text}</span>
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AutoUpdateToggle;
