import numpy as np, wave, re
SR=44100; D=70.6; out=np.zeros(int(SR*D))
rng=np.random.default_rng(1)
def put(sig,t,g=1.0):
    i=int(t*SR); n=min(len(sig),len(out)-i); out[i:i+n]+=sig[:n]*g
def env(n,a=0.01,r=0.2):
    e=np.ones(n); A=int(a*SR); R=int(r*SR)
    if A: e[:A]=np.linspace(0,1,A)
    if R: e[-R:]*=np.linspace(1,0,R)
    return e
def lp(x,k):  # one-pole lowpass
    y=np.zeros_like(x); a=k; s=0
    for i in range(len(x)): s+=a*(x[i]-s); y[i]=s
    return y
def whoosh(d=0.35):
    n=int(d*SR); x=rng.standard_normal(n); t=np.linspace(0,1,n)
    y=lp(x,0.05)*np.sin(np.pi*t)**2; return y/np.abs(y).max()
def pop():
    n=int(0.12*SR); t=np.arange(n)/SR; f=900-5000*t
    return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*35)
def thud():
    n=int(0.7*SR); t=np.arange(n)/SR
    s=np.sin(2*np.pi*(55+40*np.exp(-t*12))*t)*np.exp(-t*6)
    s+=lp(rng.standard_normal(n),0.08)*np.exp(-t*10)*0.6; return s/np.abs(s).max()
def click():
    n=int(0.05*SR); t=np.arange(n)/SR; return (rng.standard_normal(n)*np.exp(-t*200)+np.sin(2*np.pi*2500*t)*np.exp(-t*120))*0.7
def drip():
    n=int(0.15*SR); t=np.arange(n)/SR; f=600+1800*t*6
    return np.sin(2*np.pi*np.cumsum(np.minimum(f,1800))/SR)*np.exp(-t*30)
def water(d):
    n=int(d*SR); x=lp(rng.standard_normal(n),0.25)-lp(rng.standard_normal(n),0.02); return x/np.abs(x).max()*env(n,0.2,0.4)
def hum(d):
    n=int(d*SR); t=np.arange(n)/SR; s=np.sin(2*np.pi*100*t)+0.5*np.sin(2*np.pi*200*t)+0.3*rng.standard_normal(n)*0.3
    return s/np.abs(s).max()*env(n,0.1,0.15)
def powerdown():
    n=int(0.9*SR); t=np.arange(n)/SR; f=400*np.exp(-t*3)
    return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*2)*env(n,0.01,0.2)
def chime():
    n=int(1.6*SR); t=np.arange(n)/SR; s=np.zeros(n)
    for k,fr in enumerate([1047,1319,1568,2093]):
        i=int(k*0.08*SR); tt=t[:n-i]; s[i:]+=np.sin(2*np.pi*fr*tt)*np.exp(-tt*3)
    return s/np.abs(s).max()
def thunk():
    n=int(0.18*SR); t=np.arange(n)/SR; return (lp(rng.standard_normal(n),0.15)*np.exp(-t*25)+np.sin(2*np.pi*120*t)*np.exp(-t*20))*0.8
def rise(d=0.9):
    n=int(d*SR); t=np.arange(n)/SR; f=200+500*t/d; s=np.sin(2*np.pi*np.cumsum(f)/SR)*0.3+lp(rng.standard_normal(n),0.1)*0.7
    return s/np.abs(s).max()*env(n,0.05,0.3)
txt=open('web/data.js').read()
shots=re.findall(r"\{ t0: ([\d.]+), t1: [\d.]+, fov: \d+(, cut: true)?",txt)
for i,(t0,cut) in enumerate(shots):
    if i>0: put(whoosh(0.3 if cut else 0.4), float(t0)-0.12, 0.09 if cut else 0.13)
for t in re.findall(r"\{ t0: ([\d.]+), t1: [\d.]+, text",txt): put(pop(),float(t),0.2)
put(click(),2.4,0.4); put(click(),12.2,0.3); put(click(),56.7,0.4); put(click(),45.3,0.5)
for k in range(5): put(drip(),3.0+0.35*k+0.15,0.18)
put(water(2.5),12.3,0.10); put(water(12.8),57.6,0.10); put(water(1.3),41.0,0.12)
put(rise(2.3),8.3,0.08); put(thud(),17.78,0.55)
for i in range(4): put(thunk(),18.9+i*0.12,0.3)
for i in range(4): put(click(),20.2+i*0.1,0.25)
put(water(0.9),21.3,0.10)
for i in range(4): put(rise(0.8),24.9+i*0.2,0.05)
for i in range(3): put(thunk(),27.9+i*0.28,0.25)
put(pop(),28.75,0.15); put(whoosh(1.3),28.9,0.08)
put(rise(1.5),30.9,0.08); put(thunk(),32.4,0.3)
put(pop(),36.0,0.2); put(hum(5.5),39.8,0.06); put(pop(),43.0,0.2)
put(powerdown(),54.4,0.28); put(chime(),59.9,0.25)
out=np.tanh(out*1.2)*0.9
w=wave.open('sfx.wav','w'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out*32767).astype(np.int16).tobytes()); w.close()
print('ok')
