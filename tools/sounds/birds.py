"""Cut birdsong, alarm calls and wingbeats out of the National Park Service recordings, for the comparison page.

Usage: python birds.py <folder of wavs> <takes folder> <game folder>
"""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

from loops import LEVEL, RATE, loudness, lowpass, resample

SRC, OUT, GAME = map(Path, sys.argv[1:4])


def load(name):
    x, r = sf.read(SRC / f"{name}.wav")
    assert r == RATE
    return x


def clean(x, low, floor=0.06, size=1024):
    """Take out the steady background: whatever each band never drops below, and everything under `low` Hz."""
    hop, w = size // 4, np.hanning(size)
    x = np.pad(x, size)
    at = np.arange(0, len(x) - size, hop)
    S = np.fft.rfft(np.stack([x[a : a + size] * w for a in at]))
    P = np.abs(S) ** 2
    k = np.ones(5) / 5
    P = np.apply_along_axis(lambda v: np.convolve(v, k, "same"), 1, P)
    P = np.apply_along_axis(lambda v: np.convolve(v, k, "same"), 0, P)
    keep = np.clip(1 - 3.0 * np.percentile(P, 25, axis=0) / (P + 1e-20), floor, 1)
    f = np.fft.rfftfreq(size, 1 / RATE)
    y = np.zeros(len(x))
    for a, s in zip(at, np.fft.irfft(S * keep / np.sqrt(1 + (low / np.maximum(f, 1)) ** 8), size)):
        y[a : a + size] += s * w
    return y[size:-size] / 1.5


def cut(x, a, z, fade_in=0.012, fade_out=0.06):
    y = x[int(a * RATE) : int(z * RATE)].copy()
    i, o = int(fade_in * RATE), int(fade_out * RATE)
    y[:i] *= np.linspace(0, 1, i)
    y[-o:] *= np.linspace(1, 0, o) ** 2
    return y


