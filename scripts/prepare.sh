#!/bin/bash
# Linux x86_64 build host. Requires Node.js 22, curl, Python 3, tar and sha256sum.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p out
cd out
tool=apple-codesign-0.29.0-x86_64-unknown-linux-musl.tar.gz
base=https://github.com/indygreg/apple-platform-rs/releases/download/apple-codesign/0.29.0
curl -fsSL "$base/$tool" -o "$tool"
curl -fsSL "$base/$tool.sha256" | awk -v f="$tool" '{print $1"  "f}' | sha256sum -c -
tar xzf "$tool" --strip-components=1 --wildcards '*/rcodesign'
base=https://github.com/electron/electron/releases/download/v45.8.2
for arch in arm64 x64; do
  file=electron-v45.8.2-darwin-$arch.zip
  curl -fsSL "$base/$file" -o "$file"
  mkdir -p "$arch"
  (cd "$arch" && npm pack "@openai/codex@0.179.0-darwin-$arch" --silent && tar xzf "openai-codex-0.179.0-darwin-$arch.tgz")
done
curl -fsSL "$base/SHASUMS256.txt" | grep 'electron-v45.8.2-darwin-.*64.zip$' | sha256sum -c -
