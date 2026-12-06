import useLogger from "../hooks/use-logger";
import { useState, useMemo, useEffect } from "react";
import { api } from "@/lib/api";
import { useAtom, useAtomValue } from "jotai";
import {
  batchModeAtom,
  lensSizeAtom,
  savedOutputPathAtom,
  progressAtom,
  viewTypeAtom,
  rememberOutputFolderAtom,
} from "../../atoms/user-settings-atom";
import getDirectoryFromPath from "@common/get-directory-from-path";
import { FEATURE_FLAGS } from "@common/feature-flags";
import { ImageFormat, VALID_IMAGE_FORMATS } from "@/lib/valid-formats";
import ProgressBar from "./progress-bar";
import { BatchQueue } from "./batch-queue";
import { GpuNotice } from "./gpu-notice";
import { UpdateBanner } from "./update-banner";
import InstructionsCard from "./instructions-card";
import MoreOptionsDrawer from "./more-options-drawer";
import useUpscaylVersion from "../hooks/use-upscayl-version";
import MacTitlebarDragRegion from "./mac-titlebar-drag-region";
import LensViewer from "./lens-view";
import ImageViewer from "./image-viewer";
import useTranslation from "../hooks/use-translation";
import SliderView from "./slider-view";
import { toast } from "@/components/sharpen/glass";
import { Button } from "@/components/sharpen/controls";

type MainContentProps = {
  imagePath: string;
  resetImagePaths: () => void;
  upscaledBatchFolderPath: string;
  setImagePath: React.Dispatch<React.SetStateAction<string>>;
  validateImagePath: (path: string) => void;
  selectFolderHandler: () => void;
  selectImageHandler: () => void;
  upscaledImagePath: string;
  batchFolderPath: string;
  doubleUpscaylCounter: number;
  setDimensions: React.Dispatch<
    React.SetStateAction<{
      width: number;
      height: number;
    }>
  >;
};

