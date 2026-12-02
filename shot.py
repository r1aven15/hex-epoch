import sys
from playwright.sync_api import sync_playwright
UA = "Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36"
EMOJI_CSS = "@import url('/emoji.css'); body,button,.chip,.lbl{font-family:-apple-system,'Segoe UI',Roboto,'Noto Color Emoji',sans-serif !important}"
def run(steps, w=412, h=915, prefix="v"):
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader","--no-sandbox"])
        pg = b.new_context(viewport={"width":w,"height":h}, user_agent=UA).new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
        pg.goto("http://localhost:8285/index.html"); pg.wait_for_timeout(2200)
        pg.add_style_tag(content=EMOJI_CSS)
        pg.wait_for_timeout(600)
        for i, s in enumerate(steps):
            kind = s[0]
            if kind == "click": pg.click(s[1]); pg.wait_for_timeout(s[2] if len(s) > 2 else 700)
            elif kind == "shot": pg.screenshot(path="/workspace/epoch/%s_%s.png" % (prefix, s[1])); pg.wait_for_timeout(200)
            elif kind == "eval": pg.evaluate(s[1]); pg.wait_for_timeout(s[2] if len(s) > 2 else 500)
            elif kind == "wait": pg.wait_for_timeout(s[1])
        print("errors:", errs[:6])
        b.close()
