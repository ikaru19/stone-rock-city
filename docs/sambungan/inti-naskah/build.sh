#!/bin/sh
# join + type check + bundle, all in the scratch folder
cd "$(dirname "$0")" && python3 join.py ~/Projects/rock-stone-city "$PWD/app" && cd app && node_modules/.bin/tsc --noEmit -p . && echo "tsc clean" && cat > vite.config.mjs <<'V'
export default { cacheDir: '/private/tmp/claude-501/s/329762847992/scratchpad/core/join/cache', publicDir: false, build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 9999, minify: false } }
V
cat > lib.config.mjs <<'V'
export default { cacheDir: '/private/tmp/claude-501/s/329762847992/scratchpad/core/join/cache', publicDir: false, build: { outDir: 'dist/src/game', emptyOutDir: false, minify: false, lib: { entry: 'src/game/chase.ts', formats: ['es'], fileName: () => 'chase.ts' } } }
V
node_modules/.bin/vite build 2>&1 | tail -2; node_modules/.bin/vite build -c lib.config.mjs 2>&1 | tail -2; ls dist dist/src/game
