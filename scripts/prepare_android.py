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
