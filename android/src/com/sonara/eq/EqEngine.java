package com.sonara.eq;

import android.content.Context;
import android.media.AudioDeviceCallback;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.media.AudioPlaybackConfiguration;
import android.media.audiofx.AudioEffect;
import android.media.audiofx.BassBoost;
import android.media.audiofx.DynamicsProcessing;
import android.media.audiofx.Equalizer;
import android.media.audiofx.LoudnessEnhancer;
import android.media.audiofx.PresetReverb;
import android.media.audiofx.Virtualizer;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;

import java.util.ArrayList;
import java.util.List;

/**
 * Inserts SoundNote on Android's output mix (session 0), which is the path speaker,
 * wired, and non-offloaded Bluetooth audio all share.
 */
final class EqEngine {
    interface Listener {
        void onChanged();
    }

    static final class State {
        boolean attached;
        boolean hasControl;
        boolean offload;
        boolean bypass;
        boolean expander;
        float headroom;
        String route = "Speaker";
        String deviceId = "";
        String deviceName = "";
        String engine = "Starting";
        String detail = "";
    }

    private static final int SESSION = 0;
    private static final float[] Z10 = new float[10];
    private static final float[] Z31 = new float[31];
    private static final float[] MBC_HZ = {150, 500, 1600, 5000, 12000};
    /** Downward expansion. Lows open up; highs stay at 1 so they are not gated. */
    private static final float[] MBC_EXPAND = {4.0f, 2.2f, 1.2f, 1f, 1f};
    /** Gate sits under the hit and above the tail. -90 means the band is idle. */
    private static final float[] MBC_GATE = {-18f, -24f, -36f, -90f, -90f};
    /** Milliseconds. DynamicsProcessing rejects a seconds value here. */
    private static final float[] MBC_ATTACK = {3f, 4f, 8f, 10f, 10f};
    private static final float[] MBC_RELEASE = {55f, 70f, 90f, 100f, 100f};

    private final Context context;
    private final AudioManager audioManager;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final State state = new State();
    private final List<Listener> listeners = new ArrayList<>();

    private DynamicsProcessing dynamics;
    private Equalizer equalizer;
    private BassBoost bassBoost;
    private Virtualizer virtualizer;
    private LoudnessEnhancer loudness;
    private PresetReverb reverb;
    private Prefs current;
    private boolean open;
    private int boundCount = -1;
    private boolean mbcActive;
    private int sliceCount;
    private float preampDb;
    private int lastVolume = -1;
    private float loudPhon = 80f;
    private String cachedAuto = "\u0000";
    private AutoEq.Entry cachedEntry;

    private final AudioDeviceCallback devices = new AudioDeviceCallback() {
        @Override
        public void onAudioDevicesAdded(AudioDeviceInfo[] addedDevices) {
            scheduleRebind();
        }

        @Override
        public void onAudioDevicesRemoved(AudioDeviceInfo[] removedDevices) {
            scheduleRebind();
        }
    };

    private final Runnable rebind = new Runnable() {
        @Override
        public void run() {
            if (!open || current == null) return;
            releaseEffects();
            attachEffects(current);
            publish();
        }
    };

    private final Runnable watch = new Runnable() {
        @Override
        public void run() {
            if (!open) return;
            boolean offload = offloadActive();
            String previousId = state.deviceId;
            String route = describeRoute();
            boolean routeChanged = offload != state.offload || !route.equals(state.route) || !state.deviceId.equals(previousId);
            if (routeChanged) {
                state.offload = offload;
                state.route = route;
            }
            boolean loudChanged = current != null && current.loudOn && volumeMoved();
            if (loudChanged && !current.bypass) {
                if (dynamics != null) writeDynamics(dynamics, current);
                else if (equalizer != null) writeEqualizer(equalizer, current);
            }
            if (routeChanged || loudChanged) publish();
            handler.postDelayed(this, 1200);
        }
    };

    EqEngine(Context context) {
        this.context = context.getApplicationContext();
        AutoEq.load(this.context);
        this.audioManager = (AudioManager) this.context.getSystemService(Context.AUDIO_SERVICE);
    }

    State state() {
        return state;
    }

    void addListener(Listener listener) {
        if (!listeners.contains(listener)) listeners.add(listener);
    }

