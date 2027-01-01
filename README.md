# SoundNote

SoundNote is an equalizer for Android. It sits on the phone's output mix, so it can shape speaker, wired, and Bluetooth audio (Bluetooth only when the phone is not sending audio straight to the headset).

There is also a browser page with the same controls. That page previews the sound in the browser. It does not equalize other programs on a computer.

This project is not affiliated with any other equalizer.

## Themes

Phone-width view of each theme. Retrowave and Winter Sunrise include their wallpapers.

<table>
  <tr>
    <td align="center"><img src="docs/themes/studio.jpg" alt="Studio" width="240"><br>Studio</td>
    <td align="center"><img src="docs/themes/paper.jpg" alt="Paper" width="240"><br>Paper</td>
    <td align="center"><img src="docs/themes/ink.jpg" alt="Ink" width="240"><br>Ink</td>
    <td align="center"><img src="docs/themes/neon.jpg" alt="Neon" width="240"><br>Neon</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/themes/brass.jpg" alt="Brass" width="240"><br>Brass</td>
    <td align="center"><img src="docs/themes/mint.jpg" alt="Mint" width="240"><br>Mint</td>
    <td align="center"><img src="docs/themes/retrowave.jpg" alt="Retrowave" width="240"><br>Retrowave</td>
    <td align="center"><img src="docs/themes/winter-sunrise.jpg" alt="Winter Sunrise" width="240"><br>Winter Sunrise</td>
  </tr>
</table>

## Features

### Phone, preferred path

SoundNote attaches an `AudioEffect` at priority 0 to audio session 0, the output mix. The effect is `DynamicsProcessing`, built with `VARIANT_FAVOR_FREQUENCY_RESOLUTION` and a preferred frame duration of 16 ms. Setup tries two channels, then one. It tries the expander on, then off. It asks for 32 pre-EQ slices, then 24, 16, and 8.

The faders are peaking filters: Q 1.4 on 10 bands, Q 4.32 on 31. Bass is an RBJ low shelf at 80 Hz, Q 0.707, from 0 to 10 dB. Clarity is an RBJ high shelf at 8 kHz, Q 0.707, from 0 to 4 dB. The phone samples that curve at 48 kHz. Each slice is the average of eight points spaced evenly in log frequency from its bottom edge to its top, stopping at 20 kHz. Slice edges are spaced evenly in log frequency from 20 Hz to 20 kHz, and the last edge is 48 kHz. Inside a slice the gain is flat. `BassBoost` stays off, so the shelf is the only low-end boost.

Headroom is the higher of two checks: 128 points from 20 Hz to 20 kHz, and the peak of a unit impulse run through the same filters for 8192 samples at 48 kHz. When the expander is running, the Punch post-gain is added: 1 dB at full Punch, scaled by the slider. If that total is above 0.2 dB, one more decibel is cut so the limiter at −0.8 dB is not what catches AutoEq plus Bass. It is applied with `setInputGainAllChannelsTo`. The faders stay where they were set. A flat curve stays at 0 dB. One post-EQ band, cutoff 48 kHz, stays at 0 dB.

Punch is a five-band downward expander. Cutoffs are 150 Hz, 500 Hz, 1.6 kHz, 5 kHz, and 48 kHz. At full setting the expansion ratios are 4.0, 2.2, 1.2, 1, and 1, with gates at −18, −24, −36, −90, and −90 dB. Attack is 3, 4, 8, 10, and 10 ms. Release is 55, 70, 90, 100, and 100 ms. The first two bands also get +1 dB and +0.35 dB after expansion. Lower settings scale the ratios, gates, and post-gain toward unity.

The limiter is on, link group 0, attack 1 ms, release 50 ms, ratio 20, threshold −0.8 dB, post-gain 0 dB. Android is given those times in milliseconds. A shelf in a headphone profile uses its own Q. Bass and Clarity stay at a slope of 1. Strength, from 0 to 100, scales that headphone correction in dB, including its preamp. 100 is the stored profile. 0 adds none of it. A signature is a small tilt on top of the correction, and it runs only while AutoEq is on. Reference adds nothing. Balanced, Warm, Vocal, Detailed, Deep Bass, and Smooth are the other tilts. They are not official targets. The packed database file is unchanged. Lookups use a name index.

Width is `Virtualizer`, strength `width × 10` on a scale of 0–1000, if the device reports that strength is supported. Ambience is `PresetReverb` on the same session: none, small room, medium room, large room, medium hall, large hall, stepped at 0, 20, 40, 60, and 80. If the phone rejects that effect, the slider does nothing.

### Phone, fallback

If `DynamicsProcessing` is missing or refused, SoundNote uses `Equalizer` on session 0. Each of that effect's bands is set to the same filter curve, read at the band's own center. Headroom is subtracted from every band. If the result still falls outside the device's millibel range, the whole curve is scaled down until it fits. Punch on this path is `LoudnessEnhancer`, `punch × 8` mB, capped at 800 mB. The status line says the phone is on its built-in bands.

### Browser preview

The page runs the same peaking filters and the same two shelves as biquads. The curve on screen is the continuous curve, before the phone averages it into slices. Headroom is the peak of that curve on 128 log-spaced points from 20 Hz to 20 kHz, including Clarity, plus 1 dB at full Punch. The Web Audio shelf control is left at Q 1, which matches the RBJ shelf at Q 0.707.

