#!/bin/bash
# Builds EasyGuru-Sarvam.apk with Ubuntu's Android tools:
#   sudo apt install default-jdk aapt apksigner zipalign libandroid-23-java dalvik-exchange
set -e
cd "$(dirname "$0")"; J=/usr/lib/android-sdk/platforms/android-23/android.jar; O=out; rm -rf $O; mkdir -p $O/gen $O/cls
aapt package -f -m -J $O/gen -M AndroidManifest.xml -S res -I $J
javac -nowarn -source 8 -target 8 -bootclasspath $J -encoding UTF-8 -d $O/cls $(find src $O/gen -name '*.java') 2>&1 | grep -v -i -E 'warning|picked up|note:' || true
test -f $O/cls/com/mittu/tutor/MainActivity.class
dalvik-exchange --dex --min-sdk-version=24 --output=$O/classes.dex $O/cls
mkdir -p $O/as && cp -r ../assets/. $O/as/
aapt package -f -0 arsc -0 woff2 -M AndroidManifest.xml -S res -A $O/as -I $J -F $O/u.apk
(cd $O && aapt add u.apk classes.dex >/dev/null)
zipalign -f -p 4 $O/u.apk $O/a.apk
[ -f mittu.keystore ] || keytool -genkeypair -keystore mittu.keystore -storepass mittututor -keypass mittututor -alias mittu -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Mittu Tutor"
apksigner sign --ks mittu.keystore --ks-pass pass:mittututor --min-sdk-version 24 --out EasyGuru-Sarvam.apk $O/a.apk
apksigner verify -v --min-sdk-version 24 EasyGuru-Sarvam.apk | head -5; rm -rf $O EasyGuru-Sarvam.apk.idsig; ls -la EasyGuru-Sarvam.apk
