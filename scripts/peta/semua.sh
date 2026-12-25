#!/bin/zsh
# EVERYTHING, IN ORDER: scripts/peta/semua.sh [work folder]. Ground of the landmarks, neighbourhoods, houses (six parts, three at a time), roadside, far roofs, checks.
cd "$(dirname "$0")/../.."; W=${1:-/tmp/kampung}; mkdir -p $W
node scripts/peta/tapak.mjs > $W/tapak.txt || exit 1; node scripts/peta/wilayah.mjs > $W/wilayah.txt || exit 1
bagian() { nice -n 8 node scripts/peta/tulis.mjs --bagian $1 --ke $W/$1 > $W/$1.txt 2>&1 || echo "bagian $1 gagal" }
for k in 1 2 3; do bagian $k & done; wait; for k in 4 5 6; do bagian $k & done; wait
node scripts/peta/halus.mjs && node scripts/peta/gabung.mjs $W && node scripts/peta/tanah-tepi.mjs && node scripts/peta/penadah.mjs && node scripts/peta/sisip.mjs && node scripts/peta/jauh.mjs && node scripts/peta/parkir.mjs && node scripts/peta/dinas.mjs && node scripts/peta/bangun.mjs
# afterwards: nothing solid may stand on the asphalt except landmarks on islands and in the green strip
node scripts/peta/halang.mjs semua
# ... and no field, bed or yard over pavement or asphalt, none in the air
node scripts/peta/tepi.mjs
