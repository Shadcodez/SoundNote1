#!/bin/sh
set -eu
HERE=$(CDPATH= cd -- "$(dirname "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$HERE/.." && pwd)
SDK=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}
if [ -z "$SDK" ] && [ -d /tmp/android-sdk ]; then
  SDK=/tmp/android-sdk
fi
if [ -z "$SDK" ] || [ ! -f "$SDK/platforms/android-34/android.jar" ]; then
  echo "Set ANDROID_HOME to an SDK with platforms/android-34 and build-tools/34.0.0" >&2
  exit 1
fi
BT=$SDK/build-tools/34.0.0
PLATFORM=$SDK/platforms/android-34/android.jar
OUT=${TMPDIR:-/tmp}/soundnote-build
rm -rf "$OUT"
mkdir -p "$OUT/compiled" "$OUT/classes" "$OUT/dex"

"$BT/aapt2" compile -o "$OUT/compiled" \
  "$HERE/res/drawable/ic_launcher.xml" \
  "$HERE/res/drawable/ic_stat.xml"

"$BT/aapt2" link -o "$OUT/unsigned.apk" \
  -I "$PLATFORM" \
  --manifest "$HERE/AndroidManifest.xml" \
  --java "$OUT/gen" \
  --min-sdk-version 26 \
  --target-sdk-version 34 \
  -R "$OUT/compiled"/*.flat

javac -encoding UTF-8 -source 11 -target 11 -classpath "$PLATFORM" -d "$OUT/classes" \
  $(find "$HERE/src" "$OUT/gen" -name '*.java')

"$BT/d8" --min-api 26 --lib "$PLATFORM" --output "$OUT/dex" \
  $(find "$OUT/classes" -name '*.class')

cp "$OUT/unsigned.apk" "$OUT/withdex.apk"
python3 - "$OUT/dex/classes.dex" "$OUT/withdex.apk" "$ROOT/public/autoeq.bin" "$ROOT/public/wall-winter.jpg" "$ROOT/public/wall-retro.jpg" <<'PY'
import os, sys, zipfile
dex, apk, blob, winter, retro = sys.argv[1:]
with zipfile.ZipFile(apk, "a", compression=zipfile.ZIP_STORED) as z:
    z.write(dex, "classes.dex")
    if os.path.exists(blob):
        z.write(blob, "assets/autoeq.bin", compress_type=zipfile.ZIP_DEFLATED)
    if os.path.exists(winter):
        z.write(winter, "assets/wall-winter.jpg")
    if os.path.exists(retro):
        z.write(retro, "assets/wall-retro.jpg")
PY

"$BT/zipalign" -f -p 4 "$OUT/withdex.apk" "$OUT/aligned.apk"

KS=$HERE/.keystore
if [ ! -f "$KS" ]; then
  keytool -genkeypair -keystore "$KS" -storepass soundnote -keypass soundnote \
    -alias soundnote -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=SoundNote, O=SoundNote, C=US"
fi

"$BT/apksigner" sign \
  --ks "$KS" \
  --ks-pass pass:soundnote \
  --key-pass pass:soundnote \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --v3-signing-enabled true \
  --out "$ROOT/public/soundnote.apk" \
  "$OUT/aligned.apk"

"$BT/apksigner" verify "$ROOT/public/soundnote.apk"
ls -l "$ROOT/public/soundnote.apk"
