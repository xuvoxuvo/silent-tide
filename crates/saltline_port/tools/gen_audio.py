"""Generate the small procedural WAV set used by the Bevy port.

All sounds are synthesized from noise/sine primitives, mirroring the reference's
"no external assets" constraint. Run from the workspace root:

    python crates/saltline_port/tools/gen_audio.py
"""

import math
import os
import random
import struct
import wave

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "audio")


def write(name, samples, peak=0.8):
    os.makedirs(OUT, exist_ok=True)
    top = max(1e-6, max(abs(s) for s in samples))
    scale = peak / top
    data = b"".join(struct.pack("<h", int(max(-1.0, min(1.0, s * scale)) * 32767)) for s in samples)
    with wave.open(os.path.join(OUT, name), "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(SR)
        f.writeframes(data)


def rain(seconds=8.0):
    random.seed(7)
    n = int(SR * seconds)
    out = []
    lp = 0.0
    for i in range(n):
        white = random.uniform(-1.0, 1.0)
        lp += 0.12 * (white - lp)
        # slow gusts
        gust = 0.65 + 0.25 * math.sin(2 * math.pi * 0.07 * i / SR) + 0.1 * math.sin(2 * math.pi * 0.19 * i / SR)
        out.append(lp * gust)
    return out


def shot():
    random.seed(3)
    n = int(SR * 0.5)
    out = []
    for i in range(n):
        t = i / SR
        noise = random.uniform(-1.0, 1.0) * math.exp(-t * 26)
        thump = math.sin(2 * math.pi * 68 * t) * math.exp(-t * 11) * 0.9
        crack = math.sin(2 * math.pi * 1900 * t) * math.exp(-t * 90) * 0.5
        out.append(noise * 0.8 + thump + crack)
    return out


def reload():
    random.seed(5)
    n = int(SR * 0.35)
    out = [0.0] * n
    for start, length, gain in [(0.0, 0.05, 0.9), (0.13, 0.06, 0.7), (0.26, 0.04, 0.5)]:
        i0 = int(start * SR)
        ln = int(length * SR)
        for k in range(ln):
            if i0 + k >= n:
                break
            t = k / SR
            out[i0 + k] += random.uniform(-1, 1) * math.exp(-t * 70) * gain
            out[i0 + k] += math.sin(2 * math.pi * 320 * t) * math.exp(-t * 45) * gain * 0.5
    return out


def hit():
    n = int(SR * 0.2)
    out = []
    for i in range(n):
        t = i / SR
        out.append(
            math.sin(2 * math.pi * 760 * t) * math.exp(-t * 40) * 0.6
            + math.sin(2 * math.pi * 1140 * t) * math.exp(-t * 55) * 0.4
        )
    return out


def ui():
    n = int(SR * 0.12)
    out = []
    for i in range(n):
        t = i / SR
        out.append(math.sin(2 * math.pi * 620 * t) * math.exp(-t * 28))
    return out


if __name__ == "__main__":
    write("rain.wav", rain(), 0.5)
    write("shot.wav", shot(), 0.9)
    write("reload.wav", reload(), 0.7)
    write("hit.wav", hit(), 0.6)
    write("ui.wav", ui(), 0.5)
    print("wrote", OUT)
