package com.sonara.eq;

final class Profiles {
    static final float[] BANDS_10 = {32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000};
    static final float[] BANDS_31 = {
        20, 25, 31.5f, 40, 50, 63, 80, 100, 125, 160,
        200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600,
        2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000
    };
    static final float[] BANDS_HZ = BANDS_10;

    static final class Preset {
        final String id;
        final String name;
        final float[] bands;
        final int clarity;
        final int ambience;
        final int punch;
        final int width;
        final int bass;

        Preset(String id, String name, float[] bands, int clarity, int ambience, int punch, int width, int bass) {
            this.id = id;
            this.name = name;
            this.bands = bands;
            this.clarity = clarity;
            this.ambience = ambience;
            this.punch = punch;
            this.width = width;
            this.bass = bass;
        }
    }

    static final Preset[] ALL = {
        preset("flat", "Flat", new float[] {0, 0, 0, 0, 0, 0, 0, 0, 0, 0}, 0, 0, 0, 0, 0),
        preset("music", "Music", new float[] {2, 3, 1.5f, 0, -1, 1, 2, 2.5f, 2, 1}, 42, 16, 30, 24, 34),
        preset("cinema", "Cinema", new float[] {3.5f, 4, 2, 0, -1.5f, 1, 2, 1.5f, 2, 1}, 36, 52, 42, 64, 46),
        preset("game", "Game", new float[] {1, 2, 0.5f, -1, 0, 2.5f, 4, 3, 2, 1}, 50, 10, 48, 58, 18),
        preset("voice", "Voice", new float[] {-3, -3.5f, -1, 0.5f, 2.5f, 4, 4.5f, 2.5f, 0.5f, -1}, 58, 4, 20, 6, 6),
        preset("night", "Night", new float[] {-4, -2, -0.5f, 0, 1, 1.5f, 0.5f, -2, -4, -6}, 18, 8, 12, 10, 4),
        preset("low", "Low End", new float[] {6, 5, 3.5f, 1.5f, 0, 0, 0.5f, 0.5f, 0, 0}, 12, 8, 28, 12, 72),
        preset("focus", "Focus", new float[] {-2, -1, 0, 1, 2, 3, 2.5f, 1, 0, -1}, 46, 0, 16, 0, 8),
        preset("rock", "Rock", new float[] {3, 2.5f, 1, 0, -0.5f, 1, 2.5f, 3, 2, 1.5f}, 40, 12, 46, 28, 40),
        preset("metal", "Metal", new float[] {4, 3, 0.5f, -1, -1.5f, 0.5f, 3, 4.5f, 3.5f, 2}, 48, 8, 62, 22, 48),
        preset("screamo", "Screamo", new float[] {2, 1, -1, -2, 1, 3.5f, 5, 4, 2.5f, 1}, 62, 6, 40, 18, 22),
        preset("seventies", "70s", new float[] {3.5f, 2.5f, 1, 0.5f, 0, 0.5f, 1, 0.5f, -1, -2}, 22, 28, 24, 20, 36),
        preset("eighties", "80s", new float[] {2, 1, 0, 1.5f, 2, 1, 2.5f, 3.5f, 3, 2}, 36, 34, 38, 48, 28),
        preset("nineties", "90s", new float[] {4, 3, 1.5f, 0, -1, 0.5f, 1.5f, 2, 1.5f, 0.5f}, 28, 14, 44, 18, 52),
        preset("kpop", "K-Pop", new float[] {2.5f, 2, 0.5f, 0, 1, 2.5f, 3.5f, 4, 3.5f, 2.5f}, 58, 18, 36, 42, 30),
        preset("hiphop", "Hip-Hop", new float[] {6, 5, 2.5f, 0.5f, -1, 0, 1, 1.5f, 1, 0}, 18, 10, 40, 22, 70),
        preset("rnb", "R&B", new float[] {3, 2.5f, 1.5f, 0.5f, 0, 1.5f, 2, 1.5f, 1, 0.5f}, 32, 22, 28, 30, 44),
        preset("country", "Country", new float[] {1.5f, 1, 0.5f, 1, 2, 2.5f, 2, 1.5f, 1, 0}, 40, 16, 22, 14, 20),
        preset("instrumental", "Instrumental", new float[] {0.5f, 1, 1.5f, 0.5f, 0, 1, 2, 2.5f, 2, 1.5f}, 34, 30, 18, 36, 16),
        preset("jazz", "Jazz", new float[] {1, 0.5f, 0, 1, 1.5f, 1, 0.5f, 1.5f, 2, 1}, 24, 36, 14, 28, 18),
        preset("classical", "Classical", new float[] {0, 0, 0.5f, 1, 1.5f, 1, 0.5f, 1.5f, 2.5f, 2}, 20, 42, 8, 34, 8),
        preset("electronic", "Electronic", new float[] {5, 4, 2, 0, -1, 0.5f, 2, 3.5f, 4, 3}, 30, 24, 50, 56, 58),
        preset("acoustic", "Acoustic", new float[] {-1, -0.5f, 0.5f, 1.5f, 2, 2.5f, 2, 1.5f, 1, 0}, 36, 20, 12, 16, 10),
        preset("latin", "Latin", new float[] {3, 2, 1, 0, 0.5f, 2, 3, 2.5f, 2, 1}, 34, 18, 48, 32, 38),
        preset("podcast", "Podcast", new float[] {-4, -3, -1, 1, 3, 4, 3.5f, 1.5f, 0, -2}, 54, 2, 16, 0, 4),
        preset("warmth", "Warmth", new float[] {2.5f, 2, 1.5f, 1, 0.5f, 0, -0.5f, -1, -1.5f, -2}, 16, 24, 14, 12, 30),
        preset("treble", "Treble Boost", new float[] {-3, -2, -1, 0, 0.5f, 1.5f, 3, 4.5f, 5.5f, 4.5f}, 62, 6, 16, 18, 0),
    };

