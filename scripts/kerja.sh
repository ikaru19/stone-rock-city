#!/bin/sh
# A work copy (git worktree) per team, so nobody disturbs the game that is being played from the main folder.
#   sh scripts/kerja.sh mulai <nama>            new branch kerja/<nama> in ../rock-stone-city-kerja/<nama>
#   sh scripts/kerja.sh dari-salinan <nama> <dasar> <hasil>   brings the difference between two plain folders onto that branch
#   sh scripts/kerja.sh daftar | hapus <nama>   list them | remove one whose branch is merged (git refuses when work would be lost)
set -e; P=$(cd "$(dirname "$0")/.." && pwd); K="$(dirname "$P")/rock-stone-city-kerja"; cd "$P"
case "$1" in
mulai) git worktree add -q -b "kerja/$2" "$K/$2"; ln -s "$P/node_modules" "$K/$2/node_modules"; [ -d public/peta-templat ] && ln -s "$P/public/peta-templat" "$K/$2/public/peta-templat"; echo "$K/$2";;
dari-salinan) T=$(mktemp); (diff -ruN -x node_modules -x public -x .git -x dist -x .DS_Store -x '.vite*' -x vite.config.js "$3" "$4" || true) > "$T"; cd "$K/$2"; awk -v a="$3/" -v b="$4/" '/^(---|\+\+\+) /{sub(a,"a/");sub(b,"b/")} /^diff -ruN/{next} {print}' "$T" | git apply --3way --whitespace=nowarn - || echo "ADA YANG BENTROK: betulkan dulu, baru commit"; rm -f "$T"; git status --short;;
daftar) git worktree list;;
hapus) rm -f "$K/$2/node_modules" "$K/$2/public/peta-templat"; git worktree remove "$K/$2"; git branch -d "kerja/$2";;
*) sed -n 2,6p "$0";; esac
