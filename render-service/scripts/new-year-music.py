"""Composes public/new-year/celebration.mp3, the New Year video's music.

An original 128 BPM dance track made only from calculated sounds (no samples),
so there is nothing to license. It builds for DROP seconds, then drops; the
template lines the drop up with the explosion (NewYear2027.tsx, MUSIC_DROP).

    pip install numpy && python new-year-music.py out.wav
    ffmpeg -i out.wav -b:a 192k ../public/new-year/celebration.mp3
"""
import sys
import wave

import numpy as np

SR = 44100
BEAT = 60 / 128
BAR = 4 * BEAT
STEP = BEAT / 4
DROP = 4 * BAR  # 7.5 s
LENGTH = DROP + 8 * BAR
N = int(LENGTH * SR)
rng = np.random.default_rng(2027)
hz = lambda midi: 440 * 2 ** ((midi - 69) / 12)

# Each bar's chord (MIDI notes) and bass root, in D major.
D, A, Bm, G = ((62, 66, 69, 74), 38), ((61, 64, 69, 73), 33), ((62, 66, 71, 74), 35), ((62, 67, 71, 74), 31)
CHORDS = [G, A, Bm, A] + [D, A, Bm, G] * 2
STABS = (0, 3, 6, 8, 11, 14)  # sixteenths
TUNE = [
    {0: 78, 3: 81, 6: 78, 8: 76, 11: 74, 14: 76},
    {0: 76, 3: 81, 6: 76, 8: 73, 11: 76, 14: 69},
    {0: 78, 3: 83, 6: 81, 8: 78, 11: 76, 14: 74},
    {0: 79, 3: 78, 6: 76, 8: 74, 11: 76, 13: 78, 14: 81},
]

drums, music, bass = (np.zeros((N, 2)) for _ in range(3))


def add(track, at, sound, gain=1.0, pan=0.0):
    i = int(round(at * SR))
    if sound.ndim == 1:
        sound = np.stack([sound * min(1, 1 - pan), sound * min(1, 1 + pan)], 1)
    n = min(len(sound), N - i)
    if n > 0:
        track[i:i + n] += sound[:n] * gain


def clock(seconds):
    return np.arange(int(seconds * SR)) / SR


def noise(seconds, low, high):
    n = int(seconds * SR)
    spectrum = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    spectrum[(f < low) | (f > high)] = 0
    out = np.fft.irfft(spectrum, n)
    return out / np.abs(out).max()


def saw(midi, seconds, cutoff, voices=5, spread=0.11, attack=0.004, release=0.05):
    """Detuned saws from summed harmonics; `cutoff` (Hz, may change over time) darkens them."""
    t = clock(seconds)
    cutoff = np.broadcast_to(cutoff, t.shape)
    out = np.zeros((len(t), 2))
    for v in range(voices):
        offset = 0 if voices == 1 else 2 * v / (voices - 1) - 1
        f, phase = hz(midi + offset * spread), rng.uniform(0, 2 * np.pi)
        wave_ = np.zeros(len(t))
        for h in range(1, int(min(40, 13000 / f)) + 1):
            wave_ += np.sin(2 * np.pi * f * h * t + phase * h) / h / (1 + (f * h / cutoff) ** 4)
        out += np.stack([wave_ * (1 - 0.6 * offset), wave_ * (1 + 0.6 * offset)], 1)
    envelope = np.minimum(1, t / attack) * np.minimum(1, (seconds - t) / release)
    return out / voices * envelope[:, None]


t = clock(0.42)
KICK = np.sin(2 * np.pi * (47 * t + 130 * (1 - np.exp(-32 * t)) / 32)) * np.exp(-7 * t) + 0.25 * np.exp(-400 * t) * rng.standard_normal(len(t))
KICK *= np.minimum(1, (0.42 - t) / 0.03)
CLAP = noise(0.3, 900, 9000) * sum(np.where(clock(0.3) >= d, np.exp(-(k) * np.maximum(0, clock(0.3) - d)), 0) for d, k in ((0, 160), (0.011, 160), (0.023, 22))) / 1.5
SNARE = noise(0.16, 500, 9000) * np.exp(-26 * clock(0.16)) + 0.5 * np.sin(2 * np.pi * 200 * clock(0.16)) * np.exp(-30 * clock(0.16))
HAT = noise(0.06, 7000, 16000) * np.exp(-75 * clock(0.06))
OPEN_HAT = noise(0.2, 6500, 16000) * np.exp(-17 * clock(0.2))
CRASH = noise(2.6, 2500, 16000) * np.exp(-1.9 * clock(2.6))