const MainContent = ({
  imagePath,
  resetImagePaths,
  upscaledBatchFolderPath,
  setImagePath,
  validateImagePath,
  selectFolderHandler,
  selectImageHandler,
  upscaledImagePath,
  batchFolderPath,
  doubleUpscaylCounter,
  setDimensions,
}: MainContentProps) => {
  const t = useTranslation();
  const logit = useLogger();
  const version = useUpscaylVersion();

  const [outputPath, setOutputPath] = useAtom(savedOutputPathAtom);
  const progress = useAtomValue(progressAtom);
  const batchMode = useAtomValue(batchModeAtom);

  const viewType = useAtomValue(viewTypeAtom);
  const lensSize = useAtomValue(lensSizeAtom);
  const rememberOutputFolder = useAtomValue(rememberOutputFolderAtom);
  const [zoomAmount, setZoomAmount] = useState("100");
  // Tauri lists the batch folder; then the queue panel shows the batch.
  const [queueShown, setQueueShown] = useState(false);
  const showQueue = batchMode && batchFolderPath.length > 0;
  const queueActive = showQueue && queueShown;

  const sanitizedUpscaledImagePath = useMemo(
    () => api.fileUrl(upscaledImagePath),
    [upscaledImagePath],
  );

  const showInformationCard = useMemo(() => {
    if (!batchMode) {
      return imagePath.length === 0 && upscaledImagePath.length === 0;
    } else {
      return (
        batchFolderPath.length === 0 && upscaledBatchFolderPath.length === 0
      );
    }
  }, [
    batchMode,
    imagePath,
    upscaledImagePath,
    batchFolderPath,
    upscaledBatchFolderPath,
  ]);

  // DRAG AND DROP HANDLERS
  const handleDragEnter = (e) => {
    e.preventDefault();
    console.log("drag enter");
  };
  const handleDragLeave = (e) => {
    e.preventDefault();
    console.log("drag leave");
  };
  const handleDragOver = (e) => {
    e.preventDefault();
    console.log("drag over");
  };

  const openFolderHandler = (e) => {
    const logit = useLogger();
    logit("📂 OPEN_FOLDER: ", upscaledBatchFolderPath);
    api.openFolder(upscaledBatchFolderPath);
  };

  const sanitizedImagePath = useMemo(
    () => api.fileUrl(imagePath),
    [imagePath],
  );

  // The backend reports the dropped file's path (see api.onFileDrop);
  // this only stops the browser from opening the file.
  const handleDrop = (e) => {
    e.preventDefault();
  };

  useEffect(
    () =>
      api.onFileDrop((filePath) => {
        resetImagePaths();
        const extension = filePath.split(".").at(-1)?.toLowerCase() ?? "";
        logit("⤵️ Dropped file: ", JSON.stringify({ filePath, extension }));
        if (!VALID_IMAGE_FORMATS.includes(extension as ImageFormat)) {
          logit("🚫 Invalid file dropped");
          toast(t("ERRORS.INVALID_IMAGE_ERROR.TITLE"), {
            description: t("ERRORS.INVALID_IMAGE_ERROR.ADDITIONAL_DESCRIPTION"),
          });
          return;
        }
        logit("🖼 Setting image path: ", filePath);
        setImagePath(filePath);
        const dirname = getDirectoryFromPath(filePath);
        logit("🗂 Setting output path: ", dirname);
        if (!FEATURE_FLAGS.APP_STORE_BUILD && !rememberOutputFolder) {
          setOutputPath(dirname);
        }
        validateImagePath(filePath);
      }),
    [t, rememberOutputFolder],
  );

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (outputPath) {
      resetImagePaths();
      if (e.clipboardData.files.length) {
        const fileObject = e.clipboardData.files[0];
        const currentDate = new Date(Date.now());
        const currentTime = `${currentDate.getHours()}-${currentDate.getMinutes()}-${currentDate.getSeconds()}`;
        const fileName = `.temp-${currentTime}-${fileObject.name || "image"}`;
        const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
        const isImage = fileObject.type.split("/")[0] === "image";

        logit(
          "📋 Pasted file: ",
          JSON.stringify({ name: fileName, path: outputPath, extension }),
        );

        if (isImage && VALID_IMAGE_FORMATS.includes(extension as ImageFormat)) {
          const reader = new FileReader();
          reader.onload = (event) => {
            const result = event.target?.result;
            if (!(result instanceof ArrayBuffer)) {
              logit("🚫 Invalid file pasted");
              toast(t("ERRORS.INVALID_IMAGE_ERROR.TITLE"), {
                description: t(
                  "ERRORS.INVALID_IMAGE_ERROR.CLIPBOARD_DESCRIPTION",
                ),
              });
              return;
            }
            api.pasteImage({
              name: fileName,
              folder: outputPath,
              extension,
              bytes: result,
            });
          };
          reader.readAsArrayBuffer(fileObject);
        } else {
          logit("🚫 Invalid file pasted");
          toast(t("ERRORS.INVALID_IMAGE_ERROR.TITLE"), {
            description: t("ERRORS.INVALID_IMAGE_ERROR.CLIPBOARD_DESCRIPTION"),
          });
        }
      } else {
        logit("🚫 Invalid file pasted");
        toast(t("ERRORS.INVALID_IMAGE_ERROR.TITLE"), {
          description: t("ERRORS.INVALID_IMAGE_ERROR.CLIPBOARD_DESCRIPTION"),
        });
      }
    } else {
      toast(t("ERRORS.NO_OUTPUT_FOLDER_ERROR.TITLE"), {
        description: t("ERRORS.NO_OUTPUT_FOLDER_ERROR.DESCRIPTION"),
      });
    }
  };

  useEffect(() => {
    // Events
    const handlePasteEvent = (e) => handlePaste(e);
    window.addEventListener("paste", handlePasteEvent);
    const offSaved = api.on("pasteSaved", (imageFilePath) => {
      setImagePath(imageFilePath);
      validateImagePath(imageFilePath);
    });
    const offFailed = api.on("pasteFailed", (error) => {
      toast(t("ERRORS.NO_IMAGE_ERROR.TITLE"), { description: error });
    });
    return () => {
      window.removeEventListener("paste", handlePasteEvent);
      offSaved();
      offFailed();
    };
  }, [t, outputPath]);

  return (
    <div
      className="relative flex h-screen w-full flex-col items-center justify-center"
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDoubleClick={batchMode ? selectFolderHandler : selectImageHandler}
    >
      <MacTitlebarDragRegion />

      <GpuNotice />
      <UpdateBanner />

      {progress.length > 0 &&
        !queueActive &&
        upscaledImagePath.length === 0 &&
        upscaledBatchFolderPath.length === 0 && (
          <ProgressBar
            batchMode={batchMode}
            progress={progress}
            doubleUpscaylCounter={doubleUpscaylCounter}
            resetImagePaths={resetImagePaths}
          />
        )}

      {/* DEFAULT PANE INFO */}
      {showInformationCard && (
        <InstructionsCard version={version} batchMode={batchMode} />
      )}

      <MoreOptionsDrawer
        zoomAmount={zoomAmount}
        setZoomAmount={setZoomAmount}
        resetImagePaths={resetImagePaths}
      />

      {/* SHOW SELECTED IMAGE */}
      {!batchMode && upscaledImagePath.length === 0 && imagePath.length > 0 && (
        <ImageViewer imagePath={imagePath} setDimensions={setDimensions} />
      )}

      {/* BATCH UPSCALE SHOW SELECTED FOLDER */}
      {showQueue && (
        <BatchQueue
          folder={batchFolderPath}
          resultsFolder={upscaledBatchFolderPath}
          onNames={setQueueShown}
        />
      )}

      {batchMode &&
        !queueActive &&
        upscaledBatchFolderPath.length === 0 &&
        batchFolderPath.length > 0 && (
          <p className="text-base-content select-none">
            <span className="font-bold">
              {t("APP.PROGRESS.BATCH.SELECTED_FOLDER_TITLE")}
            </span>{" "}
            {batchFolderPath}
          </p>
        )}
      {/* BATCH UPSCALE DONE INFO */}

      {batchMode && !queueActive && upscaledBatchFolderPath.length > 0 && (
        <div className="z-50 flex flex-col items-center">
          <p className="text-base-content py-4 font-bold select-none">
            {t("APP.PROGRESS.BATCH.DONE_TITLE")}
          </p>
          <Button className="rounded-field p-3 font-medium text-white/90 transition-colors"
            
            onClick={openFolderHandler}>
            {t("APP.PROGRESS.BATCH.OPEN_UPSCAYLED_FOLDER_TITLE")}
          </Button>
        </div>
      )}

      {!batchMode && viewType === "lens" && upscaledImagePath && imagePath && (
        <LensViewer
          sanitizedImagePath={sanitizedImagePath}
          sanitizedUpscaledImagePath={sanitizedUpscaledImagePath}
        />
      )}

      {/* COMPARISON SLIDER */}
      {!batchMode &&
        viewType === "slider" &&
        imagePath.length > 0 &&
        upscaledImagePath.length > 0 && (
          <SliderView
            sanitizedImagePath={sanitizedImagePath}
            sanitizedUpscaledImagePath={sanitizedUpscaledImagePath}
            zoomAmount={zoomAmount}
          />
        )}
    </div>
  );
};

export default MainContent;
