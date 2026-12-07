/**
 * Turns the engine's events into a percentage that follows the time an upscale really takes.
 *
 * The engine only reports a percentage while it processes tiles. Before that it loads the model,
 * and after it writes the file, both in silence; writing a large WebP takes several times longer
 * than the tiles. A double upscale runs the engine twice, and the second pass has scale² as many
 * pixels as the first. So the bar is driven by time:
 *
 *   shown = time so far / (time so far + estimated time left)
 *
 * - load: measured on the first pass, else the learned load time;
 * - tiles: from the engine's percentage once it reports one (time so far × 100 / percent);
 *   pass 2's tiles take pass 1's tile time × scale²;
 * - save: tile time × the save/tile ratio for the format, learned after each upscale.
 * When a phase runs past its estimate, what is left shrinks smoothly instead of stopping at 99%.
 * The shown value never goes back.
 */

export type Phase = "loading" | "tiles" | "saving";

/** What this machine has taught the estimate, kept between upscales. */
export type Learned = {
  /** Seconds from starting the engine to its first percentage. */
  loadSeconds: number;
  /** Time spent writing the file ÷ time spent on tiles, per format. */
  saveRatio: Record<string, number>;
  /**
   * Pass 2's tile time ÷ (pass 1's tile time × scale²). Above 1: pass 1 is so short that the
   * engine's fixed costs weigh more in it.
   */
  pass2Factor: number;
};

const STORAGE_KEY = "progressModel";

/** Measured on an RTX 4080 with an 8000×7680 result (see the PR). */
export const DEFAULTS: Learned = {
  loadSeconds: 2,
  saveRatio: { png: 0.55, jpg: 0.06, jpeg: 0.06, webp: 5.4 },
  pass2Factor: 1.6,
};
/** Before the first percentage, the tiles of pass 1 are guessed at this many seconds. */
const TILES_GUESS_MS = 6000;

type Run = {
  start: number;
  /** First percentage: the model is loaded, tiles begin. */
  tilesStart?: number;
  /** The engine said it finished the tiles. */
  saveStart?: number;
  end?: number;
  percent: number;
};

/** Time left in a phase estimated at `total` ms with `elapsed` ms gone: linear, then easing out. */
const left = (total: number, elapsed: number) => {
  const knee = 0.85 * total;
  if (elapsed <= knee) return total - elapsed;
  const tail = Math.max(total - knee, 1);
  return tail * Math.exp(-(elapsed - knee) / tail);
};

export function loadLearned(): Learned {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (saved && typeof saved.loadSeconds === "number" && saved.saveRatio) {
      return {
        loadSeconds: saved.loadSeconds,
        saveRatio: { ...DEFAULTS.saveRatio, ...saved.saveRatio },
        pass2Factor: typeof saved.pass2Factor === "number" ? saved.pass2Factor : DEFAULTS.pass2Factor,
      };
    }
  } catch {
    // A damaged value: start from the defaults.
  }
  return { ...DEFAULTS, saveRatio: { ...DEFAULTS.saveRatio } };
}

export type EstimateOptions = {
  /** 2 for a double upscale. */
  passes: number;
  /** Output pixels ÷ input pixels of one pass (scale²). */
  growth: number;
  format: string;
  learned: Learned;
};

export class ProgressEstimate {
  private runs: Run[];
  private shown = 0;
  private readonly saveRatio: number;
  private readonly opts: EstimateOptions;

  constructor(now: number, opts: EstimateOptions) {
    this.opts = opts;
    this.runs = [{ start: now, percent: 0 }];
    this.saveRatio = opts.learned.saveRatio[opts.format.toLowerCase()] ?? DEFAULTS.saveRatio.png;
  }

  private get current() {
    return this.runs[this.runs.length - 1];
  }

  /** A double upscale's pass `n` (1-based) is starting. */
  pass(n: number, now: number) {
    while (this.runs.length < Math.min(n, this.opts.passes)) {
      const run = this.current;
      run.tilesStart ??= now;
      run.saveStart ??= now;
      run.end = now;
      this.runs.push({ start: now, percent: 0 });
    }
  }

  percent(p: number, now: number) {
    const run = this.current;
    // The engine prints 100 only after the file is written.
    if (run.saveStart !== undefined) return;
    run.tilesStart ??= now;
    run.percent = Math.max(run.percent, Math.min(100, p));
  }

