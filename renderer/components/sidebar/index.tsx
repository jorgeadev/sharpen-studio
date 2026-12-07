import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { logAtom } from "@/atoms/log-atom";
import { sidebarTabAtom } from "@/atoms/ui-atom";
import { toast } from "@/components/sharpen/glass";
import { api } from "@/lib/api";
import {
  batchModeAtom,
  compressionAtom,
  copyMetadataAtom,
  customWidthAtom,
  DEFAULT_TILE_SIZE,
  doubleUpscaylAtom,
  gpuIdAtom,
  noImageProcessingAtom,
  overwriteAtom,
  progressAtom,
  savedOutputPathAtom,
  saveImageAsAtom,
  scaleAtom,
  selectedModelIdAtom,
  showSidebarAtom,
  tileSizeAtom,
  ttaModeAtom,
  useCustomWidthAtom,
  userStatsAtom,
} from "../../atoms/user-settings-atom";
import Footer from "../footer";
import Header from "../header";
import useLogger from "../hooks/use-logger";
import useTranslation from "../hooks/use-translation";
import useUpscaylVersion from "../hooks/use-upscayl-version";
import Tabs from "../tabs";
import AppBadge from "./app-badge";
import { SettingsNav } from "./settings-tab";
import SidebarToggleButton, { useSidebarShortcut } from "./sidebar-button";
import UpscaylSteps from "./upscayl-tab/upscayl-steps";

