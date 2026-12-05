"""Builds the test data for bench/tauri_gate.mjs in a scratch folder.

    python bench/make_gate_data.py <scratch-dir>
"""
import shutil
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
G = Path(sys.argv[1])
G.mkdir(parents=True, exist_ok=True)
sources = [Image.open(p).convert("RGB") for p in sorted((ROOT / "bench" / "images").iterdir())]


def crops(count: int, size: int, folder: str) -> None:
    d = G / folder
    d.mkdir(exist_ok=True)
    for i in range(count):
        im = sources[i % len(sources)]
        x = (i * 37) % max(1, im.width - size)
        y = (i * 53) % max(1, im.height - size)
        im.crop((x, y, x + size, y + size)).save(d / f"img{i:03d}.png")


crops(200, 64, "batch200")  # the 200-image batch
crops(12, 320, "batch12")   # slower images, for stopping mid-batch

# A JPEG with EXIF, to check metadata copy.
exif = Image.Exif()
exif[0x010F] = "SharpenTest"
exif[0x0110] = "GateCam"
(G / "exif").mkdir(exist_ok=True)
sources[0].crop((0, 0, 128, 128)).save(G / "exif" / "camera.jpg", exif=exif.tobytes(), quality=95)

# A "custom" model: the lite model under another name. The engine needs
# "models" in the folder path.
custom = G / "custom" / "models"
custom.mkdir(parents=True, exist_ok=True)
for ext in ("param", "bin"):
    shutil.copy(ROOT / "resources" / "models" / f"upscayl-lite-4x.{ext}", custom / f"my-custom-4x.{ext}")

for folder in ("double", "single", "out"):
    (G / folder).mkdir(exist_ok=True)
sources[1].crop((0, 0, 96, 96)).save(G / "double" / "small.png")
print(f"gate data written to {G}")
