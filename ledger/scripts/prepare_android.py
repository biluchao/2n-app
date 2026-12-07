#!/usr/bin/env python3
"""CI：写版本号、固定签名、复制图标、注入支付监听的原生代码与清单。"""
import os, pathlib, re, shutil, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
AND = ROOT / "android"
GRADLE = AND / "app" / "build.gradle"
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

// == 记账 固定签名（scripts/prepare_android.py 注入）==
android {
    signingConfigs {
        stable {
            storeFile file(System.getenv("KEYSTORE_PATH") ?: "/nonexistent/jz.p12")
            storePassword System.getenv("KEYSTORE_PASS") ?: ""
            keyAlias System.getenv("KEY_ALIAS") ?: "2n"
            keyPassword System.getenv("KEY_PASS") ?: ""
            storeType "PKCS12"
        }
    }
    buildTypes {
        debug { signingConfig signingConfigs.stable }
        release { signingConfig signingConfigs.stable }
    }
}
'''
if "signingConfigs.stable" not in s:
    s = s.rstrip() + block
GRADLE.write_text(s, encoding="utf-8")
print("version %s (%s) + signing ok" % (ver, code))

# ---- 原生 Java ----
PKG_DIR = AND / "app" / "src" / "main" / "java" / "com" / "biluchao" / "jizhang"
PKG_DIR.mkdir(parents=True, exist_ok=True)
for f in ("PayListenerService.java", "PayBridgePlugin.java"):
    shutil.copyfile(ROOT / "android-src" / f, PKG_DIR / f)
(PKG_DIR / "MainActivity.java").write_text('''package com.biluchao.jizhang;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(PayBridgePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
''', encoding="utf-8")
print("java sources ok")

# ---- 清单：通知读取服务 + 通知权限 ----
MAN = AND / "app" / "src" / "main" / "AndroidManifest.xml"
m = MAN.read_text(encoding="utf-8")
if "POST_NOTIFICATIONS" not in m:
    m = m.replace("</manifest>", '    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n</manifest>', 1)
if "PayListenerService" not in m:
    svc = ('        <service android:name=".PayListenerService"\n'
           '            android:label="记账支付监听"\n'
           '            android:exported="true"\n'
           '            android:permission="android.permission.BIND_NOTIFICATION_LISTENER_SERVICE">\n'
           '            <intent-filter>\n'
           '                <action android:name="android.service.notification.NotificationListenerService" />\n'
           '            </intent-filter>\n'
           '        </service>\n')
    m = m.replace("    </application>", svc + "    </application>", 1)
MAN.write_text(m, encoding="utf-8")
print("manifest ok")

# ---- 图标 ----
RES = AND / "app" / "src" / "main" / "res"
for dpi in ("mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"):
    src_d = ROOT / "icons" / "launcher" / ("mipmap-" + dpi)
    dst_d = RES / ("mipmap-" + dpi)
    dst_d.mkdir(parents=True, exist_ok=True)
    for name in ("ic_launcher.png", "ic_launcher_round.png", "jz_fg.png"):
        shutil.copyfile(src_d / name, dst_d / name)
anydpi = RES / "mipmap-anydpi-v26"
anydpi.mkdir(parents=True, exist_ok=True)
for name in ("ic_launcher.xml", "ic_launcher_round.xml"):
    (anydpi / name).write_text('''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/jz_icon_bg" />
    <foreground android:drawable="@mipmap/jz_fg" />
</adaptive-icon>
''', encoding="utf-8")
vals = RES / "values" / "colors.xml"
if vals.exists():
    v = vals.read_text(encoding="utf-8")
    if "jz_icon_bg" not in v:
        v = v.replace("</resources>", '    <color name="jz_icon_bg">#0A0A0B</color>\n</resources>', 1)
    vals.write_text(v, encoding="utf-8")
else:
    vals.write_text('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="jz_icon_bg">#0A0A0B</color>\n</resources>\n', encoding="utf-8")

strings = RES / "values" / "strings.xml"
if strings.exists():
    st = strings.read_text(encoding="utf-8")
    st = re.sub(r'<string name="app_name">[^<]*</string>', '<string name="app_name">记账</string>', st, count=1)
    st = re.sub(r'<string name="title_activity_main">[^<]*</string>', '<string name="title_activity_main">记账</string>', st, count=1)
    strings.write_text(st, encoding="utf-8")
print("icons + strings ok")
