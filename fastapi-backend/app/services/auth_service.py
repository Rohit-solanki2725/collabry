
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models.user import User
from app.schemas.user import UserCreate
from app.core.security import hash_password
import hmac

from app.core.security import decode_token
from jwt.exceptions import InvalidTokenError

import hashlib

from app.schemas.user import UserCreate, UserLogin
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    create_refresh_token
)



def register_user(db:Session, user_data: UserCreate):

    existing_user=db.query(User).filter(
        User.email==user_data.email
    ).first()

    if existing_user:
        raise ValueError("Email already registered")

    hashed_password=hash_password(user_data.password)

    current_time=datetime.now(timezone.utc).replace(tzinfo=None)

    new_user=User(
        name=user_data.name,
        email=user_data.email,
        password=hashed_password,
        createdAt=current_time,
        updatedAt=current_time
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return new_user

def login_user(db:Session,user_data: UserLogin):

    existing_user=db.query(User).filter(
        User.email==user_data.email
    ).first()

    if not existing_user:
        return None

    password_is_valid=verify_password(
        user_data.password,
        existing_user.password
    )

    if not password_is_valid:
        return None
    token_data={
        "sub":str(existing_user.id),
    }

    access_token=create_access_token(token_data)
    refresh_token=create_refresh_token(token_data)

    hashed_refresh_token=hashlib.sha256(refresh_token.encode("utf-8")).hexdigest()

    existing_user.refreshToken=hashed_refresh_token

    db.commit()

    return{
        "user": existing_user,
        "access_token": access_token,
        "refresh_token": refresh_token
    }

def refresh_user_session(db:Session, refresh_token:str):

    try:
        payload=decode_token(refresh_token,"refresh")
    except InvalidTokenError:
            return None

    user_id=payload.get("sub")

    if not user_id:
        return None

    existing_user=db.query(User).filter(
      User.id==int(user_id)
    ).first()

    if not existing_user:
        return None

    hashed_refresh_token=hashlib.sha256(refresh_token.encode("utf-8")).hexdigest()

    if not existing_user.refreshToken or not hmac.compare_digest(
        existing_user.refreshToken,
        hashed_refresh_token
    ):
        return None

    token_data={
        "sub":str(existing_user.id),
    }

    new_access_token=create_access_token(token_data)
    new_refresh_token=create_refresh_token(token_data)


    new_hashed_refresh_token=hashlib.sha256(
        new_refresh_token.encode("utf-8")
    ).hexdigest()

    existing_user.refreshToken=new_hashed_refresh_token

    db.commit()

    return{
        "user": existing_user,
        "access_token": new_access_token,
        "refresh_token": new_refresh_token
    }


def logout_user(db: Session, refresh_token: str):

    try:
        payload = decode_token(refresh_token, "refresh")
    except InvalidTokenError:
        return False

    user_id = payload.get("sub")

    if not user_id:
        return False

    existing_user = db.query(User).filter(
        User.id == int(user_id)
    ).first()

    if not existing_user:
        return False

    hashed_refresh_token = hashlib.sha256(
        refresh_token.encode("utf-8")
    ).hexdigest()

    if not existing_user.refreshToken or not hmac.compare_digest(
        existing_user.refreshToken,
        hashed_refresh_token
    ):
        return False

    existing_user.refreshToken = None

    db.commit()

    return True
