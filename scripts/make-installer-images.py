"""Builds the NSIS installer's side image (welcome and finish pages) from the app icon.

Run from the repo root: python scripts/make-installer-images.py
Writes src-tauri/windows/installer-sidebar.bmp (164x314, 24-bit, as NSIS requires).
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ICON = ROOT / "src-tauri" / "icons" / "icon.png"
OUT = ROOT / "src-tauri" / "windows" / "installer-sidebar.bmp"

INK = (11, 11, 13)
PAPER = (236, 235, 231)
MUTED = (150, 149, 146)
AMBER = (226, 178, 105)
W, H = 164, 314
SCALE = 3  # draw large, then downsample for smooth edges


def font(names, size):
    for name in names:
        path = Path("C:/Windows/Fonts") / name
        if path.exists():
            return ImageFont.truetype(str(path), size)
    return ImageFont.load_default()


img = Image.new("RGB", (W * SCALE, H * SCALE), INK)
draw = ImageDraw.Draw(img)

# A faint amber glow behind the icon, as on the website.
glow = Image.new("L", img.size, 0)
ImageDraw.Draw(glow).ellipse((-40 * SCALE, -10 * SCALE, (W + 40) * SCALE, 170 * SCALE), fill=40)
from PIL import ImageFilter  # noqa: E402

glow = glow.filter(ImageFilter.GaussianBlur(28 * SCALE))
img = Image.composite(Image.new("RGB", img.size, AMBER), img, glow)
draw = ImageDraw.Draw(img)

icon = Image.open(ICON).convert("RGBA").resize((84 * SCALE, 84 * SCALE), Image.LANCZOS)
img.paste(icon, ((W * SCALE - icon.width) // 2, 56 * SCALE), icon)

title = font(["segoeuisb.ttf", "segoeuib.ttf", "segoeui.ttf"], 17 * SCALE)
small = font(["segoeui.ttf"], 10 * SCALE)
caption = font(["segoeuisb.ttf", "segoeui.ttf"], 8 * SCALE)


def centred(y, text, f, fill):
    w = draw.textlength(text, font=f)
    draw.text(((W * SCALE - w) / 2, y * SCALE), text, font=f, fill=fill)


centred(158, "Sharpen Studio", title, PAPER)
centred(184, "AI IMAGE UPSCALER", caption, AMBER)
draw.line((52 * SCALE, 210 * SCALE, (W - 52) * SCALE, 210 * SCALE), fill=(40, 40, 44), width=SCALE)
centred(276, "Free and open source", small, MUTED)
centred(290, "Runs offline on your GPU", small, MUTED)

img.resize((W, H), Image.LANCZOS).save(OUT, format="BMP")
print(f"wrote {OUT.relative_to(ROOT)}")
