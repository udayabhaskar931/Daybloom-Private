#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
: "${BT:?Path to Android build tools}" "${PLATFORM:?Path to android.jar}" "${ECJ:?Path to ecj.jar}" "${STORE:?Path to release keystore}" "${KS_PASS:?Release key passphrase}"
rm -rf android/build
mkdir -p android/build/{classes,dex}
cd android/build
java -jar "$ECJ" -1.8 -proc:none -nowarn -bootclasspath "$PLATFORM:$BT/core-lambda-stubs.jar" -d classes ../Main.java
"$BT/d8" --release --lib "$PLATFORM" --min-api 26 --output dex $(find classes -name '*.class')
"$BT/aapt" package -f -M ../AndroidManifest.xml -I "$PLATFORM" -S ../res -A ../../desktop/assets -F base.apk
python3 -c "import zipfile; zipfile.ZipFile('base.apk','a',zipfile.ZIP_DEFLATED).write('dex/classes.dex','classes.dex')"
"$BT/zipalign" -f 4 base.apk aligned.apk
"$BT/apksigner" sign --ks "$STORE" --ks-pass env:KS_PASS --out Daybloom-Android.apk aligned.apk
"$BT/apksigner" verify --verbose Daybloom-Android.apk