    private static Preset preset(String id, String name, float[] bands, int clarity, int ambience, int punch, int width, int bass) {
        return new Preset(id, name, bands, clarity, ambience, punch, width, bass);
    }

    static Preset byId(String id) {
        for (Preset preset : ALL) {
            if (preset.id.equals(id)) return preset;
        }
        return ALL[1];
    }

    static float[] freqsFor(int count) {
        return count >= 31 ? BANDS_31 : BANDS_10;
    }

    static float[] resample(float[] src, float[] srcHz, float[] dstHz) {
        float[] out = new float[dstHz.length];
        for (int i = 0; i < dstHz.length; i++) {
            out[i] = snap(sample(src, srcHz, dstHz[i]));
        }
        return out;
    }

    private static float sample(float[] src, float[] srcHz, float freq) {
        if (src.length == 0 || srcHz.length == 0) return 0f;
        double x = Math.log(freq);
        if (x <= Math.log(srcHz[0])) return src[0];
        int last = Math.min(src.length, srcHz.length) - 1;
        if (x >= Math.log(srcHz[last])) return src[last];
        int i = 1;
        while (i < last && Math.log(srcHz[i]) < x) i++;
        double a = Math.log(srcHz[i - 1]);
        double b = Math.log(srcHz[i]);
        float t = (float) ((x - a) / (b - a));
        return src[i - 1] * (1f - t) + src[i] * t;
    }

    /** Upper edge of each band. The effect applies a flat gain from the previous edge up to this one. */
    static float[] edges(float[] centers) {
        float[] out = new float[centers.length];
        for (int i = 0; i < centers.length - 1; i++) {
            out[i] = (float) Math.sqrt(centers[i] * centers[i + 1]);
        }
        if (centers.length > 0) out[centers.length - 1] = 48000f;
        return out;
    }

    /** Lowshelf at 80 Hz, matching the browser preview. gainDb is the shelf amount. */
    static float lowshelfDb(float freq, float gainDb) {
        if (Math.abs(gainDb) < 0.05f || freq <= 0f) return 0f;
        double fs = 48000.0;
        double a = Math.pow(10.0, gainDb / 40.0);
        double w0 = 2.0 * Math.PI * 80.0 / fs;
        double cos = Math.cos(w0);
        double sin = Math.sin(w0);
        double alpha = sin / (2.0 * 0.707);
        double two = 2.0 * Math.sqrt(a) * alpha;
        double b0 = a * (a + 1 - (a - 1) * cos + two);
        double b1 = 2 * a * (a - 1 - (a + 1) * cos);
        double b2 = a * (a + 1 - (a - 1) * cos - two);
        double a0 = a + 1 + (a - 1) * cos + two;
        double a1 = -2 * (a - 1 + (a + 1) * cos);
        double a2 = a + 1 + (a - 1) * cos - two;
        double w = 2.0 * Math.PI * freq / fs;
        double z1r = Math.cos(w);
        double z1i = -Math.sin(w);
        double z2r = Math.cos(2 * w);
        double z2i = -Math.sin(2 * w);
        double nb0 = b0 / a0;
        double nb1 = b1 / a0;
        double nb2 = b2 / a0;
        double na1 = a1 / a0;
        double na2 = a2 / a0;
        double numR = nb0 + nb1 * z1r + nb2 * z2r;
        double numI = nb1 * z1i + nb2 * z2i;
        double denR = 1 + na1 * z1r + na2 * z2r;
        double denI = na1 * z1i + na2 * z2i;
        double den = Math.sqrt(denR * denR + denI * denI);
        double mag = Math.sqrt(numR * numR + numI * numI) / (den == 0 ? 1 : den);
        return (float) (20.0 * Math.log10(Math.max(mag, 1e-6)));
    }

    private static float snap(float value) {
        float clamped = Math.max(-12f, Math.min(12f, value));
        return Math.round(clamped * 2f) / 2f;
    }

    private Profiles() {}
}
