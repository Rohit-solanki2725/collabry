
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict


NotificationType = Literal[
    "INVITATION",
    "PROJECT",
    "TASK",
    "SYSTEM",
]


class NotificationCreate(BaseModel):
    userId: int
    type: NotificationType
    title: str
    message: str
    link: str | None = None
    metadata_json: dict[str, Any] | None = None


class NotificationResponse(BaseModel):
    id: int
    userId: int
    type: NotificationType
    title: str
    message: str
    link: str | None = None
    metadata_json: dict[str, Any] | None = None
    isRead: bool
    createdAt: datetime

    model_config = ConfigDict(from_attributes=True)
