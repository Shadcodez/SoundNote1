# SoundNote

SoundNote is an equalizer for Android. It sits on the phone's output mix, so it can shape speaker, wired, and Bluetooth audio (Bluetooth only when the phone is not sending audio straight to the headset).

There is also a browser page with the same controls. That page previews the sound in the browser. It does not equalize other programs on a computer.

This project is not affiliated with any other equalizer.

## Offered as is

This code is offered as is. There is no warranty. The MIT License in [LICENSE](LICENSE) is the full permission and the full limit of liability. Replace the copyright line in that file with your own name if you publish it.

## Use the Android app

1. Install `public/soundnote.apk` (or the APK you built). You may need to allow installs from your browser or file app.
2. Open SoundNote and tap **On**. Leave the notification up. That keeps the mixer attached.
3. Pick a preset, or move the bands yourself. **10** and **31** stay where you set them when you pick a preset.
4. **Bypass** compares the original sound. **Test tone** plays a note through the mixer.
5. **Punch** expands the low end: the hit stays, the tail drops. It does not compress the hit. **Clarity**, **Ambience**, **Width**, and **Bass** are the other effects.
6. Settings holds themes (including Mint, Neon, Brass, and Retrowave), custom colors, one wallpaper, how strongly the photo shows, and how transparent the panels are.

If a Bluetooth headset ignores the EQ, turn on Developer options → **Disable Bluetooth A2DP hardware offload**, then reconnect the headset. Also exempt SoundNote from battery optimization so the phone does not kill the mixer.

The status line says **expander** when the phone accepted Android's dynamics effect. If it says the expander was rejected, the phone is using its older built-in equalizer instead.

## Use the browser preview

```sh
npm install
npm run dev
```

Open http://localhost:8080. Press play (loop, a file, the mic, or **Test tone**) to hear the preview.

## Build the APK

You need a JDK and Android SDK 34 (`platforms/android-34` and `build-tools/34.0.0`). Point `ANDROID_HOME` at that SDK, then:

```sh
sh android/build.sh
```

The debug APK is written to `public/soundnote.apk`. The first build creates `android/.keystore` (password `soundnote`). That key is for sideloading, not the Play Store. Install over an older copy only if it was signed with the same key.

Package name: `com.sonara.eq`. The name on screen is SoundNote.

## What is in the repo

- `android/` is the phone app. `EqEngine` is the mixer.
- `src/` is the browser console.
- Other files are the web app shell used to run that console.

Third-party materials are not covered by this license. The Outfit and IBM Plex Mono typefaces are loaded from Google Fonts for the browser interface and remain under their own terms. npm dependencies remain subject to the license distributed with each package.
