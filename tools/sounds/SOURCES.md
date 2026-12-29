# Where the wing sounds come from

Both sets are CC0: free for any use, with no credit required. The loops are built by `loops.py`.

* **Bumblebee, hornet, tree wasp, digger wasp, hawkmoth:** Skowron Volponi, Dapporto and Volponi, "The buzzOmeter system: In situ audio recordings of pollinators in flight", https://zenodo.org/records/8365112
* **Mosquito:** Mukundarajan, Hol, Castillo and others, "Using mobile phones as acoustic sensors for high-throughput mosquito surveillance", https://zenodo.org/records/4964774

## Birds

Public domain, from the National Park Service, which asks for a credit where appropriate. Cut by `birds.py`.

* **Dawn chorus, American robin song, warbling vireo (wingbeats), ruffed grouse (wingbeats):** Yellowstone, https://www.nps.gov/yell/learn/photosmultimedia/soundlibrary.htm, NPS & MSU Acoustic Atlas / Jennifer Jerrett
* **Hermit thrush, dark-eyed junco, mountain chickadee, house wren, American robin call:** Rocky Mountain, https://www.nps.gov/romo/learn/photosmultimedia/soundlibrary.htm

## Tried and dropped

Stable Audio 3 Small SFX was tried first (`generate.py`). Its buzzing sounded wrong, probably because it builds sound in blocks that repeat 172 times a second, close to real wingbeats.

## In the game

Birds are in `web/audio/birds`: four phrases of the hermit thrush, and the American robin's call as the alarm. The robin's wingbeats stay as they were, made in code. Wings:

Files are in `web/audio/wings`, about 265 KB each, made with `ship.py`. If one fails to load, wings made in code play instead.

* **Gnat:** `real-gnat-0`, tree wasps raised to a gnat's pitch
* **Beetle:** `real-beetle-0`, one bumblebee
* **Mud dauber:** `real-dauber-2`, hornets, slowed
* **Wasp:** `real-wasp-0`, one tree wasp
* **Moth and butterfly:** `soft-moth-0` and `soft-butterfly-0`, soft puffs of air made in code by `loops.py`, not recorded
