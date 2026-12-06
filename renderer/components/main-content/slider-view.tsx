import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ReactCompareSlider } from "react-compare-slider";
import { Maximize2, Minus, Plus } from "lucide-react";
import { CompareHandle } from "./compare-handle";
import useTranslation from "../hooks/use-translation";

/** Zoom, relative to the whole image fitting the view (1 = fit = "100%"), and the pan in px. */
type View = { zoom: number; x: number; y: number };

const FIT: View = { zoom: 1, x: 0, y: 0 };
/** How far in the zoom goes: at least 8× the fit, and at least 4× actual pixels. */
const MAX_FIT_ZOOM = 8;
const MAX_PIXEL_ZOOM = 4;
/** One step of the buttons and keys. */
const STEP = 1.25;

/**
 * The before/after comparison of a finished upscale. It opens with the whole image in view
 * (100%); the wheel zooms where the pointer is, a drag pans, and the toolbar has zoom out,
 * zoom in, fit and actual pixels (1:1). Both images share one view, so they stay aligned.
 * Only the handle moves the divider, so a drag on the image always pans.
 */
const SliderView = ({
  sanitizedImagePath,
  sanitizedUpscaledImagePath,
}: {
  sanitizedImagePath: string;
  sanitizedUpscaledImagePath: string;
}) => {
  const t = useTranslation();
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View>(FIT);
  const [panning, setPanning] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);

  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // A new result opens fitted again.
  useEffect(() => setView(FIT), [sanitizedUpscaledImagePath]);

  // Where the fitted image sits in the box (object-fit: contain).
  const fitScale = natural.w && box.w ? Math.min(box.w / natural.w, box.h / natural.h) : 1;
  const fitted = { w: natural.w * fitScale, h: natural.h * fitScale };
  const offset = { x: (box.w - fitted.w) / 2, y: (box.h - fitted.h) / 2 };
  /** Zoom at which one image pixel is one screen pixel. */
  const actualPixels = fitScale > 0 ? 1 / fitScale : 1;
  const maxZoom = Math.max(MAX_FIT_ZOOM, actualPixels * MAX_PIXEL_ZOOM);
  /** Out as far as the fit, or to actual pixels when a small image is enlarged to fit. */
  const minZoom = Math.min(1, actualPixels);

  /** Keeps the image covering the view when it is larger than it, centred when it is smaller. */
  const clamp = useCallback(
    (v: View): View => {
      if (!fitted.w || !fitted.h) return FIT; // not loaded yet
      const zoom = Math.min(maxZoom, Math.max(minZoom, v.zoom));
      // On one axis: the picture starts `start` px into the box and is `size` px long when fitted.
      // Zoomed, its near edge lands at start * zoom + pan.
      const axis = (pan: number, size: number, start: number, room: number) => {
        const scaled = size * zoom;
        const edge = start * zoom + pan;
        // Smaller than the view: centred. Larger: no gap at either side.
        const wanted = scaled <= room ? (room - scaled) / 2 : Math.min(0, Math.max(room - scaled, edge));
        return wanted - start * zoom;
      };
      return { zoom, x: axis(v.x, fitted.w, offset.x, box.w), y: axis(v.y, fitted.h, offset.y, box.h) };
    },
    [maxZoom, minZoom, fitted.w, fitted.h, offset.x, offset.y, box.w, box.h],
  );

  /** Zooms to `zoom`, keeping the point (px, py) of the box where it is. */
  const zoomAt = useCallback(
    (zoom: number, px = box.w / 2, py = box.h / 2) => {
      setView((v) => {
        const next = Math.min(maxZoom, Math.max(minZoom, zoom));
        const k = next / v.zoom;
        return clamp({ zoom: next, x: px - (px - v.x) * k, y: py - (py - v.y) * k });
      });
    },
    [box.w, box.h, maxZoom, minZoom, clamp],
  );

  // A resized window or a newly loaded image: keep the view inside the new bounds.
  useEffect(() => setView((v) => clamp(v)), [clamp]);

  // The wheel zooms where the pointer is. (A non-passive listener, so the page does not scroll.)
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018));
      setView((v) => {
        const next = Math.min(maxZoom, Math.max(minZoom, v.zoom * factor));
        const k = next / v.zoom;
        const px = e.clientX - r.left;
        const py = e.clientY - r.top;
        return clamp({ zoom: next, x: px - (px - v.x) * k, y: py - (py - v.y) * k });
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [maxZoom, minZoom, clamp]);

  // Keys, while the pointer or focus is on the viewer: + and - zoom, 0 fits, 1 shows actual pixels.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "+" || e.key === "=") zoomAt(view.zoom * STEP);
    else if (e.key === "-" || e.key === "_") zoomAt(view.zoom / STEP);
    else if (e.key === "0") setView(FIT);
    else if (e.key === "1") zoomAt(actualPixels);
    else return;
    e.preventDefault();
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("[data-viewer-control], .ss-compare-handle")) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setPanning(true);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    d.x = e.clientX;
    d.y = e.clientY;
    setView((v) => clamp({ ...v, x: v.x + dx, y: v.y + dy }));
  };
  const endPan = (e: React.PointerEvent) => {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    setPanning(false);
  };

  // Double-click: fit when zoomed in, else actual pixels (or 2× for a small image) where it was clicked.
  const onDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation(); // the page behind opens the image picker on a double-click
    if ((e.target as HTMLElement).closest("[data-viewer-control]")) return;
    if (Math.abs(view.zoom - 1) > 0.01) return setView(FIT);
    const r = boxRef.current!.getBoundingClientRect();
    zoomAt(actualPixels > 1.05 ? actualPixels : 2, e.clientX - r.left, e.clientY - r.top);
  };

  const transform = `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`;
  const layer = (src: string, alt: string, onLoad?: (e: React.SyntheticEvent<HTMLImageElement>) => void) => (
    <div className="absolute inset-0 overflow-hidden">
      <img
        src={src}
        alt={alt}
        onLoad={onLoad}
        draggable={false}
        style={{ transform, transformOrigin: "0 0", imageRendering: view.zoom * fitScale >= 2 ? "pixelated" : "auto" }}
        className="h-full w-full object-contain select-none"
      />
    </div>
  );

  const percent = Math.round(view.zoom * 100);

  return (
    <div
      ref={boxRef}
      tabIndex={0}
      aria-label={t("APP.VIEWER.LABEL")}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endPan}
      onPointerCancel={endPan}
      onDoubleClick={onDoubleClick}
      className={`relative h-screen w-full overflow-hidden outline-none ${view.zoom > 1.001 ? (panning ? "cursor-grabbing" : "cursor-grab") : ""}`}
    >
      <ReactCompareSlider
        onlyHandleDraggable
        itemOne={
          <>
            {layer(sanitizedImagePath, t("APP.SLIDER.ORIGINAL_TITLE"))}
            <p className="ss-compare-label absolute bottom-4 left-4 z-10">{t("APP.SLIDER.ORIGINAL_TITLE")}</p>
          </>
        }
        itemTwo={
          <>
            {layer(sanitizedUpscaledImagePath, t("APP.SLIDER.UPSCAYLED_TITLE"), (e) =>
              setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight }),
            )}
            <p className="ss-compare-label absolute right-4 bottom-4 z-10">{t("APP.SLIDER.UPSCAYLED_TITLE")}</p>
          </>
        }
        handle={<CompareHandle />}
        className="h-full w-full"
      />

      <div
        data-viewer-control=""
        role="toolbar"
        aria-label={t("APP.VIEWER.TOOLBAR")}
        className="ss-viewer-toolbar absolute top-4 left-1/2 z-20 flex -translate-x-1/2 items-center"
      >
        <button type="button" onClick={() => zoomAt(view.zoom / STEP)} disabled={view.zoom <= minZoom + 0.001} aria-label={t("APP.VIEWER.ZOOM_OUT")} title={`${t("APP.VIEWER.ZOOM_OUT")} (−)`}>
          <Minus aria-hidden />
        </button>
        <output className="ss-viewer-zoom" aria-live="polite">{percent}%</output>
        <button type="button" onClick={() => zoomAt(view.zoom * STEP)} disabled={view.zoom >= maxZoom} aria-label={t("APP.VIEWER.ZOOM_IN")} title={`${t("APP.VIEWER.ZOOM_IN")} (+)`}>
          <Plus aria-hidden />
        </button>
        <span className="ss-viewer-sep" aria-hidden />
        <button type="button" onClick={() => setView(FIT)} aria-pressed={Math.abs(view.zoom - 1) < 0.001} aria-label={t("APP.VIEWER.FIT")} title={`${t("APP.VIEWER.FIT")} (0)`}>
          <Maximize2 aria-hidden />
        </button>
        <button type="button" className="ss-viewer-text" onClick={() => zoomAt(actualPixels)} aria-pressed={Math.abs(view.zoom - actualPixels) < 0.01} aria-label={t("APP.VIEWER.ACTUAL_PIXELS")} title={`${t("APP.VIEWER.ACTUAL_PIXELS")} (1)`}>
          1:1
        </button>
      </div>
    </div>
  );
};

export default SliderView;
