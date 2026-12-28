#!/bin/sh
set -eu
SDK=/tmp/android-sdk
BT=$SDK/build-tools/34.0.0
PLATFORM=$SDK/platforms/android-34/android.jar
ROOT=/workspace/android
OUT=/tmp/sonara-build
rm -rf "$OUT"
mkdir -p "$OUT/compiled" "$OUT/classes" "$OUT/dex"

"$BT/aapt2" compile -o "$OUT/compiled" \
  "$ROOT/res/drawable/ic_launcher.xml" \
  "$ROOT/res/drawable/ic_stat.xml"

"$BT/aapt2" link -o "$OUT/unsigned.apk" \
  -I "$PLATFORM" \
  --manifest "$ROOT/AndroidManifest.xml" \
  --java "$OUT/gen" \
  --min-sdk-version 26 \
  --target-sdk-version 34 \
  -R "$OUT/compiled"/*.flat

javac -encoding UTF-8 -source 11 -target 11 -classpath "$PLATFORM" -d "$OUT/classes" \
  $(find "$ROOT/src" "$OUT/gen" -name '*.java')

"$BT/d8" --min-api 26 --lib "$PLATFORM" --output "$OUT/dex" \
  $(find "$OUT/classes" -name '*.class')

cp "$OUT/unsigned.apk" "$OUT/withdex.apk"
python3 - "$OUT/dex/classes.dex" "$OUT/withdex.apk" <<'PY'
import sys, zipfile
dex, apk = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(apk, "a", compression=zipfile.ZIP_STORED) as z:
    z.write(dex, "classes.dex")
PY

"$BT/zipalign" -f -p 4 "$OUT/withdex.apk" "$OUT/aligned.apk"

if [ ! -f /tmp/sonara.keystore ]; then
  keytool -genkeypair -keystore /tmp/sonara.keystore -storepass sonaraeq -keypass sonaraeq \
    -alias sonara -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Sonara, O=Sonara, C=US"
fi

"$BT/apksigner" sign \
  --ks /tmp/sonara.keystore \
  --ks-pass pass:sonaraeq \
  --key-pass pass:sonaraeq \
  --out /workspace/public/soundnote.apk \
  "$OUT/aligned.apk"

"$BT/apksigner" verify /workspace/public/soundnote.apk
ls -l /workspace/public/soundnote.apk