    void removeListener(Listener listener) {
        listeners.remove(listener);
    }

    void update(Prefs prefs) {
        cachedAuto = "\u0000";
        cachedEntry = null;
        current = prefs;
        if (!open) return;
        if (prefs.bypass) {
            releaseEffects();
            state.attached = false;
            state.hasControl = false;
            state.bypass = true;
            state.engine = "Bypassed";
            state.detail = "Original audio. Turn bypass off to hear SoundNote.";
            publish();
            return;
        }
        if (prefs.bandCount != boundCount) {
            releaseEffects();
            attachEffects(prefs);
            publish();
            return;
        }
        if (dynamics == null && equalizer == null) {
            attachEffects(prefs);
            publish();
            return;
        }
        if (dynamics != null && !writeDynamics(dynamics, prefs)) {
            release(dynamics);
            dynamics = null;
            mbcActive = false;
            attachEffects(prefs);
            publish();
            return;
        }
        if (equalizer != null) writeEqualizer(equalizer, prefs);
        writeSupport(prefs);
        state.bypass = false;
        state.attached = true;
        state.hasControl = controlHeld();
        state.engine = dynamics != null ? mixerLabel(prefs) : "Device equalizer";
        state.detail = state.hasControl ? supportDetail(prefs) : "Another app still has control of the system mix.";
        publish();
    }

    private boolean writeDynamics(DynamicsProcessing effect, Prefs prefs) {
        int slices = sliceCount > 0 ? sliceCount : 32;
        return writeDynamics(effect, prefs, slices);
    }

    private boolean writeDynamics(DynamicsProcessing effect, Prefs prefs, int slices) {
        try {
            float[] edges = Profiles.sliceEdges(slices);
            measure(prefs);
            float[] pre = sliceAverages(prefs, edges);
            float rawMax = 0f;
            float rawMin = 0f;
            for (float value : pre) {
                if (value > rawMax) rawMax = value;
                if (value < rawMin) rawMin = value;
            }
            boolean shift = rawMax > 22f || rawMin < -22f;
            for (int i = 0; i < edges.length; i++) {
                float band = shift ? pre[i] - preampDb : pre[i];
                effect.setPreEqBandAllChannelsTo(i, new DynamicsProcessing.EqBand(true, edges[i], clamp(band, -24f, 24f)));
            }
            effect.setPostEqBandAllChannelsTo(0, new DynamicsProcessing.EqBand(true, 48000f, 0f));
            effect.setInputGainAllChannelsTo(shift ? 0f : -preampDb);
            float punch = prefs.punch / 100f;
            if (mbcActive) writeMbc(effect, punch);
            effect.setLimiterAllChannelsTo(new DynamicsProcessing.Limiter(
                true, true, 0, 1f, 50f, 20f, -0.8f, 0f
            ));
            effect.setEnabled(true);
            return true;
        } catch (RuntimeException ignored) {
            return false;
        }
    }

    private void measure(Prefs prefs) {
        readVolume(prefs);
        int n = 128;
        float peak = 0f;
        for (int i = 0; i < n; i++) {
            double freq = 20.0 * Math.pow(1000.0, i / (double) (n - 1));
            float db = levelAt(prefs, (float) freq);
            if (db > peak) peak = db;
        }
        float q = prefs.bandCount >= 31 ? 4.32f : 1.4f;
        AutoEq.Entry auto = cached(prefs);
        float[] shaped = prefs.autoOn && !prefs.autoStack ? (prefs.bandCount >= 31 ? Z31 : Z10) : prefs.bands;
        float impulse = Profiles.samplePeakDb(
            shaped,
            Profiles.freqsFor(prefs.bandCount),
            q,
            prefs.bass * 0.1f,
            prefs.clarity * Profiles.CLARITY_DB / 100f,
            auto,
            prefs.autoStrength,
            prefs.autoOn ? prefs.signature : "Reference"
        );
        if (impulse > peak) peak = impulse;
        if (auto != null && auto.filters != null) {
            for (AutoEq.Filter filter : auto.filters) {
                float db = levelAt(prefs, filter.freq);
                if (db > peak) peak = db;
            }
        }
        if (auto != null && auto.graphicHz != null) {
            for (float hz : auto.graphicHz) {
                float db = levelAt(prefs, hz);
                if (db > peak) peak = db;
            }
        }
        if (mbcActive) peak += prefs.punch / 100f;
        if (peak > 0.2f) peak += 1f;
        preampDb = Math.max(0f, peak);
    }

