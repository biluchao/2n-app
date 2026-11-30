# 1+1=2N 策略终端

多币种看盘、行情分类、8 项核对、计划与自动学习。全部逻辑在浏览器/手机本地运行，行情直连币安公共接口，不需要自建服务器。

## 手机安装（PWA）
GitHub Pages 部署后打开：

    https://<你的用户名>.github.io/<仓库名>/

浏览器菜单 →「添加到主屏幕 / 安装应用」。

## Android APK
每次 push 到 `main`，Actions 里的 **build-apk** 会产出 `2n-debug-apk`（app-debug.apk），下载后直接安装（需允许「安装未知应用」）。

## 本地预览
    cd app && python3 -m http.server 8770
打开 `http://127.0.0.1:8770/`。

## 说明
- 数据源：`data-api.binance.vision`，无需账号或密钥。
- 所有记录存本机浏览器；换设备/清缓存会丢，重要数据用日志卡导出 JSONL。
- 首次联网后 PWA 可离线启动（内置 BTC 最近 2880 根兜底）。
