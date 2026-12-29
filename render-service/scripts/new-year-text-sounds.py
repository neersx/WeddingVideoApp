"""Makes the sounds of the New Year video's bottom text (NewYear2027.tsx):
public/new-year/typing.mp3 (one key press per STEP, cut to length by the
template) and public/new-year/name.mp3 (a shimmer as the name appears).
Calculated sounds only, so there is nothing to license.

    pip install numpy && python new-year-text-sounds.py <out-folder>
    ffmpeg -i typing.wav -b:a 160k ../public/new-year/typing.mp3   (same for name)
"""
import sys
import wave

import numpy as np

SR = 44100
STEP, STEPS = 0.05, 26  # TYPE_STEP_SECONDS and TYPE_MAX_STEPS in the template
rng = np.random.default_rng(27)


def clock(seconds):
    return np.arange(int(seconds * SR)) / SR


def key():
    """A sharp tick as the key goes down over a short, low knock."""
    t = clock(0.045)
    noise = np.diff(rng.normal(size=len(t) + 1))
    knock = np.sin(2 * np.pi * rng.uniform(170, 230) * t) * np.exp(-t * 110)
    ping = np.sin(2 * np.pi * rng.uniform(2300, 3100) * t) * np.exp(-t * 260)
    return (0.5 * noise * np.exp(-t * 330) + 0.8 * knock + 0.35 * ping) * rng.uniform(0.75, 1) * np.minimum(1, (len(t) - np.arange(len(t))) / 200)


def save(name, sound, peak):
    sound = sound / np.abs(sound).max() * peak
    with wave.open(f"{sys.argv[1]}/{name}.wav", "wb") as f:
        f.setnchannels(2), f.setsampwidth(2), f.setframerate(SR)
        f.writeframes((sound * 32767).astype("<i2").tobytes())


typing = np.zeros((int((STEP * STEPS + 0.1) * SR), 2))
for i in range(STEPS):
    hit, at, pan = key(), int(i * STEP * SR), rng.uniform(-0.25, 0.25)
    typing[at:at + len(hit)] += np.stack([hit * (1 - pan), hit * (1 + pan)], 1)
save("typing", typing, 0.8)

# D major, like the music: quick rising bells with a breath of air under them.
t = clock(1.4)
shimmer = np.zeros((len(t), 2))
for i, midi in enumerate((86, 90, 93, 98, 102)):
    at = int(i * 0.06 * SR)
    n, hz = t[:len(t) - at], 440 * 2 ** ((midi - 69) / 12)
    bell = (np.sin(2 * np.pi * hz * n) + 0.3 * np.sin(2 * np.pi * hz * 2.76 * n) * np.exp(-n * 9)) * np.exp(-n * 4.5) * np.minimum(1, n / 0.004)
    pan = (i - 2) * 0.2
    shimmer[at:] += np.stack([bell * (1 - pan), bell * (1 + pan)], 1)
air = np.diff(rng.normal(size=(len(t) + 1, 2)), axis=0) * (np.minimum(1, t / 0.25) * np.exp(-t * 5))[:, None]
fade = np.minimum(1, (t[-1] - t) / 0.2)[:, None]
save("name", (shimmer + 0.25 * air) * fade, 0.7)
