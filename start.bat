@echo off
REM AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R8
setlocal EnableExtensions EnableDelayedExpansion

REM PathLab one-click launcher. It serves the built website and the API from one process.
set "ROOT=%~dp0"
cd /d "%ROOT%"

title PathLab - http://127.0.0.1:8000
set "PYTHONUTF8=1"

echo ==========================================================
echo  PathLab launcher
echo  Project folder: %ROOT%
echo ==========================================================
echo.

REM ---------- Check the environment ----------
if not exist "backend\.venv\Scripts\python.exe" (
    echo [ERROR] backend\.venv is missing.
    echo         Please run setup.bat first. It needs internet access.
    echo.
    pause
    exit /b 1
)
if not exist "frontend\dist\index.html" (
    echo [ERROR] frontend\dist is missing.
    echo         Please run setup.bat first, or run "npm run build" inside the frontend folder.
    echo.
    pause
    exit /b 1
)
if not exist "backend\models\yolo11n.pt" (
    echo [WARN] Model file backend\models\yolo11n.pt is missing.
    echo        The website will still start, but uploading a photo cannot be detected.
    echo        Preset samples on the detection page still work.
    echo        Run setup.bat again while online to download the model.
    echo.
)

REM ---------- Check port 8000 ----------
netstat -ano | findstr /C:":8000 " | findstr /I "LISTENING" >nul
if not errorlevel 1 (
    echo [ERROR] Port 8000 is already in use.
    echo        Another PathLab window or another program is using it.
    echo        Close that window, or restart the computer, then double-click start.bat again.
    echo.
    pause
    exit /b 1
)

echo [OK] Starting the server. The browser will open by itself in a few seconds.
echo      Address: http://127.0.0.1:8000
echo.
echo      Keep this window open while demonstrating.
echo      Closing this window stops the website.
echo.

REM ---------- Open the browser once /api/health answers ----------
start "" /min powershell -NoProfile -WindowStyle Hidden -Command "for ($i = 0; $i -lt 180; $i++) { try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8000/api/health' -TimeoutSec 2; if ($r.StatusCode -eq 200) { Start-Process 'http://127.0.0.1:8000'; break } } catch { Start-Sleep -Milliseconds 500 } }"

REM ---------- Run the server in this window ----------
"backend\.venv\Scripts\python.exe" -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000

echo.
echo The server has stopped. You can close this window.
pause
exit /b 0