"""Repairs after the first test drive (docs/peta-besar/kenal/uji-1.md), on top of what buat.py writes. Run it after buat.py; running it twice changes nothing.
   python3 scripts/peta/asli/pinggir/tambal.py"""
import json, os
f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../docs/peta-besar/patokan/pinggir.json'); d = json.load(open(f)); J = d['jalan']; U = 'uji-1'
for r in J.values(): r['ruas'] = [q for q in r['ruas'] if q.get('dariRuas') != U]
# the zinc fence and the posters closed the view from the twin road to the rocket of the museum
J['gani-bawah']['ruas'] = [q for q in J['gani-bawah']['ruas'] if not (q['k'] == 'pagar' and q['dari'] == 260) and q['k'] != 'poster']
# ... and the high wall of the school stood right across the front of the museum: it begins behind it
for q in J['gani-atas']['ruas']:
    if q['k'] == 'pagar' and q['dari'] == 22: q['dari'] = 156
# two streets that everybody mixed up: Hasanuddin gets the wide rain trees of the villa district all along, Suropati loud bougainvillea on the side of the river-stone walls
for q in J['hasanudin']['ruas']:
    if q['k'] == 'pohon': q['o'] = {'jenis': 'trembesi', 'jarak': 14}
for q in J['suropati']['ruas']:
    if q['k'] == 'pohon' and q['sampai'] == 1333: q['sisi'] = 'kiri'
# one avenue of old trees with white feet, from the bank to the crossing of the four schools
for q in J['sudirman']['ruas']:
    if q['k'] == 'pohon' and q['dari'] in (759, 1059): q['o'] = {'jenis': 'kaki-putih', 'jarak': 10}
def tambah(jalan, k, sisi, dari, sampai, o, **lain): J[jalan]['ruas'].append({'k': k, 'sisi': sisi, 'dari': dari, 'sampai': sampai, **lain, 'o': o, 'dariRuas': U})
tambah('sudirman', 'pohon', 'dua', 1279, 1390, {'jenis': 'kaki-putih', 'jarak': 10}, trotoar=True)
tambah('junrejo', 'pohon', 'kiri', 620, 1249, {'jenis': 'kelapa', 'jarak': 19})
tambah('suropati', 'pohon', 'kanan', 0, 1333, {'jenis': 'bugenvil', 'jarak': 7}); tambah('suropati', 'tembok', 'kanan', 440, 620, {'jenis': 'kali', 'tinggi': 1.2}); tambah('suropati', 'tembok', 'kiri', 1030, 1210, {'jenis': 'kali', 'tinggi': 1.6})
tambah('oro-oro-ombo', 'ladang', 'kiri', 2150, 2268, {'isi': 'jagung'}, d=34); tambah('oro-oro-ombo', 'ladang', 'kiri', 1130, 1262, {'isi': 'jagung'}, d=40)
# Lorong Wit: the first thing a visitor remembers. Old trees that lean over the asphalt from both sides
for q in J['soekarno']['ruas']:
    if q['k'] == 'pohon' and q['dari'] in (4161, 4562, 4911): q['o'] = {'jenis': 'kaki-putih', 'jarak': 9 if q['dari'] < 4911 else 10, 'miring': .24, 'besar': 1.35}
# One face for each road (second blind test: whoever was wrong had taken a road for another one with the same trees). A kind of tree stands on one big road, or on two at most that lie far apart
def pohon(jalan, jenis, pilih=lambda q: True, **o):
    for q in J[jalan]['ruas']:
        if q['k'] == 'pohon' and q.get('dariRuas') != U and pilih(q): q['o'] = {'jenis': jenis, **o}
def tanpa(jalan, k): J[jalan]['ruas'] = [q for q in J[jalan]['ruas'] if q['k'] != k or q.get('dariRuas') == U]
pohon('oro-oro-ombo', 'palem', lambda q: q['o']['jenis'] in ('trembesi', 'peneduh', 'muda'), jarak=11)   # the parks: palms and old lamps from end to end
tambah('oro-oro-ombo', 'lampu', 'kiri', 1140, 1560, {'jenis': 'antik'}); tambah('oro-oro-ombo', 'lampu', 'kiri', 2300, 2630, {'jenis': 'antik'})
pohon('pujon', 'pakis', jarak=7); tambah('pujon', 'lapak-jagung', 'kiri', 330, 430, {'jarak': 12}); tambah('pujon', 'lapak-jagung', 'kanan', 560, 640, {'jarak': 12})   # the damp pass: tree ferns and roasted corn
tanpa('tlekung', 'pohon'); tambah('tlekung', 'pohon', 'dua', 40, 900, {'jenis': 'payung', 'jarak': 12})   # umbrella trees up to the waterfalls
tanpa('pattimura-atas', 'pohon'); tambah('pattimura-atas', 'lampu', 'dua', 5, 370, {'jenis': 'antik', 'jarak': 15}); tambah('pattimura-atas', 'umbul', 'dua', 60, 300, {})   # way into the town: lamps and banners, no trees
tanpa('punten', 'pohon'); tambah('punten', 'pohon', 'dua', 20, 690, {'jenis': 'araukaria', 'jarak': 17})   # Norfolk pines on the way to the old bathing place
pohon('giripurno', 'kelapa', lambda q: q['o']['jenis'] in ('bambu', 'trembesi'), jarak=11); tambah('giripurno', 'pohon', 'dua', 1662, 2000, {'jenis': 'kelapa', 'jarak': 12}); tambah('giripurno', 'pohon', 'kiri', 2450, 3000, {'jenis': 'kelapa', 'jarak': 12})   # coconut palms and bananas
J['junrejo']['ruas'] = [q for q in J['junrejo']['ruas'] if not (q['k'] == 'pohon' and q['o'].get('jenis') == 'kelapa')]; tambah('junrejo', 'pohon', 'kiri', 620, 1249, {'jenis': 'pisang', 'jarak': 9})   # bananas and joglo houses
pohon('pandanrejo', 'bambu', lambda q: q['o']['jenis'] == 'peneduh' and q['dari'] < 1300, jarak=11); pohon('pandanrejo', 'bugenvil', lambda q: q['o']['jenis'] == 'peneduh', jarak=7)
pohon('hatta', 'trembesi', jarak=15); pohon('trunojoyo', 'kaki-putih', lambda q: q['o']['jenis'] in ('cemara', 'peneduh', 'trembesi'), jarak=10); pohon('gani-atas', 'trembesi', jarak=14)
for a, b, e in ((980, 1060, 'kanan'), (2100, 2250, 'dua'), (2900, 3120, 'kiri'), (3220, 3420, 'dua'), (3700, 3900, 'dua')): tambah('soekarno', 'umbul', e, a, b, {})   # the souvenir road flutters
json.dump(d, open(f, 'w'), ensure_ascii=False, indent=1)
