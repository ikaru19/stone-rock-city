"""The condensed road map of Batu (docs/peta-besar/PETA-PADAT.md).
python3 scripts/peta/asli/padat.py              builds, checks and draws, about 75 seconds
python3 scripts/peta/asli/padat.py buat|tambah|tempat|cek|gambar   one step only (tambah: roads added by hand afterwards, tambah.mjs; tempat: hospital and police of the north, tambah_tempat.mjs)
In:  data/asli/*.json, data/asli/utara/*.json (OpenStreetMap), docs/peta-besar/patokan/*.json, scripts/peta/asli/samaran.json, src/layout.ts (old town)
Out: docs/peta-besar/peta.json, lipatan.json (mesh real -> game), peta-padat.png, peta-padat-banding.png
The parts are in alat_padat/: jaringan (real network), rute (main roads by hand), skala (what stays large, what shrinks), lipatan (the warp), utama (main lines),
kecil + susun (local streets, kampungs), tempat (ground of the landmarks), atur_tempat (landmarks placed or added by hand, turns at the bank, what changes in the old town), samar + nama_gang (names, never a real one), kawasan (districts), tulis (output), periksa + periksa_tempat (checks), gambar_peta.
After the roads have changed also run: python3 scripts/peta/asli/pinggir/buat.py (roadside strips), node scripts/peta/asli/pinggir/cek.mjs, python3 scripts/peta/asli/cek_nama.py."""
import os,sys,subprocess
H=os.path.dirname(os.path.abspath(__file__)); A=os.path.join(H,'alat_padat'); D=os.path.normpath(os.path.join(H,'../../../docs/peta-besar')); J=os.path.join(D,'peta.json')
LANGKAH={'buat':['tulis.py',D],'tambah':['../tambah.mjs',J],'tempat':['../tambah_tempat.mjs',J],'cek':['periksa.py',J],'gambar':['gambar_peta.py',J,D]}
for l in sys.argv[1:] or LANGKAH:
    if l not in LANGKAH: sys.exit('pilih: '+', '.join(LANGKAH))
    r=subprocess.run((['node'] if LANGKAH[l][0].endswith('.mjs') else [sys.executable,'-B'])+[os.path.join(A,LANGKAH[l][0])]+LANGKAH[l][1:]).returncode
    if r: sys.exit(r)
