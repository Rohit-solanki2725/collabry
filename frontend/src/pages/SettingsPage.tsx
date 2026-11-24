
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  User,
  Mail,
  ShieldCheck,
  Loader2,
  Pencil,
  Save,
  X,
  CheckCircle2,
  Settings,
  Palette,
  Bell,
  Users,
  ChevronRight,
  LockKeyhole,
  CalendarDays,
  CircleUserRound,
  Eye,
  EyeOff,
  KeyRound,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react';

import {
  getMyProfile,
  updateMyProfile,
  changeMyPassword,
  type UserProfile,
} from '../Api/usersApi';

type SettingsSection =
  | 'profile'
  | 'security'
  | 'appearance'
  | 'notifications'
  | 'workspace';

type ThemePreference = 'light' | 'dark' | 'system';

const THEME_STORAGE_KEY = 'collabry-theme';

const getSavedTheme = (): ThemePreference => {
  const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);

  if (
    savedTheme === 'light' ||
    savedTheme === 'dark' ||
    savedTheme === 'system'
  ) {
    return savedTheme;
  }

  return 'dark';
};

const settingsNavigation = [
  {
    id: 'profile' as const,
    label: 'My Profile',
    description: 'Personal information',
    icon: User,
  },
  {
    id: 'security' as const,
    label: 'Account & Security',
    description: 'Password and security',
    icon: ShieldCheck,
  },
  {
    id: 'appearance' as const,
    label: 'Appearance',
    description: 'Customize your interface',
    icon: Palette,
  },
  {
    id: 'notifications' as const,
    label: 'Notifications',
    description: 'Manage your alerts',
    icon: Bell,
  },
  {
    id: 'workspace' as const,
    label: 'Workspace',
    description: 'Workspace preferences',
    icon: Users,
  },
];

