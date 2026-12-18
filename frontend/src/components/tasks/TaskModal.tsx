
import { useEffect, useState, type FormEvent } from 'react';
import { LoaderCircle, X } from 'lucide-react';

import type { Task } from '../../types/task';
import type {
  TaskPayload,
  TaskPriority,
  TaskStatus,
} from '../../Api/taskApi';

interface TaskModalMember {
  userId: number;
  name: string;
}

interface TaskModalProps {
  isOpen: boolean;
  task: Task | null;
  members: TaskModalMember[];
  isSaving: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (taskData: TaskPayload) => void;
}

interface TaskFormData {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string;
  dueDate: string;
}

const initialFormData: TaskFormData = {
  title: '',
  description: '',
  status: 'To Do',
  priority: 'Medium',
  assigneeId: '',
  dueDate: '',
};

function TaskModal({
  isOpen,
  task,
  members,
  isSaving,
  error,
  onClose,
  onSubmit,
}: TaskModalProps) {
  const [formData, setFormData] =
    useState<TaskFormData>(initialFormData);

  // Populate the form whenever a task is opened for editing.
  useEffect(() => {
    if (!isOpen) return;

    if (!task) {
      setFormData(initialFormData);
      return;
    }

    const existingAssigneeId =
      task.assigneeId !== null &&
      task.assigneeId !== undefined
        ? String(task.assigneeId)
        : '';

    setFormData({
      title: task.title ?? '',
      description: task.description ?? '',
      status: task.status,
      priority: task.priority,
      assigneeId: existingAssigneeId,
      dueDate: task.dueDate ?? '',
    });
  }, [isOpen, task]);

  // Synchronize the selected assignee when member data becomes available.
  useEffect(() => {
    if (!isOpen || !task) return;

    const currentAssigneeId =
      task.assigneeId !== null &&
      task.assigneeId !== undefined
        ? String(task.assigneeId)
        : '';

    if (!currentAssigneeId) return;

    const matchingMember = members.find(
      (member) =>
        String(member.userId) === currentAssigneeId,
    );

    if (matchingMember) {
      setFormData((current) => ({
        ...current,
        assigneeId: currentAssigneeId,
      }));
    }
  }, [isOpen, task, members]);

  // Handle changes to individual form fields.
  const handleChange = (
    field: keyof TaskFormData,
    value: string,
  ) => {
    setFormData((current) => ({
      ...current,
      [field]: value,
    }));
  };

  // Submit the task information to the parent component.
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedTitle = formData.title.trim();

    if (!trimmedTitle || isSaving) return;

    const taskData: TaskPayload = {
      title: trimmedTitle,
      description: formData.description.trim(),
      status: formData.status,
      priority: formData.priority,
      assigneeId: formData.assigneeId
        ? Number(formData.assigneeId)
        : null,
      dueDate: formData.dueDate || null,
    };

    onSubmit(taskData);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-title"
        className="my-auto w-full max-w-xl rounded-2xl border border-gray-700 bg-gray-900 p-5 shadow-2xl shadow-black/50 sm:p-7"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Modal heading */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-emerald-400">
              Task management
            </p>

            <h2
              id="task-modal-title"
              className="mt-1 text-xl font-extrabold text-gray-100"
            >
              {task ? 'Edit Task' : 'Create New Task'}
            </h2>

            <p className="mt-1 text-sm text-gray-400">
              {task
                ? 'Update the task details below.'
                : 'Add a new task to this project.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close task modal"
            className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-800 hover:text-white disabled:opacity-50"
          >
            <X size={19} />
          </button>
        </div>

        {/* Task form */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {/* Task title */}
          <div>
            <label
              htmlFor="task-title"
              className="mb-2 block text-sm font-semibold text-gray-300"
            >
              Task title <span className="text-red-400">*</span>
            </label>

            <input
              id="task-title"
              type="text"
              required
              maxLength={150}
              value={formData.title}
              onChange={(event) =>
                handleChange('title', event.target.value)
              }
              placeholder="e.g. Create Login API"
              className="w-full rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 text-sm text-gray-100 outline-none transition-colors placeholder:text-gray-600 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          {/* Description */}
          <div>
            <label
              htmlFor="task-description"
              className="mb-2 block text-sm font-semibold text-gray-300"
            >
              Description
            </label>

            <textarea
              id="task-description"
              rows={3}
              value={formData.description}
              onChange={(event) =>
                handleChange('description', event.target.value)
              }
              placeholder="Describe what needs to be completed..."
              className="w-full resize-y rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 text-sm text-gray-100 outline-none transition-colors placeholder:text-gray-600 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          {/* Status and priority */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-status"
                className="mb-2 block text-sm font-semibold text-gray-300"
              >
                Status
              </label>

              <select
                id="task-status"
                value={formData.status}
                onChange={(event) =>
                  handleChange('status', event.target.value)
                }
                className="w-full rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 text-sm text-gray-100 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              >
                <option value="To Do">To Do</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="task-priority"
                className="mb-2 block text-sm font-semibold text-gray-300"
              >
                Priority
              </label>

              <select
                id="task-priority"
                value={formData.priority}
                onChange={(event) =>
                  handleChange('priority', event.target.value)
                }
                className="w-full rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 text-sm text-gray-100 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>
          </div>

          {/* Assignee and due date */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-assignee"
                className="mb-2 block text-sm font-semibold text-gray-300"
              >
                Assign to
              </label>

              <select
                id="task-assignee"
                value={formData.assigneeId}
                onChange={(event) =>
                  handleChange('assigneeId', event.target.value)
                }
                className="w-full rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 text-sm text-gray-100 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              >
                <option value="">Unassigned</option>

                {members.map((member) => (
                  <option
                    key={member.userId}
                    value={String(member.userId)}
                  >
                    {member.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="task-due-date"
                className="mb-2 block text-sm font-semibold text-gray-300"
              >
                Due date
              </label>

              <input
                id="task-due-date"
                type="date"
                value={formData.dueDate}
                onChange={(event) =>
                  handleChange('dueDate', event.target.value)
                }
                onClick={(event) => event.currentTarget.showPicker()}
                className="w-full cursor-pointer rounded-xl border border-gray-700 bg-gray-950 px-3 py-3 text-sm text-gray-100 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          {/* Error message */}
          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300"
            >
              {error}
            </p>
          )}

          {/* Form actions */}
          <div className="flex flex-col-reverse gap-3 border-t border-gray-800 pt-5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-gray-700 px-5 py-2.5 text-sm font-bold text-gray-300 transition-colors hover:bg-gray-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-gray-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving ? (
                <>
                  <LoaderCircle size={17} className="animate-spin" />
                  Saving...
                </>
              ) : (
                task ? 'Save Changes' : 'Create Task'
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default TaskModal;
