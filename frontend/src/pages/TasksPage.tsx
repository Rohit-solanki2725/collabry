
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { useOutletContext } from 'react-router-dom';
import {
  AlertCircle,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Flag,
  FolderKanban,
  ListTodo,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';

import TaskModal from '../components/tasks/TaskModal';
import { useAuth } from '../context/AuthContext';

import {
  createTask,
  deleteTask,
  getTasks,
  updateTask,
  type ApiTask,
  type TaskPayload,
  type TaskPriority,
  type TaskStatus,
} from '../Api/taskApi';

import { getProject } from '../Api/projectsApi';
import { getWorkspaceMembers } from '../Api/workspacesApi';

import type { Project } from '../types/project';
import type { Task } from '../types/task';
import { mapApiTask } from '../types/task';

interface TasksPageContext {
  projects: Project[];
}

interface TaskModalMember {
  userId: number;
  name: string;
}

interface ProjectTaskPermissions {
  canManageTasks: boolean;
}

interface WorkspaceTask extends Task {
  projectName: string;
  projectMembers: TaskModalMember[];
  canEdit: boolean;
  canUpdateStatus: boolean;
  canDelete: boolean;
}

type StatusFilter = TaskStatus | 'All';
type PriorityFilter = TaskPriority | 'All';
type TaskView = 'my' | 'all';

interface QuickSelectOption {
  value: string;
  label: string;
  dotClass: string;
}

interface QuickSelectProps {
  value: string;
  options: QuickSelectOption[];
  disabled?: boolean;
  label: string;
  type: 'status' | 'priority';
  onChange: (value: string) => void;
}

function QuickSelect({
  value,
  options,
  disabled = false,
  label,
  type,
  onChange,
}: QuickSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState({
    top: 0,
    left: 0,
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find(
    (option) => option.value === value,
  );

  const isStatus = type === 'status';

  const triggerColor = isStatus
    ? value === 'Completed'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
      : value === 'In Progress'
        ? 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
    : value === 'High'
      ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
      : value === 'Medium'
        ? 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
        : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100';

  const updateMenuPosition = useCallback(() => {
    if (!triggerRef.current) return;

    const rect = triggerRef.current.getBoundingClientRect();
    const menuWidth = 180;
    const menuHeight = Math.min(options.length * 42 + 12, 220);

    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;

    const openUpward =
      spaceBelow < menuHeight + 8 &&
      spaceAbove > spaceBelow;

    const top = openUpward
      ? Math.max(8, rect.top - menuHeight - 8)
      : Math.min(
          window.innerHeight - menuHeight - 8,
          rect.bottom + 8,
        );

    const left = Math.max(
      8,
      Math.min(rect.left, window.innerWidth - menuWidth - 8),
    );

    setMenuPosition({ top, left });
  }, [options.length]);

  useEffect(() => {
    if (!isOpen) return;

    updateMenuPosition();

    const handleOutsideClick = (event: PointerEvent) => {
      const target = event.target as Node;

      if (
        !triggerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('resize', updateMenuPosition);
    window.addEventListener('scroll', updateMenuPosition, true);

    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('resize', updateMenuPosition);
      window.removeEventListener('scroll', updateMenuPosition, true);
    };
  }, [isOpen, updateMenuPosition]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => {
          if (!isOpen) updateMenuPosition();
          setIsOpen((current) => !current);
        }}
        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-all duration-200 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-emerald-400/30 disabled:cursor-wait disabled:opacity-60 ${triggerColor}`}
      >
        {disabled ? (
          <LoaderCircle size={13} className="animate-spin" />
        ) : isStatus ? (
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              selectedOption?.dotClass ?? 'bg-gray-400'
            }`}
          />
        ) : (
          <Flag size={13} />
        )}

        {selectedOption?.label ?? value}

        <ChevronDown
          size={13}
          className={`transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen &&
        !disabled &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={label}
            style={{
              position: 'fixed',
              top: menuPosition.top,
              left: menuPosition.left,
              zIndex: 1000,
            }}
            className="tasks-page-menu max-h-[220px] w-[180px] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/15"
          >
            {options.map((option) => {
              const isSelected = option.value === value;

              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    setIsOpen(false);
                    if (!isSelected) onChange(option.value);
                  }}
                  className={`flex w-full items-center justify-between gap-4 rounded-lg px-3 py-2.5 text-left text-xs transition-colors duration-150 ${
                    isSelected
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className={`h-2 w-2 rounded-full ${option.dotClass}`}
                    />
                    {option.label}
                  </span>

                  {isSelected && (
                    <Check size={14} className="text-emerald-600" />
                  )}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}

interface ProjectFilterSelectProps {
  value: string;
  projects: Project[];
  onChange: (value: string) => void;
}

function ProjectFilterSelect({
  value,
  projects,
  onChange,
}: ProjectFilterSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState({
    top: 0,
    left: 0,
    width: 0,
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedProject = projects.find(
    (project) => String(project.id) === value,
  );

  const updateMenuPosition = useCallback(() => {
    if (!triggerRef.current) return;

    const rect = triggerRef.current.getBoundingClientRect();
    const menuHeight = Math.min((projects.length + 1) * 42 + 12, 240);
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;

    const openUpward =
      spaceBelow < menuHeight + 8 &&
      spaceAbove > spaceBelow;

    setMenuPosition({
      top: openUpward
        ? Math.max(8, rect.top - menuHeight - 8)
        : Math.min(
            window.innerHeight - menuHeight - 8,
            rect.bottom + 8,
          ),
      left: rect.left,
      width: rect.width,
    });
  }, [projects.length]);

  useEffect(() => {
    if (!isOpen) return;

    updateMenuPosition();

    const handleOutsideClick = (event: PointerEvent) => {
      const target = event.target as Node;

      if (
        !triggerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('resize', updateMenuPosition);
    window.addEventListener('scroll', updateMenuPosition, true);

    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('resize', updateMenuPosition);
      window.removeEventListener('scroll', updateMenuPosition, true);
    };
  }, [isOpen, updateMenuPosition]);

  const options = [
    { value: 'All', label: 'All Projects' },
    ...projects.map((project) => ({
      value: String(project.id),
      label: project.name,
    })),
  ];

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label="Filter by project"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => {
          if (!isOpen) updateMenuPosition();
          setIsOpen((current) => !current);
        }}
        className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left text-sm outline-none transition-all duration-200 ${
          isOpen
            ? 'border-emerald-400 bg-white ring-2 ring-emerald-100'
            : 'border-slate-200 bg-white hover:border-slate-300'
        }`}
      >
        <span className="min-w-0 truncate text-slate-700">
          {value === 'All'
            ? 'All Projects'
            : selectedProject?.name ?? 'Select project'}
        </span>

        <ChevronDown
          size={16}
          className={`shrink-0 text-slate-400 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-emerald-400' : ''
          }`}
        />
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label="Projects"
            style={{
              position: 'fixed',
              top: menuPosition.top,
              left: menuPosition.left,
              width: menuPosition.width,
              zIndex: 1100,
            }}
            className="tasks-page-menu max-h-[240px] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/15"
          >
            {options.map((option) => {
              const isSelected = option.value === value;

              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    setIsOpen(false);
                    if (!isSelected) onChange(option.value);
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors duration-150 ${
                    isSelected
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="truncate">{option.label}</span>

                  {isSelected && (
                    <Check
                      size={15}
                      className="shrink-0 text-emerald-600"
                    />
                  )}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}

interface TaskFilterOption {
  value: string;
  label: string;
  dotClass?: string;
}

interface TaskFilterSelectProps {
  value: string;
  options: TaskFilterOption[];
  label: string;
  onChange: (value: string) => void;
}

function TaskFilterSelect({
  value,
  options,
  label,
  onChange,
}: TaskFilterSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState({
    top: 0,
    left: 0,
    width: 0,
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find(
    (option) => option.value === value,
  );

  const updateMenuPosition = useCallback(() => {
    if (!triggerRef.current) return;

    const rect = triggerRef.current.getBoundingClientRect();
    const menuHeight = Math.min(options.length * 42 + 12, 240);
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;

    const openUpward =
      spaceBelow < menuHeight + 8 &&
      spaceAbove > spaceBelow;

    setMenuPosition({
      top: openUpward
        ? Math.max(8, rect.top - menuHeight - 8)
        : Math.min(
            window.innerHeight - menuHeight - 8,
            rect.bottom + 8,
          ),
      left: rect.left,
      width: rect.width,
    });
  }, [options.length]);

  useEffect(() => {
    if (!isOpen) return;

    updateMenuPosition();

    const handleOutsideClick = (event: PointerEvent) => {
      const target = event.target as Node;

      if (
        !triggerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('resize', updateMenuPosition);
    window.addEventListener('scroll', updateMenuPosition, true);

    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('resize', updateMenuPosition);
      window.removeEventListener('scroll', updateMenuPosition, true);
    };
  }, [isOpen, updateMenuPosition]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => {
          if (!isOpen) updateMenuPosition();
          setIsOpen((current) => !current);
        }}
        className={`flex w-full items-center justify-between gap-3 rounded-xl border bg-white px-3 py-2.5 text-left text-sm outline-none transition-all duration-200 hover:border-slate-300 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100 ${
          isOpen
            ? 'border-emerald-400 ring-2 ring-emerald-100'
            : 'border-slate-200'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2 truncate text-slate-700">
          {selectedOption?.dotClass && (
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${selectedOption.dotClass}`}
            />
          )}
          <span className="truncate">
            {selectedOption?.label ?? label}
          </span>
        </span>

        <ChevronDown
          size={16}
          className={`shrink-0 text-slate-400 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-emerald-600' : ''
          }`}
        />
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={label}
            style={{
              position: 'fixed',
              top: menuPosition.top,
              left: menuPosition.left,
              width: menuPosition.width,
              zIndex: 1100,
            }}
            className="tasks-page-menu max-h-[240px] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/15"
          >
            {options.map((option) => {
              const isSelected = option.value === value;

              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    setIsOpen(false);
                    if (!isSelected) onChange(option.value);
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors duration-150 ${
                    isSelected
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2 truncate">
                    {option.dotClass && (
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${option.dotClass}`}
                      />
                    )}
                    <span className="truncate">{option.label}</span>
                  </span>

                  {isSelected && (
                    <Check
                      size={15}
                      className="shrink-0 text-emerald-600"
                    />
                  )}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}

const statusFilterOptions: TaskFilterOption[] = [
  { value: 'All', label: 'All Statuses', dotClass: 'bg-slate-300' },
  { value: 'To Do', label: 'To Do', dotClass: 'bg-slate-400' },
  { value: 'In Progress', label: 'In Progress', dotClass: 'bg-amber-400' },
  { value: 'Completed', label: 'Completed', dotClass: 'bg-emerald-500' },
];

const priorityFilterOptions: TaskFilterOption[] = [
  { value: 'All', label: 'All Priorities', dotClass: 'bg-slate-300' },
  { value: 'Low', label: 'Low', dotClass: 'bg-emerald-500' },
  { value: 'Medium', label: 'Medium', dotClass: 'bg-amber-400' },
  { value: 'High', label: 'High', dotClass: 'bg-rose-500' },
];

const statusOptions: QuickSelectOption[] = [
  { value: 'To Do', label: 'To Do', dotClass: 'bg-gray-400' },
  { value: 'In Progress', label: 'In Progress', dotClass: 'bg-amber-400' },
  { value: 'Completed', label: 'Completed', dotClass: 'bg-emerald-400' },
];

const priorityOptions: QuickSelectOption[] = [
  { value: 'Low', label: 'Low', dotClass: 'bg-emerald-400' },
  { value: 'Medium', label: 'Medium', dotClass: 'bg-amber-400' },
  { value: 'High', label: 'High', dotClass: 'bg-rose-400' },
];

function TasksPage() {
  const { projects } = useOutletContext<TasksPageContext>();
  const { user } = useAuth();

  const currentUserId = user?.id;

  const [activeView, setActiveView] = useState<TaskView>('my');

  const [tasks, setTasks] = useState<WorkspaceTask[]>([]);
  const [projectMembersById, setProjectMembersById] = useState<
    Record<string, TaskModalMember[]>
  >({});
  const [projectPermissions, setProjectPermissions] = useState<
    Record<string, ProjectTaskPermissions>
  >({});

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [pageError, setPageError] = useState('');
  const [modalError, setModalError] = useState('');

  const [updatingTaskKey, setUpdatingTaskKey] = useState<string | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<WorkspaceTask | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<WorkspaceTask | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [projectFilter, setProjectFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [priorityFilter, setPriorityFilter] =
    useState<PriorityFilter>('All');

  useEffect(() => {
    if (projects.length === 0) {
      setSelectedProjectId('');
      return;
    }

    const selectionExists = projects.some(
      (project) => String(project.id) === selectedProjectId,
    );

    if (!selectionExists) {
      setSelectedProjectId(String(projects[0].id));
    }
  }, [projects, selectedProjectId]);

  const loadTasks = useCallback(async () => {
    if (projects.length === 0) {
      setTasks([]);
      setProjectMembersById({});
      setProjectPermissions({});
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setPageError('');

    try {
      const taskGroups = await Promise.all(
        projects.map(async (project) => {
          const [projectDetails, projectTasks, workspaceMembersResponse] =
            await Promise.all([
              getProject(project.id),
              getTasks(project.id),
              project.workspaceId != null
                ? getWorkspaceMembers(project.workspaceId).catch((error) => {
                    console.error(
                      `Failed to load workspace members for project ${project.id}:`,
                      error,
                    );

                    return { members: [] };
                  })
                : Promise.resolve({ members: [] }),
            ]);

          const apiProjectMembers = projectDetails.projectMembers ?? [];

          const workspaceMembers = Array.isArray(workspaceMembersResponse)
            ? workspaceMembersResponse
            : workspaceMembersResponse?.members ?? [];

          // Build project members from the project response first.
          // If it is empty, resolve project.members using workspace members.
          const projectMembers: TaskModalMember[] =
            apiProjectMembers.length > 0
              ? apiProjectMembers
                  .map((member) => {
                    const workspaceMember = workspaceMembers.find(
                      (workspaceMember) =>
                        Number(workspaceMember.userId) ===
                        Number(member.userId),
                    );

                    return {
                      userId: Number(member.userId),
                      name:
                        workspaceMember?.name ??
                        member.user?.name ??
                        `Member ${member.userId}`,
                    };
                  })
                  .filter((member) =>
                    Number.isFinite(member.userId),
                  )
              : (project.members ?? [])
                  .map((projectMember) => {
                    const matchingMember = workspaceMembers.find(
                      (workspaceMember) =>
                        String(workspaceMember.userId) ===
                          String(projectMember) ||
                        workspaceMember.name === String(projectMember) ||
                        workspaceMember.email === String(projectMember),
                    );

                    if (!matchingMember) return null;

                    return {
                      userId: Number(matchingMember.userId),
                      name: matchingMember.name,
                    };
                  })
                  .filter(
                    (member): member is TaskModalMember =>
                      member !== null &&
                      Number.isFinite(member.userId),
                  );

          const currentProjectMember =
            currentUserId == null
              ? undefined
              : apiProjectMembers.find(
                  (member) =>
                    Number(member.userId) === Number(currentUserId),
                );

          const isWorkspaceAdmin =
            currentUserId != null &&
            workspaceMembers.some(
              (member) =>
                Number(member.userId) === Number(currentUserId) &&
                member.role === 'ADMIN',
            );

          const isProjectLead =
            currentUserId != null &&
            projectDetails.leadId != null &&
            Number(projectDetails.leadId) === Number(currentUserId);

          const isTeamLead =
            isProjectLead ||
            currentProjectMember?.role === 'TEAM_LEAD';

          const canManageTasks = isWorkspaceAdmin || isTeamLead;

          return {
            project,
            projectMembers,
            projectTasks,
            canManageTasks,
            projectMemberRole: currentProjectMember?.role,
          };
        }),
      );

      const membersById: Record<string, TaskModalMember[]> = {};
      const permissionsById: Record<string, ProjectTaskPermissions> = {};

      taskGroups.forEach(
        ({ project, projectMembers, canManageTasks }) => {
          membersById[String(project.id)] = projectMembers;
          permissionsById[String(project.id)] = {
            canManageTasks,
          };
        },
      );

      const workspaceTasks: WorkspaceTask[] = taskGroups.flatMap(
        ({
          project,
          projectMembers,
          projectTasks,
          canManageTasks,
          projectMemberRole,
        }) =>
          projectTasks.map((apiTask: ApiTask) => {
            const isAssignedToCurrentUser =
              currentUserId != null &&
              apiTask.assigneeId != null &&
              Number(apiTask.assigneeId) === Number(currentUserId);

            const canEdit = canManageTasks;

            const canUpdateStatus =
              canManageTasks ||
              (projectMemberRole === 'MEMBER' &&
                isAssignedToCurrentUser);

            return {
              ...mapApiTask(apiTask),
              projectId: Number(project.id),
              projectName: project.name,
              projectMembers,
              canEdit,
              canUpdateStatus,
              canDelete: canManageTasks,
            };
          }),
      );

      setProjectMembersById(membersById);
      setProjectPermissions(permissionsById);
      setTasks(workspaceTasks);

      const firstManageableProject = taskGroups.find(
        ({ canManageTasks }) => canManageTasks,
      );

      if (firstManageableProject) {
        setSelectedProjectId(String(firstManageableProject.project.id));
      }
    } catch (error) {
      setPageError(
        error instanceof Error
          ? error.message
          : 'Failed to load tasks. Please try again.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [projects, currentUserId]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  const myTasks = useMemo(() => {
    if (currentUserId == null) return [];

    return tasks.filter(
      (task) =>
        task.assigneeId != null &&
        Number(task.assigneeId) === Number(currentUserId),
    );
  }, [tasks, currentUserId]);

  const viewTasks = useMemo(() => {
    return activeView === 'my' ? myTasks : tasks;
  }, [activeView, myTasks, tasks]);

  const filteredTasks = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    return viewTasks.filter((task) => {
      const matchesSearch =
        task.title.toLowerCase().includes(normalizedSearch) ||
        task.description.toLowerCase().includes(normalizedSearch) ||
        task.projectName.toLowerCase().includes(normalizedSearch);

      const matchesProject =
        projectFilter === 'All' ||
        String(task.projectId) === projectFilter;

      const matchesStatus =
        statusFilter === 'All' || task.status === statusFilter;

      const matchesPriority =
        priorityFilter === 'All' || task.priority === priorityFilter;

      return (
        matchesSearch &&
        matchesProject &&
        matchesStatus &&
        matchesPriority
      );
    });
  }, [
    viewTasks,
    searchTerm,
    projectFilter,
    statusFilter,
    priorityFilter,
  ]);

  const totalCount = viewTasks.length;

  const completedCount = viewTasks.filter(
    (task) => task.status === 'Completed',
  ).length;

  const inProgressCount = viewTasks.filter(
    (task) => task.status === 'In Progress',
  ).length;

  const todoCount = viewTasks.filter(
    (task) => task.status === 'To Do',
  ).length;

  const completionPercentage =
    totalCount > 0
      ? Math.round((completedCount / totalCount) * 100)
      : 0;

  const todoPercentage =
    totalCount > 0
      ? Math.round((todoCount / totalCount) * 100)
      : 0;

  const inProgressPercentage =
    totalCount > 0
      ? Math.round((inProgressCount / totalCount) * 100)
      : 0;

  const getTaskKey = (task: WorkspaceTask) =>
    `${task.projectId}-${task.id}`;

  const canCreateTask = projects.some(
    (project) =>
      projectPermissions[String(project.id)]?.canManageTasks,
  );

  const openCreateModal = () => {
    const manageableProject = projects.find(
      (project) =>
        projectPermissions[String(project.id)]?.canManageTasks,
    );

    if (!manageableProject) return;

    setSelectedProjectId(String(manageableProject.id));
    setSelectedTask(null);
    setModalError('');
    setIsModalOpen(true);
  };

  const openEditModal = (task: WorkspaceTask) => {
    if (!task.canEdit) return;

    setSelectedTask(task);
    setSelectedProjectId(String(task.projectId));
    setModalError('');
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isSaving) return;

    setIsModalOpen(false);
    setSelectedTask(null);
    setModalError('');
  };

  const handleSubmitTask = async (taskData: TaskPayload) => {
    if (!selectedProjectId) {
      setModalError('Please select a project first.');
      return;
    }

    if (
      selectedTask
        ? !selectedTask.canEdit
        : !projectPermissions[selectedProjectId]?.canManageTasks
    ) {
      setModalError('You do not have permission to perform this action.');
      return;
    }

    setIsSaving(true);
    setModalError('');

    try {
      if (selectedTask) {
        await updateTask(
          selectedProjectId,
          selectedTask.id,
          taskData,
        );
      } else {
        await createTask(selectedProjectId, taskData);
      }

      setIsModalOpen(false);
      setSelectedTask(null);

      await loadTasks();
    } catch (error) {
      setModalError(
        error instanceof Error
          ? error.message
          : 'Failed to save the task.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickUpdate = async (
    task: WorkspaceTask,
    changes: Partial<TaskPayload>,
  ) => {
    const changedFields = Object.keys(changes);

    const isStatusOnlyUpdate =
      changedFields.length === 1 &&
      changes.status !== undefined;

    const hasPermission =
      task.canEdit ||
      (task.canUpdateStatus && isStatusOnlyUpdate);

    if (!hasPermission) return;

    const taskKey = getTaskKey(task);

    setUpdatingTaskKey(taskKey);
    setPageError('');

    try {
      const updatedApiTask = await updateTask(
        task.projectId,
        task.id,
        changes,
      );

      const updatedTask = mapApiTask(updatedApiTask);

      setTasks((currentTasks) =>
        currentTasks.map((currentTask) =>
          getTaskKey(currentTask) === taskKey
            ? {
                ...currentTask,
                ...updatedTask,
                projectId: task.projectId,
                projectName: task.projectName,
                projectMembers: task.projectMembers,
                canEdit: task.canEdit,
                canUpdateStatus: task.canUpdateStatus,
                canDelete: task.canDelete,
              }
            : currentTask,
        ),
      );
    } catch (error) {
      setPageError(
        error instanceof Error
          ? error.message
          : 'Failed to update the task.',
      );
    } finally {
      setUpdatingTaskKey(null);
    }
  };

  const handleDeleteTask = async () => {
    if (!taskToDelete || !taskToDelete.canDelete) return;

    setIsDeleting(true);
    setPageError('');

    try {
      await deleteTask(taskToDelete.projectId, taskToDelete.id);

      const deletedTaskKey = getTaskKey(taskToDelete);

      setTasks((currentTasks) =>
        currentTasks.filter(
          (task) => getTaskKey(task) !== deletedTaskKey,
        ),
      );

      setTaskToDelete(null);
    } catch (error) {
      setPageError(
        error instanceof Error
          ? error.message
          : 'Failed to delete the task.',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSummaryCardClick = (filterValue: StatusFilter) => {
    setStatusFilter(filterValue);
    setSearchTerm('');
    setProjectFilter('All');
    setPriorityFilter('All');
  };

  const formatDate = (date: string | null) => {
    if (!date) return 'No due date';

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return 'Invalid date';

    return parsedDate.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const getReadOnlyStatusClass = (status: TaskStatus) => {
    if (status === 'Completed') {
      return 'border-emerald-200 bg-emerald-50 text-emerald-700';
    }

    if (status === 'In Progress') {
      return 'border-amber-200 bg-amber-50 text-amber-700';
    }

    return 'border-slate-200 bg-slate-50 text-slate-600';
  };

  const getReadOnlyPriorityClass = (priority: TaskPriority) => {
    if (priority === 'High') {
      return 'border-rose-200 bg-rose-50 text-rose-700';
    }

    if (priority === 'Medium') {
      return 'border-amber-200 bg-amber-50 text-amber-700';
    }

    return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  };

  const summaryCards = [
    {
      title: 'Total Tasks',
      filterValue: 'All' as StatusFilter,
      count: totalCount,
      description:
        activeView === 'my'
          ? 'Tasks assigned to you'
          : 'Tasks across all projects',
      percentage: completionPercentage,
      metricLabel: 'completed',
      icon: ListTodo,
      iconStyle: 'bg-violet-50 text-violet-600 ring-violet-100',
      barStyle: 'from-violet-400 to-fuchsia-400',
      glow: 'bg-violet-100',
    },
    {
      title: 'To Do',
      filterValue: 'To Do' as StatusFilter,
      count: todoCount,
      description: 'Waiting to be started',
      percentage: todoPercentage,
      metricLabel: 'remaining',
      icon: Clock3,
      iconStyle: 'bg-slate-100 text-slate-600 ring-slate-200',
      barStyle: 'from-slate-400 to-gray-300',
      glow: 'bg-slate-100',
    },
    {
      title: 'In Progress',
      filterValue: 'In Progress' as StatusFilter,
      count: inProgressCount,
      description: 'Currently being worked on',
      percentage: inProgressPercentage,
      metricLabel: 'in progress',
      icon: FolderKanban,
      iconStyle: 'bg-amber-50 text-amber-600 ring-amber-100',
      barStyle: 'from-amber-400 to-orange-400',
      glow: 'bg-amber-100',
    },
    {
      title: 'Completed',
      filterValue: 'Completed' as StatusFilter,
      count: completedCount,
      description: 'Successfully completed',
      percentage: completionPercentage,
      metricLabel: 'completed',
      icon: CheckCircle2,
      iconStyle: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
      barStyle: 'from-emerald-400 to-teal-400',
      glow: 'bg-emerald-100',
    },
  ];

  return (
    <section className="tasks-page space-y-7 pb-8">
      <style>{`
        html[data-theme='dark'] .tasks-page .bg-white {
          background-color: #171d29;
        }

        html[data-theme='dark'] .tasks-page .bg-slate-50 {
          background-color: #202938;
        }

        html[data-theme='dark'] .tasks-page .bg-slate-100 {
          background-color: #293445;
        }

        html[data-theme='dark'] .tasks-page .text-slate-900 {
          color: #f1f5f9;
        }

        html[data-theme='dark'] .tasks-page .text-slate-700 {
          color: #dbe4ef;
        }

        html[data-theme='dark'] .tasks-page .text-slate-600 {
          color: #bdc8d6;
        }

        html[data-theme='dark'] .tasks-page .text-slate-500 {
          color: #94a3b8;
        }

        html[data-theme='dark'] .tasks-page .border-slate-200 {
          border-color: #374456;
        }

        html[data-theme='dark'] .tasks-page .border-slate-100 {
          border-color: #303b4b;
        }

        html[data-theme='dark'] .tasks-page .divide-slate-100 > :not([hidden]) ~ :not([hidden]) {
          border-color: #303b4b;
        }

        html[data-theme='dark'] .tasks-page .hover\\:bg-slate-50\\/80:hover {
          background-color: #202938;
        }

        html[data-theme='dark'] .tasks-page .hover\\:bg-slate-100:hover {
          background-color: #293445;
        }

        html[data-theme='dark'] .tasks-page input {
          background-color: #171d29;
          color: #f1f5f9;
          border-color: #374456;
        }

        html[data-theme='dark'] .tasks-page input::placeholder {
          color: #8290a3;
        }

        html[data-theme='dark'] .tasks-page-menu {
          background-color: #171d29;
          border-color: #374456;
          color: #e2e8f0;
        }

        html[data-theme='dark'] .tasks-page-menu .text-slate-600 {
          color: #bdc8d6;
        }

        html[data-theme='dark'] .tasks-page-menu .hover\\:bg-slate-100:hover {
          background-color: #293445;
        }

        html[data-theme='dark'] .tasks-page-menu .hover\\:text-slate-900:hover {
          color: #f1f5f9;
        }

        html[data-theme='dark'] .tasks-page-menu .bg-emerald-50 {
          background-color: #12372d;
        }
      `}</style>

      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Tasks
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Manage tasks, deadlines, and priorities across your projects.
          </p>
        </div>

        {canCreateTask && (
          <button
            type="button"
            onClick={openCreateModal}
            disabled={projects.length === 0}
            className="group inline-flex items-center justify-center gap-2 rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-violet-600 hover:shadow-xl hover:shadow-violet-500/30 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus
              size={18}
              className="transition-transform duration-200 group-hover:rotate-90"
            />
            Create Task
          </button>
        )}
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((stat) => {
          const Icon = stat.icon;
          const isActive = statusFilter === stat.filterValue;

          return (
            <button
              key={stat.title}
              type="button"
              aria-label={`Show ${stat.title.toLowerCase()}`}
              aria-pressed={isActive}
              title={`Show ${stat.title.toLowerCase()}`}
              onClick={() => handleSummaryCardClick(stat.filterValue)}
              className={`group relative isolate w-full cursor-pointer overflow-hidden rounded-2xl border bg-white p-5 text-left shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 ${
                isActive
                  ? 'border-violet-300 ring-2 ring-violet-100 shadow-md shadow-violet-100/70'
                  : 'border-slate-200 shadow-slate-200/70 hover:border-slate-300 hover:shadow-slate-200/80'
              }`}
            >
              <div
                className={`pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full blur-3xl transition-opacity duration-300 group-hover:opacity-100 ${stat.glow}`}
              />

              <div className="relative">
                <div className="flex items-center gap-3">
                  <div
                    className={`rounded-xl p-2.5 ring-1 transition-transform duration-300 group-hover:scale-110 ${stat.iconStyle}`}
                  >
                    <Icon size={19} />
                  </div>

                  <p className="text-sm font-semibold tracking-wide text-slate-600">
                    {stat.title}
                  </p>
                </div>

                <div className="mt-6 flex items-end justify-between">
                  <p className="text-4xl font-bold tracking-tight text-slate-900">
                    {stat.count}
                  </p>

                  <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600">
                    {stat.percentage}%
                  </span>
                </div>

                <p className="mt-1.5 text-xs text-slate-500">
                  {stat.description}
                </p>

                <div className="mt-5 h-2 overflow-hidden rounded-full bg-slate-100 ring-1 ring-slate-100">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r transition-all duration-700 ease-out ${stat.barStyle}`}
                    style={{ width: `${stat.percentage}%` }}
                  />
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <p className="text-[11px] font-medium text-slate-500">
                    {stat.percentage}% {stat.metricLabel}
                  </p>

                  <span
                    className={`text-[11px] font-semibold transition-colors ${
                      isActive
                        ? 'text-violet-600'
                        : 'text-slate-400 group-hover:text-violet-600'
                    }`}
                  >
                    {isActive ? 'Selected' : 'View tasks'}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* My Tasks / All Tasks tabs */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-fit rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setActiveView('my')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-all duration-200 ${
              activeView === 'my'
                ? 'bg-violet-500 text-white shadow-md shadow-violet-500/20'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <ListTodo size={16} />
            My Tasks
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                activeView === 'my'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {myTasks.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('all')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-all duration-200 ${
              activeView === 'all'
                ? 'bg-violet-500 text-white shadow-md shadow-violet-500/20'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FolderKanban size={16} />
            All Tasks
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                activeView === 'all'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {tasks.length}
            </span>
          </button>
        </div>

        <p className="text-xs text-slate-500">
          {activeView === 'my'
            ? 'Showing tasks assigned to you'
            : 'Showing tasks across your accessible projects'}
        </p>
      </div>

      {/* Search and filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-200/50 transition-colors duration-200 hover:border-slate-300">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="group relative">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 transition-colors group-focus-within:text-emerald-600"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search tasks..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-700 outline-none transition-all duration-200 placeholder:text-slate-400 hover:border-slate-300 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          <ProjectFilterSelect
            value={projectFilter}
            projects={projects}
            onChange={setProjectFilter}
          />

          <TaskFilterSelect
            value={statusFilter}
            options={statusFilterOptions}
            label="Filter by status"
            onChange={(value) => setStatusFilter(value as StatusFilter)}
          />

          <TaskFilterSelect
            value={priorityFilter}
            options={priorityFilterOptions}
            label="Filter by priority"
            onChange={(value) => setPriorityFilter(value as PriorityFilter)}
          />
        </div>
      </div>

      {/* Task list */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-200/50 transition-colors duration-200 hover:border-slate-300">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="font-semibold text-slate-900">
              {activeView === 'my' ? 'My Tasks' : 'All Tasks'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {filteredTasks.length} of {viewTasks.length} tasks
            </p>
          </div>
        </div>

        {pageError && (
          <div className="m-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <span>{pageError}</span>
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
            <LoaderCircle size={18} className="animate-spin" />
            Loading tasks...
          </div>
        ) : projects.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <FolderKanban
              size={32}
              className="mx-auto mb-3 text-slate-400"
            />
            <p className="font-medium text-slate-700">
              No projects available
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Create a project before adding tasks.
            </p>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <ListTodo
              size={32}
              className="mx-auto mb-3 text-slate-400"
            />
            <p className="font-medium text-slate-700">
              {activeView === 'my'
                ? 'No tasks assigned to you'
                : 'No tasks found'}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {activeView === 'my'
                ? 'Tasks assigned to your account will appear here.'
                : 'Try changing your search or filters.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredTasks.map((task) => {
              const taskKey = getTaskKey(task);
              const isUpdating = updatingTaskKey === taskKey;

              return (
                <div
                  key={taskKey}
                  className="group flex flex-col gap-4 border-l-2 border-l-transparent px-5 py-4 transition-all duration-200 hover:border-l-emerald-500 hover:bg-slate-50/80 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="font-medium text-slate-900 transition-colors group-hover:text-emerald-700">
                        {task.title}
                      </h3>

                      {task.canUpdateStatus ? (
                        <QuickSelect
                          type="status"
                          label={`Change status of ${task.title}`}
                          value={task.status}
                          options={statusOptions}
                          disabled={isUpdating}
                          onChange={(value) =>
                            void handleQuickUpdate(task, {
                              status: value as TaskStatus,
                            })
                          }
                        />
                      ) : (
                        <span
                          className={`inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-medium ${getReadOnlyStatusClass(task.status)}`}
                        >
                          {task.status}
                        </span>
                      )}
                    </div>

                    {task.description && (
                      <p className="mt-1 line-clamp-1 text-sm text-slate-500 transition-colors group-hover:text-slate-600">
                        {task.description}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5 transition-colors hover:text-emerald-700">
                        <FolderKanban size={14} />
                        {task.projectName}
                      </span>

                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays size={14} />
                        {formatDate(task.dueDate)}
                      </span>

                      {task.assignee && (
                        <span>
                          Assigned to: {task.assignee}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 lg:justify-end">
                    {task.canEdit ? (
                      <QuickSelect
                        type="priority"
                        label={`Change priority of ${task.title}`}
                        value={task.priority}
                        options={priorityOptions}
                        disabled={isUpdating}
                        onChange={(value) =>
                          void handleQuickUpdate(task, {
                            priority: value as TaskPriority,
                          })
                        }
                      />
                    ) : (
                      <span
                        className={`inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-medium ${getReadOnlyPriorityClass(task.priority)}`}
                      >
                        <Flag size={12} className="mr-1.5" />
                        {task.priority}
                      </span>
                    )}

                    <div className="flex items-center gap-2">
                      {task.canEdit && (
                        <button
                          type="button"
                          onClick={() => openEditModal(task)}
                          title="Edit task"
                          aria-label={`Edit ${task.title}`}
                          className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 hover:shadow-md active:translate-y-0"
                        >
                          <Pencil size={16} />
                        </button>
                      )}

                      {task.canDelete && (
                        <button
                          type="button"
                          onClick={() => setTaskToDelete(task)}
                          title="Delete task"
                          aria-label={`Delete ${task.title}`}
                          className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition-all duration-200 hover:-translate-y-0.5 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 hover:shadow-md active:translate-y-0"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create/edit task modal */}
      <TaskModal
        isOpen={isModalOpen}
        task={selectedTask}
        members={projectMembersById[selectedProjectId] ?? []}
        isSaving={isSaving}
        error={modalError}
        onClose={closeModal}
        onSubmit={handleSubmitTask}
      />

      {/* Delete confirmation dialog */}
      {taskToDelete && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-task-title"
            className="w-full max-w-md rounded-2xl border border-white/10 bg-[#171725] p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-rose-500/10 p-3">
                  <Trash2 size={21} className="text-rose-400" />
                </div>

                <div>
                  <h2
                    id="delete-task-title"
                    className="text-lg font-semibold text-gray-100"
                  >
                    Delete task?
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    This action cannot be undone.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setTaskToDelete(null)}
                disabled={isDeleting}
                aria-label="Close confirmation"
                className="rounded-lg p-1.5 text-gray-400 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
              >
                <X size={19} />
              </button>
            </div>

            <p className="mt-5 text-sm text-gray-400">
              Are you sure you want to delete this task?
            </p>

            <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.04] p-3">
              <p className="font-medium text-gray-100">
                {taskToDelete.title}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {taskToDelete.projectName}
              </p>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setTaskToDelete(null)}
                disabled={isDeleting}
                className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-gray-300 transition hover:bg-white/5 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => void handleDeleteTask()}
                disabled={isDeleting}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-rose-600 hover:shadow-lg hover:shadow-rose-500/20 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isDeleting && (
                  <LoaderCircle size={16} className="animate-spin" />
                )}
                {isDeleting ? 'Deleting...' : 'Delete Task'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default TasksPage;
