import type React from "react";
import { useEffect, useRef } from "react";
import { usePyramid } from "@/lib/image-pyramid";
import useTranslation from "../hooks/use-translation";
import { fitIn, useCanvasSurface } from "./image-canvas";

/** The lens boxes' size in CSS px, and how much they enlarge the original. */
const BOX = 192;
const ZOOM = 4;

/**
 * The original, fitted, with a lens: under the pointer, two boxes show the same spot of the
 * original and of the result, enlarged. Everything is drawn on canvases from image pyramids, and
 * pointer moves only update a ref and redraw once per frame.
 */
const LensViewer = ({
  sanitizedImagePath,
  sanitizedUpscaledImagePath,
}: {
  sanitizedImagePath: string;
  sanitizedUpscaledImagePath: string;
}) => {
  const t = useTranslation();
  const original = usePyramid(sanitizedImagePath);
  const result = usePyramid(sanitizedUpscaledImagePath);
  /** Pointer in CSS px of the box, or null when it is off the image. */
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLDivElement>(null);
  const beforeRef = useRef<HTMLCanvasElement>(null);
  const afterRef = useRef<HTMLCanvasElement>(null);
  const announced = useRef(false);

  const { boxRef, canvasRef, schedule } = useCanvasSurface((ctx, w, h) => {
    const o = original.pyramid;
    if (!o) return;
    const fit = fitIn({ w: o.width, h: o.height }, { w, h });
    o.draw(ctx, { x: 0, y: 0, w: o.width, h: o.height }, { x: fit.x, y: fit.y, w: fit.w, h: fit.h });
    if (!announced.current) {
      announced.current = true;
      window.dispatchEvent(new Event("viewer-drawn"));
    }

    const p = pointer.current;
    const inside = p && p.x >= fit.x && p.x <= fit.x + fit.w && p.y >= fit.y && p.y <= fit.y + fit.h;
    if (popupRef.current) popupRef.current.style.display = inside ? "flex" : "none";
    if (markRef.current) markRef.current.style.display = inside ? "block" : "none";
    if (!inside || !p) return;

    // The spot under the pointer, in the original's px: BOX / ZOOM px square around it.
    const side = BOX / ZOOM;
    const u = (p.x - fit.x) / fit.scale;
    const v = (p.y - fit.y) / fit.scale;
    const src = { x: u - side / 2, y: v - side / 2, w: side, h: side };
    const mark = side * fit.scale;
    if (markRef.current) {
      markRef.current.style.transform = `translate(${p.x - mark / 2}px, ${p.y - mark / 2}px)`;
      markRef.current.style.width = markRef.current.style.height = `${mark}px`;
    }
    if (popupRef.current) {
      // Below the pointer, kept inside the box.
      const left = Math.min(Math.max(p.x - BOX, 8), w - 2 * BOX - 8);
      const top = p.y + mark / 2 + 12 + BOX > h ? p.y - mark / 2 - 12 - BOX - 22 : p.y + mark / 2 + 12;
      popupRef.current.style.transform = `translate(${left}px, ${top}px)`;
    }
    const dpr = window.devicePixelRatio || 1;
    const lens = (canvas: HTMLCanvasElement | null, draw: (c: CanvasRenderingContext2D) => void) => {
      const c = canvas?.getContext("2d");
      if (!canvas || !c) return;
      const px = Math.round(BOX * dpr);
      if (canvas.width !== px) canvas.width = canvas.height = px;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = "#0b0b0d";
      c.fillRect(0, 0, px, px);
      draw(c);
    };
    const dst = { x: 0, y: 0, w: Math.round(BOX * dpr), h: Math.round(BOX * dpr) };
    lens(beforeRef.current, (c) => o.draw(c, src, dst, true));
    const r = result.pyramid;
    if (r) {
      const k = r.width / o.width;
      lens(afterRef.current, (c) => r.draw(c, { x: src.x * k, y: src.y * k, w: src.w * k, h: src.h * k }, dst));
    }
  });

  useEffect(schedule, [schedule, original.version, result.version]);
  useEffect(() => {
    announced.current = false;
  }, [sanitizedImagePath]);

  const onPointerMove = (e: React.PointerEvent) => {
    const r = boxRef.current!.getBoundingClientRect();
    pointer.current = { x: e.clientX - r.left, y: e.clientY - r.top };
    schedule();
  };
  const onPointerLeave = () => {
    pointer.current = null;
    schedule();
  };

  return (
    <div
      ref={boxRef}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className="relative h-full w-full cursor-crosshair overflow-hidden select-none"
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-label={t("APP.SLIDER.ORIGINAL_TITLE")} />
      {!original.pyramid && (
        <p className="ss-viewer-notice absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2" role="status">
          {original.error ? t("APP.VIEWER.ERROR") : t("APP.VIEWER.LOADING")}
        </p>
      )}
      <div
        ref={markRef}
        className="ss-lens-mark pointer-events-none absolute top-0 left-0"
        style={{ display: "none" }}
      />
      <div ref={popupRef} className="pointer-events-none absolute top-0 left-0 gap-2" style={{ display: "none" }}>
        {[
          [beforeRef, t("APP.SLIDER.ORIGINAL_TITLE")],
          [afterRef, t("APP.SLIDER.UPSCAYLED_TITLE")],
        ].map(([ref, label]) => (
          <figure key={label as string} className="ss-lens-box relative">
            <canvas
              ref={ref as React.RefObject<HTMLCanvasElement>}
              style={{ width: BOX, height: BOX }}
              className="block"
            />
            <figcaption className="ss-compare-label absolute bottom-2 left-1/2 -translate-x-1/2">
              {label as string}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
};

export default LensViewer;
