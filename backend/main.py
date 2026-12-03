
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from datetime import datetime, timezone
from pymongo.errors import PyMongoError

from database import check_database_connection

# Initialize ORBIT API
app = FastAPI(
    title="ORBIT API",
    description="Backend services for the ORBIT Personal Knowledge Workspace",
    version="1.0.0"
)

# Allow communication with React frontend
allowed_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Root endpoint
@app.get("/")
async def root():
    return {
        "name": "ORBIT",
        "message": "Welcome to ORBIT API",
        "status": "running"
    }


# Backend health check
@app.get("/api/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "ORBIT Backend",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }


# MongoDB connection health check
@app.get("/api/database/health")
def database_health():

    try:
        check_database_connection()

        return {
            "status": "connected",
            "database": "ORBIT",
            "message": "MongoDB connection successful"
        }

    except PyMongoError as error:
        print(f"MongoDB connection error: {error}")

        return JSONResponse(
            status_code=503,
            content={
                "status": "disconnected",
                "message": "Unable to connect to MongoDB. Check your Atlas configuration."
            }
        )
