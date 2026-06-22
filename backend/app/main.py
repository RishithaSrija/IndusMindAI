import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .database.connection import init_db, get_db
from .database.models import User, Entity, MaintenanceRecord, Incident, AuditRecord, Document, ComplianceResult
from .core.security import get_password_hash
from .api import auth, upload, chat, compliance, graph, maintenance, lessons, analytics, notifications, reports, settings, search, audit

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("indusmind.main")

app = FastAPI(
    title="INDUSMIND AI – Unified Industrial Knowledge & Operations Brain",
    description="Enterprise-grade AI Intelligence and RAG operations layer for industrial assets.",
    version="1.0.0"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API Routers
app.include_router(auth.router, prefix="/api")
app.include_router(upload.router, prefix="/api")
app.include_router(chat.router, prefix="/api")
app.include_router(compliance.router, prefix="/api")
app.include_router(graph.router, prefix="/api")
app.include_router(maintenance.router, prefix="/api")
app.include_router(lessons.router, prefix="/api")
app.include_router(analytics.router, prefix="/api")
app.include_router(notifications.router, prefix="/api")
app.include_router(reports.router, prefix="/api")
app.include_router(settings.router, prefix="/api")
app.include_router(search.router, prefix="/api")
app.include_router(audit.router, prefix="/api")

@app.on_event("startup")
def on_startup():
    logger.info("Initializing database...")
    init_db()
    
    # Seed database
    db = next(get_db())
    try:
        seed_database(db)
    except Exception as e:
        logger.error(f"Error seeding database: {e}")
    finally:
        db.close()

@app.get("/")
def read_root():
    return {
        "status": "healthy",
        "service": "INDUSMIND AI Backend",
        "version": "1.0.0"
    }

def seed_database(db):
    """Seed initial data for testing and premium out-of-the-box user experience."""
    from .database.seeder import run_seeder
    run_seeder(db)
