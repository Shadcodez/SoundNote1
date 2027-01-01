package com.sonara.eq;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** Saved sound profiles. A JSON file can move them to another phone without replacing what is already there. */
final class Library {
    static final int LIMIT = 40;

    static final class Snap {
        final String id;
        final String name;
        final int bandCount;
        final float[] bands;
        final int clarity;
        final int ambience;
        final int punch;
        final int width;
        final int bass;
        final boolean autoOn;
        final String autoName;
        final int autoStrength;
        final String signature;
        final boolean autoStack;
        final boolean fine;
        final boolean loudOn;
        final int loudRef;

        Snap(String id, String name, int bandCount, float[] bands, int clarity, int ambience, int punch, int width, int bass, boolean autoOn, String autoName, int autoStrength, String signature, boolean autoStack, boolean fine, boolean loudOn, int loudRef) {
            this.id = id;
            this.name = name;
            this.bandCount = bandCount >= 31 ? 31 : 10;
            this.bands = bands;
            this.clarity = clamp(clarity);
            this.ambience = clamp(ambience);
            this.punch = clamp(punch);
            this.width = clamp(width);
            this.bass = clamp(bass);
            this.autoOn = autoOn;
            this.autoName = autoName == null ? "" : autoName;
            this.autoStrength = clamp(autoStrength);
            this.signature = Profiles.signatureName(signature);
            this.autoStack = autoStack;
            this.fine = fine;
            this.loudOn = loudOn;
            this.loudRef = Math.max(40, Math.min(100, loudRef));
        }
    }

    static final class Pin {
        final String id;
        final String name;

        Pin(String id, String name) {
            this.id = id;
            this.name = name;
        }
    }

    static Snap capture(Prefs prefs, String name) {
        String title = clean(name);
        if (title.isEmpty()) title = "Profile";
        float[] bands = new float[prefs.bands.length];
        System.arraycopy(prefs.bands, 0, bands, 0, bands.length);
        return new Snap(
            "mine-" + System.currentTimeMillis(),
            title,
            prefs.bandCount,
            bands,
            prefs.clarity,
            prefs.ambience,
            prefs.punch,
            prefs.width,
            prefs.bass,
            prefs.autoOn,
            prefs.autoName,
            prefs.autoStrength,
            prefs.signature,
            prefs.autoStack,
            prefs.fine,
            prefs.loudOn,
            prefs.loudRef
        );
    }

    static List<Snap> all(Context context) {
        return new ArrayList<>(read(context));
    }

    static Snap find(Context context, String id) {
        if (id == null) return null;
        for (Snap snap : read(context)) {
            if (snap.id.equals(id)) return snap;
        }
        return null;
    }

    static String nameOf(Context context, String id) {
        Snap snap = find(context, id);
        return snap == null ? null : snap.name;
    }

    static void add(Context context, Snap snap) {
        if (snap == null) return;
        List<Snap> list = read(context);
        list.add(0, snap);
        while (list.size() > LIMIT) list.remove(list.size() - 1);
        write(context, list);
    }

    static void delete(Context context, String id) {
        List<Snap> list = read(context);
        for (int i = list.size() - 1; i >= 0; i--) {
            if (list.get(i).id.equals(id)) list.remove(i);
        }
        write(context, list);
        List<String> recent = recentIds(context);
        recent.remove(id);
        writeRecent(context, recent);
    }

    /** @return how many were added, or -1 if the text was not a profile file. */
    static int importJson(Context context, String text) {
        List<Snap> incoming = parseDocument(text);
        if (incoming == null) return -1;
        List<Snap> list = read(context);
        int added = 0;
        for (Snap snap : incoming) {
            if (list.size() >= LIMIT) break;
            if (snap.id == null || Profiles.isBuiltin(snap.id) || findIn(list, snap.id) != null) continue;
            list.add(snap);
            added++;
        }
        if (added > 0) write(context, list);
        return added;
    }

    static String exportJson(Context context) {
        try {
            JSONObject root = new JSONObject();
            root.put("soundnote", 1);
            JSONArray profiles = new JSONArray();
            for (Snap snap : read(context)) profiles.put(toJson(snap));
            root.put("profiles", profiles);
            return root.toString(2);
        } catch (JSONException ignored) {
            return "{\"soundnote\":1,\"profiles\":[]}";
        }
    }

    static void touch(Context context, String id) {
        if (id == null || id.isEmpty() || "custom".equals(id)) return;
        if (!Profiles.isBuiltin(id) && find(context, id) == null) return;
        List<String> recent = recentIds(context);
        recent.remove(id);
        recent.add(0, id);
        while (recent.size() > 3) recent.remove(recent.size() - 1);
        writeRecent(context, recent);
    }

    static List<Pin> recent(Context context) {
        List<Pin> pins = new ArrayList<>();
        for (String id : recentIds(context)) {
            String name = nameOf(context, id);
            if (name == null && Profiles.isBuiltin(id)) name = Profiles.byId(id).name;
            if (name == null) continue;
            pins.add(new Pin(id, name));
            if (pins.size() == 3) break;
        }
        return pins;
    }

    private static Snap findIn(List<Snap> list, String id) {
        for (Snap snap : list) {
            if (snap.id.equals(id)) return snap;
        }
        return null;
    }

