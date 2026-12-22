import numpy as np, wave, re

SR = 44100
D = 76.5
out = np.zeros(int(SR * D))
rng = np.random.default_rng(3)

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

def honk():
    n = int(0.28 * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * 440 * t) + 0.7 * np.sin(2 * np.pi * 554 * t)
    return s / max(1e-6, np.abs(s).max()) * env(n, 0.01, 0.05)

def chime():
    n = int(1.6 * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for k, fr in enumerate([1047, 1319, 1568, 2093]):
        i = int(k * 0.08 * SR); tt = t[:n - i]
        s[i:] += np.sin(2 * np.pi * fr * tt) * np.exp(-tt * 3)
    return s / max(1e-6, np.abs(s).max())

def rise(d=1.0):
    n = int(d * SR); t = np.arange(n) / SR; f = 180 + 480 * t / d
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.35 + lp(rng.standard_normal(n), 0.1) * 0.65
    return s / max(1e-6, np.abs(s).max()) * env(n, 0.05, 0.25)

txt = open('web/data.js').read()
shots = re.findall(r"\{ t0: ([\d.]+), t1: [\d.]+, fov: \d+(, cut: true)?", txt)
for i, (t0, cut) in enumerate(shots):
    if i > 0: put(whoosh(0.3 if cut else 0.4), float(t0) - 0.12, 0.09 if cut else 0.13)
for t in re.findall(r"\{ t0: ([\d.]+), t1: [\d.]+, text", txt):
    put(pop(), float(t), 0.22)

put(honk(), 11.2, 0.22)        # pigeon brake tap!
put(rise(1.4), 17.5, 0.10)     # chain reaction slowdown
put(honk(), 27.2, 0.18)        # dead stop!
put(whoosh(0.7), 41.2, 0.18)   # pigeon flies away
put(chime(), 61.5, 0.22)       # smooth green flow
put(chime(), 64.6, 0.28)       # congrats!

out = np.tanh(out * 1.2) * 0.9
w = wave.open('sfx.wav', 'w')
w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((out * 32767).astype(np.int16).tobytes())
w.close()
print('ok')
