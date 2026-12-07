import { isBuiltInModel, MODELS, type ModelId } from "@common/models-list";
import { useAtom, useAtomValue } from "jotai";
import { Check, SwatchBookIcon } from "lucide-react";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import { customModelIdsAtom } from "@/atoms/models-list-atom";
import { selectedModelIdAtom } from "@/atoms/user-settings-atom";
import useTranslation from "@/components/hooks/use-translation";
import { CompareHandle } from "@/components/main-content/compare-handle";
import { Button } from "@/components/sharpen/controls";
import { Dialog, DialogBody } from "@/components/sharpen/glass";
import { api } from "@/lib/api";

/**
 * A sample image before and after a model, split by a divider that follows a drag anywhere on
 * the image, or the arrow keys once the divider has focus.
 */
function BeforeAfter({ model }: { model: ModelId }) {
  const t = useTranslation();
  const [pos, setPos] = useState(50);
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const clamp = (v: number) => Math.min(100, Math.max(0, v));
  const moveTo = (clientX: number) => {
    const r = box.current!.getBoundingClientRect();
    setPos(clamp(((clientX - r.left) / r.width) * 100));
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 2;
    const next = { ArrowLeft: pos - step, ArrowRight: pos + step, Home: 0, End: 100 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    setPos(clamp(next));
  };
  const src = (side: "before" | "after") => api.publicUrl(`model-comparison/${MODELS[model].id}/${side}.webp`);

  return (
    <div
      ref={box}
      className="relative h-full w-full cursor-ew-resize touch-none overflow-hidden select-none"
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        moveTo(e.clientX);
      }}
      onPointerMove={(e) => dragging.current && moveTo(e.clientX)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
    >
      <img src={src("after")} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
      <img
        src={src("before")}
        alt=""
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover"
        style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
      />
      <div
        role="slider"
        tabIndex={0}
        aria-label={t("APP.MODEL_SELECTION.DIVIDER")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pos)}
        onKeyDown={onKeyDown}
        className="absolute top-0 bottom-0 -translate-x-1/2 outline-none"
        style={{ left: `${pos}%` }}
      >
        <CompareHandle />
      </div>
      <span className="ss-compare-label pointer-events-none absolute bottom-3 left-3">
        {t("APP.MODEL_SELECTION.BEFORE")}
      </span>
      <span className="ss-compare-label pointer-events-none absolute right-3 bottom-3">
        {t("APP.MODEL_SELECTION.AFTER")}
      </span>
    </div>
  );
}

/** The licence badge of the models that forbid paid work. */
function NonCommercial() {
  const t = useTranslation();
  return (
    <span className="ss-badge ss-badge-nc" title={t("APP.MODEL_SELECTION.NON_COMMERCIAL_HINT")}>
      {t("APP.MODEL_SELECTION.NON_COMMERCIAL")}
    </span>
  );
}

/**
 * The model picker: the models on the left, the one being looked at large on the right with a
 * before/after sample. A click previews a model; "Use this model", a double-click or Enter picks it.
 */
