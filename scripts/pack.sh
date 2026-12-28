#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build
mkdir -p out
stage=$(mktemp -d "$PWD/out/stage.XXXXXX")
trap 'rm -rf "$stage"' EXIT
mkdir -p "$stage/dist" "$stage/src/main"
cp src/main/*.cjs "$stage/src/main/"
cp package*.json assets/Codex-LICENSE "$stage/"
cp dist/Mello.html "$stage/dist/"
npm ci --prefix "$stage" --omit=dev --ignore-scripts
node src/main/google-client.cjs "$stage/src/main/google-client.json"

npx electron-packager "$stage" Mello --platform=darwin --arch=arm64,x64 \
  --out=out --electron-version=45.8.2 --electron-zip-dir="$PWD/out" \
  --app-bundle-id=app.mello.personal --icon=assets/Mello.icns --extend-info=assets/Info.plist --overwrite --no-prune

sign_and_zip() {
  local arch=$1 app="out/Mello-darwin-$1/Mello.app"
  cp out/"$arch"/package/vendor/*/bin/codex "$app/Contents/Resources/codex"
  out/rcodesign sign "$app" >"out/sign-$arch.log" 2>&1
  python3 scripts/zipapp.py "$arch"
}
# The two bundles are independent. Fail if either one fails.
(set -e; sign_and_zip arm64) & arm=$!
(set -e; sign_and_zip x64) & intel=$!
wait "$arm"
wait "$intel"
(cd dist && sha256sum Mello-arm64.zip Mello-x64.zip Mello.html > SHA256SUMS.txt)
