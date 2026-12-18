
from datetime import datetime

from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from app.models.notification import Notification
from app.schemas.notification import NotificationCreate


def create_notification(
    db: Session,
    notification_data: NotificationCreate
) -> Notification:
    """
    Create and save a notification for a user.
    """

    try:
        new_notification = Notification(
            userId=notification_data.userId,
            type=notification_data.type,
            title=notification_data.title,
            message=notification_data.message,
            link=notification_data.link,
            metadata_json=notification_data.metadata_json,
            isRead=False,
            createdAt=datetime.utcnow()
        )

        db.add(new_notification)
        db.commit()
        db.refresh(new_notification)

        return new_notification

    except SQLAlchemyError:
        db.rollback()
        raise
