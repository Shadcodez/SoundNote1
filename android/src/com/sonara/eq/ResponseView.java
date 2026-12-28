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

    void setCurve(float[] bands, float[] centers, float q, int bass) {
        this.bands = bands;
        this.centers = centers;
        this.q = q;
        this.bass = bass;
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
        double mag = magnitude(lowshelf(80, (bass / 100.0) * 10.0), freq);
        int count = Math.min(bands.length, centers.length);
        for (int i = 0; i < count; i++) {
            mag *= magnitude(peaking(centers[i], q, bands[i]), freq);
        }
        return 20.0 * Math.log10(Math.max(mag, 1e-6));
    }

    private static double[] peaking(double f0, double q, double gainDb) {
        double fs = 48000;
        double A = Math.pow(10, gainDb / 40.0);
        double w0 = 2 * Math.PI * f0 / fs;
        double cos = Math.cos(w0);
        double alpha = Math.sin(w0) / (2 * q);
        double b0 = 1 + alpha * A;
        double b1 = -2 * cos;
        double b2 = 1 - alpha * A;
        double a0 = 1 + alpha / A;
        return new double[] {b0 / a0, b1 / a0, b2 / a0, b1 / a0, (1 - alpha / A) / a0};
    }

    private static double[] lowshelf(double f0, double gainDb) {
        double fs = 48000;
        double A = Math.pow(10, gainDb / 40.0);
        double w0 = 2 * Math.PI * f0 / fs;
        double cos = Math.cos(w0);
        double alpha = Math.sin(w0) / (2 * 0.707);
        double two = 2 * Math.sqrt(A) * alpha;
        double b0 = A * (A + 1 - (A - 1) * cos + two);
        double b1 = 2 * A * (A - 1 - (A + 1) * cos);
        double b2 = A * (A + 1 - (A - 1) * cos - two);
        double a0 = A + 1 + (A - 1) * cos + two;
        double a1 = -2 * (A - 1 + (A + 1) * cos);
        double a2 = A + 1 + (A - 1) * cos - two;
        return new double[] {b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0};
    }

    private static double magnitude(double[] c, double freq) {
        double fs = 48000;
        double w = 2 * Math.PI * freq / fs;
        double z1r = Math.cos(w);
        double z1i = -Math.sin(w);
        double z2r = Math.cos(2 * w);
        double z2i = -Math.sin(2 * w);
        double numR = c[0] + c[1] * z1r + c[2] * z2r;
        double numI = c[1] * z1i + c[2] * z2i;
        double denR = 1 + c[3] * z1r + c[4] * z2r;
        double denI = c[3] * z1i + c[4] * z2i;
        double den = Math.sqrt(denR * denR + denI * denI);
        if (den == 0) den = 1;
        return Math.sqrt(numR * numR + numI * numI) / den;
    }
}
