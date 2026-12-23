#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
sdk=${ANDROID_HOME:?Set ANDROID_HOME}
bt="$sdk/build-tools/34.0.0"
jar="$sdk/platforms/android-35/android.jar"
a=app/src/main
export PATH="${JAVA_HOME:?Set JAVA_HOME}/bin:$PATH"
mkdir -p build/classes "$a/assets"
if [ ! -f build/packed ] || [ tools/pack.py -nt build/packed ] || [ ! -s "$a/assets/body.npz" ]; then
  python3 tools/download.py
  python3 tools/pack.py
  touch build/packed
fi
cp tools/sculpt.zip "$a/assets/sculpt.pack"
for ext in blend fbx; do base64 -d "tools/$ext.txt" | gzip -d > "$a/assets/$ext.pack"; done
base64 -d tools/cards.txt > build/cards.zip
unzip -oq build/cards.zip -d "$a/assets"
cp src/{index.html,studio.css} "$a/assets/"
node_modules/.bin/esbuild src/main.js --bundle --minify --target=chrome98 --outfile="$a/assets/app.js"
"$bt/aapt2" compile --dir "$a/res" -o build/res.zip
"$bt/aapt2" link -I "$jar" --manifest "$a/AndroidManifest.xml" -A "$a/assets" -0 npz -0 pack -o build/unsigned.apk build/res.zip --version-code 2 --version-name 1.1
javac --release 8 -cp "$jar" -d build/classes "$a"/java/com/smitnk/creator/*.java
"$bt/d8" --lib "$jar" --min-api 26 --output build build/classes/com/smitnk/creator/*.class
(cd build && zip -q unsigned.apk classes.dex)
"$bt/zipalign" -f 4 build/unsigned.apk build/aligned.apk
if [[ ! -s build/debug.jks ]]; then
 keytool -genkeypair -keystore build/debug.jks -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US"
fi
"$bt/apksigner" sign --ks build/debug.jks --ks-pass pass:android --out build/Character-Creator-1.1.apk build/aligned.apk
"$bt/apksigner" verify --verbose build/Character-Creator-1.1.apk
