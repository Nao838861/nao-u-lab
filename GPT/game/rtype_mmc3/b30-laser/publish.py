"""比較画面を作り、Edgeで各コマを実測画像と照合して静止画を書き出す。"""

import base64
import io
import os
import shutil
import zipfile
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright
from variants import palettes

src = Path(__file__).resolve().parent
out = src / "capture"
out.mkdir(exist_ok=True)
html = out / "Laser.html"
html.write_text(
    (src / "viewer.html")
    .read_text("utf8")
    .replace("CLIP_DATA", Path("clips.json").read_text("utf8")),
    "utf8",
)


def test():
    with sync_playwright() as p:
        browser = p.chromium.launch(
            channel=os.getenv("LASER_BROWSER", "msedge"), headless=True
        )
        page = browser.new_page(viewport={"width": 2132, "height": 1300})
        errors = []
        page.on("pageerror", lambda e: errors.append(e))
        page.goto(html.as_uri())
        page.wait_for_function("buf!==null")

        def verify(tags):
            n = page.evaluate("start+idx")
            frames = page.evaluate(
                "views.map(v=>v.ctx.canvas.toDataURL().split(',')[1])"
            )
            for tag, v in zip(["ref", *tags], frames):
                actual = Image.open(io.BytesIO(base64.b64decode(v))).convert("RGB")
                with Image.open(f"best{tag}/{n}.png") as orig:
                    assert actual.tobytes() == orig.tobytes(), (n, tag)

        for s in range(6):
            page.locator("#stages button").nth(s).click()
            page.wait_for_function("buf!==null")
            for k in palettes:
                page.get_by_role(
                    "button",
                    name={
                        "sky": "現行",
                        "dark": "濃色",
                        "aqua": "青緑",
                        "iris": "青紫",
                        "mist": "薄水色",
                        "ice": "淡青",
                    }[k],
                ).click()
                verify([k + w for w in "123"])
        page.locator("figure select").first.select_option("ice")
        page.locator("#next").click()
        verify(["ice1", "mist2", "mist3"])
        page.locator("#zoom").click()
        page.locator("#zoom").click()
        page.locator("#play").click()
        page.wait_for_function("idx!==25")
        page.locator("#play").click()
        page.locator("#reset").click()
        page.wait_for_function("buf!==null")
        page.add_style_tag(
            content="""
        main{padding:16px 20px}#controls,footer,p,nav,#pal{display:none}
        #views{gap:12px}figure{border-radius:0}figcaption select{appearance:none;padding:2px}
        figcaption{font-size:18px}figcaption select,small{font-size:17px}
        """
        )
        for opt, name in [("sky", "Widths"), ("ice", "Pale")]:
            page.evaluate("color('" + opt + "')")
            for i in [0, 3]:
                page.evaluate("loadScene(" + str(i) + ")")
                page.evaluate("""() => {
                    const label=document.createElement('div');
                    label.className='copy';
                    label.style='font-size:18px;color:#bdd6f3;margin:6px 0';
                    label.textContent=scenes[sel][2]+'　/　更新 '+(start+idx);
                    const row=$('views').cloneNode(true);
                    row.removeAttribute('id');
                    row.className='copy';
                    row.querySelectorAll('canvas').forEach((c,i)=>c.getContext('2d').drawImage(views[i].ctx.canvas,0,0));
                    row.querySelectorAll('select').forEach((e,i)=>e.value=views[i+1].menu.value);
                    document.querySelector('main').append(label,row);
                }""")
            page.add_style_tag(
                content="div.copy:last-child,div.copy:has(figure){display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}#views{display:none}"
            )
            page.locator("main").screenshot(path=out / (name + ".png"))
            page.evaluate("document.querySelectorAll('.copy').forEach(n=>n.remove())")
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    test()
    shutil.copyfile("pick.nes", out / "B30-Laser.nes")
    shutil.copyfile("B30-Laser.mp4", out / "B30-Laser.mp4")
    with zipfile.ZipFile(out / "B30-Laser.zip", "w", zipfile.ZIP_DEFLATED) as z:
        for name in (
            "B30-Laser.nes",
            "Laser.html",
            "Widths.png",
            "Pale.png",
            "Compare.mp4",
            "B30-Laser.mp4",
        ):
            z.write(out / name, name)
        for name in ("README.md", "scores.json"):
            z.write(src / name, name)
        for k in palettes:
            for w in "123":
                z.write(k + w + ".nes", "rom/" + k + w + ".nes")
