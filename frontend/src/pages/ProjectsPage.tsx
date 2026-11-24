
import { useState } from 'react'
import { NavLink, useOutletContext } from 'react-router-dom'
import {
  ArrowRight,
  CalendarDays,
  FolderKanban,
  Users,
  Trash2,
  X,
  AlertTriangle,
  LoaderCircle,
} from 'lucide-react'
import type { Project } from '../types/project'
import { deleteProject } from '../Api/projectsApi'
import type { ApiWorkspace } from '../Api/workspacesApi'

interface ProjectsContext {
  projects: Project[]
  setProjects: React.Dispatch<React.SetStateAction<Project[]>>
  workspaces: ApiWorkspace[]
}

function ProjectsPage() {
  const { projects, setProjects, workspaces } =
    useOutletContext<ProjectsContext>()

  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const formatDate = (date: string) => {
    if (!date) return 'Not set'

    return new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  const canDeleteProject = (project: Project) => {
    if (project.workspaceId === null) return false

    const projectWorkspace = workspaces.find(
      (workspace) => workspace.id === project.workspaceId,
    )

    return projectWorkspace?.role === 'ADMIN'
  }

  const openDeleteConfirmation = (project: Project) => {
    if (!canDeleteProject(project)) return

    setDeleteError('')
    setProjectToDelete(project)
  }

  const closeDeleteConfirmation = () => {
    if (isDeleting) return

    setProjectToDelete(null)
    setDeleteError('')
  }

  const handleDeleteProject = async () => {
    if (
      !projectToDelete ||
      isDeleting ||
      !canDeleteProject(projectToDelete)
    ) {
      return
    }

    setIsDeleting(true)
    setDeleteError('')

    try {
      await deleteProject(String(projectToDelete.id))

      setProjects((currentProjects) =>
        currentProjects.filter(
          (project) => project.id !== projectToDelete.id,
        ),
      )

      setProjectToDelete(null)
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

  return (
    <section className="space-y-7 text-gray-100">
      <div>
        <div className="flex items-center gap-2 text-sm font-semibold text-emerald-400">
          <FolderKanban size={17} />
          Workspace
        </div>

        <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
          Projects
        </h1>

        <p className="mt-2 text-gray-400">
          Create, organize, and track your workspace projects.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-800 bg-gray-900 p-4 sm:p-5">
        <div>
          <p className="text-sm text-gray-400">Total projects</p>
          <p className="mt-1 text-3xl font-extrabold">{projects.length}</p>
        </div>

        <p className="text-sm text-gray-400">
          Select a project to view its details.
        </p>
      </div>

      {projects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-700 bg-gray-900/50 px-5 py-12 text-center">
          <FolderKanban className="mx-auto text-gray-500" size={36} />

          <h2 className="mt-4 text-lg font-bold">No projects yet</h2>

          <p className="mt-2 text-sm text-gray-400">
            Create your first project using the New Project button.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {projects.map((project) => (
            <article
              key={project.id}
              className="group overflow-hidden rounded-2xl border border-gray-800 bg-gray-900 transition-all duration-200 hover:-translate-y-1 hover:border-emerald-500/30 hover:shadow-xl hover:shadow-black/20"
            >
              <div className={`h-1 ${project.color}`} />

              <div className="p-5">
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gray-800 text-lg font-extrabold ${project.textColor}`}
                  >
                    {project.initial}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h2 className="break-words font-bold text-gray-100 group-hover:text-emerald-300">
                      {project.name}
                    </h2>

                    <p className="mt-1 break-words text-sm leading-5 text-gray-400">
                      {project.description}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${project.statusStyle} ${project.textColor}`}
                  >
                    {project.status}
                  </span>

                  <span className="rounded-full border border-gray-700 bg-gray-800 px-3 py-1 text-xs font-semibold text-gray-300">
                    {project.priority} priority
                  </span>

                  <span className="rounded-full border border-gray-700 bg-gray-800 px-3 py-1 text-xs font-semibold text-gray-300">
                    {project.visibility}
                  </span>
                </div>

                <div className="mt-5 space-y-3 border-t border-gray-800 pt-4 text-sm">
                  <div className="flex items-center gap-2 text-gray-400">
                    <CalendarDays size={16} className="shrink-0" />
                    <span>Deadline: {formatDate(project.dueDate)}</span>
                  </div>

                  <div className="flex items-center gap-2 text-gray-400">
                    <Users size={16} className="shrink-0" />
                    <span>{project.members.length} team member(s)</span>
                  </div>
                </div>

                <div className="mt-5">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-medium text-gray-400">Progress</span>
                    <span className="font-bold text-gray-200">
                      {project.progress}%
                    </span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-gray-800">
                    <div
                      className={`h-full rounded-full ${project.color}`}
                      style={{ width: `${project.progress}%` }}
                    />
                  </div>
                </div>

                <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                  <NavLink
                    to={`/projects/${project.id}`}
                    className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-gray-700 px-4 py-2 text-sm font-bold text-gray-200 transition-colors hover:border-emerald-500/40 hover:bg-emerald-500/10 hover:text-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  >
                    View project details
                    <ArrowRight size={16} />
                  </NavLink>

                  {canDeleteProject(project) && (
                    <button
                      type="button"
                      onClick={() => openDeleteConfirmation(project)}
                      aria-label={`Delete ${project.name}`}
                      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-red-500/30 px-4 py-2 text-sm font-bold text-red-400 transition-colors hover:border-red-500/60 hover:bg-red-500/10 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                    >
                      <Trash2 size={16} />
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {projectToDelete && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
          onClick={closeDeleteConfirmation}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-project-title"
            aria-describedby="delete-project-description"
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
              id="delete-project-title"
              className="mt-5 text-xl font-extrabold text-gray-100"
            >
              Delete Project?
            </h2>

            <p
              id="delete-project-description"
              className="mt-3 text-sm leading-6 text-gray-400"
            >
              Are you sure you want to delete{' '}
              <span className="font-bold text-gray-200">
                "{projectToDelete.name}"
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
                    <LoaderCircle size={17} className="animate-spin" />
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

export default ProjectsPage
