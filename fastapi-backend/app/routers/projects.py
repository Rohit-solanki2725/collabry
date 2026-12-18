
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from app.database.connection import get_db
from app.core.dependencies import get_current_user

from app.models.user import User
from app.models.workspace import Workspace
from app.models.workspace_member import WorkspaceMember
from app.models.project import Project
from app.models.project_member import ProjectMember

from app.schemas.project import (
    ProjectCreate,
    ProjectUpdate,
    ProjectResponse
)

from app.schemas.notification import NotificationCreate
from app.services.notification_service import create_notification


router = APIRouter(
    prefix="/projects",
    tags=["Projects"]
)


# HELPER FUNCTION: BUILD PROJECT RESPONSE
def build_project_response(db: Session, project: Project):

    # 1. Get actual project member IDs from project_members table
    member_rows = db.query(ProjectMember.userId).filter(
        ProjectMember.projectId == project.id
    ).all()

    member_ids = [row[0] for row in member_rows]

    # 2. Prepare project response data
    project_data = {
        "id": project.id,
        "name": project.name,
        "description": project.description,
        "status": project.status,
        "createdAt": project.createdAt,
        "updatedAt": project.updatedAt,
        "startDate": project.startDate,
        "dueDate": project.dueDate,
        "priority": project.priority,
        "members": member_ids,
        "visibility": project.visibility,
        "leadId": project.leadId,
        "workspaceId": project.workspaceId
    }

    # 3. Validate and return the response
    return ProjectResponse.model_validate(project_data)


# CREATE PROJECT
@router.post("/", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
def create_project(
    project_data: ProjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    # 1. Check whether workspace ID is provided
    if project_data.workspaceId is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Workspace ID is required"
        )

    # 2. Check whether workspace exists
    workspace = db.query(Workspace).filter(
        Workspace.id == project_data.workspaceId
    ).first()

    if not workspace:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace not found"
        )

    # 3. Check whether current user is ADMIN of workspace
    workspace_member = db.query(WorkspaceMember).filter(
        WorkspaceMember.workspace_id == project_data.workspaceId,
        WorkspaceMember.user_id == current_user.id
    ).first()

    if not workspace_member or workspace_member.role != "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only workspace admins can create projects"
        )

    # 4. Determine project members and remove duplicates
    member_ids = list(dict.fromkeys(project_data.members or []))

    # 5. Determine Team Lead
    lead_id = (
        project_data.leadId
        if project_data.leadId is not None
        else current_user.id
    )

    # 6. Ensure Team Lead belongs to workspace
    lead_membership = db.query(WorkspaceMember).filter(
        WorkspaceMember.workspace_id == project_data.workspaceId,
        WorkspaceMember.user_id == lead_id
    ).first()

    if not lead_membership:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Team Lead must belong to the workspace"
        )

    # 7. A workspace VIEWER cannot become Team Lead
    if lead_membership.role == "VIEWER":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A workspace viewer cannot be a Team Lead"
        )

    # 8. Add Team Lead to project members
    if lead_id not in member_ids:
        member_ids.append(lead_id)

    # 9. Validate all project members belong to workspace
    workspace_members = db.query(WorkspaceMember).filter(
        WorkspaceMember.workspace_id == project_data.workspaceId,
        WorkspaceMember.user_id.in_(member_ids)
    ).all()

    if len(workspace_members) != len(member_ids):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="All project members must belong to the workspace"
        )

    # 10. Create project
    now = datetime.utcnow()

    new_project = Project(
        name=project_data.name,
        description=project_data.description,
        status=project_data.status,
        createdAt=now,
        updatedAt=now,
        startDate=project_data.startDate,
        dueDate=project_data.dueDate,
        priority=project_data.priority,
        members=member_ids,
        visibility=project_data.visibility,
        leadId=lead_id,
        workspaceId=project_data.workspaceId
    )

    # 11. Create project and membership records
    try:
        db.add(new_project)
        db.flush()

        for workspace_member in workspace_members:

            if workspace_member.user_id == lead_id:
                role = "TEAM_LEAD"

            elif workspace_member.role == "VIEWER":
                role = "VIEWER"

            else:
                role = "MEMBER"

            project_member = ProjectMember(
                projectId=new_project.id,
                userId=workspace_member.user_id,
                role=role,
                joinedAt=now
            )

            db.add(project_member)

        db.commit()
        db.refresh(new_project)

        # 12. Notify project members, excluding the creator
        for member_id in member_ids:

            if member_id == current_user.id:
                continue

            notification_data = NotificationCreate(
                userId=member_id,
                type="PROJECT",
                title="New project created",
                message=f'You have been added to the project "{new_project.name}".',
                link=f"/projects/{new_project.id}",
                metadata_json={
                    "projectId": new_project.id,
                    "workspaceId": new_project.workspaceId,
                    "projectName": new_project.name,
                    "createdBy": current_user.id
                }
            )

            create_notification(db, notification_data)

    except SQLAlchemyError:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create project"
        )

    return build_project_response(db, new_project)


