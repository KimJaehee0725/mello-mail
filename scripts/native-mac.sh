#!/bin/bash
# Create personal, ad hoc signed packages without any Google client data.
set -euo pipefail
cd "$(dirname "$0")/.."
[[ "$(uname -s)" == Darwin ]]
npm run build
mkdir -p out
stage=$(mktemp -d "$PWD/out/native.XXXXXX")
trap 'rm -rf "$stage"' EXIT
mkdir -p "$stage/app/dist" "$stage/app/src/main"
cp src/main/*.cjs "$stage/app/src/main/"
cp package*.json assets/Codex-LICENSE "$stage/app/"
cp dist/Mello.html "$stage/app/dist/"
npm ci --prefix "$stage/app" --omit=dev --ignore-scripts
native="$(node -p process.arch)"
for arch in arm64 x64; do
  npx --no-install electron-packager "$stage/app" Mello --platform=darwin --arch="$arch" \
    --out="$stage" --electron-version=45.8.2 --app-bundle-id=app.mello.personal \
    --icon=assets/Mello.icns --extend-info=assets/Info.plist --no-prune
  app="$stage/Mello-darwin-$arch/Mello.app"
  mkdir "$stage/$arch"
  (cd "$stage/$arch" && npm pack "@openai/codex@0.179.0-darwin-$arch" --silent && tar -xzf *.tgz)
  cp "$stage/$arch"/package/vendor/*/bin/codex "$app/Contents/Resources/codex"
  codesign --force --sign - "$app/Contents/Resources/codex"
  codesign --force --deep --sign - "$app"
  codesign --verify --deep --strict --verbose=2 "$app"
  ditto -c -k --keepParent "$app" "dist/Mello-$arch.zip"
  mkdir "$stage/check-$arch"
  ditto -x -k "dist/Mello-$arch.zip" "$stage/check-$arch"
  restored="$stage/check-$arch/Mello.app"
  codesign --verify --deep --strict "$restored"
  [[ "$(plutil -extract LSAppNapIsDisabled raw "$restored/Contents/Info.plist")" == true ]]
  if [[ "$arch" == "$native" ]]; then
    "$restored/Contents/Resources/codex" --version
    node tests/mac-launch.cjs "$restored/Contents/MacOS/Mello"
  fi
done
(cd dist && shasum -a 256 Mello-arm64.zip Mello-x64.zip Mello.html > SHA256SUMS.txt)
