#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
derived="${1:?Specify an absolute DerivedData path}"
build() {
    local scheme="$1" sdk="$2" platform="$3" product="$4"
    xcodebuild -quiet -project Yijian.xcodeproj -scheme "$scheme" -sdk "$sdk" \
        -destination "generic/platform=$platform" -configuration Release \
        -derivedDataPath "$derived" CODE_SIGNING_ALLOWED=NO build
    python3 Tests/check-package.py "$derived/Build/Products/$product/弈间.app"
}
build YijianMac macosx macOS Release
build YijianPad iphonesimulator "iOS Simulator" Release-iphonesimulator
build YijianPad iphoneos iOS Release-iphoneos
