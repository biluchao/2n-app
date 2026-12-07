package com.biluchao.jizhang;

import android.app.Notification;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 读取微信 / 支付宝的收付款通知，落成本地事件。
 * 不联网、不上传；只在用户手动开启“通知使用权”后工作。
 */
public class PayListenerService extends NotificationListenerService {
    public static final String PREFS = "jz_pay";
    public static final String KEY = "events";
    private static final String TAG = "JZPay";
    private static final Pattern AMT = Pattern.compile("(?:[¥￥]\\s*)([0-9]{1,7}(?:\\.[0-9]{1,2})?)|([0-9]{1,7}(?:\\.[0-9]{1,2})?)\\s*元");

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            if (sbn == null || sbn.getNotification() == null) return;
            String pkg = sbn.getPackageName();
            String src = "com.tencent.mm".equals(pkg) ? "微信"
                    : "com.eg.android.AlipayGphone".equals(pkg) ? "支付宝" : null;
            if (src == null) return;
            Bundle ex = sbn.getNotification().extras;
            String title = text(ex.getCharSequence(Notification.EXTRA_TITLE));
            String body = text(ex.getCharSequence(Notification.EXTRA_TEXT));
            String big = text(ex.getCharSequence(Notification.EXTRA_BIG_TEXT));
            String all = (title + " " + body + " " + big).trim();
            if (all.isEmpty()) return;
            boolean payWord = all.contains("付款") || all.contains("支付") || all.contains("收款")
                    || all.contains("消费") || all.contains("转账") || all.contains("到账") || all.contains("支出");
            if (!payWord) return;
            double amt = extract(all);
            if (amt <= 0) return;
            String kind = (all.contains("收款") || all.contains("到账") || all.contains("收入")) ? "in" : "out";
            SharedPreferences sp = getSharedPreferences(PREFS, MODE_PRIVATE);
            JSONArray arr;
            try { arr = new JSONArray(sp.getString(KEY, "[]")); } catch (Exception e) { arr = new JSONArray(); }
            String id = sbn.getPostTime() + "-" + sbn.getId();
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.optJSONObject(i);
                if (o != null && id.equals(o.optString("id"))) return;
            }
            JSONObject o = new JSONObject();
            o.put("id", id);
            o.put("ts", sbn.getPostTime());
            o.put("amt", amt);
            o.put("kind", kind);
            o.put("src", src);
            o.put("raw", all.length() > 120 ? all.substring(0, 120) : all);
            arr.put(o);
            while (arr.length() > 200) arr.remove(0);
            sp.edit().putString(KEY, arr.toString()).apply();
        } catch (Exception e) {
            Log.w(TAG, "parse failed", e);
        }
    }

    private static String text(CharSequence cs) { return cs == null ? "" : cs.toString(); }

    private static double extract(String s) {
        Matcher m = AMT.matcher(s);
        while (m.find()) {
            String v = m.group(1) != null ? m.group(1) : m.group(2);
            try {
                double d = Double.parseDouble(v);
                if (d > 0 && d < 1000000) return d;
            } catch (Exception ignore) { }
        }
        return 0;
    }
}
