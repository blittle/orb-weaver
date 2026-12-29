"""Make candidate sounds from prompts.json with Stable Audio 3 Small SFX, for web/listen.html.

Usage: python generate.py <prompts.json> <output folder> [takes per prompt] [name ...]
The same prompt and seed should give the same sound, so a good one can be made again.
"""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

FADE = 0.4  # seconds folded from the end into the start, so a loop has no seam
LEVEL = 0.1  # every take ends up equally loud (RMS), so louder never sounds like better


def loop(audio, rate):
    """Mono, seamless, and evened out."""
    mono = audio.mean(axis=0)
    mono = mono - mono.mean()
    n = int(FADE * rate)
    ramp = np.sqrt(np.linspace(0, 1, n))
    body = mono[:-n].copy()
    body[:n] = body[:n] * ramp + mono[-n:] * ramp[::-1]
    rms = float(np.sqrt((body**2).mean()))
    if not np.isfinite(rms) or rms < 1e-5:
        return None
    body *= LEVEL / rms
    peak = float(np.abs(body).max())
    return body * min(1, 0.95 / peak)


def main():
    from stable_audio_3 import StableAudioModel

    prompts, out = json.loads(Path(sys.argv[1]).read_text()), Path(sys.argv[2])
    takes = int(sys.argv[3]) if len(sys.argv) > 3 else 2
    names = sys.argv[4:] or list(prompts)
    out.mkdir(parents=True, exist_ok=True)
    listing = out / "index.json"
    made = json.loads(listing.read_text()) if listing.exists() else {}
    model = StableAudioModel.from_pretrained("small-sfx")
    rate = model.model_config["sample_rate"]
    for name in names:
        sound, made[name] = prompts[name], {**prompts[name], "takes": []}
        for p, prompt in enumerate(sound["prompts"]):
            for k in range(takes):
                seed = 1000 * (p + 1) + k
                audio = model.generate(prompt=prompt, duration=sound["seconds"] + FADE, seed=seed)
                clip = loop(audio[0].float().cpu().numpy(), rate)
                if clip is None:
                    print(f"{name}: prompt {p} seed {seed} came out silent, skipped")
                    continue
                file = f"{name}-{p}-{k}.wav"
                sf.write(out / file, clip, rate, subtype="PCM_16")
                made[name]["takes"].append({"file": file, "prompt": prompt, "seed": seed})
                print(file, flush=True)
        listing.write_text(json.dumps(made, indent=1))


if __name__ == "__main__":
    main()
