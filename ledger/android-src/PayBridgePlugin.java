package com.biluchao.jizhang;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;

@CapacitorPlugin(name = "PayBridge")
public class PayBridgePlugin extends Plugin {

    @PluginMethod
    public void pending(PluginCall call) {
        JSObject ret = new JSObject();
        try {
            SharedPreferences sp = getContext().getSharedPreferences(PayListenerService.PREFS, Context.MODE_PRIVATE);
            ret.put("events", new JSONArray(sp.getString(PayListenerService.KEY, "[]")));
            sp.edit().putString(PayListenerService.KEY, "[]").apply();
        } catch (Exception e) {
            ret.put("events", new JSONArray());
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void isEnabled(PluginCall call) {
        JSObject ret = new JSObject();
        boolean ok = false;
        try {
            ComponentName cn = new ComponentName(getContext(), PayListenerService.class);
            String flat = Settings.Secure.getString(getContext().getContentResolver(), "enabled_notification_listeners");
            ok = flat != null && flat.contains(cn.flattenToString());
        } catch (Exception ignore) { }
        ret.put("enabled", ok);
        call.resolve(ret);
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        } catch (Exception ignore) { }
        call.resolve();
    }
}
