package com.sonara.eq;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.view.View;

/** The same EQ response curve the browser console draws. */
public final class ResponseView extends View {
    private final Paint grid = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint glow = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint line = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path path = new Path();
    private float[] bands = new float[0];
    private float[] centers = new float[0];
    private float q = 1.4f;
    private int bass;
    private int clarity;
    private boolean autoOn;
    private AutoEq.Entry autoEntry;
    private boolean useBands = true;
    private float loudPhon = -1f;
    private int autoStrength = 100;
    private String signature = "Reference";

    public ResponseView(Context context) {
        super(context);
        grid.setStyle(Paint.Style.STROKE);
        grid.setStrokeWidth(1f);
        grid.setColor(0x33FFFFFF);
        glow.setStyle(Paint.Style.STROKE);
        glow.setStrokeWidth(10f);
        glow.setStrokeCap(Paint.Cap.ROUND);
        glow.setStrokeJoin(Paint.Join.ROUND);
        line.setStyle(Paint.Style.STROKE);
        line.setStrokeWidth(3.5f);
        line.setStrokeCap(Paint.Cap.ROUND);
        line.setStrokeJoin(Paint.Join.ROUND);
    }

    void setAccent(int color) {
        glow.setColor((0x55 << 24) | (color & 0x00FFFFFF));
        line.setColor(color);
        invalidate();
    }

    void setCurve(float[] bands, float[] centers, float q, int bass, int clarity, boolean useBands) {
        this.bands = bands;
        this.centers = centers;
        this.q = q;
        this.bass = bass;
        this.clarity = clarity;
        this.useBands = useBands;
        invalidate();
    }

    void setAuto(boolean on, AutoEq.Entry entry, float loudPhon, int strength, String signature) {
        this.autoOn = on;
        this.autoEntry = entry;
        this.loudPhon = loudPhon;
        this.autoStrength = Math.max(0, Math.min(100, strength));
        this.signature = signature == null ? "Reference" : signature;
        invalidate();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        float width = getWidth();
        float height = getHeight();
        if (width < 2 || height < 2) return;
        float mid = yOf(0, height);
        canvas.drawLine(0, mid, width, mid, grid);
        path.rewind();
        int points = 72;
        for (int i = 0; i < points; i++) {
            double freq = 24 * Math.pow(20000.0 / 24.0, i / (double) (points - 1));
            float db = (float) responseDb(freq);
            float x = (float) (Math.log(freq / 24.0) / Math.log(20000.0 / 24.0) * width);
            float y = yOf(db, height);
            if (i == 0) path.moveTo(x, y);
            else path.lineTo(x, y);
        }
        canvas.drawPath(path, glow);
        canvas.drawPath(path, line);
    }

    private float yOf(float db, float height) {
        float clamped = Math.max(-12f, Math.min(12f, db));
        return ((12f - clamped) / 24f) * height;
    }

    private double responseDb(double freq) {
        float bassDb = bass * 0.1f;
        float clarityDb = clarity * Profiles.CLARITY_DB / 100f;
        float[] gains = useBands ? bands : new float[bands.length];
        double db = Profiles.targetDb((float) freq, gains, centers, q, bassDb, clarityDb);
        if (autoOn) {
            if (autoEntry != null) db += AutoEq.addedDb((float) freq, autoEntry) * (autoStrength / 100.0);
            db += Profiles.signatureDb((float) freq, signature);
        }
        if (loudPhon >= 0f) db += Profiles.loudnessDb((float) freq, loudPhon, 80f);
        return db;
    }
}