Punch in the browser is the same five-band downward expander: bands at 150 Hz, 500 Hz, and 1.6 kHz, with the same ratios, gates, and post-gain, scaled by the slider. The two bands above 1.6 kHz stay at unity. Width and Ambience in the browser are preview-only. Width is a mid/side gain, side multiplied by up to 2.35. Ambience is two delays, 29 ms and 43 ms, cross-fed through a 4.2 kHz low-pass, feedback up to 0.38 and send up to 0.42. A compressor after that sits at −1.8 dB, knee 1 dB, ratio 18, attack 2 ms, release 80 ms. This page only processes its own audio context.

### Controls

Band count stays at 10 or 31 when a preset is chosen. A preset stores the 10-band shape; 31 bands are filled by log-frequency interpolation, in 0.5 dB steps, clamped to ±12 dB. Speaker, wired, and Bluetooth each keep their own curve. USB follows the wired curve. AutoEq is a separate headphone correction above Presets, off until you turn it on. It does not move the faders. Stack keeps those faders on top of the correction. Replace uses the correction instead of the faders. Fine samples the curve more tightly into the phone's slices, including each parametric center. The packed list is the parametric filters from [AutoEq](https://github.com/jaakkopasanen/AutoEq) by Jaakko Pasanen (MIT), with a fixed-band fallback where a parametric file was not available. Extra measurements from another source are listed as the model name plus that source. Search ranks the start of the name first. Import and paste take an EqualizerAPO ParametricEQ or GraphicEQ file, including text from autoeq.app or squig.link. The active profile name is in the readout and the notification. Headroom is measured again after a profile loads, including each filter frequency, so AutoEq plus Bass does not lean on the limiter. Loudness is optional and off until you turn it on. It follows ISO 226:2003 against a volume you call flat, and it reads the phone's media volume. At that reference the contour is zero. Quieter playback adds bass and treble, capped at +12 dB. When a Bluetooth headset connects, SoundNote loads the curve, AutoEq profile, strength, and signature last used on that headset. The first time the headset name matches a packed profile, that profile turns on. The Bluetooth section can turn this off, and then every headset shares one Bluetooth curve. The phone must report the headset name. If it does not, Allow headset name asks for the Bluetooth permission. Measurements in the packed list come from the sources in that project, including oratory1990, Crinacle, Rtings, and Innerfidelity. Presets, the equalizer, effects, and the Bluetooth note collapse to one line. A readout under the title lists preset, equalizer, effects, and Bluetooth. It updates when a setting changes or the output changes. Tap it to hide it. Save, under the title, keeps the current curve, effects, AutoEq, strength, and signature under a name you choose. Load, beside it, lists those profiles. Tap one to use it, or Delete to remove that one. From file adds a JSON export and does not remove profiles already on the phone. To file writes the list. Three buttons under the title switch the three profiles used most recently. Empty ones stay in place until a profile has been used. Changing a theme, a color, or the wallpaper keeps the page where you scrolled it. Themes are Studio, Paper, Ink, Neon, Brass, Mint, Retrowave, and Winter Sunrise, or colors set by hand. The title, labels, and buttons use Header. The smaller help text uses Sub. The status uses Info. Borders have their own color. Winter Sunrise and Retrowave each bring a default wallpaper, a granite sunrise and a retrowave sunrise. One wallpaper is stored in the app. Two sliders set how much of that image shows, and how opaque the panels are.

## Offered as is

This code is offered as is. There is no warranty. The MIT License in [LICENSE](https://github.com/Shadcodez/SoundNote1/blob/main/LICENSE) is the full permission and the full limit of liability.

## Use the Android app

1. Install `public/soundnote.apk` (or the APK you built). You may need to allow installs from your browser or file app.
2. Open SoundNote and tap **On**. Leave the notification up. That keeps the mixer attached.
3. Pick a preset, or move the bands yourself. The status box names that preset. **Flat** is the neutral curve: every band and effect at zero. It does not turn the mixer off, and it is not Bypass. Tap the lit preset again to return to Flat. **10** and **31** stay where you set them when you pick a preset. Speaker, a wired connection, and each Bluetooth headset remember the curve you leave on them. A headset whose name matches a packed profile loads that profile the first time it connects.
4. **Bypass** compares the original sound. **Test tone** plays a note through the mixer. The readout under the title says what attached. **Defaulting to bands** means the phone refused the multiband mixer. **Needs developer setting** appears only while Bluetooth audio is playing offloaded.
5. **Punch** expands the low end: the hit stays and the tail drops. **Clarity** is the high shelf, **Bass** is the low shelf. **Ambience** and **Width** are the other effects.
6. Settings holds themes (including Winter Sunrise and Retrowave, which bring their own wallpapers), custom colors, one wallpaper, how strongly the photo shows, and how transparent the panels are.

If a Bluetooth headset ignores the EQ, turn on Developer options → **Disable Bluetooth A2DP hardware offload**, then reconnect the headset. Also exempt SoundNote from battery optimization so the phone does not kill the mixer.

The notification shows the output, whether the expander is on, and the headroom when that cut is at least 0.25 dB. The status line in the app shows the band count. It adds **expander** when the multiband stage is running, and the headroom when that cut is at least 0.25 dB. A coarser grid shows its slice count. **Device equalizer** means the dynamics effect was refused. If only the expander was refused, the detail line says so.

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
