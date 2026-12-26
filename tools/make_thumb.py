#!/usr/bin/env python3
"""Devpost thumbnail (1350x900, 3:2) and YouTube thumbnail (1280x720, 16:9) for Veristep.

Both are drawn from the live screenshot of the distribution slip.
"""
from __future__ import annotations

import pathlib

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[1]
SHOTS = ROOT / "screenshots"
OUT = ROOT / "docs" / "thumbnail.png"
W, H = 1350, 900

PAPER = (245, 242, 233)
INK = (27, 37, 48)
GREEN = (13, 122, 85)
GREEN_SOFT = (226, 242, 234)
RED = (184, 55, 42)
RED_SOFT = (251, 233, 229)
MUTED = (110, 124, 138)

SANS_BOLD = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"
SANS = "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"
MONO = "/usr/share/fonts/truetype/liberation/LiberationMono-Bold.ttf"


def font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def make_yt() -> None:
    """1280x720 (16:9) YouTube thumbnail, laid out inside the centre 3:2 safe area
    (x 100..1180) so the Devpost player, which crops 16:9 to 3:2, also shows it whole."""
    W, H = 1280, 720
    L = 112          # left edge of the text column, inside the safe area
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)

    d.rounded_rectangle([L, 44, L + 60, 57], radius=6, fill=(190, 212, 200))
    d.rounded_rectangle([L, 68, L + 48, 81], radius=6, fill=(190, 212, 200))
    d.rounded_rectangle([L, 92, L + 38, 105], radius=6, fill=(190, 212, 200))
    d.line([(L + 44, 96), (L + 60, 112), (L + 94, 72)], fill=GREEN, width=9, joint="curve")

    d.text((L - 2, 128), "Veristep", font=font(SANS_BOLD, 82), fill=INK)
    d.text((L, 238), "Where did your algebra", font=font(SANS_BOLD, 29), fill=INK)
    d.text((L, 274), "go wrong?", font=font(SANS_BOLD, 29), fill=INK)

    y = 336
    d.rounded_rectangle([L, y, L + 360, y + 48], radius=11, fill=GREEN_SOFT, outline=(180, 222, 202), width=2)
    d.line([(L + 20, y + 25), (L + 29, y + 35), (L + 46, y + 15)], fill=GREEN, width=5, joint="curve")
    d.text((L + 58, y + 10), "same equation", font=font(SANS_BOLD, 22), fill=GREEN)
    y += 60
    d.rounded_rectangle([L, y, L + 360, y + 48], radius=11, fill=RED_SOFT, outline=(238, 190, 180), width=2)
    d.line([(L + 20, y + 14), (L + 43, y + 34)], fill=RED, width=5)
    d.line([(L + 43, y + 14), (L + 20, y + 34)], fill=RED, width=5)
    d.text((L + 58, y + 10), "line 2: not the same", font=font(SANS_BOLD, 22), fill=RED)
    y += 66
    d.text((L, y), "Names the slip: sign, distribution, constant", font=font(SANS, 17), fill=MUTED)
    d.text((L, y + 28), "kim006z.github.io/veristep", font=font(SANS_BOLD, 17), fill=MUTED)

    shot = Image.open(SHOTS / "01-distribution-slip.png").convert("RGB")
    crop = shot.crop((318, 520, 1090, 902))
    cw = 600
    ch = int(crop.height * cw / crop.width)
    crop = crop.resize((cw, ch), Image.LANCZOS)
    sx = 540
    sy = 190
    d.rounded_rectangle([sx - 12, sy - 12, sx + cw + 12, sy + ch + 12], radius=20,
                        fill=(255, 253, 248), outline=(207, 199, 179), width=2)
    img.paste(crop, (sx, sy))
    d.rectangle([0, H - 16, W, H], fill=GREEN)

    out = ROOT / "docs" / "thumbnail_yt.png"
    img.save(out)
    print("wrote", out, img.size)


def main() -> None:
    make_yt()
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)

    # brand mark
    d.rounded_rectangle([70, 66, 150, 84], radius=8, fill=(190, 212, 200))
    d.rounded_rectangle([70, 100, 132, 118], radius=8, fill=(190, 212, 200))
    d.rounded_rectangle([70, 134, 118, 152], radius=8, fill=(190, 212, 200))
    d.line([(128, 138), (150, 160), (196, 106)], fill=GREEN, width=12, joint="curve")

    d.text((70, 196), "Veristep", font=font(SANS_BOLD, 118), fill=INK)
    d.text((74, 348), "Where did your algebra", font=font(SANS_BOLD, 44), fill=INK)
    d.text((74, 404), "go wrong?", font=font(SANS_BOLD, 44), fill=INK)

    # verdict chips (glyphs drawn by hand — the Liberation fonts have no check mark)
    y = 500
    d.rounded_rectangle([70, y, 540, y + 68], radius=14, fill=GREEN_SOFT, outline=(180, 222, 202), width=2)
    d.line([(98, y + 36), (110, y + 48), (132, y + 22)], fill=GREEN, width=7, joint="curve")
    d.text((150, y + 16), "same equation", font=font(SANS_BOLD, 32), fill=GREEN)
    y += 86
    d.rounded_rectangle([70, y, 540, y + 68], radius=14, fill=RED_SOFT, outline=(238, 190, 180), width=2)
    d.line([(100, y + 22), (130, y + 46)], fill=RED, width=7)
    d.line([(130, y + 22), (100, y + 46)], fill=RED, width=7)
    d.text((150, y + 16), "line 2: not the same", font=font(SANS_BOLD, 32), fill=RED)
    y += 86
    d.text((74, y + 6), "Names the slip: sign · distribution · constant", font=font(SANS, 24), fill=MUTED)

    # screenshot card (distribution slip step list) on the right
    shot = Image.open(SHOTS / "01-distribution-slip.png").convert("RGB")
    crop = shot.crop((318, 520, 1090, 902))     # the verdict + step rows of the live app
    cw, ch = 600, int(crop.height * 600 / crop.width)
    crop = crop.resize((cw, ch), Image.LANCZOS)
    sx, sy = 700, 96
    d.rounded_rectangle([sx - 14, sy - 14, sx + cw + 14, sy + ch + 14], radius=22, fill=(0, 0, 0, 20))
    d.rounded_rectangle([sx - 12, sy - 12, sx + cw + 12, sy + ch + 12], radius=20, fill=(255, 253, 248), outline=(207, 199, 179), width=2)
    img.paste(crop, (sx, sy))
    # thin green bar at the bottom
    d.rectangle([0, H - 22, W, H], fill=GREEN)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT)
    print("wrote", OUT, img.size)


if __name__ == "__main__":
    main()
