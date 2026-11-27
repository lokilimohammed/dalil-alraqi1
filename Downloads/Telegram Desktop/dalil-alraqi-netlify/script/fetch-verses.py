import json, urllib.request, time
sets = json.load(open('client/src/data/verse-sets.json'))
surahs = set()
for s in sets.values():
    for r in s['refs']:
        surahs.add(int(r.split(':')[0]))
cache = {}
for n in sorted(surahs):
    for attempt in range(3):
        try:
            d = json.load(urllib.request.urlopen(f'https://api.alquran.cloud/v1/surah/{n}/quran-uthmani', timeout=30))['data']
            break
        except Exception as e:
            print('retry', n, e); time.sleep(2)
    cache[n] = d
    print(n, d['name'], len(d['ayahs']))
BASM = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ'
out = {}
for key, s in sets.items():
    blocks = []
    for r in s['refs']:
        sn, rng = r.split(':'); sn = int(sn)
        a, b = (rng.split('-') + [rng])[:2]; a, b = int(a), int(b)
        d = cache[sn]
        ayahs = []
        for ay in d['ayahs'][a-1:b]:
            t = ay['text'].replace('\ufeff','')
            if sn not in (1, 9) and ay['numberInSurah'] == 1 and t.startswith('بِسْمِ'):
                parts = t.split(' ')
                t = ' '.join(parts[4:]).strip()
            ayahs.append({'n': ay['numberInSurah'], 't': t})
        name = d['name'].replace('سُورَةُ ', '').strip()
        blocks.append({'ref': r, 'surah': sn, 'surahName': name, 'from': a, 'to': b, 'ayahs': ayahs})
    out[key] = {'title': s['title'], 'blocks': blocks}
json.dump(out, open('client/src/data/verses.json', 'w'), ensure_ascii=False, indent=0)
print('ok')
