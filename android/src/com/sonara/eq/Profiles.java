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

    static final float CLARITY_HZ = 8000f;
    /** High shelf at full Clarity, in dB. */
    static final float CLARITY_DB = 4f;

    /** Top edge of each engine slice. The last slice runs to 48 kHz. */
    static float[] sliceEdges(int count) {
        float[] edges = new float[count];
        double lo = 20.0;
        double hi = 20000.0;
        int last = count - 1;
        for (int i = 0; i < last; i++) {
            edges[i] = (float) (lo * Math.pow(hi / lo, (i + 1) / (double) count));
        }
        if (count > 0) edges[last] = 48000f;
        return edges;
    }

    /** Peaking bands plus the bass shelf and the clarity shelf, in dB at 48 kHz. */
    static float targetDb(float freq, float[] gains, float[] centers, float q, float bassDb, float clarityDb) {
        if (freq <= 0f) return 0f;
        double mag = shelfMag(freq, 80.0, bassDb, false) * shelfMag(freq, CLARITY_HZ, clarityDb, true);
        int n = Math.min(gains.length, centers.length);
        for (int i = 0; i < n; i++) {
            if (Math.abs(gains[i]) < 0.02f) continue;
            mag *= peakMag(freq, centers[i], q, gains[i]);
        }
        return (float) (20.0 * Math.log10(Math.max(mag, 1e-6)));
    }

    /** Fixed-band headphone correction, in dB. Ten octave peaking filters plus a preamp. */
    static float correctionDb(float freq, float preamp, float[] gains) {
        if (gains == null) return 0f;
        double mag = Math.pow(10.0, preamp / 20.0);
        float[] hz = {31f, 62f, 125f, 250f, 500f, 1000f, 2000f, 4000f, 8000f, 16000f};
        int n = Math.min(hz.length, gains.length);
        for (int i = 0; i < n; i++) {
            if (Math.abs(gains[i]) < 0.02f) continue;
            mag *= peakMag(freq, hz[i], 1.41, gains[i]);
        }
        return (float) (20.0 * Math.log10(Math.max(mag, 1e-6)));
    }

    /**
     * Peak of a unit impulse through the same filters, in dB.
     * A magnitude sweep misses the sample peak of a stacked shelf.
     */
    static float samplePeakDb(float[] gains, float[] centers, float q, float bassDb, float clarityDb, AutoEq.Entry auto) {
        java.util.ArrayList<Biquad> chain = new java.util.ArrayList<>();
        if (Math.abs(bassDb) >= 0.02f) chain.add(lowShelf(80.0, bassDb));
        if (Math.abs(clarityDb) >= 0.02f) chain.add(highShelf(CLARITY_HZ, clarityDb));
        int count = Math.min(gains.length, centers.length);
        for (int i = 0; i < count; i++) {
            if (Math.abs(gains[i]) < 0.02f) continue;
            chain.add(peak(centers[i], q, gains[i]));
        }
        if (auto != null && auto.graphicHz == null) {
            if (Math.abs(auto.preamp) >= 0.02f) chain.add(pureGain(auto.preamp));
            if (auto.filters != null) {
                for (AutoEq.Filter filter : auto.filters) {
                    if (Math.abs(filter.gain) < 0.02f) continue;
                    if (filter.kind == AutoEq.LOW_SHELF) chain.add(lowShelf(filter.freq, filter.gain));
                    else if (filter.kind == AutoEq.HIGH_SHELF) chain.add(highShelf(filter.freq, filter.gain));
                    else chain.add(peak(filter.freq, filter.q, filter.gain));
                }
            } else if (auto.gains != null) {
                float[] hz = {31f, 62f, 125f, 250f, 500f, 1000f, 2000f, 4000f, 8000f, 16000f};
                int bands = Math.min(hz.length, auto.gains.length);
                for (int i = 0; i < bands; i++) {
                    if (Math.abs(auto.gains[i]) < 0.02f) continue;
                    chain.add(peak(hz[i], 1.41, auto.gains[i]));
                }
            }
        }
        if (chain.isEmpty()) return 0f;
        float peak = 0f;
        for (int i = 0; i < 8192; i++) {
            double x = i == 0 ? 1.0 : 0.0;
            for (int b = 0; b < chain.size(); b++) x = chain.get(b).step(x);
            float abs = (float) Math.abs(x);
            if (abs > peak) peak = abs;
        }
        if (peak < 1e-6f) return -120f;
        return (float) (20.0 * Math.log10(peak));
    }

    static float graphicDb(float freq, float preamp, float[] hz, float[] db) {
        if (hz == null || db == null || hz.length == 0 || db.length == 0) return preamp;
        int n = Math.min(hz.length, db.length);
        if (freq <= hz[0]) return preamp + db[0];
        if (freq >= hz[n - 1]) return preamp + db[n - 1];
        double logF = Math.log(Math.max(freq, 1f));
        for (int i = 1; i < n; i++) {
            if (freq > hz[i]) continue;
            double a = Math.log(Math.max(hz[i - 1], 1f));
            double b = Math.log(Math.max(hz[i], 1f));
            double t = b <= a ? 0 : (logF - a) / (b - a);
            return preamp + (float) (db[i - 1] + (db[i] - db[i - 1]) * t);
        }
        return preamp + db[n - 1];
    }

    private static Biquad peak(double f0, double q, double gainDb) {
        double amp = Math.pow(10.0, gainDb / 40.0);
        double w0 = 2.0 * Math.PI * f0 / 48000.0;
        double cos = Math.cos(w0);
        double alpha = Math.sin(w0) / (2.0 * Math.max(q, 0.05));
        double b0 = 1 + alpha * amp;
        double b1 = -2 * cos;
        double b2 = 1 - alpha * amp;
        double a0 = 1 + alpha / amp;
        double a2 = 1 - alpha / amp;
        return new Biquad(b0, b1, b2, a0, b1, a2);
    }

    private static Biquad lowShelf(double f0, double gainDb) {
        return shelf(f0, gainDb, false);
    }

    private static Biquad highShelf(double f0, double gainDb) {
        return shelf(f0, gainDb, true);
    }

    private static Biquad shelf(double f0, double gainDb, boolean high) {
        double amp = Math.pow(10.0, gainDb / 40.0);
        double w0 = 2.0 * Math.PI * f0 / 48000.0;
        double cos = Math.cos(w0);
        double alpha = Math.sin(w0) / (2.0 * 0.707);
        double two = 2.0 * Math.sqrt(amp) * alpha;
        double b0;
        double b1;
        double b2;
        double a0;
        double a1;
        double a2;
        if (high) {
            b0 = amp * (amp + 1 + (amp - 1) * cos + two);
            b1 = -2 * amp * (amp - 1 + (amp + 1) * cos);
            b2 = amp * (amp + 1 + (amp - 1) * cos - two);
            a0 = amp + 1 - (amp - 1) * cos + two;
            a1 = 2 * (amp - 1 - (amp + 1) * cos);
            a2 = amp + 1 - (amp - 1) * cos - two;
        } else {
            b0 = amp * (amp + 1 - (amp - 1) * cos + two);
            b1 = 2 * amp * (amp - 1 - (amp + 1) * cos);
            b2 = amp * (amp + 1 - (amp - 1) * cos - two);
            a0 = amp + 1 + (amp - 1) * cos + two;
            a1 = -2 * (amp - 1 + (amp + 1) * cos);
            a2 = amp + 1 + (amp - 1) * cos - two;
        }
        return new Biquad(b0, b1, b2, a0, a1, a2);
    }

    private static Biquad pureGain(double gainDb) {
        double g = Math.pow(10.0, gainDb / 20.0);
        return new Biquad(g, 0, 0, 1, 0, 0);
    }

    private static final class Biquad {
        final double b0;
        final double b1;
        final double b2;
        final double a1;
        final double a2;
        double x1;
        double x2;
        double y1;
        double y2;

        Biquad(double b0, double b1, double b2, double a0, double a1, double a2) {
            this.b0 = b0 / a0;
            this.b1 = b1 / a0;
            this.b2 = b2 / a0;
            this.a1 = a1 / a0;
            this.a2 = a2 / a0;
        }

        double step(double x) {
            double y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
            x2 = x1;
            x1 = x;
            y2 = y1;
            y1 = y;
            return y;
        }
    }

    private static double peakMag(double freq, double f0, double q, double gainDb) {
        if (f0 <= 0 || q <= 0) return 1;
        double amp = Math.pow(10.0, gainDb / 40.0);
        double w0 = 2.0 * Math.PI * f0 / 48000.0;
        double cos = Math.cos(w0);
        double alpha = Math.sin(w0) / (2.0 * q);
        double b0 = 1 + alpha * amp;
        double b1 = -2 * cos;
        double b2 = 1 - alpha * amp;
        double a0 = 1 + alpha / amp;
        double a2 = 1 - alpha / amp;
        return mag(b0, b1, b2, a0, b1, a2, freq);
    }

    private static double shelfMag(double freq, double f0, double gainDb, boolean high) {
        if (Math.abs(gainDb) < 0.02) return 1;
        double amp = Math.pow(10.0, gainDb / 40.0);
        double w0 = 2.0 * Math.PI * f0 / 48000.0;
        double cos = Math.cos(w0);
        double alpha = Math.sin(w0) / (2.0 * 0.707);
        double two = 2.0 * Math.sqrt(amp) * alpha;
        double b0;
        double b1;
        double b2;
        double a0;
        double a1;
        double a2;
        if (high) {
            b0 = amp * (amp + 1 + (amp - 1) * cos + two);
            b1 = -2 * amp * (amp - 1 + (amp + 1) * cos);
            b2 = amp * (amp + 1 + (amp - 1) * cos - two);
            a0 = amp + 1 - (amp - 1) * cos + two;
            a1 = 2 * (amp - 1 - (amp + 1) * cos);
            a2 = amp + 1 - (amp - 1) * cos - two;
        } else {
            b0 = amp * (amp + 1 - (amp - 1) * cos + two);
            b1 = 2 * amp * (amp - 1 - (amp + 1) * cos);
            b2 = amp * (amp + 1 - (amp - 1) * cos - two);
            a0 = amp + 1 + (amp - 1) * cos + two;
            a1 = -2 * (amp - 1 + (amp + 1) * cos);
            a2 = amp + 1 + (amp - 1) * cos - two;
        }
        return mag(b0, b1, b2, a0, a1, a2, freq);
    }

    private static double mag(double b0, double b1, double b2, double a0, double a1, double a2, double freq) {
        double nb0 = b0 / a0;
        double nb1 = b1 / a0;
        double nb2 = b2 / a0;
        double na1 = a1 / a0;
        double na2 = a2 / a0;
        double w = 2.0 * Math.PI * freq / 48000.0;
        double z1r = Math.cos(w);
        double z1i = -Math.sin(w);
        double z2r = Math.cos(2 * w);
        double z2i = -Math.sin(2 * w);
        double numR = nb0 + nb1 * z1r + nb2 * z2r;
        double numI = nb1 * z1i + nb2 * z2i;
        double denR = 1 + na1 * z1r + na2 * z2r;
        double denI = na1 * z1i + na2 * z2i;
        double den = Math.sqrt(denR * denR + denI * denI);
        if (den == 0) den = 1;
        return Math.sqrt(numR * numR + numI * numI) / den;
    }

    private static float snap(float value) {
        float clamped = Math.max(-12f, Math.min(12f, value));
        return Math.round(clamped * 2f) / 2f;
    }

    private Profiles() {}
}
