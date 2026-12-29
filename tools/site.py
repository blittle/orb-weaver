"""Copy the published game into a new folder: python3 tools/site.py <folder>

The spider's life becomes the front page and the duel moves to duel.html. Test pages, test sounds,
and the links that skip to an ending stay behind. Build web/web.wasm first (see README.md).
"""
import hashlib, json, pathlib, shutil, sys

web, out = pathlib.Path(__file__).resolve().parent.parent / "web", pathlib.Path(sys.argv[1])
out.mkdir(parents=True)  # Fails if the folder exists, so it never overwrites anything.
REPO = "https://github.com/blittle/orb-weaver"
SITE = "https://blittle.github.io/orb-weaver/"
ICON = '<link rel="icon" href="icon-192.png" type="image/png" sizes="192x192">\n'
ABOUT = "Live as an orb weaver: build before dawn, hunt through the day, and hide from what hunts you."
DUEL = "A two-player duel of webs. Fling insects at your rival's web, and mend your own before it falls."


def card(title, about, page, picture, alt):
    """What search engines and chat apps show for a link. Pictures need a full address."""
    tags = [("property", "og:type", "website"), ("property", "og:site_name", "Orb-weaver"), ("property", "og:title", title), ("property", "og:description", about), ("property", "og:url", SITE + page),
            ("property", "og:image", SITE + picture), ("property", "og:image:type", "image/jpeg"), ("property", "og:image:width", "1200"), ("property", "og:image:height", "630"), ("property", "og:image:alt", alt),
            ("name", "twitter:card", "summary_large_image"), ("name", "twitter:title", title), ("name", "twitter:description", about), ("name", "twitter:image", SITE + picture), ("name", "twitter:image:alt", alt)]
    return f'<meta name="description" content="{about}">\n<link rel="canonical" href="{SITE + page}">\n' + "".join(f'<meta {kind}="{name}" content="{value}">\n' for kind, name, value in tags)


# What phones need to put the game on the home screen and open it full screen.
APP = '''<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icon-180.png">
<meta name="theme-color" content="#07100c">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Orb-weaver">
'''


def copy(name, to=None, *changes):
    text = (web / name).read_text()
    for old, new in changes:
        assert text.count(old) == 1, f"{name}: expected once: {old}"
        text = text.replace(old, new)
    (out / (to or name)).write_text(text)


copy("life.html", "index.html",
     ("<title>", ICON + APP + card("A Day in the Web", ABOUT, "", "share.jpg", "An orange orb weaver at the center of her web, with insects flying past.") + "<title>"),
     ('<p id="best" class="dim"></p>', f'<p id="best" class="dim"></p>\n  <div id="install" hidden></div>\n  <p class="dim" style="font-size:13px"><a href="duel.html" style="color:inherit">Two-player duel</a> · <a href="{REPO}" style="color:inherit">Source</a> · Bird sounds: <a href="https://www.nps.gov/yell/learn/photosmultimedia/soundlibrary.htm" style="color:inherit">National Park Service</a></p>'),
     ("</style>", "  #install { margin: 24px auto 26px; } #install > * { display: inline-flex; align-items: center; gap: 11px; max-width: 100%; padding: 12px 22px; border: 1px solid #ffd58a99; border-radius: 999px; background: linear-gradient(#3a2c10cc, #1d170ccc); box-shadow: 0 0 22px #ffb84d2e, inset 0 1px 0 #ffe2a033; color: #ffe2a0; font: 18px/1.3 var(--face); text-shadow: 0 1px 3px #000; }\n  #install button:active { background: #4a3814e6; } #install p { border-radius: 18px; text-align: left; font-size: 16.5px; } #install b { font-weight: 400; color: #fff; } #install svg { flex: none; width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }\n</style>"),
     ('<script type="module" src="life.js"></script>', '<script type="module" src="life.js"></script>\n<script type="module" src="app.js"></script>'))
copy("index.html", "duel.html", ("<title>", ICON + card("Orb-weaver Duel", DUEL, "duel.html", "share-duel.jpg", "Two orb webs side by side in a bush.") + "<title>"),
     (' · <a href="insects.html">Bugs up close</a> · <a href="sandbox.html">Sandbox</a> · <a href="spider.html">Watch the spider</a>', ' · <a href="./">A day in the web</a>'))
copy("life.js", None, ('new URLSearchParams(location.search).get("last")', "null"))
for name in ["core.js", "scene.js", "wild.js", "stand.js", "steady.js", "sound.js", "music.js", "spring.js", "endings.js"]:
    copy(name)
shutil.copy(web / "web.wasm", out)
for folder in ["wings", "birds"]:
    shutil.copytree(web / "audio" / folder, out / "audio" / folder)
for name in ["app.js", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"]:
    shutil.copy(web / "app" / name, out)

# Error reports say which version they came from.
files = sorted(p for p in out.rglob("*") if p.is_file())
steady, build = out / "steady.js", hashlib.sha256(b"".join(p.read_bytes() for p in files)).hexdigest()[:8]
text = steady.read_text(); assert text.count('BUILD = "local copy"') == 1
steady.write_text(text.replace('BUILD = "local copy"', f'BUILD = "{build}"'))

# The version comes from the files themselves, so phones fetch the game again only when something changed.
files = sorted(p for p in out.rglob("*") if p.is_file())
version = hashlib.sha256(b"".join(p.relative_to(out).as_posix().encode() + p.read_bytes() for p in files)).hexdigest()[:12]
names = ["./"] + [p.relative_to(out).as_posix() for p in files if p.name != "index.html"]  # The pictures for shared links are added after this, as the game never shows them.
(out / "sw.js").write_text((web / "app" / "sw.js").read_text().replace("__VERSION__", version).replace("__FILES__", json.dumps(names)))
for name in ["share.jpg", "share-duel.jpg"]:
    shutil.copy(web / "app" / name, out)
(out / ".nojekyll").touch()
