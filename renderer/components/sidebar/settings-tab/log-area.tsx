import { useAtomValue } from "jotai";
import React, { useEffect } from "react";
import { translationAtom } from "@/atoms/translations-atom";
import { Button } from "@/components/sharpen/controls";
import { SettingRow } from "./setting-row";

type LogAreaProps = {
  copyOnClickHandler: () => void;
  isCopied: boolean;
  logData: string[];
};

export function LogArea({ copyOnClickHandler, isCopied, logData }: LogAreaProps) {
  const ref = React.useRef<HTMLElement>(null);
  const t = useAtomValue(translationAtom);

  useEffect(() => {
    if (ref.current) {
      ref.current.scrollTop = ref.current.scrollHeight;
    }
  }, [logData]);

  return (
    <SettingRow
      title={t("SETTINGS.LOG_AREA.TITLE")}
      control={
        <Button size="sm" onClick={copyOnClickHandler}>
          {isCopied ? t("SETTINGS.LOG_AREA.ON_COPY") : t("SETTINGS.LOG_AREA.BUTTON_TITLE")}
        </Button>
      }
    >
      <code
        className="ss-panel ss-mono relative flex h-56 max-h-56 flex-col gap-1.5 overflow-y-auto p-4 text-[11px] leading-relaxed break-all"
        ref={ref}
      >
        {logData.length === 0 && <p className="text-base-content/70">{t("SETTINGS.LOG_AREA.NO_LOGS")}</p>}

        {logData.map((logLine: string, i: number) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: log lines repeat and only ever get appended
          <p key={i}>{logLine}</p>
        ))}
      </code>
    </SettingRow>
  );
}
