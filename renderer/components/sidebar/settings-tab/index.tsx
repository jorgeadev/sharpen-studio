import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { Cpu, ImageDown, Info, LifeBuoy, RefreshCw, SlidersHorizontal, SwatchBook } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { logAtom } from "@/atoms/log-atom";
import { settingsSectionAtom } from "@/atoms/ui-atom";
import {
  batchModeAtom,
  compressionAtom,
  customModelsPathAtom,
  gpuIdAtom,
  saveImageAsAtom,
  scaleAtom,
} from "@/atoms/user-settings-atom";
import useTranslation from "@/components/hooks/use-translation";
import { Button } from "@/components/sharpen/controls";
import { buildDiagnostics } from "@/lib/diagnostics";
import type { ImageFormat } from "@/lib/valid-formats";
import { About } from "./about";
import AutoUpdateToggle from "./auto-update-toggle";
import CopyMetadataToggle from "./copy-metadata-toggle";
import { InputCompression } from "./input-compression";
import { InputCustomResolution } from "./input-custom-resolution";
import { InputGpuId } from "./input-gpu-id";
import { InputTileSize } from "./input-tile-size";
import LanguageSwitcher from "./language-switcher";
import { LogArea } from "./log-area";
import OverwriteToggle from "./overwrite-toggle";
import { ResetSettingsButton } from "./reset-settings-button";
import { SaveOutputFolderToggle } from "./save-output-folder-toggle";
import { CustomModelsFolderSelect } from "./select-custom-models-folder";
import { SelectImageFormat } from "./select-image-format";
import { SelectImageScale } from "./select-image-scale";
import { SettingRow, SettingsSection } from "./setting-row";
import SystemInfo from "./system-info";
import TTAModeToggle from "./tta-mode-toggle";
import TurnOffNotificationsToggle from "./turn-off-notifications-toggle";

/** The settings sections, in page order: id, icon and the key of their title and description. */
export const SETTINGS_SECTIONS = [
  { id: "general", key: "GENERAL", Icon: SlidersHorizontal },
  { id: "output", key: "OUTPUT", Icon: ImageDown },
  { id: "performance", key: "PERFORMANCE", Icon: Cpu },
  { id: "models", key: "MODELS", Icon: SwatchBook },
  { id: "updates", key: "UPDATES", Icon: RefreshCw },
  { id: "help", key: "HELP", Icon: LifeBuoy },
  { id: "about", key: "ABOUT", Icon: Info },
] as const;

type SectionKey = (typeof SETTINGS_SECTIONS)[number]["key"];

