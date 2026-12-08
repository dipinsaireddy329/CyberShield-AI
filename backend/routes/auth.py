import sqlite3
import jwt

from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, EmailStr, Field

from backend.database.db import get_db
from backend.services.security import (
    hash_password,
    verify_password,
    create_token,
    decode_token
)

router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"]
)

bearer = HTTPBearer()

class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=12, max_length=128)

class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer)
):
    try:
        payload = decode_token(credentials.credentials)
        user_id = int(payload["sub"])
    except (jwt.InvalidTokenError, ValueError, KeyError):
        raise HTTPException(401, "Invalid or expired session")

    with get_db() as conn:
        user = conn.execute(
            "SELECT id, name, email, role FROM users WHERE id = ?",
            (user_id,)
        ).fetchone()

    if not user:
        raise HTTPException(401, "User not found")

    return dict(user)

@router.post("/register", status_code=201)
def register(data: RegisterRequest):

    name = data.name.strip()

    if len(name) < 2:
        raise HTTPException(422, "Invalid name")

    try:
        with get_db() as conn:
            conn.execute(
                """INSERT INTO users
                (name, email, password_hash)
                VALUES (?, ?, ?)""",
                (
                    name,
                    data.email.lower(),
                    hash_password(data.password)
                )
            )
    except sqlite3.IntegrityError:
        raise HTTPException(409, "Email already registered")

    return {"message": "Registration successful"}

@router.post("/login")
def login(data: LoginRequest):

    with get_db() as conn:
        user = conn.execute(
            "SELECT * FROM users WHERE email = ?",
            (data.email.lower(),)
        ).fetchone()

    if not user or not verify_password(
        data.password, user["password_hash"]
    ):
        raise HTTPException(401, "Invalid email or password")

    return {
        "access_token": create_token(user["id"]),
        "token_type": "bearer",
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "role": user["role"]
        }
    }

@router.get("/me")
def profile(user=Depends(get_current_user)):
    return user
