
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

import {
  Users,
  Mail,
  ShieldCheck,
  RefreshCw,
  UserPlus,
  Trash2,
  X,
  Check,
  AlertTriangle,
  Crown,
  Eye,
  UserRound,
  Send,
  Inbox,
  Clock,
  CalendarDays,
  CheckCircle2,
  XCircle,
  Ban,
  Search,
  UsersRound,
  Shield,
} from 'lucide-react';

import {
  getWorkspaceMembers,
  addWorkspaceMember,
  updateWorkspaceMemberRole,
  removeWorkspaceMember,
  type WorkspaceMember,
  type WorkspaceRole,
  type ApiWorkspace,
} from '../Api/workspacesApi';

import {
  createWorkspaceInvitation,
  getWorkspaceInvitations,
  getReceivedInvitations,
  acceptWorkspaceInvitation,
  rejectWorkspaceInvitation,
  cancelWorkspaceInvitation,
  type InvitationRole,
  type InvitationStatus,
  type WorkspaceInvitation,
} from '../Api/invitationsApi';

interface TeamPageContext {
  selectedWorkspaceId: number | null;
  activeWorkspace: ApiWorkspace | null;
  refreshWorkspaces: (
    preferredWorkspaceId?: number,
  ) => Promise<ApiWorkspace[]>;
}

interface MemberToRemove {
  userId: number;
  name: string;
}

function formatDate(date: string): string {
  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return 'Date unavailable';
  }

  return parsedDate.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getInvitationStatusStyle(status: InvitationStatus) {
  switch (status) {
    case 'PENDING':
      return 'border-amber-200 bg-amber-50 text-amber-700';
    case 'ACCEPTED':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700';
    case 'REJECTED':
      return 'border-rose-200 bg-rose-50 text-rose-700';
    case 'EXPIRED':
      return 'border-slate-200 bg-slate-100 text-slate-600';
    case 'CANCELLED':
      return 'border-slate-200 bg-slate-100 text-slate-500';
    default:
      return 'border-slate-200 bg-slate-100 text-slate-600';
  }
}

function getInvitationStatusIcon(status: InvitationStatus) {
  switch (status) {
    case 'PENDING':
      return <Clock size={13} />;
    case 'ACCEPTED':
      return <CheckCircle2 size={13} />;
    case 'REJECTED':
      return <XCircle size={13} />;
    case 'EXPIRED':
      return <Clock size={13} />;
    case 'CANCELLED':
      return <Ban size={13} />;
    default:
      return null;
  }
}

