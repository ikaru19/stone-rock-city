"""Repairs after the test drives (docs/peta-besar/kenal/uji-1.md, uji-2.md), on top of what buat.py writes. Run it after buat.py; running it twice changes nothing.
Trees do not belong in here: what stands along which part of a road comes from the notes, by way of isi.txt. A road without trees in Batu has none here either.
   python3 scripts/peta/asli/pinggir/tambal.py"""
import json, os
f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../docs/peta-besar/patokan/pinggir.json'); d = json.load(open(f)); J = d['jalan']; U = 'uji-1'
for r in J.values(): r['ruas'] = [q for q in r['ruas'] if q.get('dariRuas') != U]
# the zinc fence and the posters closed the view from the twin road to the rocket of the museum
J['gani-bawah']['ruas'] = [q for q in J['gani-bawah']['ruas'] if not (q['k'] == 'pagar' and q['dari'] == 260) and q['k'] != 'poster']
# ... and the high wall of the school stood right across the front of the museum: it begins behind it
for q in J['gani-atas']['ruas']:
    if q['k'] == 'pagar' and q['dari'] == 22: q['dari'] = 156
def tambah(jalan, k, sisi, dari, sampai, o, **lain): J[jalan]['ruas'].append({'k': k, 'sisi': sisi, 'dari': dari, 'sampai': sampai, **lain, 'o': o, 'dariRuas': U})
tambah('oro-oro-ombo', 'ladang', 'kiri', 2150, 2268, {'isi': 'jagung'}, d=34); tambah('oro-oro-ombo', 'ladang', 'kiri', 1130, 1262, {'isi': 'jagung'}, d=40)
# Lorong Wit: the first thing a visitor remembers. Old trees that lean over the asphalt from both sides
for q in J['soekarno']['ruas']:
    if q['k'] == 'pohon' and q['dari'] in (4161, 4562, 4911): q['o'] = {'jenis': 'kaki-putih', 'jarak': 9 if q['dari'] < 4911 else 10, 'miring': .24, 'besar': 1.35}
tambah('pujon', 'lapak-jagung', 'kiri', 330, 430, {'jarak': 12}); tambah('pujon', 'lapak-jagung', 'kanan', 560, 640, {'jarak': 12})   # roasted corn at the damp pass
for a, b, e in ((980, 1060, 'kanan'), (2100, 2250, 'dua'), (2900, 3120, 'kiri'), (3220, 3420, 'dua'), (3700, 3900, 'dua')): tambah('soekarno', 'umbul', e, a, b, {})   # the souvenir road flutters
json.dump(d, open(f, 'w'), ensure_ascii=False, indent=1)
