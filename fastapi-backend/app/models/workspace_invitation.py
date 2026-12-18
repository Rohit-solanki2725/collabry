from sqlalchemy import (
    Column,
    Integer,
    String,
    DateTime,
    Enum,
    ForeignKey
)

from app.database.connection import Base


class WorkspaceInvitation(Base):
    __tablename__ = "workspace_invitations"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)

    workspaceId = Column(
        Integer,
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        nullable=False
    )

    invitedUserId = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False
    )

    invitedBy = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False
    )

    role = Column(
        Enum("ADMIN", "MEMBER", "VIEWER", name="invitation_role"),
        nullable=False,
        default="MEMBER"
    )

    status = Column(
        Enum(
            "PENDING",
            "ACCEPTED",
            "REJECTED",
            "EXPIRED",
            "CANCELLED",
            name="invitation_status"
        ),
        nullable=False,
        default="PENDING"
    )

    token = Column(String(255), unique=True, nullable=False)

    expiresAt = Column(DateTime, nullable=False)

    createdAt = Column(DateTime, nullable=False)

    updatedAt = Column(DateTime, nullable=False)