
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr


InvitationRole = Literal["MEMBER", "VIEWER"]

InvitationStatus = Literal[
    "PENDING",
    "ACCEPTED",
    "REJECTED",
    "EXPIRED",
    "CANCELLED",
]


class WorkspaceInvitationCreate(BaseModel):
    email: EmailStr
    role: InvitationRole = "MEMBER"


class InvitationUserResponse(BaseModel):
    id: int
    name: str
    email: EmailStr


class InvitationWorkspaceResponse(BaseModel):
    id: int
    name: str


class WorkspaceInvitationResponse(BaseModel):
    id: int
    workspaceId: int
    invitedUserId: int
    invitedBy: int
    role: InvitationRole
    status: InvitationStatus
    expiresAt: datetime
    createdAt: datetime
    updatedAt: datetime

    workspace: InvitationWorkspaceResponse | None = None
    invitedUser: InvitationUserResponse | None = None
    inviter: InvitationUserResponse | None = None

    model_config = ConfigDict(from_attributes=True)