    private float[] sliceAverages(Prefs prefs, float[] edges) {
        float[] out = new float[edges.length];
        float prev = 20f;
        int samples = prefs.fine ? 16 : 8;
        AutoEq.Entry fineEntry = prefs.fine ? cached(prefs) : null;
        for (int i = 0; i < edges.length; i++) {
            float top = Math.min(edges[i], 20000f);
            if (top <= prev) {
                out[i] = levelAt(prefs, Math.max(prev, 20f));
            } else {
                double sum = 0;
                int count = 0;
                for (int k = 0; k < samples; k++) {
                    double freq = prev * Math.pow(top / (double) prev, (k + 0.5) / (double) samples);
                    sum += levelAt(prefs, (float) freq);
                    count++;
                }
                if (fineEntry != null && fineEntry.filters != null) {
                    for (AutoEq.Filter filter : fineEntry.filters) {
                        if (filter.freq < prev || filter.freq >= top) continue;
                        sum += levelAt(prefs, filter.freq);
                        count++;
                    }
                }
                out[i] = count == 0 ? 0f : (float) (sum / count);
            }
            prev = Math.max(edges[i], prev);
        }
        return out;
    }

    private float levelAt(Prefs prefs, float freq) {
        float q = prefs.bandCount >= 31 ? 4.32f : 1.4f;
        float bassDb = prefs.bass * 0.1f;
        float clarityDb = prefs.clarity * Profiles.CLARITY_DB / 100f;
        float[] gains = prefs.autoOn && !prefs.autoStack ? (prefs.bandCount >= 31 ? Z31 : Z10) : prefs.bands;
        float db = Profiles.targetDb(freq, gains, Profiles.freqsFor(prefs.bandCount), q, bassDb, clarityDb);
        if (prefs.autoOn) {
            AutoEq.Entry entry = cached(prefs);
            if (entry != null) db += AutoEq.addedDb(freq, entry) * (prefs.autoStrength / 100f);
            db += Profiles.signatureDb(freq, prefs.signature);
        }
        if (prefs.loudOn) db += Profiles.loudnessDb(freq, loudPhon, 80f);
        return db;
    }

    private AutoEq.Entry cached(Prefs prefs) {
        if (!prefs.autoOn) return null;
        String name = prefs.autoName == null ? "" : prefs.autoName;
        if (name.equals(cachedAuto)) return cachedEntry;
        cachedAuto = name;
        cachedEntry = AutoEq.find(name);
        return cachedEntry;
    }

