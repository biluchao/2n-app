@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================
echo   2N 终端 (Windows)
echo ============================================
echo.
echo [1] 先下载历史行情（第一次用建议跑这个）
echo [2] 启动服务（手机连过来）
echo [3] 只下载行情，自定义
echo [0] 退出
echo.
set /p CH=请选择: 
if "%CH%"=="1" goto dl
if "%CH%"=="2" goto run
if "%CH%"=="3" goto dl2
goto end

:dl
python terminal.py --download --symbols BTCUSDT,ETHUSDT --intervals 5m,15m,1h --days 30
echo.
pause
goto end

:dl2
set /p SY="品种(如 BTCUSDT,ETHUSDT): "
set /p IV="周期(如 5m,15m,1h): "
set /p DY="要几天: "
python terminal.py --download --symbols %SY% --intervals %IV% --days %DY%
echo.
pause
goto end

:run
set /p TK="设一个口令(手机端要用): "
python terminal.py --port 8788 --token %TK%
pause
goto end

:end
