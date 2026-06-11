from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os

from app.core.config import settings
from app.api.v1 import projects, buildings, floors_rooms, equipment, export, calculations

print(f"[DEBUG] CORS origins: {settings.cors_origins}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    os.makedirs(settings.upload_dir, exist_ok=True)
    yield
    # Shutdown


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    lifespan=lifespan
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# Static files (for uploaded images)
os.makedirs(settings.upload_dir, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.upload_dir), name="uploads")

# API Routes
app.include_router(projects.router, prefix="/api/v1")
app.include_router(buildings.router, prefix="/api/v1")
app.include_router(floors_rooms.router, prefix="/api/v1")
app.include_router(equipment.router, prefix="/api/v1")
app.include_router(export.router, prefix="/api/v1")
app.include_router(calculations.router, prefix="/api/v1")


@app.get("/")
async def root():
    return {"message": "Electra-Design API", "version": settings.app_version}


@app.get("/health")
async def health():
    return {"status": "healthy"}
