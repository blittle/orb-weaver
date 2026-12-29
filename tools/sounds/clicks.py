"""Count clicks in each take: sudden jolts far sharper than the sound around them. Usage: python clicks.py <output folder>"""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf


def clicks(x, r):
    y = np.concatenate([x, x[: r // 10]])  # include the seam
    d = np.abs(np.diff(y, 3))
    n = r // 200
    top = d[: len(d) // n * n].reshape(-1, n).max(1)
    near = np.array([np.median(top[max(0, i - 20) : i + 21]) for i in range(len(top))])
    ratio = top / (near + 1e-9)
    return int((ratio > 4).sum()), float(ratio.max())


if __name__ == "__main__":
    out = Path(sys.argv[1])
    for s in json.loads((out / "index.json").read_text()).values():
        print(s["label"] + ":", "  ".join(f"{'ABCD'[i]} {c} (sharpest x{m:.1f})" for i, t in enumerate(s["takes"]) for c, m in [clicks(*sf.read(out / t["file"]))]))