# GET ALL PROJECTS IN A WORKSPACE
@router.get("/", response_model=list[ProjectResponse])
def get_projects(
    workspace_id: int = Query(..., alias="workspaceId"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    # 1. Check whether workspace exists
    workspace = db.query(Workspace).filter(
        Workspace.id == workspace_id
    ).first()

    if not workspace:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace not found"
        )

    # 2. Check whether current user belongs to this workspace
    workspace_member = db.query(WorkspaceMember).filter(
        WorkspaceMember.workspace_id == workspace_id,
        WorkspaceMember.user_id == current_user.id
    ).first()

    if not workspace_member:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not a member of this workspace"
        )

    # 3. If current user is ADMIN, retrieve all workspace projects
    if workspace_member.role == "ADMIN":

        projects = db.query(Project).filter(
            Project.workspaceId == workspace_id
        ).all()

    # 4. Otherwise, retrieve only projects where the user is a member
    else:

        projects = db.query(Project).join(
            ProjectMember,
            ProjectMember.projectId == Project.id
        ).filter(
            Project.workspaceId == workspace_id,
            ProjectMember.userId == current_user.id
        ).all()

    # 5. Prepare project responses using actual member IDs
    return [
        build_project_response(db, project)
        for project in projects
    ]


# GET A PARTICULAR PROJECT
@router.get("/{project_id}", response_model=ProjectResponse)
def get_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    # 1. Find the project using its ID
    project = db.query(Project).filter(
        Project.id == project_id
    ).first()

    # 2. Check whether the project exists
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found"
        )

    # 3. Check whether current user is ADMIN of the project's workspace
    workspace_member = db.query(WorkspaceMember).filter(
        WorkspaceMember.workspace_id == project.workspaceId,
        WorkspaceMember.user_id == current_user.id
    ).first()

    if workspace_member and workspace_member.role == "ADMIN":
        return build_project_response(db, project)

    # 4. Check whether current user belongs to this project
    project_member = db.query(ProjectMember).filter(
        ProjectMember.projectId == project_id,
        ProjectMember.userId == current_user.id
    ).first()

    if not project_member:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this project"
        )

    return build_project_response(db, project)


