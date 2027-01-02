
import os
import secrets
import hashlib
import smtplib

from email.message import EmailMessage
from fastapi import FastAPI, Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, field_validator
from datetime import datetime, timezone, timedelta
from pymongo.errors import PyMongoError, DuplicateKeyError
from uuid import uuid4

from database import db, check_database_connection
from ai_service import generate_reply, MODEL_NAME
from security import hash_password, verify_password, create_access_token, decode_access_token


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
password_reset_collection = db["password_reset_tokens"]

# JWT Authentication
security_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security_scheme)
):
    # Check whether Authorization token exists
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=401,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"}
        )

    # Decode and verify JWT token
    payload = decode_access_token(credentials.credentials)

    if not payload:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token.",
            headers={"WWW-Authenticate": "Bearer"}
        )

    try:
        # Find the authenticated user
        user = users_collection.find_one(
            {"user_id": payload["sub"]},
            {"_id": 0, "password_hash": 0}
        )

        if not user:
            raise HTTPException(
                status_code=401,
                detail="User account not found."
            )

        return user

    except PyMongoError as error:
        print(f"Authentication database error: {error}")

        raise HTTPException(
            status_code=503,
            detail="Unable to verify authentication."
        )

# User login validation
class LoginRequest(BaseModel):
    email: str = Field(min_length=5, max_length=254)
    password: str = Field(min_length=8, max_length=128)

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

class ForgotPasswordRequest(BaseModel):
    email: str = Field(min_length=5, max_length=254)

    @field_validator("email")
    @classmethod
    def validate_email(cls, value):
        value = value.strip().lower()

        if "@" not in value:
            raise ValueError("Invalid email address.")

        return value


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=20, max_length=256)
    new_password: str = Field(min_length=8, max_length=128)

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

def send_password_reset_email(email: str, reset_link: str):
    smtp_email = os.getenv("SMTP_EMAIL")
    smtp_password = os.getenv("SMTP_APP_PASSWORD")
    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))

    if not smtp_email or not smtp_password:
        raise RuntimeError("SMTP configuration is missing.")

    message = EmailMessage()
    message["Subject"] = "Reset your ORBIT password"
    message["From"] = smtp_email
    message["To"] = email

    message.set_content(
        f"""
Hello,

We received a request to reset your ORBIT password.

Use the link below to create a new password:

{reset_link}

This link expires in 15 minutes.

If you did not request this, you can ignore this email.

ORBIT Team
"""
    )

    with smtplib.SMTP(smtp_host, smtp_port, timeout=15) as server:
        server.starttls()
        server.login(smtp_email, smtp_password)
        server.send_message(message)


# User login endpoint
@app.post("/api/auth/login")
def login_user(request: LoginRequest):



    email = request.email.strip().lower()

    try:
        # Find user by email
        user = users_collection.find_one({"email": email})

        # Verify email and password
        if not user or not verify_password(
            request.password,
            user["password_hash"]
        ):
            raise HTTPException(
                status_code=401,
                detail="Invalid email or password."
            )

        # Generate JWT access token
        access_token = create_access_token(user["user_id"])

        return {
            "status": "success",
            "message": "Login successful.",
            "access_token": access_token,
            "token_type": "bearer",
            "user": {
                "user_id": user["user_id"],
                "name": user["name"],
                "email": user["email"]
            }
        }

    except HTTPException:
        raise

    except PyMongoError as error:
        print(f"User login database error: {error}")

        raise HTTPException(
            status_code=503,
            detail="Unable to login. Please try again."
        )

# Request password reset
@app.post("/api/auth/forgot-password")
def forgot_password(request: ForgotPasswordRequest):
    email = request.email.strip().lower()

    try:
        user = users_collection.find_one({"email": email})

        # Return the same response whether the account exists or not.
        if not user:
            return {
                "status": "success",
                "message": "If an account exists, a password reset link will be sent."
            }

        # Generate a secure random token.
        raw_token = secrets.token_urlsafe(32)
        token_hash = hashlib.sha256(raw_token.encode()).hexdigest()

        current_time = datetime.now(timezone.utc)

        # Invalidate previous unused reset tokens for this user.
        password_reset_collection.delete_many({
            "user_id": user["user_id"]
        })

        # Store only the hashed token.
        password_reset_collection.insert_one({
            "user_id": user["user_id"],
            "token_hash": token_hash,
            "expires_at": current_time + timedelta(minutes=15),
            "created_at": current_time,
            "used": False
        })

        frontend_url = os.getenv(
            "FRONTEND_RESET_URL",
            "http://localhost:5173/"
        ).rstrip("/")

        reset_link = (
            f"{frontend_url}/?reset_token={raw_token}"
        )

        send_password_reset_email(email, reset_link)

        return {
            "status": "success",
            "message": "If an account exists, a password reset link will be sent."
        }

    except PyMongoError as error:
        print(f"Password reset database error: {error}")
        raise HTTPException(
            status_code=503,
            detail="Unable to process password reset request."
        )

    except Exception as error:
        print(f"Password reset email error: {error}")
        raise HTTPException(
            status_code=503,
            detail="Unable to send password reset email. Check email configuration."
        )


