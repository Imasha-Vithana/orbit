from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, field_validator
from datetime import datetime, timezone, timedelta
from pymongo.errors import PyMongoError, DuplicateKeyError
from uuid import uuid4

from database import db, check_database_connection
from ai_service import generate_reply, MODEL_NAME
from security import hash_password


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


# MongoDB collections
users_collection = db["users"]
conversations_collection = db["conversations"]
messages_collection = db["messages"]


# User registration validation
class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(min_length=5, max_length=254)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value):
        value = value.strip()

        if not value:
            raise ValueError("Name cannot be empty.")

        return value

    @field_validator("email")
    @classmethod
    def validate_email(cls, value):
        value = value.strip().lower()

        if "@" not in value:
            raise ValueError("Invalid email address.")

        local, separator, domain = value.partition("@")

        if not local or not domain or "." not in domain:
            raise ValueError("Invalid email address.")

        return value

# Chat request validation
class ChatRequest(BaseModel):
    message: str = Field(min_length=1)
    conversation_id: str | None = None

# User registration endpoint
@app.post("/api/auth/register", status_code=201)
def register_user(request: RegisterRequest):

    name = request.name.strip()
    email = request.email.strip().lower()

    try:
        # Hash the user's password
        hashed_password = hash_password(request.password)

        current_time = datetime.now(timezone.utc)

        # Create user document
        user_document = {
            "user_id": str(uuid4()),
            "name": name,
            "email": email,
            "password_hash": hashed_password,
            "created_at": current_time,
            "updated_at": current_time
        }

        # Save user in MongoDB
        users_collection.insert_one(user_document)

        return {
            "status": "success",
            "message": "Account created successfully.",
            "user": {
                "user_id": user_document["user_id"],
                "name": name,
                "email": email
            }
        }

    except DuplicateKeyError:
        return JSONResponse(
            status_code=409,
            content={
                "status": "error",
                "message": "An account with this email already exists."
            }
        )

    except PyMongoError as error:
        print(f"User registration database error: {error}")

        return JSONResponse(
            status_code=503,
            content={
                "status": "error",
                "message": "Unable to create account. Please try again."
            }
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
                "message": "Unable to connect to MongoDB."
            }
        )


# Retrieve conversation history
@app.get("/api/conversations/{conversation_id}")
def get_conversation(conversation_id: str):

    try:
        conversation = conversations_collection.find_one(
            {"conversation_id": conversation_id},
            {"_id": 0}
        )

        message_documents = messages_collection.find(
            {"conversation_id": conversation_id},
            {
                "_id": 0,
                "message_id": 1,
                "role": 1,
                "content": 1,
                "created_at": 1
            }
        ).sort("created_at", 1)

        messages = []

        for item in message_documents:
            messages.append({
                "id": item.get("message_id"),
                "role": item.get("role"),
                "content": item.get("content"),
                "created_at": (
                    item["created_at"].isoformat()
                    if item.get("created_at")
                    else None
                )
            })

        return {
            "status": "success",
            "conversation_id": conversation_id,
            "conversation": conversation,
            "messages": messages
        }

    except PyMongoError as error:
        print(f"Conversation retrieval error: {error}")

        return JSONResponse(
            status_code=503,
            content={
                "status": "error",
                "message": "Unable to retrieve conversation history."
            }
        )


# ORBIT AI Chat endpoint
@app.post("/api/chat")
def chat(request: ChatRequest):

    message = request.message.strip()

    if not message:
        return JSONResponse(
            status_code=422,
            content={
                "status": "error",
                "message": "Message cannot be empty."
            }
        )

    # Temporary backward compatibility:
    # The frontend will send its conversation ID in the next step.
    conversation_id = (
        str(request.conversation_id).strip()
        if request.conversation_id is not None
        else str(uuid4())
    )

    if not conversation_id or len(conversation_id) > 100:
        return JSONResponse(
            status_code=422,
            content={
                "status": "error",
                "message": "Invalid conversation ID."
            }
        )

    try:
        # Retrieve the latest 20 previous messages
        previous_messages = list(
            messages_collection.find(
                {"conversation_id": conversation_id},
                {
                    "_id": 0,
                    "role": 1,
                    "content": 1
                }
            )
            .sort("created_at", -1)
            .limit(20)
        )

        # Restore chronological order
        history = list(reversed(previous_messages))

        # Generate AI reply using previous conversation context
        reply = generate_reply(message, history)

        current_time = datetime.now(timezone.utc)

        # Save conversation information
        conversations_collection.update_one(
            {"conversation_id": conversation_id},
            {
                "$setOnInsert": {
                    "conversation_id": conversation_id,
                    "title": message[:80],
                    "created_at": current_time
                },
                "$set": {
                    "updated_at": current_time
                }
            },
            upsert=True
        )

        # Save user message and AI reply
        messages_collection.insert_many([
            {
                "message_id": str(uuid4()),
                "conversation_id": conversation_id,
                "role": "user",
                "content": message,
                "created_at": current_time
            },
            {
                "message_id": str(uuid4()),
                "conversation_id": conversation_id,
                "role": "assistant",
                "content": reply,
                "created_at": current_time + timedelta(microseconds=1)
            }
        ])

        return {
            "status": "success",
            "model": MODEL_NAME,
            "conversation_id": conversation_id,
            "reply": reply
        }

    except PyMongoError as error:
        print(f"ORBIT database error: {error}")

        return JSONResponse(
            status_code=503,
            content={
                "status": "error",
                "message": "Unable to save or retrieve conversation data."
            }
        )

    except Exception as error:
        print(f"ORBIT AI error: {error}")

        return JSONResponse(
            status_code=503,
            content={
                "status": "error",
                "message": "Unable to get an AI response. Check Gemini and internet connectivity."
            }
        )
