
import os
from pathlib import Path

from dotenv import load_dotenv
from pymongo import MongoClient

# Load environment variables from backend/.env
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

# MongoDB configuration
MONGODB_URI = os.getenv("MONGODB_URI")
MONGODB_DATABASE = os.getenv("MONGODB_DATABASE", "orbit")

if not MONGODB_URI:
    raise RuntimeError(
        "MONGODB_URI is missing. Please check backend/.env"
    )

# Create MongoDB client
client = MongoClient(
    MONGODB_URI,
    serverSelectionTimeoutMS=5000
)

# Select ORBIT database
db = client[MONGODB_DATABASE]


# Check database connection
def check_database_connection():
    client.admin.command("ping")
    return True