    private boolean volumeMoved() {
        int vol = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC);
        if (vol == lastVolume) return false;
        lastVolume = vol;
        return true;
    }

    private void readVolume(Prefs prefs) {
        int max = Math.max(1, audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC));
        int vol = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC);
        lastVolume = vol;
        float fraction = vol / (float) max;
        float ref = Math.max(0.2f, prefs.loudRef / 100f);
        float phon = 80f * fraction / ref;
        if (phon < 30f) phon = 30f;
        if (phon > 90f) phon = 90f;
        loudPhon = phon;
    }

    private void writeMbc(DynamicsProcessing effect, float punch) {
        for (int i = 0; i < MBC_HZ.length; i++) {
            float expand = 1f + (MBC_EXPAND[i] - 1f) * punch;
            float gate = -90f + (MBC_GATE[i] + 90f) * punch;
            float restore = (i == 0 ? 1.0f : i == 1 ? 0.35f : 0f) * punch;
            effect.setMbcBandAllChannelsTo(i, new DynamicsProcessing.MbcBand(
                true,
                MBC_HZ[i] == 12000f ? 48000f : MBC_HZ[i],
                MBC_ATTACK[i],
                MBC_RELEASE[i],
                1f,
                0f,
                0f,
                gate,
                expand,
                0f,
                restore
            ));
        }
    }

    private void writeEqualizer(Equalizer eq, Prefs prefs) {
        try {
            short bands = eq.getNumberOfBands();
            short[] range = eq.getBandLevelRange();
            writeClassicBands(eq, prefs, bands, range);
        } catch (RuntimeException ignored) {
            release(equalizer);
            equalizer = null;
        }
    }

    private void writeClassicBands(Equalizer eq, Prefs prefs, short bands, short[] range) {
        measure(prefs);
        float lo = range[0] / 100f;
        float hi = range[1] / 100f;
        float[] shifted = new float[bands];
        float max = 0f;
        float min = 0f;
        for (short b = 0; b < bands; b++) {
            shifted[b] = levelAt(prefs, eq.getCenterFreq(b) / 1000f) - preampDb;
            if (shifted[b] > max) max = shifted[b];
            if (shifted[b] < min) min = shifted[b];
        }
        float scale = 1f;
        if (max > hi && max > 0.0001f) scale = Math.min(scale, hi / max);
        if (min < lo && min < -0.0001f) scale = Math.min(scale, lo / min);
        for (short b = 0; b < bands; b++) {
            int mb = Math.round(shifted[b] * scale * 100f);
            if (mb < range[0]) mb = range[0];
            if (mb > range[1]) mb = range[1];
            eq.setBandLevel(b, (short) mb);
        }
        eq.setEnabled(true);
    }

    private void writeSupport(Prefs prefs) {
        try {
            if (bassBoost != null) bassBoost.setEnabled(false);
            if (virtualizer != null) {
                if (virtualizer.getStrengthSupported()) {
                    virtualizer.setStrength((short) Math.max(0, Math.min(1000, prefs.width * 10)));
                }
                virtualizer.setEnabled(prefs.width > 0);
            }
            if (loudness != null) {
                if (dynamics != null) {
                    loudness.setTargetGain(0);
                    loudness.setEnabled(false);
                } else {
                    loudness.setTargetGain(Math.max(0, Math.min(800, prefs.punch * 8)));
                    loudness.setEnabled(prefs.punch > 0);
                }
            }
            if (reverb != null) {
                reverb.setPreset(reverbPreset(prefs.ambience));
                reverb.setEnabled(prefs.ambience > 0);
            }
        } catch (RuntimeException ignored) {
            /* a route change will rebuild the chain */
        }
    }

    void open(Prefs prefs) {
        current = prefs;
        if (!open) {
            open = true;
            audioManager.registerAudioDeviceCallback(devices, handler);
            handler.post(watch);
        }
        releaseEffects();
        if (!prefs.bypass) attachEffects(prefs);
        else {
            state.attached = false;
            state.engine = "Bypassed";
            state.detail = "Original audio. Turn bypass off to hear SoundNote.";
        }
        state.bypass = prefs.bypass;
        state.route = describeRoute();
        state.offload = offloadActive();
        publish();
    }

    void close() {
        open = false;
        handler.removeCallbacks(rebind);
        handler.removeCallbacks(watch);
        try {
            audioManager.unregisterAudioDeviceCallback(devices);
        } catch (RuntimeException ignored) {
            /* not registered */
        }
        releaseEffects();
        state.attached = false;
        state.hasControl = false;
        state.engine = "Off";
        state.detail = "";
        boundCount = -1;
        publish();
    }

    private void scheduleRebind() {
        handler.removeCallbacks(rebind);
        handler.postDelayed(rebind, 280);
    }

    private void attachEffects(Prefs prefs) {
        boolean dynamicsOk = attachDynamics(prefs);
        if (!dynamicsOk) attachClassicEqualizer(prefs);
        attachSupport(prefs);
        state.attached = dynamics != null || equalizer != null;
        state.hasControl = controlHeld();
        if (!state.attached) {
            state.engine = "Unavailable";
            state.detail = "This phone refused a system equalizer. Another enhancer may already own the output.";
        } else if (!state.hasControl) {
            state.engine = dynamics != null ? mixerLabel(prefs) : "Device equalizer";
            state.detail = "SoundNote is attached, but another app still has control. Close that equalizer and toggle SoundNote.";
        } else if (dynamics != null) {
            state.engine = mixerLabel(prefs);
            state.detail = supportDetail(prefs);
        } else {
            state.engine = "Device equalizer";
            state.detail = "This phone has no multiband mixer, so SoundNote is using its built-in bands. " + supportDetail(prefs);
        }
        state.bypass = false;
        boundCount = prefs.bandCount;
    }

    private String mixerLabel(Prefs prefs) {
        String label = prefs.bandCount + "-band mixer";
        if (mbcActive) label += " · expander";
        if (preampDb >= 0.25f) label += String.format(java.util.Locale.US, " · -%.1f dB", preampDb);
        if (sliceCount > 0 && sliceCount < 32) label += " · " + sliceCount + " slices";
        return label;
    }

    private boolean attachDynamics(Prefs prefs) {
        if (!effectPresent(AudioEffect.EFFECT_TYPE_DYNAMICS_PROCESSING)) return false;
        int[] slices = {32, 24, 16, 8};
        int[] channels = {2, 1};
        boolean[] compress = {true, false};
        for (int count : slices) {
            for (boolean useMbc : compress) {
                int mbcCount = useMbc ? MBC_HZ.length : 0;
                for (int channelCount : channels) {
                    try {
                        DynamicsProcessing.Config config = new DynamicsProcessing.Config.Builder(
                            DynamicsProcessing.VARIANT_FAVOR_FREQUENCY_RESOLUTION,
                            channelCount,
                            true,
                            count,
                            useMbc,
                            mbcCount,
                            true,
                            1,
                            true
                        ).setPreferredFrameDuration(16f).build();
                        DynamicsProcessing effect = new DynamicsProcessing(0, SESSION, config);
                        mbcActive = useMbc;
                        if (!writeDynamics(effect, prefs, count)) {
                            effect.release();
                            mbcActive = false;
                            continue;
                        }
                        dynamics = effect;
                        sliceCount = count;
                        return true;
                    } catch (RuntimeException ignored) {
                        mbcActive = false;
                        if (dynamics != null) {
                            dynamics.release();
                            dynamics = null;
                        }
                    }
                }
            }
        }
        return false;
    }

    private void attachClassicEqualizer(Prefs prefs) {
        try {
            Equalizer eq = new Equalizer(0, SESSION);
            short bands = eq.getNumberOfBands();
            short[] range = eq.getBandLevelRange();
            writeClassicBands(eq, prefs, bands, range);
            equalizer = eq;
            sliceCount = 0;
        } catch (RuntimeException ignored) {
            equalizer = null;
        }
    }

    private void attachSupport(Prefs prefs) {
        try {
            BassBoost boost = new BassBoost(0, SESSION);
            if (boost.getStrengthSupported()) {
                boost.setStrength((short) Math.max(0, Math.min(1000, prefs.bass * 10)));
            }
            boost.setEnabled(false);
            bassBoost = boost;
        } catch (RuntimeException ignored) {
            bassBoost = null;
        }
        try {
            Virtualizer width = new Virtualizer(0, SESSION);
            if (width.getStrengthSupported()) {
                width.setStrength((short) Math.max(0, Math.min(1000, prefs.width * 10)));
            }
            width.setEnabled(prefs.width > 0);
            virtualizer = width;
        } catch (RuntimeException ignored) {
            virtualizer = null;
        }
        try {
            LoudnessEnhancer enhancer = new LoudnessEnhancer(SESSION);
            enhancer.setTargetGain(Math.max(0, Math.min(800, prefs.punch * 8)));
            enhancer.setEnabled(prefs.punch > 0 && dynamics == null);
            loudness = enhancer;
        } catch (RuntimeException ignored) {
            loudness = null;
        }
        try {
            PresetReverb room = new PresetReverb(0, SESSION);
            room.setPreset(reverbPreset(prefs.ambience));
            room.setEnabled(prefs.ambience > 0);
            reverb = room;
        } catch (RuntimeException ignored) {
            reverb = null;
        }
    }

    String report() {
        Prefs prefs = current;
        return "Preset     " + presetLine(prefs) + "\n"
            + "EQ         " + eqLine(prefs) + "\n"
            + "Effects    " + effectsLine(prefs) + "\n"
            + "Bluetooth  " + bluetoothLine(prefs);
    }

    private String presetLine(Prefs prefs) {
        if (prefs == null || !prefs.power || prefs.bypass) return "Off";
        if (prefs.preset == null || "custom".equals(prefs.preset)) return "Custom";
        if ("flat".equals(prefs.preset)) return "Flat";
        String saved = Library.nameOf(context, prefs.preset);
        if (saved != null) return saved;
        Profiles.Preset preset = Profiles.byId(prefs.preset);
        if (!preset.id.equals(prefs.preset)) return "Custom";
        return preset.name;
    }

    private String eqLine(Prefs prefs) {
        if (prefs == null || !prefs.power || prefs.bypass) return "Off";
        if (!state.attached) return "Unable";
        if (!state.hasControl) return "No control";
        if (equalizer != null) return "Defaulting to bands" + extra(prefs);
        return "On" + extra(prefs);
    }

    private String extra(Prefs prefs) {
        String suffix = "";
        if (prefs.autoOn && prefs.autoName != null && !prefs.autoName.isEmpty()) {
            String name = prefs.autoName;
            if (name.length() > 26) name = name.substring(0, 25) + "…";
            suffix += " · " + name;
            if (prefs.autoStrength != 100) suffix += " · " + prefs.autoStrength + "%";
            if (prefs.signature != null && !"Reference".equals(prefs.signature)) suffix += " · " + prefs.signature;
        }
        if (prefs.loudOn) {
            float add = Profiles.loudnessDb(80f, loudPhon, 80f);
            if (add >= 0.4f) suffix += String.format(java.util.Locale.US, " · loudness +%.0f", add);
            else suffix += " · loudness idle";
        }
        return suffix;
    }

    private String effectsLine(Prefs prefs) {
        if (prefs == null || !prefs.power || prefs.bypass || !state.attached) return "Off";
        boolean want = prefs.clarity > 0 || prefs.bass > 0 || prefs.punch > 0 || prefs.width > 0 || prefs.ambience > 0;
        if (!want) return "Off";
        StringBuilder notes = new StringBuilder();
        if (prefs.punch > 0 && !mbcActive) addNote(notes, dynamics == null && loudness != null ? "Punch defaulting" : "Punch refused");
        if (prefs.width > 0 && !widthLive()) addNote(notes, "Width refused");
        if (prefs.ambience > 0 && reverb == null) addNote(notes, "Ambience refused");
        return notes.length() == 0 ? "On" : notes.toString();
    }

    private boolean widthLive() {
        if (virtualizer == null) return false;
        try {
            return virtualizer.getStrengthSupported() && virtualizer.getEnabled();
        } catch (RuntimeException ignored) {
            return false;
        }
    }

    private static void addNote(StringBuilder notes, String note) {
        if (notes.length() > 0) notes.append(" · ");
        notes.append(note);
    }

    private String bluetoothLine(Prefs prefs) {
        if (prefs == null || !prefs.power) return "Off";
        boolean bluetooth = state.route != null && state.route.startsWith("Bluetooth");
        if (!bluetooth) return "Off";
        if (state.offload) return "Needs developer setting";
        if (state.deviceName == null || state.deviceName.isEmpty()) return "On";
        String name = state.deviceName;
        if (name.length() > 18) name = name.substring(0, 17) + "…";
        return "On · " + name;
    }

    private String supportDetail(Prefs prefs) {
        if (prefs.ambience > 0 && reverb == null) {
            return "Ambience is not available on this phone's system mix. Clarity, bass, punch, and width still apply.";
        }
        if (mbcActive) return "Punch expands the lows: the hit stays up and the tail drops. Highs are left alone.";
        if (dynamics != null) return "Equalizer and limiter are on. This phone rejected the expander.";
        return "Processing the system mix.";
    }

    private static short reverbPreset(int amount) {
        if (amount <= 0) return PresetReverb.PRESET_NONE;
        if (amount < 20) return PresetReverb.PRESET_SMALLROOM;
        if (amount < 40) return PresetReverb.PRESET_MEDIUMROOM;
        if (amount < 60) return PresetReverb.PRESET_LARGEROOM;
        if (amount < 80) return PresetReverb.PRESET_MEDIUMHALL;
        return PresetReverb.PRESET_LARGEHALL;
    }

    private boolean controlHeld() {
        AudioEffect primary = dynamics != null ? dynamics : equalizer;
        if (primary == null) return false;
        try {
            return primary.hasControl();
        } catch (RuntimeException ignored) {
            return false;
        }
    }

    private boolean effectPresent(java.util.UUID type) {
        AudioEffect.Descriptor[] effects = AudioEffect.queryEffects();
        if (effects == null) return false;
        for (AudioEffect.Descriptor descriptor : effects) {
            if (type.equals(descriptor.type)) return true;
        }
        return false;
    }

    private void releaseEffects() {
        release(dynamics);
        release(equalizer);
        release(bassBoost);
        release(virtualizer);
        release(loudness);
        release(reverb);
        dynamics = null;
        equalizer = null;
        bassBoost = null;
        virtualizer = null;
        loudness = null;
        reverb = null;
        mbcActive = false;
        sliceCount = 0;
    }

    private static void release(AudioEffect effect) {
        if (effect == null) return;
        try {
            effect.setEnabled(false);
            effect.release();
        } catch (RuntimeException ignored) {
            /* already gone */
        }
    }

    private boolean offloadActive() {
        if (Build.VERSION.SDK_INT < 29) return false;
        try {
            java.lang.reflect.Method method = AudioPlaybackConfiguration.class.getMethod("isOffloadedPlayback");
            List<AudioPlaybackConfiguration> configs = audioManager.getActivePlaybackConfigurations();
            for (AudioPlaybackConfiguration config : configs) {
                Object value = method.invoke(config);
                if (value instanceof Boolean && (Boolean) value) return true;
            }
        } catch (ReflectiveOperationException ignored) {
            return false;
        }
        return false;
    }

    private String describeRoute() {
        AudioDeviceInfo[] devicesNow = audioManager.getDevices(AudioManager.GET_DEVICES_OUTPUTS);
        AudioDeviceInfo best = null;
        int bestRank = -1;
        for (AudioDeviceInfo device : devicesNow) {
            int rank = rank(device.getType());
            if (rank > bestRank) {
                bestRank = rank;
                best = device;
            }
        }
        if (best == null || bestRank <= 0) {
            state.deviceId = "";
            state.deviceName = "";
            return "Speaker";
        }
        Headset.Heard heard = Headset.identify(context, best);
        state.deviceId = heard == null ? "" : heard.key;
        state.deviceName = heard == null ? "" : heard.name;
        String kind = kind(best.getType());
        if (state.deviceName.isEmpty() || state.deviceName.equalsIgnoreCase(kind)) return kind;
        return kind + " · " + state.deviceName;
    }

    private static int rank(int type) {
        switch (type) {
            case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP:
            case AudioDeviceInfo.TYPE_BLUETOOTH_SCO:
            case 26: // BLE headset
            case 27: // BLE speaker
            case 30: // BLE broadcast
                return 4;
            case AudioDeviceInfo.TYPE_USB_HEADSET:
            case AudioDeviceInfo.TYPE_USB_DEVICE:
            case AudioDeviceInfo.TYPE_USB_ACCESSORY:
                return 3;
            case AudioDeviceInfo.TYPE_WIRED_HEADPHONES:
            case AudioDeviceInfo.TYPE_WIRED_HEADSET:
                return 2;
            case AudioDeviceInfo.TYPE_BUILTIN_SPEAKER:
                return 1;
            default:
                return 0;
        }
    }

    private static String kind(int type) {
        switch (type) {
            case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP:
            case AudioDeviceInfo.TYPE_BLUETOOTH_SCO:
            case 26:
            case 27:
            case 30:
                return "Bluetooth";
            case AudioDeviceInfo.TYPE_USB_HEADSET:
            case AudioDeviceInfo.TYPE_USB_DEVICE:
            case AudioDeviceInfo.TYPE_USB_ACCESSORY:
                return "USB";
            case AudioDeviceInfo.TYPE_WIRED_HEADPHONES:
            case AudioDeviceInfo.TYPE_WIRED_HEADSET:
                return "Wired";
            default:
                return "Speaker";
        }
    }

    private void publish() {
        state.expander = dynamics != null && mbcActive;
        state.headroom = preampDb;
        if (state.offload && state.route.startsWith("Bluetooth") && !state.bypass) {
            state.detail = "Bluetooth hardware offload is active, so this phone is skipping software EQ. In Developer options, enable Disable Bluetooth A2DP hardware offload, then reconnect the headset.";
        }
        List<Listener> copy = new ArrayList<>(listeners);
        for (Listener listener : copy) listener.onChanged();
    }

    private static float clamp(float value, float min, float max) {
        return Math.max(min, Math.min(max, value));
    }
}
