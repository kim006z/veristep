"""Record a real screen capture of the deployed Veristep app in use.

Unlike tools/build_video.py (stills + narration), this drives the live site in
Chromium with real mouse movement, clicks and typing, records the viewport with
Playwright's video recorder, and overlays a pointer, click rings, a caption bar
and a clipboard preview so the result reads as a screen recording of the app.

    python3 tools/record_live_demo.py

Output: media/v2/raw/*.webm and media/v2/recording_log.json
"""

from __future__ import annotations

import json
import math
import os
import random
import shutil
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "media" / "v2"
VIDEO_DIR = OUT / "raw"
URL = "https://kim006z.github.io/veristep/"

LIBS = "/workspace/.local/chromium-libs"
FONTS = "/workspace/.config/fontconfig/fonts.conf"
ZOOM = "1.2"

# Pointer + caption + clipboard overlay, injected only into this recording context.
INIT = r"""
(() => {
  const apply = () => {
    if (!document.body || document.getElementById('vs-cursor')) return;
    document.documentElement.style.zoom = '1.2';
    const style = document.createElement('style');
    style.textContent = `
      #vs-cursor { position: fixed; left: 0; top: 0; width: 26px; height: 32px; pointer-events: none;
                   z-index: 2147483647; will-change: transform; filter: drop-shadow(0 2px 3px rgba(0,0,0,0.45)); }
      #vs-caption { position: fixed; left: 50%; bottom: 22px; transform: translateX(-50%); width: max-content;
                    max-width: 1500px; box-sizing: border-box; background: rgba(12, 42, 34, 0.92);
                    border: 1px solid rgba(120, 200, 160, 0.40);
                    box-shadow: 0 10px 34px rgba(0,0,0,0.45); color: #eef6f4;
                    font-family: Inter, "Liberation Sans", sans-serif; font-weight: 500; font-size: 24px;
                    line-height: 1.34; letter-spacing: -0.005em; padding: 11px 28px; border-radius: 12px;
                    text-align: center; opacity: 0; transition: opacity 0.22s ease;
                    pointer-events: none; z-index: 2147483646; }
      .vs-ripple { position: fixed; width: 16px; height: 16px; margin-left: -8px; margin-top: -8px; border-radius: 50%;
                   border: 2px solid rgba(13, 122, 85, 0.95); background: rgba(13, 122, 85, 0.25);
                   pointer-events: none; z-index: 2147483646; animation: vs-rip 0.45s ease-out forwards; }
      @keyframes vs-rip { from { transform: scale(0.55); opacity: 0.95; } to { transform: scale(3.6); opacity: 0; } }
      #vs-clip { position: fixed; right: 26px; top: 78px; width: 560px; box-sizing: border-box;
                 background: #fffdf8; border: 1px solid #cfc7b3; border-radius: 14px;
                 box-shadow: 0 18px 50px rgba(0,0,0,0.28); padding: 14px 18px 16px;
                 font-family: "Liberation Mono", ui-monospace, monospace; font-size: 15.5px; line-height: 1.45;
                 color: #1b2530; opacity: 0; transform: translateY(-8px); transition: opacity 0.22s ease, transform 0.22s ease;
                 pointer-events: none; z-index: 2147483645; white-space: pre-wrap; word-break: break-all; }
      #vs-clip .lbl { font-family: Inter, "Liberation Sans", sans-serif; font-weight: 700; font-size: 12.5px;
                      letter-spacing: .08em; text-transform: uppercase; color: #0d7a55; display: block; margin-bottom: 6px; }
    `;
    document.head.appendChild(style);

    const cur = document.createElement('div');
    cur.id = 'vs-cursor';
    cur.innerHTML = '<svg width="26" height="32" viewBox="0 0 24 30" xmlns="http://www.w3.org/2000/svg">' +
      '<path d="M3 1.5 L3 24.5 L8.6 19.2 L12.2 27.4 L15.8 25.8 L12.3 17.8 L19.8 16.9 Z" ' +
      'fill="#ffffff" stroke="#0a101c" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.body.appendChild(cur);

    const cap = document.createElement('div');
    cap.id = 'vs-caption';
    document.body.appendChild(cap);

    const clip = document.createElement('div');
    clip.id = 'vs-clip';
    clip.innerHTML = '<span class="lbl"></span><span class="body"></span>';
    document.body.appendChild(clip);

    window.__vs = { x: 1260, y: 620 };
    const Z = 1.2;
    window.__vsSetPos = (x, y) => { window.__vs.x = x; window.__vs.y = y;
      cur.style.transform = `translate(${x / Z - 3}px, ${y / Z - 1.5}px)`; };
    window.__vsRipple = (x, y) => { const r = document.createElement('div'); r.className = 'vs-ripple';
      r.style.left = (x / Z) + 'px'; r.style.top = (y / Z) + 'px'; document.body.appendChild(r);
      setTimeout(() => r.remove(), 520); };
    window.__vsCaption = (text) => { cap.textContent = text || ''; cap.style.opacity = text ? '1' : '0'; };
    window.__vsClip = (label, text) => {
      clip.querySelector('.lbl').textContent = label || '';
      clip.querySelector('.body').textContent = text || '';
      clip.style.opacity = (text ? '1' : '0');
      clip.style.transform = text ? 'translateY(0)' : 'translateY(-8px)';
    };
    window.__vsSetPos(window.__vs.x, window.__vs.y);

    document.addEventListener('mousemove', e => window.__vsSetPos(e.clientX, e.clientY), true);
    document.addEventListener('mousedown', e => window.__vsRipple(e.clientX, e.clientY), true);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
  else apply();
})();
"""


