import { useState, useEffect, useRef } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { customModelIdsAtom } from "@/atoms/models-list-atom";
import {
  batchModeAtom,
  savedOutputPathAtom,
  progressAtom,
  rememberOutputFolderAtom,
  userStatsAtom,
} from "@/atoms/user-settings-atom";
import useLogger from "@/components/hooks/use-logger";
import SharpenLogo from "@/components/icons/sharpen-logo";
import { translationAtom } from "@/atoms/translations-atom";
import Sidebar from "@/components/sidebar";
import MainContent from "@/components/main-content";
import getDirectoryFromPath from "@common/get-directory-from-path";
import { FEATURE_FLAGS } from "@common/feature-flags";
import { ImageFormat, VALID_IMAGE_FORMATS } from "@/lib/valid-formats";
import { initCustomModels } from "@/components/hooks/use-custom-models";
import { OnboardingDialog } from "@/components/main-content/onboarding-dialog";
import useSystemInfo from "@/components/hooks/use-system-info";
import { api } from "@/lib/api";
import { toast } from "@/components/sharpen/glass";

const App = () => {
  const t = useAtomValue(translationAtom);
  const logit = useLogger();
  const { systemInfo } = useSystemInfo();

  initCustomModels();

  const [isLoading, setIsLoading] = useState(true);
  const [imagePath, setImagePath] = useState("");
  const [upscaledImagePath, setUpscaledImagePath] = useState("");
  const [dimensions, setDimensions] = useState({
    width: null,
    height: null,
  });
  const setOutputPath = useSetAtom(savedOutputPathAtom);
  const rememberOutputFolder = useAtomValue(rememberOutputFolderAtom);
  const batchMode = useAtomValue(batchModeAtom);
  const [batchFolderPath, setBatchFolderPath] = useState("");
  const [upscaledBatchFolderPath, setUpscaledBatchFolderPath] = useState("");
  const setProgress = useSetAtom(progressAtom);
  const [doubleUpscaylCounter, setDoubleUpscaylCounter] = useState(0);
  // Set once the backend reports passes itself (Tauri).
  const passEvents = useRef(false);
  const setModelIds = useSetAtom(customModelIdsAtom);
  const setUserStats = useSetAtom(userStatsAtom);

  const selectImageHandler = async () => {
    resetImagePaths();
    const path = await api.selectImage();
    if (path === null) return;
    logit("Selected Image Path: ", path);
    setImagePath(path);
    const dirname = getDirectoryFromPath(path);
    logit("Selected Image Directory: ", dirname);
    if (!FEATURE_FLAGS.APP_STORE_BUILD) {
      if (!rememberOutputFolder) {
        setOutputPath(dirname);
      }
    }
    validateImagePath(path);
  };

  const selectFolderHandler = async () => {
    resetImagePaths();
    const path = await api.selectFolder();
    if (path !== null) {
      logit("Selected Folder Path: ", path);
      setBatchFolderPath(path);
      if (!rememberOutputFolder) {
        setOutputPath(path);
      }
    } else {
      logit("Folder selection cancelled");
      setBatchFolderPath("");
      if (!rememberOutputFolder) {
        setOutputPath("");
      }
    }
  };

  const validateImagePath = (path: string) => {
    if (path.length > 0) {
      logit("imagePath: ", path);
      const extension = path.split(".").pop().toLowerCase() as ImageFormat;
      logit("Extension: ", extension);
      if (!VALID_IMAGE_FORMATS.includes(extension)) {
        toast(t("ERRORS.INVALID_IMAGE_ERROR.TITLE"), {
          description: t("ERRORS.INVALID_IMAGE_ERROR.DESCRIPTION"),
        });
        resetImagePaths();
      }
    } else {
      resetImagePaths();
    }
  };

  // BACKEND EVENTS
  useEffect(() => {
    const handleErrors = (data: string) => {
      if (data.includes("Invalid GPU")) {
        toast(t("ERRORS.GPU_ERROR.TITLE"), {
          description: t("ERRORS.GPU_ERROR.DESCRIPTION", { data }),
          action: {
            label: t("ERRORS.COPY_ERROR.TITLE"),
            onClick: ()=> navigator.clipboard.writeText(data)
          },
          cancel: {
            label: t("ERRORS.OPEN_DOCS_BUTTON_TITLE"),
            onClick: () => api.openExternal("https://github.com/jorgeadev/sharpen-studio/issues")
          }
        })
        resetImagePaths();
      } else if (data.includes("write") || data.includes("read")) {
        if (batchMode) return;
      toast(t("ERRORS.READ_WRITE_ERROR.TITLE"), {
          description: t("ERRORS.READ_WRITE_ERROR.DESCRIPTION", { data }),
          action: {
            label: t("ERRORS.COPY_ERROR.TITLE"),
            onClick: ()=> navigator.clipboard.writeText(data)
          },
          cancel: {
            label: t("ERRORS.OPEN_DOCS_BUTTON_TITLE"),
            onClick: () => api.openExternal("https://github.com/jorgeadev/sharpen-studio/issues")
          }
        })
        resetImagePaths();
      } else if (data.includes("tile size")) {
        toast(t("ERRORS.TILE_SIZE_ERROR.TITLE"), {
          description: t("ERRORS.TILE_SIZE_ERROR.DESCRIPTION", { data }),
        });
        resetImagePaths();
      } else if (data.includes("uncaughtException")) {
        toast(t("ERRORS.EXCEPTION_ERROR.TITLE"), {
          description: t("ERRORS.EXCEPTION_ERROR.DESCRIPTION"),
        });
        resetImagePaths();
      }
    };
    const recordStats = () =>
      setUserStats((prev) => ({
        ...prev,
        lastUpscaylDuration: new Date().getTime() - prev.lastUsedAt,
        averageUpscaylTime:
          (prev.averageUpscaylTime * prev.totalUpscayls +
            (new Date().getTime() - prev.lastUsedAt)) /
          (prev.totalUpscayls + 1),
      }));

    const offs = [
      api.on("log", (data) => {
        logit(`BACKEND REPORTED: `, data);
      }),
      api.on("finishing", () => {
        setProgress(t("APP.PROGRESS.PROCESSING_TITLE"));
      }),
      api.on("warning", (data) => {
        toast(t("WARNING.GENERIC_WARNING.TITLE"), { description: data });
      }),
      api.on("metadataError", (data) => {
        toast(t("ERRORS.METADATA_ERROR.TITLE"), { description: data });
      }),
      api.on("error", (data) => {
        toast(t("ERRORS.GENERIC_ERROR.TITLE"), { description: data });
        resetImagePaths();
      }),
      api.on("pass", ({ number }) => {
        passEvents.current = true;
        setDoubleUpscaylCounter(number);
      }),
      api.on("progress", ({ mode, data }) => {
        if (data.length > 0 && data.length < 10) {
          // Electron sends no pass events: count a pass at each engine "0.00%" there.
          if (mode === "double" && data === "0.00%" && !passEvents.current) {
            setDoubleUpscaylCounter((n) => n + 1);
          }
          setProgress(data);
        } else if (mode === "image" && data.includes("converting")) {
          setProgress(t("APP.PROGRESS.SCALING_CONVERTING_TITLE"));
        } else if (mode !== "double" && data.includes("Successful")) {
          setProgress(t("APP.PROGRESS.SUCCESS_TITLE"));
        }
        handleErrors(data);
        logit(`${mode.toUpperCase()}_PROGRESS: `, data);
      }),
      api.on("done", ({ mode, path }) => {
        setProgress("");
        if (mode === "batch") {
          setUpscaledBatchFolderPath(path);
        } else if (mode === "double") {
          setTimeout(() => setUpscaledImagePath(path), 500);
          setDoubleUpscaylCounter(0);
        } else {
          setUpscaledImagePath(path);
        }
        recordStats();
        logit(`${mode.toUpperCase()}_DONE: `, path);
      }),
      api.on("customModels", (data) => {
        logit(`CUSTOM_MODEL_FILES_LIST: `, data);
        setModelIds(data);
      }),
    ];
    return () => offs.forEach((off) => off());
  }, []);

  // LOADING STATE
  useEffect(() => {
    setIsLoading(false);
  }, []);

  // SYSTEM INFO
  useEffect(() => {
    if (systemInfo) logit("System Info:", JSON.stringify(systemInfo));
  }, [systemInfo]);

  // HANDLERS
  const resetImagePaths = () => {
    logit("Resetting image paths");
    setDimensions({
      width: null,
      height: null,
    });
    setProgress("");
    setImagePath("");
    setUpscaledImagePath("");
    setBatchFolderPath("");
    setUpscaledBatchFolderPath("");
  };

  if (isLoading) {
    return (
      <SharpenLogo className="absolute top-1/2 left-1/2 w-36 -translate-x-1/2 -translate-y-1/2 animate-pulse" />
    );
  }

  return (
    <div
      className="bg-base-300 flex h-screen w-screen flex-row overflow-hidden"
      onPaste={(e) => console.log(e)}
    >
      <Sidebar
        imagePath={imagePath}
        dimensions={dimensions}
        setUpscaledImagePath={setUpscaledImagePath}
        batchFolderPath={batchFolderPath}
        setUpscaledBatchFolderPath={setUpscaledBatchFolderPath}
        selectImageHandler={selectImageHandler}
        selectFolderHandler={selectFolderHandler}
      />
      <MainContent
        imagePath={imagePath}
        resetImagePaths={resetImagePaths}
        upscaledBatchFolderPath={upscaledBatchFolderPath}
        setImagePath={setImagePath}
        validateImagePath={validateImagePath}
        selectFolderHandler={selectFolderHandler}
        selectImageHandler={selectImageHandler}
        batchFolderPath={batchFolderPath}
        upscaledImagePath={upscaledImagePath}
        doubleUpscaylCounter={doubleUpscaylCounter}
        setDimensions={setDimensions}
      />
      <OnboardingDialog />
    </div>
  );
};

export default App;
