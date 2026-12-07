/**
 * Shows images of any size fast: decode once, off the main thread, into a pyramid of levels cut
 * into tiles, and draw only what is on screen at the coarsest level that is still sharp.
 *
 * A 16000×15360 upscale is ~1 GB of pixels. As an <img> scaled with CSS the browser rasterizes it
 * on the main thread (the first zoom froze for 1.6 s, the lens drew one frame per 1.2 s). Here:
 * - `createImageBitmap` decodes the file off the main thread, once;
 * - a preview level (about two screens wide) is made first, so the view shows at once;
 * - then the full size, cut into 2048² tiles (GPU-sized textures), and the full decode is
 *   released (levels between the preview and the full size would cost a third more memory; the
 *   tiles are drawn scaled down for those zooms instead);
 * - `draw` maps a source rectangle (image px) to a destination rectangle (canvas px), picks the
 *   coarsest ready level that has at least one image px per canvas px, and draws only the tiles
 *   that cross the source rectangle. Its cost follows the canvas size, not the image size.
 */
import { useEffect, useState } from "react";

export type Rect = { x: number; y: number; w: number; h: number };

const TILE = 2048;

type Level = {
  /** Natural px per level px (1 = full size). */
  factor: number;
  cols: number;
  rows: number;
  /** Level px size of the tiles (the last column/row may be smaller). */
  tile: number;
  tiles: ImageBitmap[];
};

export class Pyramid {
  readonly width: number;
  readonly height: number;
  /** Ready levels, finest (smallest factor) first. */
  private levels: Level[] = [];
  private closed = false;
  private listeners = new Set<() => void>();

  private constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
  }

  /**
   * Starts loading `url`. Resolves once the preview level can be drawn; the finer levels follow
   * in the background and call `onChange` listeners as they become ready.
   */
  static async load(url: string, screenLongSide: number, signal: AbortSignal): Promise<Pyramid> {
    const full = await decode(url, signal);
    const pyramid = new Pyramid(full.width, full.height);
    const long = Math.max(full.width, full.height);
    const previewLong = Math.min(long, Math.max(1024, Math.round(screenLongSide)));
    try {
      if (previewLong >= long && long <= TILE) {
        // Small enough to be its own single tile.
        pyramid.add({ factor: 1, cols: 1, rows: 1, tile: TILE, tiles: [full] });
        return pyramid;
      }
      const factor = long / previewLong;
      const preview = await createImageBitmap(full, {
        resizeWidth: Math.max(1, Math.round(full.width / factor)),
        resizeHeight: Math.max(1, Math.round(full.height / factor)),
        resizeQuality: "high",
      });
      pyramid.add({ factor: full.width / preview.width, cols: 1, rows: 1, tile: TILE, tiles: [preview] });
    } catch (e) {
      full.close();
      throw e;
    }
    if (signal.aborted) {
      pyramid.close();
      full.close();
      throw signal.reason;
    }
    // The full size in the background.
    void pyramid.buildDetail(full, signal);
    return pyramid;
  }

  private async buildDetail(full: ImageBitmap, signal: AbortSignal) {
    try {
      for (const factor of [1]) {
        const w = Math.ceil(full.width / factor);
        const h = Math.ceil(full.height / factor);
        const cols = Math.ceil(w / TILE);
        const rows = Math.ceil(h / TILE);
        const tiles: ImageBitmap[] = [];
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if (signal.aborted || this.closed) {
              tiles.forEach((t) => t.close());
              return;
            }
            // The tile's area in full-size px.
            const sx = c * TILE * factor;
            const sy = r * TILE * factor;
            const sw = Math.min(TILE * factor, full.width - sx);
            const sh = Math.min(TILE * factor, full.height - sy);
            tiles.push(
              await createImageBitmap(
                full,
                sx,
                sy,
                sw,
                sh,
                factor === 1
                  ? {}
                  : {
                      resizeWidth: Math.max(1, Math.round(sw / factor)),
                      resizeHeight: Math.max(1, Math.round(sh / factor)),
                      resizeQuality: "high",
                    },
              ),
            );
          }
        }
        this.add({ factor, cols, rows, tile: TILE, tiles });
      }
    } catch (e) {
      // Out of memory or a decode limit: the coarser levels keep working.
      console.warn("Image detail levels stopped:", e);
    } finally {
      full.close();
    }
  }

  private add(level: Level) {
    if (this.closed) {
      level.tiles.forEach((t) => t.close());
      return;
    }
    this.levels.push(level);
    this.levels.sort((a, b) => a.factor - b.factor);
    this.listeners.forEach((l) => l());
  }

  /** Calls `listener` when a finer level is ready. Returns the unsubscribe function. */
  onChange(listener: () => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** The finest ready level is full size. */
  get complete() {
    return this.levels[0]?.factor === 1;
  }

  /**
   * Draws the image's `src` rectangle (natural px) into the canvas's `dst` rectangle (canvas px).
   * `pixelated`: no smoothing, for inspecting pixels close up.
   */
  draw(ctx: CanvasRenderingContext2D, src: Rect, dst: Rect, pixelated = false) {
    if (this.closed || !this.levels.length || src.w <= 0 || src.h <= 0) return;
    // Natural px per canvas px: the level may be this coarse and still be sharp.
    const allowed = src.w / dst.w;
    const level = [...this.levels].reverse().find((l) => l.factor <= allowed) ?? this.levels[0];
    const kx = dst.w / src.w;
    const ky = dst.h / src.h;
    ctx.imageSmoothingEnabled = !pixelated;
    ctx.imageSmoothingQuality = "high";
    const span = level.tile * level.factor; // natural px per tile
    const c0 = Math.max(0, Math.floor(src.x / span));
    const c1 = Math.min(level.cols - 1, Math.floor((src.x + src.w) / span));
    const r0 = Math.max(0, Math.floor(src.y / span));
    const r1 = Math.min(level.rows - 1, Math.floor((src.y + src.h) / span));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const tile = level.tiles[r * level.cols + c];
        if (!tile) continue;
        // The part of this tile inside `src`, in natural px.
        const tx = c * span;
        const ty = r * span;
        const tw = tile.width * level.factor;
        const th = tile.height * level.factor;
        const ix = Math.max(src.x, tx);
        const iy = Math.max(src.y, ty);
        const iw = Math.min(src.x + src.w, tx + tw) - ix;
        const ih = Math.min(src.y + src.h, ty + th) - iy;
        if (iw <= 0 || ih <= 0) continue;
        // Canvas edges rounded to whole px so neighbouring tiles meet without a seam.
        const dx0 = Math.round(dst.x + (ix - src.x) * kx);
        const dy0 = Math.round(dst.y + (iy - src.y) * ky);
        const dx1 = Math.round(dst.x + (ix + iw - src.x) * kx);
        const dy1 = Math.round(dst.y + (iy + ih - src.y) * ky);
        ctx.drawImage(
          tile,
          (ix - tx) / level.factor,
          (iy - ty) / level.factor,
          iw / level.factor,
          ih / level.factor,
          dx0,
          dy0,
          dx1 - dx0,
          dy1 - dy0,
        );
      }
    }
  }

  close() {
    this.closed = true;
    this.levels.forEach((l) => l.tiles.forEach((t) => t.close()));
    this.levels = [];
    this.listeners.clear();
  }
}

