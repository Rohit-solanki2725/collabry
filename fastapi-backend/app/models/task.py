from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    DateTime,
    Date,
    ForeignKey
)

from app.database.connection import Base


class Task(Base):
    __tablename__ = "tasks"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)

    title = Column(String(150), nullable=False)

    description = Column(Text, nullable=True)

    status = Column(String(30), nullable=False, default="To Do")

    priority = Column(String(20), nullable=False, default="Medium")

    assignee = Column(String(100), nullable=True)

    assigneeId = Column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True
    )

    dueDate = Column(Date, nullable=True)

    createdAt = Column(DateTime, nullable=False)

    updatedAt = Column(DateTime, nullable=False)

    projectId = Column(
        Integer,
        ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=True
    )