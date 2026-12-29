"""List each insect clip with its wingbeat rate and how clear the buzz is. Usage: python scan.py <clips folder>"""
import sys
from pathlib import Path

import numpy as np
import soundfile as sf


def pitch(x, r, low=60, high=700):
    """Wingbeat rate in Hz, and 0 to 1 for how steadily it repeats."""
    x = (x - x.mean()) * np.hanning(len(x))
    n = 2 * len(x)
    a = np.fft.irfft(np.abs(np.fft.rfft(x, n)) ** 2)[: len(x)]
    w = np.fft.irfft(np.abs(np.fft.rfft(np.hanning(len(x)), n)) ** 2)[: len(x)]
    a = a / a[0] / np.maximum(w / w[0], 0.05)
    i, j = int(r / high), min(int(r / low), len(x) // 2)
    peaks = [k for k in range(i + 1, j) if a[k] > a[k - 1] and a[k] >= a[k + 1]]
    best = max((a[k] for k in peaks), default=0)
    if not best > 0:
        return 0.0, 0.0
    k = next(k for k in peaks if a[k] > 0.88 * best)  # the shortest good repeat, not a multiple of it
    return r / k, float(a[k])


if __name__ == "__main__":
    for folder in sorted(Path(sys.argv[1]).iterdir()):
        rows = []
        for f in folder.rglob("*.wav"):
            x, r = sf.read(f)
            x = x if x.ndim == 1 else x.mean(1)
            for at in range(0, max(1, len(x) - int(0.28 * r)), r):
                p, c = pitch(x[at : at + int(0.3 * r)], r)
                rows.append((c, p, f.stem.split("-u-")[0], np.sqrt((x**2).mean()), r, len(x) / r))
        ps = np.array([q[1] for q in rows])
        print(f"## {folder.name}: {len(rows)} pieces, rate {rows[0][4]}, {rows[0][5]:.2f}s, wingbeat {np.percentile(ps,10):.0f}/{np.median(ps):.0f}/{np.percentile(ps,90):.0f} Hz, clarity median {np.median([q[0] for q in rows]):.2f}")
        by = {}
        for c, p, n, l, *_ in rows:
            by.setdefault(n, []).append((c, p, l))
        for n, v in sorted(by.items(), key=lambda q: -np.mean([k[0] for k in q[1]]) - 0.03 * min(len(q[1]), 4))[:7]:
            print(f"   {n[-34:]:34} x{len(v)} clarity {np.mean([k[0] for k in v]):.2f} beat {', '.join(f'{k[1]:.0f}' for k in v[:5])} level {np.mean([k[2] for k in v]):.4f}")
