package com.sonara.eq;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

public final class EqService extends Service implements EqEngine.Listener {
    public static final String ACTION_STOP = "com.sonara.eq.STOP";
    public static final String ACTION_RELOAD = "com.sonara.eq.RELOAD";
    private static final String CHANNEL = "sonara";
    private static final int NOTIFICATION = 7;

    private static EqService instance;

    private EqEngine engine;
    private TonePlayer tone;
    private String routed = "";

    public static EqService get() {
        return instance;
    }

    public EqEngine engine() {
        return engine;
    }

    public TonePlayer tone() {
        return tone;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        engine = new EqEngine(this);
        engine.addListener(this);
        tone = new TonePlayer(this);
        createChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            Prefs current = Prefs.load(this);
            current.derive(false, current.bypass, current.preset, current.bandCount, current.bands, current.clarity, current.ambience, current.punch, current.width, current.bass).save(this);
            stopSelf();
            return START_NOT_STICKY;
        }
        Prefs prefs = Prefs.load(this);
        if (!prefs.power) {
            stopSelf();
            return START_NOT_STICKY;
        }
        startInForeground(prefs);
        engine.open(prefs);
        followRoute();
        return START_STICKY;
    }

    @Override
    public void onChanged() {
        followRoute();
        EqEngine.State state = engine.state();
        NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (manager != null) manager.notify(NOTIFICATION, buildNotification(state));
    }

    void reconsiderRoute() {
        followRoute();
    }

    private void followRoute() {
        if (engine == null) return;
        EqEngine.State state = engine.state();
        Prefs live = Prefs.load(this);
        String slot = Prefs.slotOf(state.route, state.deviceId, live.btAuto);
        if (slot.equals(routed)) return;
        if (!routed.isEmpty()) {
            Prefs.activeSlot = routed;
            live.save(this);
        }
        routed = slot;
        Prefs.activeSlot = slot;
        Prefs stored = Prefs.readSlot(this, slot);
        if (stored != null) {
            applySlot(live, stored);
            return;
        }
        if (slot.startsWith("bt.") && live.btAuto) {
            String match = AutoEq.matchDevice(state.deviceName);
            if (match == null || AutoEq.find(match) == null) {
                String legacy = Prefs.legacyProfile(this, state.deviceName);
                if (legacy != null && AutoEq.find(legacy) != null) match = legacy;
                else match = null;
            }
            if (match != null) {
                Prefs base = Prefs.readSlot(this, "bluetooth");
                Prefs seeded = base == null ? live : base;
                applySlot(live, seeded.withAuto(true, match));
                return;
            }
            Prefs generic = Prefs.readSlot(this, "bluetooth");
            if (generic != null) {
                applySlot(live, generic);
                return;
            }
        }
        live.save(this);
    }

    private void applySlot(Prefs live, Prefs stored) {
        Prefs next = new Prefs(
            live.power,
            live.bypass,
            stored.preset,
            stored.bandCount,
            stored.bands,
            stored.clarity,
            stored.ambience,
            stored.punch,
            stored.width,
            stored.bass,
            stored.autoOn,
            stored.autoName,
            live.loudOn,
            live.loudRef,
            live.autoStack,
            live.fine,
            live.btAuto,
            stored.autoStrength,
            stored.signature
        );
        next.save(this);
        engine.update(next);
    }

    @Override
    public void onDestroy() {
        if (tone != null) tone.stop();
        if (engine != null) engine.close();
        if (instance == this) instance = null;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void startInForeground(Prefs prefs) {
        Notification notification = buildNotification(null);
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(NOTIFICATION, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(NOTIFICATION, notification);
        }
        if (prefs != null && engine.state().route.isEmpty()) {
            /* first paint uses the placeholder notification */
        }
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationChannel channel = new NotificationChannel(CHANNEL, "Equalizer", NotificationManager.IMPORTANCE_LOW);
        channel.setDescription("Shows while SoundNote is processing system audio");
        channel.setShowBadge(false);
        NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (manager != null) manager.createNotificationChannel(channel);
    }

    private Notification buildNotification(EqEngine.State state) {
        Intent open = new Intent(this, MainActivity.class);
        PendingIntent content = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Intent stop = new Intent(this, EqService.class);
        stop.setAction(ACTION_STOP);
        PendingIntent stopPi = PendingIntent.getService(this, 1, stop, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String title = state == null ? "SoundNote" : state.route;
        String text = "Attaching to the system mix";
        if (state != null) {
            if (state.bypass) text = "Bypassed";
            else if (state.expander) text = "Expander on";
            else if ("Device equalizer".equals(state.engine)) text = "Device equalizer";
            else text = "Expander off";
            if (!state.bypass && state.headroom >= 0.25f) {
                text += String.format(java.util.Locale.US, " · -%.1f dB", state.headroom);
            }
            Prefs prefs = Prefs.load(this);
            if (!state.bypass && prefs.autoOn && prefs.autoName != null && !prefs.autoName.isEmpty()) {
                String name = prefs.autoName;
                if (name.length() > 28) name = name.substring(0, 27) + "…";
                text += " · " + name;
            }
        }
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(this, CHANNEL)
            : new Notification.Builder(this);
        return builder
            .setSmallIcon(R.drawable.ic_stat)
            .setContentTitle(title)
            .setContentText(text)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(content)
            .addAction(new Notification.Action.Builder(null, "Stop", stopPi).build())
            .build();
    }
}
