import os
from dotenv import load_dotenv

# Load .env file if it exists
load_dotenv()

class Settings:
    PROJECT_NAME: str = "INDUSMIND AI – Unified Industrial Knowledge & Operations Brain"
    PORT: int = int(os.getenv("PORT", 8000))
    HOST: str = os.getenv("HOST", "0.0.0.0")
    
    # JWT security
    SECRET_KEY: str = os.getenv("SECRET_KEY", "b9c45a7c2a71bf6d782161b4bcfae3a6a9bce05e6b12a86cf6f920235d67f5b1")
    ALGORITHM: str = os.getenv("ALGORITHM", "HS256")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", 1440))
    
    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/indusmind")
    
    # APIs
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    
    # OCR
    TESSERACT_CMD: str = os.getenv("TESSERACT_CMD", "")

settings = Settings()
