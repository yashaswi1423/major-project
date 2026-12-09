@echo off
REM CivicAI - start backend (Flask :5000) and frontend (Vite :5173) in two windows
cd /d "%~dp0"
start "CivicAI backend" cmd /k "cd /d "%~dp0backend" && set PYTHONIOENCODING=utf-8 && python app.py"
start "CivicAI frontend" cmd /k "cd /d "%~dp0frontend" && npm run dev"
echo Waiting for the servers to start...
timeout /t 6 /nobreak >nul
start "" http://localhost:5173
echo CivicAI is starting. Close the two server windows to stop it.
