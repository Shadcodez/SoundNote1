package com.sonara.eq;

import android.content.Context;

import java.io.BufferedInputStream;
import java.io.BufferedReader;
import java.io.DataInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** Packed AutoEq profiles, plus corrections the user imports. Off until one is chosen. */
final class AutoEq {
    static final int PEAK = 0;
    static final int LOW_SHELF = 1;
    static final int HIGH_SHELF = 2;

    static final class Filter {
        final int kind;
        final float freq;
        final float gain;
        final float q;

        Filter(int kind, float freq, float gain, float q) {
            this.kind = kind;
            this.freq = freq;
            this.gain = gain;
            this.q = q;
        }
    }

    static final class Entry {
        final String name;
        final float preamp;
        final float[] gains;
        final Filter[] filters;
        final float[] graphicHz;
        final float[] graphicDb;
        final String source;

        Entry(String name, float preamp, float[] gains) {
            this(name, preamp, gains, null, null, null, "");
        }

        Entry(String name, float preamp, float[] gains, Filter[] filters, float[] graphicHz, float[] graphicDb) {
            this(name, preamp, gains, filters, graphicHz, graphicDb, "");
        }

        Entry(String name, float preamp, float[] gains, Filter[] filters, float[] graphicHz, float[] graphicDb, String source) {
            this.name = name;
            this.preamp = preamp;
            this.gains = gains;
            this.filters = filters;
            this.graphicHz = graphicHz;
            this.graphicDb = graphicDb;
            this.source = source == null ? "" : source;
        }
    }

    private static Entry[] packed = new Entry[0];
    private static Entry[] custom = new Entry[0];
    private static Map<String, Entry> byName;
    private static boolean loaded;

    static void load(Context context) {
        if (loaded) return;
        loaded = true;
        packed = readPacked(context);
        custom = readCustom(context);
        reindex();
    }

    static int size() {
        return packed.length + custom.length;
    }

    static float addedDb(float freq, Entry entry) {
        if (entry == null) return 0f;
        if (entry.graphicHz != null) return Profiles.graphicDb(freq, entry.preamp, entry.graphicHz, entry.graphicDb);
        if (entry.filters != null) {
            double mag = Math.pow(10.0, entry.preamp / 20.0);
            for (Filter filter : entry.filters) {
                if (Math.abs(filter.gain) < 0.02f) continue;
                if (filter.kind == LOW_SHELF) mag *= shelf(freq, filter.freq, filter.gain, filter.q, false);
                else if (filter.kind == HIGH_SHELF) mag *= shelf(freq, filter.freq, filter.gain, filter.q, true);
                else mag *= peak(freq, filter.freq, filter.q, filter.gain);
            }
            return (float) (20.0 * Math.log10(Math.max(mag, 1e-6)));
        }
        return Profiles.correctionDb(freq, entry.preamp, entry.gains);
    }

    static Entry find(String name) {
        if (name == null || name.isEmpty()) return null;
        Map<String, Entry> map = byName;
        if (map != null) return map.get(name);
        for (Entry entry : custom) {
            if (entry.name.equals(name)) return entry;
        }
        for (Entry entry : packed) {
            if (entry.name.equals(name)) return entry;
        }
        return null;
    }

    static String matchDevice(String deviceName) {
        String compact = compact(deviceName);
        if (!strong(compact)) return null;
        String best = null;
        int bestScore = 0;
        best = consider(custom, compact, best, bestScore);
        bestScore = scoreOf(best, compact);
        for (Entry entry : packed) {
            int score = score(compact, entry.name);
            if (score > bestScore) {
                bestScore = score;
                best = entry.name;
            }
        }
        return bestScore >= 160 ? best : null;
    }

