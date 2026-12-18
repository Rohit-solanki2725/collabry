
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


TaskStatus = Literal["To Do", "In Progress", "Completed"]
TaskPriority = Literal["Low", "Medium", "High"]


class TaskCreate(BaseModel):
    title: str = Field(max_length=150)
    description: str | None = None
    status: TaskStatus = "To Do"
    priority: TaskPriority = "Medium"
    assignee: str | None = None
    assigneeId: int | None = None
    dueDate: date | None = None
    projectId: int | None = None


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=150)
    description: str | None = None
    status: TaskStatus | None = None
    priority: TaskPriority | None = None
    assignee: str | None = None
    assigneeId: int | None = None
    dueDate: date | None = None


class TaskResponse(BaseModel):
    id: int
    title: str
    description: str | None = None
    status: TaskStatus
    priority: TaskPriority
    assignee: str | None = None
    assigneeId: int | None = None
    dueDate: date | None = None
    createdAt: datetime
    updatedAt: datetime
    projectId: int | None = None

    model_config = ConfigDict(from_attributes=True)