function TeamPage() {
  const {
    selectedWorkspaceId,
    activeWorkspace,
    refreshWorkspaces,
  } = useOutletContext<TeamPageContext>();

  const { user } = useAuth();

  const isAdmin = activeWorkspace?.role === 'ADMIN';

  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [loading, setLoading] = useState(false);

  const [invitations, setInvitations] = useState<WorkspaceInvitation[]>([]);
  const [invitationLoading, setInvitationLoading] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [memberSearch, setMemberSearch] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState<WorkspaceRole>('MEMBER');

  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<InvitationRole>('MEMBER');

  const [memberToRemove, setMemberToRemove] = useState<MemberToRemove | null>(null);
  const [invitationToCancel, setInvitationToCancel] = useState<WorkspaceInvitation | null>(null);

  const [adding, setAdding] = useState(false);
  const [sendingInvitation, setSendingInvitation] = useState(false);
  const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);
  const [removingUserId, setRemovingUserId] = useState<number | null>(null);
  const [cancellingInvitationId, setCancellingInvitationId] = useState<number | null>(null);
  const [respondingInvitationId, setRespondingInvitationId] = useState<number | null>(null);

  const [responseAction, setResponseAction] = useState<'accept' | 'reject' | null>(null);

  useEffect(() => {
    if (!success) return;

    const timeoutId = window.setTimeout(() => setSuccess(''), 3000);
    return () => window.clearTimeout(timeoutId);
  }, [success]);

  const loadMembers = useCallback(async () => {
    if (selectedWorkspaceId === null) {
      setMembers([]);
      return;
    }

    try {
      setLoading(true);
      setError('');

      const response = await getWorkspaceMembers(selectedWorkspaceId);

      // getWorkspaceMembers returns WorkspaceMember[] directly.
      setMembers(Array.isArray(response) ? response : []);
    } catch (err) {
      setMembers([]);
      setError(
        err instanceof Error ? err.message : 'Failed to load workspace members.',
      );
    } finally {
      setLoading(false);
    }
  }, [selectedWorkspaceId]);

  const loadInvitations = useCallback(async () => {
    if (isAdmin && selectedWorkspaceId === null) {
      setInvitations([]);
      return;
    }

    try {
      setInvitationLoading(true);

      const response = isAdmin
        ? await getWorkspaceInvitations(selectedWorkspaceId as number)
        : await getReceivedInvitations();

      setInvitations(response);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load invitations.',
      );
    } finally {
      setInvitationLoading(false);
    }
  }, [selectedWorkspaceId, isAdmin]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  useEffect(() => {
    void loadInvitations();
  }, [loadInvitations]);

  const handleRefresh = () => {
    void loadMembers();
    void loadInvitations();
  };

  const handleAddMember = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (selectedWorkspaceId === null || !isAdmin) return;

    try {
      setAdding(true);
      setError('');
      setSuccess('');

      await addWorkspaceMember(
        selectedWorkspaceId,
        memberEmail.trim(),
        memberRole,
      );

      setSuccess('Team member added successfully!');
      setMemberEmail('');
      setMemberRole('MEMBER');
      setShowAddModal(false);

      await loadMembers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to add team member.',
      );
    } finally {
      setAdding(false);
    }
  };

  const handleSendInvitation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (selectedWorkspaceId === null || !isAdmin) return;

    try {
      setSendingInvitation(true);
      setError('');
      setSuccess('');

      const response = await createWorkspaceInvitation(
        selectedWorkspaceId,
        inviteEmail.trim(),
        inviteRole,
      );

      setSuccess(response.message);
      setInviteEmail('');
      setInviteRole('MEMBER');
      setShowInviteModal(false);

      await loadInvitations();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to send workspace invitation.',
      );
    } finally {
      setSendingInvitation(false);
    }
  };

  const handleRoleChange = async (userId: number, role: WorkspaceRole) => {
    if (
      selectedWorkspaceId === null ||
      !isAdmin ||
      user?.id === userId
    ) {
      return;
    }

    try {
      setUpdatingUserId(userId);
      setError('');
      setSuccess('');

      await updateWorkspaceMemberRole(selectedWorkspaceId, userId, role);

      setSuccess('Member role updated successfully.');
      await loadMembers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to update member role.',
      );
    } finally {
      setUpdatingUserId(null);
    }
  };

  const openRemoveConfirmation = (userId: number, name: string) => {
    if (!isAdmin || user?.id === userId) return;
    setMemberToRemove({ userId, name });
  };

  const confirmRemoveMember = async () => {
    if (
      selectedWorkspaceId === null ||
      !memberToRemove ||
      !isAdmin ||
      user?.id === memberToRemove.userId
    ) {
      return;
    }

    const { userId, name } = memberToRemove;

    try {
      setRemovingUserId(userId);
      setError('');
      setSuccess('');

      await removeWorkspaceMember(selectedWorkspaceId, userId);

      setMemberToRemove(null);
      setSuccess(`${name} has been removed from the workspace.`);

      await loadMembers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to remove team member.',
      );
    } finally {
      setRemovingUserId(null);
    }
  };

  const confirmCancelInvitation = async () => {
    if (
      selectedWorkspaceId === null ||
      !invitationToCancel ||
      !isAdmin
    ) {
      return;
    }

    const invitationId = invitationToCancel.id;

    try {
      setCancellingInvitationId(invitationId);
      setError('');
      setSuccess('');

      const response = await cancelWorkspaceInvitation(
        selectedWorkspaceId,
        invitationId,
      );

      setInvitationToCancel(null);
      setSuccess(response.message);

      await loadInvitations();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to cancel invitation.',
      );
    } finally {
      setCancellingInvitationId(null);
    }
  };

  const handleInvitationResponse = async (
    invitationId: number,
    action: 'accept' | 'reject',
  ) => {
    if (respondingInvitationId !== null) return;

    try {
      setRespondingInvitationId(invitationId);
      setResponseAction(action);
      setError('');
      setSuccess('');

      if (action === 'accept') {
        const response = await acceptWorkspaceInvitation(invitationId);

        setSuccess(response.message);
        await refreshWorkspaces(response.workspaceId);

        const updatedInvitations = await getReceivedInvitations();
        setInvitations(updatedInvitations);
      } else {
        const response = await rejectWorkspaceInvitation(invitationId);

        setSuccess(response.message);
        await loadInvitations();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : `Failed to ${action} invitation.`,
      );
    } finally {
      setRespondingInvitationId(null);
      setResponseAction(null);
    }
  };

  const getRoleStyle = (role: WorkspaceRole) => {
    switch (role) {
      case 'ADMIN':
        return 'border-emerald-200 bg-emerald-50 text-emerald-700';
      case 'MEMBER':
        return 'border-blue-200 bg-blue-50 text-blue-700';
      default:
        return 'border-slate-200 bg-slate-100 text-slate-600';
    }
  };

  const getRoleIcon = (role: WorkspaceRole) => {
    switch (role) {
      case 'ADMIN':
        return <Crown size={14} />;
      case 'MEMBER':
        return <UserRound size={14} />;
      default:
        return <Eye size={14} />;
    }
  };

  const filteredMembers = useMemo(() => {
    const query = memberSearch.trim().toLowerCase();

    if (!query) return members;

    return members.filter((member) =>
      member.name.toLowerCase().includes(query) ||
      member.email.toLowerCase().includes(query) ||
      member.role.toLowerCase().includes(query),
    );
  }, [members, memberSearch]);

  const adminCount = members.filter((member) => member.role === 'ADMIN').length;
  const regularMemberCount = members.filter((member) => member.role === 'MEMBER').length;
  const viewerCount = members.filter((member) => member.role === 'VIEWER').length;
  const pendingInvitationCount = invitations.filter(
    (invitation) => invitation.status === 'PENDING',
  ).length;

  const stats = [
    {
      label: 'Total Members',
      value: members.length,
      detail: 'People in this workspace',
      icon: UsersRound,
      iconStyle: 'bg-violet-50 text-violet-600',
      accent: 'border-l-violet-500',
    },
    {
      label: 'Administrators',
      value: adminCount,
      detail: 'Workspace administrators',
      icon: ShieldCheck,
      iconStyle: 'bg-emerald-50 text-emerald-600',
      accent: 'border-l-emerald-500',
    },
    {
      label: 'Team Members',
      value: regularMemberCount + viewerCount,
      detail: `${regularMemberCount} members · ${viewerCount} viewers`,
      icon: Users,
      iconStyle: 'bg-blue-50 text-blue-600',
      accent: 'border-l-blue-500',
    },
    {
      label: 'Pending Invites',
      value: pendingInvitationCount,
      detail: 'Awaiting a response',
      icon: Mail,
      iconStyle: 'bg-amber-50 text-amber-600',
      accent: 'border-l-amber-500',
    },
  ];

  const closeModal = (modal: 'add' | 'invite') => {
    if (modal === 'add' && !adding) setShowAddModal(false);
    if (modal === 'invite' && !sendingInvitation) setShowInviteModal(false);
  };

  return (
    <section className="team-page mx-auto w-full max-w-7xl space-y-7 pb-8">

      <style>{`
        .team-page .team-stat-card,
        .team-page .team-member-card,
        .team-page .team-invitation-card {
          transition:
            transform .24s cubic-bezier(.2, .8, .2, 1),
            box-shadow .24s cubic-bezier(.2, .8, .2, 1),
            border-color .2s ease,
            background-color .2s ease;
          will-change: transform;
        }

        .team-page .team-stat-card:hover,
        .team-page .team-member-card:hover,
        .team-page .team-invitation-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 14px 30px rgba(15, 23, 42, .09);
        }

        .team-page button,
        .team-page input,
        .team-page select {
          transition:
            color .18s ease,
            background-color .18s ease,
            border-color .18s ease,
            box-shadow .18s ease,
            transform .18s ease,
            opacity .18s ease;
        }

        .team-page button:not(:disabled):active {
          transform: scale(.98);
        }

        .team-page button:focus-visible,
        .team-page input:focus-visible,
        .team-page select:focus-visible {
          outline: none;
          box-shadow: 0 0 0 3px rgba(16, 185, 129, .18);
        }

        .team-page input:not(:disabled):hover {
          border-color: #a7f3d0;
        }

        .team-page .team-select {
          appearance: none;
          -webkit-appearance: none;
          width: 100%;
          min-height: 44px;
          padding: 10px 44px 10px 14px;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          color: #334155;
          font-size: 13px;
          font-weight: 600;
          background-color: #f8fafc;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 14px center;
          background-size: 16px;
          cursor: pointer;
          box-shadow: 0 1px 2px rgba(15, 23, 42, .03);
        }

        .team-page .team-select:hover:not(:disabled) {
          border-color: #6ee7b7;
          background-color: #f0fdf4;
          box-shadow: 0 2px 7px rgba(16, 185, 129, .08);
        }

        .team-page .team-select:focus {
          border-color: #10b981;
          background-color: #ffffff;
          box-shadow: 0 0 0 3px rgba(16, 185, 129, .14);
        }

        .team-page .team-select:active:not(:disabled) {
          border-color: #059669;
        }

        .team-page .team-select:disabled {
          cursor: not-allowed;
          opacity: .55;
          box-shadow: none;
        }

        .team-page .team-select option {
          padding: 12px;
          color: #334155;
          background-color: #ffffff;
          font-weight: 500;
        }

        .team-page .team-modal-backdrop {
          animation: teamBackdropIn .2s ease both;
        }

        .team-page .team-modal-panel {
          animation: teamModalIn .26s cubic-bezier(.2, .8, .2, 1) both;
          transform-origin: center;
        }

        .team-page [role="status"] {
          animation: teamToastIn .3s cubic-bezier(.2, .8, .2, 1) both;
        }

        .team-page [role="alert"] {
          animation: teamFeedbackIn .22s ease-out both;
        }

        @keyframes teamBackdropIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes teamModalIn {
          from {
            opacity: 0;
            transform: translateY(16px) scale(.975);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes teamToastIn {
          from {
            opacity: 0;
            transform: translateY(-10px) translateX(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0) translateX(0);
          }
        }

        @keyframes teamFeedbackIn {
          from {
            opacity: 0;
            transform: translateY(-5px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .team-page *,
          .team-page *::before,
          .team-page *::after {
            animation-duration: .01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: .01ms !important;
            scroll-behavior: auto !important;
          }

          .team-page .team-stat-card,
          .team-page .team-member-card,
          .team-page .team-invitation-card {
            will-change: auto;
          }
        }

        html[data-theme="dark"] .team-page .bg-white {
          background-color: #171b27;
        }

        html[data-theme="dark"] .team-page .bg-slate-50,
        html[data-theme="dark"] .team-page .bg-slate-100 {
          background-color: #202635;
        }

        html[data-theme="dark"] .team-page .text-slate-900 {
          color: #f1f5f9;
        }

        html[data-theme="dark"] .team-page .text-slate-800,
        html[data-theme="dark"] .team-page .text-slate-700 {
          color: #e2e8f0;
        }

        html[data-theme="dark"] .team-page .text-slate-600,
        html[data-theme="dark"] .team-page .text-slate-500 {
          color: #a1aab9;
        }

        html[data-theme="dark"] .team-page .text-slate-400 {
          color: #8490a3;
        }

        html[data-theme="dark"] .team-page .border-slate-100 {
          border-color: #30394b;
        }

        html[data-theme="dark"] .team-page .border-slate-200,
        html[data-theme="dark"] .team-page .border-slate-300 {
          border-color: #3b465a;
        }

        html[data-theme="dark"] .team-page .border-emerald-100 {
          border-color: #065f46;
        }

        html[data-theme="dark"] .team-page .bg-emerald-50,
        html[data-theme="dark"] .team-page [class~="bg-emerald-50/70"] {
          background-color: #123b32;
        }

        html[data-theme="dark"] .team-page .text-emerald-700,
        html[data-theme="dark"] .team-page .text-emerald-800 {
          color: #a7f3d0;
        }

        html[data-theme="dark"] .team-page .border-emerald-200 {
          border-color: #047857;
        }

        html[data-theme="dark"] .team-page .bg-blue-50 {
          background-color: #172b4d;
        }

        html[data-theme="dark"] .team-page .text-blue-700 {
          color: #bfdbfe;
        }

        html[data-theme="dark"] .team-page .border-blue-200 {
          border-color: #1d4ed8;
        }

        html[data-theme="dark"] .team-page .bg-rose-50 {
          background-color: #451d2a;
        }

        html[data-theme="dark"] .team-page .bg-rose-100 {
          background-color: #642638;
        }

        html[data-theme="dark"] .team-page .text-rose-700,
        html[data-theme="dark"] .team-page .text-rose-600 {
          color: #fda4af;
        }

        html[data-theme="dark"] .team-page .border-rose-200 {
          border-color: #9f1239;
        }

        html[data-theme="dark"] .team-page .bg-amber-50 {
          background-color: #422f16;
        }

        html[data-theme="dark"] .team-page .text-amber-700 {
          color: #fcd34d;
        }

        html[data-theme="dark"] .team-page .border-amber-200 {
          border-color: #92400e;
        }

        html[data-theme="dark"] .team-page .bg-violet-50 {
          background-color: #30264d;
        }

        html[data-theme="dark"] .team-page .text-violet-600 {
          color: #c4b5fd;
        }

        html[data-theme="dark"] .team-page .border-violet-200 {
          border-color: #6d28d9;
        }

        html[data-theme="dark"] .team-page .hover\\:bg-slate-50:hover,
        html[data-theme="dark"] .team-page .hover\\:bg-slate-100:hover {
          background-color: #30394b;
        }

        html[data-theme="dark"] .team-page input,
        html[data-theme="dark"] .team-page select {
          color: #e2e8f0;
          background-color: #202635;
          border-color: #3b465a;
        }

        html[data-theme="dark"] .team-page input::placeholder {
          color: #8490a3;
        }

        html[data-theme="dark"] .team-page select option {
          color: #e2e8f0;
          background-color: #202635;
        }

        html[data-theme="dark"] .team-page .team-select {
          color: #e2e8f0;
          background-color: #202635;
          border-color: #3b465a;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23a1aab9' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
        }

        html[data-theme="dark"] .team-page .team-select:hover:not(:disabled) {
          border-color: #047857;
          background-color: #263447;
          box-shadow: 0 2px 8px rgba(16, 185, 129, .08);
        }

        html[data-theme="dark"] .team-page .team-select:focus {
          border-color: #10b981;
          background-color: #202635;
          box-shadow: 0 0 0 3px rgba(16, 185, 129, .18);
        }

        html[data-theme="dark"] .team-page .team-select option {
          color: #e2e8f0;
          background-color: #202635;
        }

        html[data-theme="dark"] .team-page .shadow-slate-200\\/60,
        html[data-theme="dark"] .team-page .shadow-slate-200\\/70 {
          --tw-shadow-color: rgb(0 0 0 / 0.25);
        }

        html[data-theme="dark"] .team-page .border-dashed {
          border-color: #3b465a;
        }

        html[data-theme="dark"] .team-page .team-stat-card:hover,
        html[data-theme="dark"] .team-page .team-member-card:hover,
        html[data-theme="dark"] .team-page .team-invitation-card:hover {
          box-shadow: 0 14px 30px rgba(0, 0, 0, .24);
        }


        /* Refined dark workspace styling: keep the original layout intact. */
        html[data-theme="dark"] .team-page .team-stat-card,
        html[data-theme="dark"] .team-page .team-member-card,
        html[data-theme="dark"] .team-page .team-invitation-card {
          background: linear-gradient(145deg, #171f2e 0%, #131b29 100%);
          border-color: #2d394b;
          box-shadow: 0 6px 18px rgba(0, 0, 0, .14);
        }

        html[data-theme="dark"] .team-page .team-member-card:hover,
        html[data-theme="dark"] .team-page .team-invitation-card:hover,
        html[data-theme="dark"] .team-page .team-stat-card:hover {
          border-color: #286653;
          box-shadow: 0 12px 26px rgba(0, 0, 0, .22), 0 0 0 1px rgba(16, 185, 129, .06);
          transform: translateY(-2px);
        }

        html[data-theme="dark"] .team-page .team-select {
          color-scheme: dark;
          background-color: #1b2636;
          border-color: #3b4a5e;
        }

        html[data-theme="dark"] .team-page .team-select option,
        html[data-theme="dark"] .team-page select option {
          color: #e5edf5;
          background: #172233;
        }

        html[data-theme="dark"] .team-page .team-select:focus-visible {
          border-color: #10b981;
          box-shadow: 0 0 0 3px rgba(16, 185, 129, .2);
        }

        html[data-theme="dark"] .team-page .team-modal-panel {
          background: #171f2e;
          border-color: #344155;
        }

        html[data-theme="dark"] .team-page .team-modal-panel input,
        html[data-theme="dark"] .team-page .team-modal-panel select {
          background-color: #202b3b;
          border-color: #3b4a5e;
        }

        html[data-theme="dark"] .team-page .team-modal-panel .bg-emerald-50\/70 {
          background-color: #123b32;
        }
      `}</style>

      {/* Page heading and primary actions */}
      <header className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-600">
            <Users size={17} />
            Workspace Management
            <span className="text-slate-300">/</span>
            <span className="font-medium text-slate-500">Team</span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Team Members
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
            Manage your workspace people, control access, and keep everyone connected.
          </p>

          {activeWorkspace && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm">
                <Users size={14} className="text-emerald-600" />
                {activeWorkspace.name}
              </span>

              <span className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${getRoleStyle(activeWorkspace.role)}`}>
                {getRoleIcon(activeWorkspace.role)}
                Your role: {activeWorkspace.role}
              </span>
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading || invitationLoading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading || invitationLoading ? 'animate-spin' : ''} />
            Refresh
          </button>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => setShowInviteModal(true)}
                disabled={selectedWorkspaceId === null}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-sm font-semibold text-emerald-700 shadow-sm transition hover:bg-emerald-50 disabled:opacity-50"
              >
                <Send size={16} />
                Invite Member
              </button>

              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                disabled={selectedWorkspaceId === null}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-500/15 transition hover:-translate-y-0.5 hover:bg-emerald-600 disabled:opacity-50"
              >
                <UserPlus size={17} />
                Add Member
              </button>
            </>
          )}
        </div>
      </header>

      {/* Feedback messages */}
      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5"
        >
          <div className="flex min-w-0 items-center gap-3">
            <AlertTriangle size={18} className="shrink-0 text-rose-600" />
            <p className="text-sm font-medium text-rose-700">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => setError('')}
            aria-label="Dismiss error"
            className="shrink-0 rounded-lg p-1 text-rose-600 transition hover:bg-rose-100"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {success && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 top-5 z-[100] flex w-[calc(100%-2.5rem)] max-w-sm items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-white p-4 shadow-xl shadow-slate-900/10"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <Check size={18} />
            </div>
            <p className="text-sm font-medium text-slate-800">{success}</p>
          </div>
          <button
            type="button"
            onClick={() => setSuccess('')}
            aria-label="Dismiss success notification"
            className="shrink-0 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* Workspace selection empty state */}
      {selectedWorkspaceId === null ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <Users size={30} />
          </div>
          <h2 className="mt-5 text-lg font-semibold text-slate-900">
            No workspace selected
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Select a workspace to manage its members and invitations.
          </p>
        </div>
      ) : (
        <>
          {/* Summary cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => {
              const Icon = stat.icon;

              return (
                <div
                  key={stat.label}
                  className={`team-stat-card rounded-2xl border border-slate-200 border-l-4 ${stat.accent} bg-white p-5 shadow-sm`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-500">
                        {stat.label}
                      </p>
                      <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                        {stat.value}
                      </p>
                      <p className="mt-1.5 text-xs text-slate-500">
                        {stat.detail}
                      </p>
                    </div>

                    <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${stat.iconStyle}`}>
                      <Icon size={21} />
                    </div>
                  </div>
                </div>
              );
            })}
          </section>

          {/* Members directory */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                    <UsersRound size={18} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Workspace People
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {members.length} {members.length === 1 ? 'person has' : 'people have'} access to this workspace
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative w-full sm:w-72">
                  <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={memberSearch}
                    onChange={(event) => setMemberSearch(event.target.value)}
                    placeholder="Search name, email or role..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                  />
                </div>
                <span className="inline-flex items-center justify-center rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600">
                  {filteredMembers.length} of {members.length} members
                </span>
              </div>
            </div>

            <div className="p-5 sm:p-6">
              {loading && members.length === 0 ? (
                <div className="flex items-center justify-center gap-3 py-16 text-sm text-slate-500">
                  <RefreshCw size={19} className="animate-spin text-emerald-600" />
                  Loading team members...
                </div>
              ) : members.length === 0 ? (
                <div className="py-12 text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                    <Users size={29} />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-slate-900">
                    No team members found
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                    Your workspace team will appear here. Add your first member or send an invitation to get started.
                  </p>

                  {isAdmin && (
                    <div className="mt-5 flex flex-wrap justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => setShowInviteModal(true)}
                        className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 px-4 py-2.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50"
                      >
                        <Send size={15} />
                        Invite Member
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAddModal(true)}
                        className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-600"
                      >
                        <UserPlus size={15} />
                        Add Member
                      </button>
                    </div>
                  )}
                </div>
              ) : filteredMembers.length === 0 ? (
                <div className="py-12 text-center">
                  <Search size={28} className="mx-auto text-slate-400" />
                  <h3 className="mt-3 font-semibold text-slate-900">
                    No matching members
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Try another name, email address, or role.
                  </p>
                  <button
                    type="button"
                    onClick={() => setMemberSearch('')}
                    className="mt-4 text-sm font-semibold text-emerald-600 hover:text-emerald-700"
                  >
                    Clear search
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
                  {filteredMembers.map((member) => {
                    const isCurrentUser = user?.id === member.userId;

                    return (
                      <article
                        key={member.userId}
                        className="team-member-card rounded-2xl border border-slate-200 bg-white p-5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-lg font-bold text-emerald-600">
                              {member.name.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="truncate text-sm font-bold text-slate-900">
                                  {member.name}
                                </h3>
                                {isCurrentUser && (
                                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                    YOU
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 truncate text-xs text-slate-500">
                                {member.email}
                              </p>
                            </div>
                          </div>
                          <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold ${getRoleStyle(member.role)}`}>
                            {getRoleIcon(member.role)}
                            {member.role}
                          </span>
                        </div>

                        <div className="mt-5 border-t border-slate-100 pt-4">
                          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <Shield size={14} className="text-slate-400" />
                            Workspace permissions
                          </div>

                          {isAdmin ? (
                            <>
                              <select
                                id={`role-${member.userId}`}
                                value={member.role}
                                disabled={
                                  isCurrentUser ||
                                  updatingUserId === member.userId ||
                                  removingUserId === member.userId
                                }
                                onChange={(event) =>
                                  void handleRoleChange(
                                    member.userId,
                                    event.target.value as WorkspaceRole,
                                  )
                                }
                                className="team-select disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <option value="ADMIN">Administrator</option>
                                <option value="MEMBER">Member</option>
                                <option value="VIEWER">Viewer</option>
                              </select>

                              {isCurrentUser && (
                                <p className="mt-2 text-[11px] text-slate-500">
                                  You cannot change your own role.
                                </p>
                              )}

                              {updatingUserId === member.userId && (
                                <p className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                                  <RefreshCw size={12} className="animate-spin" />
                                  Updating role...
                                </p>
                              )}
                            </>
                          ) : (
                            <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-3 text-xs text-slate-500">
                              Role management is available to workspace administrators.
                            </div>
                          )}
                        </div>

                        {isAdmin && (
                          <div className="mt-4 border-t border-slate-100 pt-4">
                            <button
                              type="button"
                              onClick={() => openRemoveConfirmation(member.userId, member.name)}
                              disabled={
                                isCurrentUser ||
                                removingUserId === member.userId ||
                                updatingUserId === member.userId
                              }
                              className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-600 transition hover:border-rose-300 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {removingUserId === member.userId ? (
                                <>
                                  <RefreshCw size={14} className="animate-spin" />
                                  Removing...
                                </>
                              ) : (
                                <>
                                  <Trash2 size={14} />
                                  {isCurrentUser ? 'You cannot remove yourself' : 'Remove Member'}
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </>
      )}

      {/* Invitations */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              {isAdmin ? <Send size={19} /> : <Inbox size={19} />}
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {isAdmin ? 'Sent Invitations' : 'Received Invitations'}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {isAdmin
                  ? 'Track invitations sent to people joining your workspace.'
                  : 'Review invitations sent to you by workspace administrators.'}
              </p>
            </div>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowInviteModal(true)}
              disabled={selectedWorkspaceId === null}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-50"
            >
              <Send size={15} />
              Send Invitation
            </button>
          )}
        </div>

        <div className="p-5 sm:p-6">
          {invitationLoading && invitations.length === 0 ? (
            <div className="flex items-center justify-center gap-3 py-12 text-sm text-slate-500">
              <RefreshCw size={18} className="animate-spin text-emerald-600" />
              Loading invitations...
            </div>
          ) : invitations.length === 0 ? (
            <div className="py-10 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                {isAdmin ? <Mail size={25} /> : <Inbox size={25} />}
              </div>
              <h3 className="mt-4 font-semibold text-slate-900">
                {isAdmin ? 'No invitations sent yet' : 'No invitations received'}
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                {isAdmin
                  ? 'Invite registered Collabry users to join your workspace. Their invitations will appear here.'
                  : 'When someone invites you to a workspace, you will be able to review and respond here.'}
              </p>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowInviteModal(true)}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-600"
                >
                  <Send size={15} />
                  Invite Someone
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {invitations.map((invitation) => {
                const recipient = invitation.invitedUser;
                const inviter = invitation.inviter;
                const workspace = invitation.workspace;
                const isPending = invitation.status === 'PENDING';
                const isResponding = respondingInvitationId === invitation.id;

                return (
                  <article
                    key={invitation.id}
                    className="team-invitation-card rounded-2xl border border-slate-200 bg-white p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                          {isAdmin ? <Mail size={20} /> : <Users size={20} />}
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-bold text-slate-900">
                            {isAdmin
                              ? recipient?.name ?? 'Invited user'
                              : workspace?.name ?? 'Workspace invitation'}
                          </h3>
                          <p className="mt-1 truncate text-xs text-slate-500">
                            {isAdmin
                              ? recipient?.email ?? `User #${invitation.invitedUserId}`
                              : inviter
                                ? `Invited by ${inviter.name}`
                                : 'Workspace invitation'}
                          </p>
                        </div>
                      </div>

                      <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold ${getInvitationStatusStyle(invitation.status)}`}>
                        {getInvitationStatusIcon(invitation.status)}
                        {invitation.status}
                      </span>
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-3 border-y border-slate-100 py-4">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Assigned Role
                        </p>
                        <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                          <UserRound size={12} />
                          {invitation.role}
                        </span>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Sent On
                        </p>
                        <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-slate-700">
                          <CalendarDays size={13} className="text-slate-400" />
                          {formatDate(invitation.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-3">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <Clock size={14} className="shrink-0 text-slate-400" />
                        Expires on
                      </div>
                      <span className="text-xs font-semibold text-slate-700">
                        {formatDate(invitation.expiresAt)}
                      </span>
                    </div>

                    {isAdmin && isPending && (
                      <button
                        type="button"
                        onClick={() => setInvitationToCancel(invitation)}
                        disabled={cancellingInvitationId === invitation.id}
                        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-100 disabled:opacity-50"
                      >
                        {cancellingInvitationId === invitation.id ? (
                          <>
                            <RefreshCw size={14} className="animate-spin" />
                            Cancelling...
                          </>
                        ) : (
                          <>
                            <X size={15} />
                            Cancel Invitation
                          </>
                        )}
                      </button>
                    )}

                    {!isAdmin && isPending && (
                      <div className="mt-4 grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => void handleInvitationResponse(invitation.id, 'reject')}
                          disabled={isResponding}
                          className="flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-3 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                        >
                          {isResponding && responseAction === 'reject' ? (
                            <RefreshCw size={14} className="animate-spin" />
                          ) : (
                            <X size={15} />
                          )}
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleInvitationResponse(invitation.id, 'accept')}
                          disabled={isResponding}
                          className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-50"
                        >
                          {isResponding && responseAction === 'accept' ? (
                            <RefreshCw size={14} className="animate-spin" />
                          ) : (
                            <Check size={15} />
                          )}
                          Accept
                        </button>
                      </div>
                    )}

                    {!isAdmin && !isPending && (
                      <p className="mt-4 text-xs text-slate-500">
                        This invitation has already been processed.
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Add Member Modal */}
      {showAddModal && isAdmin && (
        <div
          className="team-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal('add');
          }}
        >
          <div className="team-modal-panel w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/20">
            <div className="flex items-start justify-between border-b border-slate-100 p-6">
              <div>
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <UserPlus size={21} />
                </div>
                <h2 className="text-xl font-bold text-slate-900">Add Team Member</h2>
                <p className="mt-1 text-sm leading-5 text-slate-500">
                  Directly add an existing Collabry user to your workspace.
                </p>
              </div>
              <button
                type="button"
                onClick={() => closeModal('add')}
                disabled={adding}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddMember} className="space-y-5 p-6">
              <div>
                <label htmlFor="member-email" className="mb-2 block text-sm font-semibold text-slate-700">
                  Email Address
                </label>
                <input
                  id="member-email"
                  type="email"
                  required
                  value={memberEmail}
                  onChange={(event) => setMemberEmail(event.target.value)}
                  placeholder="member@example.com"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
                <p className="mt-2 text-xs text-slate-500">
                  The user must already have a Collabry account.
                </p>
              </div>

              <div>
                <label htmlFor="member-role" className="mb-2 block text-sm font-semibold text-slate-700">
                  Workspace Role
                </label>
                <select
                  id="member-role"
                  value={memberRole}
                  onChange={(event) => setMemberRole(event.target.value as WorkspaceRole)}
                  className="team-select"
                >
                  <option value="MEMBER">Member</option>
                  <option value="VIEWER">Viewer</option>
                </select>

                <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <ShieldCheck size={14} className="text-emerald-600" />
                    Role permissions
                  </div>
                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    Members can collaborate in the workspace. Viewers have read-only access, subject to backend permissions. Admin access can only be assigned separately by an existing admin.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => closeModal('add')}
                  disabled={adding}
                  className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adding || !memberEmail.trim()}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {adding ? (
                    <>
                      <RefreshCw size={16} className="animate-spin" />
                      Adding...
                    </>
                  ) : (
                    <>
                      <UserPlus size={16} />
                      Add Member
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invite Member Modal */}
      {showInviteModal && isAdmin && (
        <div
          className="team-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal('invite');
          }}
        >
          <div className="team-modal-panel w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/20">
            <div className="flex items-start justify-between border-b border-slate-100 p-6">
              <div>
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <Send size={21} />
                </div>
                <h2 className="text-xl font-bold text-slate-900">Invite Team Member</h2>
                <p className="mt-1 text-sm leading-5 text-slate-500">
                  Send an invitation to join this workspace.
                </p>
              </div>
              <button
                type="button"
                onClick={() => closeModal('invite')}
                disabled={sendingInvitation}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSendInvitation} className="space-y-5 p-6">
              <div>
                <label htmlFor="invite-email" className="mb-2 block text-sm font-semibold text-slate-700">
                  Email Address
                </label>
                <input
                  id="invite-email"
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(event) => setInviteEmail(event.target.value)}
                  placeholder="colleague@example.com"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
                <p className="mt-2 text-xs text-slate-500">
                  Enter the email address associated with the user's Collabry account.
                </p>
              </div>

              <div>
                <label htmlFor="invite-role" className="mb-2 block text-sm font-semibold text-slate-700">
                  Workspace Role
                </label>
                <select
                  id="invite-role"
                  value={inviteRole}
                  onChange={(event) => setInviteRole(event.target.value as InvitationRole)}
                  className="team-select"
                >
                  <option value="MEMBER">Member</option>
                  <option value="VIEWER">Viewer</option>
                </select>
              </div>

              <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-4">
                <div className="flex items-start gap-2">
                  <ShieldCheck size={17} className="mt-0.5 shrink-0 text-emerald-600" />
                  <div>
                    <p className="text-sm font-semibold text-emerald-800">Invitation details</p>
                    <p className="mt-1 text-xs leading-5 text-emerald-700">
                      The recipient can accept or reject this invitation from their Collabry account. The selected role will be assigned when they accept.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => closeModal('invite')}
                  disabled={sendingInvitation}
                  className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingInvitation || !inviteEmail.trim()}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {sendingInvitation ? (
                    <>
                      <RefreshCw size={16} className="animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Send size={16} />
                      Send Invitation
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Remove Member Confirmation */}
      {memberToRemove && (
        <div className="team-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="team-modal-panel w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl shadow-slate-900/20">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <AlertTriangle size={23} />
            </div>
            <h2 className="mt-4 text-xl font-bold text-slate-900">
              Remove Team Member?
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Are you sure you want to remove{' '}
              <span className="font-semibold text-slate-900">{memberToRemove.name}</span>{' '}
              from this workspace? They will lose access to its resources.
            </p>
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setMemberToRemove(null)}
                disabled={removingUserId !== null}
                className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Keep Member
              </button>
              <button
                type="button"
                onClick={() => void confirmRemoveMember()}
                disabled={removingUserId !== null}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-rose-600 disabled:opacity-50"
              >
                {removingUserId !== null ? (
                  <>
                    <RefreshCw size={15} className="animate-spin" />
                    Removing...
                  </>
                ) : (
                  <>
                    <Trash2 size={15} />
                    Remove Member
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Invitation Confirmation */}
      {invitationToCancel && (
        <div className="team-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="team-modal-panel w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl shadow-slate-900/20">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <AlertTriangle size={23} />
            </div>
            <h2 className="mt-4 text-xl font-bold text-slate-900">
              Cancel Invitation?
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Are you sure you want to cancel the invitation sent to{' '}
              <span className="font-semibold text-slate-900">
                {invitationToCancel.invitedUser?.email ?? 'this user'}
              </span>
              ? The recipient will no longer be able to accept it.
            </p>
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setInvitationToCancel(null)}
                disabled={cancellingInvitationId !== null}
                className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Keep Invitation
              </button>
              <button
                type="button"
                onClick={() => void confirmCancelInvitation()}
                disabled={cancellingInvitationId !== null}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-rose-600 disabled:opacity-50"
              >
                {cancellingInvitationId !== null ? (
                  <>
                    <RefreshCw size={15} className="animate-spin" />
                    Cancelling...
                  </>
                ) : (
                  <>
                    <X size={15} />
                    Confirm Cancellation
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default TeamPage;
