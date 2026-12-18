"""words_raw.json -> words.json (ejaan dibetulkan) + captions.json (1-2 kata per tampilan).
Pakai: python3 captions.py words_raw.json fix.json
fix.json = {"salah":"benar", ...}  (opsional; "corbeton.":"cor|beton." untuk memecah 1 kata jadi 2)"""
import json, re, sys
w = json.load(open(sys.argv[1]))
fix = json.load(open(sys.argv[2])) if len(sys.argv) > 2 else {}
out = []
for x in w:
    t = fix.get(x['w'], fix.get(x['w'].lower(), x['w']))
    if '|' in t:
        a, b = t.split('|'); m = (x['s'] + x['e']) / 2
        out += [dict(w=a, s=x['s'], e=m), dict(w=b, s=m, e=x['e'])]
    else:
        out.append(dict(w=t, s=x['s'], e=x['e']))
json.dump(out, open('words.json', 'w'), ensure_ascii=False)
caps, cur = [], []
def flush():
    global cur
    if cur:
        caps.append(dict(t=' '.join(re.sub(r'[.,]$', '', x['w']) for x in cur), s=cur[0]['s'], e=cur[-1]['e'])); cur = []
for x in out:
    cur.append(x)
    if re.search(r'[.,!?]$', x['w']) or len(cur) == 2 or (len(cur) == 1 and len(x['w']) > 9): flush()
flush()
for i, c in enumerate(caps):
    nxt = caps[i + 1]['s'] if i + 1 < len(caps) else c['e'] + 0.5
    c['e'] = round(nxt if nxt - c['e'] <= 0.35 else c['e'] + 0.35, 3)
for c in caps: c['t'] = c['t'].replace(' -', '-')  # gabungkan kata ulang (jari -jari -> jari-jari)
json.dump(caps, open('captions.json', 'w'), ensure_ascii=False)
print(' | '.join(f"{x['w']}@{x['s']:.1f}" for x in out))
