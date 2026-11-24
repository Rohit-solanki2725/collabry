
export interface Project {
  id: string
  name: string
  description: string
  workspaceId: number | null
  startDate: string
  dueDate: string
  priority: 'Low' | 'Medium' | 'High'
  members: string[]
  visibility: 'Private' | 'Workspace'
  progress: number
  status: string
  color: string
  textColor: string
  statusStyle: string
  initial: string
  tasks: string
}

export const initialProjects: Project[] = [
  {
    id: 'website-redesign',
    name: 'Website Redesign',
    description: 'Refresh the company website',
    workspaceId: null,
    startDate: '2026-10-01',
    dueDate: '2026-11-30',
    priority: 'High',
    members: ['Rohit Solanki', 'Aarav Sharma'],
    visibility: 'Workspace',
    progress: 75,
    status: 'In Progress',
    color: 'bg-emerald-400',
    textColor: 'text-emerald-300',
    statusStyle: 'border-emerald-500/20 bg-emerald-500/10',
    initial: 'W',
    tasks: '15 / 20 tasks',
  },
  {
    id: 'mobile-application',
    name: 'Mobile Application',
    description: 'Build the mobile experience',
    workspaceId: null,
    startDate: '2026-10-05',
    dueDate: '2026-12-15',
    priority: 'Medium',
    members: ['Rohit Solanki', 'Priya Patel'],
    visibility: 'Workspace',
    progress: 45,
    status: 'In Progress',
    color: 'bg-cyan-400',
    textColor: 'text-cyan-300',
    statusStyle: 'border-cyan-500/20 bg-cyan-500/10',
    initial: 'M',
    tasks: '9 / 20 tasks',
  },
  {
    id: 'api-development',
    name: 'API Development',
    description: 'Develop and test backend APIs',
    workspaceId: null,
    startDate: '2026-09-15',
    dueDate: '2026-11-05',
    priority: 'High',
    members: ['Rohit Solanki', 'Aarav Sharma', 'Priya Patel'],
    visibility: 'Workspace',
    progress: 90,
    status: 'Almost Done',
    color: 'bg-violet-400',
    textColor: 'text-violet-300',
    statusStyle: 'border-violet-500/20 bg-violet-500/10',
    initial: 'A',
    tasks: '18 / 20 tasks',
  },
]
