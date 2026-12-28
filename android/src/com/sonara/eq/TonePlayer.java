package com.sonara.eq;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.os.Build;

/** Flat musical loop so the system equalizer can be heard on its own. */
final class TonePlayer {
    private final AudioManager audioManager;
    private AudioTrack track;
    private AudioFocusRequest focus;

    TonePlayer(Context context) {
        audioManager = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
    }

    boolean isPlaying() {
        return track != null && track.getPlayState() == AudioTrack.PLAYSTATE_PLAYING;
    }

    int sessionId() {
        return track == null ? 0 : track.getAudioSessionId();
    }

    synchronized void start() {
        if (isPlaying()) return;
        stop();
        int sampleRate = 48000;
        double beat = 0.6;
        int frames = (int) (sampleRate * beat * 8);
        short[] pcm = new short[frames * 2];
        int seed = 0x1234567;
        for (int i = 0; i < frames; i++) {
            double t = i / (double) sampleRate;
            double bar = t % (beat * 8);
            double step = bar % beat;
            double kick = 0;
            boolean onKick = step < 0.02 || Math.abs(bar - beat * 2) < 0.02 || Math.abs(bar - beat * 4) < 0.02 || Math.abs(bar - beat * 6) < 0.02;
            if (onKick || (bar > beat * 1.5 && bar < beat * 1.5 + 0.02) || (bar > beat * 3.5 && bar < beat * 3.5 + 0.02) || (bar > beat * 5.5 && bar < beat * 5.5 + 0.02) || (bar > beat * 7.5 && bar < beat * 7.5 + 0.02)) {
                double local = step < 0.22 ? step : 0.22;
                double env = Math.exp(-local * 14);
                kick = Math.sin(2 * Math.PI * (48 + 90 * Math.exp(-local * 18)) * local) * env * 0.55;
            }
            int note = (int) (bar / beat) % 8;
            double bassHz = new double[] {55, 55, 65.41, 82.41, 49, 55, 43.65, 82.41}[note];
            double bass = Math.sin(2 * Math.PI * bassHz * t) * 0.16;
            double chord = (Math.sin(2 * Math.PI * bassHz * 4 * t) + Math.sin(2 * Math.PI * bassHz * 5 * t) + Math.sin(2 * Math.PI * bassHz * 6 * t)) * 0.04;
            seed = seed * 1664525 + 1013904223;
            double hatEnv = step < 0.04 ? Math.exp(-step * 80) : 0;
            double hat = ((seed >>> 8) / (double) (1 << 24) * 2 - 1) * hatEnv * 0.08;
            double sample = Math.max(-1, Math.min(1, kick + bass + chord + hat));
            short value = (short) (sample * 28000);
            pcm[i * 2] = value;
            pcm[i * 2 + 1] = value;
        }

        int min = AudioTrack.getMinBufferSize(sampleRate, AudioFormat.CHANNEL_OUT_STEREO, AudioFormat.ENCODING_PCM_16BIT);
        track = new AudioTrack.Builder()
            .setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                .build())
            .setAudioFormat(new AudioFormat.Builder()
                .setSampleRate(sampleRate)
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setChannelMask(AudioFormat.CHANNEL_OUT_STEREO)
                .build())
            .setTransferMode(AudioTrack.MODE_STATIC)
            .setBufferSizeInBytes(Math.max(min, pcm.length * 2))
            .build();
        track.write(pcm, 0, pcm.length);
        track.setLoopPoints(0, frames, -1);
        if (Build.VERSION.SDK_INT >= 26) {
            focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                .setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build())
                .build();
            audioManager.requestAudioFocus(focus);
        }
        track.play();
    }

    synchronized void stop() {
        if (track != null) {
            try {
                track.pause();
                track.flush();
                track.release();
            } catch (RuntimeException ignored) {
                /* already released */
            }
            track = null;
        }
        if (focus != null && Build.VERSION.SDK_INT >= 26) {
            audioManager.abandonAudioFocusRequest(focus);
            focus = null;
        }
    }
}
