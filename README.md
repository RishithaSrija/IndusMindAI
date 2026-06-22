# INDUSMIND AI – Unified Industrial Knowledge & Operations Brain

Indusmind AI is a production-grade AI-powered Industrial Knowledge Intelligence platform based on the **ET AI Hackathon 2026 Problem Statement 8**. 

The platform digests heterogeneous industrial documents (SOPs, manuals, Excel logs, and scanned images), parses structured entities and relationships, maintains a vector database (FAISS) search index, generates a spring-layout Knowledge Graph, logs machinery repairs, performs Root Cause Analyses, audits quality standards (Factory Act, PESO, OISD, ISO), and assists operators via a premium RAG Chatbot.

---

## Technical Architecture

The workspace is organized into a modular enterprise architecture:

```
c:\IndusmindAI\
├── backend/                  # FastAPI 3.11 Backend
│   ├── app/
│   │   ├── main.py           # API Entrypoint & DB Seeder
│   │   ├── core/             # Security (JWT) & Configurations
│   │   ├── api/              # Route Endpoints
│   │   ├── agents/           # LangGraph & Gemini Agents
│   │   ├── services/         # OCR, FAISS RAG, NetworkX Graph Services
│   │   ├── database/         # SQLAlchemy Connections & Models
│   │   └── schemas/          # Pydantic validation rules
│   ├── requirements.txt      # Python dependencies list
│   └── Dockerfile            # Python slim + Tesseract build
├── frontend/                 # Next.js 15 App Router Frontend
│   ├── src/
│   │   ├── app/              # UI Pages (Dashboard, Copilot, Graph...)
│   │   ├── components/       # Layouts, Sidebar navigation
│   │   └── services/         # Client-side API fetch wrapper
│   ├── package.json          # Node dependencies
│   └── Dockerfile            # Node build + runner stages
├── docker-compose.yml        # Docker Multi-container conductor
└── README.md                 # System overview manual
```

---

## Core API Endpoints Specification

### Authentication (`/api/auth`)
- `POST /auth/register` - Create user accounts. Roles: `admin`, `engineer`, `safety_officer`, `auditor`.
- `POST /auth/login` - Authenticate JSON credentials and return JWT bearer token.
- `GET /auth/me` - Fetch details of logged-in operator.

### Documents Ingestion (`/api/documents`)
- `POST /documents/upload` - Upload file bytes and spawn background LangGraph pipeline.
- `GET /documents/library` - List all files with extraction state.
- `GET /documents/{id}` - Fetch extracted text, summary, and meta-attributes.
- `DELETE /documents/{id}` - Remove record and file from archive.

### AI Expert Copilot (`/api/chat`)
- `POST /chat` - Prompt Copilot. Executes FAISS vector queries, formats cited texts, and returns answers.
- `GET /chat/history` - Fetch conversation log stream.
- `DELETE /chat/history` - Clear chat logs.

### Compliance & Auditing (`/api/compliance`)
- `GET /compliance/results` - Fetch score percentages and gap checklists.
- `POST /compliance/audit-document/{doc_id}` - Trigger a regulatory compliance check.
- `GET /compliance/audits` - List administrative field audits.
- `POST /compliance/audits` - Record a new field audit.

### Maintenance & RCA (`/api/maintenance`)
- `GET /maintenance/records` - List field repair jobs.
- `POST /maintenance/records` - Record a corrective/routine maintenance event.
- `POST /maintenance/rca` - Trigger AI Root Cause Analysis (RCA) on malfunction logs.
- `GET /maintenance/assets` - Retrieve equipment list and health risk percentages.

### Lessons Learned (`/api/lessons`)
- `GET /lessons/incidents` - List safety incidents and near-miss logs.
- `POST /lessons/incidents` - Log a new safety hazard (runs automated inline RCA).
- `GET /lessons/analysis` - Run MLM evaluation to extract repeating hazard alerts.

### Knowledge Graph System (`/api/graph`)
- `GET /graph/data` - Serves spring-positioned nodes and edges for React Flow.

---

## Operating Instructions

### Run via Docker (Recommended)
1. Provide your Gemini key in the project environment:
   ```bash
   $env:GEMINI_API_KEY="your_actual_google_gemini_api_key"
   ```
2. Launch containers:
   ```bash
   docker-compose up --build
   ```
3. Open Web Client: [http://localhost:3000](http://localhost:3000)
4. Backend Swagger Docs: [http://localhost:8000/docs](http://localhost:8000/docs)

### Run Locally (Manual Dev Setup)
#### Backend Setup
1. Enter backend folder and create virtual environment:
   ```bash
   cd backend
   python -m venv venv
   .\venv\Scripts\activate
   ```
2. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Create `.env` from `.env.example` and set `GEMINI_API_KEY`.
4. Launch FastAPI:
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```

#### Frontend Setup
1. Enter frontend folder and install:
   ```bash
   cd frontend
   npm install --legacy-peer-deps
   ```
2. Launch Next.js web client:
   ```bash
   npm run dev
   ```
3. Open browser: [http://localhost:3000](http://localhost:3000)

*Note: On launch, the database automatically runs a seeding sequence generating mock users, machinery logs, and incidents to present full charts and visual graphs out-of-the-box.*