function SettingsPage() {
  const { logout } = useAuth();

  const [activeSection, setActiveSection] =
    useState<SettingsSection>('profile');

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Appearance state
  const [themePreference, setThemePreference] =
    useState<ThemePreference>(getSavedTheme);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        setLoading(true);
        setError('');

        const data = await getMyProfile();

        setProfile(data);
        setName(data.name);
        setEmail(data.email);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load your profile.',
        );
      } finally {
        setLoading(false);
      }
    };

    void loadProfile();
  }, []);

  // Apply and persist the selected appearance preference.
  const handleThemeChange = (theme: ThemePreference) => {
    setThemePreference(theme);

    localStorage.setItem(THEME_STORAGE_KEY, theme);

    const actualTheme =
      theme === 'system'
        ? window.matchMedia('(prefers-color-scheme: light)').matches
          ? 'light'
          : 'dark'
        : theme;

    document.documentElement.dataset.theme = actualTheme;
  };

  const handleEdit = () => {
    if (!profile) return;

    setName(profile.name);
    setEmail(profile.email);
    setEditing(true);
    setError('');
    setSuccess('');
  };

  const handleCancel = () => {
    if (profile) {
      setName(profile.name);
      setEmail(profile.email);
    }

    setEditing(false);
    setError('');
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!name.trim() || !email.trim()) {
      setError('Name and email cannot be empty.');
      return;
    }

    try {
      setSaving(true);
      setError('');
      setSuccess('');

      const updatedProfile = await updateMyProfile({
        name: name.trim(),
        email: email.trim(),
      });

      setProfile(updatedProfile);
      setName(updatedProfile.name);
      setEmail(updatedProfile.email);

      setEditing(false);
      setSuccess('Your profile has been updated successfully.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update your profile.',
      );
    } finally {
      setSaving(false);
    }
  };

  const resetPasswordForm = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setPasswordError('');
    setPasswordSuccess('');
    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setShowConfirmPassword(false);
  };

  const handleChangePassword = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    setPasswordError('');
    setPasswordSuccess('');

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      setPasswordError('Please fill in all password fields.');
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError(
        'Your new password must contain at least 8 characters.',
      );
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordError(
        'Your new password must be different from your current password.',
      );
      return;
    }

    try {
      setChangingPassword(true);

      const result = await changeMyPassword({
        currentPassword,
        newPassword,
        confirmNewPassword,
      });

      resetPasswordForm();
      setPasswordSuccess(result.message);

      // Clear the current frontend authentication state.
      try {
        await logout();
      } catch {
        // AuthContext clears local authentication in its finally block.
      }
    } catch (err) {
      setPasswordError(
        err instanceof Error
          ? err.message
          : 'Unable to change your password. Please try again.',
      );
    } finally {
      setChangingPassword(false);
    }
  };

  const activeNavigation = settingsNavigation.find(
    (item) => item.id === activeSection,
  );

  const renderPasswordInput = (
    label: string,
    id: string,
    value: string,
    onChange: (value: string) => void,
    visible: boolean,
    toggleVisibility: () => void,
    disabled: boolean,
    placeholder: string,
  ) => (
    <div>
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-medium text-gray-300"
      >
        {label}
      </label>

      <div className="relative">
        <LockKeyhole
          size={17}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
        />

        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          autoComplete="new-password"
          required
          disabled={disabled}
          className="w-full rounded-xl border border-white/10 bg-[#111522] py-3 pl-10 pr-12 text-gray-100 outline-none transition placeholder:text-gray-500 focus:border-violet-500/60 disabled:opacity-60"
        />

        <button
          type="button"
          onClick={toggleVisibility}
          disabled={disabled}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 transition hover:text-gray-200 disabled:opacity-50"
        >
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
    </div>
  );

  const renderProfileSection = () => (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-gray-100">
            Personal Information
          </h2>
          <p className="mt-1 text-sm text-gray-400">
            Manage your name and email address.
          </p>
        </div>

        {profile && !loading && !editing && (
          <button
            type="button"
            onClick={handleEdit}
            className="flex items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-4 py-2.5 text-sm font-medium text-violet-300 transition hover:bg-violet-500/20"
          >
            <Pencil size={15} />
            Edit Profile
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-6 text-gray-400">
          <Loader2 size={20} className="animate-spin" />
          Loading your profile...
        </div>
      ) : error && !profile ? (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          {error}
        </div>
      ) : profile ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.025] p-5">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-500/15 text-2xl font-bold text-violet-300">
              {profile.name.charAt(0).toUpperCase()}
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="text-lg font-semibold text-gray-100">
                {profile.name}
              </h3>
              <p className="mt-1 break-all text-sm text-gray-400">
                {profile.email}
              </p>
            </div>

            <div className="rounded-lg border border-green-500/20 bg-green-500/10 px-3 py-1.5 text-xs font-medium text-green-400">
              Active Account
            </div>
          </div>

          {success && (
            <div className="flex items-center gap-2 rounded-xl border border-green-500/20 bg-green-500/10 p-3 text-sm text-green-400">
              <CheckCircle2 size={17} />
              {success}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
              {error}
            </div>
          )}

          {editing ? (
            <form
              onSubmit={handleSave}
              className="space-y-5 rounded-2xl border border-white/10 bg-white/[0.02] p-5"
            >
              <div>
                <label
                  htmlFor="profile-name"
                  className="mb-2 block text-sm font-medium text-gray-300"
                >
                  Full Name
                </label>

                <div className="relative">
                  <User
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
                  />

                  <input
                    id="profile-name"
                    type="text"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Enter your full name"
                    required
                    disabled={saving}
                    className="w-full rounded-xl border border-white/10 bg-[#111522] py-3 pl-10 pr-4 text-gray-100 outline-none transition placeholder:text-gray-500 focus:border-violet-500/60"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="profile-email"
                  className="mb-2 block text-sm font-medium text-gray-300"
                >
                  Email Address
                </label>

                <div className="relative">
                  <Mail
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
                  />

                  <input
                    id="profile-email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="Enter your email address"
                    required
                    disabled={saving}
                    className="w-full rounded-xl border border-white/10 bg-[#111522] py-3 pl-10 pr-4 text-gray-100 outline-none transition placeholder:text-gray-500 focus:border-violet-500/60"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-5">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Save size={16} />
                  )}
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>

                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={saving}
                  className="flex items-center gap-2 rounded-xl border border-white/10 px-5 py-2.5 text-sm font-medium text-gray-300 transition hover:bg-white/5 disabled:opacity-60"
                >
                  <X size={16} />
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
                <div className="mb-3 flex items-center gap-2 text-sm text-gray-400">
                  <User size={16} />
                  Full Name
                </div>
                <p className="break-words font-medium text-gray-100">
                  {profile.name}
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
                <div className="mb-3 flex items-center gap-2 text-sm text-gray-400">
                  <Mail size={16} />
                  Email Address
                </div>
                <p className="break-all font-medium text-gray-100">
                  {profile.email}
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
                <div className="mb-3 flex items-center gap-2 text-sm text-gray-400">
                  <CircleUserRound size={16} />
                  Account ID
                </div>
                <p className="font-medium text-gray-100">
                  #{profile.id}
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
                <div className="mb-3 flex items-center gap-2 text-sm text-gray-400">
                  <CalendarDays size={16} />
                  Member Since
                </div>
                <p className="font-medium text-gray-100">
                  {new Date(profile.createdAt).toLocaleDateString(
                    undefined,
                    {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    },
                  )}
                </p>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 border-t border-white/10 pt-5 text-sm text-green-400">
            <ShieldCheck size={17} />
            Your account information is loaded securely.
          </div>
        </div>
      ) : null}
    </div>
  );

  const renderSecuritySection = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-gray-100">
          Change Password
        </h2>
        <p className="mt-1 text-sm text-gray-400">
          Update your password to keep your Collabry account secure.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-violet-500/20 bg-violet-500/[0.06] p-4">
        <ShieldCheck
          size={20}
          className="mt-0.5 shrink-0 text-violet-300"
        />
        <div>
          <p className="text-sm font-medium text-gray-200">
            Password security
          </p>
          <p className="mt-1 text-xs leading-5 text-gray-400">
            Choose a password with at least 8 characters. You will need
            your current password to make this change.
          </p>
        </div>
      </div>

      {passwordError && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
          {passwordError}
        </div>
      )}

      {passwordSuccess && (
        <div className="space-y-3 rounded-xl border border-green-500/20 bg-green-500/10 p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-green-400">
            <CheckCircle2 size={18} />
            {passwordSuccess}
          </div>

          <p className="text-sm leading-6 text-green-300/80">
            You have been logged out for security. Please log in again
            using your new password.
          </p>
        </div>
      )}

      <form
        onSubmit={handleChangePassword}
        className="space-y-5 rounded-2xl border border-white/10 bg-white/[0.02] p-5"
      >
        {renderPasswordInput(
          'Current Password',
          'current-password',
          currentPassword,
          setCurrentPassword,
          showCurrentPassword,
          () => setShowCurrentPassword((value) => !value),
          changingPassword,
          'Enter your current password',
        )}

        {renderPasswordInput(
          'New Password',
          'new-password',
          newPassword,
          setNewPassword,
          showNewPassword,
          () => setShowNewPassword((value) => !value),
          changingPassword,
          'Enter your new password',
        )}

        {renderPasswordInput(
          'Confirm New Password',
          'confirm-new-password',
          confirmNewPassword,
          setConfirmNewPassword,
          showConfirmPassword,
          () => setShowConfirmPassword((value) => !value),
          changingPassword,
          'Confirm your new password',
        )}

        <div className="flex items-start gap-2 text-xs text-gray-500">
          <KeyRound size={15} className="mt-0.5 shrink-0" />
          <p>
            Your password is securely hashed before it is stored. It is
            never displayed or stored as plain text.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-5">
          <button
            type="submit"
            disabled={changingPassword}
            className="flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {changingPassword ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <LockKeyhole size={16} />
            )}
            {changingPassword ? 'Changing Password...' : 'Change Password'}
          </button>

          <button
            type="button"
            onClick={resetPasswordForm}
            disabled={changingPassword}
            className="flex items-center gap-2 rounded-xl border border-white/10 px-5 py-2.5 text-sm font-medium text-gray-300 transition hover:bg-white/5 disabled:opacity-60"
          >
            <X size={16} />
            Clear
          </button>
        </div>
      </form>
    </div>
  );

  // Appearance section
  const renderAppearanceSection = () => {
    const themeOptions = [
      {
        id: 'light' as const,
        label: 'Light',
        description: 'A bright interface for daytime use.',
        icon: Sun,
      },
      {
        id: 'dark' as const,
        label: 'Dark',
        description: 'A darker interface that is easier on the eyes.',
        icon: Moon,
      },
      {
        id: 'system' as const,
        label: 'System',
        description: 'Automatically follow your device appearance.',
        icon: Monitor,
      },
    ];

    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-gray-100">
            Appearance
          </h2>
          <p className="mt-1 text-sm text-gray-400">
            Customize how Collabry looks on your device.
          </p>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-medium text-gray-200">
            Theme preference
          </h3>

          <div className="grid gap-4 sm:grid-cols-3">
            {themeOptions.map((option) => {
              const Icon = option.icon;
              const isSelected = themePreference === option.id;

              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => handleThemeChange(option.id)}
                  aria-pressed={isSelected}
                  className={`relative flex flex-col items-start gap-4 rounded-2xl border p-5 text-left transition ${
                    isSelected
                      ? 'border-violet-500/50 bg-violet-500/10'
                      : 'border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]'
                  }`}
                >
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                      isSelected
                        ? 'bg-violet-500/20 text-violet-300'
                        : 'bg-white/[0.05] text-gray-400'
                    }`}
                  >
                    <Icon size={21} />
                  </div>

                  <div>
                    <p className="font-semibold text-gray-100">
                      {option.label}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-gray-400">
                      {option.description}
                    </p>
                  </div>

                  {isSelected && (
                    <div className="absolute right-4 top-4 text-violet-400">
                      <CheckCircle2 size={19} />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4">
          <Palette
            size={19}
            className="mt-0.5 shrink-0 text-violet-300"
          />
          <div>
            <p className="text-sm font-medium text-gray-200">
              Your appearance preference
            </p>
            <p className="mt-1 text-sm leading-6 text-gray-400">
              {themePreference === 'system'
                ? 'Collabry will automatically match your device theme.'
                : `Collabry is currently using the ${themePreference} theme.`}
            </p>
          </div>
        </div>
      </div>
    );
  };

  const renderPlaceholderSection = () => {
    const sectionDetails = {
      notifications: {
        icon: Bell,
        title: 'Notifications',
        description:
          'Choose how and when Collabry notifies you about activity.',
        message:
          'Notification preferences will be implemented here.',
      },
      workspace: {
        icon: Users,
        title: 'Workspace',
        description:
          'Manage your workspace preferences and team settings.',
        message:
          'Workspace settings and role-based management options will be implemented here.',
      },
    } as const;

    if (
      activeSection === 'profile' ||
      activeSection === 'security' ||
      activeSection === 'appearance'
    ) {
      return null;
    }

    const details = sectionDetails[activeSection];
    const SectionIcon = details.icon;

    return (
      <div className="flex min-h-[340px] flex-col items-center justify-center rounded-2xl border border-white/10 bg-white/[0.02] px-6 py-12 text-center">
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-violet-500/20 bg-violet-500/10 text-violet-300">
          <SectionIcon size={28} />
        </div>

        <h2 className="text-xl font-semibold text-gray-100">
          {details.title}
        </h2>

        <p className="mt-2 max-w-md text-sm leading-6 text-gray-400">
          {details.description}
        </p>

        <div className="mt-6 rounded-xl border border-white/10 bg-white/[0.03] px-5 py-4">
          <p className="text-sm text-gray-300">
            {details.message}
          </p>
          <p className="mt-2 text-xs text-gray-500">
            This section is planned for the next implementation step.
          </p>
        </div>
      </div>
    );
  };

  return (
    <section className="min-h-full space-y-7 pb-8">
      <div>
        <div className="mb-2 flex items-center gap-2 text-sm text-violet-300">
          <Settings size={16} />
          <span>Preferences</span>
        </div>

        <h1 className="text-3xl font-bold tracking-tight text-gray-100">
          Settings
        </h1>

        <p className="mt-2 text-sm text-gray-400">
          Manage your account, preferences and workspace settings.
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="rounded-2xl border border-white/10 bg-[#171b27] p-3">
          <div className="px-3 pb-3 pt-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
              General Settings
            </p>
          </div>

          <nav className="space-y-1">
            {settingsNavigation.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveSection(item.id);
                    setError('');
                    setSuccess('');
                    setPasswordError('');
                    setPasswordSuccess('');
                    setEditing(false);
                  }}
                  className={`group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition ${
                    isActive
                      ? 'border border-violet-500/20 bg-violet-500/10 text-violet-300'
                      : 'border border-transparent text-gray-400 hover:bg-white/[0.04] hover:text-gray-200'
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      isActive
                        ? 'bg-violet-500/15'
                        : 'bg-white/[0.04] group-hover:bg-white/[0.07]'
                    }`}
                  >
                    <Icon size={18} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      {item.label}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {item.description}
                    </p>
                  </div>

                  <ChevronRight
                    size={16}
                    className={`shrink-0 transition ${
                      isActive
                        ? 'text-violet-300'
                        : 'text-gray-600 group-hover:text-gray-400'
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          <div className="mt-4 border-t border-white/10 px-3 pt-4">
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <ShieldCheck size={14} />
              <span>Account preferences</span>
            </div>
          </div>
        </aside>

        <main className="min-w-0 rounded-2xl border border-white/10 bg-[#171b27] p-5 sm:p-7">
          <div className="mb-6 border-b border-white/10 pb-5">
            <p className="mb-1 text-xs font-medium uppercase tracking-wider text-violet-300">
              Settings / {activeNavigation?.label}
            </p>

            <h2 className="text-2xl font-semibold text-gray-100">
              {activeNavigation?.label}
            </h2>

            <p className="mt-2 text-sm text-gray-400">
              {activeNavigation?.description}
            </p>
          </div>

          {activeSection === 'profile'
            ? renderProfileSection()
            : activeSection === 'security'
              ? renderSecuritySection()
              : activeSection === 'appearance'
                ? renderAppearanceSection()
                : renderPlaceholderSection()}
        </main>
      </div>
    </section>
  );
}

export default SettingsPage;
