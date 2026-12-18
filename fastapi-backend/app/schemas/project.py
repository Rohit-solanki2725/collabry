
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


class ProjectCreate(BaseModel):
    name: str
    description: str | None = None
    status: str = "In Progress"
    startDate: date | None = None
    dueDate: date | None = None
    priority: Literal["Low", "Medium", "High"] = "Medium"
    members: list[int] | None = None
    visibility: Literal["Private", "Workspace"] = "Workspace"
    leadId: int | None = None
    workspaceId: int | None = None


class ProjectUpdate(BaseModel):
    name: str = None
    description: str | None = None
    status: str = None
    startDate: date | None = None
    dueDate: date | None = None
    priority: Literal["Low", "Medium", "High"] = None
    members: list[int] | None = None
    visibility: Literal["Private", "Workspace"] = None
    leadId: int | None = None


class ProjectResponse(BaseModel):
    id: int
    name: str
    description: str | None = None
    status: str
    createdAt: datetime
    updatedAt: datetime
    startDate: date | None = None
    dueDate: date | None = None
    priority: str
    members: list[int] | None = None
    visibility: str
    leadId: int | None = None
    workspaceId: int | None = None

    model_config = ConfigDict(from_attributes=True)
