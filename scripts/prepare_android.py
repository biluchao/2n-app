#!/usr/bin/env python3
"""CI 用：给 Capacitor 生成的 android 工程写死版本号，并挂上固定签名密钥。
固定签名是「应用内更新」能覆盖安装的前提；android/ 由 npx cap add 生成，所以每次构建后补一次。
"""
import os, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
GRADLE = ROOT / "android" / "app" / "build.gradle"
ver = os.environ.get("APP_VERSION", "0.0.0")
code = os.environ.get("APP_VERSION_CODE") or os.environ.get("GITHUB_RUN_NUMBER") or "1"

if not GRADLE.exists():
    sys.exit("ERROR: 先执行 npx cap add android")
s = GRADLE.read_text(encoding="utf-8")
s, n1 = re.subn(r'versionCode\s+\d+', "versionCode %s" % int(code), s, count=1)
s, n2 = re.subn(r'versionName\s+"[^"]*"', 'versionName "%s"' % ver, s, count=1)
if not (n1 and n2):
    sys.exit("ERROR: build.gradle 里没找到 versionCode/versionName")

block = '''

// == 2N 固定签名 / 应用内更新（由 scripts/prepare_android.py 注入）==
android {
    signingConfigs {
        stable {
            storeFile file(System.getenv("KEYSTORE_PATH") ?: "/nonexistent/2n.p12")
            storePassword System.getenv("KEYSTORE_PASS") ?: ""
            keyAlias System.getenv("KEY_ALIAS") ?: "2n"
            keyPassword System.getenv("KEY_PASS") ?: ""
            storeType "PKCS12"
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.stable
        }
        release {
            signingConfig signingConfigs.stable
        }
    }
}
'''
if "signingConfigs.stable" not in s:
    s = s.rstrip() + block
GRADLE.write_text(s, encoding="utf-8")
print("android version %s (%s) + stable signing ok" % (ver, code))

# == 2N 前台服务：清单权限 + service/receiver + 通知小图标（由 prepare_android.py 注入）==
MANIFEST = ROOT / "android" / "app" / "src" / "main" / "AndroidManifest.xml"
if not MANIFEST.exists():
    sys.exit("ERROR: 缺少 AndroidManifest.xml")
m = MANIFEST.read_text(encoding="utf-8")

if "FOREGROUND_SERVICE" not in m:
    perms = (
        '    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />\n'
        '    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_DATA_SYNC" />\n'
        '    <uses-permission android:name="android.permission.WAKE_LOCK" />\n'
        '    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n'
    )
    anchor = '    <!-- Permissions -->'
    if anchor in m:
        m = m.replace(anchor, perms + anchor, 1)
    else:
        m = m.replace("</manifest>", perms + "</manifest>", 1)

if "AndroidForegroundService" not in m:
    block = (
        '\n        <receiver android:name="io.capawesome.capacitorjs.plugins.foregroundservice.NotificationActionBroadcastReceiver" />\n'
        '        <service android:name="io.capawesome.capacitorjs.plugins.foregroundservice.AndroidForegroundService"\n'
        '            android:foregroundServiceType="dataSync"\n'
        '            android:exported="false" />\n'
    )
    m = m.replace("    </application>", block + "    </application>", 1)

MANIFEST.write_text(m, encoding="utf-8")

# 通知小图标：直接复用启动图标，落成 drawable 资源
res = ROOT / "android" / "app" / "src" / "main" / "res"
dst = res / "drawable" / "ic_stat_2n.png"
if not dst.exists():
    for cand in ["mipmap-xxxhdpi/ic_launcher.png", "mipmap-xxhdpi/ic_launcher.png", "mipmap-xhdpi/ic_launcher.png"]:
        src = res / cand
        if src.exists():
            dst.write_bytes(src.read_bytes())
            break
print("foreground service manifest + icon ok")

# == 2N 开机恢复（由 prepare_android.py 注入）：BOOT_COMPLETED 只发一条通知，
# Android 10+ 不允许后台直接拉起界面，用户点一下才打开 App 恢复后台守护。
MANIFEST2 = MANIFEST.read_text(encoding="utf-8")
if "BOOT_COMPLETED" not in MANIFEST2:
    MANIFEST2 = MANIFEST2.replace(
        "    <!-- Permissions -->",
        '    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />\n    <!-- Permissions -->',
        1,
    )
    MANIFEST2 = MANIFEST2.replace(
        "    </application>",
        '''
        <receiver android:name=".BootReceiver" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
            </intent-filter>
        </receiver>
    </application>''',
        1,
    )
    MANIFEST.write_text(MANIFEST2, encoding="utf-8")

