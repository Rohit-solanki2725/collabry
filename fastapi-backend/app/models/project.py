from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    DateTime,
    Date,
    JSON,
    ForeignKey
)

from app.database.connection import Base


class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)

    name = Column(String(100), nullable=False)

    description = Column(Text, nullable=True)

    status = Column(String(30), nullable=False, default="In Progress")

    createdAt = Column(DateTime, nullable=False)

    updatedAt = Column(DateTime, nullable=False)

    startDate = Column(Date, nullable=True)

    dueDate = Column(Date, nullable=True)

    priority = Column(String(20), nullable=False, default="Medium")

    members = Column(JSON, nullable=True)

    visibility = Column(String(20), nullable=False, default="Workspace")

    leadId = Column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True
    )

    workspaceId = Column(
        Integer,
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        nullable=True
    )