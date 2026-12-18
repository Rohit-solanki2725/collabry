from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    DateTime,
    Enum,
    ForeignKey,
    JSON,
    Boolean,
    Index
)

from app.database.connection import Base


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)

    userId = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False
    )

    type = Column(
        Enum("INVITATION", "PROJECT", "TASK", "SYSTEM", name="notification_type"),
        nullable=False
    )

    title = Column(String(150), nullable=False)

    message = Column(Text, nullable=False)

    link = Column(String(255), nullable=True)

    metadata_json = Column("metadata", JSON, nullable=True)

    isRead = Column(Boolean, nullable=False, default=False)

    createdAt = Column(DateTime, nullable=False)

    __table_args__ = (
        Index(
            "IDX_notifications_user_read_created",
            "userId",
            "isRead",
            "createdAt"
        ),
    )