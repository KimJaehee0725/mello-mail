#!/bin/bash
set -euo pipefail
npm run build
mkdir -p out/stage/dist
cp google-client.cjs main.cjs ai.cjs gmail.cjs preload.cjs package*.json assets/Codex-LICENSE out/stage
cp dist/Mello.html out/stage/dist
npm ci --prefix out/stage --omit=dev --ignore-scripts
node google-client.cjs
npx electron-packager out/stage Mello --platform=darwin --arch=arm64,x64 --out=out --electron-version=45.8.2 --electron-zip-dir="$PWD/out" --app-bundle-id=app.mello.personal --icon=assets/Mello.icns --overwrite --no-prune
for arch in arm64 x64;do
app=out/Mello-darwin-$arch/Mello.app
cp out/$arch/package/vendor/*/bin/codex "$app/Contents/Resources/codex"
out/rcodesign sign "$app" >out/sign-$arch.log 2>&1
python3 zipapp.py "$arch"
done