/**
 * Decodes the file at `url` off the main thread. `fetch` keeps the pixels readable (the glass
 * effects can copy the canvas); where the file cannot be fetched, an <img> decodes it instead.
 */
async function decode(url: string, signal: AbortSignal): Promise<ImageBitmap> {
  try {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await createImageBitmap(await response.blob());
  } catch (e) {
    if (signal.aborted) throw e;
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return createImageBitmap(img);
  }
}

/**
 * The pyramid for `url` (null until its preview is ready), released when the url changes or the
 * component unmounts. `version` changes whenever a finer level becomes ready, to redraw.
 */
export function usePyramid(url: string) {
  const [state, setState] = useState<{ pyramid: Pyramid | null; version: number; error: unknown }>({
    pyramid: null,
    version: 0,
    error: null,
  });
  useEffect(() => {
    if (!url) return;
    const abort = new AbortController();
    let pyramid: Pyramid | null = null;
    let off = () => {};
    setState({ pyramid: null, version: 0, error: null });
    const screenLong = Math.max(window.screen.width, window.screen.height) * (window.devicePixelRatio || 1);
    Pyramid.load(url, screenLong, abort.signal).then(
      (p) => {
        if (abort.signal.aborted) return p.close();
        pyramid = p;
        off = p.onChange(() => setState((s) => ({ ...s, version: s.version + 1 })));
        setState({ pyramid: p, version: 1, error: null });
      },
      (error) => {
        if (!abort.signal.aborted) setState({ pyramid: null, version: 0, error });
      },
    );
    return () => {
      abort.abort();
      off();
      pyramid?.close();
    };
  }, [url]);
  return state;
}
