# Orb-weaver

Live as an orb weaver: build before dawn, hunt through the day, and hide from what hunts you. There's also a two-player duel of webs.

**Play it: https://blittle.github.io/orb-weaver/**

The simulation is written in [Blood](https://blood-lang.org) and compiled to WebAssembly. The page is plain JavaScript and WebGL, with no framework and no server.

## Run it yourself

Built with blood 0.0.26 (#26b18274, store vintage #33f2e756). Blood is early pre-alpha, so other versions may not work.

```sh
blood build orbweaver --target wasm32-unknown-unknown --emit cdylib -o web/web.wasm
python3 -m http.server --directory web 8000
```

Then open http://localhost:8000/life.html for the spider's life, or http://localhost:8000/ for the duel. Run every test with `tools/test.sh`.

## Publish it

`python3 tools/site.py <new folder>` makes the published site, which lives on the `gh-pages` branch.

## Where things are

* `src`: the simulation and its tests, in Blood
* `web`: the pages, drawing, and sound
* `LIFE.md`: how the spider's life works, with sources for the biology
* `PLAN.md`: how the duel works
* `tools/sounds/SOURCES.md`: where the recorded sounds come from
