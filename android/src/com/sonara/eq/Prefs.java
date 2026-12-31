package com.sonara.eq;

import android.content.Context;
import android.content.SharedPreferences;

final class Prefs {
    private static final String NAME = "sonara";

    final boolean power;
    final boolean bypass;
    final String preset;
    final int bandCount;
    final float[] bands;
    final int clarity;
    final int ambience;
    final int punch;
    final int width;
    final int bass;
    final boolean autoOn;
    final String autoName;
    final boolean loudOn;
    final int loudRef;
    final boolean autoStack;
    final boolean fine;
    final boolean btAuto;
    final int autoStrength;
    final String signature;

    Prefs(boolean power, boolean bypass, String preset, int bandCount, float[] bands, int clarity, int ambience, int punch, int width, int bass, boolean autoOn, String autoName, boolean loudOn, int loudRef, boolean autoStack, boolean fine, boolean btAuto, int autoStrength, String signature) {
        this.power = power;
        this.bypass = bypass;
        this.preset = preset;
        this.bandCount = bandCount;
        this.bands = bands;
        this.clarity = clarity;
        this.ambience = ambience;
        this.punch = punch;
        this.width = width;
        this.bass = bass;
        this.autoOn = autoOn;
        this.autoName = autoName == null ? "" : autoName;
        this.loudOn = loudOn;
        this.loudRef = Math.max(40, Math.min(100, loudRef));
        this.autoStack = autoStack;
        this.fine = fine;
        this.btAuto = btAuto;
        this.autoStrength = Math.max(0, Math.min(100, autoStrength));
        this.signature = Profiles.signatureName(signature);
    }

    Prefs derive(boolean power, boolean bypass, String preset, int bandCount, float[] bands, int clarity, int ambience, int punch, int width, int bass) {
        return new Prefs(power, bypass, preset, bandCount, bands, clarity, ambience, punch, width, bass, autoOn, autoName, loudOn, loudRef, autoStack, fine, btAuto, autoStrength, signature);
    }

    Prefs withAuto(boolean on, String name) {
        return new Prefs(power, bypass, preset, bandCount, bands, clarity, ambience, punch, width, bass, on, name == null ? "" : name, loudOn, loudRef, autoStack, fine, btAuto, autoStrength, signature);
    }

    Prefs withTune(boolean loudOn, int loudRef, boolean autoStack, boolean fine) {
        return new Prefs(power, bypass, preset, bandCount, bands, clarity, ambience, punch, width, bass, autoOn, autoName, loudOn, loudRef, autoStack, fine, btAuto, autoStrength, signature);
    }

    Prefs withBt(boolean btAuto) {
        return new Prefs(power, bypass, preset, bandCount, bands, clarity, ambience, punch, width, bass, autoOn, autoName, loudOn, loudRef, autoStack, fine, btAuto, autoStrength, signature);
    }

    Prefs withShape(int autoStrength, String signature) {
        return new Prefs(power, bypass, preset, bandCount, bands, clarity, ambience, punch, width, bass, autoOn, autoName, loudOn, loudRef, autoStack, fine, btAuto, autoStrength, signature);
    }

    static String activeSlot = "speaker";

    static String slotOf(String route) {
        return slotOf(route, "", false);
    }

    /** Per-headset slots are `bt.` plus the address. Without a name or with the switch off, every headset shares `bluetooth`. */
    static String slotOf(String route, String deviceId, boolean perDevice) {
        if (route != null && route.startsWith("Bluetooth")) {
            if (perDevice && deviceId != null && !deviceId.isEmpty()) return "bt." + deviceId;
            return "bluetooth";
        }
        if (route != null && (route.startsWith("Wired") || route.startsWith("USB"))) return "wired";
        return "speaker";
    }

    static Prefs load(Context context) {
        SharedPreferences p = context.getSharedPreferences(NAME, Context.MODE_PRIVATE);
        Profiles.Preset music = Profiles.byId(p.getString("preset", "music"));
        int bandCount = p.getInt("bandCount", 10) >= 31 ? 31 : 10;
        float[] bands = parseBands(p.getString("bands", null), bandCount, music);
        return new Prefs(
            p.getBoolean("power", false),
            p.getBoolean("bypass", false),
            p.getString("preset", "music"),
            bandCount,
            bands,
            p.getInt("clarity", music.clarity),
            p.getInt("ambience", music.ambience),
            p.getInt("punch", music.punch),
            p.getInt("width", music.width),
            p.getInt("bass", music.bass),
            p.getBoolean("autoOn", false),
            p.getString("autoName", ""),
            p.getBoolean("loudOn", false),
            p.getInt("loudRef", 100),
            p.getBoolean("autoStack", true),
            p.getBoolean("fine", false),
            p.getBoolean("btAuto", true),
            p.getInt("autoStrength", 100),
            p.getString("signature", "Reference")
        );
    }

