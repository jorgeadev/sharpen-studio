import { FEATURE_FLAGS } from "@common/feature-flags";
import { useAtom, useAtomValue } from "jotai";
import type React from "react";
import { useMemo } from "react";
import { translationAtom } from "@/atoms/translations-atom";
import { Button, CheckBox, Toggle } from "@/components/sharpen/controls";
import { HelpPopover, toast } from "@/components/sharpen/glass";
import { api } from "@/lib/api";
import type { ImageFormat } from "@/lib/valid-formats";
import {
  customWidthAtom,
  progressAtom,
  rememberOutputFolderAtom,
  savedOutputPathAtom,
  scaleAtom,
  useCustomWidthAtom,
} from "../../../atoms/user-settings-atom";
import useLogger from "../../hooks/use-logger";
import { SelectImageScale } from "../settings-tab/select-image-scale";
import { Presets } from "./presets";
import SelectModelDialog from "./select-model-dialog";

interface IProps {
  selectImageHandler: () => Promise<void>;
  selectFolderHandler: () => Promise<void>;
  upscaylHandler: () => Promise<void>;
  batchMode: boolean;
  setBatchMode: React.Dispatch<React.SetStateAction<boolean>>;
  imagePath: string;
  doubleUpscayl: boolean;
  setDoubleUpscayl: React.Dispatch<React.SetStateAction<boolean>>;
  dimensions: {
    width: number | null;
    height: number | null;
  };
  setSaveImageAs: React.Dispatch<React.SetStateAction<ImageFormat>>;
  setGpuId: React.Dispatch<React.SetStateAction<string>>;
}