  /** The engine finished the tiles and is writing the file. */
  saving(now: number) {
    const run = this.current;
    run.tilesStart ??= now;
    run.saveStart ??= now;
  }

  phase(): Phase {
    const run = this.current;
    return run.saveStart !== undefined ? "saving" : run.tilesStart !== undefined ? "tiles" : "loading";
  }

  /** 0–99: the job is never shown as complete before it is. */
  value(now: number): number {
    const { passes, growth, learned } = this.opts;
    const loadEstimate =
      this.runs[0].tilesStart !== undefined ? this.runs[0].tilesStart - this.runs[0].start : learned.loadSeconds * 1000;

    let done = 0;
    let remaining = 0;
    let tilesBefore = 0; // tile time of the previous pass, for the next one
    for (let i = 0; i < passes; i++) {
      const run = this.runs[i];
      const firstTiles = i === 0 ? TILES_GUESS_MS : tilesBefore * growth * learned.pass2Factor;
      if (!run) {
        // A pass still to come.
        const tiles = firstTiles;
        remaining += loadEstimate + tiles + tiles * this.saveRatio;
        tilesBefore = tiles;
        continue;
      }
      const end = run.end ?? now;
      // Load.
      if (run.tilesStart !== undefined) done += run.tilesStart - run.start;
      else {
        const gone = end - run.start;
        done += gone;
        remaining += left(loadEstimate, gone);
      }
      // Tiles.
      let tiles: number;
      if (run.tilesStart === undefined) {
        tiles = firstTiles;
        remaining += tiles;
      } else if (run.saveStart !== undefined) {
        tiles = run.saveStart - run.tilesStart;
        done += tiles;
      } else {
        const gone = end - run.tilesStart;
        // The engine's own percentage says how far the tiles are; early on, lean on the guess.
        const fromPercent = run.percent >= 1 ? (gone * 100) / run.percent : Infinity;
        const weight = Math.min(1, run.percent / 10);
        tiles =
          run.percent >= 1
            ? weight * fromPercent + (1 - weight) * Math.max(firstTiles, gone)
            : Math.max(firstTiles, gone);
        done += gone;
        remaining += left(tiles, gone);
      }
      // Save.
      const save = tiles * this.saveRatio;
      if (run.saveStart === undefined) remaining += save;
      else {
        const gone = end - run.saveStart;
        done += gone;
        if (run.end === undefined) remaining += left(save, gone);
      }
      tilesBefore = tiles;
    }
    const value = done + remaining > 0 ? (100 * done) / (done + remaining) : 0;
    this.shown = Math.max(this.shown, Math.min(99, value));
    return this.shown;
  }

  /** At the end of a successful job: what to remember for the next one. */
  learn(now: number, previous: Learned): Learned {
    const run = this.current;
    run.end ??= now;
    const next: Learned = { ...previous, saveRatio: { ...previous.saveRatio } };
    const first = this.runs[0];
    if (first.tilesStart !== undefined) {
      next.loadSeconds = 0.5 * previous.loadSeconds + 0.5 * ((first.tilesStart - first.start) / 1000);
    }
    const [one, two] = this.runs;
    const tilesOf = (r?: Run) =>
      r?.tilesStart !== undefined && r.saveStart !== undefined ? r.saveStart - r.tilesStart : 0;
    if (tilesOf(one) > 50 && tilesOf(two) > 0) {
      const factor = tilesOf(two) / (tilesOf(one) * this.opts.growth);
      next.pass2Factor = Math.min(10, Math.max(0.3, 0.5 * previous.pass2Factor + 0.5 * factor));
    }
    // The longest pass says the most about writing a file of this format.
    const measured = this.runs
      .filter(
        (r) =>
          r.tilesStart !== undefined &&
          r.saveStart !== undefined &&
          r.end !== undefined &&
          r.saveStart - r.tilesStart > 500,
      )
      .sort((a, b) => b.saveStart! - b.tilesStart! - (a.saveStart! - a.tilesStart!))[0];
    if (measured) {
      const ratio = (measured.end! - measured.saveStart!) / (measured.saveStart! - measured.tilesStart!);
      const key = this.opts.format.toLowerCase();
      const old = previous.saveRatio[key] ?? this.saveRatio;
      next.saveRatio[key] = Math.min(50, Math.max(0.01, 0.5 * old + 0.5 * ratio));
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage full or blocked: the next estimate uses what it had.
    }
    return next;
  }
}
