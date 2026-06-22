@echo off
echo ====================================================
echo INDUSMIND AI - STARTING FRONTEND (NEXT.JS)
echo ====================================================
echo.
cd frontend
npm run dev
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Frontend failed to start. Verify Node.js and dependency installation.
    pause
)
cd ..
