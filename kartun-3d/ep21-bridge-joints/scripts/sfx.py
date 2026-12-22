import numpy as np, wave, re

SR = 44100
D = 75.3
out = np.zeros(int(SR * D))
rng = np.random.default_rng(2)

def put(sig, t, g=1.0):
    i = int(t * SR)
    if i < 0 or i >= len(out): return
    n = min(len(sig), len(out) - i)
    out[i:i+n] += sig[:n] * g

def env(n, a=0.01, r=0.2):
    e = np.ones(n); A = int(a * SR); R = int(r * SR)
    if A: e[:A] = np.linspace(0, 1, A)
    if R: e[-R:] *= np.linspace(1, 0, R)
    return e

def lp(x, k):
    y = np.zeros_like(x); s = 0
    for i in range(len(x)): s += k * (x[i] - s); y[i] = s
    return y

def whoosh(d=0.35):
    n = int(d * SR); x = rng.standard_normal(n); t = np.linspace(0, 1, n)
    y = lp(x, 0.05) * np.sin(np.pi * t) ** 2
    return y / max(1e-6, np.abs(y).max())

def pop():
    n = int(0.12 * SR); t = np.arange(n) / SR; f = 900 - 5000 * t
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 35)

def click():
    n = int(0.05 * SR); t = np.arange(n) / SR
    return (rng.standard_normal(n) * np.exp(-t * 200) + np.sin(2 * np.pi * 2500 * t) * np.exp(-t * 120)) * 0.7

def thud():
    n = int(0.55 * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * (60 + 45 * np.exp(-t * 14)) * t) * np.exp(-t * 7)
    s += lp(rng.standard_normal(n), 0.1) * np.exp(-t * 12) * 0.6
    return s / max(1e-6, np.abs(s).max())

def chime():
    n = int(1.6 * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for k, fr in enumerate([1047, 1319, 1568, 2093]):
        i = int(k * 0.08 * SR); tt = t[:n - i]
        s[i:] += np.sin(2 * np.pi * fr * tt) * np.exp(-tt * 3)
    return s / max(1e-6, np.abs(s).max())

def rise(d=0.9):
    n = int(d * SR); t = np.arange(n) / SR; f = 180 + 520 * t / d
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.35 + lp(rng.standard_normal(n), 0.1) * 0.65
    return s / max(1e-6, np.abs(s).max()) * env(n, 0.05, 0.25)

txt = open('web/data.js').read()
shots = re.findall(r"\{ t0: ([\d.]+), t1: [\d.]+, fov: \d+(, cut: true)?", txt)
for i, (t0, cut) in enumerate(shots):
    if i > 0: put(whoosh(0.3 if cut else 0.4), float(t0) - 0.12, 0.09 if cut else 0.13)
for t in re.findall(r"\{ t0: ([\d.]+), t1: [\d.]+, text", txt):
    put(pop(), float(t), 0.22)

put(rise(1.4), 6.2, 0.12)       # heatBuckle
put(whoosh(0.6), 9.1, 0.25)     # car launch!
put(click(), 18.4, 0.5)         # cutGap saw
put(thud(), 28.5, 0.55)         # blue car hits gap!
put(pop(), 28.8, 0.30)          # bumper drops
put(click(), 33.4, 0.45)        # jointInstall
put(rise(1.0), 41.3, 0.09)      # summer expansion
put(whoosh(0.8), 48.7, 0.12)    # winter wind
put(thud(), 58.65, 0.32)        # ba-
put(thud(), 58.85, 0.42)        # dump!
put(chime(), 63.3, 0.28)        # congrats

out = np.tanh(out * 1.2) * 0.9
w = wave.open('sfx.wav', 'w')
w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((out * 32767).astype(np.int16).tobytes())
w.close()
print('ok')