    static String compact(String value) {
        if (value == null) return "";
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < value.length(); i++) {
            char c = Character.toLowerCase(value.charAt(i));
            if (c >= 'a' && c <= 'z') out.append(c);
            else if (c >= '0' && c <= '9') out.append(c);
        }
        return out.toString();
    }

    private static String consider(Entry[] source, String compact, String best, int bestScore) {
        for (Entry entry : source) {
            int score = score(compact, entry.name);
            if (score > bestScore) {
                bestScore = score;
                best = entry.name;
            }
        }
        return best;
    }

    private static int scoreOf(String name, String compact) {
        return name == null ? 0 : score(compact, name);
    }

    private static int score(String deviceCompact, String entryName) {
        String base = entryName;
        int cut = base.indexOf(" · ");
        if (cut > 0) base = base.substring(0, cut);
        String entry = compact(base);
        if (entry.isEmpty() || deviceCompact.isEmpty()) return 0;
        if (entry.equals(deviceCompact)) return 300;
        if (entry.contains(deviceCompact)) {
            if (foreignDigit(entry, deviceCompact) || variantTail(entry, deviceCompact)) return 0;
            int extra = entry.length() - deviceCompact.length();
            if (extra > 16) return 0;
            return 220 - extra;
        }
        return 0;
    }

    private static boolean strong(String compact) {
        if (compact.length() >= 6) return true;
        if (compact.length() < 4) return false;
        for (int i = 0; i < compact.length(); i++) {
            if (compact.charAt(i) >= '0' && compact.charAt(i) <= '9') return true;
        }
        return false;
    }

    private static boolean foreignDigit(String entry, String device) {
        String entryDigits = digits(entry);
        String deviceDigits = digits(device);
        return !entryDigits.equals(deviceDigits);
    }

    private static String digits(String value) {
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            if (c >= '0' && c <= '9') out.append(c);
        }
        return out.toString();
    }

    private static boolean variantTail(String entry, String device) {
        int at = entry.indexOf(device);
        if (at < 0) return false;
        String rest = entry.substring(0, at) + entry.substring(at + device.length());
        return rest.contains("pro") || rest.contains("plus") || rest.contains("ultra")
            || rest.contains("max") || rest.contains("lite") || rest.contains("anc")
            || rest.endsWith("fe") || rest.endsWith("se");
    }

    static List<String> search(String query, int limit) {
        return search(query, "All", limit);
    }

    static List<String> search(String query, String filter, int limit) {
        String needle = query == null ? "" : query.trim().toLowerCase(Locale.US);
        String gate = filter == null || filter.isEmpty() ? "All" : filter;
        boolean typed = needle.length() >= 2;
        boolean gated = !"All".equals(gate);
        if (!typed && !gated) return Collections.emptyList();
        List<Scored> hits = new ArrayList<>();
        collect(custom, needle, gate, hits, limit);
        collect(packed, needle, gate, hits, limit);
        Collections.sort(hits, (a, b) -> a.rank == b.rank ? a.name.compareToIgnoreCase(b.name) : a.rank - b.rank);
        List<String> names = new ArrayList<>();
        for (Scored hit : hits) {
            if (names.size() >= limit) break;
            names.add(hit.name);
        }
        return names;
    }

    /** EqualizerAPO ParametricEQ or GraphicEQ text. Null if nothing usable was found. */
    static Entry parse(String name, String text) {
        if (text == null) return null;
        String trimmedName = name == null ? "" : name.trim();
        if (trimmedName.isEmpty()) trimmedName = "Imported";
        if (trimmedName.length() > 80) trimmedName = trimmedName.substring(0, 80);
        float preamp = 0f;
        List<Filter> filters = new ArrayList<>();
        List<Float> gHz = new ArrayList<>();
        List<Float> gDb = new ArrayList<>();
        for (String raw : text.split("\\r?\\n")) {
            String line = raw.trim();
            if (line.isEmpty() || line.startsWith("#")) continue;
            String lower = line.toLowerCase(Locale.US);
            if (lower.startsWith("preamp")) {
                Float value = firstNumber(line);
                if (value != null) preamp = value;
                continue;
            }
            int graphic = lower.indexOf("graphiceq:");
            if (graphic >= 0) {
                readGraphic(line.substring(graphic + "graphiceq:".length()), gHz, gDb);
                continue;
            }
            if (lower.startsWith("filter") && lower.contains(" on ")) {
                Filter filter = readFilter(line);
                if (filter != null && filters.size() < 20) filters.add(filter);
            }
        }
        if (!gHz.isEmpty()) {
            thin(gHz, gDb, 128);
            float[] hz = new float[gHz.size()];
            float[] db = new float[gDb.size()];
            for (int i = 0; i < hz.length; i++) {
                hz[i] = gHz.get(i);
                db[i] = gDb.get(i);
            }
            return new Entry(trimmedName, preamp, null, null, hz, db);
        }
        if (!filters.isEmpty()) {
            return new Entry(trimmedName, preamp, null, filters.toArray(new Filter[0]), null, null);
        }
        return null;
    }

    static void save(Context context, Entry entry) {
        if (entry == null || entry.name == null || entry.name.isEmpty()) return;
        List<Entry> next = new ArrayList<>();
        next.add(entry);
        for (Entry old : custom) {
            if (!old.name.equals(entry.name) && next.size() < 24) next.add(old);
        }
        custom = next.toArray(new Entry[0]);
        reindex();
        writeCustom(context);
    }

    private static void reindex() {
        HashMap<String, Entry> map = new HashMap<>();
        for (Entry entry : packed) {
            if (entry != null && entry.name != null) map.put(entry.name, entry);
        }
        for (Entry entry : custom) {
            if (entry != null && entry.name != null) map.put(entry.name, entry);
        }
        byName = map;
    }

    private static final class Scored {
        final String name;
        final int rank;

        Scored(String name, int rank) {
            this.name = name;
            this.rank = rank;
        }
    }

    private static void collect(Entry[] source, String needle, String gate, List<Scored> hits, int limit) {
        for (Entry entry : source) {
            if (!allows(entry, gate)) continue;
            String lower = entry.name.toLowerCase(Locale.US);
            int rank = rank(lower, needle);
            if (rank < 0) continue;
            hits.add(new Scored(entry.name, rank));
        }
    }

    private static int rank(String lower, String needle) {
        if (needle.isEmpty()) return 3;
        if (lower.startsWith(needle)) return 0;
        int at = lower.indexOf(needle);
        if (at < 0) return -1;
        if (at > 0 && (lower.charAt(at - 1) == ' ' || lower.charAt(at - 1) == '(')) return 1;
        return 2;
    }

    private static boolean allows(Entry entry, String gate) {
        if ("All".equals(gate)) return true;
        String lower = entry.name.toLowerCase(Locale.US);
        if ("Harman".equals(gate)) return lower.contains("harman");
        if ("Diffuse".equals(gate)) return lower.contains("diffuse");
        if (entry.source.equalsIgnoreCase(gate)) return true;
        return lower.contains(" · " + gate.toLowerCase(Locale.US));
    }

    private static Entry[] readPacked(Context context) {
        try (InputStream raw = context.getAssets().open("autoeq.bin");
             DataInputStream in = new DataInputStream(new BufferedInputStream(raw))) {
            byte[] magic = new byte[4];
            in.readFully(magic);
            int count = in.readUnsignedShort();
            if (magic[0] == 'S' && magic[1] == 'N' && magic[2] == 'Q' && magic[3] == '2') return readMixed(in, count);
            if (magic[0] == 'S' && magic[1] == 'N' && magic[2] == 'Q' && magic[3] == 'E') return readFixed(in, count);
            return new Entry[0];
        } catch (IOException ignored) {
            return new Entry[0];
        }
    }

    private static Entry[] readFixed(DataInputStream in, int count) throws IOException {
        Entry[] list = new Entry[count];
        for (int i = 0; i < count; i++) {
            int length = in.readUnsignedByte();
            byte[] nameBytes = new byte[length];
            in.readFully(nameBytes);
            float preamp = in.readShort() / 10f;
            float[] gains = new float[10];
            for (int b = 0; b < 10; b++) gains[b] = in.readShort() / 10f;
            list[i] = new Entry(new String(nameBytes, StandardCharsets.UTF_8), preamp, gains);
        }
        return list;
    }

    private static Entry[] readMixed(DataInputStream in, int count) throws IOException {
        Entry[] list = new Entry[count];
        for (int i = 0; i < count; i++) {
            int length = in.readUnsignedByte();
            byte[] nameBytes = new byte[length];
            in.readFully(nameBytes);
            int sourceLength = in.readUnsignedByte();
            byte[] sourceBytes = new byte[sourceLength];
            in.readFully(sourceBytes);
            float preamp = in.readShort() / 10f;
            String name = new String(nameBytes, StandardCharsets.UTF_8);
            String source = new String(sourceBytes, StandardCharsets.UTF_8);
            int kind = in.readUnsignedByte();
            if (kind == 1) {
                int n = in.readUnsignedByte();
                Filter[] filters = new Filter[n];
                for (int f = 0; f < n; f++) {
                    int filterKind = in.readUnsignedByte();
                    float freq = in.readUnsignedShort();
                    float gain = in.readShort() / 10f;
                    float q = in.readUnsignedShort() / 100f;
                    filters[f] = new Filter(filterKind, freq, gain, q);
                }
                list[i] = new Entry(name, preamp, null, filters, null, null, source);
            } else {
                float[] gains = new float[10];
                for (int b = 0; b < 10; b++) gains[b] = in.readShort() / 10f;
                list[i] = new Entry(name, preamp, gains, null, null, null, source);
            }
        }
        return list;
    }

    private static File file(Context context) {
        return new File(context.getFilesDir(), "autoeq-user.txt");
    }

    private static Entry[] readCustom(Context context) {
        File file = file(context);
        if (!file.exists()) return new Entry[0];
        List<Entry> list = new ArrayList<>();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(new FileInputStream(file), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null && list.size() < 24) {
                Entry entry = decode(line);
                if (entry != null) list.add(entry);
            }
        } catch (IOException ignored) {
            return new Entry[0];
        }
        return list.toArray(new Entry[0]);
    }

    private static void writeCustom(Context context) {
        StringBuilder out = new StringBuilder();
        for (Entry entry : custom) out.append(encode(entry)).append('\n');
        try (FileOutputStream stream = new FileOutputStream(file(context))) {
            stream.write(out.toString().getBytes(StandardCharsets.UTF_8));
        } catch (IOException ignored) {
            /* the in-memory copy still works until the next launch */
        }
    }

    private static String encode(Entry entry) {
        StringBuilder body = new StringBuilder();
        if (entry.graphicHz != null) {
            body.append("G");
            int n = Math.min(entry.graphicHz.length, entry.graphicDb.length);
            for (int i = 0; i < n; i++) {
                body.append(entry.graphicHz[i]).append(',').append(entry.graphicDb[i]);
                if (i + 1 < n) body.append(';');
            }
        } else if (entry.filters != null) {
            body.append("P");
            for (int i = 0; i < entry.filters.length; i++) {
                Filter filter = entry.filters[i];
                body.append(filter.kind).append(',').append(filter.freq).append(',').append(filter.gain).append(',').append(filter.q);
                if (i + 1 < entry.filters.length) body.append(';');
            }
        } else {
            body.append("B");
            if (entry.gains != null) {
                for (int i = 0; i < entry.gains.length; i++) {
                    if (i > 0) body.append(',');
                    body.append(entry.gains[i]);
                }
            }
        }
        return entry.name.replace('\t', ' ') + "\t" + entry.preamp + "\t" + body;
    }

    private static Entry decode(String line) {
        String[] parts = line.split("\t", 3);
        if (parts.length < 3 || parts[0].isEmpty()) return null;
        float preamp;
        try {
            preamp = Float.parseFloat(parts[1]);
        } catch (NumberFormatException ignored) {
            return null;
        }
        String body = parts[2];
        if (body.startsWith("G") && body.length() > 1) {
            String[] pairs = body.substring(1).split(";");
            float[] hz = new float[pairs.length];
            float[] db = new float[pairs.length];
            int n = 0;
            for (String pair : pairs) {
                String[] xy = pair.split(",");
                if (xy.length != 2) continue;
                try {
                    hz[n] = Float.parseFloat(xy[0]);
                    db[n] = Float.parseFloat(xy[1]);
                    n++;
                } catch (NumberFormatException ignored) {
                    /* skip a bad point */
                }
            }
            if (n == 0) return null;
            return new Entry(parts[0], preamp, null, null, copy(hz, n), copy(db, n));
        }
        if (body.startsWith("P") && body.length() > 1) {
            String[] rows = body.substring(1).split(";");
            List<Filter> filters = new ArrayList<>();
            for (String row : rows) {
                String[] xy = row.split(",");
                if (xy.length != 4) continue;
                try {
                    filters.add(new Filter(
                        Integer.parseInt(xy[0]),
                        Float.parseFloat(xy[1]),
                        Float.parseFloat(xy[2]),
                        Float.parseFloat(xy[3])
                    ));
                } catch (NumberFormatException ignored) {
                    /* skip a bad filter */
                }
            }
            if (filters.isEmpty()) return null;
            return new Entry(parts[0], preamp, null, filters.toArray(new Filter[0]), null, null);
        }
        return null;
    }

    private static float[] copy(float[] values, int n) {
        float[] out = new float[n];
        System.arraycopy(values, 0, out, 0, n);
        return out;
    }

    private static void readGraphic(String body, List<Float> hz, List<Float> db) {
        String[] pairs = body.split(";");
        for (String pair : pairs) {
            String[] xy = pair.trim().split("\\s+");
            if (xy.length < 2) continue;
            try {
                float freq = Float.parseFloat(xy[0]);
                float gain = Float.parseFloat(xy[1]);
                if (freq > 0f && hz.size() < 4000) {
                    hz.add(freq);
                    db.add(gain);
                }
            } catch (NumberFormatException ignored) {
                /* not a point */
            }
        }
    }

    private static void thin(List<Float> hz, List<Float> db, int cap) {
        if (hz.size() <= cap) return;
        int n = hz.size();
        List<Float> nextHz = new ArrayList<>();
        List<Float> nextDb = new ArrayList<>();
        for (int i = 0; i < cap; i++) {
            int index = (int) Math.round(i * (n - 1) / (double) (cap - 1));
            nextHz.add(hz.get(index));
            nextDb.add(db.get(index));
        }
        hz.clear();
        db.clear();
        hz.addAll(nextHz);
        db.addAll(nextDb);
    }

    private static Filter readFilter(String line) {
        String lower = line.toLowerCase(Locale.US);
        int kind = PEAK;
        if (lower.contains(" lsc ") || lower.contains(" ls ")) kind = LOW_SHELF;
        else if (lower.contains(" hsc ") || lower.contains(" hs ")) kind = HIGH_SHELF;
        else if (!lower.contains(" pk ") && !lower.contains(" peaking")) return null;
        Float freq = after(lower, line, "fc");
        Float gain = after(lower, line, "gain");
        Float q = after(lower, line, "q");
        if (freq == null || gain == null || freq <= 0f) return null;
        if (q == null || q <= 0f) q = 0.707f;
        return new Filter(kind, freq, gain, q);
    }

    private static Float after(String lower, String line, String key) {
        int at = lower.indexOf(" " + key + " ");
        if (at < 0) at = lower.indexOf(" " + key);
        if (at < 0) return null;
        return firstNumber(line.substring(Math.min(line.length(), at + key.length() + 1)));
    }

    private static Float firstNumber(String text) {
        int start = -1;
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (start < 0 && (c == '-' || c == '+' || (c >= '0' && c <= '9'))) start = i;
            else if (start >= 0 && c != '.' && (c < '0' || c > '9')) {
                return parse(text.substring(start, i));
            }
        }
        if (start >= 0) return parse(text.substring(start));
        return null;
    }

    private static Float parse(String text) {
        try {
            return Float.parseFloat(text);
        } catch (NumberFormatException ignored) {
            return null;
        }
    }

    private static double peak(double freq, double f0, double q, double gainDb) {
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

    private static double shelf(double freq, double f0, double gainDb, float q, boolean high) {
        if (Math.abs(gainDb) < 0.02) return 1;
        double amp = Math.pow(10.0, gainDb / 40.0);
        double w0 = 2.0 * Math.PI * f0 / 48000.0;
        double cos = Math.cos(w0);
        double alpha = Profiles.shelfAlpha(Math.sin(w0), amp, q);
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
}
