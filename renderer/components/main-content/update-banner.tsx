import { Button } from "@/components/sharpen/controls";
import { Card } from "@/components/sharpen/glass";
import useTranslation from "../hooks/use-translation";
import useUpdates from "../hooks/use-updates";

/**
 * A quiet card in the bottom-right corner when a new version is ready.
 * Nothing installs until the user says so.
 */
export function UpdateBanner() {
  const t = useTranslation();
  const { state, install, dismiss } = useUpdates();

  const info = state.phase === "available" || state.phase === "installing" ? state.info : null;
  const failed = state.phase === "error" && state.info ? state.info : null;
  if (!info && !failed) return null;
  const version = (info ?? failed)!.version;

  return (
    <section role="status" aria-labelledby="update-title" className="absolute right-10 bottom-6 z-40 w-80">
      <Card className="flex flex-col gap-2 p-5">
        <p className="ss-caption text-primary!">{t("UPDATES.CAPTION")}</p>
        <h2 id="update-title" className="ss-title">
          {t("UPDATES.AVAILABLE_TITLE", { version })}
        </h2>
        {state.phase === "installing" ? (
          <>
            <p className="text-base-content/80 text-xs">{t("UPDATES.INSTALLING")}</p>
            <div
              role="progressbar"
              aria-label={t("UPDATES.INSTALLING")}
              aria-valuenow={state.percent ?? undefined}
              className="bg-base-content/10 h-px w-full overflow-hidden"
            >
              <div
                className="bg-primary h-px transition-[width]"
                style={{ width: state.percent === null ? "30%" : `${state.percent}%` }}
              />
            </div>
          </>
        ) : failed ? (
          <p className="text-error text-xs">{state.phase === "error" ? state.message : ""}</p>
        ) : (
          <p className="text-base-content/80 text-xs">{t("UPDATES.AVAILABLE")}</p>
        )}
        {state.phase !== "installing" && (
          <div className="mt-1 flex gap-2">
            <Button variant="primary" size="sm" onClick={() => install((info ?? failed)!)}>
              {failed ? t("UPDATES.TRY_AGAIN") : t("UPDATES.RESTART")}
            </Button>
            <Button variant="ghost" size="sm" onClick={dismiss}>
              {t("UPDATES.LATER")}
            </Button>
          </div>
        )}
      </Card>
    </section>
  );
}
