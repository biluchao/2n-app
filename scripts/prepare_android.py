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
