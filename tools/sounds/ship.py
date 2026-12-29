"""Put chosen takes into the game at half the sample rate, which is plenty for wings. The loop stays seamless.

Usage: python ship.py <takes folder> <game folder> name=take ...   for example gnat=real-gnat-0
"""
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

src, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
for pair in sys.argv[3:]:
    name, take = pair.split("=")
    x, r = sf.read(src / f"{take}.wav")
    x = x[: len(x) // 2 * 2]
    X = np.fft.rfft(x)[: len(x) // 4 + 1]
    y = np.fft.irfft(X, len(x) // 2) / 2
    sf.write(out / f"{name}.wav", y, r // 2, subtype="PCM_16")
    print(name, f"{len(y) / (r // 2):.2f}s", f"{(out / f'{name}.wav').stat().st_size / 1000:.0f} KB", f"seam {abs(y[0] - y[-1]):.3f}, usual step {np.abs(np.diff(y)).mean():.3f}")
