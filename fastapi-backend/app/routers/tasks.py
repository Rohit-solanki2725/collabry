
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from app.database.connection import get_db
from app.core.dependencies import get_current_user

from app.models.user import User
from app.models.project import Project
from app.models.project_member import ProjectMember
from app.models.workspace_member import WorkspaceMember
from app.models.task import Task

from app.schemas.task import (
    TaskCreate,
    TaskUpdate,
    TaskResponse
)
from app.schemas.notification import NotificationCreate

from app.services.notification_service import create_notification


router = APIRouter(
    prefix="/tasks",
    tags=["Tasks"]
)


# Check whether the user has access to a project's workspace and project
def get_project_access(
    db: Session,
    project_id: int,
    current_user: User
):
    # 1. Find the project
    project = db.query(Project).filter(
        Project.id == project_id
    ).first()

    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found"
        )

    # 2. Check current workspace membership
    workspace_member = db.query(WorkspaceMember).filter(
        WorkspaceMember.workspace_id == project.workspaceId,
        WorkspaceMember.user_id == current_user.id
    ).first()

    if not workspace_member:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not a member of this workspace"
        )

    # 3. Check project membership
    project_member = db.query(ProjectMember).filter(
        ProjectMember.projectId == project_id,
        ProjectMember.userId == current_user.id
    ).first()

    # 4. Identify user roles
    is_workspace_admin = workspace_member.role == "ADMIN"

    is_project_lead = (
        project_member is not None
        and project_member.role == "TEAM_LEAD"
        and workspace_member.role != "VIEWER"
    )

    # 5. Workspace ADMINs can access all workspace projects.
    # Other workspace members need explicit project membership.
    if not is_workspace_admin and not project_member:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this project"
        )

    return (
        project,
        is_workspace_admin,
        is_project_lead,
        project_member
    )


# Create a task
@router.post(
    "/",
    response_model=TaskResponse,
    status_code=status.HTTP_201_CREATED
)
def create_task(
    task_data: TaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    (
        project,
        is_workspace_admin,
        is_project_lead,
        _
    ) = get_project_access(
        db,
        task_data.projectId,
        current_user
    )

    if not is_workspace_admin and not is_project_lead:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to create tasks"
        )

    assignee_user = None

    if task_data.assigneeId is not None:

        assignee_membership = db.query(ProjectMember).filter(
            ProjectMember.projectId == project.id,
            ProjectMember.userId == task_data.assigneeId
        ).first()

        if not assignee_membership:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Assignee must be a member of this project"
            )

        assignee_workspace_member = db.query(WorkspaceMember).filter(
            WorkspaceMember.workspace_id == project.workspaceId,
            WorkspaceMember.user_id == task_data.assigneeId
        ).first()

        if not assignee_workspace_member:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Assignee must belong to the project's workspace"
            )

        if assignee_membership.role == "VIEWER":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A project viewer cannot be assigned tasks"
            )

        assignee_user = db.query(User).filter(
            User.id == task_data.assigneeId
        ).first()

        if not assignee_user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Assignee user not found"
            )

    current_time = datetime.utcnow()

    new_task = Task(
        title=task_data.title,
        description=task_data.description,
        status=task_data.status,
        priority=task_data.priority,
        assigneeId=task_data.assigneeId,
        assignee=assignee_user.name if assignee_user else None,
        dueDate=task_data.dueDate,
        projectId=project.id,
        createdAt=current_time,
        updatedAt=current_time
    )

    try:
        db.add(new_task)

        # Generate a notification when the task has an assignee.
        if assignee_user:

            notification_data = NotificationCreate(
                userId=assignee_user.id,
                type="TASK",
                title="Task assigned to you",
                message=(
                    f'The task "{new_task.title}" in '
                    f'{project.name} has been assigned to you.'
                ),
                link=f"/projects/{project.id}",
                metadata_json={
                    "taskId": new_task.id,
                    "projectId": project.id,
                    "assignedBy": current_user.id,
                    "assigneeId": assignee_user.id,
                    "projectName": project.name
                }
            )

            create_notification(db, notification_data)

        else:
            db.commit()

        db.refresh(new_task)

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create task"
        )

    return new_task


