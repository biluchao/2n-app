# 2N 电脑终端（Windows / macOS / Linux）

手机端只做「看 + 控制」，行情采集、记录存储、订单处理都在电脑上跑。纯 Python 标准库，**不用 pip 装任何东西**。

## 0. Windows 客户端（不用装 Python）

到 https://github.com/biluchao/2n-app/releases/latest 下载 **`2n-terminal.exe`**（每次发版自动打包），放到一个空目录里双击运行即可：

```bat
2n-terminal.exe --port 8788 --token 你设一个口令
```

首次运行 Windows 会弹防火墙提示，勾上「专用网络」并允许。数据（行情库、记录、密钥）都会落在 exe 同目录的 `data\`。

### 先下载历史行情（以后手机读电脑，几乎秒开）

```bat
2n-terminal.exe --download --symbols BTCUSDT,ETHUSDT --intervals 5m,15m,1h --days 30
```

下完再正常启动；之后再跑同一条命令就是增量补新 K 线（库里有就不重复下）。


## 1. 启动

```bat
cd 2n-app\terminal
python terminal.py --port 8788 --token 你设一个口令
```

启动会打印：监听地址、口令、数据目录。防火墙放行 8788（Windows 首次运行会弹提示，选“允许”）。

局域网内手机访问 `http://电脑IP:8788`；电脑 IP 用 `ipconfig` 看 IPv4 地址。

## 2. 手机端

App → 工具 → 「电脑终端 · 联动」：
- 终端地址：`http://192.168.x.x:8788`
- 口令：启动时打印的那个
- 点「保存并连接」，看到「已连 term/v1」即通

可选：
- 「行情走终端」：手机行情改由电脑代理（省手机流量、统一数据源），失败自动回落本地
- 记录会随手机端写入自动推一份到电脑（`data/log.jsonl`）

## 3. 币安接入（可选）

在同一个卡里展开「币安交易所接入」：

1. 填 API Key / Secret —— **只发到电脑保存**，手机不落盘（存在 `data/exchange.json`，权限 600）
2. 默认勾选「测试网」，建议先用测试网 Key（testnet.binance.vision 申请）
3. 「保存并校验」会拉一次 `/api/v3/account` 验证 Key 是否可用、能否交易
4. 真实下单默认**关闭**；要开启必须点「真实下单：关」并在弹窗确认，终端侧还要 `confirm=CONFIRM`

安全边界（写死在终端里）：
- 真实下单必须终端已武装（`/api/exchange/live`），否则 403
- 每笔订单都要 `confirm=CONFIRM`
- 单日上限 10 笔
- 自动流水线（AUTO/PIPE）永不调用交易所接口
- 密钥不回显，状态只给 `abcd…wxyz`

## 4. 接口一览

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/health` | 在线、记录数、开单数、采集状态 |
| GET | `/api/bars?symbol&interval&limit` | 行情（原样币安 K 线） |
| GET/POST | `/api/log` | 同步交易记录（按 sym+side+entryT+at+exitT 去重） |
| POST | `/api/order` | 纸面开单（本机模拟，含手续费/滑点） |
| POST | `/api/order/close` | 纸面平仓，算 R |
| GET | `/api/orders?status=open|all` | 订单列表 |
| GET | `/api/exchange/status` | 交易所接入状态（密钥掩码、今单数） |
| POST | `/api/exchange/keys` | 保存密钥并校验 |
| POST | `/api/exchange/live` | 武装/关闭真实下单（需 `confirm=CONFIRM`） |
| POST | `/api/exchange/order` | 真实下单（需已武装 + 每笔 CONFIRM） |
| POST | `/api/exchange/cancel` | 撤单 |

所有接口都要带 `X-Token` 头（或 `?token=`）。

## 5. 数据

```
terminal/data/
  bars/          本机行情库（--download 下的历史 K 线，手机读这里）
  log.jsonl      手机同步来的交易记录
  orders.json    纸面订单
  exchange.json  API 密钥（600）
  excount.json   当日真实下单计数（上限 10）
```
