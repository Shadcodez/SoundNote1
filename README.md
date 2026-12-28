# SoundNote

SoundNote is an equalizer for Android. It sits on the phone's output mix, so it can shape speaker, wired, and Bluetooth audio (Bluetooth only when the phone is not sending audio straight to the headset).

There is also a browser page with the same controls. That page previews the sound in the browser. It does not equalize other programs on a computer.

This project is not affiliated with any other equalizer.

## Features

### Phone, preferred path

SoundNote attaches an `AudioEffect` at priority 0 to audio session 0, the output mix. The effect is `DynamicsProcessing`, built with `VARIANT_FAVOR_FREQUENCY_RESOLUTION` and a preferred frame duration of 16 ms. Setup tries one channel, then two. It tries the expander on, then off. If 31 bands are selected and the phone refuses that count, it retries with 10.

The pre-EQ has one slice per fader. The cutoff passed to `EqBand` is the top of that slice: the geometric mean of this center and the next. The last cutoff is 48 kHz. Gain inside a slice is flat. It is the fader value plus a low shelf, sampled at the band center. The shelf is an RBJ low shelf at 80 Hz, Q 0.707, with the sample rate assumed to be 48 kHz. The Bass control maps 0–100 to a shelf of 0–10 dB. `BassBoost` is turned off on this path so the low end is not applied twice.

Clarity is a post-EQ of four slices. At 100 the gains are 0 dB up to 2.5 kHz, +1.5 dB to 5 kHz, +3 dB to 9 kHz, and +2 dB to 48 kHz. Lower settings scale those gains.

Headroom is the largest sum of an overlapping pre-EQ slice and post-EQ slice, and only if that sum is above 0 dB. It is applied with `setInputGainAllChannelsTo`. The faders are not reduced to make room.

Punch is the multiband stage, five bands, cutoffs 150 Hz, 500 Hz, 1.6 kHz, 5 kHz, and 48 kHz. The compressor ratio is 1, so that stage does not compress. Expansion is the downward expander below the gate. At Punch 100 the ratios are 4.0, 2.2, 1.2, 1, and 1, and the gates are −18, −24, −36, −90, and −90 dB. Attack is 3, 4, 8, 10, and 10 ms. Release is 55, 70, 90, 100, and 100 ms. Post-gain is +1 dB and +0.35 dB on the first two bands only. At Punch 0 every ratio is 1 and every gate is −90 dB.

The limiter is on, link group 0, attack 1 ms, release 50 ms, ratio 20, threshold −0.8 dB, post-gain 0 dB.

Width is `Virtualizer`, strength `width × 10` on a scale of 0–1000, if the device reports that strength is supported. Ambience is `PresetReverb` on the same session: none, small room, medium room, large room, medium hall, large hall, stepped at 0, 20, 40, 60, and 80. If the phone rejects that effect, the slider does nothing.

### Phone, fallback

If `DynamicsProcessing` is missing or refused, SoundNote uses `Equalizer` on session 0. The curve is resampled in log frequency onto whatever centers that effect exposes, then the shelf and the clarity steps are added at those centers. Headroom is subtracted from every band, and the result is clamped to the device's millibel range. There is no multiband expander on this path. Punch becomes `LoudnessEnhancer` instead, `punch × 8` mB, capped at 800 mB. The status line says the phone is on its built-in bands.

### Browser preview

The page is not the same processor. It is a Web Audio chain: a trim gain, then peaking biquads (Q 1.4 for 10 bands, Q 4.32 for 31), then the same 80 Hz low shelf. Headroom there is the peak of that curve on 128 log-spaced points from 20 Hz to 20 kHz. Clarity is not part of that peak. Clarity is a separate path: a 3.2 kHz high-pass into a tanh waveshaper (`k = 8`, 2× oversample), mixed back at up to 0.42.

Punch in the browser is a waveshaper that expands levels below 0.32 full scale, ratio 1 to 3.4, then a compressor at −1 dB, ratio 12, attack 1 ms, release 50 ms. Width is a mid/side gain, side multiplied by up to 2.35. Ambience is two delays, 29 ms and 43 ms, cross-fed through a 4.2 kHz low-pass, feedback up to 0.38 and send up to 0.42. A compressor after that sits at −1.8 dB, knee 1 dB, ratio 18, attack 2 ms, release 80 ms. This page only processes its own audio context.

### Controls

Band count stays at 10 or 31 when a preset is chosen. A preset stores the 10-band shape; 31 bands are filled by log-frequency interpolation, in 0.5 dB steps, clamped to ±12 dB. Presets, the equalizer, effects, and the Bluetooth note collapse to one line. Themes are Studio, Paper, Ink, Neon, Brass, Mint, and Retrowave, or colors set by hand. One wallpaper is stored in the app. Two sliders set how much of that image shows, and how opaque the panels are.

## Offered as is

This code is offered as is. There is no warranty. The MIT License in [LICENSE](https://github.com/Shadcodez/SoundNote1/blob/main/LICENSE) is the full permission and the full limit of liability. 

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
