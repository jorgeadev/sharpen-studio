import { translationAtom } from "@/atoms/translations-atom";
import {
  lensSizeAtom,
  userStatsAtom,
  viewTypeAtom,
} from "@/atoms/user-settings-atom";
import { cn } from "@/lib/utils";
import { useAtom, useAtomValue } from "jotai";
import { EllipsisIcon, WrenchIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import useSystemInfo from "../hooks/use-system-info";
import { Button, CheckBox, Range, Toggle } from "@/components/sharpen/controls";

const formatDuration = (seconds: number): string => {
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  if (seconds < 3600) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}m ${remainingSeconds.toFixed(0)}s`;
  }
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${hours}h ${minutes}m`;
};

const MoreOptionsDrawer = ({
  zoomAmount,
  setZoomAmount,
  resetImagePaths,
}: {
  zoomAmount: string;
  setZoomAmount: (arg: any) => void;
  resetImagePaths: () => void;
}) => {
  const [openSidebar, setOpenSidebar] = useState(false);
  const [viewType, setViewType] = useAtom(viewTypeAtom);
  const [lensSize, setLensSize] = useAtom(lensSizeAtom);
  const t = useAtomValue(translationAtom);
  const userStats = useAtomValue(userStatsAtom);

  const { systemInfo } = useSystemInfo();
  console.log("🚀 => systemInfo:", systemInfo);

  useEffect(() => {
    if (!localStorage.getItem("zoomAmount")) {
      localStorage.setItem("zoomAmount", zoomAmount);
    } else {
      setZoomAmount(localStorage.getItem("zoomAmount"));
    }
  }, []);

  return (
    <div
      onDoubleClick={(e) => {
        e.stopPropagation();
      }}
      className={`bg-base-100 text-base-content shadow-base-300 fixed top-0 right-0 z-50 h-screen w-md shadow-xl transition-all duration-500 ${
        openSidebar ? "right-0" : "-right-full translate-x-full"
      }`}
    >
      <button
        type="button"
        className={`group rounded-field bg-base-100 absolute top-1/2 right-full z-50 flex cursor-pointer items-center gap-2 rounded-r-none p-4 transition-all duration-500`}
        onClick={() => {
          setOpenSidebar(!openSidebar);
        }}
        aria-label={t("APP.MORE_OPTIONS_DRAWER.TITLE")}
        aria-expanded={openSidebar}
        aria-controls="more-options"
      >
        <EllipsisIcon
          aria-hidden
          className={cn(
            "animate text-base-content text-xl",
            openSidebar ? "rotate-90" : "rotate-0",
          )}
        />
      </button>

      {/* Closed, it is off screen: keep it out of the Tab order too. */}
      <div id="more-options" className="flex h-full flex-col overflow-hidden p-5" inert={!openSidebar || undefined}>
        <div className="flex flex-col gap-5">
          <Button  onClick={resetImagePaths}>
            {t("APP.MORE_OPTIONS_DRAWER.RESET_BUTTON_TITLE")}
          </Button>

          <div className="flex flex-row items-center gap-2">
            <p className="text-sm font-medium">
              {t("APP.MORE_OPTIONS_DRAWER.LENS_VIEW_TITLE")}
            </p>
            <Toggle label={t("APP.MORE_OPTIONS_DRAWER.SLIDER_VIEW_TITLE")} checked={viewType === "slider"} onChange={(checked) => {
                setViewType(checked ? "slider" : "lens");
              }} />
            <p className="text-sm font-medium">
              {t("APP.MORE_OPTIONS_DRAWER.SLIDER_VIEW_TITLE")}
            </p>
          </div>

          {viewType !== "lens" && (
            <>
              <div className="flex flex-col gap-2">
                <p className="text-sm font-medium">
                  {t("APP.MORE_OPTIONS_DRAWER.ZOOM_AMOUNT_TITLE")} ({zoomAmount}
                  %)
                </p>
                <Range label={t("APP.MORE_OPTIONS_DRAWER.ZOOM_AMOUNT_TITLE")} value={parseInt(zoomAmount)} onChange={(value) => {
                    setZoomAmount(String(value));
                    localStorage.setItem("zoomAmount", String(value));
                  }} min={100} max={1000} step={10} />
              </div>
            </>
          )}
        </div>

        <div className="mt-5 flex min-h-0 flex-1 flex-col gap-2">
          <p className="text-base-content text-sm font-semibold uppercase">
            Stats
          </p>

          <div className="ss-stats overflow-y-auto">
            <div className="ss-stat">
              <div className="ss-stat-title">
                {t("APP.MORE_OPTIONS_DRAWER.TOTAL_UPSCAYLS")}
              </div>
              <div className="ss-stat-value text-base-content text-2xl">
                {userStats.totalUpscayls}
              </div>
            </div>

            <div className="ss-stat">
              <div className="ss-stat-title">
                {t("APP.MORE_OPTIONS_DRAWER.TOTAL_BATCH_UPSCAYLS")}
              </div>
              <div className="ss-stat-value text-base-content text-2xl">
                {userStats.batchUpscayls}
              </div>
            </div>

            <div className="ss-stat">
              <div className="ss-stat-title">
                {t("APP.MORE_OPTIONS_DRAWER.TOTAL_IMAGE_UPSCAYLS")}
              </div>
              <div className="ss-stat-value text-base-content text-2xl">
                {userStats.imageUpscayls}
              </div>
            </div>

            <div className="ss-stat">
              <div className="ss-stat-title">
                {t("APP.MORE_OPTIONS_DRAWER.TOTAL_DOUBLE_UPSCAYLS")}
              </div>
              <div className="ss-stat-value text-base-content text-2xl">
                {userStats.doubleUpscayls}
              </div>
            </div>

            <div className="ss-stat">
              <div className="ss-stat-title">
                {t("APP.MORE_OPTIONS_DRAWER.AVERAGE_UPSCAYL_TIME")}
              </div>
              <div className="ss-stat-value text-base-content text-2xl">
                {formatDuration(userStats.averageUpscaylTime / 1000)}
              </div>
            </div>

            <div className="ss-stat">
              <div className="ss-stat-title">
                {t("APP.MORE_OPTIONS_DRAWER.LAST_UPSCAYL_DURATION")}
              </div>
              <div className="ss-stat-value text-base-content text-2xl">
                {formatDuration(userStats.lastUpscaylDuration / 1000)}
              </div>
            </div>

            <div className="ss-stat">
              <div className="ss-stat-title">
                {t("APP.MORE_OPTIONS_DRAWER.LAST_USED_AT")}
              </div>
              <div className="ss-stat-value text-base-content text-2xl">
                {new Date(userStats.lastUsedAt).toLocaleString()}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MoreOptionsDrawer;
