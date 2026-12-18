
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr


WorkspaceRole = Literal["ADMIN", "MEMBER", "VIEWER"]


class WorkspaceMemberCreate(BaseModel):
    userId: int
    workspaceId: int
    role: WorkspaceRole = "MEMBER"


class WorkspaceMemberResponse(BaseModel):
    id: int
    userId: int
    workspaceId: int
    role: WorkspaceRole
    joinedAt: datetime

    model_config = ConfigDict(from_attributes=True)


class WorkspaceMemberDetailsResponse(BaseModel):
    id: int
    userId: int
    workspaceId: int
    name: str
    email: EmailStr
    role: WorkspaceRole
    joinedAt: datetime

    model_config = ConfigDict(from_attributes=True)