const Sidebar = ({
  setUpscaledImagePath,
  batchFolderPath,
  setUpscaledBatchFolderPath,
  dimensions,
  imagePath,
  selectImageHandler,
  selectFolderHandler,
}: {
  setUpscaledImagePath: React.Dispatch<React.SetStateAction<string>>;
  batchFolderPath: string;
  setUpscaledBatchFolderPath: React.Dispatch<React.SetStateAction<string>>;
  dimensions: {
    width: number | null;
    height: number | null;
  };
  imagePath: string;
  selectImageHandler: () => Promise<void>;
  selectFolderHandler: () => Promise<void>;
}) => {
  const t = useTranslation();
  const logit = useLogger();
  const version = useUpscaylVersion();

  // LOCAL STATES
  const [selectedModelId, setSelectedModelId] = useAtom(selectedModelIdAtom);
  const [doubleUpscayl, setDoubleUpscayl] = useAtom(doubleUpscaylAtom);
  const [gpuId, setGpuId] = useAtom(gpuIdAtom);
  const [saveImageAs, setSaveImageAs] = useAtom(saveImageAsAtom);

  const [selectedTab, setSelectedTab] = useAtom(sidebarTabAtom);

  // ATOMIC STATES
  const overwrite = useAtomValue(overwriteAtom);
  const outputPath = useAtomValue(savedOutputPathAtom);
  const [compression, setCompression] = useAtom(compressionAtom);
  const setProgress = useSetAtom(progressAtom);
  const [batchMode, setBatchMode] = useAtom(batchModeAtom);
  const logData = useAtomValue(logAtom);
  const [scale] = useAtom(scaleAtom);
  const noImageProcessing = useAtomValue(noImageProcessingAtom);
  const customWidth = useAtomValue(customWidthAtom);
  const useCustomWidth = useAtomValue(useCustomWidthAtom);
  // Older versions stored an empty field as null, which meant automatic.
  const tileSize = useAtomValue(tileSizeAtom) ?? DEFAULT_TILE_SIZE;
  const [showSidebar, setShowSidebar] = useAtom(showSidebarAtom);
  useSidebarShortcut(setShowSidebar);
  const setUserStats = useSetAtom(userStatsAtom);
  const ttaMode = useAtomValue(ttaModeAtom);
  const [copyMetadata] = useAtom(copyMetadataAtom);

  const upscaylHandler = async () => {
    logit("Resetting Upscaled Image Path");
    setUpscaledImagePath("");
    setUpscaledBatchFolderPath("");
    if (imagePath !== "" || batchFolderPath !== "") {
      setProgress(t("APP.PROGRESS.WAIT_TITLE"));
      // Double Upscayl
      if (doubleUpscayl) {
        api.upscaleDouble({
          imagePath,
          outputPath,
          model: selectedModelId,
          gpuId: gpuId.length === 0 ? null : gpuId,
          saveImageAs,
          scale,
          noImageProcessing,
          compression: compression.toString(),
          customWidth: customWidth > 0 ? customWidth.toString() : null,
          useCustomWidth,
          tileSize,
          ttaMode,
          copyMetadata,
        });
        setUserStats((prev) => ({
          ...prev,
          totalUpscayls: prev.totalUpscayls + 1,
          lastUsedAt: Date.now(),
          doubleUpscayls: prev.doubleUpscayls + 1,
          imageUpscayls: prev.imageUpscayls + 1,
        }));
        logit("DOUBLE_UPSCAYL");
      } else if (batchMode) {
        // Batch Upscayl
        setDoubleUpscayl(false);
        api.upscaleFolder({
          batchFolderPath,
          outputPath,
          model: selectedModelId,
          gpuId: gpuId.length === 0 ? null : gpuId,
          saveImageAs,
          scale,
          noImageProcessing,
          compression: compression.toString(),
          customWidth: customWidth > 0 ? customWidth.toString() : null,
          useCustomWidth,
          tileSize,
          ttaMode,
          copyMetadata,
        });
        setUserStats((prev) => ({
          ...prev,
          totalUpscayls: prev.totalUpscayls + 1,
          lastUsedAt: Date.now(),
          batchUpscayls: prev.batchUpscayls + 1,
        }));
        logit("FOLDER_UPSCAYL");
      } else {
        // Single Image Upscayl
        api.upscaleImage({
          imagePath,
          outputPath,
          model: selectedModelId,
          gpuId: gpuId.length === 0 ? null : gpuId,
          saveImageAs,
          scale,
          overwrite,
          noImageProcessing,
          compression: compression.toString(),
          customWidth: customWidth > 0 ? customWidth.toString() : null,
          useCustomWidth,
          tileSize,
          ttaMode,
          copyMetadata,
        });
        setUserStats((prev) => ({
          ...prev,
          totalUpscayls: prev.totalUpscayls + 1,
          lastUsedAt: Date.now(),
          imageUpscayls: prev.imageUpscayls + 1,
        }));
        logit("UPSCAYL");
      }
    } else {
      toast(t("ERRORS.NO_IMAGE_ERROR.TITLE"), {
        description: t("ERRORS.NO_IMAGE_ERROR.DESCRIPTION"),
      });
      logit("No valid image selected");
    }
  };

  return (
    <>
      {/* TOP LOGO WHEN SIDEBAR IS HIDDEN */}
      {!showSidebar && <AppBadge />}

      {/* Hidden sidebar: the tab hangs from the window's left edge. */}
      {!showSidebar && (
        <SidebarToggleButton showSidebar={showSidebar} setShowSidebar={setShowSidebar} className="fixed left-0" />
      )}

      <div
        className={`border-base-content/10 bg-base-100 relative flex border-r h-screen max-w-[350px] min-w-[350px] flex-col ${showSidebar ? "" : "hidden"}`}
      >
        {/* Open sidebar: the tab hangs from its right edge. */}
        <SidebarToggleButton showSidebar={showSidebar} setShowSidebar={setShowSidebar} className="left-full" />

        {api.platform === "mac" && <div className="mac-titlebar pt-8"></div>}

        <Header version={version} />

        <Tabs selectedTab={selectedTab} setSelectedTab={(tab) => setSelectedTab(tab === 1 ? 1 : 0)} />

        {selectedTab === 0 && (
          <UpscaylSteps
            selectImageHandler={selectImageHandler}
            selectFolderHandler={selectFolderHandler}
            upscaylHandler={upscaylHandler}
            batchMode={batchMode}
            setBatchMode={setBatchMode}
            imagePath={imagePath}
            doubleUpscayl={doubleUpscayl}
            setDoubleUpscayl={setDoubleUpscayl}
            dimensions={dimensions}
            setGpuId={setGpuId}
            setSaveImageAs={setSaveImageAs}
          />
        )}

        {selectedTab === 1 && <SettingsNav />}
        <Footer />
      </div>
    </>
  );
};

export default Sidebar;
