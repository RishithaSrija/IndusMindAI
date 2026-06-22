@echo off
echo ====================================================
echo INDUSMIND AI - STARTING BACKEND (FASTAPI)
echo ====================================================
echo.
cd backend
python -m uvicorn app.main:app --reload --port 8000
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Backend failed to start. Verify your Python installation and packages.
    pause
)
cd ..