const SelectModelDialog = () => {
  const t = useTranslation();
  const [selectedModelId, setSelectedModelId] = useAtom(selectedModelIdAtom);
  const customModelIds = useAtomValue(customModelIdsAtom);
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<string>(selectedModelId);
  const listRef = useRef<HTMLDivElement>(null);

  const builtIn = Object.keys(MODELS) as ModelId[];
  const ids: string[] = [...builtIn, ...customModelIds];
  const name = (id: string) => (isBuiltInModel(id) ? t(`APP.MODEL_SELECTION.MODELS.${id}.NAME`) : id);
  const optionEl = (id: string) =>
    listRef.current?.querySelector<HTMLElement>(`[data-model="${CSS.escape(id)}"]`) ?? null;

  // Opening shows the model in use, with its row in view and focused.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs only when the listed values change, on purpose
  useEffect(() => {
    if (!open) return;
    setPreview(selectedModelId);
    const frame = requestAnimationFrame(() => {
      const el = optionEl(selectedModelId);
      el?.scrollIntoView({ block: "nearest" });
      el?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  const choose = (id: string) => {
    setSelectedModelId(id);
    setOpen(false);
  };

  const onListKeyDown = (e: React.KeyboardEvent) => {
    const i = Math.max(0, ids.indexOf(preview));
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(preview);
      return;
    }
    const next = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: ids.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const id = ids[Math.min(ids.length - 1, Math.max(0, next))];
    setPreview(id);
    const el = optionEl(id);
    el?.focus();
    el?.scrollIntoView({ block: "nearest" });
  };

  const option = (id: string) => {
    const known = isBuiltInModel(id);
    const inUse = id === selectedModelId;
    return (
      // biome-ignore lint/a11y/useKeyWithClickEvents: the listbox handles the keys (arrows, Home, End, Enter)
      <div
        key={id}
        role="option"
        data-model={id}
        aria-selected={id === preview}
        tabIndex={id === preview ? 0 : -1}
        className="ss-option ss-model-option w-full flex-col items-stretch px-3.5 py-3"
        onClick={() => setPreview(id)}
        onDoubleClick={() => choose(id)}
      >
        <div className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate font-medium">{name(id)}</span>
          {inUse && (
            <span className="ss-model-inuse">
              <Check aria-hidden className="h-3.5 w-3.5" />
              {t("APP.MODEL_SELECTION.IN_USE")}
            </span>
          )}
        </div>
        {known && (
          <>
            <p className="text-base-content/65 line-clamp-2 text-xs leading-snug">
              {t(`APP.MODEL_SELECTION.MODELS.${id}.DESCRIPTION`)}
            </p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              <span className="ss-badge">{t(`APP.MODEL_SELECTION.MODELS.${id}.TAG`)}</span>
              {MODELS[id].nonCommercial && <NonCommercial />}
            </div>
          </>
        )}
      </div>
    );
  };

  const previewKnown = isBuiltInModel(preview);

  return (
    <div className="flex flex-col gap-4">
      <Button className="w-full justify-start" onClick={() => setOpen(true)}>
        <SwatchBookIcon className="mr-1 h-5 w-5 shrink-0" aria-hidden />
        <span className="min-w-0 truncate">{name(selectedModelId)}</span>
        {isBuiltInModel(selectedModelId) && MODELS[selectedModelId].nonCommercial && (
          <span className="ss-badge ss-badge-nc ml-auto shrink-0">{t("APP.MODEL_SELECTION.NON_COMMERCIAL")}</span>
        )}
      </Button>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={t("APP.MODEL_SELECTION.DESCRIPTION")}
        description={t("APP.MODEL_SELECTION.SUBTITLE")}
        closeLabel={t("APP.DIALOG_BOX.CLOSE")}
        maxWidth={66}
        // Wide windows: a fixed height that the list and the sample share (the list scrolls).
        className="md:h-[min(58rem,calc(100dvh-4rem))]"
      >
        <DialogBody className="flex flex-1 flex-col overflow-x-hidden md:overflow-visible">
          <div className="grid gap-5 md:min-h-0 md:flex-1 md:grid-cols-[19rem_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)]">
            {/* biome-ignore lint/a11y/useSemanticElements: a listbox of cards, which a <select> cannot show */}
            <div
              ref={listRef}
              role="listbox"
              aria-label={t("APP.MODEL_SELECTION.LIST")}
              onKeyDown={onListKeyDown}
              className="order-2 -mx-1 flex min-h-0 flex-col gap-1.5 px-1 py-1 md:order-1 md:overflow-y-auto"
            >
              {builtIn.map(option)}
              {customModelIds.length > 0 && (
                // biome-ignore lint/a11y/useSemanticElements: a group of listbox options; a fieldset would break the listbox
                <div role="group" aria-labelledby="ss-custom-models" className="mt-3 flex flex-col gap-1.5">
                  <p id="ss-custom-models" className="step-heading px-1">
                    {t("APP.MODEL_SELECTION.IMPORTED_CUSTOM_MODELS")}
                  </p>
                  {customModelIds.map(option)}
                </div>
              )}
            </div>

            <section className="order-1 flex min-h-0 flex-col gap-4 md:order-2" aria-live="polite">
              <div className="ss-model-stage h-64 shrink-0 md:h-auto md:min-h-0 md:flex-1 md:shrink">
                {previewKnown ? (
                  <BeforeAfter key={preview} model={preview} />
                ) : (
                  <div className="text-base-content/60 flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-sm">
                    <SwatchBookIcon className="h-7 w-7" aria-hidden />
                    {t("APP.MODEL_SELECTION.NO_PREVIEW")}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-semibold">{name(preview)}</h3>
                    {previewKnown && <span className="ss-badge">{t(`APP.MODEL_SELECTION.MODELS.${preview}.TAG`)}</span>}
                    {previewKnown && MODELS[preview].nonCommercial && <NonCommercial />}
                  </div>
                  {previewKnown && (
                    <p className="text-base-content/70 mt-1 text-sm">
                      {t(`APP.MODEL_SELECTION.MODELS.${preview}.DESCRIPTION`)}
                      {MODELS[preview].nonCommercial && <> {t("APP.MODEL_SELECTION.NON_COMMERCIAL_HINT")}</>}
                    </p>
                  )}
                </div>
                <Button variant="primary" className="shrink-0 px-6" onClick={() => choose(preview)}>
                  {t("APP.MODEL_SELECTION.USE")}
                </Button>
              </div>
            </section>
          </div>
        </DialogBody>
      </Dialog>
    </div>
  );
};

export default SelectModelDialog;
