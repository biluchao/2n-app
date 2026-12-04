#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""2N 终端（Windows/PC 端）
- 采集行情（币安公开 K 线，只读）
- 保存手机同步来的交易记录（JSONL）
- 本机模拟订单（纸面撮合，不接任何交易所、不需要 API Key）
- 给手机端提供 HTTP 接口：/api/health /api/bars /api/log /api/order(s) /api/collector

用法（Windows）：
    python terminal.py --port 8788 --token 你的口令
手机端填 http://电脑局域网IP:8788 + 同一个口令 即可。

只用标准库，不需要 pip 安装任何东西。数据都落在本文件旁边的 data/ 目录。
"""
import argparse, json, os, sys, threading, time, urllib.request, urllib.parse, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

VER = "term/v1"
HOSTS = ["https://data-api.binance.vision/api/v3/klines",
         "https://api.binance.com/api/v3/klines",
         "https://api1.binance.com/api/v3/klines"]
if getattr(sys, "frozen", False):
    ROOT = os.path.dirname(os.path.abspath(sys.executable))   # 打包成 exe 后，数据放在 exe 旁边
else:
    ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ROOT, "data")
os.makedirs(DATA, exist_ok=True)
LOG = os.path.join(DATA, "log.jsonl")
ORD = os.path.join(DATA, "orders.json")
CFG = os.path.join(DATA, "config.json")

_lock = threading.Lock()
_cache = {}          # (sym,iv,lim) -> (at, raw)
_state = {"collector": False, "lastFetch": 0, "lastErr": None, "bars": 0}


def load_cfg():
    try:
        with open(CFG, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}


def save_cfg(obj):
    with open(CFG, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)


def fetch_klines(sym, iv, lim):
    """一次抓 1000 根缓存 15 秒，所有 limit 共用这份缓存（手机换周期/刷新都不必重复下载）"""
    lim = max(50, min(1000, int(lim)))
    bucket = 200 if lim <= 200 else (500 if lim <= 500 else 1000)
    key = (sym, iv, bucket)
    now = time.time()
    hit = _cache.get(key)
    if hit and now - hit[0] < 60:
        return hit[1][-lim:]
    last = None
    for base in HOSTS:
        try:
            q = urllib.parse.urlencode({"symbol": sym, "interval": iv, "limit": bucket})
            req = urllib.request.Request(base + "?" + q, headers={"User-Agent": "2n-terminal"})
            raw = json.loads(urllib.request.urlopen(req, timeout=10).read().decode("utf-8"))
            if isinstance(raw, list) and raw:
                _cache[key] = (now, raw)
                _state["bars"] = len(raw)
                _state["lastFetch"] = int(now)
                _state["lastErr"] = None
                return raw[-lim:]
        except Exception as e:
            last = str(e)[:120]
    _state["lastErr"] = last
    raise RuntimeError("取数失败：" + (last or "网络不通"))




# ============ 本地行情库：电脑下载一次，手机直接读（不再每次都拉币安） ============
BARDIR = os.path.join(DATA, "bars")
os.makedirs(BARDIR, exist_ok=True)
IV_MS = {"1m": 60000, "3m": 180000, "5m": 300000, "15m": 900000, "30m": 1800000,
         "1h": 3600000, "2h": 7200000, "4h": 14400000, "6h": 21600000,
         "8h": 28800000, "12h": 43200000, "1d": 86400000}


def bar_file(sym, iv):
    return os.path.join(BARDIR, "%s_%s.json" % (sym.upper(), iv))


def bars_load(sym, iv):
    try:
        with open(bar_file(sym, iv), "r", encoding="utf-8") as f:
            j = json.load(f)
        rows = j.get("rows") if isinstance(j, dict) else j
        return rows if isinstance(rows, list) else []
    except Exception:
        return []


def bars_save(sym, iv, rows):
    if not rows:
        return 0
    old = bars_load(sym, iv)
    m = {}
    for r in old + rows:
        if isinstance(r, list) and len(r) >= 6:
            m[int(r[0])] = r
    merged = [m[k] for k in sorted(m)]
    tmp = bar_file(sym, iv) + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump({"sym": sym.upper(), "interval": iv, "rows": merged,
                   "updated": int(time.time())}, f)
    os.replace(tmp, bar_file(sym, iv))
    return len(merged)


def bars_fetch_pages(sym, iv, want):
    """从最新往过去翻页，最多 want 根；返回按时间升序的原样数组"""
    step = IV_MS.get(iv, 300000)
    out = {}
    end = None
    guard = 0
    while len(out) < want and guard < 40:
        guard += 1
        n = min(1000, want - len(out))
        q = {"symbol": sym, "interval": iv, "limit": n}
        if end:
            q["endTime"] = end
        raw = None
        last = None
        for base in HOSTS:
            try:
                req = urllib.request.Request(base + "?" + urllib.parse.urlencode(q),
                                             headers={"User-Agent": "2n-terminal"})
                got = json.loads(urllib.request.urlopen(req, timeout=25).read().decode("utf-8"))
                if isinstance(got, list) and got:
                    raw = got
                    break
            except Exception as e:
                last = str(e)[:100]
        if not raw:
            raise RuntimeError("下载失败：" + (last or "网络不通"))
        for r in raw:
            out[int(r[0])] = r
        if len(raw) < n:
            break
        end = int(raw[0][0]) - 1
    return [out[k] for k in sorted(out)]


def bars_get(sym, iv, lim):
    """优先读本地库；库里不够新就去抓并合并。返回最多 lim 根"""
    lim = max(50, min(5000, int(lim)))
    step = IV_MS.get(iv, 300000)
    local = bars_load(sym, iv)
    fresh = False
    if local:
        last_ms = int(local[-1][0])
        fresh = (time.time() * 1000 - last_ms) < step * 2
    if len(local) >= lim and fresh:
        return local[-lim:]
    try:
        need = max(lim, 1000 if lim > 500 else 500)
        got = bars_fetch_pages(sym, iv, need)
        bars_save(sym, iv, got)
        local = bars_load(sym, iv)
    except Exception:
        if local:
            return local[-lim:]
        raise
    if len(local) < lim:
        return local
    return local[-lim:]


def read_log():
    rows = []
    if os.path.exists(LOG):
        with open(LOG, "r", encoding="utf-8") as f:
            for ln in f:
                ln = ln.strip()
                if not ln:
                    continue
                try:
                    rows.append(json.loads(ln))
                except Exception:
                    pass
    return rows


def append_log(rows):
    merged = read_log()
    seen = set()
    for r in merged:
        seen.add("|".join(str(r.get(k, "")) for k in ("sym", "side", "entryT", "at", "exitT")))
    add = 0
    with open(LOG, "a", encoding="utf-8") as f:
        for r in rows:
            k = "|".join(str(r.get(x, "")) for x in ("sym", "side", "entryT", "at", "exitT"))
            if k in seen:
                continue
            seen.add(k)
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
            add += 1
    return {"added": add, "total": len(merged) + add}


def load_orders():
    try:
        with open(ORD, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []


def save_orders(rows):
    with open(ORD, "w", encoding="utf-8") as f:
        json.dump(rows[-2000:], f, ensure_ascii=False, indent=1)




# ============ 币安交易所接入（可选，默认只用测试网，真实下单需显式武装） ============
import hashlib, hmac
EXF = os.path.join(DATA, "exchange.json")
EXCOUNT = os.path.join(DATA, "excount.json")
EXHOST = {"test": "https://testnet.binance.vision", "live": "https://api.binance.com"}
_ex = {"apiKey": "", "apiSecret": "", "testnet": True, "live": False, "at": 0}


def ex_load():
    global _ex
    try:
        with open(EXF, "r", encoding="utf-8") as f:
            j = json.load(f)
        _ex.update({k: j.get(k, _ex[k]) for k in _ex})
    except Exception:
        pass
    return _ex


def ex_save():
    with open(EXF, "w", encoding="utf-8") as f:
        json.dump(_ex, f)
    try:
        os.chmod(EXF, 0o600)
    except Exception:
        pass


def ex_host():
    return EXHOST["test"] if _ex["testnet"] else EXHOST["live"]


def ex_sign(qs):
    return hmac.new(_ex["apiSecret"].encode(), qs.encode(), hashlib.sha256).hexdigest()


def ex_call(method, path, params=None, signed=False):
    import urllib.parse as up
    params = dict(params or {})
    params["timestamp"] = int(time.time() * 1000)
    params["recvWindow"] = 5000
    qs = up.urlencode(params)
    if signed:
        qs += "&signature=" + ex_sign(qs)
    url = ex_host() + path + "?" + qs
    req = urllib.request.Request(url, method=method,
                                 headers={"X-MBX-APIKEY": _ex["apiKey"], "User-Agent": "2n-terminal"})
    try:
        raw = urllib.request.urlopen(req, timeout=15).read().decode("utf-8")
        return True, json.loads(raw)
    except Exception as e:
        body = ""
        try:
            body = e.read().decode("utf-8")[:300]
        except Exception:
            pass
        return False, {"error": str(e)[:120], "body": body}


def ex_day_count():
    d = time.strftime("%Y-%m-%d")
    try:
        with open(EXCOUNT, "r", encoding="utf-8") as f:
            j = json.load(f)
    except Exception:
        j = {}
    return j, d


def ex_bump():
    j, d = ex_day_count()
    if j.get("day") != d:
        j = {"day": d, "n": 0}
    j["n"] = int(j.get("n", 0)) + 1
    with open(EXCOUNT, "w", encoding="utf-8") as f:
        json.dump(j, f)
    return j


def now_ms():
    return int(time.time() * 1000)


class H(BaseHTTPRequestHandler):
    token = ""
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        if os.environ.get("TERM_QUIET"):
            return
        sys.stderr.write("%s %s\n" % (time.strftime("%H:%M:%S"), fmt % args))

    def _send(self, obj, code=200):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Token")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        self.wfile.write(body)

    def _auth(self):
        tok = self.headers.get("X-Token") or ""
        qs = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        if not tok:
            tok = (qs.get("token") or [""])[0]
        return tok == self.token

    def do_OPTIONS(self):
        self._send({"ok": True})

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        qs = urllib.parse.parse_qs(u.query)
        path = u.path
        if path == "/api/health":
            if not self._auth():
                return self._send({"ok": False, "error": "token"}, 401)
            with _lock:
                rows = read_log()
                orders = load_orders()
                return self._send({"ok": True, "ver": VER, "time": now_ms(), "pid": os.getpid(),
                                   "collector": _state["collector"], "lastFetch": _state["lastFetch"],
                                   "lastErr": _state["lastErr"], "bars": _state["bars"],
                                   "log": len(rows), "openOrders": len([o for o in orders if o.get("status") == "open"]),
                                   "symbols": load_cfg().get("symbols", ["BTCUSDT"]),
                               "diskBars": {f[:-5]: len(bars_load(f.split("_")[0], "_".join(f[:-5].split("_")[1:])))
                                            for f in os.listdir(BARDIR) if f.endswith(".json")}})
        if path == "/api/bars":
            if not self._auth():
                return self._send({"ok": False, "error": "token"}, 401)
            sym = (qs.get("symbol") or ["BTCUSDT"])[0].upper()
            iv = (qs.get("interval") or ["5m"])[0]
            lim = int((qs.get("limit") or ["500"])[0])
            lim = max(50, min(5000, lim))
            try:
                raw = bars_get(sym, iv, lim)
                return self._send({"ok": True, "symbol": sym, "interval": iv, "raw": raw,
                                   "fromDisk": len(bars_load(sym, iv)) - len(raw)})
            except Exception as e:
                return self._send({"ok": False, "error": str(e)}, 502)
        if path == "/api/log":
            if not self._auth():
                return self._send({"ok": False, "error": "token"}, 401)
            with _lock:
                rows = read_log()
            since = int((qs.get("since") or ["0"])[0])
            out = [r for r in rows if int(r.get("at") or 0) > since]
            return self._send({"ok": True, "rows": out[-500:], "total": len(rows)})
        if path == "/api/exchange/status":
            if not self._auth():
                return self._send({"ok": False, "error": "token"}, 401)
            ex_load()
            key = _ex["apiKey"]
            j, d = ex_day_count()
            return self._send({"ok": True, "configured": bool(key and _ex["apiSecret"]),
                               "keyMask": (key[:4] + "…" + key[-4:]) if key else "",
                               "testnet": bool(_ex["testnet"]), "live": bool(_ex["live"]),
                               "at": _ex["at"], "todayOrders": (j.get("n", 0) if j.get("day") == d else 0),
                               "dailyCap": 10})
        if path == "/api/exchange/ping":
            if not self._auth():
                return self._send({"ok": False, "error": "token"}, 401)
            ex_load()
            if not _ex["apiKey"]:
                return self._send({"ok": False, "error": "还没填 API Key"})
            ok, r = ex_call("GET", "/api/v3/account")
            return self._send({"ok": ok, "host": ex_host(), "account": r if not ok else {
                "canTrade": r.get("canTrade"), "permissions": r.get("permissions"),
                "balances": [b for b in r.get("balances", []) if float(b.get("free", 0)) > 0][:12]}})
        if path == "/api/orders":
            if not self._auth():
                return self._send({"ok": False, "error": "token"}, 401)
            with _lock:
                rows = load_orders()
            st = (qs.get("status") or ["all"])[0]
            if st != "all":
                rows = [o for o in rows if o.get("status") == st]
            return self._send({"ok": True, "rows": rows[-200:]})
        return self._send({"ok": False, "error": "not found"}, 404)

    def do_POST(self):
        u = urllib.parse.urlparse(self.path)
        path = u.path
        n = int(self.headers.get("Content-Length") or 0)
        try:
            body = json.loads(self.rfile.read(n).decode("utf-8") or "{}")
        except Exception:
            body = {}
        if not self._auth():
            return self._send({"ok": False, "error": "token"}, 401)
        if path == "/api/log":
            rows = body.get("rows") or []
            if not isinstance(rows, list):
                return self._send({"ok": False, "error": "rows"}, 400)
            with _lock:
                return self._send(dict(ok=True, **append_log(rows)))
        if path == "/api/order":
            side = body.get("side")
            if side not in ("long", "short"):
                return self._send({"ok": False, "error": "side"}, 400)
            o = {"id": uuid.uuid4().hex[:12], "at": now_ms(), "status": "open",
                 "symbol": body.get("symbol") or "BTCUSDT", "side": side,
                 "entry": body.get("entry"), "stop": body.get("stop"), "target": body.get("target"),
                 "size": body.get("size") or 1, "note": body.get("note") or "",
                 "feeBps": 5, "slipATR": 0.02, "closeAt": None, "closePrice": None, "r": None}
            with _lock:
                rows = load_orders()
                rows.append(o)
                save_orders(rows)
            return self._send({"ok": True, "order": o})
        if path == "/api/order/close":
            oid = body.get("id")
            px = body.get("price")
            with _lock:
                rows = load_orders()
                hit = None
                for o in rows:
                    if o.get("id") == oid and o.get("status") == "open":
                        hit = o
                        break
                if not hit:
                    return self._send({"ok": False, "error": "no open order"}, 404)
                entry, stop = float(hit["entry"]), float(hit["stop"])
                risk = abs(entry - stop)
                gross = (float(px) - entry) / risk if hit["side"] == "long" else (entry - float(px)) / risk
                cost = (2 * hit["feeBps"] / 10000 * entry) / risk if risk else 0
                hit.update(status="closed", closeAt=now_ms(), closePrice=float(px),
                           r=round(gross - cost, 3))
                save_orders(rows)
            return self._send({"ok": True, "order": hit, "r": hit["r"]})
        if path == "/api/exchange/keys":
            k = str(body.get("apiKey") or "").strip()
            sec = str(body.get("apiSecret") or "").strip()
            if not k or not sec:
                return self._send({"ok": False, "error": "缺 apiKey/apiSecret"}, 400)
            ex_load()
            _ex.update(apiKey=k, apiSecret=sec, testnet=bool(body.get("testnet", True)), at=now_ms())
            ex_save()
            _state["exVerify"] = None
            ok, r = ex_call("GET", "/api/v3/account")
            if ok:
                _ex["live"] = False
                _state["exVerify"] = {"canTrade": r.get("canTrade"), "permissions": r.get("permissions")}
                ex_save()
            return self._send({"ok": True, "testnet": bool(_ex["testnet"]), "verified": ok,
                               "detail": _state.get("exVerify") or (r if not ok else None)})
        if path == "/api/exchange/live":
            ex_load()
            if not (_ex["apiKey"] and _ex["apiSecret"]):
                return self._send({"ok": False, "error": "先填密钥"}, 400)
            want = bool(body.get("on"))
            if want and str(body.get("confirm") or "") != "CONFIRM":
                return self._send({"ok": False, "error": "真实下单需要 confirm=CONFIRM"}, 400)
            _ex["live"] = want
            ex_save()
            return self._send({"ok": True, "live": want, "testnet": bool(_ex["testnet"])})
        if path == "/api/exchange/order":
            ex_load()
            if not _ex["live"]:
                return self._send({"ok": False, "error": "真实下单未武装（先在终端确认开启）"}, 403)
            if str(body.get("confirm") or "") != "CONFIRM":
                return self._send({"ok": False, "error": "每笔都要 confirm=CONFIRM"}, 400)
            j, d = ex_day_count()
            if j.get("day") == d and int(j.get("n", 0)) >= 10:
                return self._send({"ok": False, "error": "今天已达 10 笔上限"}, 429)
            sym = str(body.get("symbol") or "BTCUSDT").upper()
            side = str(body.get("side") or "").upper()
            typ = str(body.get("type") or "MARKET").upper()
            qty = body.get("quantity")
            if side not in ("BUY", "SELL") or not qty:
                return self._send({"ok": False, "error": "side/quantity 必填"}, 400)
            p = {"symbol": sym, "side": side, "type": typ, "quantity": qty,
                 "newClientOrderId": body.get("clientOrderId") or ("2n" + uuid.uuid4().hex[:12])}
            if typ == "LIMIT":
                if not body.get("price"):
                    return self._send({"ok": False, "error": "限价单缺 price"}, 400)
                p["price"] = body.get("price")
                p["timeInForce"] = body.get("timeInForce") or "GTC"
            ok, r = ex_call("POST", "/api/v3/order", p, signed=True)
            if ok:
                ex_bump()
            return self._send({"ok": ok, "testnet": bool(_ex["testnet"]), "response": r})
        if path == "/api/exchange/cancel":
            ex_load()
            if not _ex["live"]:
                return self._send({"ok": False, "error": "真实下单未武装"}, 403)
            p = {"symbol": str(body.get("symbol") or "").upper()}
            if body.get("orderId"):
                p["orderId"] = body.get("orderId")
            elif body.get("origClientOrderId"):
                p["origClientOrderId"] = body.get("origClientOrderId")
            else:
                return self._send({"ok": False, "error": "缺 orderId"}, 400)
            ok, r = ex_call("DELETE", "/api/v3/order", p, signed=True)
            return self._send({"ok": ok, "response": r})
        if path == "/api/collector":
            with _lock:
                _state["collector"] = bool(body.get("on"))
            return self._send({"ok": True, "collector": _state["collector"]})
        return self._send({"ok": False, "error": "not found"}, 404)


def collector_loop(cfg, stop):
    symbols = cfg.get("symbols") or ["BTCUSDT"]
    iv = cfg.get("interval") or "5m"
    while not stop.is_set():
        if _state["collector"]:
            for s in symbols:
                try:
                    with _lock:
                        pass
                    fetch_klines(s, iv, 200)
                except Exception as e:
                    _state["lastErr"] = str(e)[:120]
        stop.wait(15)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8788)
    ap.add_argument("--token", default="")
    ap.add_argument("--symbols", default="BTCUSDT,ETHUSDT")
    ap.add_argument("--interval", default="5m")
    ap.add_argument("--download", action="store_true", help="只下载历史行情到 data/bars 然后退出")
    ap.add_argument("--days", type=int, default=30)
    ap.add_argument("--intervals", default="5m")
    a = ap.parse_args()
    cfg = load_cfg()
    if a.token:
        cfg["token"] = a.token
    cfg.setdefault("token", uuid.uuid4().hex[:10])
    cfg["symbols"] = [s.strip().upper() for s in a.symbols.split(",") if s.strip()]
    cfg["interval"] = a.interval
    save_cfg(cfg)
    if a.download:
        total = 0
        for iv in [x.strip() for x in a.intervals.split(",") if x.strip()]:
            step = IV_MS.get(iv, 300000)
            want = max(200, min(20000, int(a.days * 86400000 / step)))
            for sym in cfg["symbols"]:
                t0 = time.time()
                try:
                    rows = bars_fetch_pages(sym, iv, want)
                    n = bars_save(sym, iv, rows)
                    total += n
                    print("下载 %s %s：本次 %d 根，库里共 %d 根，用时 %.1fs"
                          % (sym, iv, len(rows), n, time.time() - t0), flush=True)
                except Exception as e:
                    print("下载失败 %s %s：%s" % (sym, iv, e), flush=True)
        print("全部完成，累计 %d 根；目录 %s" % (total, BARDIR))
        return
    H.token = cfg["token"]
    ex_load()
    stop = threading.Event()
    th = threading.Thread(target=collector_loop, args=(cfg, stop), daemon=True)
    th.start()
    def warm():
        for s2 in cfg["symbols"]:
            try:
                fetch_klines(s2, cfg["interval"], 500)
                print("预热完成 %s %s" % (s2, cfg["interval"]), flush=True)
            except Exception as e:
                print("预热失败 %s：%s" % (s2, e), flush=True)
    threading.Thread(target=warm, daemon=True).start()
    srv = None
    for p in range(a.port, a.port + 20):
        try:
            srv = ThreadingHTTPServer(("0.0.0.0", p), H)
            a.port = p
            break
        except OSError as e:
            print("端口 %d 被占用（%s），换下一个…" % (p, e), flush=True)
    if srv is None:
        raise RuntimeError("8788~%d 端口都占用了，先关掉别的程序再试" % (a.port + 19))
    print("2N 终端已启动  http://0.0.0.0:%d" % a.port)
    print("口令：%s" % cfg["token"])
    print("手机端填：http://电脑局域网IP:%d  ＋ 上面这个口令" % a.port)
    print("数据目录：%s" % DATA)
    print("交易所：%s%s" % ("测试网" if _ex["testnet"] else "主网",
          "（未配密钥）" if not _ex["apiKey"] else "（已配，真实下单%s）" % ("开启" if _ex["live"] else "关闭")))
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        stop.set()
        print("\n已停止")


def _boot():
    """把真实错误留下来，别让窗口一闪就没。"""
    try:
        main()
    except BaseException:
        import traceback
        tb = traceback.format_exc()
        sys.stderr.write(tb)
        try:
            with open(os.path.join(DATA, "crash.log"), "a", encoding="utf-8") as f:
                f.write("\n===== %s =====\n%s" % (time.strftime("%Y-%m-%d %H:%M:%S"), tb))
            print("\n错误已记录到 %s" % os.path.join(DATA, "crash.log"))
        except Exception:
            pass
        print("\n启动失败，把上面这段（或 data\\crash.log）发给我。")
        try:
            input("按回车键关闭窗口...")
        except Exception:
            time.sleep(60)


if __name__ == "__main__":
    _boot()
