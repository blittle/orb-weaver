"""Join many short clips of real wingbeats into seamless loops for web/listen.html.

Usage: python loops.py <clips folder> <output folder>
Each loop walks at random through clips of one kind of insect. Every join is lined up on the wingbeat, and the pitch and
loudness wander slowly, so nothing repeats in a way the ear can pick out. The same seed gives the same loop.
"""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

from scan import pitch

RATE, LONG, LEVEL = 44100, 6.0, 0.05  # LEVEL is loudness as people hear it (A-weighted)
# name: label, aim, the game's own wing sound, then takes of (folder, recordings to use, wingbeat in Hz or None to keep it, note)
WANT = {
    "gnat": ("Gnat", "Thin, high whine, close to the ear", 0, [
        ("Dolichovespula_media", 4, 430, "Tree wasp raised to a mosquito's pitch"),
        ("Dolichovespula_media", 9, 520, "The same, higher and thinner"),
        ("Aedes_mediovittatus", 1, None, "Real mosquito on a phone, first recording"),
        ("Aedes_mediovittatus", 2, None, "Real mosquito on a phone, mixed recordings")]),
    "beetle": ("Beetle", "Low, heavy drone", 2, [
        ("Bombus_terrestris", 1, None, "One bumblebee"),
        ("Bombus_terrestris", 5, 118, "Several bumblebees, slowed to sound heavier"),
        ("Vespa_crabro", 1, None, "One hornet"),
        ("Vespa_crabro", 5, 95, "Several hornets, slowed to sound heavier")]),
    "wasp": ("Wasp", "Harsher, angrier buzz", 2, [
        ("Dolichovespula_media", 1, None, "One tree wasp"),
        ("Dolichovespula_media", 6, 175, "Several tree wasps, faster"),
        ("Dolichovespula_media", 6, 210, "Several tree wasps, faster still"),
        ("Vespa_crabro", 5, 165, "Hornets, sped up")]),
    "dauber": ("Mud dauber", "A menacing hum that swells as she nears", 3, [
        ("Vespa_crabro", 4, 128, "Hornets, very steady"),
        ("Dolichovespula_media", 6, 118, "Tree wasps, slowed and steady"),
        ("Vespa_crabro", 4, 104, "Hornets, slowed and steady"),
        ("Sphex_funerarius", 8, 120, "Digger wasps as before, but evened out")]),
}


# Moths and butterflies barely make a sound, so these are soft puffs of air made here, not recordings.
# flaps a second, flaps in a row, pause between runs in seconds, length of a puff, lowest and highest pitch of the air, note
FLUTTER = {
    "moth": ("Moth", "Soft, papery flutter, barely there", 1, [
        (15, (10, 24), (0.05, 0.30), 0.038, 450, 2300, "Papery, in quick runs, softened"),
        (19, (16, 40), (0.03, 0.15), 0.024, 1200, 6000, "Lighter and faster, like tissue"),
        (12, (8, 18), (0.08, 0.35), 0.042, 350, 2200, "Softer and duller, like felt")]),
    "butterfly": ("Butterfly", "Slower, larger wings, with pauses to glide", 1, [
        (8, (3, 7), (0.25, 0.9), 0.070, 220, 1400, "Broad, soft flaps, then a glide, softened"),
        (9.5, (4, 9), (0.20, 0.7), 0.042, 600, 4000, "Papery flaps, then a glide"),
        (6.5, (2, 5), (0.35, 1.1), 0.075, 180, 1500, "Slow, airy flaps, mostly breath")]),
}
CHOSEN = {"gnat": 0, "beetle": 0, "wasp": 0, "dauber": 2, "moth": 0, "butterfly": 0}


def flutter(rate, run, pause, puff, low, high, seed, seconds=9.0):
    """Uneven puffs of air in short runs. Steady, even ones sound like a helicopter."""
    rng, n = np.random.default_rng(seed), int(seconds * RATE)
    x, f = np.zeros(n), np.fft.rfftfreq(RATE, 1 / RATE)
    t = 0.1
    while t < seconds - 0.05:
        count, pace, force = int(rng.integers(*run)), rate * rng.uniform(0.85, 1.15), rng.uniform(0.6, 1)
        for k in range(count):
            swell = np.sin(np.pi * (k + 0.8) / (count + 0.6)) ** 0.5
            for part, gain in ((0, 1.0), (0.45 + rng.normal(0, 0.04), 0.5)):  # the downstroke, then a lighter upstroke
                size = puff * rng.uniform(0.8, 1.25)
                m = int(size * 3 * RATE)
                q = np.arange(m) / RATE
                shape = (1 - np.exp(-q / (size * 0.45))) * np.exp(-q / (size * 0.55)) * np.minimum(1, (m - np.arange(m)) / (0.2 * m))
                mid = rng.uniform(0.8, 1.25)
                N = np.fft.rfft(rng.normal(size=RATE)) / np.sqrt(1 + (low * mid / np.maximum(f, 1)) ** 4) / np.sqrt(1 + (f / (high * mid)) ** 4)
                air = np.fft.irfft(N, RATE)[:m]
                at = int((t + part / pace) * RATE)
                np.add.at(x, (at + np.arange(m)) % n, air / air.std() * shape * gain * force * swell * rng.uniform(0.65, 1))
            t += (1 / pace) * max(0.6, rng.normal(1, 0.11))
            if t > seconds - 0.05:
                break
        t += rng.uniform(*pause)
    return x * LEVEL * 0.22 / loudness(x, RATE)  # well below the buzzing ones


