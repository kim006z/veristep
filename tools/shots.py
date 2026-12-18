from playwright.sync_api import sync_playwright
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
url = (ROOT / "index.html").as_uri()

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1440, "height": 1000}, device_scale_factor=1)
    pg.goto(url)
    pg.wait_for_timeout(500)
    pg.screenshot(path=str(ROOT / "screenshots" / "01-linear.png"))
    for name, sid in [("02-distribution-slip", "distribute"), ("03-sign-slip", "sign"), ("04-quadratic", "quadratic")]:
        pg.click(f"button[data-example='{sid}']")
        pg.wait_for_timeout(300)
        pg.screenshot(path=str(ROOT / "screenshots" / f"{name}.png"))
        print(name, "verdict:", pg.inner_text("#verdict")[:120].replace("\n", " | "))
    pg.fill("#steps", "3x - 7 = 2x + 5\n3x = 2x + 12\nx = 12")
    pg.wait_for_timeout(300)
    pg.screenshot(path=str(ROOT / "screenshots" / "05-typed.png"))
    print("typed verdict:", pg.inner_text("#verdict")[:150].replace("\n", " | "))
    b.close()
