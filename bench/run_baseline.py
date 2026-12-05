"""Phase 1 baseline: run the NCNN engine over the test set and record
output hash, wall time, peak memory and progress-line timing.

Usage: python bench/run_baseline.py [--engine PATH] [--out bench/baseline.json]
"""

import argparse
import hashlib
import json
import platform
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

import psutil

ROOT = Path(__file__).resolve().parent.parent
MODELS_DIR = ROOT / "resources" / "models"
IMAGES_DIR = ROOT / "bench" / "images"


def run(engine: Path, image: Path, model: str, out: Path) -> dict:
    cmd = [str(engine), "-i", str(image), "-o", str(out), "-m", str(MODELS_DIR),
           "-n", model, "-s", "4", "-f", "png"]
    start = time.perf_counter()
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    ps = psutil.Process(proc.pid)
    peak = 0
    stop = threading.Event()

    def sample():
        nonlocal peak
        while not stop.is_set():
            try:
                peak = max(peak, ps.memory_info().rss)
            except psutil.Error:
                return
            time.sleep(0.02)

    sampler = threading.Thread(target=sample, daemon=True)
    sampler.start()
    progress_times = []
    # The engine writes progress as "NN.NN%" lines on stderr (merged here).
    for raw in proc.stdout:
        line = raw.decode("utf-8", "replace").strip()
        if line.endswith("%") or line.replace(".", "", 1).isdigit():
            progress_times.append(round(time.perf_counter() - start, 3))
    code = proc.wait()
    stop.set()
    sampler.join()
    elapsed = time.perf_counter() - start
    gaps = [b - a for a, b in zip(progress_times, progress_times[1:])]
    return {
        "exit_code": code,
        "seconds": round(elapsed, 3),
        "peak_rss_mb": round(peak / 2**20, 1),
        "progress_lines": len(progress_times),
        "max_progress_gap_s": round(max(gaps), 3) if gaps else None,
        "sha256": hashlib.sha256(out.read_bytes()).hexdigest() if out.exists() else None,
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--engine", default=str(ROOT / "resources/win/bin/upscayl-bin.exe"))
    ap.add_argument("--out", default=str(ROOT / "bench/baseline.json"))
    args = ap.parse_args()
    engine = Path(args.engine)

    images = sorted(p for p in IMAGES_DIR.iterdir() if p.suffix in {".png", ".jpeg", ".jpg", ".webp"})
    models = sorted({p.stem for p in MODELS_DIR.glob("*.param")})
    results = []
    with tempfile.TemporaryDirectory() as tmp:
        for model in models:
            for image in images:
                out = Path(tmp) / f"{model}--{image.stem}.png"
                r = run(engine, image, model, out)
                r.update(model=model, image=image.name)
                results.append(r)
                print(f"{model:22} {image.name:34} {r['seconds']:6.2f}s "
                      f"{r['peak_rss_mb']:7.1f} MB  exit {r['exit_code']}", flush=True)
        # Determinism: repeat the default model on every image.
        repeat = []
        for image in images:
            out = Path(tmp) / f"repeat--{image.stem}.png"
            r = run(engine, image, "upscayl-standard-4x", out)
            first = next(x for x in results if x["model"] == "upscayl-standard-4x" and x["image"] == image.name)
            repeat.append({"image": image.name, "identical": r["sha256"] == first["sha256"]})

    report = {
        "engine": engine.name,
        "machine": {"os": platform.platform(), "cpu": platform.processor()},
        "images": [p.name for p in images],
        "models": models,
        "runs": results,
        "determinism": repeat,
    }
    Path(args.out).write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    failed = [r for r in results if r["exit_code"] != 0 or not r["sha256"]]
    print(f"\n{len(results)} runs, {len(failed)} failed; "
          f"{sum(d['identical'] for d in repeat)}/{len(repeat)} repeat runs identical")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
