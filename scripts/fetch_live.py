#!/usr/bin/env python3
"""v1.1 把交易所最近的 K 线写成静态镜像：app/data/live/<SYM>_<tf>.json

手机上直连币安经常被网络挡住 / TLS 握手卡住，页面的实时拉取就会一直失败，
图表停在「安装包里内置的那一段」不再前进。这个脚本在 GitHub Actions 上跑
（runner 在境外，能连交易所），把最近几百根收盘 K 线落成同源静态文件，
页面拿不到交易所数据时改拿它，照样会自动续上最新 K 线。

格式（紧凑，一行一个文件，约 25KB/品种）：
    {"at":毫秒,"sym":"BTCUSDT","tf":"5m","bars":[[ms,o,h,l,c,v],...]}

用法：python3 scripts/fetch_live.py        # 在仓库根目录
      --out 目录（默认 app/data/live）   --only BTCUSDT_5m,ETHUSDT_5m
"""
import json
import pathlib
import sys
import time
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "app" / "data" / "live"

HOSTS = [
    "https://data-api.binance.vision/api/v3/klines",
    "https://api.binance.com/api/v3/klines",
    "https://api1.binance.com/api/v3/klines",
]

# (品种, 周期, 根数)：6 个品种的 5m 是主图，BTC 的 3m/15m/1h 是副周期复盘（v181 提到 600 根，跨周期更稳）
WANT = [
    ("BTCUSDT", "5m", 300), ("ETHUSDT", "5m", 300), ("SOLUSDT", "5m", 300),
    ("BNBUSDT", "5m", 300), ("XRPUSDT", "5m", 300), ("DOGEUSDT", "5m", 300),
    ("BTCUSDT", "15m", 600), ("BTCUSDT", "1h", 600), ("BTCUSDT", "3m", 600),
]
IV = {"5m": 300000, "15m": 900000, "1h": 3600000, "3m": 180000}


def klines(sym, tf, limit, tries=2):
    """取最近 limit 根；失败返回 None（保留旧文件，绝不覆盖成空）。"""
    last = None
    for att in range(tries):
        for host in HOSTS:
            url = "%s?symbol=%s&interval=%s&limit=%d" % (host, sym, tf, limit)
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "2n-live/1.0"})
                arr = json.loads(urllib.request.urlopen(req, timeout=10).read())
                if isinstance(arr, list) and arr:
                    return [[int(b[0]), float(b[1]), float(b[2]), float(b[3]), float(b[4]), float(b[5])]
                            for b in arr]
            except Exception as e:  # noqa: BLE001
                last = e
        time.sleep(0.8 * (att + 1))
    print("WARN %s %s 取数失败：%s" % (sym, tf, last), file=sys.stderr)
    return None


def main() -> int:
    out = OUT
    only = None
    argv = sys.argv[1:]
    for i, a in enumerate(argv):
        if a == "--out" and i + 1 < len(argv):
            out = pathlib.Path(argv[i + 1])
        if a == "--only" and i + 1 < len(argv):
            only = set(x.strip() for x in argv[i + 1].split(",") if x.strip())
    out.mkdir(parents=True, exist_ok=True)

    at = int(time.time() * 1000)
    wrote = kept = 0
    todo = [(s, t, n) for (s, t, n) in WANT if not only or ("%s_%s" % (s, t)) in only]
    # 并发取数：每个品种依次试 3 台主机太慢，9 个品种串行会把 10 分钟的定时任务拖爆
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(max_workers=6) as pool:
        fetched = dict(zip([(s, t) for (s, t, n) in todo],
                           pool.map(lambda x: klines(x[0], x[1], x[2]), todo)))
    for sym, tf, n in todo:
        key = "%s_%s" % (sym, tf)
        bars = fetched.get((sym, tf))
        dst = out / (key + ".json")
        if not bars:
            if dst.exists():
                kept += 1  # 拿不到就留着上一次的文件，页面还能用
            continue
        # 去掉没收盘的最后一根（正在走的 K 线会变，固化下来反而误导）
        if len(bars) > 1:
            bars = bars[:-1]
        doc = {"at": at, "sym": sym, "tf": tf, "bars": bars}
        dst.write_text(json.dumps(doc, separators=(",", ":")), encoding="utf-8")
        wrote += 1
        print("%-14s %4d 根  %.1f KB  %s" % (key, len(bars), dst.stat().st_size / 1024,
                                            time.strftime("%m-%d %H:%M", time.localtime(at / 1000))))
    print("mirror: 写入 %d 个，保留旧文件 %d 个 → %s" % (wrote, kept, out))
    if wrote == 0 and kept == 0:
        print("ERROR: 一个镜像都没写出来", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())