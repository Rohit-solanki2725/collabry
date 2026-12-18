from sqlalchemy import Column, Integer, String, Text, DateTime
from app.database.connection import Base

class Workspace(Base):
    __tablename__="workspaces"

    id=Column(Integer,primary_key=True,index=True,autoincrement=True)

    name=Column(String(100),nullable=False)

    description=Column(Text,nullable=True)

    createdAt=Column(DateTime,nullable=False)

    updatedAt=Column(DateTime,nullable=False)