class Rec:
    def __init__(self, page, t0: float):
        self.page = page
        self.t0 = t0
        self.mx, self.my = 1260.0, 620.0
        self.events: list[dict] = []

    def now(self) -> float:
        return round(time.monotonic() - self.t0, 2)

    def mark(self, label: str) -> None:
        self.events.append({"t": self.now(), "label": label})
        print(f"[{self.now():6.1f}s] {label}", flush=True)

    def cap(self, text: str) -> None:
        self.page.evaluate("t => window.__vsCaption(t)", text)
        self.mark("caption: " + (text[:76] + ("..." if len(text) > 76 else "") if text else "(clear)"))

    def clip(self, label: str, text: str) -> None:
        self.page.evaluate("([l, t]) => window.__vsClip(l, t)", [label, text])
        self.mark(f"clipboard card: {label} ({len(text)} chars)")

    def sleep(self, seconds: float) -> None:
        time.sleep(seconds)

    def glide(self, x: float, y: float, dur: float = 0.65, settle: float = 0.12) -> None:
        x0, y0 = self.mx, self.my
        dx, dy = x - x0, y - y0
        dist = math.hypot(dx, dy)
        if dist < 1.5:
            return
        bend = random.uniform(-0.07, 0.07) * min(dist, 700)
        cx = (x0 + x) / 2 - dy / dist * bend
        cy = (y0 + y) / 2 + dx / dist * bend
        steps = max(10, int(dur / 0.014))
        for i in range(1, steps + 1):
            t = i / steps
            e = t * t * (3 - 2 * t)
            bx = (1 - e) ** 2 * x0 + 2 * (1 - e) * e * cx + e * e * x
            by = (1 - e) ** 2 * y0 + 2 * (1 - e) * e * cy + e * e * y
            self.page.mouse.move(round(bx, 1), round(by, 1))
            time.sleep(dur / steps)
        self.mx, self.my = x, y
        if settle:
            time.sleep(settle)

    def press(self) -> None:
        self.page.mouse.down()
        time.sleep(0.075)
        self.page.mouse.up()

    def center(self, selector: str, scroll: bool = True) -> tuple[float, float]:
        loc = self.page.locator(selector).first
        if scroll:
            loc.scroll_into_view_if_needed()
            time.sleep(0.15)
        box = loc.bounding_box()
        if box is None:
            raise RuntimeError(f"no box for {selector}")
        return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2

    def click(self, selector: str, dur: float = 0.65, after: float = 0.35, scroll: bool = True) -> None:
        x, y = self.center(selector, scroll=scroll)
        self.glide(x, y, dur)
        self.press()
        time.sleep(after)

    def wheel(self, dy: float, steps: int = 6, dur: float = 0.55) -> None:
        for _ in range(steps):
            self.page.mouse.wheel(0, dy / steps)
            time.sleep(dur / steps)
        time.sleep(0.15)

    def bring(self, selector: str, anchor: float = 0.5, dur: float = 0.55) -> None:
        """Scroll so the centre of the element sits at `anchor` of the viewport."""
        target = self.page.evaluate(
            """([sel, anchor]) => {
                const el = document.querySelector(sel);
                if (!el) return null;
                const r = el.getBoundingClientRect();
                const vh = window.innerHeight;
                const abs = window.scrollY + r.top + r.height / 2;
                const max = document.documentElement.scrollHeight - vh;
                return Math.max(0, Math.min(max, abs - vh * anchor));
            }""",
            [selector, anchor],
        )
        if target is None:
            raise RuntimeError(f"no element for {selector}")
        cur = self.page.evaluate("window.scrollY")
        delta = target - cur
        if abs(delta) > 2:
            steps = max(4, min(18, int(abs(delta) / 45)))
            self.wheel(delta, steps=steps, dur=max(0.35, min(0.85, abs(delta) / 900)))
            time.sleep(0.12)

    def hover_selector(self, selector: str, dur: float = 0.6, settle: float = 0.5) -> None:
        x, y = self.center(selector, scroll=False)
        self.glide(x, y, dur, settle=settle)

    def top(self, dur: float = 0.5) -> None:
        cur = self.page.evaluate("window.scrollY")
        if cur > 2:
            self.wheel(-cur, steps=max(4, min(14, int(cur / 45))), dur=dur)
            time.sleep(0.1)


