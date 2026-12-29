package com.sonara.eq;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.Drawable;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;

final class Appearance {
    static final class Look {
        final String name;
        final int bg;
        final int surface;
        final int fg;
        final int accent;
        final int edge;

        Look(String name, int bg, int surface, int fg, int accent, int edge) {
            this.name = name;
            this.bg = bg;
            this.surface = surface;
            this.fg = fg;
            this.accent = accent;
            this.edge = edge;
        }
    }

    static final Look[] LOOKS = {
        new Look("Studio", 0xFF101114, 0xFF1A1D22, 0xFFF2EFE9, 0xFFE8A04A, 0),
        new Look("Paper", 0xFFF3EFE6, 0xFFFFFDF8, 0xFF1C1915, 0xFFB86B1A, 0),
        new Look("Ink", 0xFF0A0A0A, 0xFF161616, 0xFFF4F4F4, 0xFFD0D0D0, 0),
        new Look("Neon", 0xFF070707, 0xFF141414, 0xFFFFF7F0, 0xFFFF6A00, 0xFFFF6A00),
        new Look("Brass", 0xFFF4EAD8, 0xFFFFF8EE, 0xFF2A1C12, 0xFF7C5424, 0xFFB08D57),
        new Look("Mint", 0xFF313338, 0xFF3F4248, 0xFFF2F3F5, 0xFF3DDEC8, 0),
        new Look("Retrowave", 0xFF0C0618, 0xFF1A0D2E, 0xFFF7E9FF, 0xFFFF4ECD, 0xFF3DE0FF),
        new Look("Winter Sunrise", 0xFF12161C, 0xFF1E242C, 0xFFF6F1EA, 0xFFE99258, 0xFFD7B08A),
    };

    String theme = "Studio";
    int veil = 20;
    int panels = 0;
    boolean custom;
    int bgColor;
    int surfaceColor;
    int fgColor;
    int accentColor;
    int headerColor;
    int subColor;
    int infoColor;
    int edgeColor;
    boolean edgeOn;

    static Appearance load(Context context) {
        SharedPreferences prefs = context.getSharedPreferences("sonara-ui", Context.MODE_PRIVATE);
        Appearance appearance = new Appearance();
        appearance.theme = prefs.getString("theme", "Studio");
        if ("Pine".equals(appearance.theme)) appearance.theme = "Neon";
        if ("Ember".equals(appearance.theme)) appearance.theme = "Brass";
        appearance.veil = Math.max(0, Math.min(100, prefs.getInt("veil", 20)));
        appearance.panels = Math.max(0, Math.min(100, prefs.getInt("panels", 0)));
        appearance.custom = prefs.getBoolean("custom", false);
        appearance.bgColor = prefs.getInt("bg", 0xFF101114);
        appearance.surfaceColor = prefs.getInt("surface", 0xFF1A1D22);
        appearance.fgColor = prefs.getInt("fg", 0xFFF2EFE9);
        appearance.accentColor = prefs.getInt("accent", 0xFFE8A04A);
        appearance.headerColor = prefs.getInt("header", 0);
        appearance.subColor = prefs.getInt("sub", 0);
        appearance.infoColor = prefs.getInt("info", 0);
        appearance.edgeColor = prefs.getInt("edge", 0);
        appearance.edgeOn = prefs.getBoolean("edgeOn", false);
        if (appearance.custom) {
            if (appearance.headerColor == 0) appearance.headerColor = appearance.fgColor;
            if (appearance.subColor == 0) appearance.subColor = mix(appearance.fgColor, appearance.bgColor, 0.45f);
            if (appearance.infoColor == 0) appearance.infoColor = appearance.fgColor;
            if (appearance.edgeColor == 0) appearance.edgeColor = mix(appearance.surfaceColor, appearance.fgColor, 0.22f);
        }
        return appearance;
    }

    void save(Context context) {
        context.getSharedPreferences("sonara-ui", Context.MODE_PRIVATE)
            .edit()
            .putString("theme", theme)
            .putInt("veil", veil)
            .putInt("panels", panels)
            .putBoolean("custom", custom)
            .putInt("bg", bgColor)
            .putInt("surface", surfaceColor)
            .putInt("fg", fgColor)
            .putInt("accent", accentColor)
            .putInt("header", headerColor)
            .putInt("sub", subColor)
            .putInt("info", infoColor)
            .putInt("edge", edgeColor)
            .putBoolean("edgeOn", edgeOn)
            .apply();
    }

    Look look() {
        if (custom) return new Look("Custom", bgColor, surfaceColor, fgColor, accentColor, edgeOn ? edgeColor : 0);
        for (Look look : LOOKS) {
            if (look.name.equals(theme)) return look;
        }
        return LOOKS[0];
    }

