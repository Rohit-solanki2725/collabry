
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Plus,
  Menu,
  LogOut,
  X,
  AlertTriangle,
  ChevronDown,
  UserRound,
  Settings,
  Mail,
  ShieldCheck,
  BriefcaseBusiness,
  Hash,
  Sun,
  Moon,
} from 'lucide-react';

import NotificationBell from '../NotificationBell';

interface NavbarProps {
  onMenuClick?: () => void;
  onNewProjectClick?: () => void;
  onLogoutClick?: () => void;
  user: {
    id: number;
    name: string;
    email: string;
  } | null;
  userRole?: 'ADMIN' | 'MEMBER' | 'VIEWER' | null;
  workspaceName?: string | null;
}

type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'collabry-theme';

function Navbar({
  onMenuClick,
  onNewProjectClick,
  onLogoutClick,
  user,
  userRole,
  workspaceName,
}: NavbarProps) {
  const navigate = useNavigate();

  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isMyProfileOpen, setIsMyProfileOpen] = useState(false);

  const [activeTheme, setActiveTheme] = useState<ThemeMode>(() =>
    document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
  );

  const initials = user?.name
    ? user.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join('')
    : 'U';

  const roleStyles = {
    ADMIN: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    MEMBER: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
    VIEWER: 'bg-violet-500/10 text-violet-400 border-violet-500/20',
  };

  const handleThemeToggle = () => {
    const nextTheme: ThemeMode =
      activeTheme === 'dark' ? 'light' : 'dark';

    localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    setActiveTheme(nextTheme);
  };

  const handleLogout = () => {
    setIsLogoutModalOpen(false);
    setIsProfileMenuOpen(false);
    onLogoutClick?.();
  };

  const openMyProfile = () => {
    setIsProfileMenuOpen(false);
    setIsMyProfileOpen(true);
  };

  // Navigate to Account Settings
  const openAccountSettings = () => {
    setIsProfileMenuOpen(false);
    navigate('/settings');
  };

  return (
    <>
      <header className="relative z-40 flex min-w-0 flex-wrap items-center justify-between gap-3 border-b border-gray-800 bg-gray-900 px-4 py-3 sm:gap-4 sm:px-6 sm:py-4 lg:px-8">
        {/* Mobile menu and workspace title */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
            className="shrink-0 rounded-lg border border-gray-700 bg-gray-950 p-2 text-gray-300 transition-colors hover:border-emerald-500/40 hover:text-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 md:hidden"
          >
            <Menu size={20} />
          </button>

          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-gray-100 sm:text-lg">
              Workspace Overview
            </h2>

            <p className="hidden truncate text-sm font-medium text-gray-400 sm:block">
              Manage your projects and team in one place.
            </p>
          </div>
        </div>

        {/* Search and actions */}
        <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto sm:gap-3">
          {/* Search */}
          <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-gray-700 bg-gray-950 px-3 py-2.5 transition-all duration-200 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20 sm:w-48 sm:flex-none lg:w-64">
            <Search size={18} className="shrink-0 text-gray-400" />

            <input
              type="search"
              placeholder="Search anything..."
              aria-label="Search"
              className="w-full min-w-0 bg-transparent text-sm text-gray-100 outline-none placeholder:text-gray-500"
            />
          </label>

          {/* Notifications */}
          <NotificationBell />

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={handleThemeToggle}
            aria-label={`Switch to ${activeTheme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${activeTheme === 'dark' ? 'light' : 'dark'} theme`}
            className="group shrink-0 rounded-xl border border-gray-700 bg-gray-950 p-2.5 text-gray-300 transition-all duration-200 hover:border-emerald-500/40 hover:bg-gray-800 hover:text-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 active:scale-95"
          >
            {activeTheme === 'dark' ? (
              <Sun
                size={19}
                className="transition-transform duration-300 group-hover:rotate-45"
              />
            ) : (
              <Moon
                size={19}
                className="transition-transform duration-300 group-hover:-rotate-12"
              />
            )}
          </button>

          {/* New Project */}
          <button
            type="button"
            onClick={onNewProjectClick}
            className="button-primary flex shrink-0 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-bold sm:px-4"
          >
            <Plus size={18} />
            <span className="hidden sm:inline">New Project</span>
            <span className="sm:hidden">New</span>
          </button>

          {/* User Profile */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setIsProfileMenuOpen((open) => !open)}
              aria-expanded={isProfileMenuOpen}
              aria-label="Open user profile menu"
              className="flex items-center gap-2 rounded-xl border border-gray-700 bg-gray-950 p-1.5 pr-2.5 transition-all hover:border-emerald-500/40 hover:bg-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 sm:gap-3 sm:pr-3"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-sm font-bold text-emerald-400">
                {initials}
              </div>

              <div className="hidden min-w-0 text-left lg:block">
                <p className="max-w-32 truncate text-sm font-semibold text-gray-100">
                  {user?.name ?? 'User'}
                </p>
                <p className="max-w-32 truncate text-xs text-gray-400">
                  {userRole ?? 'Workspace'}
                </p>
              </div>

              <ChevronDown
                size={16}
                className={`hidden text-gray-400 transition-transform sm:block ${
                  isProfileMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {/* Profile Dropdown */}
            {isProfileMenuOpen && (
              <>
                <button
                  type="button"
                  aria-label="Close profile menu"
                  className="fixed inset-0 z-40 cursor-default"
                  onClick={() => setIsProfileMenuOpen(false)}
                />

                <div className="absolute right-0 top-full z-50 mt-3 w-72 overflow-hidden rounded-2xl border border-gray-700 bg-gray-900 shadow-2xl animate-in fade-in slide-in-from-top-2 duration-200">
                  {/* User Information */}
                  <div className="border-b border-gray-800 p-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-lg font-bold text-emerald-400">
                        {initials}
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-gray-100">
                          {user?.name ?? 'User'}
                        </p>

                        <p className="truncate text-xs text-gray-400">
                          {user?.email ?? ''}
                        </p>
                      </div>
                    </div>

                    {userRole && (
                      <div className="mt-3">
                        <span
                          className={`inline-flex rounded-lg border px-2.5 py-1 text-xs font-bold ${
                            roleStyles[userRole]
                          }`}
                        >
                          {userRole}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Menu Options */}
                  <div className="p-2">
                    <button
                      type="button"
                      onClick={openMyProfile}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-gray-300 transition-colors hover:bg-gray-800 hover:text-white"
                    >
                      <UserRound size={17} className="text-gray-400" />
                      My Profile
                    </button>

                    <button
                      type="button"
                      onClick={openAccountSettings}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-gray-300 transition-colors hover:bg-gray-800 hover:text-white"
                    >
                      <Settings size={17} className="text-gray-400" />
                      Account Settings
                    </button>

                    <div className="my-2 border-t border-gray-800" />

                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        setIsLogoutModalOpen(true);
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-red-400 transition-colors hover:bg-red-500/10"
                    >
                      <LogOut size={17} />
                      Logout
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* My Profile Modal */}
      {isMyProfileOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-sm"
          onClick={() => setIsMyProfileOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-title"
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-gray-700 bg-gray-900 shadow-2xl animate-in zoom-in-95 duration-200"
            onClick={(event) => event.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-gray-800 px-6 py-5">
              <div>
                <h3
                  id="profile-title"
                  className="text-lg font-bold text-gray-100"
                >
                  My Profile
                </h3>
                <p className="mt-1 text-sm text-gray-400">
                  Your Collabry account information
                </p>
              </div>

              <button
                type="button"
                aria-label="Close profile"
                onClick={() => setIsMyProfileOpen(false)}
                className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-800 hover:text-white"
              >
                <X size={19} />
              </button>
            </div>

            {/* Profile Identity */}
            <div className="flex items-center gap-4 border-b border-gray-800 p-6">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-xl font-bold text-emerald-400">
                {initials}
              </div>

              <div className="min-w-0">
                <h4 className="truncate text-lg font-bold text-gray-100">
                  {user?.name ?? 'User'}
                </h4>
                <p className="truncate text-sm text-gray-400">
                  {user?.email ?? 'No email available'}
                </p>

                {userRole && (
                  <span
                    className={`mt-2 inline-flex rounded-lg border px-2.5 py-1 text-xs font-bold ${
                      roleStyles[userRole]
                    }`}
                  >
                    {userRole}
                  </span>
                )}
              </div>
            </div>

            {/* Account Details */}
            <div className="space-y-4 p-6">
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-gray-800 p-2 text-gray-400">
                  <Hash size={17} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase tracking-wider text-gray-500">
                    User ID
                  </p>
                  <p className="mt-1 text-sm font-semibold text-gray-200">
                    {user?.id ?? 'Not available'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-gray-800 p-2 text-gray-400">
                  <Mail size={17} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase tracking-wider text-gray-500">
                    Email Address
                  </p>
                  <p className="mt-1 break-all text-sm font-semibold text-gray-200">
                    {user?.email ?? 'Not available'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-gray-800 p-2 text-gray-400">
                  <BriefcaseBusiness size={17} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase tracking-wider text-gray-500">
                    Current Workspace
                  </p>
                  <p className="mt-1 text-sm font-semibold text-gray-200">
                    {workspaceName ?? 'No workspace selected'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-gray-800 p-2 text-gray-400">
                  <ShieldCheck size={17} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase tracking-wider text-gray-500">
                    Workspace Role
                  </p>
                  <p className="mt-1 text-sm font-semibold text-gray-200">
                    {userRole ?? 'Not assigned'}
                  </p>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex justify-end border-t border-gray-800 px-6 py-4">
              <button
                type="button"
                onClick={() => setIsMyProfileOpen(false)}
                className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-gray-950 transition-colors hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Logout Confirmation Modal */}
      {isLogoutModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
          onClick={() => setIsLogoutModalOpen(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="logout-title"
            aria-describedby="logout-description"
            className="w-full max-w-md rounded-2xl border border-gray-700 bg-gray-900 p-6 shadow-2xl animate-in zoom-in-95 duration-200"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-500/10 text-red-400">
                  <AlertTriangle size={22} />
                </div>

                <h3
                  id="logout-title"
                  className="text-lg font-bold text-gray-100"
                >
                  Confirm Logout
                </h3>
              </div>

              <button
                type="button"
                aria-label="Close confirmation"
                onClick={() => setIsLogoutModalOpen(false)}
                className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-800 hover:text-white"
              >
                <X size={19} />
              </button>
            </div>

            <p
              id="logout-description"
              className="mt-5 text-sm leading-6 text-gray-400"
            >
              Are you sure you want to log out? You will need to log in again
              to access your workspace and projects.
            </p>

            <div className="mt-7 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(false)}
                className="rounded-xl border border-gray-700 bg-gray-800 px-4 py-2.5 text-sm font-semibold text-gray-300 transition-colors hover:bg-gray-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-500"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
              >
                <LogOut size={16} />
                Yes, Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default Navbar;
