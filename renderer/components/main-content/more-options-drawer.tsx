import { useAtom, useAtomValue } from "jotai";
import { useState } from "react";
import { localeAtom, translationAtom } from "@/atoms/translations-atom";
import { userStatsAtom, viewTypeAtom } from "@/atoms/user-settings-atom";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";
import { Button } from "@/components/sharpen/controls";
import { EdgeTab } from "@/components/sharpen/edge-tab";
import { IconViewOptions } from "@/components/sharpen/icons";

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

/** "Dec 6, 2026, 4:05 AM" in the interface's language; a dash before the first upscale. */
const formatDate = (time: number, language: string): string =>
  time ? new Date(time).toLocaleString(language, { dateStyle: "medium", timeStyle: "short" }) : "—";

function Stat({ label, value, wide = false }: { label: string; value: string | number; wide?: boolean }) {
  return (
    <div className={`ss-stat ${wide ? "ss-stat-wide" : ""}`.trim()}>
      <dt className="ss-stat-title">{label}</dt>
      <dd className="ss-stat-value">{value}</dd>
    </div>
  );
}

/** The right-hand drawer: the result's view (lens or slider, zoom), Reset, and usage stats. */
const MoreOptionsDrawer = ({ resetImagePaths }: { resetImagePaths: () => void }) => {
  const [openSidebar, setOpenSidebar] = useState(false);
  const [viewType, setViewType] = useAtom(viewTypeAtom);
  const t = useAtomValue(translationAtom);
  const userStats = useAtomValue(userStatsAtom);
  const language = useAtomValue(localeAtom);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: only keeps a double-click here from reaching the viewer
    <div
      onDoubleClick={(e) => {
        e.stopPropagation();
      }}
      className={`bg-base-100 text-base-content border-base-content/10 fixed top-0 right-0 z-50 h-screen w-[22rem] border-l shadow-2xl transition-all duration-500 ${
        openSidebar ? "right-0" : "-right-full translate-x-full"
      }`}
    >
      <EdgeTab
        edge="right"
        active={openSidebar}
        className="absolute top-1/2 right-full z-50 -translate-y-1/2"
        onClick={() => {
          setOpenSidebar(!openSidebar);
        }}
        aria-label={t("APP.MORE_OPTIONS_DRAWER.TITLE")}
        aria-expanded={openSidebar}
        aria-controls="more-options"
        hint={t("APP.MORE_OPTIONS_DRAWER.TITLE")}
      >
        <IconViewOptions />
      </EdgeTab>

      {/* Closed, it is off screen: keep it out of the Tab order too. */}
      <div
        id="more-options"
        className="flex h-full flex-col gap-7 overflow-y-auto p-6"
        inert={!openSidebar || undefined}
      >
        <section className="flex flex-col gap-3">
          <p className="ss-caption">{t("APP.MORE_OPTIONS_DRAWER.VIEW_TITLE")}</p>
          <GlassTabs
            aria-label={t("APP.MORE_OPTIONS_DRAWER.VIEW_TITLE")}
            className="self-start"
            value={viewType === "slider" ? "slider" : "lens"}
            onValueChange={(v) => setViewType(v)}
            options={[
              { value: "slider", label: t("APP.MORE_OPTIONS_DRAWER.SLIDER_VIEW_TITLE") },
              { value: "lens", label: t("APP.MORE_OPTIONS_DRAWER.LENS_VIEW_TITLE") },
            ]}
          />
        </section>

        <Button className="w-full" onClick={resetImagePaths}>
          {t("APP.MORE_OPTIONS_DRAWER.RESET_BUTTON_TITLE")}
        </Button>

        <section className="flex flex-col gap-3">
          <p className="ss-caption">{t("APP.MORE_OPTIONS_DRAWER.STATS_TITLE")}</p>
          <dl className="ss-stats">
            <Stat label={t("APP.MORE_OPTIONS_DRAWER.TOTAL_UPSCAYLS")} value={userStats.totalUpscayls} />
            <Stat label={t("APP.MORE_OPTIONS_DRAWER.TOTAL_IMAGE_UPSCAYLS")} value={userStats.imageUpscayls} />
            <Stat label={t("APP.MORE_OPTIONS_DRAWER.TOTAL_BATCH_UPSCAYLS")} value={userStats.batchUpscayls} />
            <Stat label={t("APP.MORE_OPTIONS_DRAWER.TOTAL_DOUBLE_UPSCAYLS")} value={userStats.doubleUpscayls} />
            <Stat
              label={t("APP.MORE_OPTIONS_DRAWER.AVERAGE_UPSCAYL_TIME")}
              value={formatDuration(userStats.averageUpscaylTime / 1000)}
            />
            <Stat
              label={t("APP.MORE_OPTIONS_DRAWER.LAST_UPSCAYL_DURATION")}
              value={formatDuration(userStats.lastUpscaylDuration / 1000)}
            />
            <Stat
              wide
              label={t("APP.MORE_OPTIONS_DRAWER.LAST_USED_AT")}
              value={formatDate(userStats.lastUsedAt, language)}
            />
          </dl>
        </section>
      </div>
    </div>
  );
};

export default MoreOptionsDrawer;
