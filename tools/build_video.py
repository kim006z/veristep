#!/usr/bin/env python3
"""Build the Veristep demo video from real screenshots of the deployed app + narration.

Each segment is one screenshot (or a generated title/outro card) slowly pushed in while
the narration for that segment plays. Screenshots were taken of
https://kim006z.github.io/veristep/ while using the app and saved in screenshots/.

    python3 tools/build_video.py
"""
from __future__ import annotations

import pathlib
import subprocess

from PIL import Image, ImageDraw, ImageFont

W, H = 1920, 1080
FPS = 30

PAPER = (245, 242, 233)
INK = (27, 37, 48)
MUTED = (110, 124, 138)
GREEN = (13, 122, 85)
GREEN_LIGHT = (162, 226, 197)
CARD_BG = (16, 38, 32)
CREAM = (240, 247, 242)

ROOT = pathlib.Path(__file__).resolve().parents[1]
SHOTS = ROOT / "screenshots"
MEDIA = ROOT / "media"
OUT = MEDIA / "clips"

SANS_BOLD = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"
SANS = "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"
MONO = "/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf"


def font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def title_card() -> Image.Image:
    img = Image.new("RGB", (W, H), CARD_BG)
    d = ImageDraw.Draw(img)
    for i in range(70):
        a = 14 - i // 6
        d.rounded_rectangle([140 - i * 3, 180 - i * 3, 520 + i * 3, 560 + i * 3], radius=60 + i * 4,
                            outline=(20 + a, 70 + a, 56 + a), width=2)
    # brand mark: three lines and a check
    d.rounded_rectangle([140, 188, 252, 214], radius=10, fill=(58, 110, 94))
    d.rounded_rectangle([140, 236, 228, 262], radius=10, fill=(58, 110, 94))
    d.rounded_rectangle([140, 284, 204, 310], radius=10, fill=(58, 110, 94))
    d.line([(214, 296), (244, 326), (306, 258)], fill=GREEN_LIGHT, width=16, joint="curve")

    d.text((140, 420), "Veristep", font=font(SANS_BOLD, 150), fill=CREAM)
    d.text((146, 604), "Where did your algebra go wrong?", font=font(SANS_BOLD, 54), fill=GREEN_LIGHT)
    d.text((146, 690), "A step checker for hand-solved equations.", font=font(SANS, 38), fill=(168, 196, 182))
    d.text((146, H - 120), "Syntax Hacks 2026  ·  kim006z.github.io/veristep", font=font(SANS, 28), fill=(128, 160, 146))
    return img


def outro_card() -> Image.Image:
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, 18, H], fill=GREEN)
    d.text((130, 180), "Try it now", font=font(SANS_BOLD, 44), fill=GREEN)
    d.text((130, 252), "kim006z.github.io/veristep", font=font(SANS_BOLD, 88), fill=INK)
    d.text((130, 392), "github.com/kim006z/veristep", font=font(SANS_BOLD, 54), fill=INK)
    d.text((130, 520), "71 tests  ·  140 assertions  ·  GitHub Actions CI green", font=font(SANS, 40), fill=MUTED)
    d.text((130, 590), "No server, no account, no build step. MIT licence.", font=font(SANS, 34), fill=MUTED)
    d.text((130, 760), "Type a solution. Find the line. Fix the step.", font=font(SANS_BOLD, 52), fill=INK)
    return img


def shot_frame(path: pathlib.Path, caption: str) -> Image.Image:
    shot = Image.open(path).convert("RGB")
    # trim the last rows of the browser capture (scrollbar shadow)
    shot = shot.crop((0, 0, shot.width, shot.height - 10))
    scale = W / shot.width
    shot = shot.resize((W, int(shot.height * scale)), Image.LANCZOS)

    canvas = Image.new("RGB", (W, H), (12, 18, 16))
    canvas.paste(shot, (0, 0))
    d = ImageDraw.Draw(canvas)
    top = shot.height
    d.rectangle([0, top, W, H], fill=CARD_BG)
    d.rectangle([0, top, W, top + 4], fill=GREEN_LIGHT)
    d.text((54, top + 42), caption, font=font(SANS_BOLD, 40), fill=CREAM)
    return canvas


def audio_seconds(path: pathlib.Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(path)],
        capture_output=True, text=True, check=True,
    )
    return float(out.stdout.strip())


def render_segment(index: int, image: Image.Image, audio: pathlib.Path, pad: float) -> pathlib.Path:
    OUT.mkdir(parents=True, exist_ok=True)
    still = OUT / f"segment-{index}.png"
    image.save(still)
    duration = audio_seconds(audio) + pad
    clip = OUT / f"segment-{index}.mp4"
    subprocess.run(
        [
            "ffmpeg", "-y", "-loop", "1", "-i", str(still), "-i", str(audio),
            "-t", f"{duration:.2f}",
            "-vf", "scale=2112:1188,zoompan=z='min(1+0.00016*on,1.06)':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1920x1080:fps=30",
            "-af", f"adelay=280|280,apad=pad_dur={pad:.2f}",
            "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "160k", "-shortest", str(clip),
        ],
        check=True, capture_output=True,
    )
    print(f"segment {index}: {duration:.1f}s  {audio.name}")
    return clip


def main() -> None:
    clips = []
    clips.append(render_segment(1, title_card(), MEDIA / "vo1.mp3", 1.2))
    clips.append(render_segment(2, shot_frame(SHOTS / "00-linear.png",
          "Type the solution as written — every line is checked against the line above"), MEDIA / "vo2.mp3", 0.9))
    clips.append(render_segment(3, shot_frame(SHOTS / "01-distribution-slip.png",
          "Line 2 breaks the chain: 2(x + 3) became 2x + 3 — check the distribution"), MEDIA / "vo3.mp3", 0.9))
    clips.append(render_segment(4, shot_frame(SHOTS / "02-sign-slip.png",
          "Line 3: a sign flipped — the line above solves to x = 4, this one to x = -4"), MEDIA / "vo4.mp3", 0.9))
    clips.append(render_segment(5, shot_frame(SHOTS / "03-quadratic.png",
          "Exact fractions, and both roots on one line: x = -4 or x = 2"), MEDIA / "vo5.mp3", 0.9))
    clips.append(render_segment(6, shot_frame(SHOTS / "04-fractions.png",
          "1/3 is a third — exact rational arithmetic, no rounding"), MEDIA / "vo5b.mp3", 0.9))
    clips.append(render_segment(7, shot_frame(SHOTS / "05-typed.png",
          "Symbolic check + 40 sampled points agree on every step"), MEDIA / "vo6.mp3", 0.9))
    clips.append(render_segment(8, outro_card(), MEDIA / "vo7.mp3", 2.4))

    listing = OUT / "clips.txt"
    listing.write_text("".join(f"file '{clip.name}'\n" for clip in clips))
    final = MEDIA / "veristep-demo.mp4"
    subprocess.run(
        ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(listing), "-c", "copy", str(final)],
        check=True, capture_output=True,
    )
    print("wrote", final, f"{audio_seconds(final):.1f}s")


if __name__ == "__main__":
    main()
