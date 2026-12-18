
from datetime import datetime, timedelta
import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.core.dependencies import get_current_user

from app.models.user import User
from app.models.workspace import Workspace
from app.models.workspace_member import WorkspaceMember
from app.models.workspace_invitation import WorkspaceInvitation

from app.schemas.workspace_invitation import (
    WorkspaceInvitationCreate,
    WorkspaceInvitationResponse,
)

from app.schemas.notification import NotificationCreate
from app.services.notification_service import create_notification


router = APIRouter(
    prefix="/workspaces",
    tags=["Invitations"]
)


# --------------------------------------------------
# FORMAT INVITATION RESPONSE
# --------------------------------------------------

def build_invitation_response(
    db: Session,
    invitation: WorkspaceInvitation
):
    workspace = db.query(Workspace).filter(
        Workspace.id == invitation.workspaceId
    ).first()

    invited_user = db.query(User).filter(
        User.id == invitation.invitedUserId
    ).first()

    inviter = db.query(User).filter(
        User.id == invitation.invitedBy
    ).first()

    return {
        "id": invitation.id,
        "workspaceId": invitation.workspaceId,
        "invitedUserId": invitation.invitedUserId,
        "invitedBy": invitation.invitedBy,
        "role": invitation.role,
        "status": invitation.status,
        "expiresAt": invitation.expiresAt,
        "createdAt": invitation.createdAt,
        "updatedAt": invitation.updatedAt,

        "workspace": (
            {
                "id": workspace.id,
                "name": workspace.name,
            }
            if workspace else None
        ),

        "invitedUser": (
            {
                "id": invited_user.id,
                "name": invited_user.name,
                "email": invited_user.email,
            }
            if invited_user else None
        ),

        "inviter": (
            {
                "id": inviter.id,
                "name": inviter.name,
                "email": inviter.email,
            }
            if inviter else None
        ),
    }


# --------------------------------------------------
# UPDATE EXPIRED INVITATIONS
# --------------------------------------------------

def update_expired_invitations(
    db: Session,
    invitations: list[WorkspaceInvitation]
):
    current_time = datetime.utcnow()
    has_changes = False

    for invitation in invitations:
        if (
            invitation.status == "PENDING"
            and invitation.expiresAt <= current_time
        ):
            invitation.status = "EXPIRED"
            invitation.updatedAt = current_time
            has_changes = True

    if has_changes:
        db.commit()

    return invitations


# --------------------------------------------------
# SEND WORKSPACE INVITATION
# --------------------------------------------------

@router.post(
    "/{workspace_id}/invitations",
    response_model=WorkspaceInvitationResponse,
    status_code=status.HTTP_201_CREATED
)
def send_workspace_invitation(
    workspace_id: int,
    invitation_data: WorkspaceInvitationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    workspace = db.query(Workspace).filter(
        Workspace.id == workspace_id
    ).first()

    if not workspace:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace not found"
        )

    membership = db.query(WorkspaceMember).filter(
        WorkspaceMember.workspace_id == workspace_id,
        WorkspaceMember.user_id == current_user.id
    ).first()

    if not membership or membership.role != "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only workspace admins can send invitations"
        )

    invited_user = db.query(User).filter(
        User.email == invitation_data.email
    ).first()

    if not invited_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User with this email does not exist"
        )

    existing_member = db.query(WorkspaceMember).filter(
        WorkspaceMember.workspace_id == workspace_id,
        WorkspaceMember.user_id == invited_user.id
    ).first()

    if existing_member:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="User is already a member of this workspace"
        )

    current_time = datetime.utcnow()

    pending_invitation = db.query(WorkspaceInvitation).filter(
        WorkspaceInvitation.workspaceId == workspace_id,
        WorkspaceInvitation.invitedUserId == invited_user.id,
        WorkspaceInvitation.status == "PENDING",
        WorkspaceInvitation.expiresAt > current_time
    ).first()

    if pending_invitation:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A pending invitation already exists for this user"
        )

    new_invitation = WorkspaceInvitation(
        workspaceId=workspace_id,
        invitedUserId=invited_user.id,
        invitedBy=current_user.id,
        role=invitation_data.role,
        status="PENDING",
        token=secrets.token_urlsafe(32),
        expiresAt=current_time + timedelta(days=7),
        createdAt=current_time,
        updatedAt=current_time
    )

    db.add(new_invitation)

    # Generate the invitation ID before creating notification metadata.
    db.flush()

    # Notify the user who received the invitation.
    notification_data = NotificationCreate(
        userId=invited_user.id,
        type="INVITATION",
        title="Workspace invitation received",
        message=(
            f"{current_user.name} invited you to join "
            f"{workspace.name}."
        ),
        link=f"/workspaces/{workspace_id}",
        metadata_json={
            "invitationId": new_invitation.id,
            "workspaceId": workspace_id,
            "workspaceName": workspace.name,
            "invitedBy": current_user.id,
            "invitedUserId": invited_user.id,
            "role": invitation_data.role
        }
    )

    # This commits both the invitation and notification.
    create_notification(db, notification_data)

    db.refresh(new_invitation)

    return build_invitation_response(db, new_invitation)


