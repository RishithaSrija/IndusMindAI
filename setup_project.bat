@echo off
echo ====================================================
echo INDUSMIND AI - COMPLETE SETUP & INSTALLATION SCRIPT
echo ====================================================
echo.

:: 1. Copy Environment Files
echo [1/3] Configuring environment files...
if not exist "backend\.env" (
    echo - Creating backend .env file from template...
    copy "backend\.env.example" "backend\.env"
) else (
    echo - Backend .env already exists.
)

if not exist "frontend\.env.local" (
    echo - Creating frontend .env.local...
    echo NEXT_PUBLIC_API_URL=http://localhost:8000/api > "frontend\.env.local"
) else (
    echo - Frontend .env.local already exists.
)
echo Environment files configured.
echo.

:: 2. Install Backend Dependencies
echo [2/3] Installing Python backend dependencies...
cd backend
python -m pip install --upgrade pip
pip install -r requirements.txt
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Backend dependencies installation failed.
    pause
    exit /b %ERRORLEVEL%
)
cd ..
echo Backend dependencies installed successfully.
echo.

:: 3. Install Frontend Dependencies
echo [3/3] Installing Frontend npm dependencies...
cd frontend
call npm install
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Frontend dependencies installation failed.
    pause
    exit /b %ERRORLEVEL%
)
cd ..
echo Frontend dependencies installed successfully.
echo.

echo ====================================================
echo SETUP COMPLETE!
echo.
echo You can now run the services:
echo - Start backend: run start_backend.bat
echo - Start frontend: run start_frontend.bat
echo ====================================================
pause
