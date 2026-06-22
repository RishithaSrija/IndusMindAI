import os
import logging
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("indusmind.database")

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/indusmind")

# Fallback mechanism for development
engine = None
try:
    if DATABASE_URL.startswith("postgresql"):
        # Attempt to create postgres engine
        logger.info(f"Connecting to PostgreSQL: {DATABASE_URL.split('@')[-1]}")
        engine = create_engine(DATABASE_URL, pool_size=10, max_overflow=20)
        # Verify connection
        with engine.connect() as conn:
            pass
    else:
        engine = create_engine(DATABASE_URL)
except Exception as e:
    logger.warning(f"Failed to connect to primary database ({DATABASE_URL}): {e}")
    SQLITE_URL = "sqlite:///./indusmind.db"
    logger.info(f"Falling back to local SQLite database: {SQLITE_URL}")
    # SQLite requires check_same_thread=False for multithreading in FastAPI
    engine = create_engine(SQLITE_URL, connect_args={"check_same_thread": False})

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_db():
    try:
        Base.metadata.create_all(bind=engine)
        logger.info("Database tables initialized successfully.")
    except Exception as e:
        logger.error(f"Error initializing database tables: {e}")
