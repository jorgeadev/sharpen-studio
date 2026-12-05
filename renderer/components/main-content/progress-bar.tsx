import React, { useEffect } from "react";
import { useSetAtom } from "jotai";
import { progressAtom } from "@/atoms/user-settings-atom";
import SharpenLogo from "@/components/icons/sharpen-logo";
import { useAtomValue } from "jotai";
import { translationAtom } from "@/atoms/translations-atom";
import useLogger from "../hooks/use-logger";
import { Button } from "@/components/sharpen/controls";
import { api } from "@/lib/api";

function ProgressBar({
  progress,
  doubleUpscaylCounter,
  batchMode,
  resetImagePaths,
}: {
  progress: string;
  doubleUpscaylCounter: number;
  batchMode: boolean;
  resetImagePaths: () => void;
}) {
  const [batchProgress, setBatchProgress] = React.useState(0);
  // "3/200" when the backend reports each image (Tauri).
  const [batchPosition, setBatchPosition] = React.useState<string | null>(null);
  const setProgress = useSetAtom(progressAtom);
  const t = useAtomValue(translationAtom);
  const logit = useLogger();

  useEffect(() => {
    const progressString = progress.trim().replace(/\n/g, "");
    // Remove trailing and leading spaces
    if (progressString.includes("Successful")) {
      setBatchProgress((prev) => prev + 1);
    }
  }, [progress]);

  useEffect(
    () => api.on("batchFile", ({ index, total }) => setBatchPosition(`${index}/${total}`)),
    [],
  );

  const stopHandler = () => {
    api.stop();
    // No backend reports the stop back; close the overlay here.
    setProgress("");
    logit("🛑 Stopping Upscayl");
  };

  // const progressStyle = useMemo(() => {
  //   if (progress.includes("%")) {
  //     return {
  //       "--value": parseFloat(progress.replace("%", "")),
  //     };
  //   } else if (progress.includes("Success")) {
  //     return {
  //       "--value": 100,
  //     };
  //   }
  //   return {
  //     "--value": 0,
  //   };
  // }, [progress]);

  return (
    <div className="bg-base-300/50 absolute z-50 flex h-full w-full flex-col items-center justify-center backdrop-blur-lg">
      <div className="rounded-field bg-base-100/50 flex flex-col items-center gap-2 p-4 backdrop-blur-lg">
        <SharpenLogo variant="mark" className="spinner text-secondary h-12 w-12" />

        <p className="rounded-full px-2 pb-2 font-bold">
          {batchMode &&
            `${t("APP.PROGRESS_BAR.BATCH_UPSCAYL_IN_PROGRESS_TITLE")} ${batchPosition ?? batchProgress}`}
        </p>

        <div className="flex flex-col items-center gap-1">
          {progress !== "Hold on..." ? (
            <p className="text-sm font-bold">
              {progress}
              {!batchMode &&
                doubleUpscaylCounter > 0 &&
                "\nPass " + doubleUpscaylCounter}
            </p>
          ) : (
            <p className="text-sm font-bold">{progress}</p>
          )}

          <p className="text-neutral-content/50 animate-pulse rounded-full px-2 pb-3 text-xs font-medium">
            {t("APP.PROGRESS_BAR.IN_PROGRESS_TITLE")}
          </p>
        </div>

        <Button variant="ghost" onClick={stopHandler}>
          {t("APP.PROGRESS_BAR.STOP_BUTTON_TITLE")}
        </Button>
      </div>
    </div>
  );
}

export default ProgressBar;
