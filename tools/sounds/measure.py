"""Describe each generated take in numbers. Usage: python measure.py <output folder>"""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

out, N = Path(sys.argv[1]), 8192
for sound in json.loads((out / "index.json").read_text()).values():
    for t in sound["takes"]:
        x, r = sf.read(out / t["file"])
        f, w = np.fft.rfftfreq(N, 1 / r), np.hanning(N)
        p = np.mean([np.abs(np.fft.rfft(x[i : i + N] * w)) ** 2 for i in range(0, len(x) - N, N // 2)], axis=0)
        p[f < 60] = 0
        flat = np.exp(np.log(p[f >= 60] + 1e-12).mean()) / p[f >= 60].mean()
        e = [np.sqrt((x[i : i + r // 10] ** 2).mean()) for i in range(0, len(x) - r // 10, r // 10)]
        print(f"{t['file']:16} {len(x)/r:.1f}s strongest {f[p.argmax()]:5.0f} Hz  center {(f*p).sum()/p.sum():5.0f} Hz  noisiness {flat:.4f}  quiet/loud {min(e)/max(e):.2f}  rms {np.sqrt((x**2).mean()):.3f}  peak {abs(x).max():.2f}  seam {abs(x[0]-x[-1]):.3f}")
