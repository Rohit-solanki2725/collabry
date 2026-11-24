
import {
  useEffect,
  useState,
  type FormEvent,
} from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  FolderKanban,
  CalendarDays,
  UserRound,
  Shield,
} from 'lucide-react';

import type { Project } from '../../types/project';
import { createProject } from '../../Api/projectsApi';
import {
  getWorkspaceMembers,
  type WorkspaceMember,
} from '../../Api/workspacesApi';

interface NewProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProjectCreated: (project: Project) => void;
  selectedWorkspaceId: number | null;
}

function NewProjectModal({
  isOpen,
  onClose,
  onProjectCreated,
  selectedWorkspaceId,
}: NewProjectModalProps) {
  const navigate = useNavigate();

  const [projectName, setProjectName] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [startDate, setStartDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<'Low' | 'Medium' | 'High'>(
    'Medium',
  );

  const [selectedMemberIds, setSelectedMemberIds] = useState<number[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState<number | null>(null);

  const [workspaceMembers, setWorkspaceMembers] = useState<WorkspaceMember[]>([]);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);

  const [visibility, setVisibility] = useState<'Private' | 'Workspace'>(
    'Workspace',
  );

  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const eligibleMembers = workspaceMembers.filter(
    (member) => member.role === 'ADMIN' || member.role === 'MEMBER',
  );

  useEffect(() => {
    if (!isOpen) return;

    let isActive = true;

    const loadMembers = async () => {
      if (!selectedWorkspaceId) {
        setWorkspaceMembers([]);
        setSelectedMemberIds([]);
        setSelectedLeadId(null);
        setFormError('Please select a workspace before creating a project.');
        return;
      }

      setIsLoadingMembers(true);
      setFormError('');
      setWorkspaceMembers([]);
      setSelectedMemberIds([]);
      setSelectedLeadId(null);

      try {
        const response = await getWorkspaceMembers(selectedWorkspaceId);

        if (isActive) {
          setWorkspaceMembers(response.members);
        }
      } catch (error) {
        if (isActive) {
          setFormError(
            error instanceof Error
              ? error.message
              : 'Unable to load workspace members.',
          );
        }
      } finally {
        if (isActive) {
          setIsLoadingMembers(false);
        }
      }
    };

    void loadMembers();

    return () => {
      isActive = false;
    };
  }, [isOpen, selectedWorkspaceId]);

  useEffect(() => {
    if (!isOpen) return;

    const previousBodyOverflow = document.body.style.overflow;
    const previousDocumentOverflow =
      document.documentElement.style.overflow;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow =
        previousDocumentOverflow;
    };
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const resetForm = () => {
    setProjectName('');
    setProjectDescription('');
    setStartDate(new Date().toISOString().slice(0, 10));
    setDueDate('');
    setPriority('Medium');
    setSelectedMemberIds([]);
    setSelectedLeadId(null);
    setVisibility('Workspace');
    setFormError('');
  };

  const closeForm = () => {
    if (isSubmitting) return;

    setFormError('');
    onClose();
  };

  const toggleMember = (userId: number) => {
    setSelectedMemberIds((currentIds) =>
      currentIds.includes(userId)
        ? currentIds.filter((id) => id !== userId)
        : [...currentIds, userId],
    );
  };

  const handleCreateProject = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    const name = projectName.trim();
    const description = projectDescription.trim();

    if (!selectedWorkspaceId) {
      setFormError('Please select a workspace.');
      return;
    }

    if (!name || !description) {
      setFormError('Please enter a project name and description.');
      return;
    }

    if (dueDate && dueDate < startDate) {
      setFormError(
        'The deadline cannot be earlier than the start date.',
      );
      return;
    }

    if (selectedMemberIds.length === 0 && selectedLeadId === null) {
      setFormError(
        'Select at least one project member or a Project Lead.',
      );
      return;
    }

    setFormError('');
    setIsSubmitting(true);

    try {
      const savedProject = await createProject({
        name,
        description,
        workspaceId: selectedWorkspaceId,
        leadId: selectedLeadId,
        memberIds: selectedMemberIds,
        startDate,
        dueDate: dueDate || null,
        priority,
        visibility,
        status: 'In Progress',
      });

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
      };

      const styles =
        priorityStyles[savedProject.priority] ??
        priorityStyles.Medium;

      const projectMemberNames =
        savedProject.projectMembers?.map(
          (projectMember) => projectMember.user.name,
        ) ?? savedProject.members ?? [];

      const newProject: Project = {
        id: String(savedProject.id),
        name: savedProject.name,
        description: savedProject.description ?? '',
        workspaceId: savedProject.workspaceId,
        startDate: savedProject.startDate ?? '',
        dueDate: savedProject.dueDate ?? '',
        priority: savedProject.priority,
        members: projectMemberNames,
        visibility: savedProject.visibility,
        progress: 0,
        status: savedProject.status,
        color: styles.color,
        textColor: styles.textColor,
        statusStyle: styles.statusStyle,
        initial: savedProject.name.charAt(0).toUpperCase(),
        tasks: '0 / 0 tasks',
      };

      onProjectCreated(newProject);

      resetForm();
      onClose();

      navigate(`/projects/${savedProject.id}`);
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Unable to create the project. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] overflow-y-auto overscroll-contain bg-black/70 p-4 backdrop-blur-sm"
      onClick={closeForm}
    >
      <div className="flex min-h-full items-start justify-center sm:items-center">
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-project-title"
          className="my-0 max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-2xl border border-gray-700 bg-gray-900 p-5 shadow-2xl shadow-black/50 sm:my-4 sm:p-7"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <h2
                id="new-project-title"
                className="text-xl font-extrabold text-gray-100 sm:text-2xl"
              >
                Create a New Project
              </h2>

              <p className="mt-2 text-sm leading-6 text-gray-400">
                Set up your project and choose the people who will work
                on it.
              </p>
            </div>

            <button
              type="button"
              onClick={closeForm}
              disabled={isSubmitting}
              aria-label="Close new project form"
              className="shrink-0 rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <X size={20} />
            </button>
          </div>

          <form onSubmit={handleCreateProject} className="space-y-5">
            <div>
              <label
                htmlFor="projectName"
                className="mb-2 block text-sm font-semibold text-gray-300"
              >
                Project name
              </label>

              <input
                id="projectName"
                type="text"
                value={projectName}
                onChange={(event) =>
                  setProjectName(event.target.value)
                }
                placeholder="e.g. E-commerce Website"
                required
                maxLength={80}
                autoFocus
                className="w-full rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 text-sm text-gray-100 outline-none transition-colors placeholder:text-gray-500 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="projectDescription"
                className="mb-2 block text-sm font-semibold text-gray-300"
              >
                Description
              </label>

              <textarea
                id="projectDescription"
                value={projectDescription}
                onChange={(event) =>
                  setProjectDescription(event.target.value)
                }
                placeholder="What will your team work on?"
                required
                maxLength={300}
                rows={3}
                className="w-full resize-y rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 text-sm text-gray-100 outline-none transition-colors placeholder:text-gray-500 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="startDate"
                  className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-300"
                >
                  <CalendarDays size={15} />
                  Start date
                </label>

                <input
                  id="startDate"
                  name="startDate"
                  type="date"
                  value={startDate}
                  onClick={(event) => {
                    event.currentTarget.showPicker();
                  }}
                  onChange={(event) => {
                    const newStartDate = event.target.value;
                    setStartDate(newStartDate);

                    if (dueDate && dueDate < newStartDate) {
                      setDueDate('');
                    }

                    setFormError('');
                  }}
                  required
                  className="w-full cursor-pointer rounded-xl border border-gray-700 bg-gray-950 px-3 py-3 text-sm text-gray-100 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="dueDate"
                  className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-300"
                >
                  <CalendarDays size={15} />
                  Deadline
                </label>

                <input
                  id="dueDate"
                  name="dueDate"
                  type="date"
                  min={startDate}
                  value={dueDate}
                  onClick={(event) => {
                    event.currentTarget.showPicker();
                  }}
                  onChange={(event) => {
                    setDueDate(event.target.value);
                    setFormError('');
                  }}
                  className="w-full cursor-pointer rounded-xl border border-gray-700 bg-gray-950 px-3 py-3 text-sm text-gray-100 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="priority"
                  className="mb-2 block text-sm font-semibold text-gray-300"
                >
                  Priority
                </label>

                <select
                  id="priority"
                  value={priority}
                  onChange={(event) =>
                    setPriority(
                      event.target.value as 'Low' | 'Medium' | 'High',
                    )
                  }
                  className="w-full rounded-xl border border-gray-700 bg-gray-950 px-3 py-3 text-sm text-gray-100 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="visibility"
                  className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-300"
                >
                  <Shield size={15} />
                  Visibility
                </label>

                <select
                  id="visibility"
                  value={visibility}
                  onChange={(event) =>
                    setVisibility(
                      event.target.value as 'Private' | 'Workspace',
                    )
                  }
                  className="w-full rounded-xl border border-gray-700 bg-gray-950 px-3 py-3 text-sm text-gray-100 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="Workspace">Entire workspace</option>
                  <option value="Private">Private</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="projectLead"
                className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-300"
              >
                <UserRound size={16} />
                Project Lead
              </label>

              <select
                id="projectLead"
                value={selectedLeadId ?? ''}
                onChange={(event) =>
                  setSelectedLeadId(
                    event.target.value
                      ? Number(event.target.value)
                      : null,
                  )
                }
                disabled={isLoadingMembers || eligibleMembers.length === 0}
                className="w-full rounded-xl border border-gray-700 bg-gray-950 px-3 py-3 text-sm text-gray-100 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <option value="">No Project Lead</option>

                {eligibleMembers.map((member) => (
                  <option key={member.userId} value={member.userId}>
                    {member.name} ({member.role})
                  </option>
                ))}
              </select>

              <p className="mt-2 text-xs text-gray-500">
                Only workspace admins and members can be selected as Project Lead.
              </p>
            </div>

            <fieldset>
              <legend className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-300">
                <UserRound size={16} />
                Project Members
              </legend>

              <p className="mb-3 text-xs text-gray-500">
                Choose the workspace members who will work on this project.
                The selected Project Lead will also be included automatically.
              </p>

              {isLoadingMembers ? (
                <p className="rounded-xl border border-gray-700 bg-gray-950 p-4 text-sm text-gray-400">
                  Loading workspace members...
                </p>
              ) : eligibleMembers.length === 0 ? (
                <p className="rounded-xl border border-gray-700 bg-gray-950 p-4 text-sm text-gray-400">
                  No eligible workspace members are available.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {eligibleMembers.map((member) => (
                    <label
                      key={member.userId}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition-colors ${
                        selectedMemberIds.includes(member.userId)
                          ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200'
                          : 'border-gray-700 bg-gray-950 text-gray-300 hover:border-gray-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedMemberIds.includes(member.userId)}
                        onChange={() => toggleMember(member.userId)}
                        className="h-4 w-4 accent-emerald-500"
                      />

                      <span>
                        {member.name}
                        <span className="ml-2 text-xs text-gray-500">
                          {member.role}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </fieldset>

            {formError && (
              <p
                role="alert"
                className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300"
              >
                {formError}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-3 border-t border-gray-800 pt-5">
              <button
                type="button"
                onClick={closeForm}
                disabled={isSubmitting}
                className="rounded-xl border border-gray-700 px-4 py-2.5 text-sm font-bold text-gray-300 transition-colors hover:bg-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={
                  isSubmitting ||
                  isLoadingMembers ||
                  !selectedWorkspaceId
                }
                className="button-primary inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <FolderKanban size={17} />
                {isSubmitting ? 'Creating project...' : 'Create Project'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}

export default NewProjectModal;
