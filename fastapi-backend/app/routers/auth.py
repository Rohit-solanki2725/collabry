
from fastapi import APIRouter, Depends, HTTPException, status, Response, Cookie
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.schemas.user import UserCreate, UserResponse, UserLogin, LoginResponse
from app.services.auth_service import (
    register_user,
    login_user,
    refresh_user_session,
    logout_user
)
from app.core.config import REFRESH_TOKEN_EXPIRE_DAYS


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED
)
def register(
    user_data: UserCreate,
    db: Session = Depends(get_db)
):
    try:
        new_user = register_user(db, user_data)

        return new_user

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(error)
        )


@router.post(
    "/login",
    response_model=LoginResponse,
    status_code=status.HTTP_200_OK
)
def login(
    user_data: UserLogin,
    response: Response,
    db: Session = Depends(get_db)
):
    result = login_user(db, user_data)

    if not result:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )

    response.set_cookie(
        key="collabry_refresh_token",
        value=result["refresh_token"],
        httponly=True,
        secure=False,
        samesite="lax",
        max_age=REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60
    )

    return {
        "access_token": result["access_token"],
        "user": result["user"]
    }


@router.post(
    "/refresh",
    response_model=LoginResponse
)
def refresh(
    response: Response,
    refresh_token: str = Cookie(alias="collabry_refresh_token"),
    db: Session = Depends(get_db)
):
    result = refresh_user_session(db, refresh_token)

    if not result:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token"
        )

    response.set_cookie(
        key="collabry_refresh_token",
        value=result["refresh_token"],
        httponly=True,
        secure=False,
        samesite="lax",
        max_age=REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60
    )

    return {
        "access_token": result["access_token"],
        "user": result["user"]
    }


@router.post(
    "/logout",
    status_code=status.HTTP_200_OK
)
def logout(
    response: Response,
    refresh_token: str = Cookie(
        default=None,
        alias="collabry_refresh_token"
    ),
    db: Session = Depends(get_db)
):
    if refresh_token:
        logout_user(db, refresh_token)

    response.delete_cookie(
        key="collabry_refresh_token",
        httponly=True,
        secure=False,
        samesite="lax"
    )

    return {
        "message": "Logged out successfully"
    }
