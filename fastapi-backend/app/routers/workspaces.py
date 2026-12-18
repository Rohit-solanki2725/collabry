
from fastapi import APIRouter, Depends, HTTPException, status

from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.models.user import User
from app.models.workspace import Workspace
from app.models.workspace_member import WorkspaceMember
from app.schemas.workspace import WorkspaceResponse
from app.schemas.workspace_member import WorkspaceMemberDetailsResponse
from app.core.dependencies import get_current_user


router = APIRouter(
    prefix="/workspaces",
    tags=["Workspaces"]
)


@router.get(
    "/",
    response_model=list[WorkspaceResponse]
)
def get_workspaces(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    workspaces = db.query(Workspace).join(
        WorkspaceMember,
        Workspace.id == WorkspaceMember.workspace_id
    ).filter(
        WorkspaceMember.user_id == current_user.id
    ).all()

    return workspaces


@router.get(
    "/{workspace_id}/members",
    response_model=list[WorkspaceMemberDetailsResponse]
)
def get_workspace_members(
    workspace_id: int,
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

    if not membership:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not a member of this workspace"
        )

    members = db.query(
        WorkspaceMember.id,
        WorkspaceMember.user_id,
        WorkspaceMember.workspace_id,
        User.name,
        User.email,
        WorkspaceMember.role,
        WorkspaceMember.joinedAt
    ).join(
        User,
        User.id == WorkspaceMember.user_id
    ).filter(
        WorkspaceMember.workspace_id == workspace_id
    ).all()

    return [
        {
            "id": member.id,
            "userId": member.user_id,
            "workspaceId": member.workspace_id,
            "name": member.name,
            "email": member.email,
            "role": member.role,
            "joinedAt": member.joinedAt
        }
        for member in members
    ]