def resample(x, step):
    return np.interp(np.arange(0, len(x) - 1, step), np.arange(len(x)), x)


def at_points(x, where, squeeze):
    """Read an endless loop at fractional places, without the grit that straight lines between samples add."""
    n, up = len(x), 8
    X = np.fft.rfft(x)
    X[int(len(X) * 0.95 / squeeze) :] = 0
    big = np.fft.irfft(np.append(X, np.zeros(n * up // 2 + 1 - len(X))), n * up) * up
    return np.interp(where * up, np.arange(n * up + 1), np.append(big, big[0]))


def lowpass(x, r, top):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / r)
    return np.fft.irfft(X / np.sqrt(1 + (f / top) ** 8), len(x))


def brighten(x, r):
    """Lift the upper buzz, which small speakers can play, over the deep hum, which they can't."""
    f = np.fft.rfftfreq(len(x), 1 / r)
    return np.fft.irfft(np.fft.rfft(x) * np.clip(np.maximum(f, 1) / 150, 0.5, 9) ** 0.75, len(x))


def loudness(x, r):
    """RMS after A-weighting, the usual stand-in for how loud people find a sound."""
    f = np.fft.rfftfreq(len(x), 1 / r) ** 2
    a = 1.2589 * 12194**2 * f**2 / ((f + 20.6**2) * np.sqrt((f + 107.7**2) * (f + 737.9**2)) * (f + 12194**2))
    return float(np.sqrt((np.fft.irfft(np.fft.rfft(x) * a, len(x)) ** 2).mean()))


def clips(folder, count):
    """The clearest recordings of an insect, as (sound, rate, wingbeat)."""
    by = {}
    for f in sorted(folder.rglob("*.wav")):
        x, r = sf.read(f)
        x = x if x.ndim == 1 else x.mean(1)
        size = int(0.3 * r)
        long = len(x) > 2 * size
        for at in range(0, len(x) - size + 1 if long else 1, size // 2):
            y = x[at : at + size]
            p, c = pitch(y, r, low=250 if long else 60)
            if p and c > (0.45 if long else 0.8):
                by.setdefault(f.stem.split("-u-")[0], []).append((c, y, r, p))
    best = sorted(by.values(), key=lambda v: -np.mean([q[0] for q in v]) - 0.05 * min(len(v), 4))[:count]
    found = [q for v in best for q in sorted(v, key=lambda q: -q[0])[:24]]
    middle = np.median([q[3] for q in found])
    return [(y, r, p) for _, y, r, p in found if abs(np.log2(p / middle)) < 0.4]


def jolt(x, r, beat):
    """The sharpest jolt against the sound around it. One window a wingbeat, so a normal beat never counts."""
    d = np.abs(np.diff(x, 3))
    n = max(int(r / beat), r // 200)
    top = d[: len(d) // n * n].reshape(-1, n).max(1)
    near = np.array([np.median(top[max(0, i - 15) : i + 16]) for i in range(len(top))])
    return float((top / (near + 1e-9)).max())


def alike(pieces, beat):
    """Drop clips with jolts in them, and any much rougher or duller than the rest."""
    calm = sorted(pieces, key=lambda p: jolt(p, RATE, beat))
    calm = [p for p in calm if jolt(p, RATE, beat) < 2.6] if jolt(calm[min(3, len(calm) - 1)], RATE, beat) < 2.6 else calm[:4]
    rough = np.array([np.log2(np.sqrt((np.diff(p, 2) ** 2).mean())) for p in calm])
    near = [p for p, q in zip(calm, np.abs(rough - np.median(rough))) if q < 0.6]
    return near if len(near) > 2 else calm


def join(pieces, seconds, rng):
    """Walk through the pieces, overlapping each onto the last where the waves agree best."""
    lap = int(0.09 * RATE)
    ramp = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, lap))
    out, last = pieces[0].copy(), 0
    while len(out) < (seconds + 0.3) * RATE:
        k = int(rng.integers(len(pieces)))
        if k == last and len(pieces) > 1:
            continue
        p, last = pieces[k], k
        out = out[: len(out) - int(rng.uniform(0, 0.03) * RATE)]
        slack = min(int(0.05 * RATE), len(p) - 2 * lap)  # at least one whole wingbeat to line up on
        at = match(out[-lap:], p[: slack + lap])
        out = np.concatenate([out[:-lap], out[-lap:] * (1 - ramp) + p[at : at + lap] * ramp, p[at + lap :]])
    head = out[:lap]
    end = int(seconds * RATE)
    end += match(head, out[end : end + int(0.05 * RATE) + lap])
    body = out[:end].copy()
    body[:lap] = out[end : end + lap] * (1 - ramp) + head * ramp
    return body


def match(want, inside):
    """Where in `inside` the sound best lines up with `want`."""
    n = len(want)
    e = np.sqrt(np.convolve(inside**2, np.ones(n), "valid")) + 1e-9
    return int(np.argmax(np.correlate(inside, want, "valid") / e))


def wander(n, rng, depth, slowest=1, fastest=9):
    """A slow drift that meets itself where the loop closes."""
    t = np.arange(n) / n
    w = sum(rng.normal() / k**0.5 * np.sin(2 * np.pi * (k * t + rng.uniform())) for k in range(slowest, fastest + 1))
    return depth * w / np.abs(w).max()


def even(x, r):
    """Smooth out dips and swells, for a hum that holds steady. The sound is an endless loop."""
    n = int(0.05 * r)
    w = np.hanning(n)
    y = np.concatenate([x[-n:], x, x[:n]]) ** 2
    level = np.sqrt(np.convolve(y, w / w.sum(), "same"))[n:-n]
    return x / np.maximum(level, 0.2 * level.mean())


def build(folder, count, beat, seed, steady=False):
    rng, found = np.random.default_rng(seed), clips(folder, count)
    if len(found) < 2:
        return None, len(found)
    natural = float(np.median([p for *_, p in found]))
    speed = (beat or natural) / natural
    pieces = []
    for x, r, p in found:
        y = resample(x - x.mean(), r / RATE * natural / p)
        edge = int(0.004 * RATE)
        y = y[edge:-edge]
        pieces.append(y / np.sqrt((y**2).mean()))
    pieces = [p for p in pieces if len(p) > 0.24 * RATE]
    if len(pieces) < 2:
        return None, len(pieces)
    if len(pieces) > 3:
        pieces = alike(pieces, natural)
    # Join at the insect's own pitch, where the clips are longest, and only then speed it all up or down.
    x = join(pieces, LONG * speed, rng)
    if steady:
        x = even(x, RATE)
    drift = np.cumsum(1 + wander(len(x), rng, 0.018 if steady else 0.035, fastest=4 if steady else 9))
    drift = np.interp(np.linspace(0, len(x), int(len(x) / speed), endpoint=False), np.arange(len(x) + 1), np.append(0, drift) * (len(x) / drift[-1]))
    x = at_points(x, drift, max(speed, 1))
    x = x * 10 ** (wander(len(x), rng, 0.8 if steady else 2.0) / 20)
    x = brighten(lowpass(x, RATE, 4000 * min(speed, 1.3)), RATE)  # both treat the loop as endless, so the seam stays clean
    x *= LEVEL / loudness(x, RATE)
    return x * min(1, 0.95 / np.abs(x).max()), len(pieces)


if __name__ == "__main__":
    src, out = Path(sys.argv[1]), Path(sys.argv[2])
    made = {}
    for name, (label, aim, wings, takes) in WANT.items():
        made[name] = {"label": label, "aim": aim, "wings": wings, "takes": []}
        for i, (folder, count, beat, note) in enumerate(takes):
            x, n = build(src / folder, count, beat, 10 * i + 1, name == "dauber")
            if x is None:
                print(f"{name} {'ABCD'[i]}: only {n} clear pieces, skipped")
                continue
            file = f"real-{name}-{i}.wav"
            sf.write(out / file, x, RATE, subtype="PCM_16")
            made[name]["takes"].append({"file": file, "prompt": note, "pieces": n})
            print(f"{name} {'ABCD'[i]}: {n} pieces, {len(x)/RATE:.1f}s, wingbeat {pitch(x[:RATE//2], RATE, 35)[0]:.0f} Hz")
    for name, (label, aim, wings, takes) in FLUTTER.items():
        made[name] = {"label": label, "aim": aim, "wings": wings, "soft": True, "takes": []}
        for i, (*how, note) in enumerate(takes):
            x = flutter(*how, 100 + i)
            sf.write(out / f"soft-{name}-{i}.wav", x * min(1, 0.95 / np.abs(x).max()), RATE, subtype="PCM_16")
            made[name]["takes"].append({"file": f"soft-{name}-{i}.wav", "prompt": note})
    for name, i in CHOSEN.items():
        made[name]["chosen"] = i
    (out / "index.json").write_text(json.dumps(made, indent=1))
