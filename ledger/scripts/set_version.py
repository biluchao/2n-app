#!/usr/bin/env python3
"""CI：把版本号写进 app/index.html 与 version.json。"""
import json, os, pathlib, re, sys, datetime
ROOT = pathlib.Path(__file__).resolve().parent.parent
ver = os.environ.get("APP_VERSION", "").strip()
if not ver:
    sys.exit("ERROR: APP_VERSION 为空")
html = (ROOT / "app" / "index.html").read_text(encoding="utf-8")
html, n1 = re.subn(r'window\.__APP_VER__="[^"]*"', 'window.__APP_VER__="%s"' % ver, html, count=1)
html, n2 = re.subn(r'window\.__APP_BUILD__="[^"]*"', 'window.__APP_BUILD__="%s"' % os.environ.get("GITHUB_RUN_NUMBER", ""), html, count=1)
if not (n1 and n2):
    sys.exit("ERROR: index.html 缺少 __APP_VER__ / __APP_BUILD__")
(ROOT / "app" / "index.html").write_text(html, encoding="utf-8")
info = {
    "version": ver,
    "date": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    "apk": "https://github.com/biluchao/jizhang/releases/download/v%s/jizhang.apk" % ver,
    "page": "https://github.com/biluchao/jizhang/releases/tag/v%s" % ver,
    "notes": (os.environ.get("RELEASE_NOTES") or "").strip() or "记账更新",
}
(ROOT / "app" / "version.json").write_text(json.dumps(info, ensure_ascii=False, indent=2), encoding="utf-8")
print("stamped", ver)