    void save(Context context) {
        context.getSharedPreferences(NAME, Context.MODE_PRIVATE)
            .edit()
            .putBoolean("power", power)
            .putBoolean("bypass", bypass)
            .putString("preset", preset)
            .putInt("bandCount", bandCount)
            .putString("bands", bandsText(bands))
            .putInt("clarity", clarity)
            .putInt("ambience", ambience)
            .putInt("punch", punch)
            .putInt("width", width)
            .putInt("bass", bass)
            .putBoolean("autoOn", autoOn)
            .putString("autoName", autoName)
            .putBoolean("loudOn", loudOn)
            .putInt("loudRef", loudRef)
            .putBoolean("autoStack", autoStack)
            .putBoolean("fine", fine)
            .putBoolean("btAuto", btAuto)
            .putInt("autoStrength", autoStrength)
            .putString("signature", signature)
            .putBoolean("has." + activeSlot, true)
            .putString(activeSlot + ".preset", preset)
            .putInt(activeSlot + ".bandCount", bandCount)
            .putString(activeSlot + ".bands", bandsText(bands))
            .putInt(activeSlot + ".clarity", clarity)
            .putInt(activeSlot + ".ambience", ambience)
            .putInt(activeSlot + ".punch", punch)
            .putInt(activeSlot + ".width", width)
            .putInt(activeSlot + ".bass", bass)
            .putBoolean(activeSlot + ".autoOn", autoOn)
            .putString(activeSlot + ".autoName", autoName)
            .putInt(activeSlot + ".autoStrength", autoStrength)
            .putString(activeSlot + ".signature", signature)
            .apply();
    }

    /** The curve last used on this output, or null if that output has never been saved. */
    static Prefs readSlot(Context context, String slot) {
        SharedPreferences p = context.getSharedPreferences(NAME, Context.MODE_PRIVATE);
        if (!p.getBoolean("has." + slot, false)) return null;
        Profiles.Preset music = Profiles.byId(p.getString(slot + ".preset", "music"));
        int bandCount = p.getInt(slot + ".bandCount", 10) >= 31 ? 31 : 10;
        float[] bands = parseBands(p.getString(slot + ".bands", null), bandCount, music);
        return new Prefs(
            p.getBoolean("power", false),
            p.getBoolean("bypass", false),
            p.getString(slot + ".preset", "music"),
            bandCount,
            bands,
            p.getInt(slot + ".clarity", music.clarity),
            p.getInt(slot + ".ambience", music.ambience),
            p.getInt(slot + ".punch", music.punch),
            p.getInt(slot + ".width", music.width),
            p.getInt(slot + ".bass", music.bass),
            p.getBoolean(slot + ".autoOn", false),
            p.getString(slot + ".autoName", ""),
            p.getBoolean("loudOn", false),
            p.getInt("loudRef", 100),
            p.getBoolean("autoStack", true),
            p.getBoolean("fine", false),
            p.getBoolean("btAuto", true),
            p.getInt(slot + ".autoStrength", 100),
            p.getString(slot + ".signature", "Reference")
        );
    }

    private static String bandsText(float[] bands) {
        StringBuilder bandsText = new StringBuilder();
        for (int i = 0; i < bands.length; i++) {
            if (i > 0) bandsText.append(',');
            bandsText.append(bands[i]);
        }
        return bandsText.toString();
    }

    private static float[] parseBands(String raw, int bandCount, Profiles.Preset fallback) {
        float[] grid = Profiles.freqsFor(bandCount);
        float[] bands = new float[grid.length];
        if (raw == null) return Profiles.resample(fallback.bands, Profiles.BANDS_10, grid);
        String[] parts = raw.split(",");
        float[] stored = new float[parts.length];
        for (int i = 0; i < parts.length; i++) {
            try {
                stored[i] = Float.parseFloat(parts[i]);
            } catch (NumberFormatException ignored) {
                stored[i] = 0f;
            }
        }
        float[] storedHz = Profiles.freqsFor(stored.length >= 31 ? 31 : 10);
        if (stored.length == grid.length) {
            for (int i = 0; i < grid.length; i++) bands[i] = stored[i];
            return bands;
        }
        return Profiles.resample(stored, storedHz, grid);
    }

    static String deviceOf(String route) {
        if (route == null || !route.startsWith("Bluetooth")) return null;
        int cut = route.indexOf(" · ");
        if (cut < 0) return null;
        String name = route.substring(cut + 3).trim();
        if (name.isEmpty()) return null;
        return name.length() > 80 ? name.substring(0, 80) : name;
    }

    static String legacyProfile(Context context, String deviceName) {
        if (deviceName == null || deviceName.isEmpty()) return null;
        return context.getSharedPreferences(NAME, Context.MODE_PRIVATE).getString("bt." + deviceName, null);
    }

    static void rememberHeadset(Context context, String route, boolean autoOn, String autoName) {
        String device = deviceOf(route);
        if (device == null) return;
        SharedPreferences.Editor edit = context.getSharedPreferences(NAME, Context.MODE_PRIVATE).edit();
        if (autoOn && autoName != null && !autoName.isEmpty()) edit.putString("bt." + device, autoName);
        else edit.remove("bt." + device);
        edit.apply();
    }

    static String headsetProfile(Context context, String route) {
        String device = deviceOf(route);
        if (device == null) return null;
        return context.getSharedPreferences(NAME, Context.MODE_PRIVATE).getString("bt." + device, null);
    }
}