def main() -> None:
    if VIDEO_DIR.exists():
        shutil.rmtree(VIDEO_DIR)
    VIDEO_DIR.mkdir(parents=True, exist_ok=True)
    random.seed(20261226)

    env = dict(os.environ)
    env["LD_LIBRARY_PATH"] = LIBS
    env["FONTCONFIG_FILE"] = FONTS

    t0 = time.monotonic()
    log: dict = {"url": URL, "t0_epoch": t0}
    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            args=["--no-sandbox", "--disable-dev-shm-usage", "--force-color-profile=srgb"],
            env=env,
        )
        ctx = browser.new_context(
            viewport={"width": 1920, "height": 1080},
            device_scale_factor=1,
            record_video_dir=str(VIDEO_DIR),
            record_video_size={"width": 1920, "height": 1080},
        )
        ctx.grant_permissions(["clipboard-read", "clipboard-write"], origin="https://kim006z.github.io")
        ctx.add_init_script(INIT)
        page = ctx.new_page()
        rec = Rec(page, t0)

        page.goto(URL, wait_until="networkidle")
        page.wait_for_timeout(500)
        t_loaded = rec.now()
        log["t_loaded"] = t_loaded
        rec.mark(f"loaded (networkidle) at {t_loaded}s")

        chip = lambda sid: f"button[data-example='{sid}']"

        # 1. Intro: what this is ------------------------------------------------
        rec.cap("Veristep reads a hand-solved equation line by line and marks which line is still the same equation.")
        rec.sleep(4.4)
        rec.hover_selector(chip("distribute"), dur=0.9, settle=0.35)

        rec.cap("Press an example, or type the lines the way you wrote them.")
        rec.sleep(1.5)
        rec.click(chip("distribute"), dur=0.55, after=0.8)

        # 2. Distribution slip --------------------------------------------------
        rec.cap("Line 2 says 2(x + 3) became 2x + 3. The factor outside was only multiplied into the first term.")
        rec.sleep(2.4)
        rec.hover_selector("#verdict .banner", dur=0.6, settle=0.4)
        rec.sleep(0.5)
        rec.hover_selector("#step-list .step.break", dur=0.7, settle=0.6)
        rec.sleep(1.6)

        rec.bring("#diagnosis", anchor=0.58)
        rec.sleep(0.4)
        rec.cap("The first break is at line 2, and the diagnosis names the usual cause: check the distribution.")
        rec.sleep(1.2)
        rec.hover_selector("#diagnosis h3", dur=0.6, settle=0.4)
        rec.sleep(1.4)
        rec.bring("#diagnosis .evidence", anchor=0.7)
        rec.sleep(0.3)
        rec.hover_selector("#diagnosis .evidence", dur=0.5, settle=0.5)
        rec.sleep(1.8)

        rec.bring("#check-rows", anchor=0.5)
        rec.sleep(0.4)
        rec.cap("A sampled second check agrees with the symbolic one: 1 of 40 points match, so the lines are not the same equation.")
        rec.sleep(1.0)
        rec.hover_selector("#check-rows .check-row:last-child", dur=0.6, settle=0.6)
        rec.sleep(2.4)

        # 3. Sign slip ----------------------------------------------------------
        rec.top()
        rec.sleep(0.3)
        rec.click(chip("sign"), dur=0.55, after=0.6)
        rec.cap("Switch to a sign slip: 5 - x = 1, then -x = -4, then x = -4.")
        rec.sleep(0.8)
        rec.hover_selector("#step-list .step.break", dur=0.6, settle=0.5)
        rec.sleep(1.2)
        rec.bring("#diagnosis", anchor=0.55)
        rec.sleep(0.4)
        rec.cap("Line 3 flips the sign. The line above solves to x = 4, this one to x = -4.")
        rec.sleep(1.0)
        rec.hover_selector("#diagnosis p", dur=0.5, settle=0.5)
        rec.sleep(2.6)

        # 4. Quadratic ----------------------------------------------------------
        rec.top()
        rec.sleep(0.3)
        rec.click(chip("quadratic"), dur=0.55, after=0.6)
        rec.cap("A quadratic: x^2 + 2x = 8, then x^2 + 2x - 8 = 0, then (x + 4)(x - 2) = 0.")
        rec.sleep(0.8)
        rec.hover_selector("#step-list .step:nth-child(3)", dur=0.6, settle=0.5)
        rec.sleep(1.4)
        rec.bring("#answer-card", anchor=0.5)
        rec.sleep(0.4)
        rec.cap("Every step keeps the same solutions, and both roots go on one line: x = -4 or x = 2.")
        rec.sleep(1.0)
        rec.hover_selector("#answer-card .answer-value", dur=0.5, settle=0.5)
        rec.sleep(2.4)

        # 5. Fractions ----------------------------------------------------------
        rec.top()
        rec.sleep(0.3)
        rec.click(chip("fraction"), dur=0.55, after=0.6)
        rec.cap("Fractions stay exact: x/3 + 1/2 = 2 solves to x = 9/2, not 4.5.")
        rec.sleep(0.8)
        rec.hover_selector("#step-list .step:nth-child(2) .meta", dur=0.6, settle=0.5)
        rec.sleep(1.2)
        rec.bring("#answer-card", anchor=0.5)
        rec.sleep(0.4)
        rec.hover_selector("#answer-card .answer-value", dur=0.5, settle=0.5)
        rec.sleep(2.2)

        # 6. Clear and type a sheet live, break it, fix it -----------------------
        rec.top()
        rec.sleep(0.3)
        rec.cap("Clear the sheet and type a solution the way you would on paper.")
        rec.sleep(0.8)
        rec.click("#btn-clear", dur=0.55, after=0.5)
        rec.click("#steps", dur=0.5, after=0.3, scroll=False)
        rec.sleep(0.3)

        page.keyboard.type("2x + 5 = 13", delay=55)
        rec.sleep(0.5)
        page.keyboard.press("Enter")
        rec.sleep(0.3)
        page.keyboard.type("2x = 13 - 5", delay=55)
        rec.sleep(0.6)
        page.keyboard.press("Enter")
        rec.sleep(0.3)
        page.keyboard.type("2x = 9", delay=70)
        rec.sleep(0.9)
        rec.mark("typed 2x = 9: " + page.inner_text("#verdict").replace("\n", " | ")[:90])
        rec.cap("Line 3 breaks it: 2x = 8 is the same equation, 2x = 9 is not.")
        rec.sleep(0.9)
        rec.hover_selector("#verdict .banner", dur=0.5, settle=0.4)
        rec.sleep(1.8)

        rec.bring("#diagnosis", anchor=0.58)
        rec.sleep(0.4)
        rec.cap("The x-term is right. The constant changed: 13 - 5 is 8, not 9.")
        rec.sleep(1.0)
        rec.hover_selector("#diagnosis h3", dur=0.5, settle=0.4)
        rec.sleep(1.4)
        rec.hover_selector("#diagnosis .evidence", dur=0.5, settle=0.5)
        rec.sleep(2.0)

        rec.top()
        rec.sleep(0.3)
        rec.cap("Fix that one digit and the whole sheet becomes the same equation again.")
        rec.sleep(0.8)
        # caret is at the end of line 3 (after "2x = 9")
        page.keyboard.press("Backspace")
        rec.sleep(0.3)
        page.keyboard.type("8", delay=90)
        rec.sleep(1.0)
        rec.mark("fixed to 2x = 8: " + page.inner_text("#verdict").replace("\n", " | ")[:90])
        rec.hover_selector("#verdict .banner", dur=0.5, settle=0.4)
        rec.sleep(1.8)
        page.keyboard.press("Enter")
        rec.sleep(0.25)
        page.keyboard.type("x = 4", delay=75)
        rec.sleep(0.9)
        rec.mark("typed x = 4: " + page.inner_text("#verdict").replace("\n", " | ")[:90])
        rec.hover_selector("#step-list .step:nth-child(4) .badge", dur=0.5, settle=0.4)
        rec.sleep(1.6)

        # 7. Copy report ----------------------------------------------------------
        rec.top()
        rec.sleep(0.3)
        rec.cap("Copy report gives a plain-text verdict list to send to a teacher or tutor.")
        rec.sleep(0.7)
        rec.click("#btn-copy-report", dur=0.55, after=0.5)
        report = page.evaluate("navigator.clipboard.readText()")
        log["report_clip"] = report
        rec.clip("Copied to clipboard: report", report)
        rec.hover_selector("#vs-clip", dur=0.5, settle=0.5)
        rec.sleep(3.2)
        rec.clip("", "")
        rec.sleep(0.3)

        # 8. Copy link and reopen it -------------------------------------------------
        rec.cap("Copy link puts the whole solution in the URL.")
        rec.sleep(0.7)
        rec.click("#btn-copy-link", dur=0.55, after=0.5)
        link = page.evaluate("navigator.clipboard.readText()")
        log["link_clip"] = link
        rec.clip("Copied to clipboard: link", link)
        rec.hover_selector("#vs-clip", dur=0.5, settle=0.5)
        rec.sleep(2.4)
        rec.clip("", "")
        rec.sleep(0.3)

        rec.cap("Open the link and the exact same sheet comes back.")
        page.goto(link, wait_until="networkidle")
        page.wait_for_timeout(500)
        rec.mark("opened shared link: " + page.inner_text("#verdict").replace("\n", " | ")[:90])
        rec.sleep(0.8)
        rec.hover_selector("#verdict .banner", dur=0.6, settle=0.4)
        rec.sleep(2.0)
        rec.bring("#step-list", anchor=0.55)
        rec.sleep(0.4)
        rec.hover_selector("#step-list .step:nth-child(2)", dur=0.6, settle=0.5)
        rec.sleep(1.8)

        # 9. Close ---------------------------------------------------------------------
        rec.top()
        rec.sleep(0.3)
        rec.cap("Veristep, live at kim006z.github.io/veristep. Source and 72 tests are on GitHub.")
        rec.sleep(4.2)
        rec.cap("")
        rec.sleep(0.9)

        t_end = rec.now()
        log["t_end"] = t_end
        log["events"] = rec.events

        video = page.video
        page.close()
        ctx.close()
        browser.close()
        saved = video.path() if video else None

    log["raw_video"] = str(saved)
    (OUT / "recording_log.json").write_text(json.dumps(log, ensure_ascii=False, indent=1))
    print("saved raw video:", saved)
    print("total:", round(time.monotonic() - t0, 1), "s")


if __name__ == "__main__":
    main()
