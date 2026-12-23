#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
bt="$ANDROID_HOME/build-tools/35.0.0"
platform="$ANDROID_HOME/platforms/android-36/android.jar"
dest="${1:?specify empty build directory}"
mkdir -p "$dest/classes"
"$bt/aapt2" compile --dir res -o "$dest/res.zip"
"$bt/aapt2" link -o "$dest/base.apk" --manifest AndroidManifest.xml -I "$platform" -A ../Web --version-code 15 --version-name 0.6.4 "$dest/res.zip"
javac -source 8 -target 8 -bootclasspath "$platform:$bt/core-lambda-stubs.jar" -d "$dest/classes" BoardActivity.java
"$bt/d8" --lib "$platform" --min-api 26 --output "$dest" "$dest/classes/studio/yijian/offline/"*.class
(cd "$dest"; zip -q base.apk classes.dex)
"$bt/zipalign" -f 4 "$dest/base.apk" "$dest/aligned.apk"
if [[ ! -f "$dest/test.jks" ]]; then
 keytool -genkeypair -keystore "$dest/test.jks" -alias androiddebugkey -storepass android -keypass android -dname "CN=Android Debug" -keyalg RSA -validity 3650
fi
"$bt/apksigner" sign --ks "$dest/test.jks" --ks-pass pass:android --out "$dest/Yijian-debug.apk" "$dest/aligned.apk"
"$bt/apksigner" verify "$dest/Yijian-debug.apk"
