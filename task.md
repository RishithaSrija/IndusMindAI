# Project Health Audit & Repair Tasks

- [x] 1. Backend Database Connection Refinements
    - [x] Update [connection.py](file:///c:/IndusmindAI/backend/app/database/connection.py) to refine SQLite connection flags and fallback triggers.
- [x] 2. Environment Variables Configuration
    - [x] Create [env.example](file:///c:/IndusmindAI/backend/.env.example) and backend [.env](file:///c:/IndusmindAI/backend/.env) using SQLite as default database for zero-config run.
    - [x] Create [.env.local](file:///c:/IndusmindAI/frontend/.env.local) setting `NEXT_PUBLIC_API_URL=http://localhost:8000/api`.
- [x] 3. CORS Policies Modification
    - [x] Restrict `CORSMiddleware` in [main.py](file:///c:/IndusmindAI/backend/app/main.py) to allow `http://localhost:3000` and `http://localhost:3001`.
- [x] 4. Automated Startup Scripts
    - [x] Create [setup_project.bat](file:///c:/IndusmindAI/setup_project.bat) to automate npm/pip installations and config creations.
    - [x] Create [start_backend.bat](file:///c:/IndusmindAI/start_backend.bat) to start FastAPI with Uvicorn.
    - [x] Create [start_frontend.bat](file:///c:/IndusmindAI/start_frontend.bat) to boot Next.js.
- [x] 5. Verification & Testing
    - [x] Compile Python backend.
    - [x] Compile TypeScript frontend.
    - [x] Test auth and core endpoints for successful communication.
