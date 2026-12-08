import os
import jwt
from datetime import datetime, timedelta, timezone
from pwdlib import PasswordHash

SECRET_KEY = os.environ["CYBERSHIELD_SECRET"]
ALGORITHM = "HS256"

password_hash = PasswordHash.recommended()

def hash_password(password):
    return password_hash.hash(password)

def verify_password(password, hashed):
    return password_hash.verify(password, hashed)

def create_token(user_id):
    now = datetime.now(timezone.utc)

    payload = {
        "sub": str(user_id),
        "iat": now,
        "exp": now + timedelta(hours=1)
    }

    return jwt.encode(
        payload, SECRET_KEY, algorithm=ALGORITHM
    )

def decode_token(token):
    return jwt.decode(
        token,
        SECRET_KEY,
        algorithms=[ALGORITHM],
        options={"require": ["sub", "exp", "iat"]}
    )
