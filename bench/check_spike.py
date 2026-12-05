"""Phase 1 go criteria, measured end to end through the Tauri spike.

Launches the built spike once per scenario with SPIKE_AUTORUN set; the page
runs the job, records what it received, writes a report and quits.

Usage: python bench/check_spike.py   (after `pnpm build` in spike/tauri-sidecar)
"""

import json
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import psutil
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SPIKE = ROOT / "spike/tauri-sidecar/src-tauri/target/release/sharpen-tauri-spike.exe"
BASELINE = json.loads((ROOT / "bench/baseline.json").read_text(encoding="utf-8"))
ENGINE = "upscayl-bin.exe"


def engines() -> set[int]:
    return {p.pid for p in psutil.process_iter(["name"]) if p.info["name"] == ENGINE}


def launch(scenario: dict, tmp: Path, timeout: float = 180, full_events: bool = False) -> dict:
    report = tmp / f"report-{time.time_ns()}.json"
    scenario = {**scenario, "report": str(report), "fullEvents": full_events}
    env = {**os.environ, "SPIKE_AUTORUN": json.dumps(scenario)}
    before = engines()
    proc = subprocess.Popen([str(SPIKE)], env=env)
    try:
        proc.wait(timeout=timeout)
    except subprocess.TimeoutExpired:
        proc.kill()
        raise
    # Give Windows a moment to tear down a child that was killed.
    deadline = time.time() + 2
    while time.time() < deadline and engines() - before:
        time.sleep(0.1)
    orphans = engines() - before
    for pid in orphans:
        psutil.Process(pid).kill()
    data = json.loads(report.read_text(encoding="utf-8")) if report.exists() else {}
    data["allEvents"] = data.get("events", [])
    data["orphan_engines"] = len(orphans)
    return data


def sha256(p: Path) -> str:
    import hashlib
    return hashlib.sha256(p.read_bytes()).hexdigest()


def main() -> int:
    if not SPIKE.exists():
        print(f"Build the spike first: {SPIKE} not found")
        return 2
    results: dict[str, dict] = {}
    with tempfile.TemporaryDirectory() as t:
        tmp = Path(t)

        # 1. Output matches the CLI baseline byte for byte.
        expected = {r["image"]: r["sha256"] for r in BASELINE["runs"] if r["model"] == "upscayl-standard-4x"}
        matches = []
        for image in BASELINE["images"]:
            out = tmp / f"{Path(image).stem}.png"
            r = launch({"input": str(ROOT / "bench/images" / image), "output": str(out)}, tmp)
            ok = r.get("outcome", {}).get("kind") == "done" and out.exists() and sha256(out) == expected[image]
            matches.append({"image": image, "match": ok, "orphans": r["orphan_engines"]})
        results["output_matches_baseline"] = {
            "pass": all(m["match"] for m in matches), "detail": matches}

        # A large input so the job runs long enough to watch progress and cancel.
        big = tmp / "large.png"
        src = Image.open(ROOT / "bench/images/ui-screenshot.png").convert("RGB")
        canvas = Image.new("RGB", (src.width * 2, src.height * 2))
        for x in (0, src.width):
            for y in (0, src.height):
                canvas.paste(src, (x, y))
        canvas.save(big)

        # 2. Progress at least once per second while tiles are processed.
        # The engine itself is silent while it loads the model (before 0%) and
        # while it writes the file (after the "resizing" stage); those phases
        # are reported separately so the UI can label them instead.
        r = launch({"input": str(big), "output": str(tmp / "large_out.png")}, tmp, full_events=True)
        ev = r.get("allEvents", [])
        prog = [x["t"] for x in ev if x["e"]["kind"] == "progress" and x["e"]["percent"] < 100]
        gaps = [b - a for a, b in zip(prog, prog[1:])]
        stage_t = next((x["t"] for x in ev if x["e"]["kind"] == "stage"), None)
        done_t = next((x["t"] for x in ev if x["e"]["kind"] == "done"), None)
        results["progress_at_least_1_per_s"] = {
            "pass": r.get("outcome", {}).get("kind") == "done" and bool(gaps) and max(gaps) <= 1000,
            "detail": {"progress_events": len(prog), "max_gap_during_tiles_ms": max(gaps) if gaps else None,
                       "silent_model_load_ms": prog[0] if prog else None,
                       "silent_save_ms": (done_t - stage_t) if stage_t and done_t else None,
                       "total_ms": r.get("outcome", {}).get("elapsedMs")}}

        # 3. Cancel ends the engine within 2 s and leaves nothing behind.
        out = tmp / "cancelled.png"
        r = launch({"input": str(big), "output": str(out), "cancelAfterMs": 1500}, tmp)
        outcome = r.get("outcome", {})
        results["cancel_under_2s_no_orphan"] = {
            "pass": outcome.get("kind") == "cancelled" and outcome.get("killToExitMs", 99999) < 2000
                    and r["orphan_engines"] == 0 and not out.exists(),
            "detail": {"outcome": outcome, "orphans": r["orphan_engines"], "partial_file_left": out.exists()}}

        # 4. Quitting mid-job does not leave the engine running.
        r = launch({"input": str(big), "output": str(tmp / "quit.png"), "exitAfterMs": 1500}, tmp)
        results["quit_mid_job_no_orphan"] = {
            "pass": r["orphan_engines"] == 0, "detail": {"orphans": r["orphan_engines"]}}

        # 5. Clear message when no usable GPU (simulated with a bad GPU id).
        r = launch({"input": str(ROOT / "bench/images/baboon.png"), "output": str(tmp / "nogpu.png"), "gpuId": 99}, tmp)
        outcome = r.get("outcome", {})
        results["clear_error_without_gpu"] = {
            "pass": outcome.get("kind") == "failed" and outcome.get("message", "").startswith("No usable GPU"),
            "detail": outcome}

        # 6. Missing input: the engine exits 0 here, so this checks we don't report success.
        r = launch({"input": str(tmp / "missing.png"), "output": str(tmp / "missing_out.png")}, tmp)
        outcome = r.get("outcome", {})
        results["missing_input_reported_as_failure"] = {
            "pass": outcome.get("kind") == "failed", "detail": outcome}

    (ROOT / "bench/spike-results.json").write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    for name, r in results.items():
        print(f"{'PASS' if r['pass'] else 'FAIL'}  {name}")
    return 0 if all(r["pass"] for r in results.values()) else 1


if __name__ == "__main__":
    sys.exit(main())