JAVA = ROOT / "android" / "app" / "src" / "main" / "java" / "com" / "twon" / "strategy"
JAVA.mkdir(parents=True, exist_ok=True)
BOOT_JAVA = '''package com.twon.strategy;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/** 手机重启后提醒打开一次：Android 10+ 不允许后台直接拉起界面，只能发通知等用户点。 */
public class BootReceiver extends BroadcastReceiver {
  @Override
  public void onReceive(Context ctx, Intent intent) {
    try {
      if (intent == null || !Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) return;
      NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
      if (nm == null) return;
      String ch = "2n-boot";
      if (Build.VERSION.SDK_INT >= 26) {
        nm.createNotificationChannel(new NotificationChannel(ch, "开机恢复提醒", NotificationManager.IMPORTANCE_HIGH));
      }
      Intent open = new Intent(ctx, MainActivity.class);
      open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
      int flags = Build.VERSION.SDK_INT >= 23
          ? (PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT)
          : PendingIntent.FLAG_UPDATE_CURRENT;
      PendingIntent pi = PendingIntent.getActivity(ctx, 77, open, flags);
      Notification.Builder b = Build.VERSION.SDK_INT >= 26
          ? new Notification.Builder(ctx, ch) : new Notification.Builder(ctx);
      b.setContentTitle("1+1=2N · 点一下恢复信号守护")
       .setContentText("手机重启后要打开一次 App，后台取数和提醒才会继续")
       .setSmallIcon(ctx.getResources().getIdentifier("ic_stat_2n", "drawable", ctx.getPackageName()) != 0
           ? ctx.getResources().getIdentifier("ic_stat_2n", "drawable", ctx.getPackageName())
           : android.R.drawable.stat_notify_sync)
       .setContentIntent(pi).setAutoCancel(true);
      if (Build.VERSION.SDK_INT >= 16) b.setPriority(Notification.PRIORITY_HIGH);
      nm.notify(7788, b.build());
    } catch (Exception e) { }
  }
}
'''
(JAVA / "BootReceiver.java").write_text(BOOT_JAVA, encoding="utf-8")
print("boot receiver injected")

# == 2N 图标与名称（v182）：全密度启动图 / 自适应前景 / 状态栏剪影 + 应用名 2N ==
ICON_SRC = ROOT / "app" / "icons"
RES = ROOT / "android" / "app" / "src" / "main" / "res"
if ICON_SRC.exists():
    for _d in ("mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"):
        for _n in ("ic_launcher.png", "ic_launcher_round.png", "ic_launcher_foreground.png"):
            _src = ICON_SRC / ("mipmap-" + _d) / _n
            if _src.exists():
                _dst = RES / ("mipmap-" + _d) / _n
                _dst.parent.mkdir(parents=True, exist_ok=True)
                _dst.write_bytes(_src.read_bytes())
        _src = ICON_SRC / ("drawable-" + _d) / "ic_stat_2n.png"
        if _src.exists():
            _dst = RES / ("drawable-" + _d) / "ic_stat_2n.png"
            _dst.parent.mkdir(parents=True, exist_ok=True)
            _dst.write_bytes(_src.read_bytes())
    _src = ICON_SRC / "drawable" / "ic_stat_2n.png"
    if _src.exists():
        _dst = RES / "drawable" / "ic_stat_2n.png"
        _dst.parent.mkdir(parents=True, exist_ok=True)
        _dst.write_bytes(_src.read_bytes())
    _ANY = RES / "mipmap-anydpi-v26"
    _ANY.mkdir(parents=True, exist_ok=True)
    _XML = ('<?xml version="1.0" encoding="utf-8"?>\n'
            '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
            '    <background android:drawable="@color/ic_launcher_background"/>\n'
            '    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n'
            '</adaptive-icon>\n')
    for _n in ("ic_launcher.xml", "ic_launcher_round.xml"):
        (_ANY / _n).write_text(_XML, encoding="utf-8")
    _VAL = RES / "values"
    _VAL.mkdir(parents=True, exist_ok=True)
    (_VAL / "ic_launcher_background.xml").write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
        '    <color name="ic_launcher_background">#0B0B0F</color>\n</resources>\n',
        encoding="utf-8")
    print("2n icons injected")
STR = RES / "values" / "strings.xml"
if STR.exists():
    txt = STR.read_text(encoding="utf-8")
    txt2 = re.subn(r'(<string name="app_name">)[^<]*(</string>)', r'\g<1>2N\g<2>', txt)
    if txt2[1]:
        STR.write_text(txt2[0], encoding="utf-8")
        print("app_name -> 2N")
MAN = ROOT / "android" / "app" / "src" / "main" / "AndroidManifest.xml"
if MAN.exists():
    xml = MAN.read_text(encoding="utf-8")
    xml2 = re.subn(r'android:label="[^"]*"', 'android:label="2N"', xml, count=1)
    if xml2[1]:
        MAN.write_text(xml2[0], encoding="utf-8")
        print("manifest label -> 2N")
