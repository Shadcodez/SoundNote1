package com.sonara.eq;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.util.TypedValue;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.text.Editable;
import android.text.TextWatcher;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.CompoundButton;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.Switch;
import android.widget.TextView;

import java.io.ByteArrayOutputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public final class MainActivity extends Activity implements EqEngine.Listener {
    private static final int REQ_NOTIFICATIONS = 7;
    private static final int REQ_WALL = 41;
    private static final int REQ_IMPORT = 42;
    private static final int REQ_BT = 43;
    private static final int REQ_LIB_IN = 44;
    private static final int REQ_LIB_OUT = 45;
    private static int heldScroll = -1;

    private int BG = 0xFF101114;
    private int SURFACE = 0xFF1A1D22;
    private int FG = 0xFFF2EFE9;
    private int INFO = 0xFFF2EFE9;
    private int MUTED = 0xFF9A9488;
    private int ACCENT = 0xFFE8A04A;
    private int EDGE = 0xFF2E333B;

    private Prefs prefs;
    private String seenSlot = "";
    private Appearance appearance;
    private ResponseView responseView;
    private TextView routeView;
    private TextView engineView;
    private TextView detailView;
    private TextView readoutView;
    private boolean readoutOpen;
    private Button powerButton;
    private Button bypassButton;
    private Button toneButton;
    private final SeekBar[] bandBars = new SeekBar[31];
    private final TextView[] bandReadout = new TextView[31];
    private Button tenButton;
    private Button wideButton;
    private Switch autoSwitch;
    private TextView autoNameView;
    private Switch loudSwitch;
    private SeekBar loudBar;
    private TextView loudLabel;
    private Button stackButton;
    private Button fineButton;
    private TextView strengthLabel;
    private SeekBar strengthBar;
    private final java.util.ArrayList<Button> signatureButtons = new java.util.ArrayList<>();
    private Switch deviceSwitch;
    private TextView headsetView;
    private Button nameButton;
    private final SeekBar[] effectBars = new SeekBar[5];
    private final java.util.ArrayList<Button> presetButtons = new java.util.ArrayList<>();
    private final Button[] recentButtons = new Button[3];
    private LinearLayout recentRow;
    private ScrollView scroll;
    private boolean painting;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = Prefs.load(this);
        appearance = Appearance.load(this);
        Appearance.Look look = appearance.look();
        BG = look.bg;
        FG = appearance.textHeader();
        ACCENT = look.accent;
        int panelAlpha = 255 - Math.round(appearance.panels * 2.1f);
        SURFACE = (panelAlpha << 24) | (look.surface & 0x00FFFFFF);
        EDGE = appearance.textEdge();
        MUTED = appearance.textSub();
        INFO = appearance.textInfo();
        getWindow().setStatusBarColor(BG);
        getWindow().setNavigationBarColor(BG);

        scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setDescendantFocusability(ViewGroup.FOCUS_BLOCK_DESCENDANTS);
        scroll.setBackground(Appearance.background(this, BG, appearance.veil));
        LinearLayout root = column(8);
        root.setPadding(dp(14), dp(6), dp(14), dp(16));
        scroll.addView(root);

        readoutOpen = appearance.open(this, "readout", true);
        TextView title = text("SoundNote", 22, FG, true);
        TextView subtitle = text("Equalizer for everything this phone plays", 11, MUTED, false);
        readoutView = text("Status", 10, INFO, true);
        readoutView.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        readoutView.setLineSpacing(0f, 1.05f);
        readoutView.setIncludeFontPadding(false);
        LinearLayout readout = column(0);
        GradientDrawable readoutBg = new GradientDrawable();
        readoutBg.setColor(SURFACE);
        readoutBg.setCornerRadius(dp(8));
        stroke(readoutBg);
        readout.setBackground(readoutBg);
        readout.setPadding(dp(6), dp(4), dp(6), dp(4));
        readout.addView(readoutView);
        readout.setOnClickListener(v -> {
            readoutOpen = !readoutOpen;
            appearance.setOpen(this, "readout", readoutOpen);
            paintStatus();
        });
        LinearLayout titles = column(2);
        titles.addView(title);
        titles.addView(subtitle);
        LinearLayout.LayoutParams readoutLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        readoutLp.topMargin = dp(4);
        titles.addView(readout, readoutLp);
        LinearLayout hero = column(4);
        hero.addView(titles);
        LinearLayout actions = row();
        powerButton = button("On");
        bypassButton = button("Bypass");
        toneButton = button("Test tone");
        for (Button item : new Button[] {powerButton, bypassButton, toneButton}) {
            item.setMinHeight(dp(30));
            item.setMinimumHeight(dp(30));
            item.setPadding(dp(4), 0, dp(4), 0);
            item.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
            item.setSingleLine(true);
            LinearLayout.LayoutParams lp = weight();
            lp.height = dp(30);
            if (item != powerButton) lp.leftMargin = dp(6);
            actions.addView(item, lp);
        }
        hero.addView(actions);
        recentRow = row();
        for (int i = 0; i < recentButtons.length; i++) {
            Button chip = button("—");
            chip.setMinHeight(dp(30));
            chip.setMinimumHeight(dp(30));
            chip.setPadding(dp(6), 0, dp(6), 0);
            chip.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
            chip.setSingleLine(true);
            chip.setEllipsize(TextUtils.TruncateAt.END);
            chip.setOnClickListener(v -> {
                Object tag = v.getTag();
                if (tag instanceof String) applyRecent((String) tag);
            });
            recentButtons[i] = chip;
            LinearLayout.LayoutParams lp = weight();
            lp.height = dp(30);
            if (i > 0) lp.leftMargin = dp(4);
            recentRow.addView(chip, lp);
        }
        hero.addView(recentRow);
        LinearLayout libraryRow = row();
        Button saveTop = button("Save");
        Button loadTop = button("Load");
        for (Button item : new Button[] {saveTop, loadTop}) {
            item.setMinHeight(dp(30));
            item.setMinimumHeight(dp(30));
            item.setPadding(dp(4), 0, dp(4), 0);
            item.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
            item.setSingleLine(true);
        }
        saveTop.setOnClickListener(v -> askSave());
        loadTop.setOnClickListener(v -> askLoad());
        LinearLayout.LayoutParams saveLp = weight();
        saveLp.height = dp(30);
        LinearLayout.LayoutParams loadLp = weight();
        loadLp.height = dp(30);
        loadLp.leftMargin = dp(4);
        libraryRow.addView(saveTop, saveLp);
        libraryRow.addView(loadTop, loadLp);
        hero.addView(libraryRow);
        root.addView(hero);

        LinearLayout status = card();
        routeView = text("Speaker", 14, FG, true);
        engineView = text("Off", 12, ACCENT, false);
        detailView = text("Turn SoundNote on. Leave the notification up so the mixer stays attached.", 12, MUTED, false);
        status.addView(routeView);
        status.addView(engineView);
        status.addView(detailView);
        root.addView(status);

        responseView = new ResponseView(this);
        responseView.setAccent(ACCENT);
        LinearLayout responseCard = card();
        responseCard.addView(text("Response", 13, MUTED, true));
        LinearLayout.LayoutParams responseLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, dp(108));
        responseCard.addView(responseView, responseLp);
        root.addView(responseCard);

        AutoEq.load(this);
        LinearLayout autoCard = column(6);
        autoCard.setPadding(dp(12), dp(8), dp(12), dp(8));
        GradientDrawable autoBg = new GradientDrawable();
        autoBg.setColor(SURFACE);
        autoBg.setCornerRadius(dp(16));
        stroke(autoBg);
        autoCard.setBackground(autoBg);
        LinearLayout autoRow = row();
        autoRow.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout autoText = column(0);
        autoText.addView(text("AutoEq", 15, FG, true));
        autoNameView = text("Off", 12, MUTED, false);
        autoNameView.setSingleLine(true);
        autoText.addView(autoNameView);
        autoText.setOnClickListener(v -> openAutoSearch(false));
        autoRow.addView(autoText, weight());
        autoSwitch = toggle();
        autoSwitch.setOnCheckedChangeListener((CompoundButton button, boolean checked) -> onAutoToggled(checked));
        autoRow.addView(autoSwitch);
        autoCard.addView(autoRow);
        LinearLayout tune = row();
        stackButton = button("Stack");
        fineButton = button("Fine");
        for (Button item : new Button[] {stackButton, fineButton}) {
            item.setMinHeight(dp(30));
            item.setMinimumHeight(dp(30));
            item.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
            item.setPadding(dp(4), 0, dp(4), 0);
        }
        stackButton.setOnClickListener(v -> {
            if (painting) return;
            prefs = prefs.withTune(prefs.loudOn, prefs.loudRef, !prefs.autoStack, prefs.fine);
            store();
            paint();
        });
        fineButton.setOnClickListener(v -> {
            if (painting) return;
            prefs = prefs.withTune(prefs.loudOn, prefs.loudRef, prefs.autoStack, !prefs.fine);
            store();
            paint();
        });
        LinearLayout.LayoutParams stackLp = weight();
        stackLp.height = dp(30);
        LinearLayout.LayoutParams fineLp = weight();
        fineLp.height = dp(30);
        tune.addView(stackButton, stackLp);
        tune.addView(spacer(6));
        tune.addView(fineButton, fineLp);
        autoCard.addView(tune);
        strengthLabel = text("Strength 100", 13, FG, true);
        autoCard.addView(strengthLabel);
        strengthBar = new SeekBar(this);
        strengthBar.setMax(100);
        strengthBar.setProgress(100);
        strengthBar.setProgressTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        strengthBar.setThumbTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        strengthBar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override public void onProgressChanged(SeekBar seekBar, int progress, boolean fromUser) {
                strengthLabel.setText("Strength " + progress);
                if (!fromUser || painting) return;
                prefs = prefs.withShape(progress, prefs.signature);
                store();
            }
            @Override public void onStartTrackingTouch(SeekBar seekBar) {}
            @Override public void onStopTrackingTouch(SeekBar seekBar) { paint(); }
        });
        autoCard.addView(strengthBar, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, dp(32)));
        autoCard.addView(text("100 is the full correction. 0 leaves none.", 11, MUTED, false));
        LinearLayout sigGrid = column(4);
        LinearLayout sigRow = null;
        for (int i = 0; i < Profiles.SIGNATURES.length; i++) {
            if (i % 4 == 0) {
                sigRow = row();
                sigGrid.addView(sigRow);
            }
            String name = Profiles.SIGNATURES[i];
            Button chip = button(name);
            chip.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
            chip.setPadding(dp(2), 0, dp(2), 0);
            chip.setSingleLine(true);
            chip.setEllipsize(TextUtils.TruncateAt.END);
            chip.setTag(name);
            chip.setOnClickListener(v -> {
                if (painting) return;
                prefs = prefs.withShape(prefs.autoStrength, name);
                store();
                paint();
            });
            signatureButtons.add(chip);
            LinearLayout.LayoutParams lp = weight();
            lp.height = dp(30);
            if (i % 4 != 0) lp.leftMargin = dp(4);
            sigRow.addView(chip, lp);
        }
        int sigRemainder = Profiles.SIGNATURES.length % 4;
        if (sigRemainder != 0 && sigRow != null) {
            for (int i = sigRemainder; i < 4; i++) {
                View pad = new View(this);
                LinearLayout.LayoutParams lp = weight();
                lp.leftMargin = dp(4);
                sigRow.addView(pad, lp);
            }
        }
        autoCard.addView(sigGrid);
        autoCard.addView(text("A tilt on the correction. Reference adds nothing.", 11, MUTED, false));
        LinearLayout loudRow = row();
        loudRow.setGravity(Gravity.CENTER_VERTICAL);
        loudRow.addView(text("Loudness", 13, FG, true), weight());
        loudSwitch = toggle();
        loudSwitch.setOnCheckedChangeListener((button, checked) -> {
            if (painting) return;
            prefs = prefs.withTune(checked, prefs.loudRef, prefs.autoStack, prefs.fine);
            store();
            paint();
        });
        loudRow.addView(loudSwitch);
        autoCard.addView(loudRow);
        loudLabel = text("Flat at 100% volume", 12, MUTED, false);
        autoCard.addView(loudLabel);
        loudBar = new SeekBar(this);
        loudBar.setMax(60);
        loudBar.setProgressTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        loudBar.setThumbTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        loudBar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override public void onProgressChanged(SeekBar seekBar, int progress, boolean fromUser) {
                int ref = 40 + progress;
                loudLabel.setText("Flat at " + ref + "% volume");
                if (!fromUser || painting) return;
                prefs = prefs.withTune(prefs.loudOn, ref, prefs.autoStack, prefs.fine);
                store();
            }
            @Override public void onStartTrackingTouch(SeekBar seekBar) {}
            @Override public void onStopTrackingTouch(SeekBar seekBar) { paint(); }
        });
        autoCard.addView(loudBar, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, dp(32)));
        autoCard.addView(text("Quieter adds bass and treble.", 11, MUTED, false));
        LinearLayout.LayoutParams autoLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        autoLp.topMargin = dp(8);
        autoCard.setLayoutParams(autoLp);
        root.addView(autoCard);

        root.addView(fold("presets", "Presets", presetSummary(), true, presetBody()));

        LinearLayout eq = column(8);
        LinearLayout mode = row();
        tenButton = button("10");
        wideButton = button("31");
        for (Button item : new Button[] {tenButton, wideButton}) {
            item.setMinHeight(dp(30));
            item.setMinimumHeight(dp(30));
            item.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        }
        tenButton.setOnClickListener(v -> setBandCount(10));
        wideButton.setOnClickListener(v -> setBandCount(31));
        LinearLayout.LayoutParams tenLp = weight();
        tenLp.height = dp(30);
        LinearLayout.LayoutParams wideLp = weight();
        wideLp.height = dp(30);
        mode.addView(tenButton, tenLp);
        mode.addView(spacer(6));
        mode.addView(wideButton, wideLp);
        eq.addView(mode);
        for (int i = 0; i < prefs.bands.length; i++) eq.addView(bandRow(i));
        root.addView(fold("eq", "Equalizer", eqSummary(), true, eq));

        LinearLayout fx = column(8);
        fx.addView(effectRow("Clarity", 0));
        fx.addView(effectRow("Ambience", 1));
        fx.addView(effectRow("Punch", 2));
        fx.addView(effectRow("Width", 3));
        fx.addView(effectRow("Bass", 4));
        root.addView(fold("fx", "Effects", fxSummary(), true, fx));

        LinearLayout help = column(8);
        headsetView = text("Connect a headset to keep a profile for it.", 14, FG, true);
        help.addView(headsetView);
        LinearLayout deviceRow = row();
        deviceRow.setGravity(Gravity.CENTER_VERTICAL);
        deviceRow.addView(text("Load each headset", 13, FG, true), weight());
        deviceSwitch = toggle();
        deviceSwitch.setOnCheckedChangeListener((button, checked) -> {
            if (painting) return;
            prefs = prefs.withBt(checked);
            store();
            EqService service = EqService.get();
            if (service != null) service.reconsiderRoute();
            paint();
        });
        deviceRow.addView(deviceSwitch);
        help.addView(deviceRow);
        help.addView(text(
            "The curve and AutoEq profile you leave on a headset come back when that headset connects. The first time its name matches a packed profile, that profile turns on. Off makes every headset share one Bluetooth curve.",
            13, MUTED, false
        ));
        nameButton = button("Allow headset name");
        nameButton.setOnClickListener(v -> {
            if (Build.VERSION.SDK_INT >= 31) {
                requestPermissions(new String[] {Manifest.permission.BLUETOOTH_CONNECT}, REQ_BT);
            }
        });
        help.addView(nameButton);
        help.addView(text(
            "Speaker and wired headphones go through this mixer. Bluetooth does too, unless the phone offloads audio straight to the headset chip. If a headset ignores the EQ, open developer options and enable Disable Bluetooth A2DP hardware offload, then reconnect.",
            14, MUTED, false
        ));
        Button dev = button("Developer settings");
        dev.setOnClickListener(v -> openDeveloperSettings());
        Button battery = button("Battery settings");
        battery.setOnClickListener(v -> askBattery());
        help.addView(dev);
        help.addView(battery);
        root.addView(fold("bluetooth", "Bluetooth", "Each headset", false, help));
        root.addView(fold("settings", "Settings", settingsSummary(), false, settingsBody()));

        powerButton.setOnClickListener(v -> togglePower());
        bypassButton.setOnClickListener(v -> {
            prefs = copy(prefs.power, !prefs.bypass);
            store();
            paint();
        });
        toneButton.setOnClickListener(v -> toggleTone());

        setContentView(scroll);
        paint();
        maybeIntro();
        int restoreScroll = savedInstanceState == null ? 0 : savedInstanceState.getInt("scrollY", 0);
        if (heldScroll >= 0) {
            restoreScroll = heldScroll;
            heldScroll = -1;
        }
        if (restoreScroll > 0) {
            int y = restoreScroll;
            scroll.getViewTreeObserver().addOnGlobalLayoutListener(new android.view.ViewTreeObserver.OnGlobalLayoutListener() {
                int tries;

                @Override public void onGlobalLayout() {
                    int max = 0;
                    if (scroll.getChildCount() > 0) {
                        max = Math.max(0, scroll.getChildAt(0).getHeight() - scroll.getHeight());
                    }
                    scroll.scrollTo(0, Math.min(y, Math.max(max, 0)));
                    tries++;
                    if (tries > 5 || scroll.getScrollY() >= y - 2 || (max > 0 && max >= y)) {
                        scroll.getViewTreeObserver().removeOnGlobalLayoutListener(this);
                    }
                }
            });
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (scroll != null) {
            heldScroll = scroll.getScrollY();
            out.putInt("scrollY", heldScroll);
        }
    }

    private void reopen() {
        if (scroll != null) heldScroll = scroll.getScrollY();
        recreate();
    }

    @Override
    protected void onResume() {
        super.onResume();
        prefs = Prefs.load(this);
        EqService service = EqService.get();
        if (service != null && service.engine() != null) {
            service.engine().addListener(this);
            seenSlot = Prefs.slotOf(service.engine().state().route, service.engine().state().deviceId, prefs.btAuto);
        }
        paint();
    }

    @Override
    protected void onPause() {
        EqService service = EqService.get();
        if (service != null && service.engine() != null) service.engine().removeListener(this);
        super.onPause();
    }

    @Override
    public void onChanged() {
        runOnUiThread(() -> {
            EqService service = EqService.get();
            String slot = service == null || service.engine() == null
                ? seenSlot
                : Prefs.slotOf(service.engine().state().route, service.engine().state().deviceId, prefs.btAuto);
            if (!slot.equals(seenSlot)) {
                seenSlot = slot;
                Prefs next = Prefs.load(this);
                boolean rebuild = next.bandCount != prefs.bandCount;
                prefs = next;
                if (rebuild) reopen();
                else paint();
            } else {
                paintStatus();
            }
        });
    }

    private void maybeIntro() {
        android.content.SharedPreferences memory = getSharedPreferences("sonara", MODE_PRIVATE);
        if (memory.getBoolean("intro", false)) return;
        new AlertDialog.Builder(this)
            .setTitle("One note")
            .setMessage("Speaker, wired, and Bluetooth each keep their own curve. Bluetooth is equalized only when the phone is not sending audio straight to the headset. If a headset ignores the EQ, turn on Developer options, then Disable Bluetooth A2DP hardware offload, and reconnect. Exempt SoundNote from battery optimization so the phone does not stop the mixer.")
            .setPositiveButton("OK", (dialog, which) -> memory.edit().putBoolean("intro", true).apply())
            .setNeutralButton("Battery", (dialog, which) -> {
                memory.edit().putBoolean("intro", true).apply();
                askBattery();
            })
            .setCancelable(false)
            .show();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_NOTIFICATIONS) startService();
    }

    private void togglePower() {
        boolean next = !prefs.power;
        prefs = copy(next, prefs.bypass);
        bindSlot();
        prefs.save(this);
        if (next) {
            if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIFICATIONS);
                return;
            }
            startService();
        } else {
            Intent stop = new Intent(this, EqService.class);
            stop.setAction(EqService.ACTION_STOP);
            startService(stop);
        }
        paint();
    }

    private void startService() {
        Intent intent = new Intent(this, EqService.class);
        if (Build.VERSION.SDK_INT >= 26) startForegroundService(intent);
        else startService(intent);
        paint();
    }

    private Switch toggle() {
        Switch view = new Switch(this);
        view.setShowText(false);
        view.setThumbTintList(switchColors(ACCENT, MUTED));
        view.setTrackTintList(switchColors(Appearance.mix(ACCENT, BG, 0.5f), Appearance.mix(MUTED, BG, 0.55f)));
        return view;
    }

    private static android.content.res.ColorStateList switchColors(int on, int off) {
        return new android.content.res.ColorStateList(
            new int[][] { new int[] { android.R.attr.state_checked }, new int[] {} },
            new int[] { on, off }
        );
    }

    private void push() {
        EqService service = EqService.get();
        if (service != null && service.engine() != null && prefs.power) service.engine().update(prefs);
    }

    private void bindSlot() {
        EqService service = EqService.get();
        if (service == null || service.engine() == null) return;
        EqEngine.State state = service.engine().state();
        Prefs.activeSlot = Prefs.slotOf(state.route, state.deviceId, prefs.btAuto);
    }

    private void store() {
        bindSlot();
        prefs.save(this);
        EqService service = EqService.get();
        if (service != null && service.engine() != null) {
            Prefs.rememberHeadset(this, service.engine().state().route, prefs.autoOn, prefs.autoName);
        }
        push();
    }

    private void toggleTone() {
        if (!prefs.power) {
            detailView.setText("Turn SoundNote on, then play the test tone.");
            return;
        }
        EqService service = EqService.get();
        if (service == null || service.tone() == null) {
            startService();
            detailView.setText("Starting the mixer. Tap test tone once more.");
            return;
        }
        if (service.tone().isPlaying()) service.tone().stop();
        else service.tone().start();
        paintStatus();
    }

    private void paint() {
        painting = true;
        for (int i = 0; i < prefs.bands.length && i < bandBars.length; i++) {
            if (bandBars[i] == null) continue;
            bandBars[i].setProgress(Math.round((prefs.bands[i] + 12f) * 2f));
            bandReadout[i].setText(db(prefs.bands[i]));
        }
        int[] fx = {prefs.clarity, prefs.ambience, prefs.punch, prefs.width, prefs.bass};
        for (int i = 0; i < effectBars.length; i++) {
            if (effectBars[i] != null) effectBars[i].setProgress(fx[i]);
        }
        if (responseView != null) {
            responseView.setCurve(prefs.bands, Profiles.freqsFor(prefs.bandCount), prefs.bandCount >= 31 ? 4.32f : 1.4f, prefs.bass, prefs.clarity, !(prefs.autoOn && !prefs.autoStack));
            AutoEq.Entry correction = prefs.autoOn ? AutoEq.find(prefs.autoName) : null;
            responseView.setAuto(prefs.autoOn, correction, prefs.loudOn ? listeningPhon() : -1f, prefs.autoStrength, prefs.signature);
        }
        if (autoSwitch != null) autoSwitch.setChecked(prefs.autoOn);
        if (autoNameView != null) {
            autoNameView.setText(!prefs.autoOn || prefs.autoName == null || prefs.autoName.isEmpty() ? "Off" : prefs.autoName);
        }
        if (strengthBar != null) strengthBar.setProgress(prefs.autoStrength);
        if (strengthLabel != null) strengthLabel.setText("Strength " + prefs.autoStrength);
        for (Button chip : signatureButtons) {
            stylePrimary(chip, prefs.signature.equals(chip.getTag()));
        }
        if (loudSwitch != null) loudSwitch.setChecked(prefs.loudOn);
        if (loudBar != null) loudBar.setProgress(Math.max(0, Math.min(60, prefs.loudRef - 40)));
        if (loudLabel != null) loudLabel.setText("Flat at " + prefs.loudRef + "% volume");
        if (stackButton != null) {
            stackButton.setText(prefs.autoStack ? "Stack" : "Replace");
            stylePrimary(stackButton, !prefs.autoStack);
        }
        if (fineButton != null) {
            fineButton.setText(prefs.fine ? "Fine on" : "Fine");
            stylePrimary(fineButton, prefs.fine);
        }
        paintRecents();
        painting = false;
        paintStatus();
        paintActions();
    }

    private void onAutoToggled(boolean checked) {
        if (painting) return;
        if (checked && (prefs.autoName == null || prefs.autoName.isEmpty())) {
            openAutoSearch(true);
            return;
        }
        prefs = prefs.withAuto(checked, prefs.autoName);
        store();
        paint();
    }

    private void openAutoSearch(boolean fromSwitch) {
        if (AutoEq.size() == 0) {
            if (fromSwitch) {
                painting = true;
                if (autoSwitch != null) autoSwitch.setChecked(false);
                painting = false;
            }
            new AlertDialog.Builder(this).setMessage("No headphone profiles are packed in this build.").setPositiveButton("OK", null).show();
            return;
        }
        EditText input = new EditText(this);
        input.setHint("Search headphones");
        input.setTextColor(FG);
        input.setHintTextColor(MUTED);
        ListView list = new ListView(this);
        ArrayAdapter<String> adapter = new ArrayAdapter<>(this, android.R.layout.simple_list_item_1, new java.util.ArrayList<>());
        list.setAdapter(adapter);
        Runnable refill = () -> {
            adapter.clear();
            adapter.addAll(AutoEq.search(input.getText().toString(), 60));
        };
        input.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
            @Override public void afterTextChanged(Editable s) { refill.run(); }
        });
        LinearLayout box = column(8);
        box.setPadding(dp(16), dp(8), dp(16), 0);
        box.addView(input);
        box.addView(list, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(280)));
        LinearLayout actions = row();
        Button importButton = button("Import");
        Button pasteButton = button("Paste");
        final AlertDialog[] open = new AlertDialog[1];
        importButton.setOnClickListener(v -> {
            if (open[0] != null) {
                open[0].setOnDismissListener(null);
                open[0].dismiss();
            }
            openAutoImport("");
        });
        pasteButton.setOnClickListener(v -> {
            String pasted = clipboardText();
            if (open[0] != null) {
                open[0].setOnDismissListener(null);
                open[0].dismiss();
            }
            openAutoImport(pasted);
        });
        actions.addView(importButton, weight());
        actions.addView(spacer(8));
        actions.addView(pasteButton, weight());
        box.addView(actions);
        box.addView(text("AutoEq by Jaakko Pasanen, MIT. Paste or import ParametricEQ, GraphicEQ, or squig text.", 11, MUTED, false));
        refill.run();
        AlertDialog dialog = new AlertDialog.Builder(this)
            .setTitle("AutoEq · " + AutoEq.size())
            .setView(box)
            .setNegativeButton("Close", null)
            .create();
        open[0] = dialog;
        dialog.setOnDismissListener(d -> {
            if (fromSwitch && (prefs.autoName == null || prefs.autoName.isEmpty() || !prefs.autoOn)) {
                painting = true;
                if (autoSwitch != null) autoSwitch.setChecked(false);
                painting = false;
            }
        });
        list.setOnItemClickListener((parent, view, position, id) -> {
            String name = adapter.getItem(position);
            if (name == null) return;
            applyAuto(name);
            dialog.setOnDismissListener(null);
            dialog.dismiss();
        });
        dialog.show();
    }

    private void applyAuto(String name) {
        prefs = prefs.withAuto(true, name);
        store();
        paint();
    }

    private float listeningPhon() {
        android.media.AudioManager audio = (android.media.AudioManager) getSystemService(AUDIO_SERVICE);
        if (audio == null) return 80f;
        int max = Math.max(1, audio.getStreamMaxVolume(android.media.AudioManager.STREAM_MUSIC));
        int vol = audio.getStreamVolume(android.media.AudioManager.STREAM_MUSIC);
        float ref = Math.max(0.2f, prefs.loudRef / 100f);
        float phon = 80f * (vol / (float) max) / ref;
        if (phon < 30f) return 30f;
        if (phon > 90f) return 90f;
        return phon;
    }

    private String clipboardText() {
        ClipboardManager clipboard = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
        if (clipboard == null || !clipboard.hasPrimaryClip() || clipboard.getPrimaryClip() == null) return "";
        if (clipboard.getPrimaryClip().getItemCount() == 0) return "";
        CharSequence text = clipboard.getPrimaryClip().getItemAt(0).getText();
        if (text == null) return "";
        String value = text.toString();
        return value.length() > 200000 ? value.substring(0, 200000) : value;
    }

    private void openAutoImport(String initial) {
        EditText name = new EditText(this);
        name.setHint("Name");
        name.setTextColor(FG);
        name.setHintTextColor(MUTED);
        EditText body = new EditText(this);
        body.setHint("Paste ParametricEQ or GraphicEQ");
        body.setText(initial == null ? "" : initial);
        body.setTextColor(FG);
        body.setHintTextColor(MUTED);
        body.setMinLines(6);
        body.setGravity(Gravity.TOP);
        Button file = button("Choose file");
        file.setOnClickListener(v -> {
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("*/*");
            try {
                startActivityForResult(intent, REQ_IMPORT);
            } catch (RuntimeException ignored) {
                new AlertDialog.Builder(this).setMessage("No file picker on this phone. Paste the text instead.").setPositiveButton("OK", null).show();
            }
        });
        LinearLayout box = column(8);
        box.setPadding(dp(16), dp(8), dp(16), 0);
        box.addView(name);
        box.addView(body);
        box.addView(file);
        new AlertDialog.Builder(this)
            .setTitle("Import")
            .setView(box)
            .setPositiveButton("Add", (dialog, which) -> {
                String title = name.getText().toString().trim();
                AutoEq.Entry entry = AutoEq.parse(title.isEmpty() ? "Imported" : title, body.getText().toString());
                if (entry == null) {
                    new AlertDialog.Builder(this).setMessage("That text needs Preamp and Filter lines, or a GraphicEQ line.").setPositiveButton("OK", null).show();
                    return;
                }
                AutoEq.save(this, entry);
                applyAuto(entry.name);
            })
            .setNegativeButton("Close", null)
            .show();
    }

    private void readImport(Uri uri) {
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            if (in == null) return;
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            int total = 0;
            while ((n = in.read(buf)) > 0 && total < 262144) {
                out.write(buf, 0, n);
                total += n;
            }
            String title = "Imported";
            String path = uri.getLastPathSegment();
            if (path != null) {
                int slash = path.lastIndexOf('/');
                String file = slash >= 0 ? path.substring(slash + 1) : path;
                int dot = file.lastIndexOf('.');
                title = (dot > 0 ? file.substring(0, dot) : file).replace('_', ' ').trim();
            }
            AutoEq.Entry entry = AutoEq.parse(title, out.toString("UTF-8"));
            if (entry == null) {
                new AlertDialog.Builder(this).setMessage("That file needs Preamp and Filter lines, or a GraphicEQ line.").setPositiveButton("OK", null).show();
                return;
            }
            AutoEq.save(this, entry);
            applyAuto(entry.name);
        } catch (Exception ignored) {
            new AlertDialog.Builder(this).setMessage("That file could not be read.").setPositiveButton("OK", null).show();
        }
    }

    private void askBattery() {
        PowerManager power = (PowerManager) getSystemService(POWER_SERVICE);
        if (power != null && power.isIgnoringBatteryOptimizations(getPackageName())) {
            try {
                startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
                return;
            } catch (RuntimeException ignored) {
                /* fall through */
            }
        }
        try {
            startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName())));
        } catch (RuntimeException ignored) {
            try {
                startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
            } catch (RuntimeException again) {
                startActivity(new Intent(Settings.ACTION_SETTINGS));
            }
        }
    }

    private void paintActions() {
        powerButton.setText(prefs.power ? "On" : "Off");
        stylePrimary(powerButton, prefs.power);
        bypassButton.setText("Bypass");
        stylePrimary(bypassButton, prefs.bypass);
        EqService service = EqService.get();
        boolean playing = service != null && service.tone() != null && service.tone().isPlaying();
        toneButton.setText(playing ? "Stop tone" : "Test tone");
        stylePrimary(toneButton, playing);
        stylePrimary(tenButton, prefs.bandCount == 10);
        stylePrimary(wideButton, prefs.bandCount == 31);
        for (Button chip : presetButtons) {
            stylePrimary(chip, prefs.preset.equals(chip.getTag()));
        }
    }

    private void paintStatus() {
        EqService service = EqService.get();
        paintActions();
        if (!prefs.power || service == null || service.engine() == null) {
            routeView.setText(prefs.power ? "Attaching" : "Off");
            engineView.setText(prefs.power ? "Starting the system mix" : "Not processing");
            if (!prefs.power) {
                detailView.setText("Turn SoundNote on. Leave the notification up so the mixer stays attached to speaker, wired, and Bluetooth output.");
            }
            paintReadout(null);
            paintHeadset(null);
            return;
        }
        EqEngine.State state = service.engine().state();
        routeView.setText(state.route);
        engineView.setText(state.engine + (state.hasControl || state.bypass ? "" : " · no control"));
        detailView.setText(state.detail == null || state.detail.isEmpty()
            ? "Processing the system mix."
            : state.detail);
        paintHeadset(state);
        paintReadout(service.engine());
    }

    private void paintHeadset(EqEngine.State state) {
        if (deviceSwitch != null && deviceSwitch.isChecked() != prefs.btAuto) {
            boolean was = painting;
            painting = true;
            deviceSwitch.setChecked(prefs.btAuto);
            painting = was;
        }
        if (headsetView != null) {
            boolean bluetooth = state != null && state.route != null && state.route.startsWith("Bluetooth");
            if (!bluetooth) {
                headsetView.setText(prefs.btAuto
                    ? "Connect a headset to keep a profile for it."
                    : "Every headset shares one Bluetooth curve.");
            } else if (state.deviceName == null || state.deviceName.isEmpty()) {
                headsetView.setText("Bluetooth is connected. This phone has not reported the headset name.");
            } else if (prefs.autoOn && prefs.autoName != null && !prefs.autoName.isEmpty()) {
                headsetView.setText(state.deviceName + " · " + prefs.autoName);
            } else {
                headsetView.setText(state.deviceName + " · no headphone profile yet");
            }
        }
        if (nameButton != null) {
            boolean bluetooth = state != null && state.route != null && state.route.startsWith("Bluetooth");
            boolean unnamed = state == null || state.deviceName == null || state.deviceName.isEmpty();
            boolean need = bluetooth && unnamed && Build.VERSION.SDK_INT >= 31
                && checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED;
            nameButton.setVisibility(need ? View.VISIBLE : View.GONE);
        }
    }

    private void paintReadout(EqEngine engine) {
        if (readoutView == null) return;
        if (!readoutOpen) {
            readoutView.setText("Status");
            readoutView.setTextColor(ACCENT);
            return;
        }
        readoutView.setTextColor(INFO);
        if (!prefs.power || engine == null) {
            readoutView.setText("Preset     Off\nEQ         Off\nEffects    Off\nBluetooth  Off");
            return;
        }
        readoutView.setText(engine.report());
    }

    private void commitBands() {
        if (painting) return;
        float[] bands = new float[prefs.bands.length];
        for (int i = 0; i < bands.length; i++) {
            bands[i] = bandBars[i].getProgress() / 2f - 12f;
            bandReadout[i].setText(db(bands[i]));
        }
        prefs = prefs.derive(prefs.power, prefs.bypass, "custom", prefs.bandCount, bands, prefs.clarity, prefs.ambience, prefs.punch, prefs.width, prefs.bass);
        store();
    }

    private void commitEffect(int index, int value) {
        if (painting) return;
        int clarity = index == 0 ? value : prefs.clarity;
        int ambience = index == 1 ? value : prefs.ambience;
        int punch = index == 2 ? value : prefs.punch;
        int width = index == 3 ? value : prefs.width;
        int bass = index == 4 ? value : prefs.bass;
        prefs = prefs.derive(prefs.power, prefs.bypass, "custom", prefs.bandCount, prefs.bands, clarity, ambience, punch, width, bass);
        store();
    }

    private void applyPreset(Profiles.Preset preset) {
        boolean toggleOff = preset.id.equals(prefs.preset) && !"flat".equals(preset.id);
        if (toggleOff) {
            applyPreset(Profiles.byId("flat"), false);
            return;
        }
        applyPreset(preset, true);
    }

    private void applyPreset(Profiles.Preset preset, boolean remember) {
        int kept = prefs.bandCount;
        float[] bands = Profiles.resample(preset.bands, Profiles.BANDS_10, Profiles.freqsFor(kept));
        prefs = prefs.derive(prefs.power, false, preset.id, kept, bands, preset.clarity, preset.ambience, preset.punch, preset.width, preset.bass);
        if (remember) Library.touch(this, preset.id);
        store();
        paint();
    }

    private void applySaved(Library.Snap snap) {
        if (snap.id.equals(prefs.preset)) {
            applyPreset(Profiles.byId("flat"), false);
            return;
        }
        boolean rebuild = snap.bandCount != prefs.bandCount;
        float[] bands = new float[snap.bands.length];
        System.arraycopy(snap.bands, 0, bands, 0, bands.length);
        prefs = new Prefs(
            prefs.power,
            false,
            snap.id,
            snap.bandCount,
            bands,
            snap.clarity,
            snap.ambience,
            snap.punch,
            snap.width,
            snap.bass,
            snap.autoOn,
            snap.autoName,
            snap.loudOn,
            snap.loudRef,
            snap.autoStack,
            snap.fine,
            prefs.btAuto,
            snap.autoStrength,
            snap.signature
        );
        Library.touch(this, snap.id);
        store();
        if (rebuild) reopen();
        else paint();
    }

    private void applyRecent(String id) {
        Library.Snap saved = Library.find(this, id);
        if (saved != null) {
            applySaved(saved);
            return;
        }
        if (Profiles.isBuiltin(id)) applyPreset(Profiles.byId(id));
    }

    private Prefs copy(boolean power, boolean bypass) {
        return prefs.derive(power, bypass, prefs.preset, prefs.bandCount, prefs.bands, prefs.clarity, prefs.ambience, prefs.punch, prefs.width, prefs.bass);
    }

    private View fold(String key, String title, String summary, boolean startOpen, View body) {
        boolean open = appearance.open(this, key, startOpen);
        LinearLayout box = column(0);
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(SURFACE);
        shape.setCornerRadius(dp(16));
        stroke(shape);
        box.setBackground(shape);
        box.setPadding(dp(10), dp(6), dp(10), dp(6));
        LinearLayout.LayoutParams boxLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        boxLp.topMargin = dp(8);
        box.setLayoutParams(boxLp);

        LinearLayout head = row();
        TextView chevron = text(open ? "v" : ">", 16, ACCENT, true);
        chevron.setWidth(dp(18));
        TextView label = text(title, 15, FG, true);
        TextView sum = text(summary, 12, MUTED, false);
        sum.setSingleLine(true);
        sum.setVisibility(open ? View.GONE : View.VISIBLE);
        head.addView(chevron);
        head.addView(label);
        head.addView(sum, weight());
        body.setVisibility(open ? View.VISIBLE : View.GONE);
        body.setPadding(0, dp(8), 0, dp(4));
        head.setOnClickListener(v -> {
            boolean next = body.getVisibility() != View.VISIBLE;
            body.setVisibility(next ? View.VISIBLE : View.GONE);
            sum.setVisibility(next ? View.GONE : View.VISIBLE);
            chevron.setText(next ? "v" : ">");
            appearance.setOpen(this, key, next);
        });
        box.addView(head);
        box.addView(body);
        return box;
    }

    private View settingsBody() {
        LinearLayout body = column(10);
        body.addView(text("Colors and one wallpaper, saved on this phone.", 13, MUTED, false));
        LinearLayout grid = column(8);
        LinearLayout row = null;
        for (int i = 0; i < Appearance.LOOKS.length; i++) {
            Appearance.Look look = Appearance.LOOKS[i];
            if (i % 3 == 0) {
                row = row();
                grid.addView(row);
            }
            Button chip = button(look.name);
            chip.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
            chip.setMaxLines(2);
            chip.setSingleLine(false);
            chip.setGravity(Gravity.CENTER);
            chip.setPadding(dp(6), 0, dp(6), 0);
            stylePrimary(chip, !appearance.custom && look.name.equals(appearance.theme));
            chip.setOnClickListener(v -> {
                appearance.theme = look.name;
                appearance.custom = false;
                Appearance.applyThemeWall(this, look.name);
                if ("Winter Sunrise".equals(look.name) || "Retrowave".equals(look.name)) {
                    appearance.veil = 68;
                    appearance.panels = 40;
                }
                appearance.save(this);
                reopen();
            });
            LinearLayout.LayoutParams lp = weight();
            lp.height = dp(52);
            if (i % 3 != 0) lp.leftMargin = dp(8);
            row.addView(chip, lp);
        }
        body.addView(grid);
        body.addView(text("Custom colors", 13, FG, true));
        body.addView(colorRow("Background", 0));
        body.addView(colorRow("Cards", 1));
        body.addView(textBar());
        body.addView(colorRow("Accent", 5));
        body.addView(colorRow("Borders", 6));

        Button pick = button("Wallpaper");
        pick.setOnClickListener(v -> {
            Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
            intent.setType("image/*");
            startActivityForResult(Intent.createChooser(intent, "Wallpaper"), REQ_WALL);
        });
        body.addView(pick);
        if (Appearance.wallpaperFile(this).exists()) {
            Button clear = button("Remove wallpaper");
            clear.setOnClickListener(v -> {
                Appearance.clearWall(this);
                reopen();
            });
            body.addView(clear);
        }
        TextView veilLabel = text("Wallpaper show " + appearance.veil, 13, MUTED, false);
        SeekBar veil = new SeekBar(this);
        veil.setMax(100);
        veil.setProgress(appearance.veil);
        veil.setProgressTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        veil.setThumbTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        veil.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override public void onProgressChanged(SeekBar seekBar, int progress, boolean fromUser) {
                veilLabel.setText("Wallpaper show " + progress);
                if (!fromUser) return;
                appearance.veil = progress;
                appearance.save(MainActivity.this);
            }
            @Override public void onStartTrackingTouch(SeekBar seekBar) {}
            @Override public void onStopTrackingTouch(SeekBar seekBar) {
                reopen();
            }
        });
        body.addView(veilLabel);
        body.addView(veil);
        body.addView(text("0 hides the photo. 100 lets it show through.", 12, MUTED, false));
        TextView panelLabel = text("Panel transparency " + appearance.panels, 13, MUTED, false);
        SeekBar panels = new SeekBar(this);
        panels.setMax(100);
        panels.setProgress(appearance.panels);
        panels.setProgressTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        panels.setThumbTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        panels.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override public void onProgressChanged(SeekBar seekBar, int progress, boolean fromUser) {
                panelLabel.setText("Panel transparency " + progress);
                if (!fromUser) return;
                appearance.panels = progress;
                appearance.save(MainActivity.this);
            }
            @Override public void onStartTrackingTouch(SeekBar seekBar) {}
            @Override public void onStopTrackingTouch(SeekBar seekBar) {
                reopen();
            }
        });
        body.addView(panelLabel);
        body.addView(panels);
        body.addView(text("0 keeps panels solid. 100 lets the wallpaper through the cards.", 12, MUTED, false));
        Button reset = button("Reset colors");
        reset.setOnClickListener(v -> {
            appearance.theme = "Studio";
            appearance.custom = false;
            appearance.save(this);
            reopen();
        });
        body.addView(reset);
        return body;
    }

    private View colorRow(String label, int channel) {
        LinearLayout row = row();
        row.addView(text(label, 14, FG, false), weight());
        Button swatch = new Button(this);
        swatch.setText("");
        swatch.setMinHeight(dp(36));
        GradientDrawable chip = new GradientDrawable();
        chip.setColor(colorChannel(channel));
        chip.setCornerRadius(dp(10));
        chip.setStroke(dp(1), EDGE);
        swatch.setBackground(chip);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(84), dp(36));
        swatch.setOnClickListener(v -> editColor(label, channel));
        row.addView(swatch, lp);
        return row;
    }

    private View textBar() {
        LinearLayout row = row();
        row.addView(text("Text", 14, FG, false));
        row.addView(textSwatch("Header", 2));
        row.addView(textSwatch("Sub", 3));
        row.addView(textSwatch("Info", 4));
        return row;
    }

    private View textSwatch(String label, int channel) {
        LinearLayout col = column(4);
        col.setGravity(Gravity.CENTER_HORIZONTAL);
        Button swatch = new Button(this);
        swatch.setText("");
        swatch.setMinHeight(0);
        swatch.setMinimumHeight(0);
        swatch.setMinWidth(0);
        swatch.setMinimumWidth(0);
        swatch.setPadding(0, 0, 0, 0);
        GradientDrawable chip = new GradientDrawable();
        chip.setColor(colorChannel(channel));
        chip.setCornerRadius(dp(8));
        chip.setStroke(dp(1), EDGE);
        swatch.setBackground(chip);
        swatch.setOnClickListener(v -> editColor(label, channel));
        LinearLayout.LayoutParams chipLp = new LinearLayout.LayoutParams(dp(44), dp(28));
        col.addView(swatch, chipLp);
        col.addView(text(label, 10, MUTED, false));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.leftMargin = dp(8);
        col.setLayoutParams(lp);
        return col;
    }

    private int colorChannel(int channel) {
        Appearance.Look look = appearance.look();
        switch (channel) {
            case 0: return look.bg;
            case 1: return look.surface;
            case 2: return appearance.textHeader();
            case 3: return appearance.textSub();
            case 4: return appearance.textInfo();
            case 6: return appearance.textEdge();
            default: return look.accent;
        }
    }

    private void editColor(String label, int channel) {
        appearance.beginCustom();
        int start = colorChannel(channel);
        float[] hsv = new float[3];
        Color.colorToHSV(start, hsv);
        LinearLayout box = column(8);
        box.setPadding(dp(18), dp(8), dp(18), dp(4));
        View preview = new View(this);
        preview.setLayoutParams(new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(36)));
        GradientDrawable previewShape = new GradientDrawable();
        previewShape.setCornerRadius(dp(10));
        previewShape.setColor(start);
        preview.setBackground(previewShape);
        box.addView(preview);
        SeekBar hue = colorSlider(Math.round(hsv[0]), 360);
        SeekBar sat = colorSlider(Math.round(hsv[1] * 100f), 100);
        SeekBar value = colorSlider(Math.round(hsv[2] * 100f), 100);
        Runnable paint = () -> {
            int color = Color.HSVToColor(new float[] {hue.getProgress(), sat.getProgress() / 100f, value.getProgress() / 100f});
            previewShape.setColor(color);
        };
        SeekBar.OnSeekBarChangeListener listener = new SeekBar.OnSeekBarChangeListener() {
            @Override public void onProgressChanged(SeekBar seekBar, int progress, boolean fromUser) { paint.run(); }
            @Override public void onStartTrackingTouch(SeekBar seekBar) {}
            @Override public void onStopTrackingTouch(SeekBar seekBar) {}
        };
        hue.setOnSeekBarChangeListener(listener);
        sat.setOnSeekBarChangeListener(listener);
        value.setOnSeekBarChangeListener(listener);
        box.addView(text("Hue", 12, MUTED, false));
        box.addView(hue);
        box.addView(text("Saturation", 12, MUTED, false));
        box.addView(sat);
        box.addView(text("Brightness", 12, MUTED, false));
        box.addView(value);
        new AlertDialog.Builder(this)
            .setTitle(label)
            .setView(box)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Use", (dialog, which) -> {
                int color = Color.HSVToColor(new float[] {hue.getProgress(), sat.getProgress() / 100f, value.getProgress() / 100f});
                switch (channel) {
                    case 0: appearance.bgColor = color; break;
                    case 1: appearance.surfaceColor = color; break;
                    case 2: appearance.headerColor = color; break;
                    case 3: appearance.subColor = color; break;
                    case 4: appearance.infoColor = color; break;
                    case 5: appearance.accentColor = color; break;
                    default:
                        appearance.edgeColor = color;
                        appearance.edgeOn = true;
                        break;
                }
                appearance.custom = true;
                appearance.save(this);
                reopen();
            })
            .show();
    }

    private SeekBar colorSlider(int progress, int max) {
        SeekBar bar = new SeekBar(this);
        bar.setMax(max);
        bar.setProgress(progress);
        bar.setProgressTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        bar.setThumbTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        return bar;
    }

    private String presetSummary() {
        String saved = Library.nameOf(this, prefs.preset);
        String name = saved != null ? saved : (Profiles.isBuiltin(prefs.preset) ? Profiles.byId(prefs.preset).name : "Custom");
        return name + " · " + prefs.bandCount + " band";
    }

    private String eqSummary() {
        float min = 0;
        float max = 0;
        for (float band : prefs.bands) {
            min = Math.min(min, band);
            max = Math.max(max, band);
        }
        return prefs.bandCount + " band · " + db(min) + " to " + db(max) + " dB";
    }

    private String fxSummary() {
        return "C" + prefs.clarity + " A" + prefs.ambience + " P" + prefs.punch + " W" + prefs.width + " B" + prefs.bass;
    }

    private String settingsSummary() {
        String wall = Appearance.wallpaperFile(this).exists() ? " · wallpaper" : "";
        return appearance.look().name + wall;
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_LIB_OUT && resultCode == RESULT_OK && data != null && data.getData() != null) {
            writeLibrary(data.getData());
            return;
        }
        if (requestCode == REQ_LIB_IN && resultCode == RESULT_OK && data != null && data.getData() != null) {
            readLibrary(data.getData());
            return;
        }
        if (requestCode == REQ_IMPORT && resultCode == RESULT_OK && data != null && data.getData() != null) {
            readImport(data.getData());
            return;
        }
        if (requestCode != REQ_WALL || resultCode != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            if (in == null) return;
            Bitmap bitmap = BitmapFactory.decodeStream(in);
            if (bitmap == null) return;
            int max = 1600;
            float scale = Math.min(1f, max / (float) Math.max(bitmap.getWidth(), bitmap.getHeight()));
            Bitmap scaled = Bitmap.createScaledBitmap(
                bitmap,
                Math.max(1, Math.round(bitmap.getWidth() * scale)),
                Math.max(1, Math.round(bitmap.getHeight() * scale)),
                true
            );
            try (FileOutputStream out = new FileOutputStream(Appearance.wallpaperFile(this))) {
                scaled.compress(Bitmap.CompressFormat.JPEG, 82, out);
            }
            if (scaled != bitmap) scaled.recycle();
            bitmap.recycle();
            Appearance.markUserWall(this);
            reopen();
        } catch (Exception ignored) {
            if (detailView != null) detailView.setText("Could not save that wallpaper.");
        }
    }

    private View presetBody() {
        return presetRow();
    }

    private void askSave() {
        EditText input = new EditText(this);
        input.setSingleLine(true);
        input.setHint("Profile name");
        input.setTextColor(FG);
        input.setHintTextColor(MUTED);
        int pad = dp(16);
        input.setPadding(pad, pad, pad, pad);
        new AlertDialog.Builder(this)
            .setTitle("Save profile")
            .setView(input)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Save", (dialog, which) -> {
                String name = input.getText().toString().trim();
                if (name.isEmpty()) return;
                Library.Snap snap = Library.capture(prefs, name);
                Library.add(this, snap);
                Library.touch(this, snap.id);
                prefs = prefs.derive(prefs.power, prefs.bypass, snap.id, prefs.bandCount, prefs.bands, prefs.clarity, prefs.ambience, prefs.punch, prefs.width, prefs.bass);
                store();
                paint();
            })
            .show();
    }

    private void askLoad() {
        java.util.List<Library.Snap> all = Library.all(this);
        LinearLayout box = column(6);
        box.setPadding(dp(16), dp(4), dp(16), dp(4));
        if (all.isEmpty()) {
            box.addView(text("Nothing saved on this phone yet.", 13, MUTED, false));
        }
        ScrollView listScroll = new ScrollView(this);
        LinearLayout list = column(4);
        final AlertDialog[] hold = new AlertDialog[1];
        for (Library.Snap snap : all) {
            LinearLayout line = row();
            Button chip = button(snap.name);
            chip.setMinHeight(dp(32));
            chip.setMinimumHeight(dp(32));
            chip.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
            chip.setPadding(dp(8), 0, dp(8), 0);
            chip.setSingleLine(true);
            chip.setEllipsize(TextUtils.TruncateAt.END);
            chip.setOnClickListener(v -> {
                if (hold[0] != null) hold[0].dismiss();
                applySaved(snap);
            });
            Button delete = button("Delete");
            delete.setMinHeight(dp(32));
            delete.setMinimumHeight(dp(32));
            delete.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
            delete.setPadding(dp(4), 0, dp(4), 0);
            delete.setOnClickListener(v -> {
                Library.delete(this, snap.id);
                if (snap.id.equals(prefs.preset)) {
                    prefs = prefs.derive(prefs.power, prefs.bypass, "custom", prefs.bandCount, prefs.bands, prefs.clarity, prefs.ambience, prefs.punch, prefs.width, prefs.bass);
                    store();
                }
                paint();
                if (hold[0] != null) hold[0].dismiss();
                askLoad();
            });
            line.addView(chip, weight());
            LinearLayout.LayoutParams deleteLp = new LinearLayout.LayoutParams(dp(72), dp(32));
            deleteLp.leftMargin = dp(6);
            line.addView(delete, deleteLp);
            list.addView(line);
        }
        listScroll.addView(list);
        LinearLayout.LayoutParams listLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        if (all.size() > 6) listLp.height = dp(240);
        box.addView(listScroll, listLp);
        LinearLayout files = row();
        Button fromFile = button("From file");
        Button toFile = button("To file");
        for (Button item : new Button[] {fromFile, toFile}) {
            item.setMinHeight(dp(32));
            item.setMinimumHeight(dp(32));
            item.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
            item.setPadding(dp(6), 0, dp(6), 0);
        }
        fromFile.setOnClickListener(v -> {
            if (hold[0] != null) hold[0].dismiss();
            importLibrary();
        });
        toFile.setOnClickListener(v -> {
            if (hold[0] != null) hold[0].dismiss();
            exportLibrary();
        });
        LinearLayout.LayoutParams fromLp = weight();
        fromLp.height = dp(32);
        LinearLayout.LayoutParams toLp = weight();
        toLp.height = dp(32);
        toLp.leftMargin = dp(6);
        files.addView(fromFile, fromLp);
        files.addView(toFile, toLp);
        box.addView(files);
        box.addView(text("From file adds profiles. It does not remove the ones already here.", 11, MUTED, false));
        hold[0] = new AlertDialog.Builder(this)
            .setTitle("Load profile")
            .setView(box)
            .setNegativeButton("Close", null)
            .show();
    }

    private void exportLibrary() {
        if (Library.all(this).isEmpty()) {
            android.widget.Toast.makeText(this, "Save a profile first.", android.widget.Toast.LENGTH_SHORT).show();
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, "soundnote-profiles.json");
        startActivityForResult(intent, REQ_LIB_OUT);
    }

    private void importLibrary() {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        startActivityForResult(intent, REQ_LIB_IN);
    }

    private void writeLibrary(Uri uri) {
        try (OutputStream out = getContentResolver().openOutputStream(uri)) {
            if (out == null) return;
            out.write(Library.exportJson(this).getBytes(StandardCharsets.UTF_8));
            android.widget.Toast.makeText(this, "Profiles exported.", android.widget.Toast.LENGTH_SHORT).show();
        } catch (Exception ignored) {
            android.widget.Toast.makeText(this, "Could not write that file.", android.widget.Toast.LENGTH_SHORT).show();
        }
    }

    private void readLibrary(Uri uri) {
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            if (in == null) return;
            ByteArrayOutputStream raw = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) >= 0) raw.write(buf, 0, n);
            int added = Library.importJson(this, raw.toString(StandardCharsets.UTF_8.name()));
            if (added < 0) {
                android.widget.Toast.makeText(this, "That file is not a SoundNote profile list.", android.widget.Toast.LENGTH_SHORT).show();
                return;
            }
            paint();
            android.widget.Toast.makeText(
                this,
                added == 0 ? "No new profiles in that file." : "Added " + added + ". Nothing already here was removed.",
                android.widget.Toast.LENGTH_SHORT
            ).show();
        } catch (Exception ignored) {
            android.widget.Toast.makeText(this, "Could not read that file.", android.widget.Toast.LENGTH_SHORT).show();
        }
    }

    private void paintRecents() {
        if (recentRow == null) return;
        recentRow.setVisibility(View.VISIBLE);
        java.util.List<Library.Pin> pins = Library.recent(this);
        for (int i = 0; i < recentButtons.length; i++) {
            Button chip = recentButtons[i];
            if (chip == null) continue;
            chip.setVisibility(View.VISIBLE);
            if (i >= pins.size()) {
                chip.setText("—");
                chip.setTag(null);
                stylePrimary(chip, false);
                chip.setTextColor(MUTED);
                continue;
            }
            Library.Pin pin = pins.get(i);
            chip.setText(pin.name);
            chip.setTag(pin.id);
            stylePrimary(chip, pin.id.equals(prefs.preset));
        }
    }

    private View presetRow() {
        LinearLayout grid = column(4);
        LinearLayout row = null;
        presetButtons.clear();
        for (int i = 0; i < Profiles.ALL.length; i++) {
            Profiles.Preset preset = Profiles.ALL[i];
            if (i % 4 == 0) {
                row = row();
                grid.addView(row);
            }
            Button chip = button(preset.name);
            chip.setAllCaps(false);
            chip.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
            chip.setPadding(dp(2), 0, dp(2), 0);
            chip.setSingleLine(true);
            chip.setEllipsize(TextUtils.TruncateAt.END);
            chip.setTag(preset.id);
            chip.setOnClickListener(v -> applyPreset(preset));
            presetButtons.add(chip);
            LinearLayout.LayoutParams lp = weight();
            lp.height = dp(30);
            if (i % 4 != 0) lp.leftMargin = dp(4);
            row.addView(chip, lp);
        }
        int remainder = Profiles.ALL.length % 4;
        if (remainder != 0 && row != null) {
            for (int i = remainder; i < 4; i++) {
                View pad = new View(this);
                LinearLayout.LayoutParams lp = weight();
                if (i != 0) lp.leftMargin = dp(4);
                row.addView(pad, lp);
            }
        }
        return grid;
    }

    private View bandRow(int index) {
        LinearLayout row = row();
        row.setGravity(Gravity.CENTER_VERTICAL);
        TextView label = text(labelHz(Profiles.freqsFor(prefs.bandCount)[index]), 12, MUTED, false);
        label.setWidth(dp(48));
        SeekBar bar = new SeekBar(this);
        bar.setMax(48);
        bar.setPadding(0, 0, 0, 0);
        bar.setProgressTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        bar.setThumbTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        bandBars[index] = bar;
        TextView value = text("0", 13, ACCENT, false);
        value.setGravity(Gravity.END);
        value.setWidth(dp(44));
        bandReadout[index] = value;
        bar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override public void onProgressChanged(SeekBar seekBar, int progress, boolean fromUser) {
                value.setText(db(progress / 2f - 12f));
                if (fromUser) commitBands();
            }
            @Override public void onStartTrackingTouch(SeekBar seekBar) {}
            @Override public void onStopTrackingTouch(SeekBar seekBar) {}
        });
        row.addView(label);
        LinearLayout.LayoutParams barLp = weight();
        barLp.height = dp(32);
        row.addView(bar, barLp);
        row.addView(value);
        return row;
    }

    private View effectRow(String name, int index) {
        LinearLayout wrap = column(1);
        LinearLayout top = row();
        TextView value = text(String.valueOf(effectValue(index)), 12, ACCENT, false);
        top.addView(text(name, 13, FG, false), weight());
        top.addView(value);
        SeekBar bar = new SeekBar(this);
        bar.setMax(100);
        bar.setPadding(0, 0, 0, 0);
        bar.setProgress(effectValue(index));
        bar.setProgressTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        bar.setThumbTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        effectBars[index] = bar;
        bar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override public void onProgressChanged(SeekBar seekBar, int progress, boolean fromUser) {
                value.setText(String.valueOf(progress));
                if (fromUser) commitEffect(index, progress);
            }
            @Override public void onStartTrackingTouch(SeekBar seekBar) {}
            @Override public void onStopTrackingTouch(SeekBar seekBar) {}
        });
        wrap.addView(top);
        wrap.addView(bar, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(32)));
        return wrap;
    }

    private int effectValue(int index) {
        switch (index) {
            case 0: return prefs.clarity;
            case 1: return prefs.ambience;
            case 2: return prefs.punch;
            case 3: return prefs.width;
            default: return prefs.bass;
        }
    }

    private void openDeveloperSettings() {
        try {
            startActivity(new Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS));
        } catch (RuntimeException ignored) {
            try {
                startActivity(new Intent(Settings.ACTION_DEVICE_INFO_SETTINGS));
            } catch (RuntimeException again) {
                startActivity(new Intent(Settings.ACTION_SETTINGS));
            }
        }
    }

    private LinearLayout column(int gapDp) {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setShowDividers(LinearLayout.SHOW_DIVIDER_MIDDLE);
        layout.setDividerPadding(0);
        layout.setPadding(0, 0, 0, 0);
        if (gapDp > 0) layout.setDividerDrawable(spacerDrawable(gapDp));
        return layout;
    }

    private LinearLayout row() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.HORIZONTAL);
        layout.setGravity(Gravity.CENTER_VERTICAL);
        return layout;
    }

    private LinearLayout card() {
        LinearLayout card = column(8);
        card.setPadding(dp(10), dp(8), dp(10), dp(8));
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(SURFACE);
        shape.setCornerRadius(dp(16));
        stroke(shape);
        card.setBackground(shape);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(8);
        card.setLayoutParams(lp);
        return card;
    }

    private TextView section(String value) {
        TextView view = text(value, 13, MUTED, true);
        view.setPadding(0, dp(16), 0, dp(4));
        return view;
    }

    private TextView text(String value, int sp, int color, boolean strong) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextColor(color);
        view.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        view.setTypeface(strong ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
        return view;
    }

    private Button button(String label) {
        Button button = new Button(this);
        button.setText(label);
        button.setAllCaps(false);
        button.setTextColor(FG);
        button.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(SURFACE);
        shape.setCornerRadius(dp(22));
        stroke(shape);
        button.setBackground(shape);
        button.setMinHeight(dp(48));
        button.setPadding(dp(16), 0, dp(16), 0);
        return button;
    }

    private void stylePrimary(Button button, boolean on) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(on ? ACCENT : SURFACE);
        shape.setCornerRadius(dp(22));
        if (!on) stroke(shape);
        else if (appearance != null && appearance.look().edge != 0) shape.setStroke(dp(1), EDGE);
        button.setBackground(shape);
        button.setTextColor(on ? BG : FG);
    }

    private void stroke(GradientDrawable shape) {
        if (appearance != null && appearance.look().edge != 0) shape.setStroke(dp(1), EDGE);
    }

    private View spacer(int dp) {
        View view = new View(this);
        view.setLayoutParams(new LinearLayout.LayoutParams(dp(dp), 1));
        return view;
    }

    private android.graphics.drawable.Drawable spacerDrawable(int dp) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setSize(1, dp(dp));
        drawable.setColor(0x00000000);
        return drawable;
    }

    private LinearLayout.LayoutParams weight() {
        return new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private void setBandCount(int count) {
        if (prefs.bandCount == count) return;
        float[] bands;
        if (!"custom".equals(prefs.preset)) {
            Profiles.Preset preset = Profiles.byId(prefs.preset);
            bands = Profiles.resample(preset.bands, Profiles.BANDS_10, Profiles.freqsFor(count));
        } else {
            bands = Profiles.resample(prefs.bands, Profiles.freqsFor(prefs.bandCount), Profiles.freqsFor(count));
        }
        prefs = prefs.derive(prefs.power, prefs.bypass, prefs.preset, count, bands, prefs.clarity, prefs.ambience, prefs.punch, prefs.width, prefs.bass);
        store();
        reopen();
    }

    private static String labelHz(float hz) {
        if (hz >= 1000) {
            float k = hz / 1000f;
            if (k == Math.rint(k)) return ((int) k) + "k";
            String text = Float.toString(Math.round(k * 100f) / 100f);
            return text + "k";
        }
        if (hz == Math.rint(hz)) return String.valueOf((int) hz);
        return String.valueOf(hz);
    }

    private static String db(float value) {
        float rounded = Math.round(value * 2f) / 2f;
        if (rounded == 0) return "0";
        String text = rounded == Math.rint(rounded) ? String.valueOf((int) rounded) : String.valueOf(rounded);
        return rounded > 0 ? "+" + text : text;
    }
}