    private static List<Snap> read(Context context) {
        String raw = context.getSharedPreferences("sonara", Context.MODE_PRIVATE).getString("library", "[]");
        List<Snap> list = new ArrayList<>();
        try {
            JSONArray array = new JSONArray(raw == null ? "[]" : raw);
            for (int i = 0; i < array.length(); i++) {
                Snap snap = fromJson(array.optJSONObject(i));
                if (snap != null) list.add(snap);
            }
        } catch (JSONException ignored) {
            return list;
        }
        return list;
    }

    private static void write(Context context, List<Snap> list) {
        JSONArray array = new JSONArray();
        for (Snap snap : list) {
            try {
                array.put(toJson(snap));
            } catch (JSONException ignored) {
                /* skip one broken row */
            }
        }
        context.getSharedPreferences("sonara", Context.MODE_PRIVATE).edit().putString("library", array.toString()).commit();
    }

    private static List<String> recentIds(Context context) {
        String raw = context.getSharedPreferences("sonara", Context.MODE_PRIVATE).getString("recentIds", "");
        List<String> ids = new ArrayList<>();
        if (raw == null || raw.isEmpty()) return ids;
        for (String part : raw.split(",")) {
            if (!part.isEmpty() && !ids.contains(part)) ids.add(part);
        }
        return ids;
    }

    private static void writeRecent(Context context, List<String> ids) {
        StringBuilder raw = new StringBuilder();
        for (int i = 0; i < ids.size() && i < 3; i++) {
            if (raw.length() > 0) raw.append(',');
            raw.append(ids.get(i));
        }
        context.getSharedPreferences("sonara", Context.MODE_PRIVATE).edit().putString("recentIds", raw.toString()).commit();
    }

    private static List<Snap> parseDocument(String text) {
        if (text == null) return null;
        String trimmed = text.trim();
        if (trimmed.startsWith("\uFEFF")) trimmed = trimmed.substring(1).trim();
        try {
            JSONArray array;
            if (trimmed.startsWith("[")) array = new JSONArray(trimmed);
            else array = new JSONObject(trimmed).optJSONArray("profiles");
            if (array == null) return null;
            List<Snap> list = new ArrayList<>();
            for (int i = 0; i < array.length(); i++) {
                Snap snap = fromJson(array.optJSONObject(i));
                if (snap != null) list.add(snap);
            }
            return list;
        } catch (JSONException ignored) {
            return null;
        }
    }

    private static JSONObject toJson(Snap snap) throws JSONException {
        JSONObject row = new JSONObject();
        row.put("id", snap.id);
        row.put("name", snap.name);
        row.put("bandCount", snap.bandCount);
        JSONArray bands = new JSONArray();
        for (float band : snap.bands) bands.put(Math.round(band * 10f) / 10.0);
        row.put("bands", bands);
        JSONObject effects = new JSONObject();
        effects.put("clarity", snap.clarity);
        effects.put("ambience", snap.ambience);
        effects.put("punch", snap.punch);
        effects.put("width", snap.width);
        effects.put("bass", snap.bass);
        row.put("effects", effects);
        row.put("autoOn", snap.autoOn);
        row.put("autoName", snap.autoName);
        row.put("autoStrength", snap.autoStrength);
        row.put("signature", snap.signature);
        row.put("autoStack", snap.autoStack);
        row.put("fine", snap.fine);
        row.put("loudOn", snap.loudOn);
        row.put("loudRef", snap.loudRef);
        return row;
    }

    private static Snap fromJson(JSONObject row) {
        if (row == null) return null;
        String name = clean(row.optString("name", ""));
        String id = row.optString("id", "").trim();
        if (name.isEmpty() || id.isEmpty() || Profiles.isBuiltin(id)) return null;
        if (id.length() > 40) id = id.substring(0, 40);
        JSONArray bands = row.optJSONArray("bands");
        if (bands == null) return null;
        int count = row.optInt("bandCount", bands.length() >= 31 ? 31 : 10) >= 31 ? 31 : 10;
        int need = count == 31 ? 31 : 10;
        if (bands.length() < need) return null;
        float[] gains = new float[need];
        for (int i = 0; i < need; i++) {
            double value = bands.optDouble(i, Double.NaN);
            if (Double.isNaN(value)) return null;
            gains[i] = Math.max(-12f, Math.min(12f, (float) value));
        }
        JSONObject effects = row.optJSONObject("effects");
        if (effects == null) effects = new JSONObject();
        String autoName = row.optString("autoName", "");
        if (autoName.length() > 80) autoName = autoName.substring(0, 80);
        return new Snap(
            id,
            name,
            count,
            gains,
            effects.optInt("clarity", 0),
            effects.optInt("ambience", 0),
            effects.optInt("punch", 0),
            effects.optInt("width", 0),
            effects.optInt("bass", 0),
            row.optBoolean("autoOn", false),
            autoName,
            row.optInt("autoStrength", 100),
            row.optString("signature", "Reference"),
            row.optBoolean("autoStack", true),
            row.optBoolean("fine", false),
            row.optBoolean("loudOn", false),
            row.optInt("loudRef", 100)
        );
    }

    private static String clean(String name) {
        if (name == null) return "";
        String trimmed = name.replace('\n', ' ').replace('\r', ' ').trim();
        return trimmed.length() > 28 ? trimmed.substring(0, 28) : trimmed;
    }

    private static int clamp(int value) {
        return Math.max(0, Math.min(100, value));
    }
}
