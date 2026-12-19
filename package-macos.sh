#!/bin/sh
set -eu
cd "$(dirname "$0")"
npm run tauri -- build --bundles app
version=$(node -p "require('./package.json').version")
destination="release/Journal_${version}_$(uname -m).dmg"
mkdir -p release
if [ -e "$destination" ]; then
  echo "Installer already exists: $destination" >&2
  exit 1
fi
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
ditto src-tauri/target/release/bundle/macos/Journal.app "$stage/Journal.app"
ln -s /Applications "$stage/Applications"
hdiutil create -volname Journal -srcfolder "$stage" -format UDZO "$destination"
hdiutil verify "$destination"
