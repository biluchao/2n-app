@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 2N 终端
echo ============================================
echo   2N 终端 (Windows)
echo ============================================
echo.
set "RUN=python terminal.py"
if exist "%~dp02n-terminal.exe" set "RUN=%~dp02n-terminal.exe"
echo [1] 下载历史行情（第一次用建议先跑）
echo [2] 启动服务（手机连过来）
echo [3] 自定义下载
echo [0] 退出
echo.
set /p CH=请输入数字后回车: 
if "%CH%"=="1" goto dl
if "%CH%"=="2" goto run
if "%CH%"=="3" goto dl2
goto end

:dl
%RUN% --download --symbols BTCUSDT,ETHUSDT --intervals 5m,15m,1h --days 30
goto end

:dl2
set /p SY=品种(如 BTCUSDT,ETHUSDT): 
set /p IV=周期(如 5m,15m,1h): 
set /p DY=要几天: 
%RUN% --download --symbols %SY% --intervals %IV% --days %DY%
goto end

:run
set /p TK=设一个口令(手机端要用): 
%RUN% --port 8788 --token %TK%
goto end

:end
echo.
echo ---- 以上是本次运行的输出，窗口不会自动关 ----
pause
