@echo off
REM AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R8
setlocal EnableExtensions EnableDelayedExpansion

REM PathLab first-time installer. Run it once while online.
REM All messages are in English on purpose: cmd garbles Chinese text easily.
set "ROOT=%~dp0"
cd /d "%ROOT%"

echo ==========================================================
echo  PathLab setup - first time installation
echo  Project folder: %ROOT%
echo  This step needs internet access. It only has to run once.
echo ==========================================================
echo.

REM ---------- Step 1: check Python ----------
echo [1/6] Checking Python ...
set "PY="
py -3.11 -c "import sys" >nul 2>nul
if not errorlevel 1 set "PY=py -3.11"
if not defined PY (
    python -c "import sys" >nul 2>nul
    if not errorlevel 1 set "PY=python"
)
if not defined PY (
    echo   [FAILED] Python was not found.
    echo   Please install Python 3.11 from https://www.python.org/downloads/
    echo   Tick "Add python.exe to PATH" during installation, then run setup.bat again.
    goto :failed
)
echo   [OK] Python found: %PY%

REM ---------- Step 2: check Node.js ----------
echo.
echo [2/6] Checking Node.js and npm ...
node --version >nul 2>nul
if errorlevel 1 (
    echo   [FAILED] Node.js was not found.
    echo   Please install Node.js 20.19 or newer from https://nodejs.org/en/download
    echo   Then run setup.bat again.
    goto :failed
)
call npm --version >nul 2>nul
if errorlevel 1 (
    echo   [FAILED] npm was not found.
    echo   Please reinstall Node.js from https://nodejs.org/en/download and run setup.bat again.
    goto :failed
)
for /f "delims=" %%v in ('node --version') do echo   [OK] Node.js %%v

REM ---------- Step 3: create the virtual environment ----------
echo.
echo [3/6] Preparing Python virtual environment (backend\.venv) ...
if exist "backend\.venv\Scripts\python.exe" (
    echo   [SKIP] backend\.venv already exists.
) else (
    %PY% -m venv "backend\.venv"
    if errorlevel 1 (
        echo   [FAILED] Could not create backend\.venv
        goto :failed
    )
    echo   [OK] Created backend\.venv
)
set "VPY=backend\.venv\Scripts\python.exe"

REM ---------- Step 4: install Python dependencies ----------
echo.
echo [4/6] Installing Python dependencies (this can take several minutes) ...
echo   Installing PyTorch CPU build from the official CPU wheel index ...
"%VPY%" -m pip install --disable-pip-version-check "torch==2.15.0+cpu" "torchvision==0.29.2+cpu" --index-url https://download.pytorch.org/whl/cpu
if errorlevel 1 (
    echo   [WARN] PyTorch CPU install from download.pytorch.org failed. Trying PyPI instead.
    "%VPY%" -m pip install --disable-pip-version-check "torch==2.15.0+cpu" "torchvision==0.29.2+cpu"
)
echo   Installing the rest of backend\requirements.txt ...
"%VPY%" -m pip install --disable-pip-version-check -r "backend\requirements.txt"
if errorlevel 1 (
    echo   [WARN] Default package source failed. Retrying with the Tsinghua mirror ...
    "%VPY%" -m pip install --disable-pip-version-check -r "backend\requirements.txt" -i https://pypi.tuna.tsinghua.edu.cn/simple
)
"%VPY%" -c "import fastapi, uvicorn, ultralytics, PIL, shapely" >nul 2>nul
if errorlevel 1 (
    echo   [FAILED] Python dependencies are still missing after installation.
    goto :failed
)
echo   [OK] Python dependencies installed.

REM ---------- Step 5: build the frontend ----------
echo.
echo [5/6] Building the frontend (frontend\dist) ...
pushd "frontend"
call npm ci
if errorlevel 1 (
    echo   [WARN] npm ci failed. Retrying with the npmmirror registry ...
    call npm ci --registry=https://registry.npmmirror.com
)
if errorlevel 1 (
    popd
    echo   [FAILED] Could not install frontend dependencies.
    goto :failed
)
call npm run build
if errorlevel 1 (
    popd
    echo   [FAILED] Could not build the frontend.
    goto :failed
)
popd
if not exist "frontend\dist\index.html" (
    echo   [FAILED] frontend\dist\index.html was not created.
    goto :failed
)
echo   [OK] Frontend built into frontend\dist

REM ---------- Step 6: model weights ----------
echo.
echo [6/6] Checking the YOLO11n model file (backend\models\yolo11n.pt) ...
if exist "backend\models\yolo11n.pt" (
    echo   [SKIP] Model file already exists.
) else (
    echo   Model file not found. Trying to download it now ...
    "%VPY%" "backend\scripts\download_model.py"
    if errorlevel 1 (
        echo   [WARN] Automatic download failed.
        echo   Please download yolo11n.pt manually from
        echo     https://github.com/ultralytics/assets/releases
        echo   and save it as: %ROOT%backend\models\yolo11n.pt
        echo   The website can still start without it, but only preset samples will work.
    ) else (
        echo   [OK] Model file is ready.
    )
)

echo.
echo ==========================================================
echo  Installation finished. From now on, double-click start.bat
echo  to launch PathLab at http://127.0.0.1:8000
echo ==========================================================
echo.
pause
exit /b 0

:failed
echo.
echo ==========================================================
echo  Setup failed. Read the message above, fix the problem,
echo  then run setup.bat again.
echo ==========================================================
echo.
pause
exit /b 1