from sqlalchemy import Column, Integer, DateTime, Enum, ForeignKey
from app.database.connection import Base


class WorkspaceMember(Base):
    __tablename__ = "workspace_members"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)

    user_id = Column(
        "userId",
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False
    )

    workspace_id = Column(
        "workspaceId",
        Integer,
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        nullable=False
    )

    role = Column(
        Enum("ADMIN", "MEMBER", "VIEWER", name="workspace_member_roles"),
        nullable=False
    )

    joinedAt = Column(DateTime, nullable=False)