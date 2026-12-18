import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  NavLink,
  useNavigate,
  useOutletContext,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRightLeft,
  CalendarDays,
  CheckCircle2,
  Flag,
  LockKeyhole,
  Users,
  Trash2,
  X,
  AlertTriangle,
  LoaderCircle,
  Pencil,
  Save,
  Plus,
  ClipboardList,
} from 'lucide-react'

import type { Project } from '../types/project'

import {
  deleteProject,
  getProject,
  updateProject,
  type ApiProject,
  type ProjectPayload,
} from '../Api/projectsApi'

import {
  createTask,
  deleteTask,
  getTasks,
  getTaskProgress,
  updateTask,
  type TaskPayload,
  type TaskStatus,
} from '../Api/taskApi'

import { mapApiTask, type Task } from '../types/task'
import TaskModal from '../components/tasks/TaskModal'
import {
  getWorkspaceMembers,
  type WorkspaceMember,
} from '../Api/workspacesApi'
import { useAuth } from '../context/AuthContext.js'

interface ProjectDetailsContext {
  projects: Project[]
  setProjects: React.Dispatch<React.SetStateAction<Project[]>>
}

interface EditFormData {
  name: string
  description: string
  startDate: string
  dueDate: string
  priority: 'Low' | 'Medium' | 'High'
  visibility: 'Private' | 'Workspace'
  leadId: string
  memberIds: number[]
}

interface ProjectMemberDisplay {
  key: string
  name: string
  email: string
}

interface TaskModalMember {
  userId: number
  name: string
}

function mapApiProject(
  apiProject: ApiProject,
  existingProject?: Project,
): Project {
  const priorityStyles = {
    Low: {
      color: 'bg-emerald-400',
      textColor: 'text-emerald-300',
      statusStyle: 'border-emerald-500/20 bg-emerald-500/10',
    },
    Medium: {
      color: 'bg-cyan-400',
      textColor: 'text-cyan-300',
      statusStyle: 'border-cyan-500/20 bg-cyan-500/10',
    },
    High: {
      color: 'bg-violet-400',
      textColor: 'text-violet-300',
      statusStyle: 'border-violet-500/20 bg-violet-500/10',
    },
  }

  const styles =
    priorityStyles[apiProject.priority] ?? priorityStyles.Medium

  const projectMembers: string[] =
    apiProject.projectMembers?.length
      ? apiProject.projectMembers.map(
          (member) =>
            member.user?.name ?? `Member ${member.userId}`,
        )
      : Array.isArray(apiProject.members)
        ? apiProject.members.map((member) => String(member))
        : []

  return {
    id: String(apiProject.id),
    name: apiProject.name,
    description: apiProject.description ?? '',
    startDate: apiProject.startDate ?? '',
    dueDate: apiProject.dueDate ?? '',
    priority: apiProject.priority,
    members: projectMembers,
    visibility: apiProject.visibility,
    workspaceId: apiProject.workspaceId,
    progress: existingProject?.progress ?? 0,
    status: apiProject.status,
    color: styles.color,
    textColor: styles.textColor,
    statusStyle: styles.statusStyle,
    initial: apiProject.name.charAt(0).toUpperCase(),
    tasks: existingProject?.tasks ?? '0 / 0 tasks',
  }
}