# UPDATE PROJECT
@router.put("/{project_id}", response_model=ProjectResponse)
def update_project(
    project_id: int,
    project_data: ProjectUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    # 1. Find the project using its ID
    project = db.query(Project).filter(
        Project.id == project_id
    ).first()

    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found"
        )

    # 2. Check workspace ADMIN permission
    workspace_member = db.query(WorkspaceMember).filter(
        WorkspaceMember.workspace_id == project.workspaceId,
        WorkspaceMember.user_id == current_user.id
    ).first()

    # 3. Check project TEAM_LEAD permission
    project_member = db.query(ProjectMember).filter(
        ProjectMember.projectId == project_id,
        ProjectMember.userId == current_user.id
    ).first()

    # 4. Allow only workspace ADMIN or project TEAM_LEAD
    is_workspace_admin = (
        workspace_member is not None
        and workspace_member.role == "ADMIN"
    )

    is_project_lead = (
        project_member is not None
        and project_member.role == "TEAM_LEAD"
    )

    if not is_workspace_admin and not is_project_lead:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only workspace admins or project team leads can update projects"
        )

    # 5. Determine the new Team Lead
    if "leadId" in project_data.model_fields_set:

        if project_data.leadId is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Project must have a Team Lead"
            )

        new_lead_id = project_data.leadId

    else:
        new_lead_id = project.leadId

    # 6. Get existing project members
    existing_project_members = db.query(ProjectMember).filter(
        ProjectMember.projectId == project_id
    ).all()

    existing_member_ids = [
        member.userId for member in existing_project_members
    ]

    # 7. Determine the final project member list
    if "members" in project_data.model_fields_set:

        member_ids = list(dict.fromkeys(project_data.members or []))

    else:

        member_ids = existing_member_ids.copy()

    # 8. Identify newly added project members
    newly_added_member_ids = set(member_ids) - set(existing_member_ids)

    # 9. Ensure the new Team Lead belongs to the project
    if new_lead_id is not None and new_lead_id not in member_ids:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Team Lead must be included in project members"
        )

    # 10. Find workspace membership records for all selected users
    workspace_members = db.query(WorkspaceMember).filter(
        WorkspaceMember.workspace_id == project.workspaceId,
        WorkspaceMember.user_id.in_(member_ids)
    ).all()

    # 11. Validate that all selected members belong to the workspace
    if len(workspace_members) != len(member_ids):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="All project members must belong to the workspace"
        )

    # 12. Validate the new Team Lead
    lead_membership = None

    if new_lead_id is not None:

        lead_membership = next(
            (
                member for member in workspace_members
                if member.user_id == new_lead_id
            ),
            None
        )

        if not lead_membership:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Team Lead must belong to the workspace"
            )

        if lead_membership.role == "VIEWER":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A workspace viewer cannot be a Team Lead"
            )

    # 13. Prepare ordinary project field updates
    update_data = project_data.model_dump(
        exclude_unset=True,
        exclude={"members", "leadId"}
    )

    try:

        # 14. Update ordinary project fields
        for field, value in update_data.items():
            setattr(project, field, value)

        # 15. Synchronize project membership if members or lead changed
        if (
            "members" in project_data.model_fields_set
            or "leadId" in project_data.model_fields_set
        ):

            existing_members_map = {
                member.userId: member
                for member in existing_project_members
            }

            selected_member_ids = set(member_ids)

            # Remove users who are no longer project members
            for existing_member in existing_project_members:

                if existing_member.userId not in selected_member_ids:
                    db.delete(existing_member)

            # Add new users and preserve existing membership records
            for workspace_member in workspace_members:

                user_id = workspace_member.user_id

                existing_member = existing_members_map.get(user_id)

                if existing_member:

                    if user_id == new_lead_id:
                        existing_member.role = "TEAM_LEAD"

                    elif existing_member.role == "TEAM_LEAD":
                        existing_member.role = (
                            "VIEWER"
                            if workspace_member.role == "VIEWER"
                            else "MEMBER"
                        )

                else:

                    if user_id == new_lead_id:
                        role = "TEAM_LEAD"

                    elif workspace_member.role == "VIEWER":
                        role = "VIEWER"

                    else:
                        role = "MEMBER"

                    new_project_member = ProjectMember(
                        projectId=project.id,
                        userId=user_id,
                        role=role,
                        joinedAt=datetime.utcnow()
                    )

                    db.add(new_project_member)

            # Update the JSON members column
            project.members = member_ids

            # Update the project's Team Lead
            project.leadId = new_lead_id

        # 16. Update modification timestamp
        project.updatedAt = datetime.utcnow()

        # 17. Save all project and membership changes
        db.commit()
        db.refresh(project)

        # 18. Notify only users newly added to the project
        for member_id in newly_added_member_ids:

            if member_id == current_user.id:
                continue

            notification_data = NotificationCreate(
                userId=member_id,
                type="PROJECT",
                title="Added to a project",
                message=f'You have been added to the project "{project.name}".',
                link=f"/projects/{project.id}",
                metadata_json={
                    "projectId": project.id,
                    "workspaceId": project.workspaceId,
                    "projectName": project.name,
                    "addedBy": current_user.id
                }
            )

            create_notification(db, notification_data)

    except SQLAlchemyError:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update project"
        )

    return build_project_response(db, project)
