import { Maximize2, Minus, Plus } from "lucide-react";
import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { type Pyramid, usePyramid } from "@/lib/image-pyramid";
import useTranslation from "../hooks/use-translation";
import { CompareHandle } from "./compare-handle";
import { fitIn, useCanvasSurface } from "./image-canvas";

/** Zoom, relative to the whole image fitting the view (1 = fit = "100%"), and the pan in px. */
type View = { zoom: number; x: number; y: number };

const FIT: View = { zoom: 1, x: 0, y: 0 };
/** How far in the zoom goes: at least 8× the fit, and at least 4× actual pixels. */
const MAX_FIT_ZOOM = 8;
const MAX_PIXEL_ZOOM = 4;
/** One step of the buttons and keys. */
const STEP = 1.25;

/**
 * The before/after comparison of a finished upscale, drawn on one canvas: the original left of
 * the divider, the result right of it. It opens with the whole image in view (100%); the wheel
 * zooms where the pointer is, a drag pans, and the toolbar has zoom out, zoom in, fit and actual
 * pixels (1:1). The divider moves by its handle or the arrow keys.
 *
 * Input only updates refs and asks for one draw per frame; the images are drawn from a pyramid of
 * tiles (lib/image-pyramid), so the cost follows the size of the window, not of the image.
 */
