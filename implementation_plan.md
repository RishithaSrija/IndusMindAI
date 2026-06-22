# Implementation Plan - Project Health Audit & Repair

This plan outlines the steps required to resolve the backend startup issues, configure SQLite as a fallback for the development database, ensure CORS policies allow communication with the Next.js frontend, fix authentication APIs, and provide automated startup scripts.

---

## User Review Required

> [!IMPORTANT]
> - **CORS Policies Restricted to Dev Ports**: The FastAPI CORS middleware will be restricted to allow origins `http://localhost:3000` and `http://localhost:3001` (to resolve CORS issues with frontend fetches).
> - **Default Development DB set to SQLite**: The default database path in `.env` will use SQLite (`sqlite:///./indusmind.db`) for instant development boot, with comments detailing how to configure PostgreSQL for production.
> - **Startup Batch Scripts**: We will generate three script files: `setup_project.bat`, `start_backend.bat`, and `start_frontend.bat` in the workspace root to automate setup and run cycles on Windows.

---

## Proposed Changes

### 1. Database & Config Setup

#### [MODIFY] [connection.py](file:///c:/IndusmindAI/backend/app/database/connection.py)
- Refine database configuration. Ensure that if PostgreSQL fails or if `DATABASE_URL` is configured for SQLite, the SQLite engine is properly created with `connect_args={"check_same_thread": False}` for multithreaded FastAPI access.

#### [NEW] [env.example](file:///c:/IndusmindAI/backend/.env.example)
- Generate a detailed backend environment variables template.

#### [NEW] [env](file:///c:/IndusmindAI/backend/.env)
- Generate the backend `.env` file with `DATABASE_URL=sqlite:///./indusmind.db` for instant development boot.

#### [NEW] [env.local](file:///c:/IndusmindAI/frontend/.env.local)
- Set `NEXT_PUBLIC_API_URL=http://localhost:8000/api` to resolve API connection failures on the frontend.

### 2. CORS & Routing Configuration

#### [MODIFY] [main.py](file:///c:/IndusmindAI/backend/app/main.py)
- Restrict `CORSMiddleware` allowed origins strictly to `["http://localhost:3000", "http://localhost:3001"]` as requested.

### 3. Dependency & Startup Automation

#### [NEW] [setup_project.bat](file:///c:/IndusmindAI/setup_project.bat)
- Installs Python backend packages listed in requirements.txt.
- Runs `npm install` inside the frontend directory.
- Copies the backend and frontend environment files.

#### [NEW] [start_backend.bat](file:///c:/IndusmindAI/start_backend.bat)
- Boots the Uvicorn ASGI server reloading on port 8000.

#### [NEW] [start_frontend.bat](file:///c:/IndusmindAI/start_frontend.bat)
- Starts the Next.js development server on port 3000.

---

## Verification Plan

### Automated Checks
- Execute Python compilation check to ensure all Python modules and files load and build successfully.
- Validate TypeScript compilation (`npx tsc --noEmit`) to verify zero errors in the frontend codebase.

### Manual Verification
- Execute `setup_project.bat` to confirm virtual environment or package installations succeed.
- Start backend and frontend via the bat files, browse to `http://localhost:3000`, sign up/login, and verify that fetch endpoints (/auth/login, /chat, etc.) return responses without CORS blockages.
