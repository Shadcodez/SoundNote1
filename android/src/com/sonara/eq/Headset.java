package com.sonara.eq;

import android.Manifest;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.content.Context;
import android.content.pm.PackageManager;
import android.media.AudioDeviceInfo;
import android.os.Build;

import java.util.Locale;
import java.util.Set;

/** The Bluetooth output that is actually playing, keyed by address when the phone allows it. */
final class Headset {
    static final class Heard {
        final String key;
        final String name;

        Heard(String key, String name) {
            this.key = key == null ? "" : key;
            this.name = name == null ? "" : name;
        }
    }

    private Headset() {}

    static Heard identify(Context context, AudioDeviceInfo device) {
        if (device == null || !bluetooth(device.getType())) return null;
        String address = address(device);
        String name = clean(product(device));
        if (name.isEmpty()) {
            String looked = bonded(context, address);
            if (looked != null) name = clean(looked);
        }
        String key = mac(address);
        if (key == null) {
            String compact = AutoEq.compact(name);
            if (compact.length() < 3) return new Heard("", name);
            key = "n" + (compact.length() > 40 ? compact.substring(0, 40) : compact);
        }
        return new Heard(key, name);
    }

    static boolean bluetooth(int type) {
        return type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP
            || type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO
            || type == 26
            || type == 27
            || type == 30;
    }

    private static String address(AudioDeviceInfo device) {
        if (Build.VERSION.SDK_INT < 28) return "";
        try {
            String value = device.getAddress();
            return value == null ? "" : value.trim();
        } catch (SecurityException ignored) {
            return "";
        }
    }

    private static String product(AudioDeviceInfo device) {
        try {
            CharSequence value = device.getProductName();
            return value == null ? "" : value.toString().trim();
        } catch (SecurityException ignored) {
            return "";
        }
    }

    private static String bonded(Context context, String address) {
        if (address == null || address.isEmpty()) return null;
        if (Build.VERSION.SDK_INT >= 31
            && context.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) {
            return null;
        }
        BluetoothManager manager = (BluetoothManager) context.getSystemService(Context.BLUETOOTH_SERVICE);
        if (manager == null) return null;
        BluetoothAdapter adapter = manager.getAdapter();
        if (adapter == null) return null;
        try {
            Set<BluetoothDevice> devices = adapter.getBondedDevices();
            if (devices == null) return null;
            for (BluetoothDevice device : devices) {
                if (device.getAddress() != null && device.getAddress().equalsIgnoreCase(address)) {
                    return device.getName();
                }
            }
        } catch (SecurityException ignored) {
            return null;
        }
        return null;
    }

    private static String mac(String address) {
        if (address == null) return null;
        StringBuilder hex = new StringBuilder();
        for (int i = 0; i < address.length(); i++) {
            char c = address.charAt(i);
            if (c >= '0' && c <= '9') hex.append(c);
            else if (c >= 'a' && c <= 'f') hex.append(c);
            else if (c >= 'A' && c <= 'F') hex.append((char) (c - 'A' + 'a'));
        }
        if (hex.length() != 12) return null;
        return hex.toString();
    }

    private static String clean(String name) {
        if (name == null) return "";
        String trimmed = name.trim();
        if (trimmed.isEmpty()) return "";
        String lower = trimmed.toLowerCase(Locale.US);
        if (lower.equals("bluetooth") || lower.equals("headset") || lower.equals("headphones")
            || lower.equals("headphone") || lower.equals("earbud") || lower.equals("earbuds")
            || lower.equals("speaker") || lower.equals("audio") || lower.equals("a2dp")
            || lower.equals(Build.MODEL.toLowerCase(Locale.US))
            || lower.equals(Build.DEVICE.toLowerCase(Locale.US))
            || lower.equals(Build.PRODUCT.toLowerCase(Locale.US))) {
            return "";
        }
        return trimmed.length() > 80 ? trimmed.substring(0, 80) : trimmed;
    }
}
