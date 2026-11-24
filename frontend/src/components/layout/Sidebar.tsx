
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  CheckSquare,
  Users,
  Settings,
  Layers3,
  ChevronDown,
  Plus,
} from 'lucide-react';
import type { ApiWorkspace } from '../../Api/workspacesApi';

interface SidebarProps {
  onNavigate?: () => void;
  workspaces: ApiWorkspace[];
  selectedWorkspaceId: number | null;
  onWorkspaceChange: (workspaceId: number) => void;
  onCreateWorkspace: () => void;
}

const navigationItems = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { label: 'Projects', path: '/projects', icon: FolderKanban },
  { label: 'My Tasks', path: '/tasks', icon: CheckSquare },
  { label: 'Team', path: '/team', icon: Users },
];

function Sidebar({
  onNavigate,
  workspaces,
  selectedWorkspaceId,
  onWorkspaceChange,
  onCreateWorkspace,
}: SidebarProps) {
  const getLinkClass = (isActive: boolean) =>
    `group flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-semibold transition-all duration-200 active:scale-[0.98] ${
      isActive
        ? 'bg-emerald-500 text-gray-950 shadow-md shadow-emerald-500/10'
        : 'text-gray-400 hover:translate-x-1 hover:bg-gray-800 hover:text-gray-100'
    }`;

  const handleCreateWorkspace = () => {
    onCreateWorkspace();
  };

  return (
    <aside className="flex h-full min-h-0 w-full flex-col border-r border-gray-800 bg-gray-900 text-gray-100 md:h-screen md:w-64 md:shrink-0">
      {/* Brand */}
      <div className="flex h-20 shrink-0 items-center gap-3 border-b border-gray-800 px-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-gray-950 shadow-md shadow-emerald-500/15">
          <Layers3 size={22} />
        </div>

        <div>
          <h1 className="text-lg font-extrabold tracking-tight text-gray-100">
            Collabry
          </h1>
          <p className="text-xs font-medium text-gray-400">
            Work better together
          </p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-4 py-6">
        <p className="mb-3 px-3 text-xs font-bold uppercase tracking-wider text-gray-500">
          Workspace
        </p>

        {/* Workspace selector */}
        <div className="relative mb-2">
          <select
            aria-label="Select workspace"
            value={selectedWorkspaceId ?? ''}
            onChange={(event) => {
              const workspaceId = Number(event.target.value);

              if (workspaceId) {
                onWorkspaceChange(workspaceId);
              }
            }}
            disabled={workspaces.length === 0}
            className="w-full appearance-none rounded-lg border border-gray-700 bg-gray-800 py-3 pl-3 pr-9 text-sm font-semibold text-gray-200 outline-none transition-colors hover:border-gray-600 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {workspaces.length === 0 ? (
              <option value="">No workspaces available</option>
            ) : (
              workspaces.map((workspace) => (
                <option key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </option>
              ))
            )}
          </select>

          <ChevronDown
            size={16}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
        </div>

        {/* Create workspace */}
        <button
          type="button"
          onClick={handleCreateWorkspace}
          className="group mb-5 flex w-full items-center gap-2 rounded-lg border border-dashed border-gray-700 px-3 py-2.5 text-left text-sm font-semibold text-gray-400 transition-all duration-200 hover:border-emerald-500/50 hover:bg-emerald-500/5 hover:text-emerald-400 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          <Plus
            size={17}
            className="transition-transform duration-200 group-hover:rotate-90"
          />
          <span>Create Workspace</span>
        </button>

        {navigationItems.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/dashboard'}
              onClick={onNavigate}
              className={({ isActive }) => getLinkClass(isActive)}
            >
              <Icon
                size={19}
                className="shrink-0 transition-transform duration-200 group-hover:scale-110"
              />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Settings */}
      <div className="shrink-0 border-t border-gray-800 p-4">
        <NavLink
          to="/settings"
          onClick={onNavigate}
          className={({ isActive }) => getLinkClass(isActive)}
        >
          <Settings
            size={19}
            className="transition-transform duration-300 group-hover:rotate-45"
          />
          <span>Settings</span>
        </NavLink>
      </div>
    </aside>
  );
}

export default Sidebar;