function UpscaylSteps({
  selectImageHandler,
  selectFolderHandler,
  upscaylHandler,
  batchMode,
  setBatchMode,
  imagePath,
  doubleUpscayl,
  setDoubleUpscayl,
  dimensions,
}: IProps) {
  const [scale, setScale] = useAtom(scaleAtom);
  const [outputPath, setOutputPath] = useAtom(savedOutputPathAtom);
  const [progress, setProgress] = useAtom(progressAtom);
  const rememberOutputFolder = useAtomValue(rememberOutputFolderAtom);
  const customWidth = useAtomValue(customWidthAtom);
  const useCustomWidth = useAtomValue(useCustomWidthAtom);

  const logit = useLogger();
  const t = useAtomValue(translationAtom);

  const outputHandler = async () => {
    const path = await api.selectFolder();
    if (path !== null) {
      logit("Setting Output Path: ", path);
      setOutputPath(path);
    } else {
      setOutputPath(null);
    }
  };

  const upscaylResolution = useMemo(() => {
    const newDimensions = {
      width: dimensions.width,
      height: dimensions.height,
    };

    const doubleScale = parseInt(scale, 10) * parseInt(scale, 10);
    const singleScale = parseInt(scale, 10);

    if (doubleUpscayl) {
      if (useCustomWidth) {
        newDimensions.width = customWidth;
        newDimensions.height = Math.round(customWidth * (dimensions.height / dimensions.width));
      } else {
        const newWidth = dimensions.width * doubleScale;
        const newHeight = dimensions.height * doubleScale;
        newDimensions.width = newWidth;
        newDimensions.height = newHeight;
      }
    } else {
      if (useCustomWidth) {
        newDimensions.width = customWidth;
        newDimensions.height = Math.round(customWidth * (dimensions.height / dimensions.width));
      } else {
        newDimensions.width = dimensions.width * singleScale;
        newDimensions.height = dimensions.height * singleScale;
      }
    }

    return newDimensions;
  }, [dimensions.width, dimensions.height, doubleUpscayl, scale]);

  return (
    <div className={`animate-step-in animate flex h-screen flex-col gap-7 overflow-x-hidden overflow-y-auto p-5`}>
      {/* BATCH OPTION */}
      <div className="flex flex-row items-center gap-2">
        <Toggle
          label={t("APP.BATCH_MODE.TITLE")}
          checked={batchMode}
          onChange={() => {
            if (!rememberOutputFolder) {
              setOutputPath("");
            }
            setProgress("");
            setBatchMode((oldValue) => !oldValue);
          }}
        />
        <p className="text-sm">{t("APP.BATCH_MODE.TITLE")}</p>
        <HelpPopover label={`${t("APP.BATCH_MODE.TITLE")}: ?`}>{t("APP.BATCH_MODE.DESCRIPTION")}</HelpPopover>
      </div>

      <Presets />

      {/* STEP 1 */}
      <div className="animate-step-in">
        <p className="step-heading">{t("APP.FILE_SELECTION.TITLE")}</p>
        <Button
          className="w-full"
          onClick={!batchMode ? selectImageHandler : selectFolderHandler}
          title={imagePath || undefined}
        >
          {batchMode ? t("APP.FILE_SELECTION.BATCH_MODE_TYPE") : t("APP.FILE_SELECTION.SINGLE_MODE_TYPE")}
        </Button>
      </div>

      {/* STEP 2 */}
      <div className="animate-step-in group flex flex-col gap-4">
        <div>
          <p className="step-heading">{t("APP.MODEL_SELECTION.TITLE")}</p>

          <SelectModelDialog />
        </div>

        {!batchMode && (
          <div className="flex items-center gap-2.5">
            <CheckBox
              label={t("APP.DOUBLE_UPSCAYL.TITLE")}
              checked={doubleUpscayl}
              onChange={(checked) => {
                if (checked) {
                  setDoubleUpscayl(true);
                } else {
                  setDoubleUpscayl(false);
                }
              }}
            />
            <button
              type="button"
              tabIndex={-1}
              className="cursor-pointer text-left text-sm select-none"
              onClick={() => setDoubleUpscayl((prev) => !prev)}
            >
              {t("APP.DOUBLE_UPSCAYL.TITLE")}
            </button>
            <HelpPopover label={`${t("APP.DOUBLE_UPSCAYL.TITLE")}: ?`}>
              {t("APP.DOUBLE_UPSCAYL.DESCRIPTION")}
            </HelpPopover>
          </div>
        )}

        <SelectImageScale scale={scale} setScale={setScale} hideInfo />
      </div>

      {/* STEP 3 */}
      <div className="animate-step-in">
        <div className="flex flex-col pb-2">
          <div className="step-heading flex items-center gap-2">
            <span className="leading-none">{t("APP.OUTPUT_PATH_SELECTION.TITLE")}</span>
            {FEATURE_FLAGS.APP_STORE_BUILD && (
              <button
                type="button"
                className="ss-badge ss-badge-outline cursor-pointer"
                onClick={() => alert(t("APP.OUTPUT_PATH_SELECTION.MAC_APP_STORE_ALERT"))}
              >
                ?
              </button>
            )}
          </div>
          {!outputPath && FEATURE_FLAGS.APP_STORE_BUILD && (
            <div className="text-xs">
              <span className="rounded-field bg-base-200 text-base-content/50 px-2 font-medium uppercase">
                {t("APP.OUTPUT_PATH_SELECTION.NOT_SELECTED")}
              </span>
            </div>
          )}
        </div>
        {!batchMode && !FEATURE_FLAGS.APP_STORE_BUILD && (
          <p className="text-base-content/70 mb-2.5 text-xs">
            {!batchMode
              ? t("APP.OUTPUT_PATH_SELECTION.DEFAULT_IMG_PATH")
              : t("APP.OUTPUT_PATH_SELECTION.DEFAULT_FOLDER_PATH")}
          </p>
        )}
        <Button className="w-full" title={outputPath || undefined} onClick={outputHandler}>
          {t("APP.OUTPUT_PATH_SELECTION.BUTTON_TITLE")}
        </Button>
      </div>

      {/* STEP 4 */}
      <div className="animate-step-in">
        <p className="step-heading">{t("APP.SCALE_SELECTION.TITLE")}</p>
        {dimensions.width && dimensions.height && (
          <p className="text-base-content/70 mb-2.5 text-xs">
            {t("APP.SCALE_SELECTION.FROM_TITLE")}
            <span className="text-base-content font-semibold tabular-nums">
              {dimensions.width}×{dimensions.height}
            </span>
            {t("APP.SCALE_SELECTION.TO_TITLE")}
            <span className="text-base-content font-semibold tabular-nums">
              {upscaylResolution.width}×{upscaylResolution.height}
            </span>
          </p>
        )}
        <Button
          variant="primary"
          className="w-full"
          onClick={
            progress.length > 0 || !outputPath
              ? () => toast(t("APP.SCALE_SELECTION.NO_OUTPUT_FOLDER_ALERT"))
              : upscaylHandler
          }
        >
          {progress.length > 0
            ? t("APP.SCALE_SELECTION.IN_PROGRESS_BUTTON_TITLE")
            : t("APP.SCALE_SELECTION.START_BUTTON_TITLE")}
        </Button>
      </div>
    </div>
  );
}

export default UpscaylSteps;
