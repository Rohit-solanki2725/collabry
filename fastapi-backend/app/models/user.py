from sqlalchemy import Column, Integer, String, DateTime
from app.database.connection import Base

class User(Base):
    __tablename__="users"

    id=Column(Integer,primary_key=True,index=True,autoincrement=True)

    name=Column(String(100),nullable=False)

    email=Column(String(150),unique=True,nullable=False)

    password=Column(String(255),nullable=False)

    createdAt=Column(DateTime,nullable=False)

    updatedAt=Column(DateTime,nullable=False)

    refreshToken=Column(String(255),nullable=True)