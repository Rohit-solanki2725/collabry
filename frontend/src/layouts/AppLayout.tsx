
import { useCallback, useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { X } from 'lucide-react';
import Sidebar from '../components/layout/Sidebar';
import Navbar from '../components/layout/Navbar';
import NewProjectModal from '../components/projects/NewProjectModal';
import CreateWorkspaceModal from '../components/workspaces/CreateWorkspaceModal';
import type { Project } from '../types/project';
import { getProjects, type ApiProject } from '../Api/projectsApi';
import {
  getWorkspaces,
  type ApiWorkspace,
} from '../Api/workspacesApi';
import { useAuth } from '../context/AuthContext';

const SELECTED_WORKSPACE_STORAGE_KEY = 'collabry_selected_workspace_id';

function mapApiProject(apiProject: ApiProject): Project {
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
    priorityStyles[apiProject.priority] ?? priorityStyles.Medium;

  return {
    id: String(apiProject.id),
    name: apiProject.name,
    description: apiProject.description ?? '',
    workspaceId: apiProject.workspaceId,
    startDate: apiProject.startDate ?? '',
    dueDate: apiProject.dueDate ?? '',
    priority: apiProject.priority,
    members: apiProject.members ?? [],
    visibility: apiProject.visibility,
    progress: 0,
    status: apiProject.status,
    color: styles.color,
    textColor: styles.textColor,
    statusStyle: styles.statusStyle,
    initial: apiProject.name.charAt(0).toUpperCase(),
    tasks: '0 / 0 tasks',
  };
}

function AppLayout() {
  const { logout, user } = useAuth();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isNewProjectOpen, setIsNewProjectOpen] = useState(false);
  const [isCreateWorkspaceOpen, setIsCreateWorkspaceOpen] = useState(false);

  const [projects, setProjects] = useState<Project[]>([]);
  const [workspaces, setWorkspaces] = useState<ApiWorkspace[]>([]);

  const [selectedWorkspaceId, setSelectedWorkspaceId] =
    useState<number | null>(() => {
      const savedWorkspaceId = localStorage.getItem(
        SELECTED_WORKSPACE_STORAGE_KEY,
      );

      if (!savedWorkspaceId) return null;

      const parsedWorkspaceId = Number(savedWorkspaceId);

      return Number.isInteger(parsedWorkspaceId)
        ? parsedWorkspaceId
        : null;
    });

  // Load projects only for the currently selected workspace.
  const refreshProjects = useCallback(async (): Promise<Project[]> => {
    if (selectedWorkspaceId === null) {
      setProjects([]);
      return [];
    }

    const apiProjects = await getProjects(selectedWorkspaceId);
    const updatedProjects = apiProjects.map(mapApiProject);

    setProjects(updatedProjects);

    return updatedProjects;
  }, [selectedWorkspaceId]);

  // Load workspaces and select a valid workspace.
  const refreshWorkspaces = useCallback(
    async (preferredWorkspaceId?: number): Promise<ApiWorkspace[]> => {
      const apiWorkspaces = await getWorkspaces();

      setWorkspaces(apiWorkspaces);

      setSelectedWorkspaceId((currentId) => {
        if (
          preferredWorkspaceId !== undefined &&
          apiWorkspaces.some(
            (workspace) => workspace.id === preferredWorkspaceId,
          )
        ) {
          return preferredWorkspaceId;
        }

        if (
          currentId !== null &&
          apiWorkspaces.some((workspace) => workspace.id === currentId)
        ) {
          return currentId;
        }

        return apiWorkspaces[0]?.id ?? null;
      });

      return apiWorkspaces;
    },
    [],
  );

  // Initial load: workspaces must load before projects.
  useEffect(() => {
    let isMounted = true;

    const loadWorkspaces = async () => {
      try {
        await refreshWorkspaces();
      } catch (error) {
        if (isMounted) {
          console.error('Failed to load workspaces:', error);
        }
      }
    };

    void loadWorkspaces();

    return () => {
      isMounted = false;
    };
  }, [refreshWorkspaces]);

  // Fetch projects whenever the selected workspace changes.
  useEffect(() => {
    let isMounted = true;

    setProjects([]);

    if (selectedWorkspaceId === null) {
      return () => {
        isMounted = false;
      };
    }

    const loadProjects = async () => {
      try {
        await refreshProjects();
      } catch (error) {
        if (isMounted) {
          console.error(
            `Failed to load projects for workspace ${selectedWorkspaceId}:`,
            error,
          );
        }
      }
    };

    void loadProjects();

    return () => {
      isMounted = false;
    };
  }, [selectedWorkspaceId, refreshProjects]);

  // Persist the selected workspace.
  useEffect(() => {
    if (selectedWorkspaceId !== null) {
      localStorage.setItem(
        SELECTED_WORKSPACE_STORAGE_KEY,
        String(selectedWorkspaceId),
      );
    } else {
      localStorage.removeItem(SELECTED_WORKSPACE_STORAGE_KEY);
    }
  }, [selectedWorkspaceId]);

  const activeWorkspace =
    workspaces.find(
      (workspace) => workspace.id === selectedWorkspaceId,
    ) ?? null;

  const workspaceProjects =
    selectedWorkspaceId === null
      ? []
      : projects.filter(
          (project) => project.workspaceId === selectedWorkspaceId,
        );

  const handleWorkspaceChange = (workspaceId: number) => {
    setSelectedWorkspaceId(workspaceId);
  };

  const handleWorkspaceCreated = (newWorkspace: ApiWorkspace) => {
    setWorkspaces((currentWorkspaces) => [
      newWorkspace,
      ...currentWorkspaces.filter(
        (workspace) => workspace.id !== newWorkspace.id,
      ),
    ]);

    setSelectedWorkspaceId(newWorkspace.id);
    setIsCreateWorkspaceOpen(false);

    void refreshWorkspaces(newWorkspace.id).catch((error) => {
      console.error('Failed to refresh workspaces after creation:', error);
    });
  };

  const handleProjectCreated = (newProject: Project) => {
    setProjects((currentProjects) => [
      newProject,
      ...currentProjects.filter(
        (project) => project.id !== newProject.id,
      ),
    ]);
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
  };

  const closeNewProjectModal = () => {
    setIsNewProjectOpen(false);
  };

  const closeCreateWorkspaceModal = () => {
    setIsCreateWorkspaceOpen(false);
  };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 md:flex">
      <div className="hidden md:block">
        <Sidebar
          onNavigate={closeMobileMenu}
          workspaces={workspaces}
          selectedWorkspaceId={selectedWorkspaceId}
          onWorkspaceChange={handleWorkspaceChange}
          onCreateWorkspace={() => setIsCreateWorkspaceOpen(true)}
        />
      </div>

      <div className="min-w-0 min-h-screen flex-1 bg-gray-950">
        <Navbar
          onMenuClick={() => setIsMobileMenuOpen(true)}
          onNewProjectClick={() => setIsNewProjectOpen(true)}
          onLogoutClick={handleLogout}
          user={user}
          userRole={activeWorkspace?.role ?? null}
          workspaceName={activeWorkspace?.name ?? null}
        />

        <main className="min-h-[calc(100vh-5rem)] bg-gray-950 p-4 sm:p-6 lg:p-8">
          <Outlet
            context={{
              projects: workspaceProjects,
              setProjects,
              refreshProjects,
              isNewProjectOpen,
              setIsNewProjectOpen,
              workspaces,
              selectedWorkspaceId,
              activeWorkspace,
              refreshWorkspaces,
            }}
          />
        </main>
      </div>

      <NewProjectModal
        isOpen={isNewProjectOpen}
        onClose={closeNewProjectModal}
        onProjectCreated={handleProjectCreated}
        selectedWorkspaceId={selectedWorkspaceId}
      />

      <CreateWorkspaceModal
        isOpen={isCreateWorkspaceOpen}
        onClose={closeCreateWorkspaceModal}
        onWorkspaceCreated={handleWorkspaceCreated}
      />

      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={closeMobileMenu}
            className="absolute inset-0 cursor-default bg-black/60 backdrop-blur-sm"
          />

          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] animate-in slide-in-from-left duration-200">
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-end border-b border-gray-800 bg-gray-900 px-4 py-3">
                <button
                  type="button"
                  aria-label="Close navigation menu"
                  onClick={closeMobileMenu}
                  className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="min-h-0 flex-1">
                <Sidebar
                  onNavigate={closeMobileMenu}
                  workspaces={workspaces}
                  selectedWorkspaceId={selectedWorkspaceId}
                  onWorkspaceChange={handleWorkspaceChange}
                  onCreateWorkspace={() => setIsCreateWorkspaceOpen(true)}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AppLayout;
