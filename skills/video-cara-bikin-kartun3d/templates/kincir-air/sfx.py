import numpy as np, wave, re
SR=44100; D=72.8; out=np.zeros(int(SR*D))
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
put(water(72.0),0.0,0.035)                      # gemericik sungai
put(pop(),7.2,0.2); put(drip(),8.0,0.25)        # air lompat
put(thud(),9.6,0.45); put(thud(),10.1,0.45); put(water(0.8),9.6,0.12); put(water(0.8),10.1,0.12)
put(thunk(),12.6,0.3)
put(pop(),19.8,0.15)
for k in range(16): put(click(),19.9+k*0.065,0.12)
put(rise(1.0),21.0,0.06); put(rise(1.0),23.4,0.08); put(thunk(),24.4,0.35)
for k in range(16): put(thunk(),27.6+k*0.12,0.12)
put(rise(1.4),32.6,0.06)
for k in range(16): put(pop(),38.8+k*0.13,0.06)
put(water(26.0),41.0,0.07)                       # tuangan air dari tabung
put(thunk(),49.6,0.25); put(rise(1.6),50.4,0.05)
put(water(8.0),52.8,0.06)
put(chime(),62.5,0.25)
out=np.tanh(out*1.2)*0.9
w=wave.open('sfx.wav','w'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out*32767).astype(np.int16).tobytes()); w.close()
print('ok')
