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

    Prefs(boolean power, boolean bypass, String preset, int bandCount, float[] bands, int clarity, int ambience, int punch, int width, int bass) {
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
    }

    static Prefs load(Context context) {
        SharedPreferences p = context.getSharedPreferences(NAME, Context.MODE_PRIVATE);
        Profiles.Preset music = Profiles.byId(p.getString("preset", "music"));
        int bandCount = p.getInt("bandCount", 10) >= 31 ? 31 : 10;
        float[] grid = Profiles.freqsFor(bandCount);
        float[] bands = new float[grid.length];
        String raw = p.getString("bands", null);
        if (raw == null) {
            bands = Profiles.resample(music.bands, Profiles.BANDS_10, grid);
        } else {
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
            } else {
                bands = Profiles.resample(stored, storedHz, grid);
            }
        }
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
            p.getInt("bass", music.bass)
        );
    }

    void save(Context context) {
        StringBuilder bandsText = new StringBuilder();
        for (int i = 0; i < bands.length; i++) {
            if (i > 0) bandsText.append(',');
            bandsText.append(bands[i]);
        }
        context.getSharedPreferences(NAME, Context.MODE_PRIVATE)
            .edit()
            .putBoolean("power", power)
            .putBoolean("bypass", bypass)
            .putString("preset", preset)
            .putInt("bandCount", bandCount)
            .putString("bands", bandsText.toString())
            .putInt("clarity", clarity)
            .putInt("ambience", ambience)
            .putInt("punch", punch)
            .putInt("width", width)
            .putInt("bass", bass)
            .apply();
    }
}
