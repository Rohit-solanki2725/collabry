
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


ProjectRole = Literal["TEAM_LEAD", "MEMBER", "VIEWER"]


class ProjectMemberCreate(BaseModel):
    projectId: int
    userId: int
    role: ProjectRole = "MEMBER"


class ProjectMemberResponse(BaseModel):
    id: int
    projectId: int
    userId: int
    role: ProjectRole
    joinedAt: datetime

    model_config = ConfigDict(from_attributes=True)