const SliderView = ({
  sanitizedImagePath,
  sanitizedUpscaledImagePath,
}: {
  sanitizedImagePath: string;
  sanitizedUpscaledImagePath: string;
}) => {
  const t = useTranslation();
  const original = usePyramid(sanitizedImagePath);
  const result = usePyramid(sanitizedUpscaledImagePath);

  const view = useRef<View>(FIT);
  const divider = useRef(0.5);
  const handleRef = useRef<HTMLDivElement>(null);
  const [percent, setPercent] = useState(100);
  const [zoomed, setZoomed] = useState(false);
  const [panning, setPanning] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; mode: "pan" | "divider" } | null>(null);
  const announced = useRef(false);

  /** Geometry of the result in a box of w × h, from what is loaded now. */
  const geometry = (w: number, h: number) => {
    const natural = result.pyramid ? { w: result.pyramid.width, h: result.pyramid.height } : { w: 0, h: 0 };
    const fitted = fitIn(natural, { w, h });
    const actualPixels = fitted.scale > 0 ? 1 / fitted.scale : 1;
    return {
      fitted,
      actualPixels,
      maxZoom: Math.max(MAX_FIT_ZOOM, actualPixels * MAX_PIXEL_ZOOM),
      // Out as far as the fit, or to actual pixels when a small image is enlarged to fit.
      minZoom: Math.min(1, actualPixels),
    };
  };

  const { boxRef, canvasRef, size, schedule } = useCanvasSurface((ctx, w, h) => {
    const v = view.current;
    const split = Math.round(divider.current * w);
    const dpr = window.devicePixelRatio || 1;
    const paint = (p: Pyramid | null, from: number, to: number) => {
      if (!p || to <= from) return;
      const fit = fitIn({ w: p.width, h: p.height }, { w, h });
      const s = fit.scale * v.zoom; // CSS px per image px
      const x0 = fit.x * v.zoom + v.x;
      const y0 = fit.y * v.zoom + v.y;
      // The part of the image inside [from, to] × [0, h].
      const u0 = Math.max(0, (from - x0) / s);
      const u1 = Math.min(p.width, (to - x0) / s);
      const t0 = Math.max(0, -y0 / s);
      const t1 = Math.min(p.height, (h - y0) / s);
      if (u1 <= u0 || t1 <= t0) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(from, 0, to - from, h);
      ctx.clip();
      p.draw(
        ctx,
        { x: u0, y: t0, w: u1 - u0, h: t1 - t0 },
        { x: x0 + u0 * s, y: y0 + t0 * s, w: (u1 - u0) * s, h: (t1 - t0) * s },
        s * dpr >= 2,
      );
      ctx.restore();
    };
    paint(original.pyramid, 0, split);
    paint(result.pyramid, split, w);

    if (handleRef.current) {
      handleRef.current.style.left = `${split}px`;
      handleRef.current.setAttribute("aria-valuenow", String(Math.round(divider.current * 100)));
    }
    const next = Math.round(v.zoom * 100);
    setPercent((p) => (p === next ? p : next));
    setZoomed((z) => (z === v.zoom > 1.001 ? z : v.zoom > 1.001));
    if (result.pyramid && !announced.current) {
      announced.current = true;
      window.dispatchEvent(new Event("viewer-drawn"));
    }
  });

  /** Keeps the image covering the view when it is larger than it, centred when it is smaller. */
  const clamp = useCallback(
    (v: View): View => {
      const { fitted, maxZoom, minZoom } = geometry(size.w, size.h);
      if (!fitted.w || !fitted.h) return FIT; // not loaded yet
      const zoom = Math.min(maxZoom, Math.max(minZoom, v.zoom));
      // On one axis: the picture starts `start` px into the box and is `length` px long when
      // fitted. Zoomed, its near edge lands at start * zoom + pan.
      const axis = (pan: number, length: number, start: number, room: number) => {
        const scaled = length * zoom;
        const edge = start * zoom + pan;
        // Smaller than the view: centred. Larger: no gap at either side.
        const wanted = scaled <= room ? (room - scaled) / 2 : Math.min(0, Math.max(room - scaled, edge));
        return wanted - start * zoom;
      };
      return { zoom, x: axis(v.x, fitted.w, fitted.x, size.w), y: axis(v.y, fitted.h, fitted.y, size.h) };
    },
    [size.w, size.h, result.pyramid],
  );

  const setView = useCallback(
    (v: View) => {
      view.current = clamp(v);
      schedule();
    },
    [clamp, schedule],
  );

  /** Zooms to `zoom`, keeping the point (px, py) of the box where it is. */
  const zoomAt = useCallback(
    (zoom: number, px = size.w / 2, py = size.h / 2) => {
      const { maxZoom, minZoom } = geometry(size.w, size.h);
      const v = view.current;
      const next = Math.min(maxZoom, Math.max(minZoom, zoom));
      const k = next / v.zoom;
      setView({ zoom: next, x: px - (px - v.x) * k, y: py - (py - v.y) * k });
    },
    [size.w, size.h, result.pyramid, setView],
  );

  // A new result opens fitted again; a resize or a finer level keeps the view in bounds and redraws.
  useEffect(() => {
    view.current = FIT;
    announced.current = false;
  }, [sanitizedUpscaledImagePath]);
  useEffect(() => setView(view.current), [setView, original.version, result.version]);

  // The wheel zooms where the pointer is. (A non-passive listener, so the page does not scroll.)
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs only when the listed values change, on purpose
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs only when the listed values change, on purpose
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(
        view.current.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)),
        e.clientX - r.left,
        e.clientY - r.top,
      );
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [boxRef, zoomAt]);

  const { actualPixels, maxZoom, minZoom } = geometry(size.w, size.h);

  // Keys, while the viewer has focus: + and - zoom, 0 fits, 1 shows actual pixels.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest("[data-viewer-control], [role='slider']")) return;
    if (e.key === "+" || e.key === "=") zoomAt(view.current.zoom * STEP);
    else if (e.key === "-" || e.key === "_") zoomAt(view.current.zoom / STEP);
    else if (e.key === "0") setView(FIT);
    else if (e.key === "1") zoomAt(actualPixels);
    else return;
    e.preventDefault();
  };

  // The divider's keys: arrows move it (with Shift, further), Home and End go to the sides.
  const onHandleKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.02;
    const at = divider.current;
    const next =
      e.key === "ArrowLeft"
        ? at - step
        : e.key === "ArrowRight"
          ? at + step
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? 1
              : null;
    if (next === null) return;
    e.preventDefault();
    divider.current = Math.min(1, Math.max(0, next));
    schedule();
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("[data-viewer-control]")) return;
    const onHandle = !!(e.target as HTMLElement).closest("[role='slider']");
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, mode: onHandle ? "divider" : "pan" };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (!onHandle) setPanning(true);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (d.mode === "divider") {
      const r = boxRef.current!.getBoundingClientRect();
      divider.current = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      schedule();
      return;
    }
    const v = view.current;
    setView({ ...v, x: v.x + e.clientX - d.x, y: v.y + e.clientY - d.y });
    d.x = e.clientX;
    d.y = e.clientY;
  };
  const endDrag = (e: React.PointerEvent) => {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    setPanning(false);
  };

  // Double-click: fit when zoomed, else actual pixels (or 2× for a small image) where it was clicked.
  const onDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation(); // the page behind opens the image picker on a double-click
    if ((e.target as HTMLElement).closest("[data-viewer-control], [role='slider']")) return;
    if (Math.abs(view.current.zoom - 1) > 0.01) return setView(FIT);
    const r = boxRef.current!.getBoundingClientRect();
    zoomAt(actualPixels > 1.05 ? actualPixels : 2, e.clientX - r.left, e.clientY - r.top);
  };

  const zoom = percent / 100;

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the viewer takes keys to zoom (+ - 0 1) and the pointer to pan
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: named for screen readers; it has no fitting role
    <div
      ref={boxRef}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: focusable so its zoom keys reach it
      tabIndex={0}
      aria-label={t("APP.VIEWER.LABEL")}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={onDoubleClick}
      className={`relative h-screen w-full touch-none overflow-hidden outline-none select-none ${zoomed ? (panning ? "cursor-grabbing" : "cursor-grab") : ""}`}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden />
      {!result.pyramid && (
        <p className="ss-viewer-notice absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2" role="status">
          {result.error ? t("APP.VIEWER.ERROR") : t("APP.VIEWER.LOADING")}
        </p>
      )}

      <p className="ss-compare-label absolute bottom-4 left-4 z-10">{t("APP.SLIDER.ORIGINAL_TITLE")}</p>
      <p className="ss-compare-label absolute right-4 bottom-4 z-10">{t("APP.SLIDER.UPSCAYLED_TITLE")}</p>

      <div
        ref={handleRef}
        role="slider"
        tabIndex={0}
        aria-label={t("APP.VIEWER.DIVIDER")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={50}
        onKeyDown={onHandleKey}
        className="absolute top-0 z-10 h-full -translate-x-1/2 outline-none"
        style={{ left: "50%" }}
      >
        <CompareHandle />
      </div>

      <div
        data-viewer-control=""
        role="toolbar"
        aria-label={t("APP.VIEWER.TOOLBAR")}
        className="ss-viewer-toolbar absolute top-4 left-1/2 z-20 flex -translate-x-1/2 items-center"
      >
        <button
          type="button"
          onClick={() => zoomAt(view.current.zoom / STEP)}
          disabled={zoom <= minZoom + 0.005}
          aria-label={t("APP.VIEWER.ZOOM_OUT")}
          title={`${t("APP.VIEWER.ZOOM_OUT")} (−)`}
        >
          <Minus aria-hidden />
        </button>
        <output className="ss-viewer-zoom" aria-live="polite">
          {percent}%
        </output>
        <button
          type="button"
          onClick={() => zoomAt(view.current.zoom * STEP)}
          disabled={zoom >= maxZoom - 0.005}
          aria-label={t("APP.VIEWER.ZOOM_IN")}
          title={`${t("APP.VIEWER.ZOOM_IN")} (+)`}
        >
          <Plus aria-hidden />
        </button>
        <span className="ss-viewer-sep" aria-hidden />
        <button
          type="button"
          onClick={() => setView(FIT)}
          aria-pressed={Math.abs(zoom - 1) < 0.005}
          aria-label={t("APP.VIEWER.FIT")}
          title={`${t("APP.VIEWER.FIT")} (0)`}
        >
          <Maximize2 aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => zoomAt(actualPixels)}
          aria-pressed={Math.abs(zoom - actualPixels) < 0.01}
          aria-label={t("APP.VIEWER.ACTUAL_PIXELS")}
          title={`${t("APP.VIEWER.ACTUAL_PIXELS")} (1)`}
        >
          1:1
        </button>
      </div>
    </div>
  );
};

export default SliderView;
