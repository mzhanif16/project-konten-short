import numpy as np, wave, re

SR = 44100
D = 82.1
out = np.zeros(int(SR * D))
rng = np.random.default_rng(1)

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

def water(d):
    n = int(d * SR)
    x = lp(rng.standard_normal(n), 0.25) - lp(rng.standard_normal(n), 0.02)
    return x / max(1e-6, np.abs(x).max()) * env(n, 0.2, 0.4)

def powerdown():
    n = int(0.9 * SR); t = np.arange(n) / SR; f = 400 * np.exp(-t * 3)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2) * env(n, 0.01, 0.2)

def chime():
    n = int(1.6 * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for k, fr in enumerate([1047, 1319, 1568, 2093]):
        i = int(k * 0.08 * SR); tt = t[:n - i]
        s[i:] += np.sin(2 * np.pi * fr * tt) * np.exp(-tt * 3)
    return s / max(1e-6, np.abs(s).max())

def thunk():
    n = int(0.18 * SR); t = np.arange(n) / SR
    return (lp(rng.standard_normal(n), 0.15) * np.exp(-t * 25) + np.sin(2 * np.pi * 120 * t) * np.exp(-t * 20)) * 0.8

def rise(d=0.9):
    n = int(d * SR); t = np.arange(n) / SR; f = 200 + 500 * t / d
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.3 + lp(rng.standard_normal(n), 0.1) * 0.7
    return s / max(1e-6, np.abs(s).max()) * env(n, 0.05, 0.3)

txt = open('web/data.js').read()
shots = re.findall(r"\{ t0: ([\d.]+), t1: [\d.]+, fov: \d+(, cut: true)?", txt)
for i, (t0, cut) in enumerate(shots):
    if i > 0: put(whoosh(0.3 if cut else 0.4), float(t0) - 0.12, 0.09 if cut else 0.13)
for t in re.findall(r"\{ t0: ([\d.]+), t1: [\d.]+, text", txt):
    put(pop(), float(t), 0.22)

put(pop(), 1.4, 0.25)        # sinkPop
put(rise(1.0), 3.3, 0.08)    # straightPipe
put(rise(1.6), 6.4, 0.10)    # gasStart
put(click(), 16.4, 0.45)     # cutPipe snip
put(thunk(), 17.3, 0.30)     # bendPipe
put(pop(), 19.0, 0.20)       # measure5cm
put(click(), 29.6, 0.45)     # tapOn
put(water(5.5), 29.8, 0.12)  # fillCurve
put(water(3.5), 39.2, 0.18)  # dump20L
put(powerdown(), 42.3, 0.28) # siphonDry
put(rise(1.2), 47.3, 0.09)   # ventPipe
put(water(2.5), 50.5, 0.11)  # pressureBalance
put(chime(), 64.1, 0.22)     # gasBlocked 100%
put(chime(), 68.9, 0.28)     # congrats

out = np.tanh(out * 1.2) * 0.9
w = wave.open('sfx.wav', 'w')
w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((out * 32767).astype(np.int16).tobytes())
w.close()
print('ok')
