import { translationAtom } from "@/atoms/translations-atom";
import { useAtomValue } from "jotai";
import React, { useEffect } from "react";
import { Button } from "@/components/sharpen/controls";

type LogAreaProps = {
  copyOnClickHandler: () => void;
  isCopied: boolean;
  logData: string[];
};

export function LogArea({
  copyOnClickHandler,
  isCopied,
  logData,
}: LogAreaProps) {
  const ref = React.useRef<HTMLElement>(null);
  const t = useAtomValue(translationAtom);

  useEffect(() => {
    if (ref.current) {
      ref.current.scrollTop = ref.current.scrollHeight;
    }
  }, [logData]);

  return (
    <div className="relative flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <p className="text-sm font-medium">{t("SETTINGS.LOG_AREA.TITLE")}</p>
        <Button size="xs"  onClick={copyOnClickHandler}>
          {isCopied ? (
            <span>{t("SETTINGS.LOG_AREA.ON_COPY")}</span>
          ) : (
            <span>{t("SETTINGS.LOG_AREA.BUTTON_TITLE")}</span>
          )}
        </Button>
      </div>
      <code
        className="rounded-field bg-base-200 relative flex h-52 max-h-52 flex-col gap-3 overflow-y-auto p-4 text-xs break-all"
        ref={ref}
      >
        {logData.length === 0 && (
          <p className="text-base-content/70">
            {t("SETTINGS.LOG_AREA.NO_LOGS")}
          </p>
        )}

        {logData.map((logLine: string, i: number) => (
          <p key={i}>{logLine}</p>
        ))}
      </code>
    </div>
  );
}
