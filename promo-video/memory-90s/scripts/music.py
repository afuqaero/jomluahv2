"""Soft ambient bed for the JomLuah memory promo (original, generated in code).

Usage: python3 music.py out.wav [seconds]
D major, 84 bpm, progression I - V - vi - IV. A warm pad throughout, a soft
bell arpeggio that enters when the memory section starts (20.5 s), and a
lighter lift for the closing card.
"""
import sys
import wave

import numpy as np

SR = 48000
OUT = sys.argv[1] if len(sys.argv) > 1 else "music.wav"
DUR = float(sys.argv[2]) if len(sys.argv) > 2 else 90.0
BPM = 84
BEAT = 60 / BPM
BAR = BEAT * 4
MEMORY_START = 20.5
CTA_START = 82.2

rng = np.random.default_rng(7)
n = int(SR * DUR)
t = np.arange(n) / SR


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


# D, A, Bm, G (voicings around middle C)
CHORDS = [
    [50, 57, 62, 66, 69],
    [45, 57, 61, 64, 69],
    [47, 54, 59, 62, 66],
    [43, 55, 59, 62, 67],
]

pad = np.zeros(n)
bells = np.zeros(n)
bass = np.zeros(n)

bar_count = int(np.ceil(DUR / BAR)) + 1
for b in range(bar_count):
    start = b * BAR
    chord = CHORDS[b % 4]
    s0 = int(start * SR)
    length = int((BAR + 1.2) * SR)  # overlap for smooth changes
    s1 = min(n, s0 + length)
    if s0 >= n:
        break
    tt = np.arange(s1 - s0) / SR
    env = np.minimum(1, tt / 1.1) * np.minimum(1, np.maximum(0, (BAR + 1.2 - tt) / 1.2))
    for m in chord[1:]:
        f = midi(m)
        for det in (-0.12, 0.0, 0.11):
            ph = rng.uniform(0, 2 * np.pi)
            pad[s0:s1] += env * (np.sin(2 * np.pi * f * (1 + det / 100) * tt + ph)
                                 + 0.18 * np.sin(2 * np.pi * 2 * f * tt + ph)) / 3
    fb = midi(chord[0])
    bass[s0:s1] += env * (np.sin(2 * np.pi * fb * tt) + 0.25 * np.sin(2 * np.pi * 2 * fb * tt))

    # bell arpeggio in eighths after the memory section starts
    arp = [chord[2] + 12, chord[3] + 12, chord[4] + 12, chord[3] + 12]
    for k in range(8):
        on = start + k * BEAT / 2
        if on < MEMORY_START or on > DUR - 3:
            continue
        a0 = int(on * SR)
        a1 = min(n, a0 + int(1.6 * SR))
        ta = np.arange(a1 - a0) / SR
        f = midi(arp[k % 4])
        vel = 0.55 + 0.25 * (k % 2 == 0)
        if on >= CTA_START:
            vel *= 1.25
        bells[a0:a1] += vel * np.exp(-ta * 3.2) * np.minimum(1, ta / 0.006) * (
            np.sin(2 * np.pi * f * ta) + 0.3 * np.sin(2 * np.pi * 2 * f * ta) * np.exp(-ta * 6))


def smooth(x, a):
    y = np.empty_like(x)
    acc = 0.0
    for i in range(0, len(x), 1):
        acc += a * (x[i] - acc)
        y[i] = acc
    return y


# one-pole lowpass on the pad (vectorised in blocks via lfilter-free trick)
def lowpass(x, cutoff):
    from math import exp, pi
    a = 1 - exp(-2 * pi * cutoff / SR)
    try:
        from scipy.signal import lfilter
        return lfilter([a], [1, a - 1], x)
    except Exception:  # pragma: no cover
        return smooth(x, a)


pad = lowpass(pad, 2200)
mix = 0.30 * pad / np.max(np.abs(pad)) + 0.16 * bass / np.max(np.abs(bass)) + 0.20 * bells / max(1e-9, np.max(np.abs(bells)))

# simple stereo: bells slightly wide via short delay, pad centred
delay = int(0.011 * SR)
left = mix.copy()
right = mix.copy()
right[delay:] = 0.30 * pad[:-delay] / np.max(np.abs(pad)) + 0.16 * bass[:-delay] / np.max(np.abs(bass)) + 0.20 * bells[:-delay] / max(1e-9, np.max(np.abs(bells)))

# soft reverb-ish tail: a few decaying echoes
for d, g in ((0.083, 0.22), (0.137, 0.16), (0.211, 0.11)):
    k = int(d * SR)
    left[k:] += g * left[:-k]
    right[k:] += g * right[:-k]

fade = np.minimum(1, t / 2.0) * np.minimum(1, np.maximum(0, (DUR - t) / 3.0))
stereo = np.stack([left * fade, right * fade], axis=1)
stereo /= np.max(np.abs(stereo)) / 0.85

with wave.open(OUT, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((stereo * 32767).astype("<i2").tobytes())
print(f"wrote {OUT} ({DUR:.1f}s)")