function ProjectDetailsPage() {
  const { projectId } = useParams<{ projectId: string }>()
  const [searchParams] = useSearchParams()
  const taskIdFromUrl = searchParams.get('taskId')

  const outletContext =
    useOutletContext<ProjectDetailsContext | null>()

  const projects = outletContext?.projects ?? []
  const setProjects = outletContext?.setProjects

  const navigate = useNavigate()
  const { user } = useAuth()

  const [loadedProject, setLoadedProject] = useState<Project | null>(null)
  const [loadedApiProject, setLoadedApiProject] =
    useState<ApiProject | null>(null)

  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [editError, setEditError] = useState('')

  const [workspaceMembers, setWorkspaceMembers] =
    useState<WorkspaceMember[]>([])

  const [isMembersLoading, setIsMembersLoading] = useState(false)
  const [membersLoadError, setMembersLoadError] = useState('')

  const [isWorkspaceAdmin, setIsWorkspaceAdmin] =
    useState<boolean | null>(null)

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false)
  const [selectedNewLeadId, setSelectedNewLeadId] = useState('')
  const [isTransferringLead, setIsTransferringLead] = useState(false)
  const [transferError, setTransferError] = useState('')

  const [tasks, setTasks] = useState<Task[]>([])
  const [isTasksLoading, setIsTasksLoading] = useState(true)
  const [taskError, setTaskError] = useState('')
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false)
  const [selectedTask, setSelectedTask] = useState<Task | null>(null)
  const [isTaskSaving, setIsTaskSaving] = useState(false)
  const [taskModalError, setTaskModalError] = useState('')
  const [updatingTaskId, setUpdatingTaskId] = useState<number | null>(null)
  const [deletingTaskId, setDeletingTaskId] = useState<number | null>(null)

  const [highlightedTaskId, setHighlightedTaskId] =
    useState<number | null>(null)

  const project =
    loadedProject ??
    projects.find((item) => String(item.id) === projectId) ??
    null

  // Only non-viewer workspace members can be assigned to projects.
  const eligibleWorkspaceMembers = workspaceMembers.filter(
    (member) => member.role !== 'VIEWER',
  )

  // Resolve the current Team Lead using the workspace member list first.
  const currentTeamLead = loadedApiProject?.projectMembers?.find(
    (member) =>
      loadedApiProject?.leadId != null &&
      Number(member.userId) === Number(loadedApiProject.leadId),
  )

  const workspaceTeamLead = workspaceMembers.find(
    (member) =>
      loadedApiProject?.leadId != null &&
      Number(member.userId) === Number(loadedApiProject.leadId),
  )

  const teamLeadName =
    loadedApiProject?.lead?.name ??
    workspaceTeamLead?.name ??
    currentTeamLead?.user?.name ??
    'Not assigned'

  // Resolve project member IDs to workspace member names and emails.
  const projectMemberDisplay: ProjectMemberDisplay[] = (() => {
    if (loadedApiProject?.projectMembers?.length) {
      return loadedApiProject.projectMembers.map((member) => {
        const workspaceMember = workspaceMembers.find(
          (workspaceMember) =>
            Number(workspaceMember.userId) === Number(member.userId),
        )

        return {
          key: String(member.userId),
          name:
            workspaceMember?.name ??
            member.user?.name ??
            `Member ${member.userId}`,
          email: workspaceMember?.email ?? '',
        }
      })
    }

    return (project?.members ?? []).map((member, index) => {
      const workspaceMember = workspaceMembers.find(
        (workspaceMember) =>
          Number(workspaceMember.userId) === Number(member),
      )

      return {
        key: `${member}-${index}`,
        name: workspaceMember?.name ?? String(member),
        email: workspaceMember?.email ?? '',
      }
    })
  })()

  // Prepare the actual project members for both Create Task and Edit Task.
  // First use projectMembers from the API, then fall back to the project
  // member list and resolve those entries against workspaceMembers.
  const taskModalMembers: TaskModalMember[] = (() => {
    if (loadedApiProject?.projectMembers?.length) {
      return loadedApiProject.projectMembers
        .map((member) => {
          const workspaceMember = workspaceMembers.find(
            (workspaceMember) =>
              Number(workspaceMember.userId) === Number(member.userId),
          )

          return {
            userId: Number(member.userId),
            name:
              workspaceMember?.name ??
              member.user?.name ??
              `Member ${member.userId}`,
          }
        })
        .filter(
          (member) =>
            Number.isSafeInteger(member.userId) && member.userId > 0,
        )
    }

    const projectMemberValues = project?.members ?? []

    return workspaceMembers
      .filter((workspaceMember) =>
        projectMemberValues.some((projectMember) => {
          const value = String(projectMember).trim()

          return (
            Number(value) === Number(workspaceMember.userId) ||
            value.toLowerCase() === workspaceMember.name.toLowerCase() ||
            value.toLowerCase() === workspaceMember.email.toLowerCase()
          )
        }),
      )
      .map((workspaceMember) => ({
        userId: Number(workspaceMember.userId),
        name: workspaceMember.name,
      }))
      .filter(
        (member) =>
          Number.isSafeInteger(member.userId) && member.userId > 0,
      )
  })()

  const [formData, setFormData] = useState<EditFormData>({
    name: '',
    description: '',
    startDate: '',
    dueDate: '',
    priority: 'Medium',
    visibility: 'Workspace',
    leadId: '',
    memberIds: [],
  })

  const isProjectLead =
    user?.id != null &&
    loadedApiProject?.leadId != null &&
    Number(loadedApiProject.leadId) === Number(user.id)

  const isProjectMember =
    user?.id != null &&
    Boolean(
      loadedApiProject?.projectMembers?.some(
        (member) => Number(member.userId) === Number(user.id),
      ),
    )

  const canManageProject =
    isWorkspaceAdmin === true || isProjectLead

  const canManageTasks = canManageProject

  const eligibleTransferMembers =
    loadedApiProject?.projectMembers?.filter(
      (member) =>
        Number(member.userId) !== Number(loadedApiProject.leadId),
    ) ?? []

  // Load workspace members and verify the current user's workspace role.
  useEffect(() => {
    let isMounted = true

    async function checkWorkspaceAdmin() {
      const workspaceId = loadedApiProject?.workspaceId

      if (!workspaceId || user?.id == null) {
        setIsWorkspaceAdmin(false)
        setWorkspaceMembers([])
        return
      }

      setIsWorkspaceAdmin(null)

      try {
        const response = await getWorkspaceMembers(workspaceId)

        if (!isMounted) return

        setWorkspaceMembers(response)

        const currentUserMembership = response.find(
          (member: WorkspaceMember) =>
            Number(member.userId) === Number(user.id),
        )

        setIsWorkspaceAdmin(
          currentUserMembership?.role === 'ADMIN',
        )
      } catch (error) {
        console.error('Failed to load workspace members:', error)

        if (isMounted) {
          setIsWorkspaceAdmin(false)
          setWorkspaceMembers([])
        }
      }
    }

    void checkWorkspaceAdmin()

    return () => {
      isMounted = false
    }
  }, [loadedApiProject?.workspaceId, user?.id])

  // Keep project progress synchronized with its tasks.
  const updateProjectTaskProgress = useCallback((
    progress: number,
    completedTasks: number,
    totalTasks: number,
  ) => {
    const updateProgress = (current: Project): Project => ({
      ...current,
      progress,
      tasks: `${completedTasks} / ${totalTasks} tasks`,
    })

    setLoadedProject((current) =>
      current ? updateProgress(current) : current,
    )

    if (setProjects && projectId) {
      setProjects((currentProjects) =>
        currentProjects.map((item) =>
          String(item.id) === projectId
            ? updateProgress(item)
            : item,
        ),
      )
    }
  }, [projectId, setProjects])

  // Reload tasks and progress after task operations.
  const refreshTaskData = useCallback(async () => {
    if (!projectId) return

    const [apiTasks, progressData] = await Promise.all([
      getTasks(projectId),
      getTaskProgress(projectId),
    ])

    setTasks(
      apiTasks.map((apiTask) => ({
        ...mapApiTask(apiTask),
        projectId: Number(projectId),
      })),
    )

    updateProjectTaskProgress(
      progressData.progress,
      progressData.completedTasks,
      progressData.totalTasks,
    )
  }, [projectId, updateProjectTaskProgress])

  // Load tasks when the selected project changes.
  useEffect(() => {
    let isMounted = true

    async function loadTasks() {
      if (!projectId) {
        setIsTasksLoading(false)
        return
      }

      setIsTasksLoading(true)
      setTaskError('')
      setHighlightedTaskId(null)

      try {
        const [apiTasks, progressData] = await Promise.all([
          getTasks(projectId),
          getTaskProgress(projectId),
        ])

        if (!isMounted) return

        setTasks(
          apiTasks.map((apiTask) => ({
            ...mapApiTask(apiTask),
            projectId: Number(projectId),
          })),
        )

        updateProjectTaskProgress(
          progressData.progress,
          progressData.completedTasks,
          progressData.totalTasks,
        )
      } catch (error) {
        console.error('Failed to load tasks:', error)

        if (isMounted) {
          setTaskError(
            error instanceof Error
              ? error.message
              : 'Unable to load project tasks.',
          )
        }
      } finally {
        if (isMounted) setIsTasksLoading(false)
      }
    }

    void loadTasks()

    return () => {
      isMounted = false
    }
  }, [projectId, updateProjectTaskProgress])

  // Highlight tasks opened from notification links.
  useEffect(() => {
    if (!taskIdFromUrl || isTasksLoading || taskError) return

    const requestedTaskId = Number(taskIdFromUrl)

    if (
      !Number.isSafeInteger(requestedTaskId) ||
      requestedTaskId <= 0
    ) {
      return
    }

    const matchingTask = tasks.find(
      (task) => task.id === requestedTaskId,
    )

    if (!matchingTask) return

    setHighlightedTaskId(matchingTask.id)

    document
      .getElementById(`task-${matchingTask.id}`)
      ?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
  }, [taskIdFromUrl, isTasksLoading, taskError, tasks])

  const openCreateTaskModal = () => {
    if (!canManageTasks) return

    setSelectedTask(null)
    setTaskModalError('')
    setIsTaskModalOpen(true)
  }

  const openEditTaskModal = (task: Task) => {
    if (!canManageTasks) return

    setSelectedTask(task)
    setTaskModalError('')
    setIsTaskModalOpen(true)
  }

  const closeTaskModal = () => {
    if (isTaskSaving) return

    setIsTaskModalOpen(false)
    setSelectedTask(null)
    setTaskModalError('')
  }

  const handleTaskSubmit = async (taskData: TaskPayload) => {
    if (!projectId || isTaskSaving || !canManageTasks) return

    setIsTaskSaving(true)
    setTaskModalError('')

    try {
      if (selectedTask) {
        await updateTask(projectId, selectedTask.id, taskData)
      } else {
        await createTask(projectId, taskData)
      }

      await refreshTaskData()

      setIsTaskModalOpen(false)
      setSelectedTask(null)
    } catch (error) {
      console.error('Failed to save task:', error)

      setTaskModalError(
        error instanceof Error
          ? error.message
          : 'Unable to save the task. Please try again.',
      )
    } finally {
      setIsTaskSaving(false)
    }
  }

  // A MEMBER may update only a task assigned to their own account.
  const canUpdateTaskStatus = (task: Task) => {
    if (canManageTasks) return true

    if (!isProjectMember || user?.id == null) return false

    const taskWithAssignee = task as Task & {
      assigneeId?: number | null
    }

    return (
      taskWithAssignee.assigneeId != null &&
      Number(taskWithAssignee.assigneeId) === Number(user.id)
    )
  }

  const handleTaskStatusChange = async (
    task: Task,
    status: TaskStatus,
  ) => {
    if (
      !projectId ||
      updatingTaskId !== null ||
      !canUpdateTaskStatus(task)
    ) {
      return
    }

    setUpdatingTaskId(task.id)
    setTaskError('')

    try {
      await updateTask(projectId, task.id, { status })
      await refreshTaskData()
    } catch (error) {
      console.error('Failed to update task status:', error)

      setTaskError(
        error instanceof Error
          ? error.message
          : 'Unable to update task status.',
      )
    } finally {
      setUpdatingTaskId(null)
    }
  }

  const handleDeleteTask = async (task: Task) => {
    if (
      !projectId ||
      deletingTaskId !== null ||
      !canManageTasks
    ) {
      return
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete "${task.title}"?`,
    )

    if (!confirmed) return

    setDeletingTaskId(task.id)
    setTaskError('')

    try {
      await deleteTask(projectId, task.id)
      await refreshTaskData()
    } catch (error) {
      console.error('Failed to delete task:', error)

      setTaskError(
        error instanceof Error
          ? error.message
          : 'Unable to delete the task.',
      )
    } finally {
      setDeletingTaskId(null)
    }
  }

  // Fetch the selected project from the backend.
  useEffect(() => {
    let isMounted = true

    async function loadProject() {
      if (!projectId) {
        setLoadError('Invalid project ID.')
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      setLoadError('')
      setLoadedProject(null)
      setLoadedApiProject(null)
      setIsWorkspaceAdmin(null)
      setWorkspaceMembers([])

      try {
        const apiProject = await getProject(projectId)

        if (!isMounted) return

        const existingProject = projects.find(
          (item) => String(item.id) === String(apiProject.id),
        )

        const mappedProject = mapApiProject(
          apiProject,
          existingProject,
        )

        setLoadedProject(mappedProject)
        setLoadedApiProject(apiProject)

        if (setProjects) {
          setProjects((currentProjects) => {
            const alreadyExists = currentProjects.some(
              (item) => String(item.id) === String(mappedProject.id),
            )

            if (alreadyExists) {
              return currentProjects.map((item) =>
                String(item.id) === String(mappedProject.id)
                  ? mappedProject
                  : item,
              )
            }

            return [mappedProject, ...currentProjects]
          })
        }
      } catch (error) {
        console.error('Failed to load project:', error)

        if (isMounted) {
          setLoadError(
            error instanceof Error
              ? error.message
              : 'Unable to load this project.',
          )
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    void loadProject()

    return () => {
      isMounted = false
    }
  }, [projectId, setProjects])

  const formatDate = (date: string) => {
    if (!date) return 'Not set'

    return new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  }

  const openTransferModal = () => {
    if (!canManageProject || !loadedApiProject) return

    if (eligibleTransferMembers.length === 0) {
      setTransferError(
        'There are no other project members available to become Team Lead. Add a member first.',
      )
    } else {
      setTransferError('')
    }

    setSelectedNewLeadId('')
    setIsTransferModalOpen(true)
  }

  const closeTransferModal = () => {
    if (isTransferringLead) return

    setIsTransferModalOpen(false)
    setSelectedNewLeadId('')
    setTransferError('')
  }

  const handleTransferTeamLead = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    if (
      !project ||
      !loadedApiProject ||
      !canManageProject ||
      isTransferringLead
    ) {
      return
    }

    const newLeadId = Number(selectedNewLeadId)

    const selectedMember = loadedApiProject.projectMembers?.find(
      (member) => Number(member.userId) === newLeadId,
    )

    if (
      !selectedNewLeadId ||
      !Number.isInteger(newLeadId) ||
      !selectedMember ||
      newLeadId === Number(loadedApiProject.leadId)
    ) {
      setTransferError(
        'Please select an eligible existing project member.',
      )
      return
    }

    const existingMemberIds = [
      ...new Set(
        (loadedApiProject.projectMembers ?? []).map(
          (member) => Number(member.userId),
        ),
      ),
    ]

    setIsTransferringLead(true)
    setTransferError('')

    const transferPayload: Omit<ProjectPayload, 'workspaceId'> = {
      name: loadedApiProject.name,
      description: loadedApiProject.description ?? '',
      startDate: loadedApiProject.startDate ?? null,
      dueDate: loadedApiProject.dueDate ?? null,
      priority: loadedApiProject.priority,
      visibility: loadedApiProject.visibility,
      leadId: newLeadId,
      memberIds: existingMemberIds,
    }

    try {
      const updatedApiProject = await updateProject(
        project.id,
        transferPayload,
      )

      const updatedProject = mapApiProject(
        updatedApiProject,
        project,
      )

      setLoadedProject(updatedProject)
      setLoadedApiProject(updatedApiProject)

      if (setProjects) {
        setProjects((currentProjects) =>
          currentProjects.map((item) =>
            String(item.id) === String(updatedProject.id)
              ? updatedProject
              : item,
          ),
        )
      }

      setIsTransferModalOpen(false)
      setSelectedNewLeadId('')
    } catch (error) {
      console.error('Failed to transfer Team Lead:', error)

      setTransferError(
        error instanceof Error
          ? error.message
          : 'Unable to transfer Team Lead. Please try again.',
      )
    } finally {
      setIsTransferringLead(false)
    }
  }

  const openEditModal = async () => {
    if (!canManageProject || !project || !loadedApiProject) return

    setFormData({
      name: project.name,
      description: project.description,
      startDate: project.startDate,
      dueDate: project.dueDate,
      priority: project.priority,
      visibility: project.visibility,
      leadId: loadedApiProject.leadId != null
        ? String(loadedApiProject.leadId)
        : '',
      memberIds: (loadedApiProject.projectMembers ?? []).map(
        (member) => Number(member.userId),
      ),
    })

    setEditError('')
    setMembersLoadError('')
    setIsEditModalOpen(true)
    setIsMembersLoading(true)

    try {
      if (!loadedApiProject.workspaceId) {
        throw new Error(
          'This project is not associated with a workspace.',
        )
      }

      const response = await getWorkspaceMembers(
        loadedApiProject.workspaceId,
      )

      setWorkspaceMembers(response)
    } catch (error) {
      console.error('Failed to load workspace members:', error)

      setMembersLoadError(
        error instanceof Error
          ? error.message
          : 'Unable to load workspace members.',
      )
    } finally {
      setIsMembersLoading(false)
    }
  }

  const handleProjectMemberToggle = (
    userId: number,
    checked: boolean,
  ) => {
    setFormData((current) => {
      const nextMemberIds = checked
        ? [...new Set([...current.memberIds, userId])]
        : current.memberIds.filter((id) => id !== userId)

      if (!checked && Number(current.leadId) === Number(userId)) {
        return {
          ...current,
          memberIds: nextMemberIds,
          leadId: '',
        }
      }

      return {
        ...current,
        memberIds: nextMemberIds,
      }
    })
  }

  const closeEditModal = () => {
    if (isSaving) return

    setIsEditModalOpen(false)
    setEditError('')
  }

  const handleFormChange = (
    field: keyof EditFormData,
    value: string,
  ) => {
    setFormData((current) => ({
      ...current,
      [field]: value,
    }))
  }

  const handleUpdateProject = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    if (!project || isSaving || !canManageProject) return

    const trimmedName = formData.name.trim()

    if (!trimmedName) {
      setEditError('Project name is required.')
      return
    }

    if (
      formData.startDate &&
      formData.dueDate &&
      formData.dueDate < formData.startDate
    ) {
      setEditError(
        'Deadline cannot be earlier than the start date.',
      )
      return
    }

    if (
      formData.leadId &&
      !formData.memberIds.includes(Number(formData.leadId))
    ) {
      setEditError(
        'The selected Project Lead must also be a project member.',
      )
      return
    }

    if (membersLoadError || isMembersLoading) {
      setEditError(
        'Workspace members must load successfully before saving assignments.',
      )
      return
    }

    const projectPayload: Omit<ProjectPayload, 'workspaceId'> = {
      name: trimmedName,
      description: formData.description.trim(),
      startDate: formData.startDate || null,
      dueDate: formData.dueDate || null,
      priority: formData.priority,
      visibility: formData.visibility,
      leadId: formData.leadId
        ? Number(formData.leadId)
        : null,
      memberIds: formData.memberIds,
    }

    setIsSaving(true)
    setEditError('')

    try {
      const updatedApiProject = await updateProject(
        project.id,
        projectPayload,
      )

      const updatedProject = mapApiProject(
        updatedApiProject,
        project,
      )

      setLoadedProject(updatedProject)
      setLoadedApiProject(updatedApiProject)

      if (setProjects) {
        setProjects((currentProjects) =>
          currentProjects.map((item) =>
            String(item.id) === String(updatedProject.id)
              ? updatedProject
              : item,
          ),
        )
      }

      setIsEditModalOpen(false)
    } catch (error) {
      console.error('Failed to update project:', error)

      setEditError(
        error instanceof Error
          ? error.message
          : 'Unable to update the project. Please try again.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  const openDeleteConfirmation = () => {
    if (isWorkspaceAdmin !== true) return

    setDeleteError('')
    setIsDeleteModalOpen(true)
  }

  const closeDeleteConfirmation = () => {
    if (isDeleting) return

    setIsDeleteModalOpen(false)
    setDeleteError('')
  }

  const handleDeleteProject = async () => {
    if (
      !project ||
      isDeleting ||
      isWorkspaceAdmin !== true
    ) {
      return
    }

    setIsDeleting(true)
    setDeleteError('')

    try {
      await deleteProject(String(project.id))

      if (setProjects) {
        setProjects((currentProjects) =>
          currentProjects.filter(
            (item) => String(item.id) !== String(project.id),
          ),
        )
      }

      setIsDeleteModalOpen(false)
      navigate('/projects')
    } catch (error) {
      console.error('Failed to delete project:', error)

      setDeleteError(
        error instanceof Error
          ? error.message
          : 'Unable to delete the project. Please try again.',
      )
    } finally {
      setIsDeleting(false)
    }
  }

  if (isLoading && !project) {
    return (
      <section className="flex min-h-64 items-center justify-center rounded-2xl border border-gray-800 bg-gray-900 p-6 text-gray-100">
        <div className="flex items-center gap-3 text-gray-400">
          <LoaderCircle
            size={22}
            className="animate-spin text-emerald-400"
          />
          <span className="text-sm font-medium">
            Loading project...
          </span>
        </div>
      </section>
    )
  }

  if (!project) {
    return (
      <section className="rounded-2xl border border-gray-800 bg-gray-900 p-6 text-gray-100 sm:p-8">
        <h1 className="text-2xl font-extrabold">
          Project not found
        </h1>

        <p className="mt-2 text-gray-400">
          {loadError || 'This project could not be found.'}
        </p>

        <NavLink
          to="/projects"
          className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-emerald-400 hover:text-emerald-300"
        >
          <ArrowLeft size={16} />
          Back to projects
        </NavLink>
      </section>
    )
  }

  return (
    <section className="space-y-6 text-gray-100">
      <NavLink
        to="/projects"
        className="inline-flex items-center gap-2 text-sm font-semibold text-gray-400 transition-colors hover:text-emerald-300"
      >
        <ArrowLeft size={16} />
        All projects
      </NavLink>

      {/* Project overview */}
      <div className="overflow-hidden rounded-2xl border border-gray-800 bg-gray-900">
        <div className={`h-1.5 ${project.color}`} />

        <div className="p-5 sm:p-8">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
            <div className="flex min-w-0 items-start gap-4">
              <div
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gray-800 text-2xl font-extrabold ${project.textColor}`}
              >
                {project.initial}
              </div>

              <div className="min-w-0">
                <p className="text-sm font-semibold text-emerald-400">
                  Project overview
                </p>

                <h1 className="mt-1 break-words text-2xl font-extrabold tracking-tight sm:text-3xl">
                  {project.name}
                </h1>

                <p className="mt-3 max-w-2xl whitespace-pre-wrap break-words leading-7 text-gray-400">
                  {project.description}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <span
                className={`w-fit rounded-full border px-3 py-1.5 text-xs font-bold ${project.statusStyle} ${project.textColor}`}
              >
                {project.status}
              </span>

              {canManageProject && (
                <>
                  <button
                    type="button"
                    onClick={openTransferModal}
                    disabled={!loadedApiProject}
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-bold text-cyan-300 transition-colors hover:border-cyan-400 hover:bg-cyan-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ArrowRightLeft size={15} />
                    Transfer Team Lead
                  </button>

                  <button
                    type="button"
                    onClick={() => void openEditModal()}
                    disabled={!loadedApiProject}
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm font-bold text-emerald-300 transition-colors hover:border-emerald-400 hover:bg-emerald-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Pencil size={15} />
                    Edit Project
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-gray-800 bg-gray-950 p-4">
              <div className="flex items-center gap-2 text-sm text-gray-400">
                <Flag size={16} />
                Priority
              </div>

              <p className="mt-3 text-lg font-bold">
                {project.priority}
              </p>
            </div>

            <div className="rounded-xl border border-gray-800 bg-gray-950 p-4">
              <div className="flex items-center gap-2 text-sm text-gray-400">
                <CalendarDays size={16} />
                Start date
              </div>

              <p className="mt-3 text-base font-bold">
                {formatDate(project.startDate)}
              </p>
            </div>

            <div className="rounded-xl border border-gray-800 bg-gray-950 p-4">
              <div className="flex items-center gap-2 text-sm text-gray-400">
                <CalendarDays size={16} />
                Deadline
              </div>

              <p className="mt-3 text-base font-bold">
                {formatDate(project.dueDate)}
              </p>
            </div>

            <div className="rounded-xl border border-gray-800 bg-gray-950 p-4">
              <div className="flex items-center gap-2 text-sm text-gray-400">
                {project.visibility === 'Private' ? (
                  <LockKeyhole size={16} />
                ) : (
                  <Users size={16} />
                )}
                Visibility
              </div>

              <p className="mt-3 text-lg font-bold">
                {project.visibility}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Project progress and team */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <section className="rounded-2xl border border-gray-800 bg-gray-900 p-5 sm:p-6 xl:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold">
                Project progress
              </h2>

              <p className="mt-1 text-sm text-gray-400">
                Current completion overview
              </p>
            </div>

            <span className="text-2xl font-extrabold text-emerald-400">
              {project.progress}%
            </span>
          </div>

          <div className="mt-5 h-3 overflow-hidden rounded-full bg-gray-800">
            <div
              className={`h-full rounded-full ${project.color} transition-[width] duration-500`}
              style={{ width: `${project.progress}%` }}
            />
          </div>

          <div className="mt-3 flex items-center gap-2 text-sm text-gray-400">
            <CheckCircle2
              size={16}
              className="text-emerald-400"
            />
            {project.tasks}
          </div>
        </section>

        <section className="rounded-2xl border border-gray-800 bg-gray-900 p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Users size={19} className="text-emerald-400" />
            <h2 className="text-lg font-extrabold">
              Team members
            </h2>
          </div>

          <p className="mt-1 text-sm text-gray-400">
            {projectMemberDisplay.length} selected member(s)
          </p>

          <div className="mt-4 rounded-xl border border-gray-800 bg-gray-950 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              Project lead
            </p>

            <p className="mt-1 text-sm font-semibold text-gray-200">
              {teamLeadName}
            </p>
          </div>

          {workspaceMembers.length === 0 ? (
            <p className="mt-4 text-sm text-gray-500">
              {loadedApiProject?.workspaceId
                ? 'Loading team members...'
                : 'No workspace members available.'}
            </p>
          ) : projectMemberDisplay.length === 0 ? (
            <p className="mt-4 text-sm text-gray-500">
              No project members assigned.
            </p>
          ) : (
            <ul className="mt-5 space-y-3">
              {projectMemberDisplay.map((member) => (
                <li
                  key={member.key}
                  className="flex min-w-0 items-center gap-3"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-sm font-bold text-emerald-300">
                    {member.name.charAt(0).toUpperCase()}
                  </div>

                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium text-gray-200">
                      {member.name}
                    </p>

                    {member.email && (
                      <p className="break-all text-xs text-gray-500">
                        {member.email}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Project tasks */}
      <section className="rounded-2xl border border-gray-800 bg-gray-900 p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <ClipboardList size={20} className="text-emerald-400" />
              <h2 className="text-lg font-extrabold">Tasks</h2>
            </div>

            <p className="mt-1 text-sm text-gray-400">
              Create, assign, and track work for this project.
            </p>
          </div>

          {canManageTasks && (
            <button
              type="button"
              onClick={openCreateTaskModal}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-gray-950 transition-colors hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <Plus size={17} />
              Create Task
            </button>
          )}
        </div>

        {taskError && (
          <p
            role="alert"
            className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300"
          >
            {taskError}
          </p>
        )}

        {isTasksLoading ? (
          <div className="flex min-h-32 items-center justify-center text-sm text-gray-400">
            <LoaderCircle
              size={19}
              className="mr-2 animate-spin text-emerald-400"
            />
            Loading tasks...
          </div>
        ) : tasks.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-gray-700 bg-gray-950/50 p-8 text-center">
            <ClipboardList
              size={28}
              className="mx-auto text-gray-500"
            />

            <p className="mt-3 font-semibold text-gray-200">
              No tasks yet
            </p>

            <p className="mt-1 text-sm text-gray-500">
              {canManageTasks
                ? 'Create the first task for this project.'
                : 'There are currently no tasks in this project.'}
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {tasks.map((task) => (
              <article
                key={task.id}
                id={`task-${task.id}`}
                className={`rounded-xl border p-4 transition-colors ${
                  highlightedTaskId === task.id
                    ? 'border-emerald-400 bg-emerald-500/10 ring-2 ring-emerald-500/30'
                    : 'border-gray-800 bg-gray-950 hover:border-gray-700'
                }`}
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="break-words font-bold text-gray-100">
                        {task.title}
                      </h3>

                      {highlightedTaskId === task.id && (
                        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                          Opened from notification
                        </span>
                      )}

                      <span
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                          task.priority === 'High'
                            ? 'border-violet-500/30 bg-violet-500/10 text-violet-300'
                            : task.priority === 'Low'
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                              : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300'
                        }`}
                      >
                        {task.priority} priority
                      </span>
                    </div>

                    {task.description && (
                      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-gray-400">
                        {task.description}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-gray-500">
                      <span>
                        Assignee: {task.assignee || 'Unassigned'}
                      </span>

                      <span>
                        Due: {task.dueDate ? formatDate(task.dueDate) : 'Not set'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canUpdateTaskStatus(task) ? (
                      <select
                        aria-label={`Status for ${task.title}`}
                        value={task.status}
                        disabled={updatingTaskId === task.id}
                        onChange={(event) =>
                          void handleTaskStatusChange(
                            task,
                            event.target.value as TaskStatus,
                          )
                        }
                        className="min-h-10 min-w-36 rounded-lg border border-gray-700 bg-gray-900 px-3 text-xs font-semibold text-gray-200 outline-none focus:border-emerald-500 disabled:opacity-50"
                      >
                        <option value="To Do">To Do</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                      </select>
                    ) : (
                      <span className="rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-xs font-semibold text-gray-400">
                        {task.status}
                      </span>
                    )}

                    {canManageTasks && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditTaskModal(task)}
                          aria-label={`Edit ${task.title}`}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-gray-700 text-gray-400 transition-colors hover:border-emerald-500/40 hover:bg-emerald-500/10 hover:text-emerald-300"
                        >
                          <Pencil size={15} />
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleDeleteTask(task)}
                          disabled={deletingTaskId === task.id}
                          aria-label={`Delete ${task.title}`}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-gray-700 text-gray-400 transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300 disabled:opacity-50"
                        >
                          {deletingTaskId === task.id ? (
                            <LoaderCircle
                              size={15}
                              className="animate-spin"
                            />
                          ) : (
                            <Trash2 size={15} />
                          )}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Create / Edit Task Modal */}
      {canManageTasks && (
        <TaskModal
          isOpen={isTaskModalOpen}
          task={selectedTask}
          members={taskModalMembers}
          isSaving={isTaskSaving}
          error={taskModalError}
          onClose={closeTaskModal}
          onSubmit={handleTaskSubmit}
        />
      )}

      {/* Danger zone: Workspace ADMIN only */}
      {isWorkspaceAdmin === true && (
        <section className="rounded-2xl border border-red-500/25 bg-gray-900 p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-extrabold text-gray-100">
                Delete project
              </h2>

              <p className="mt-1 max-w-xl text-sm leading-6 text-gray-400">
                Permanently remove this project from your current workspace.
                This action cannot be undone.
              </p>
            </div>

            <button
              type="button"
              onClick={openDeleteConfirmation}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-5 py-2.5 text-sm font-bold text-red-400 transition-colors hover:border-red-500 hover:bg-red-500/20 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            >
              <Trash2 size={17} />
              Delete Project
            </button>
          </div>
        </section>
      )}

      {/* Transfer Team Lead Modal */}
      {canManageProject && isTransferModalOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
          onClick={closeTransferModal}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="transfer-team-lead-title"
            aria-describedby="transfer-team-lead-description"
            className="my-auto w-full max-w-lg rounded-2xl border border-gray-700 bg-gray-900 p-5 shadow-2xl shadow-black/50 sm:p-7"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-500/20 bg-cyan-500/10 text-cyan-300">
                  <ArrowRightLeft size={21} />
                </div>

                <div>
                  <p className="text-sm font-semibold text-cyan-300">
                    Project leadership
                  </p>

                  <h2
                    id="transfer-team-lead-title"
                    className="mt-1 text-xl font-extrabold text-gray-100"
                  >
                    Transfer Team Lead
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={closeTransferModal}
                disabled={isTransferringLead}
                aria-label="Close transfer Team Lead modal"
                className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-800 hover:text-white disabled:opacity-50"
              >
                <X size={19} />
              </button>
            </div>

            <p
              id="transfer-team-lead-description"
              className="mt-4 text-sm leading-6 text-gray-400"
            >
              Choose an existing project member to take over as Team Lead.
              The current Team Lead will remain in the project as a normal
              Member.
            </p>

            <div className="mt-5 rounded-xl border border-gray-800 bg-gray-950 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Current Team Lead
              </p>

              <p className="mt-1 font-semibold text-gray-100">
                {teamLeadName}
              </p>
            </div>

            {eligibleTransferMembers.length > 0 ? (
              <form
                onSubmit={handleTransferTeamLead}
                className="mt-5 space-y-5"
              >
                <div>
                  <label
                    htmlFor="new-project-lead"
                    className="mb-2 block text-sm font-semibold text-gray-300"
                  >
                    Select new Team Lead
                  </label>

                  <select
                    id="new-project-lead"
                    required
                    value={selectedNewLeadId}
                    disabled={isTransferringLead}
                    onChange={(event) => {
                      setSelectedNewLeadId(event.target.value)
                      setTransferError('')
                    }}
                    className="w-full rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 text-sm text-gray-100 outline-none transition-colors focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 disabled:opacity-50"
                  >
                    <option value="">Choose a project member</option>

                    {eligibleTransferMembers.map((member) => {
                      const workspaceMember = workspaceMembers.find(
                        (workspaceMember) =>
                          Number(workspaceMember.userId) === Number(member.userId),
                      )

                      return (
                        <option
                          key={member.userId}
                          value={member.userId}
                        >
                          {workspaceMember?.name ??
                            member.user?.name ??
                            `Member ${member.userId}`}
                        </option>
                      )
                    })}
                  </select>

                  <p className="mt-2 text-xs leading-5 text-gray-500">
                    Only current project members are eligible. Add someone
                    to the project before transferring leadership to them.
                  </p>
                </div>

                <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
                  <p className="text-sm font-semibold text-amber-300">
                    What happens after the transfer?
                  </p>

                  <ul className="mt-2 space-y-1.5 text-sm leading-5 text-gray-400">
                    <li>• The selected member becomes the new Team Lead.</li>
                    <li>• The previous Team Lead becomes a normal Member.</li>
                    <li>• Both people remain in the project.</li>
                    <li>• Other members keep their existing roles.</li>
                  </ul>
                </div>

                {transferError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300"
                  >
                    {transferError}
                  </p>
                )}

                <div className="flex flex-col-reverse gap-3 border-t border-gray-800 pt-5 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={closeTransferModal}
                    disabled={isTransferringLead}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-gray-700 px-5 py-2.5 text-sm font-bold text-gray-300 transition-colors hover:bg-gray-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={!selectedNewLeadId || isTransferringLead}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-bold text-gray-950 transition-colors hover:bg-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isTransferringLead ? (
                      <>
                        <LoaderCircle
                          size={17}
                          className="animate-spin"
                        />
                        Transferring...
                      </>
                    ) : (
                      <>
                        <ArrowRightLeft size={16} />
                        Confirm Transfer
                      </>
                    )}
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-5">
                <p className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 text-sm leading-6 text-amber-200">
                  There are no other project members available to become
                  Team Lead. Add another member to this project first.
                </p>

                {transferError && (
                  <p
                    role="alert"
                    className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300"
                  >
                    {transferError}
                  </p>
                )}

                <div className="mt-5 flex justify-end border-t border-gray-800 pt-5">
                  <button
                    type="button"
                    onClick={closeTransferModal}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-gray-700 px-5 py-2.5 text-sm font-bold text-gray-300 transition-colors hover:bg-gray-800 hover:text-white"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Edit Project Modal */}
      {canManageProject && isEditModalOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
          onClick={closeEditModal}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-project-title"
            className="my-auto w-full max-w-2xl rounded-2xl border border-gray-700 bg-gray-900 p-5 shadow-2xl shadow-black/50 sm:p-7"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-emerald-400">
                  Project settings
                </p>

                <h2
                  id="edit-project-title"
                  className="mt-1 text-xl font-extrabold text-gray-100"
                >
                  Edit Project
                </h2>

                <p className="mt-1 text-sm text-gray-400">
                  Update your project information and team assignments.
                </p>
              </div>

              <button
                type="button"
                onClick={closeEditModal}
                disabled={isSaving}
                aria-label="Close edit project modal"
                className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-800 hover:text-white disabled:opacity-50"
              >
                <X size={19} />
              </button>
            </div>

            <form
              onSubmit={handleUpdateProject}
              className="mt-6 space-y-5"
            >
              <div>
                <label
                  htmlFor="edit-project-name"
                  className="mb-2 block text-sm font-semibold text-gray-300"
                >
                  Project name
                </label>

                <input
                  id="edit-project-name"
                  type="text"
                  required
                  maxLength={100}
                  value={formData.name}
                  onChange={(event) =>
                    handleFormChange('name', event.target.value)
                  }
                  className="w-full rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 text-sm text-gray-100 outline-none transition-colors placeholder:text-gray-600 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  placeholder="Enter project name"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-project-description"
                  className="mb-2 block text-sm font-semibold text-gray-300"
                >
                  Description
                </label>

                <textarea
                  id="edit-project-description"
                  rows={3}
                  value={formData.description}
                  onChange={(event) =>
                    handleFormChange('description', event.target.value)
                  }
                  className="w-full resize-y rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 text-sm text-gray-100 outline-none transition-colors placeholder:text-gray-600 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  placeholder="Describe your project"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="edit-start-date"
                    className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-300"
                  >
                    <CalendarDays size={15} />
                    Start date
                  </label>

                  <input
                    id="edit-start-date"
                    name="startDate"
                    type="date"
                    value={formData.startDate}
                    onClick={(event) => {
                      event.currentTarget.showPicker()
                    }}
                    onChange={(event) => {
                      const newStartDate = event.target.value

                      setFormData((current) => ({
                        ...current,
                        startDate: newStartDate,
                        dueDate:
                          current.dueDate && current.dueDate < newStartDate
                            ? ''
                            : current.dueDate,
                      }))

                      setEditError('')
                    }}
                    className="w-full cursor-pointer rounded-xl border border-gray-700 bg-gray-950 px-3 py-3 text-sm text-gray-100 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-due-date"
                    className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-300"
                  >
                    <CalendarDays size={15} />
                    Deadline
                  </label>

                  <input
                    id="edit-due-date"
                    name="dueDate"
                    type="date"
                    min={formData.startDate || undefined}
                    value={formData.dueDate}
                    onClick={(event) => {
                      event.currentTarget.showPicker()
                    }}
                    onChange={(event) => {
                      handleFormChange('dueDate', event.target.value)
                      setEditError('')
                    }}
                    className="w-full cursor-pointer rounded-xl border border-gray-700 bg-gray-950 px-3 py-3 text-sm text-gray-100 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="edit-priority"
                    className="mb-2 block text-sm font-semibold text-gray-300"
                  >
                    Priority
                  </label>

                  <select
                    id="edit-priority"
                    value={formData.priority}
                    onChange={(event) =>
                      handleFormChange('priority', event.target.value)
                    }
                    className="w-full rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 text-sm text-gray-100 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-visibility"
                    className="mb-2 block text-sm font-semibold text-gray-300"
                  >
                    Visibility
                  </label>

                  <select
                    id="edit-visibility"
                    value={formData.visibility}
                    onChange={(event) =>
                      handleFormChange('visibility', event.target.value)
                    }
                    className="w-full rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 text-sm text-gray-100 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="Workspace">Workspace</option>
                    <option value="Private">Private</option>
                  </select>
                </div>
              </div>

              {/* Project Lead and Project Members */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="edit-project-lead"
                    className="mb-2 block text-sm font-semibold text-gray-300"
                  >
                    Project Lead
                  </label>

                  <select
                    id="edit-project-lead"
                    value={formData.leadId}
                    disabled={isMembersLoading || Boolean(membersLoadError)}
                    onChange={(event) => {
                      const nextLeadId = event.target.value

                      setFormData((current) => ({
                        ...current,
                        leadId: nextLeadId,
                        memberIds: nextLeadId
                          ? [
                              ...new Set([
                                ...current.memberIds,
                                Number(nextLeadId),
                              ]),
                            ]
                          : current.memberIds,
                      }))
                    }}
                    className="w-full rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 text-sm text-gray-100 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-50"
                  >
                    <option value="">No project lead</option>

                    {eligibleWorkspaceMembers.map((member) => (
                      <option key={member.userId} value={member.userId}>
                        {member.name} ({member.role})
                      </option>
                    ))}
                  </select>

                  <p className="mt-2 text-xs leading-5 text-gray-500">
                    The selected Project Lead must also be a project member.
                  </p>
                </div>

                <div>
                  <p className="mb-2 block text-sm font-semibold text-gray-300">
                    Project Members
                  </p>

                  <div className="max-h-44 space-y-2 overflow-y-auto rounded-xl border border-gray-700 bg-gray-950 p-3">
                    {isMembersLoading ? (
                      <p className="text-sm text-gray-400">
                        Loading workspace members...
                      </p>
                    ) : eligibleWorkspaceMembers.length === 0 ? (
                      <p className="text-sm text-gray-400">
                        No eligible workspace members found.
                      </p>
                    ) : (
                      eligibleWorkspaceMembers.map((member) => (
                        <label
                          key={member.userId}
                          className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 text-sm text-gray-200 hover:bg-gray-800"
                        >
                          <input
                            type="checkbox"
                            checked={formData.memberIds.some(
                              (id) => Number(id) === Number(member.userId),
                            )}
                            disabled={
                              isMembersLoading ||
                              Boolean(membersLoadError)
                            }
                            onChange={(event) =>
                              handleProjectMemberToggle(
                                Number(member.userId),
                                event.target.checked,
                              )
                            }
                            className="h-4 w-4 rounded border-gray-600 bg-gray-800 text-emerald-500 focus:ring-emerald-500"
                          />

                          <span className="min-w-0">
                            <span className="block font-medium">
                              {member.name}
                            </span>

                            <span className="block text-xs text-gray-500">
                              {member.email}
                            </span>
                          </span>
                        </label>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {membersLoadError && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300"
                >
                  Could not load workspace members: {membersLoadError}
                </p>
              )}

              {editError && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300"
                >
                  {editError}
                </p>
              )}

              <div className="flex flex-col-reverse gap-3 border-t border-gray-800 pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeEditModal}
                  disabled={isSaving}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-gray-700 px-5 py-2.5 text-sm font-bold text-gray-300 transition-colors hover:bg-gray-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    isSaving ||
                    isMembersLoading ||
                    Boolean(membersLoadError)
                  }
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-gray-950 transition-colors hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSaving ? (
                    <>
                      <LoaderCircle
                        size={17}
                        className="animate-spin"
                      />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save size={16} />
                      Save Changes
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Delete Confirmation Modal: ADMIN only */}
      {isWorkspaceAdmin === true && isDeleteModalOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
          onClick={closeDeleteConfirmation}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="details-delete-project-title"
            aria-describedby="details-delete-project-description"
            className="my-auto w-full max-w-md rounded-2xl border border-gray-700 bg-gray-900 p-6 shadow-2xl shadow-black/50"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-red-500/20 bg-red-500/10 text-red-400">
                <AlertTriangle size={24} />
              </div>

              <button
                type="button"
                onClick={closeDeleteConfirmation}
                disabled={isDeleting}
                aria-label="Close delete confirmation"
                className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X size={19} />
              </button>
            </div>

            <h2
              id="details-delete-project-title"
              className="mt-5 text-xl font-extrabold text-gray-100"
            >
              Delete Project?
            </h2>

            <p
              id="details-delete-project-description"
              className="mt-3 text-sm leading-6 text-gray-400"
            >
              Are you sure you want to delete{' '}
              <span className="font-bold text-gray-200">
                "{project.name}"
              </span>
              ? This action cannot be undone. All associated project data may
              also be affected.
            </p>

            {deleteError && (
              <p
                role="alert"
                className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300"
              >
                {deleteError}
              </p>
            )}

            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeDeleteConfirmation}
                disabled={isDeleting}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-gray-700 px-5 py-2.5 text-sm font-bold text-gray-300 transition-colors hover:bg-gray-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => void handleDeleteProject()}
                disabled={isDeleting}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-red-500 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isDeleting ? (
                  <>
                    <LoaderCircle
                      size={17}
                      className="animate-spin"
                    />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 size={16} />
                    Delete Project
                  </>
                )}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}

export default ProjectDetailsPage