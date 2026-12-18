
import {
  useEffect,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react'
import { NavLink, useOutletContext } from 'react-router-dom'
import {
  FolderKanban,
  CheckCircle2,
  Clock3,
  Users,
  ArrowUpRight,
  ArrowRight,
  Activity,
  X,
  Trash2,
  AlertTriangle,
  LoaderCircle,
} from 'lucide-react'
import type { Project } from '../types/project'
import { deleteProject } from '../Api/projectsApi'
import { getTasks, type ApiTask } from '../Api/taskApi'

interface DashboardContext {
  projects: Project[]
  setProjects: Dispatch<SetStateAction<Project[]>>
}

interface ProjectTaskStats {
  totalTasks: number
  completedTasks: number
  progress: number
}

interface DashboardTaskStats {
  completedTasks: number
  pendingTasks: number
  projects: Record<string, ProjectTaskStats>
}

const initialTaskStats: DashboardTaskStats = {
  completedTasks: 0,
  pendingTasks: 0,
  projects: {},
}

// Handles members returned as strings, numbers, or objects.
function getMemberIdentifier(member: unknown): string | null {
  if (typeof member === 'string' || typeof member === 'number') {
    const value = String(member).trim()
    return value.length > 0 ? value : null
  }

  if (member && typeof member === 'object') {
    const memberData = member as Record<string, unknown>

    const identifier =
      memberData.userId ??
      memberData.id ??
      memberData.email ??
      memberData.name

    if (
      typeof identifier === 'string' ||
      typeof identifier === 'number'
    ) {
      const value = String(identifier).trim()
      return value.length > 0 ? value : null
    }
  }

  return null
}

function DashboardPage() {
  const { projects, setProjects } =
    useOutletContext<DashboardContext>()

  const [taskStats, setTaskStats] =
    useState<DashboardTaskStats>(initialTaskStats)
  const [isStatsLoading, setIsStatsLoading] = useState(true)
  const [statsError, setStatsError] = useState('')

  const [projectToDelete, setProjectToDelete] =
    useState<Project | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  useEffect(() => {
    let isMounted = true

    const fetchDashboardStats = async () => {
      setIsStatsLoading(true)
      setStatsError('')

      if (projects.length === 0) {
        setTaskStats(initialTaskStats)
        setIsStatsLoading(false)
        return
      }

      try {
        const projectTasks = await Promise.all(
          projects.map(async (project) => {
            const tasks = await getTasks(project.id)

            return {
              projectId: project.id,
              tasks,
            }
          }),
        )

        if (!isMounted) return

        let completedTasks = 0
        let pendingTasks = 0

        const projectStats: Record<string, ProjectTaskStats> = {}

        projectTasks.forEach(({ projectId, tasks }) => {
          const completed = tasks.filter(
            (task: ApiTask) => task.status === 'Completed',
          ).length

          const total = tasks.length

          completedTasks += completed
          pendingTasks += total - completed

          projectStats[projectId] = {
            totalTasks: total,
            completedTasks: completed,
            progress:
              total === 0
                ? 0
                : Math.round((completed / total) * 100),
          }
        })

        setTaskStats({
          completedTasks,
          pendingTasks,
          projects: projectStats,
        })
      } catch (error) {
        if (!isMounted) return

        console.error('Failed to fetch dashboard task statistics:', error)

        setStatsError(
          error instanceof Error
            ? error.message
            : 'Could not load workspace statistics. Please try again.',
        )
      } finally {
        if (isMounted) {
          setIsStatsLoading(false)
        }
      }
    }

    void fetchDashboardStats()

    return () => {
      isMounted = false
    }
  }, [projects])

  const activeProjects = projects.filter(
    (project) =>
      typeof project.status === 'string' &&
      project.status.trim().toLowerCase() !== 'completed',
  ).length

  const teamMembers = new Set(
    projects.flatMap((project) =>
      (Array.isArray(project.members) ? project.members : [])
        .map(getMemberIdentifier)
        .filter((member): member is string => member !== null),
    ),
  ).size

  const stats = [
    {
      label: 'Active Projects',
      to: '/projects',
      value: String(activeProjects).padStart(2, '0'),
      description: 'Projects you are working on',
      icon: FolderKanban,
      accent: 'from-emerald-500/20 to-transparent',
      iconColor: 'text-emerald-500',
      iconBg: 'bg-emerald-500/10',
      borderLight: 'border-emerald-200 hover:border-emerald-300',
      glow: 'hover:shadow-emerald-500/10',
      detail: 'Across your workspace',
    },
    {
      label: 'Completed Tasks',
      to: '/tasks?status=Completed',
      value: isStatsLoading
        ? '...'
        : statsError
          ? '--'
          : String(taskStats.completedTasks).padStart(2, '0'),
      description: 'Tasks finished so far',
      icon: CheckCircle2,
      accent: 'from-teal-500/20 to-transparent',
      iconColor: 'text-teal-500',
      iconBg: 'bg-teal-500/10',
      borderLight: 'border-teal-200 hover:border-teal-300',
      glow: 'hover:shadow-teal-500/10',
      detail: 'Successfully completed',
    },
    {
      label: 'Pending Tasks',
      to: '/tasks?status=Pending',
      value: isStatsLoading
        ? '...'
        : statsError
          ? '--'
          : String(taskStats.pendingTasks).padStart(2, '0'),
      description: 'Tasks waiting for attention',
      icon: Clock3,
      accent: 'from-amber-500/20 to-transparent',
      iconColor: 'text-amber-500',
      iconBg: 'bg-amber-500/10',
      borderLight: 'border-amber-200 hover:border-amber-300',
      glow: 'hover:shadow-amber-500/10',
      detail: 'To Do and In Progress',
    },
    {
      label: 'Team Members',
      to: '/team',
      value: String(teamMembers).padStart(2, '0'),
      description: 'People listed across your projects',
      icon: Users,
      accent: 'from-sky-500/20 to-transparent',
      iconColor: 'text-sky-500',
      iconBg: 'bg-sky-500/10',
      borderLight: 'border-sky-200 hover:border-sky-300',
      glow: 'hover:shadow-sky-500/10',
      detail: 'Unique project members',
    },
  ]

  const openDeleteConfirmation = (project: Project) => {
    setDeleteError('')
    setProjectToDelete(project)
  }

  const closeDeleteConfirmation = () => {
    if (isDeleting) return

    setProjectToDelete(null)
    setDeleteError('')
  }

  const handleDeleteProject = async () => {
    if (!projectToDelete || isDeleting) return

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
          : 'Could not delete the project. Please try again.',
      )
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <>
      <style>{`
        @keyframes dashboardFadeUp {
          from {
            opacity: 0;
            transform: translateY(16px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes dashboardGlow {
          0%, 100% {
            opacity: 0.45;
            transform: scale(1);
          }
          50% {
            opacity: 0.8;
            transform: scale(1.08);
          }
        }

        @keyframes dashboardProgress {
          from {
            width: 0;
          }
        }

        .dashboard-section-enter {
          animation: dashboardFadeUp 550ms cubic-bezier(.2,.7,.3,1) both;
        }

        .dashboard-stagger-1 { animation-delay: 80ms; }
        .dashboard-stagger-2 { animation-delay: 150ms; }
        .dashboard-stagger-3 { animation-delay: 220ms; }
        .dashboard-stagger-4 { animation-delay: 290ms; }

        .dashboard-banner-glow {
          animation: dashboardGlow 7s ease-in-out infinite;
        }

        @keyframes dashboardHeroFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-9px); }
        }

        .dashboard-hero-float {
          animation: dashboardHeroFloat 6s ease-in-out infinite;
        }

        .dashboard-hero-float-delayed {
          animation: dashboardHeroFloat 5s ease-in-out 700ms infinite;
        }

        .dashboard-hero-float-reverse {
          animation: dashboardHeroFloat 5.5s ease-in-out 350ms infinite reverse;
        }

        .dashboard-progress-fill {
          animation: dashboardProgress 900ms cubic-bezier(.2,.7,.3,1) both;
        }

        @media (prefers-reduced-motion: reduce) {
          .dashboard-section-enter,
          .dashboard-banner-glow,
          .dashboard-progress-fill,
          .dashboard-hero-float,
          .dashboard-hero-float-delayed,
          .dashboard-hero-float-reverse {
            animation: none !important;
          }
        }
      `}</style>

      <div className="dashboard-enter -m-4 min-h-full space-y-8 bg-gray-950 p-4 text-gray-100 sm:-m-6 sm:space-y-10 sm:p-6 lg:-m-8 lg:p-8">

        {/* Welcome section */}
        <section className="dashboard-section-enter relative isolate overflow-hidden rounded-[2rem] border border-emerald-200/80 bg-[radial-gradient(ellipse_at_78%_18%,rgba(16,185,129,0.16),transparent_34%),linear-gradient(120deg,#ffffff_0%,#f0fdf8_54%,#e6fffa_100%)] px-6 py-8 shadow-xl shadow-emerald-950/[0.06] [html[data-theme='dark']_&]:border-emerald-900/60 [html[data-theme='dark']_&]:bg-[radial-gradient(ellipse_at_78%_18%,rgba(16,185,129,0.18),transparent_34%),linear-gradient(120deg,#111827_0%,#102923_58%,#123b35_100%)] sm:px-9 sm:py-10 lg:px-12 lg:py-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-32 -z-10 h-80 w-80 rounded-full border border-emerald-300/30 [html[data-theme='dark']_&]:border-emerald-300/10"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-20 -z-10 h-64 w-64 rounded-full bg-emerald-400/20 blur-3xl dashboard-banner-glow"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-32 left-[34%] -z-10 h-64 w-64 rounded-full bg-teal-300/20 blur-3xl"
          />

          <div className="grid items-center gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-6">
            <div className="relative z-10 max-w-2xl">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-300/70 bg-white/75 px-3.5 py-2 text-[11px] font-extrabold tracking-[0.16em] text-emerald-700 shadow-sm shadow-emerald-900/[0.04] backdrop-blur [html[data-theme='dark']_&]:border-emerald-400/20 [html[data-theme='dark']_&]:bg-emerald-950/50 [html[data-theme='dark']_&]:text-emerald-300">
                <Activity size={14} strokeWidth={2.5} />
                YOUR WORKSPACE AT A GLANCE
                <span className="ml-1 h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.14)]" />
              </div>

              <h1 className="max-w-xl text-4xl font-black leading-[1.08] tracking-[-0.045em] text-slate-900 [html[data-theme='dark']_&]:text-white sm:text-5xl lg:text-[3.5rem]">
                Welcome back!
                <span className="mt-1 block bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 bg-clip-text text-transparent [html[data-theme='dark']_&]:from-emerald-300 [html[data-theme='dark']_&]:via-teal-200 [html[data-theme='dark']_&]:to-cyan-300">
                  Let’s make progress.
                </span>
              </h1>

              <p className="mt-5 max-w-lg text-sm leading-7 text-slate-600 [html[data-theme='dark']_&]:text-slate-300 sm:text-base">
                Your team’s next big achievement starts here. Pick up where you left off,
                keep priorities moving, and turn plans into progress.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-4">
                <NavLink
                  to="/projects"
                  className="interactive-button group inline-flex min-h-12 items-center justify-center gap-3 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-emerald-700/20 transition-all duration-300 hover:-translate-y-1 hover:bg-emerald-500 hover:shadow-xl hover:shadow-emerald-700/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 [html[data-theme='dark']_&]:bg-emerald-500 [html[data-theme='dark']_&]:text-slate-950 [html[data-theme='dark']_&]:hover:bg-emerald-400"
                >
                  Explore projects
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/15 transition-transform duration-300 group-hover:translate-x-1">
                    <ArrowRight size={16} />
                  </span>
                </NavLink>
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 [html[data-theme='dark']_&]:text-slate-400">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  One workspace. Shared momentum.
                </span>
              </div>
            </div>

            {/* Decorative workspace illustration */}
            <div className="relative mx-auto hidden h-[270px] w-full max-w-[440px] items-center justify-center lg:flex" aria-hidden="true">
              <div className="absolute h-56 w-56 rounded-full border border-emerald-400/25" />
              <div className="absolute h-72 w-72 rounded-full border border-dashed border-teal-500/20" />
              <div className="absolute h-48 w-48 rounded-full bg-emerald-400/20 blur-2xl" />

              <div className="relative w-[290px] rounded-2xl border border-white/80 bg-white/85 p-4 shadow-2xl shadow-emerald-950/10 backdrop-blur-xl dashboard-hero-float [html[data-theme='dark']_&]:border-white/10 [html[data-theme='dark']_&]:bg-slate-900/85 [html[data-theme='dark']_&]:shadow-black/30">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3 [html[data-theme='dark']_&]:border-slate-700">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 [html[data-theme='dark']_&]:bg-emerald-400/15 [html[data-theme='dark']_&]:text-emerald-300">
                      <FolderKanban size={16} />
                    </div>
                    <div>
                      <div className="text-xs font-extrabold text-slate-800 [html[data-theme='dark']_&]:text-slate-100">Project overview</div>
                      <div className="mt-0.5 text-[10px] font-medium text-slate-400">Team workspace</div>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
                    <span className="h-1.5 w-1.5 rounded-full bg-sky-300" />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-emerald-100 bg-emerald-50/80 p-3 [html[data-theme='dark']_&]:border-emerald-400/10 [html[data-theme='dark']_&]:bg-emerald-400/[0.08]">
                    <div className="flex items-center justify-between text-emerald-700 [html[data-theme='dark']_&]:text-emerald-300">
                      <FolderKanban size={15} />
                      <ArrowUpRight size={13} />
                    </div>
                    <div className="mt-3 text-xl font-black text-slate-800 [html[data-theme='dark']_&]:text-white">Projects</div>
                    <div className="mt-1 text-[10px] font-medium text-slate-500 [html[data-theme='dark']_&]:text-slate-400">Ideas into action</div>
                  </div>
                  <div className="rounded-xl border border-sky-100 bg-sky-50/80 p-3 [html[data-theme='dark']_&]:border-sky-400/10 [html[data-theme='dark']_&]:bg-sky-400/[0.08]">
                    <div className="flex items-center justify-between text-sky-700 [html[data-theme='dark']_&]:text-sky-300">
                      <CheckCircle2 size={15} />
                      <ArrowUpRight size={13} />
                    </div>
                    <div className="mt-3 text-xl font-black text-slate-800 [html[data-theme='dark']_&]:text-white">Tasks</div>
                    <div className="mt-1 text-[10px] font-medium text-slate-500 [html[data-theme='dark']_&]:text-slate-400">Progress that adds up</div>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/90 p-3 [html[data-theme='dark']_&]:border-slate-700 [html[data-theme='dark']_&]:bg-slate-800/80">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 [html[data-theme='dark']_&]:text-slate-400">Team momentum</span>
                    <span className="text-[10px] font-extrabold text-emerald-600 [html[data-theme='dark']_&]:text-emerald-300">On track</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-200 [html[data-theme='dark']_&]:bg-slate-700">
                    <div className="h-full w-[76%] rounded-full bg-gradient-to-r from-emerald-500 to-teal-400" />
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <div className="flex -space-x-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-emerald-200 text-[9px] font-black text-emerald-800 [html[data-theme='dark']_&]:border-slate-800">R</span>
                      <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-sky-200 text-[9px] font-black text-sky-800 [html[data-theme='dark']_&]:border-slate-800">T</span>
                      <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-amber-200 text-[9px] font-black text-amber-800 [html[data-theme='dark']_&]:border-slate-800">M</span>
                    </div>
                    <span className="text-[10px] font-semibold text-slate-400">Better, together</span>
                  </div>
                </div>
              </div>

              <div className="absolute right-0 top-8 flex items-center gap-2 rounded-xl border border-white/90 bg-white/95 px-3 py-2.5 shadow-xl shadow-emerald-950/10 dashboard-hero-float-delayed [html[data-theme='dark']_&]:border-slate-700 [html[data-theme='dark']_&]:bg-slate-800">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700 [html[data-theme='dark']_&]:bg-amber-400/15 [html[data-theme='dark']_&]:text-amber-300">
                  <Clock3 size={16} />
                </span>
                <span>
                  <span className="block text-[10px] font-bold text-slate-800 [html[data-theme='dark']_&]:text-slate-100">Stay focused</span>
                  <span className="mt-0.5 block text-[9px] text-slate-500 [html[data-theme='dark']_&]:text-slate-400">One task at a time</span>
                </span>
              </div>

              <div className="absolute bottom-5 left-0 flex items-center gap-2 rounded-xl border border-white/90 bg-white/95 px-3 py-2.5 shadow-xl shadow-emerald-950/10 dashboard-hero-float-reverse [html[data-theme='dark']_&]:border-slate-700 [html[data-theme='dark']_&]:bg-slate-800">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-100 text-sky-700 [html[data-theme='dark']_&]:bg-sky-400/15 [html[data-theme='dark']_&]:text-sky-300">
                  <Users size={16} />
                </span>
                <span>
                  <span className="block text-[10px] font-bold text-slate-800 [html[data-theme='dark']_&]:text-slate-100">Teamwork</span>
                  <span className="mt-0.5 block text-[9px] text-slate-500 [html[data-theme='dark']_&]:text-slate-400">Made visible</span>
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Workspace statistics */}
        <section className="dashboard-section-enter dashboard-stagger-1">
          <div className="mb-4">
            <h2 className="text-lg font-extrabold tracking-tight text-gray-100 [html[data-theme='light']_&]:text-slate-900 sm:text-xl">
              Workspace Overview
            </h2>
            <p className="mt-1 text-sm text-gray-400">
              A quick look at your team's activity.
            </p>
          </div>

          {statsError && (
            <p
              role="alert"
              className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
            >
              Task statistics could not be loaded: {statsError}
            </p>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat, index) => {
              const Icon = stat.icon

              return (
                <NavLink
                  key={stat.label}
                  to={stat.to}
                  aria-label={`Open ${stat.label}`}
                  style={{ animationDelay: `${100 + index * 100}ms` }}
                  className={`dashboard-section-enter group relative isolate block overflow-hidden rounded-2xl border border-gray-800 bg-gray-900 p-5 text-left shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:border-emerald-500/30 hover:shadow-xl hover:shadow-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-950 [html[data-theme='light']_&]:${stat.borderLight} [html[data-theme='light']_&]:bg-white [html[data-theme='light']_&]:shadow-slate-900/5 [html[data-theme='light']_&]:${stat.glow} [html[data-theme='light']_&]:focus-visible:ring-offset-white sm:p-6`}
                >
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-x-0 top-0 -z-10 h-28 bg-gradient-to-b ${stat.accent}`}
                  />

                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-semibold text-gray-400">
                      {stat.label}
                    </p>

                    <div
                      className={`rounded-xl border border-white/5 p-3 ${stat.iconBg} ${stat.iconColor} transition-all duration-300 group-hover:scale-110 group-hover:rotate-3 [html[data-theme='light']_&]:border-slate-100`}
                    >
                      <Icon size={21} strokeWidth={2} />
                    </div>
                  </div>

                  <div className="mt-5 flex items-end justify-between gap-2">
                    <p className="text-4xl font-extrabold tracking-tight text-gray-100 [html[data-theme='light']_&]:text-slate-900 tabular-nums sm:text-5xl">
                      {stat.value}
                    </p>

                    <span className="mb-1 h-1.5 w-10 overflow-hidden rounded-full bg-emerald-500/20">
                      <span className="block h-full w-2/3 rounded-full bg-emerald-400 transition-all duration-500 group-hover:w-full" />
                    </span>
                  </div>

                  <p className="mt-3 text-sm font-medium text-gray-300">
                    {stat.description}
                  </p>

                  <div className="mt-5 border-t border-gray-800 pt-3 [html[data-theme='light']_&]:border-slate-100">
                    <p className="text-xs text-gray-500">{stat.detail}</p>
                  </div>
                </NavLink>
              )
            })}
          </div>
        </section>

        {/* Recent projects */}
        <section className="dashboard-section-enter dashboard-stagger-2">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-gray-100 [html[data-theme='light']_&]:text-slate-900 sm:text-2xl">
                Recent Projects
              </h2>
              <p className="mt-2 text-sm leading-6 text-gray-400">
                See what's moving forward across your team.
              </p>
            </div>

            <NavLink
              to="/projects"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold text-emerald-400 transition-all duration-200 hover:bg-gray-800 hover:text-emerald-300 [html[data-theme='light']_&]:text-emerald-700 [html[data-theme='light']_&]:hover:bg-emerald-50 [html[data-theme='light']_&]:hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              View all
              <ArrowUpRight size={17} />
            </NavLink>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
            {projects.slice(0, 3).map((project, index) => {
              const projectStats = taskStats.projects[project.id]
              const projectProgress = projectStats?.progress ?? 0

              const projectTaskDisplay = isStatsLoading
                ? 'Loading tasks...'
                : statsError
                  ? 'Tasks unavailable'
                  : `${projectStats?.completedTasks ?? 0} / ${projectStats?.totalTasks ?? 0} tasks`

              return (
                <article
                  key={project.id}
                  style={{ animationDelay: `${150 + index * 120}ms` }}
                  className="dashboard-section-enter group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-gray-800 bg-gray-900 shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:border-emerald-500/30 hover:shadow-xl hover:shadow-black/10 [html[data-theme='light']_&]:border-slate-200 [html[data-theme='light']_&]:bg-white [html[data-theme='light']_&]:shadow-slate-900/5 [html[data-theme='light']_&]:hover:border-emerald-200 [html[data-theme='light']_&]:hover:shadow-emerald-900/10"
                >
                  <div className={`h-1 w-full ${project.color}`} />

                  <div className="flex flex-1 flex-col p-5 sm:p-6">
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/5 bg-gray-800 text-lg font-extrabold transition-transform duration-300 group-hover:scale-105 [html[data-theme='light']_&]:border-slate-100 [html[data-theme='light']_&]:bg-slate-50 ${project.textColor}`}
                      >
                        {project.initial}
                      </div>

                      <div className="min-w-0 flex-1 pt-0.5">
                        <h3 className="break-words text-base font-extrabold tracking-tight text-gray-100 transition-colors group-hover:text-emerald-300 [html[data-theme='light']_&]:text-slate-900 [html[data-theme='light']_&]:group-hover:text-emerald-700 sm:text-lg">
                          {project.name}
                        </h3>

                        <p className="mt-1 break-words text-sm leading-5 text-gray-400">
                          {project.description}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold ${project.statusStyle} ${project.textColor}`}
                      >
                        {project.status}
                      </span>
                    </div>

                    <div className="mt-7 flex items-end justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                          Completion
                        </p>

                        <p className="mt-1 text-3xl font-extrabold tracking-tight text-gray-100 [html[data-theme='light']_&]:text-slate-900 tabular-nums">
                          {isStatsLoading || statsError ? '--' : projectProgress}
                          <span className="ml-0.5 text-base text-gray-400">
                            %
                          </span>
                        </p>
                      </div>

                      <p className="mb-1 text-xs font-medium text-gray-400">
                        {projectTaskDisplay}
                      </p>
                    </div>

                    <div
                      className="mt-3 h-2 overflow-hidden rounded-full bg-gray-800 [html[data-theme='light']_&]:bg-slate-100"
                      role="progressbar"
                      aria-label={`${project.name} progress`}
                      aria-valuenow={projectProgress}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className={`dashboard-progress-fill h-full rounded-full ${project.color} transition-[width] duration-700 ease-out`}
                        style={{
                          width: `${
                            isStatsLoading || statsError ? 0 : projectProgress
                          }%`,
                        }}
                      />
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-gray-800 pt-4 [html[data-theme='light']_&]:border-slate-100">
                      <span className="text-xs font-medium text-gray-500">
                        Project progress
                      </span>

                      <div className="flex items-center gap-2">
                        <NavLink
                          to={`/projects/${project.id}`}
                          aria-label={`View ${project.name}`}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-bold text-gray-300 transition-all duration-200 hover:bg-gray-800 hover:text-emerald-300 [html[data-theme='light']_&]:text-slate-600 [html[data-theme='light']_&]:hover:bg-emerald-50 [html[data-theme='light']_&]:hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                        >
                          View project
                          <ArrowRight size={14} className="transition-transform duration-200 group-hover:translate-x-0.5" />
                        </NavLink>

                        <button
                          type="button"
                          onClick={() => openDeleteConfirmation(project)}
                          aria-label={`Delete ${project.name}`}
                          title={`Delete ${project.name}`}
                          className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-red-500/20 px-3 text-xs font-bold text-red-400 transition-all duration-200 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300 [html[data-theme='light']_&]:border-red-200 [html[data-theme='light']_&]:text-red-600 [html[data-theme='light']_&]:hover:border-red-300 [html[data-theme='light']_&]:hover:bg-red-50 [html[data-theme='light']_&]:hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                        >
                          <Trash2 size={14} />
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>

          {projects.length === 0 && (
            <div className="rounded-2xl border border-dashed border-gray-700 bg-gray-900/50 px-6 py-12 text-center [html[data-theme='light']_&]:border-slate-300 [html[data-theme='light']_&]:bg-white">
              <FolderKanban
                size={32}
                className="mx-auto text-gray-500"
              />

              <h3 className="mt-4 text-lg font-bold text-gray-200 [html[data-theme='light']_&]:text-slate-800">
                No projects yet
              </h3>

              <p className="mt-2 text-sm text-gray-400">
                Create a new project to get your workspace started.
              </p>
            </div>
          )}
        </section>

        {/* Delete confirmation modal */}
        {projectToDelete && (
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
            onClick={closeDeleteConfirmation}
          >
            <section
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="dashboard-delete-project-title"
              aria-describedby="dashboard-delete-project-description"
              className="my-auto w-full max-w-md rounded-2xl border border-gray-700 bg-gray-900 p-6 shadow-2xl shadow-black/50 [html[data-theme='light']_&]:border-slate-200 [html[data-theme='light']_&]:bg-white [html[data-theme='light']_&]:shadow-slate-900/15"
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
                  className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-800 hover:text-white [html[data-theme='light']_&]:hover:bg-slate-100 [html[data-theme='light']_&]:hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <X size={19} />
                </button>
              </div>

              <h2
                id="dashboard-delete-project-title"
                className="mt-5 text-xl font-extrabold text-gray-100 [html[data-theme='light']_&]:text-slate-900"
              >
                Delete Project?
              </h2>

              <p
                id="dashboard-delete-project-description"
                className="mt-3 text-sm leading-6 text-gray-400 [html[data-theme='light']_&]:text-slate-600"
              >
                Are you sure you want to delete{' '}
                <span className="font-bold text-gray-200 [html[data-theme='light']_&]:text-slate-900">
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
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-gray-700 px-5 py-2.5 text-sm font-bold text-gray-300 transition-colors hover:bg-gray-800 hover:text-white [html[data-theme='light']_&]:border-slate-200 [html[data-theme='light']_&]:text-slate-700 [html[data-theme='light']_&]:hover:bg-slate-100 [html[data-theme='light']_&]:hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={() => void handleDeleteProject()}
                  disabled={isDeleting}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-red-500 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-900 [html[data-theme='light']_&]:focus-visible:ring-offset-white disabled:cursor-not-allowed disabled:opacity-60"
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
      </div>
    </>
  )
}

export default DashboardPage
