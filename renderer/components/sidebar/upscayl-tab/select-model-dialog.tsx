import { api } from "@/lib/api";
import React, { useState } from "react";
import { Maximize2, SwatchBookIcon } from "lucide-react";
import { ModelId, MODELS } from "@common/models-list";
import { useAtom, useAtomValue } from "jotai";
import { selectedModelIdAtom } from "@/atoms/user-settings-atom";
import { customModelIdsAtom } from "@/atoms/models-list-atom";
import useTranslation from "@/components/hooks/use-translation";
import { Button } from "@/components/sharpen/controls";
import { Dialog, DialogBody } from "@/components/sharpen/glass";

const SelectModelDialog = () => {
  const t = useTranslation();
  const [selectedModelId, setSelectedModelId] = useAtom(selectedModelIdAtom);

  const customModelIds = useAtomValue(customModelIdsAtom);
  const [open, setOpen] = useState(false);
  const [zoomedModel, setZoomedModel] = useState<ModelId | null>(null);

  const handleModelSelect = (model: ModelId | string) => {
    setSelectedModelId(model);
    setOpen(false);
  };

  const handleZoom = (event: React.MouseEvent, model: ModelId) => {
    event.stopPropagation();
    setZoomedModel(model);
  };

  const selectedName =
    selectedModelId in MODELS
      ? t(
          `APP.MODEL_SELECTION.MODELS.${MODELS[selectedModelId]?.id}.NAME` as any,
        )
      : selectedModelId;

  return (
    <div className="flex flex-col gap-4">
      <Button className="w-full justify-start" onClick={() => setOpen(true)}>
        <SwatchBookIcon className="mr-1 h-5 w-5" aria-hidden />
        {selectedName}
      </Button>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={t("APP.MODEL_SELECTION.DESCRIPTION")}
        closeLabel={t("APP.DIALOG_BOX.CLOSE")}
        maxWidth={34}
      >
        <DialogBody className="max-h-[70dvh]">
          <div className="flex flex-col gap-3">
            {Object.entries(MODELS).map(([id, model]) => {
              const modelId = id as ModelId;
              const selected = selectedModelId === modelId;
              return (
                <div key={modelId} className="relative">
                  <button
                    aria-pressed={selected}
                    className={`ss-option w-full flex-col items-start p-4 ${selected ? "ss-option-selected" : ""}`}
                    onClick={() => handleModelSelect(modelId)}
                  >
                    <p className="font-semibold">
                      {t(`APP.MODEL_SELECTION.MODELS.${modelId}.NAME`)}
                    </p>
                    <p className="text-base-content/70 mb-2 text-left text-sm leading-normal font-normal">
                      {t(`APP.MODEL_SELECTION.MODELS.${modelId}.DESCRIPTION`)}
                    </p>
                    <div className="relative h-52 w-full overflow-hidden rounded-xl">
                      <div className="flex h-full w-full">
                        <img
                          src={api.publicUrl(
                            `model-comparison/${model.id}/before.webp`,
                          )}
                          alt=""
                          className="h-full w-1/2 object-cover"
                        />
                        <img
                          src={api.publicUrl(
                            `model-comparison/${model.id}/after.webp`,
                          )}
                          alt=""
                          className="h-full w-1/2 object-cover"
                        />
                      </div>
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <div className="h-full w-px bg-white opacity-50"></div>
                      </div>
                      <span className="ss-compare-label absolute bottom-2 left-2">
                        {t("APP.MODEL_SELECTION.BEFORE")}
                      </span>
                      <span className="ss-compare-label absolute right-2 bottom-2">
                        {t("APP.MODEL_SELECTION.AFTER")}
                      </span>
                    </div>
                  </button>
                  {/* Beside the option, not inside it: a button cannot hold a button. */}
                  <button
                    type="button"
                    className="ss-dialog-close top-3! right-3!"
                    aria-label={`${t("APP.MODEL_SELECTION.ZOOM")}: ${t(`APP.MODEL_SELECTION.MODELS.${modelId}.NAME`)}`}
                    onClick={(e) => handleZoom(e, modelId)}
                  >
                    <Maximize2 aria-hidden />
                  </button>
                </div>
              );
            })}
            {customModelIds.length > 0 && (
              <p className="step-heading mt-2">
                {t("APP.MODEL_SELECTION.IMPORTED_CUSTOM_MODELS")}
              </p>
            )}
            {customModelIds.map((customModel) => (
              <button
                key={customModel}
                aria-pressed={selectedModelId === customModel}
                className={`ss-option w-full flex-col items-start p-4 ${selectedModelId === customModel ? "ss-option-selected" : ""}`}
                onClick={() => handleModelSelect(customModel)}
              >
                {customModel}
              </button>
            ))}
          </div>
        </DialogBody>
      </Dialog>

      <Dialog
        open={!!zoomedModel}
        onOpenChange={(next) => !next && setZoomedModel(null)}
        title={
          zoomedModel ? t(`APP.MODEL_SELECTION.MODELS.${zoomedModel}.NAME`) : ""
        }
        hideTitle
        closeLabel={t("APP.DIALOG_BOX.CLOSE")}
        maxWidth={90}
        bare
      >
        {zoomedModel && (
          <div className="relative flex h-[80dvh] w-full overflow-hidden rounded-[20px] bg-black">
            {(["before", "after"] as const).map((side) => (
              <div key={side} className="relative h-full w-1/2">
                <img
                  src={api.publicUrl(
                    `model-comparison/${MODELS[zoomedModel]?.id}/${side}.webp`,
                  )}
                  alt=""
                  className="h-full w-full object-contain"
                />
                <span
                  className={`ss-compare-label absolute bottom-4 ${side === "before" ? "left-4" : "right-4"}`}
                >
                  {t(
                    side === "before"
                      ? "APP.MODEL_SELECTION.BEFORE"
                      : "APP.MODEL_SELECTION.AFTER",
                  )}
                </span>
              </div>
            ))}
          </div>
        )}
      </Dialog>
    </div>
  );
};

export default SelectModelDialog;