# --------------------------------------------------
# GET RECEIVED INVITATIONS
# --------------------------------------------------

@router.get(
    "/invitations/received",
    response_model=list[WorkspaceInvitationResponse]
)
def get_received_invitations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    invitations = db.query(WorkspaceInvitation).filter(
        WorkspaceInvitation.invitedUserId == current_user.id
    ).order_by(
        WorkspaceInvitation.createdAt.desc()
    ).all()

    invitations = update_expired_invitations(
        db,
        invitations
    )

    return [
        build_invitation_response(db, invitation)
        for invitation in invitations
    ]


# --------------------------------------------------
# ACCEPT WORKSPACE INVITATION
# --------------------------------------------------

@router.post(
    "/invitations/{invitation_id}/accept",
    response_model=WorkspaceInvitationResponse
)
def accept_workspace_invitation(
    invitation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    invitation = db.query(WorkspaceInvitation).filter(
        WorkspaceInvitation.id == invitation_id
    ).first()

    if not invitation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invitation not found"
        )

    if invitation.invitedUserId != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to accept this invitation"
        )

    if invitation.status != "PENDING":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This invitation is no longer pending"
        )

    current_time = datetime.utcnow()

    if invitation.expiresAt <= current_time:
        invitation.status = "EXPIRED"
        invitation.updatedAt = current_time
        db.commit()

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This invitation has expired"
        )

    existing_member = db.query(WorkspaceMember).filter(
        WorkspaceMember.workspace_id == invitation.workspaceId,
        WorkspaceMember.user_id == current_user.id
    ).first()

    if existing_member:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You are already a member of this workspace"
        )

    workspace = db.query(Workspace).filter(
        Workspace.id == invitation.workspaceId
    ).first()

    new_membership = WorkspaceMember(
        user_id=current_user.id,
        workspace_id=invitation.workspaceId,
        role=invitation.role,
        joinedAt=current_time
    )

    invitation.status = "ACCEPTED"
    invitation.updatedAt = current_time

    db.add(new_membership)

    # Notify the admin who originally sent the invitation.
    notification_data = NotificationCreate(
        userId=invitation.invitedBy,
        type="INVITATION",
        title="Workspace invitation accepted",
        message=(
            f"{current_user.name} accepted your invitation "
            f"to join {workspace.name}."
        ),
        link=f"/workspaces/{invitation.workspaceId}",
        metadata_json={
            "invitationId": invitation.id,
            "workspaceId": invitation.workspaceId,
            "workspaceName": workspace.name,
            "invitedBy": invitation.invitedBy,
            "invitedUserId": current_user.id,
            "role": invitation.role
        }
    )

    # This commits the membership, invitation update,
    # and notification together.
    create_notification(db, notification_data)

    db.refresh(invitation)

    return build_invitation_response(db, invitation)


# --------------------------------------------------
# REJECT WORKSPACE INVITATION
# --------------------------------------------------

@router.post(
    "/invitations/{invitation_id}/reject",
    response_model=WorkspaceInvitationResponse
)
def reject_workspace_invitation(
    invitation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    invitation = db.query(WorkspaceInvitation).filter(
        WorkspaceInvitation.id == invitation_id
    ).first()

    if not invitation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invitation not found"
        )

    if invitation.invitedUserId != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to reject this invitation"
        )

    if invitation.status != "PENDING":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This invitation is no longer pending"
        )

    current_time = datetime.utcnow()

    if invitation.expiresAt <= current_time:
        invitation.status = "EXPIRED"
        invitation.updatedAt = current_time
        db.commit()

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This invitation has expired"
        )

    invitation.status = "REJECTED"
    invitation.updatedAt = current_time

    db.commit()
    db.refresh(invitation)

    return build_invitation_response(db, invitation)


# --------------------------------------------------
# CANCEL WORKSPACE INVITATION
# --------------------------------------------------

@router.post(
    "/invitations/{invitation_id}/cancel",
    response_model=WorkspaceInvitationResponse
)
def cancel_workspace_invitation(
    invitation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    invitation = db.query(WorkspaceInvitation).filter(
        WorkspaceInvitation.id == invitation_id
    ).first()

    if not invitation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invitation not found"
        )

    membership = db.query(WorkspaceMember).filter(
        WorkspaceMember.workspace_id == invitation.workspaceId,
        WorkspaceMember.user_id == current_user.id
    ).first()

    if not membership or membership.role != "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only workspace admins can cancel invitations"
        )

    if invitation.status != "PENDING":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This invitation is no longer pending"
        )

    current_time = datetime.utcnow()

    if invitation.expiresAt <= current_time:
        invitation.status = "EXPIRED"
        invitation.updatedAt = current_time
        db.commit()

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This invitation has expired"
        )

    invitation.status = "CANCELLED"
    invitation.updatedAt = current_time

    db.commit()
    db.refresh(invitation)

    return build_invitation_response(db, invitation)