for bar, (chord, root) in enumerate(CHORDS):
    start = bar * BAR
    dropped = bar >= 4
    for step in range(16):
        at = start + step * STEP
        progress = (bar * 16 + step) / 64  # through the build
        if dropped:
            if step % 4 == 0:
                add(drums, at, KICK, 0.8)
            if step % 8 == 4:
                add(drums, at, CLAP, 0.75)
            add(drums, at, OPEN_HAT if step % 4 == 2 else HAT, 0.3 if step % 4 == 2 else 0.13, 0.25 if step % 2 else -0.15)
            if step % 4:  # the bass bounces between the kicks
                add(bass, at, saw(root + (12 if step % 4 == 3 else 0), STEP * 0.95, 700, voices=1), 0.4)
        else:
            if step % 4 == 0 and bar < 3:
                add(drums, at, KICK, 0.6)
            every = (4, 4, 2, 1)[bar]  # the roll speeds up into the drop
            if step % every == 0 and not (bar == 3 and step >= 14):
                add(drums, at, SNARE, 0.12 + 0.42 * progress)
            if bar < 3 or step < 14:
                note = chord[(step * 3) % 4] + (12 if step % 3 == 0 else 0)
                add(music, at, saw(note, STEP * 1.5, 500 + 7000 * progress ** 2, voices=3), 0.2 + 0.16 * progress, 0.5 if step % 2 else -0.5)
    if dropped:
        for i, step in enumerate(STABS):
            length = ((STABS + (16,))[i + 1] - step) * STEP * 0.88
            cutoff = 1500 + 6500 * np.exp(-6 * clock(length))
            for note in chord:
                add(music, start + step * STEP, saw(note, length, cutoff), 0.2)
        for step, note in TUNE[bar % 4].items():
            tone = saw(note, STEP * 2.6, 2500 + 7000 * np.exp(-9 * clock(STEP * 2.6)), voices=3, spread=0.07, release=0.12)
            add(music, start + step * STEP, tone, 0.42)
            if bar >= 8:  # an octave higher the second time round
                add(music, start + step * STEP, saw(note + 12, STEP * 2.6, 6000, voices=3, release=0.12), 0.16)
        if bar in (4, 8):
            add(drums, start, CRASH, 0.5)
    else:
        length = BAR if bar < 3 else BAR * 14 / 16
        ramp = 300 + 5200 * ((bar + clock(length) / BAR) / 4) ** 2
        for note in chord:
            add(music, start, saw(note, length, ramp, attack=0.03), 0.09 + 0.02 * bar)

# A rush of air and a rising tone into the drop, with a breath of silence before it.
rise = DROP - 2 * STEP
r = clock(rise)
add(music, 0, noise(rise, 1500, 12000) * (r / rise) ** 3, 0.3)
add(music, 0, np.sin(2 * np.pi * (220 * r + 660 * r ** 3 / (3 * rise ** 2))) * (r / rise) ** 3, 0.1)

# Everything but the drums ducks under each kick after the drop.
now = np.arange(N) / SR
duck = np.where(now >= DROP, 1 - 0.72 * np.exp(-9 * ((now - DROP) % BEAT)), 1.0)[:, None]
music *= duck
bass *= duck

# Hall echo on the melody instruments.
tail = clock(1.6)
size = 2 ** int(np.ceil(np.log2(N + len(tail))))
for ch in range(2):
    impulse = rng.standard_normal(len(tail)) * np.exp(-4.2 * tail)
    impulse /= np.sqrt((impulse ** 2).sum())
    wet = np.fft.irfft(np.fft.rfft(music[:, ch], size) * np.fft.rfft(impulse, size), size)[:N]
    music[:, ch] += 0.2 * wet

mix = 0.85 * drums + 0.9 * music + 0.75 * bass
# Phones can't play deep bass, so lift what they can: +9 dB from about 2 kHz up.
f = np.fft.rfftfreq(N, 1 / SR)
lift = 1 + 1.8 / (1 + (2000 / np.maximum(f, 1)) ** 2)
mix = np.fft.irfft(np.fft.rfft(mix, axis=0) * lift[:, None], N, axis=0)
mix = np.tanh(mix * 1.5 / np.abs(mix).max())  # rounds off only the highest peaks
mix *= 0.89 / np.abs(mix).max()
mix *= np.minimum(1, (LENGTH - now) / 0.4)[:, None]
with wave.open(sys.argv[1], "wb") as f:
    f.setnchannels(2)
    f.setsampwidth(2)
    f.setframerate(SR)
    f.writeframes((mix * 32767).astype("<i2").tobytes())
