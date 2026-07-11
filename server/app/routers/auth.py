from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, status
from app.database import get_users_collection
from app.core.auth import hash_password, verify_password, create_access_token
from app.models.user import UserRegister, UserLogin, TokenResponse

router = APIRouter(prefix="/api", tags=["auth"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(payload: UserRegister):
    collection = get_users_collection()
    existing = await collection.find_one({"email": payload.email})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already registered",
        )

    doc = {
        "email": payload.email,
        "hashed_password": hash_password(payload.password),
        "created_at": datetime.now(timezone.utc),
    }
    result = await collection.insert_one(doc)
    user_id = str(result.inserted_id)
    token = create_access_token(subject=user_id)
    return TokenResponse(access_token=token, user_id=user_id, email=payload.email)


@router.post("/login", response_model=TokenResponse)
async def login(payload: UserLogin):
    collection = get_users_collection()
    user = await collection.find_one({"email": payload.email})
    if not user or not verify_password(payload.password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    user_id = str(user["_id"])
    token = create_access_token(subject=user_id)
    return TokenResponse(access_token=token, user_id=user_id, email=user["email"])
