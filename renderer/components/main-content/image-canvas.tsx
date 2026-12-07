import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * A canvas that fills its box at the screen's pixel density, and draws at most once per frame.
 * `draw` gets the 2D context already scaled so that 1 unit = 1 CSS px, and the box size in CSS px.
 * Call the returned `schedule` whenever what is drawn changes (input, a new image level).
 */
export function useCanvasSurface(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const drawRef = useRef(draw);
  drawRef.current = draw;
  const frame = useRef(0);

  const paint = useCallback(() => {
    frame.current = 0;
    const canvas = canvasRef.current;
    const box = boxRef.current;
    if (!canvas || !box) return;
    const dpr = window.devicePixelRatio || 1;
    const w = box.clientWidth;
    const h = box.clientHeight;
    const pw = Math.max(1, Math.round(w * dpr));
    const ph = Math.max(1, Math.round(h * dpr));
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pw, ph);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawRef.current(ctx, w, h);
  }, []);

  const schedule = useCallback(() => {
    if (!frame.current) frame.current = requestAnimationFrame(paint);
  }, [paint]);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => {
      setSize({ w: box.clientWidth, h: box.clientHeight });
      schedule();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    // A move to a screen with another pixel density.
    const media = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    media.addEventListener("change", measure);
    return () => {
      ro.disconnect();
      media.removeEventListener("change", measure);
    };
  }, [schedule]);

  // Cancel a pending draw on unmount, and forget it: React's StrictMode (pnpm dev) unmounts and
  // mounts again, and a draw still marked as pending would never be asked for again.
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    },
    [],
  );

  return { boxRef, canvasRef, size, schedule };
}

/** Where an image of `natural` size sits when fitted (object-fit: contain) in a `box`. */
export function fitIn(natural: { w: number; h: number }, box: { w: number; h: number }) {
  const scale = natural.w && natural.h && box.w && box.h ? Math.min(box.w / natural.w, box.h / natural.h) : 0;
  const w = natural.w * scale;
  const h = natural.h * scale;
  return { scale, w, h, x: (box.w - w) / 2, y: (box.h - h) / 2 };
}
