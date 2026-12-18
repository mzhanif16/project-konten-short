import sys, wave, json, numpy as np
from faster_whisper import WhisperModel
w=wave.open(sys.argv[2]); a=np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(np.float32)/32768
m=WhisperModel(sys.argv[1],device='cpu',compute_type='int8')
segs,_=m.transcribe(a,language='id',beam_size=5,word_timestamps=True)
out=[]
for s in segs:
    print(f"[{s.start:5.2f}-{s.end:5.2f}] {s.text.strip()}")
    for x in s.words: out.append(dict(w=x.word.strip(),s=round(x.start,3),e=round(x.end,3)))
json.dump(out,open(sys.argv[3],'w'),ensure_ascii=False)
