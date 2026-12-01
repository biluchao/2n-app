#!/usr/bin/env python3
"""CI 用：把版本号写进 app/index.html 与 app/version.json（PWA 与 APK 共用同一份壳）。"""
import json, os, pathlib, re, sys, datetime

ROOT = pathlib.Path(__file__).resolve().parent.parent
APP = ROOT / "app"
ver = os.environ.get("APP_VERSION", "").strip()
if not ver:
    sys.exit("ERROR: APP_VERSION 为空")
html_path = APP / "index.html"
html = html_path.read_text(encoding="utf-8")
html, n1 = re.subn(r'window\.__APP_VER__="[^"]*"', 'window.__APP_VER__="%s"' % ver, html, count=1)
html, n2 = re.subn(r'window\.__APP_BUILD__="[^"]*"', 'window.__APP_BUILD__="%s"' % os.environ.get("GITHUB_RUN_NUMBER", ""), html, count=1)
if not (n1 and n2):
    sys.exit("ERROR: index.html 缺少 __APP_VER__ / __APP_BUILD__ 标记，请用新版 build_standalone.py 重建 app/")
html_path.write_text(html, encoding="utf-8")

apk_url = "https://github.com/biluchao/2n-app/releases/download/v%s/2n-app.apk" % ver
info = {
    "version": ver,
    "date": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    "apk": apk_url,
    "page": "https://github.com/biluchao/2n-app/releases/tag/v%s" % ver,
    "notes": (os.environ.get("RELEASE_NOTES") or "").strip() or "1+1=2N 策略终端更新",
}
(APP / "version.json").write_text(json.dumps(info, ensure_ascii=False, indent=2), encoding="utf-8")
print("stamped app %s" % ver)