def loud(y, level=LEVEL):
    """Set how loud the loudest quarter second is, so short and long clips compare fairly."""
    n = min(len(y), RATE // 4)
    top = max(loudness(y[i : i + n], RATE) for i in range(0, len(y) - n + 1, n // 2))
    return y * min(level / top, 0.9 / np.abs(y).max())


def lay(parts, seconds):
    """Place (time, clip, gain) on a quiet stretch."""
    x = np.zeros(int(seconds * RATE))
    for t, y, g in parts:
        i = int(t * RATE)
        assert i + len(y) <= len(x), (t, len(y) / RATE, seconds)
        x[i : i + len(y)] += y * g
    return x


def pass_by(y, times, seconds):
    """Repeat a short burst of wingbeats into one longer pass that swells and fades."""
    n, lap = int(seconds * RATE), int(0.05 * RATE)
    ramp, out = np.linspace(0, 1, lap), y.copy()
    for k in range(times - 1):
        z = resample(y, 1 + 0.06 * (-1) ** k)
        out = np.concatenate([out[:-lap], out[-lap:] * (1 - ramp) + z[:lap] * ramp, z[lap:]])
    out = out[:n]
    return out * np.sin(np.pi * (np.arange(len(out)) + 1) / (len(out) + 1)) ** 0.8


thrush, junco, robin = clean(load("thrush"), 1900), clean(load("junco"), 2000), clean(load("robinsong"), 1500)
whinny, chick, chick1, wren = clean(load("robincall"), 1300), clean(load("chick2"), 2200), clean(load("chick1"), 2200), clean(load("wren"), 1700)
T = [loud(cut(thrush, a, z)) for a, z in ((3.25, 5.1), (7.0, 8.7), (14.45, 16.5), (18.3, 20.0))]
J = [loud(cut(junco, a, z)) for a, z in ((2.3, 4.5), (9.7, 11.4), (18.55, 20.25))]
R = [loud(cut(robin, a, z)) for a, z in ((8.0, 13.8), (26.4, 34.0))]
W = [loud(cut(whinny, a, z)) for a, z in ((8.8, 10.55), (15.1, 17.2))]
C = [loud(cut(chick, a, z)) for a, z in ((1.5, 3.25), (46.5, 48.6), (27.55, 29.3))]
D = [loud(cut(chick1, 2.4, 4.1)), loud(cut(chick1, 16.5, 17.6))]
N = [loud(cut(wren, a, z)) for a, z in ((2.4, 4.45), (4.55, 7.0))]
dawn = clean(load("dawn"), 1200, floor=0.25)

flit = clean(load("vireo")[int(32.5 * RATE) : int(36.2 * RATE)], 170, floor=0.03)
flit = lowpass(cut(flit, 34.33 - 32.5, 34.66 - 32.5, 0.01, 0.02), RATE, 5000)
roll = cut(clean(load("grouse"), 45, floor=0.1), 8.9, 10.9, 0.01, 0.05)
slow, drum = resample(flit, 0.62), resample(roll, 1.9)
f = np.fft.rfftfreq(len(drum), 1 / RATE)
drum = np.fft.irfft(np.fft.rfft(drum) * np.clip(f / 120, 0.3, 6), len(drum))  # lifted to where small speakers can play it
air, deep = loud(pass_by(slow, 2, 0.95)), loud(pass_by(drum, 1, 0.95))
both = np.zeros(max(len(air), len(deep)))
both[: len(air)] += air
both[: len(deep)] += 0.6 * deep
both = loud(both)

TAKES = {
    "song": ("Birdsong", "Small birds in the distance. It stops when the robin is near", "bird", [
        (lay([(0.3, T[0], 1), (5.2, T[1], 0.7), (10, T[2], 1)], 14), "Hermit thrush, clear and flute-like"),
        (lay([(0.3, J[0], 1), (5.6, J[1], 0.7), (10.6, J[2], 1)], 14), "Dark-eyed junco, a soft trill"),
        (lay([(0.3, R[0], 1), (7.6, R[1], 0.8)], 17), "American robin singing"),
        (lay([(0.3, T[0], 1), (3.8, J[1], 0.5), (7, T[3], 0.7), (10.5, R[0], 0.45), (17.6, J[2], 0.8)], 21), "All three, taking turns near and far"),
        (loud(cut(dawn, 28, 48, 0.4, 0.4)), "Dawn chorus, many birds at once"),
    ]),
    "alarm": ("Alarm call", "Other birds scolding as the robin arrives", "alarm", [
        (lay([(0.2, C[0], 1), (2.3, C[1], 0.8)], 7), "Mountain chickadee, close and sharp"),
        (lay([(0.2, D[0], 1), (2.4, D[1], 0.8)], 6), "Another chickadee, farther off"),
        (lay([(0.2, W[1], 1)], 5), "American robin's own sharp call"),
        (lay([(0.2, N[0], 1), (2.4, N[1], 0.9)], 7.5), "House wren, chattering"),
    ]),
    "wingsBy": ("Robin's wingbeats", "Feathers passing overhead", "wingsBy", [
        (lay([(0.2, air, 1)], 3), "A small bird's flutter, slowed to a robin's size"),
        (lay([(0.2, deep, 1)], 3), "A grouse's drumming, sped up, deeper"),
        (lay([(0.2, both, 1)], 3), "Both together"),
    ]),
}
CHOSEN = {"song": 0, "alarm": 2}
made = {}
for name, (label, aim, now, takes) in TAKES.items():
    made[name] = {"label": label, "aim": aim, "now": now, "takes": []}
    for i, (x, note) in enumerate(takes):
        file = f"bird-{name}-{i}.wav"
        sf.write(OUT / file, x, RATE, subtype="PCM_16")
        made[name]["takes"].append({"file": file, "prompt": note})
        print(f"{name} {'ABCDE'[i]}: {len(x) / RATE:.1f}s peak {np.abs(x).max():.2f}")
for name, i in CHOSEN.items():
    made[name]["chosen"] = i
GAME.mkdir(parents=True, exist_ok=True)
for name, x in {**{f"song{i}": t for i, t in enumerate(T)}, "alarm": W[1]}.items():
    x = x[: len(x) // 2 * 2]
    sf.write(GAME / f"{name}.wav", np.fft.irfft(np.fft.rfft(x)[: len(x) // 4 + 1], len(x) // 2) / 2 * min(8, 0.9 / np.abs(x).max()), RATE // 2, subtype="PCM_16")
(OUT / "birds.json").write_text(json.dumps(made, indent=1))
