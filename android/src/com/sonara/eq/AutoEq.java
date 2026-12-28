package com.sonara.eq;

import android.content.Context;

import java.io.BufferedInputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Packed AutoEq fixed-band profiles. Off unless the user picks one. */
final class AutoEq {
    static final class Entry {
        final String name;
        final float preamp;
        final float[] gains;

        Entry(String name, float preamp, float[] gains) {
            this.name = name;
            this.preamp = preamp;
            this.gains = gains;
        }
    }

    private static Entry[] entries = new Entry[0];
    private static boolean loaded;

    static void load(Context context) {
        if (loaded) return;
        loaded = true;
        try (InputStream raw = context.getAssets().open("autoeq.bin");
             DataInputStream in = new DataInputStream(new BufferedInputStream(raw))) {
            byte[] magic = new byte[4];
            in.readFully(magic);
            if (magic[0] != 'S' || magic[1] != 'N' || magic[2] != 'Q' || magic[3] != 'E') return;
            int count = in.readUnsignedShort();
            Entry[] list = new Entry[count];
            for (int i = 0; i < count; i++) {
                int length = in.readUnsignedByte();
                byte[] nameBytes = new byte[length];
                in.readFully(nameBytes);
                float preamp = in.readShort() / 10f;
                float[] gains = new float[10];
                for (int b = 0; b < 10; b++) gains[b] = in.readShort() / 10f;
                list[i] = new Entry(new String(nameBytes, "UTF-8"), preamp, gains);
            }
            entries = list;
        } catch (IOException ignored) {
            entries = new Entry[0];
        }
    }

    static int size() {
        return entries.length;
    }

    static Entry find(String name) {
        if (name == null || name.isEmpty()) return null;
        for (Entry entry : entries) {
            if (entry.name.equals(name)) return entry;
        }
        return null;
    }

    static List<String> search(String query, int limit) {
        if (query == null) return Collections.emptyList();
        String needle = query.trim().toLowerCase();
        if (needle.length() < 2) return Collections.emptyList();
        List<String> hits = new ArrayList<>();
        for (Entry entry : entries) {
            if (entry.name.toLowerCase().contains(needle)) {
                hits.add(entry.name);
                if (hits.size() >= limit) break;
            }
        }
        return hits;
    }
}