    int textHeader() {
        return custom ? headerColor : look().fg;
    }

    int textSub() {
        if (custom) return subColor;
        Look look = look();
        return mix(look.fg, look.bg, 0.45f);
    }

    int textInfo() {
        return custom ? infoColor : look().fg;
    }

    int textEdge() {
        if (custom && edgeOn) return edgeColor;
        Look look = look();
        if (!custom && look.edge != 0) return look.edge;
        Look base = custom ? new Look("Custom", bgColor, surfaceColor, fgColor, accentColor, 0) : look;
        return mix(base.surface, base.fg, 0.22f);
    }

    void beginCustom() {
        if (custom) return;
        Look look = look();
        bgColor = look.bg;
        surfaceColor = look.surface;
        fgColor = look.fg;
        accentColor = look.accent;
        headerColor = look.fg;
        subColor = mix(look.fg, look.bg, 0.45f);
        infoColor = look.fg;
        edgeColor = look.edge != 0 ? look.edge : mix(look.surface, look.fg, 0.22f);
        edgeOn = look.edge != 0;
    }

    boolean open(Context context, String key, boolean fallback) {
        SharedPreferences prefs = context.getSharedPreferences("sonara-ui", Context.MODE_PRIVATE);
        return prefs.getBoolean("open-" + key, fallback);
    }

    void setOpen(Context context, String key, boolean open) {
        context.getSharedPreferences("sonara-ui", Context.MODE_PRIVATE)
            .edit()
            .putBoolean("open-" + key, open)
            .apply();
    }

    static File wallpaperFile(Context context) {
        return new File(context.getFilesDir(), "wallpaper.jpg");
    }

    static void applyThemeWall(Context context, String theme) {
        SharedPreferences prefs = context.getSharedPreferences("sonara-ui", Context.MODE_PRIVATE);
        String source = prefs.getString("wallSource", "");
        String next = "Winter Sunrise".equals(theme) ? "winter" : "Retrowave".equals(theme) ? "retro" : "";
        if (next.isEmpty()) {
            if ("winter".equals(source) || "retro".equals(source)) {
                wallpaperFile(context).delete();
                prefs.edit().putString("wallSource", "").apply();
            }
            return;
        }
        String asset = "winter".equals(next) ? "wall-winter.jpg" : "wall-retro.jpg";
        try (InputStream in = context.getAssets().open(asset);
             FileOutputStream out = new FileOutputStream(wallpaperFile(context))) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) >= 0) {
                if (n > 0) out.write(buf, 0, n);
            }
        } catch (IOException ignored) {
            return;
        }
        prefs.edit().putString("wallSource", next).apply();
    }

    static void markUserWall(Context context) {
        context.getSharedPreferences("sonara-ui", Context.MODE_PRIVATE).edit().putString("wallSource", "user").apply();
    }

    static void clearWall(Context context) {
        wallpaperFile(context).delete();
        context.getSharedPreferences("sonara-ui", Context.MODE_PRIVATE).edit().putString("wallSource", "").apply();
    }

    static Drawable background(Context context, int bg, int veil) {
        File file = wallpaperFile(context);
        if (!file.exists()) return new ColorDrawable(bg);
        Bitmap bitmap = BitmapFactory.decodeFile(file.getAbsolutePath());
        if (bitmap == null) return new ColorDrawable(bg);
        int width = Math.min(bitmap.getWidth(), 1080);
        int height = Math.max(1, bitmap.getHeight() * width / bitmap.getWidth());
        Bitmap scaled = Bitmap.createScaledBitmap(bitmap, width, height, true);
        Bitmap out = scaled.copy(Bitmap.Config.ARGB_8888, true);
        if (scaled != bitmap) scaled.recycle();
        bitmap.recycle();
        int cover = Math.round(255f * (1f - veil / 100f));
        new Canvas(out).drawColor((cover << 24) | (bg & 0x00FFFFFF));
        return new BitmapDrawable(context.getResources(), out);
    }

    static int mix(int a, int b, float t) {
        int ar = (a >> 16) & 0xff, ag = (a >> 8) & 0xff, ab = a & 0xff;
        int br = (b >> 16) & 0xff, bg = (b >> 8) & 0xff, bb = b & 0xff;
        int r = Math.round(ar + (br - ar) * t);
        int g = Math.round(ag + (bg - ag) * t);
        int bl = Math.round(ab + (bb - ab) * t);
        return 0xFF000000 | (r << 16) | (g << 8) | bl;
    }
}