# Get all tasks belonging to a project
@router.get(
    "/project/{project_id}",
    response_model=list[TaskResponse]
)
def get_project_tasks(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    get_project_access(
        db,
        project_id,
        current_user
    )

    tasks = db.query(Task).filter(
        Task.projectId == project_id
    ).order_by(
        Task.createdAt.desc()
    ).all()

    return tasks


# Get one task
@router.get(
    "/{task_id}",
    response_model=TaskResponse
)
def get_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    task = db.query(Task).filter(
        Task.id == task_id
    ).first()

    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Task not found"
        )

    get_project_access(
        db,
        task.projectId,
        current_user
    )

    return task


# Update a task
@router.put(
    "/{task_id}",
    response_model=TaskResponse
)
def update_task(
    task_id: int,
    task_data: TaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    task = db.query(Task).filter(
        Task.id == task_id
    ).first()

    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Task not found"
        )

    (
        project,
        is_workspace_admin,
        is_project_lead,
        project_member
    ) = get_project_access(
        db,
        task.projectId,
        current_user
    )

    # Keep the original assignee so we can detect reassignment.
    previous_assignee_id = task.assigneeId
    assigned_user = None

    update_data = task_data.model_dump(
        exclude_unset=True
    )

    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields provided for update"
        )

    if not is_workspace_admin and not is_project_lead:

        if (
            project_member is None
            or project_member.role != "MEMBER"
            or task.assigneeId != current_user.id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only update tasks assigned to you"
            )

        if set(update_data.keys()) != {"status"}:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only update the status of your assigned tasks"
            )

    if (
        (is_workspace_admin or is_project_lead)
        and "assigneeId" in update_data
    ):
        assignee_id = update_data["assigneeId"]

        if assignee_id is None:
            task.assigneeId = None
            task.assignee = None

        else:
            assignee_membership = db.query(ProjectMember).filter(
                ProjectMember.projectId == project.id,
                ProjectMember.userId == assignee_id
            ).first()

            if not assignee_membership:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Assignee must be a member of this project"
                )

            assignee_workspace_member = db.query(WorkspaceMember).filter(
                WorkspaceMember.workspace_id == project.workspaceId,
                WorkspaceMember.user_id == assignee_id
            ).first()

            if not assignee_workspace_member:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Assignee must belong to the project's workspace"
                )

            if assignee_membership.role == "VIEWER":
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="A project viewer cannot be assigned tasks"
                )

            assigned_user = db.query(User).filter(
                User.id == assignee_id
            ).first()

            if not assigned_user:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Assignee user not found"
                )

            task.assigneeId = assignee_id
            task.assignee = assigned_user.name

    for field, value in update_data.items():

        if field == "assigneeId":
            continue

        setattr(task, field, value)

    task.updatedAt = datetime.utcnow()

    try:
        # Notify only when the task has been assigned to a
        # different user. Do not notify for unchanged assignments.
        if (
            task.assigneeId is not None
            and task.assigneeId != previous_assignee_id
            and assigned_user is not None
        ):

            notification_data = NotificationCreate(
                userId=assigned_user.id,
                type="TASK",
                title="Task assigned to you",
                message=(
                    f'The task "{task.title}" in '
                    f'{project.name} has been assigned to you.'
                ),
                link=f"/projects/{project.id}",
                metadata_json={
                    "taskId": task.id,
                    "projectId": project.id,
                    "assignedBy": current_user.id,
                    "assigneeId": assigned_user.id,
                    "projectName": project.name
                }
            )

            create_notification(db, notification_data)

        else:
            db.commit()

        db.refresh(task)

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update task"
        )

    return task


# Delete a task
@router.delete(
    "/{task_id}",
    status_code=status.HTTP_200_OK
)
def delete_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # 1. Find the task
    task = db.query(Task).filter(
        Task.id == task_id
    ).first()

    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Task not found"
        )

    # 2. Check access to the task's project
    (
        project,
        is_workspace_admin,
        is_project_lead,
        _
    ) = get_project_access(
        db,
        task.projectId,
        current_user
    )

    # 3. Only ADMIN and TEAM_LEAD can delete tasks
    if not is_workspace_admin and not is_project_lead:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to delete tasks"
        )

    # 4. Delete the task
    try:
        db.delete(task)
        db.commit()

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete task"
        )

    return {
        "message": "Task deleted successfully"
    }