# Reset password
@app.post("/api/auth/reset-password")
def reset_password(request: ResetPasswordRequest):
    token_hash = hashlib.sha256(
        request.token.encode()
    ).hexdigest()

    current_time = datetime.now(timezone.utc)

    try:
        reset_record = password_reset_collection.find_one({
            "token_hash": token_hash,
            "used": False,
            "expires_at": {"$gt": current_time}
        })

        if not reset_record:
            raise HTTPException(
                status_code=400,
                detail="Invalid or expired password reset link."
            )

        new_password_hash = hash_password(request.new_password)

        result = users_collection.update_one(
            {"user_id": reset_record["user_id"]},
            {
                "$set": {
                    "password_hash": new_password_hash,
                    "updated_at": current_time
                }
            }
        )

        if result.matched_count == 0:
            raise HTTPException(
                status_code=400,
                detail="User account not found."
            )

        password_reset_collection.delete_many({
            "user_id": reset_record["user_id"]
        })

        return {
            "status": "success",
            "message": "Password reset successful. Please log in."
        }

    except HTTPException:
        raise

    except PyMongoError as error:
        print(f"Password update database error: {error}")
        raise HTTPException(
            status_code=503,
            detail="Unable to reset password. Please try again."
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

# Retrieve authenticated user's conversation history
@app.get("/api/conversations/{conversation_id}")
def get_conversation(
    conversation_id: str,
    current_user: dict = Depends(get_current_user)
):
    try:
        conversation = conversations_collection.find_one(
            {
                "conversation_id": conversation_id,
                "user_id": current_user["user_id"]
            },
            {"_id": 0}
        )

        if not conversation:
            raise HTTPException(
                status_code=404,
                detail="Conversation not found."
            )

        message_documents = messages_collection.find(
            {
                "conversation_id": conversation_id,
                "user_id": current_user["user_id"]
            },
            {
                "_id": 0,
                "message_id": 1,
                "role": 1,
                "content": 1,
                "created_at": 1
            }
        ).sort("created_at", 1)

        messages = [
            {
                "id": item.get("message_id"),
                "role": item.get("role"),
                "content": item.get("content"),
                "created_at": (
                    item["created_at"].isoformat()
                    if item.get("created_at")
                    else None
                )
            }
            for item in message_documents
        ]

        return {
            "status": "success",
            "conversation_id": conversation_id,
            "conversation": conversation,
            "messages": messages
        }

    except HTTPException:
        raise

    except PyMongoError as error:
        print(f"Conversation retrieval error: {error}")
        raise HTTPException(
            status_code=503,
            detail="Unable to retrieve conversation history."
        )

# ORBIT authenticated AI Chat endpoint
@app.post("/api/chat")
def chat(
    request: ChatRequest,
    current_user: dict = Depends(get_current_user)
):
    message = request.message.strip()

    if not message:
        raise HTTPException(
            status_code=422,
            detail="Message cannot be empty."
        )

    conversation_id = (
        str(request.conversation_id).strip()
        if request.conversation_id is not None
        else str(uuid4())
    )

    if not conversation_id or len(conversation_id) > 100:
        raise HTTPException(
            status_code=422,
            detail="Invalid conversation ID."
        )

    user_id = current_user["user_id"]

    try:
        conversation = conversations_collection.find_one(
            {
                "conversation_id": conversation_id,
                "user_id": user_id
            }
        )

        if request.conversation_id is not None and not conversation:
            raise HTTPException(
                status_code=404,
                detail="Conversation not found."
            )

        previous_messages = list(
            messages_collection.find(
                {
                    "conversation_id": conversation_id,
                    "user_id": user_id
                },
                {
                    "_id": 0,
                    "role": 1,
                    "content": 1
                }
            )
            .sort("created_at", -1)
            .limit(20)
        )

        history = list(reversed(previous_messages))

        reply = generate_reply(message, history)

        current_time = datetime.now(timezone.utc)

        conversations_collection.update_one(
            {
                "conversation_id": conversation_id,
                "user_id": user_id
            },
            {
                "$setOnInsert": {
                    "conversation_id": conversation_id,
                    "user_id": user_id,
                    "title": message[:80],
                    "created_at": current_time
                },
                "$set": {
                    "updated_at": current_time
                }
            },
            upsert=True
        )

        messages_collection.insert_many([
            {
                "message_id": str(uuid4()),
                "conversation_id": conversation_id,
                "user_id": user_id,
                "role": "user",
                "content": message,
                "created_at": current_time
            },
            {
                "message_id": str(uuid4()),
                "conversation_id": conversation_id,
                "user_id": user_id,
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

    except HTTPException:
        raise

    except PyMongoError as error:
        print(f"ORBIT database error: {error}")
        raise HTTPException(
            status_code=503,
            detail="Unable to save or retrieve conversation data."
        )

    except Exception as error:
        print(f"ORBIT AI error: {error}")
        raise HTTPException(
            status_code=503,
            detail="Unable to get an AI response."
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
