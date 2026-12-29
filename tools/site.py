"""Copy the published game into a new folder: python3 tools/site.py <folder>

The spider's life becomes the front page and the duel moves to duel.html. Test pages, test sounds,
and the links that skip to an ending stay behind. Build web/web.wasm first (see README.md).
"""
import pathlib, shutil, sys

web, out = pathlib.Path(__file__).resolve().parent.parent / "web", pathlib.Path(sys.argv[1])
out.mkdir(parents=True)  # Fails if the folder exists, so it never overwrites anything.
REPO = "https://github.com/blittle/orb-weaver"
ICON = '<link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🕸️</text></svg>">\n'


def copy(name, to=None, *changes):
    text = (web / name).read_text()
    for old, new in changes:
        assert text.count(old) == 1, f"{name}: expected once: {old}"
        text = text.replace(old, new)
    (out / (to or name)).write_text(text)


copy("life.html", "index.html",
     ("<title>", ICON + '<meta name="description" content="Live as an orb weaver: build before dawn, hunt through the day, and hide from what hunts you.">\n<title>'),
     ('<p id="best" class="dim"></p>', f'<p id="best" class="dim"></p>\n  <p class="dim" style="font-size:13px"><a href="duel.html" style="color:inherit">Two-player duel</a> · <a href="{REPO}" style="color:inherit">Source</a> · Bird sounds: <a href="https://www.nps.gov/yell/learn/photosmultimedia/soundlibrary.htm" style="color:inherit">National Park Service</a></p>'))
copy("index.html", "duel.html", ("<title>", ICON + "<title>"),
     (' · <a href="insects.html">Bugs up close</a> · <a href="sandbox.html">Sandbox</a> · <a href="spider.html">Watch the spider</a>', ' · <a href="./">A day in the web</a>'))
copy("life.js", None, ('new URLSearchParams(location.search).get("last")', "null"))
for name in ["core.js", "scene.js", "wild.js", "sound.js", "music.js", "spring.js", "endings.js"]:
    copy(name)
shutil.copy(web / "web.wasm", out)
for folder in ["wings", "birds"]:
    shutil.copytree(web / "audio" / folder, out / "audio" / folder)
(out / ".nojekyll").touch()