export function scrollToSettingsSection(id: string) {
  document.getElementById(`settings-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** The Settings tab of the sidebar: the sections, the one in view marked. */
export function SettingsNav() {
  const t = useTranslation();
  const [active, setActive] = useAtom(settingsSectionAtom);
  return (
    <nav
      aria-label={t("SETTINGS.SECTIONS.NAV")}
      className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-3 py-3"
    >
      {SETTINGS_SECTIONS.map(({ id, key, Icon }) => (
        <button
          key={id}
          type="button"
          aria-current={active === id ? "true" : undefined}
          className="ss-nav-item"
          onClick={() => {
            setActive(id);
            scrollToSettingsSection(id);
          }}
        >
          <Icon aria-hidden className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{t(`SETTINGS.SECTIONS.${key as SectionKey}.TITLE`)}</span>
        </button>
      ))}
    </nav>
  );
}

/** All settings, in the main area: one card per section, rows of name, description and control. */
export function SettingsPage() {
  const t = useTranslation();
  const batchMode = useAtomValue(batchModeAtom);
  const [saveImageAs, setSaveImageAs] = useAtom(saveImageAsAtom);
  const [compression, setCompression] = useAtom(compressionAtom);
  const [gpuId, setGpuId] = useAtom(gpuIdAtom);
  const [scale, setScale] = useAtom(scaleAtom);
  const [customModelsPath, setCustomModelsPath] = useAtom(customModelsPathAtom);
  const logData = useAtomValue(logAtom);
  const setActive = useSetAtom(settingsSectionAtom);
  const scroller = useRef<HTMLDivElement>(null);
  const [isCopied, setIsCopied] = useState(false);
  const [diagnosticsCopied, setDiagnosticsCopied] = useState(false);

  // The section nearest the top of the page is the one marked in the sidebar.
  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const update = () => {
      const top = root.getBoundingClientRect().top + 96;
      let current: string = SETTINGS_SECTIONS[0].id;
      for (const { id } of SETTINGS_SECTIONS) {
        const el = document.getElementById(`settings-${id}`);
        if (el && el.getBoundingClientRect().top <= top) current = id;
      }
      // At the very bottom, the last section (it may be too short to reach the top).
      if (root.scrollTop + root.clientHeight >= root.scrollHeight - 2)
        current = SETTINGS_SECTIONS[SETTINGS_SECTIONS.length - 1].id;
      setActive(current);
    };
    update();
    root.addEventListener("scroll", update, { passive: true });
    return () => root.removeEventListener("scroll", update);
  }, [setActive]);

  const section = (key: SectionKey) => ({
    id: SETTINGS_SECTIONS.find((s) => s.key === key)!.id,
    title: t(`SETTINGS.SECTIONS.${key}.TITLE`),
    description: t(`SETTINGS.SECTIONS.${key}.DESCRIPTION`),
    icon: React.createElement(SETTINGS_SECTIONS.find((s) => s.key === key)!.Icon, { className: "h-4 w-4" }),
  });

  return (
    <div ref={scroller} className="ss-settings-page absolute inset-0 z-30 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-[46rem] flex-col gap-10 px-8 pt-12 pb-24">
        <header>
          <h1 className="ss-page-title">{t("SETTINGS.TITLE")}</h1>
          <p className="ss-row-description mt-1">{t("SETTINGS.PAGE.DESCRIPTION")}</p>
        </header>

        <SettingsSection {...section("GENERAL")}>
          <SettingRow
            title={t("SETTINGS.LANGUAGE.TITLE")}
            description={t("SETTINGS.LANGUAGE.DESCRIPTION")}
            control={
              <div className="w-48">
                <LanguageSwitcher hideLabel />
              </div>
            }
          />
          <TurnOffNotificationsToggle />
        </SettingsSection>

        <SettingsSection {...section("OUTPUT")}>
          <SelectImageFormat
            batchMode={batchMode}
            saveImageAs={saveImageAs}
            setExportType={(f: ImageFormat) => setSaveImageAs(f)}
          />
          <CopyMetadataToggle saveImageAs={saveImageAs} setExportType={(f: ImageFormat) => setSaveImageAs(f)} />
          <SelectImageScale scale={scale} setScale={setScale} />
          <InputCustomResolution />
          <InputCompression
            compression={compression}
            handleCompressionChange={(value: number) => setCompression(value)}
          />
          <SaveOutputFolderToggle />
          <OverwriteToggle />
        </SettingsSection>

        <SettingsSection {...section("PERFORMANCE")}>
          <InputGpuId
            gpuId={gpuId}
            handleGpuIdChange={(e: React.ChangeEvent<HTMLInputElement>) => {
              setGpuId(e.target.value);
              localStorage.setItem("gpuId", e.target.value);
            }}
          />
          <InputTileSize />
          <TTAModeToggle />
        </SettingsSection>

        <SettingsSection {...section("MODELS")}>
          <CustomModelsFolderSelect customModelsPath={customModelsPath} setCustomModelsPath={setCustomModelsPath} />
        </SettingsSection>

        <SettingsSection {...section("UPDATES")}>
          <AutoUpdateToggle />
        </SettingsSection>

        <SettingsSection {...section("HELP")}>
          <SettingRow title={t("SETTINGS.SUPPORT.TITLE")} description={t("SETTINGS.SUPPORT.DIAGNOSTICS_NOTE")}>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" asChild>
                <a href="https://github.com/jorgeadev/sharpen-studio/issues" target="_blank" rel="noreferrer">
                  {t("SETTINGS.SUPPORT.DOCS_BUTTON_TITLE")}
                </a>
              </Button>
              <Button
                size="sm"
                onClick={async () => {
                  await navigator.clipboard.writeText(await buildDiagnostics(logData));
                  setDiagnosticsCopied(true);
                  setTimeout(() => setDiagnosticsCopied(false), 2000);
                }}
              >
                {diagnosticsCopied
                  ? t("SETTINGS.SUPPORT.DIAGNOSTICS_COPIED")
                  : t("SETTINGS.SUPPORT.DIAGNOSTICS_BUTTON_TITLE")}
              </Button>
            </div>
          </SettingRow>
          <LogArea
            logData={logData}
            isCopied={isCopied}
            copyOnClickHandler={() => {
              navigator.clipboard.writeText(logData.join("\n"));
              setIsCopied(true);
              setTimeout(() => setIsCopied(false), 2000);
            }}
          />
          <SystemInfo />
        </SettingsSection>

        <SettingsSection {...section("ABOUT")}>
          <About />
          <ResetSettingsButton />
        </SettingsSection>
      </div>
    </div>
  );
}
