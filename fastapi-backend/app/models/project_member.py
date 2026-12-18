from sqlalchemy import Column, Integer, DateTime, Enum, ForeignKey

from app.database.connection import Base


class ProjectMember(Base):
    __tablename__ = "project_members"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)

    projectId = Column(
        Integer,
        ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=False
    )

    userId = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False
    )

    role = Column(
        Enum("TEAM_LEAD", "MEMBER", "VIEWER", name="project_member_role"),
        nullable=False,
        default="MEMBER"
    )

    joinedAt = Column(DateTime, nullable=False)