import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  X,
  FolderKanban,
  ClipboardList,
  Users,
  Info,
  Loader2,
  Inbox,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../Api/apiClient';

type NotificationType = 'INVITATION' | 'PROJECT' | 'TASK' | 'SYSTEM';
type NotificationFilter = 'ALL' | 'UNREAD' | NotificationType;

interface Notification {
  id: number;
  userId: number;
  type: NotificationType;
  title: string;
  message: string;
  link: string | null;
  metadata_json?: Record<string, unknown> | null;
  isRead: boolean;
  createdAt: string;
}

const filters: { label: string; value: NotificationFilter }[] = [
  { label: 'All', value: 'ALL' },
  { label: 'Unread', value: 'UNREAD' },
  { label: 'Invitations', value: 'INVITATION' },
  { label: 'Projects', value: 'PROJECT' },
  { label: 'Tasks', value: 'TASK' },
];

function NotificationBell() {
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [activeFilter, setActiveFilter] =
    useState<NotificationFilter>('ALL');
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  const unreadCount = notifications.filter(
    (notification) => !notification.isRead,
  ).length;

  const filteredNotifications = useMemo(() => {
    switch (activeFilter) {
      case 'UNREAD':
        return notifications.filter((notification) => !notification.isRead);

      case 'INVITATION':
      case 'PROJECT':
      case 'TASK':
        return notifications.filter(
          (notification) => notification.type === activeFilter,
        );

      default:
        return notifications;
    }
  }, [notifications, activeFilter]);

  const loadNotifications = useCallback(async () => {
    setIsLoading(true);
    setError('');

    try {
      const data = await apiRequest<Notification[]>('/notifications/');
      setNotifications(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load notifications.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const markAsRead = async (id: number): Promise<boolean> => {
    if (processingId !== null) return false;

    const previousNotifications = notifications;

    setError('');
    setProcessingId(id);

    // Update the notification immediately.
    setNotifications((previous) =>
      previous.map((notification) =>
        notification.id === id
          ? { ...notification, isRead: true }
          : notification,
      ),
    );

    try {
      await apiRequest(`/notifications/${id}/read`, {
        method: 'PATCH',
      });

      return true;
    } catch (err) {
      setNotifications(previousNotifications);

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to mark notification as read.',
      );

      return false;
    } finally {
      setProcessingId(null);
    }
  };

  const markAllAsRead = async () => {
    if (unreadCount === 0 || processingId !== null) return;

    const previousNotifications = notifications;

    setError('');
    setProcessingId(-1);

    // Immediately update all notifications.
    setNotifications((previous) =>
      previous.map((notification) => ({
        ...notification,
        isRead: true,
      })),
    );

    try {
      await apiRequest('/notifications/read-all', {
        method: 'PATCH',
      });
    } catch (err) {
      setNotifications(previousNotifications);

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to mark notifications as read.',
      );
    } finally {
      setProcessingId(null);
    }
  };

  const deleteNotification = async (id: number) => {
    if (processingId !== null) return;

    const previousNotifications = notifications;

    setError('');
    setProcessingId(id);
    setDeleteConfirmId(null);

    // Remove immediately for a smooth experience.
    setNotifications((previous) =>
      previous.filter((notification) => notification.id !== id),
    );

    try {
      await apiRequest(`/notifications/${id}`, {
        method: 'DELETE',
      });
    } catch (err) {
      setNotifications(previousNotifications);

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to delete notification.',
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleNotificationClick = async (notification: Notification) => {
    if (processingId !== null) return;

    if (!notification.isRead) {
      const success = await markAsRead(notification.id);

      if (!success) return;
    }

    setIsOpen(false);

    if (notification.link) {
      navigate(notification.link);
    }
  };

  const getNotificationIcon = (type: NotificationType) => {
    switch (type) {
      case 'INVITATION':
        return <Users size={18} />;

      case 'PROJECT':
        return <FolderKanban size={18} />;

      case 'TASK':
        return <ClipboardList size={18} />;

      default:
        return <Info size={18} />;
    }
  };

  const getTypeLabel = (type: NotificationType) => {
    switch (type) {
      case 'INVITATION':
        return 'Invitation';

      case 'PROJECT':
        return 'Project';

      case 'TASK':
        return 'Task';

      default:
        return 'System';
    }
  };

  const formatDate = (date: string) => {
    const value = new Date(date);

    if (Number.isNaN(value.getTime())) return '';

    const now = new Date();
    const difference = now.getTime() - value.getTime();
    const minutes = Math.floor(difference / 60000);
    const hours = Math.floor(difference / 3600000);
    const days = Math.floor(difference / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;

    return value.toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short',
      year:
        value.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
    });
  };

  return (
    <div className="relative shrink-0">
      {/* Notification Bell */}
      <button
        type="button"
        onClick={() => {
          const nextOpen = !isOpen;

          setIsOpen(nextOpen);
          setDeleteConfirmId(null);

          if (nextOpen) {
            void loadNotifications();
          }
        }}
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={isOpen}
        className="group relative rounded-xl border border-gray-200 bg-white p-2.5 text-gray-600 shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-600 hover:shadow-md active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
      >
        <Bell
          size={19}
          className="transition-transform duration-300 group-hover:rotate-[-12deg] group-hover:scale-110"
        />

        {unreadCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-bold text-white ring-2 ring-white transition-all duration-300">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          {/* Outside click backdrop */}
          <button
            type="button"
            aria-label="Close notifications"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setIsOpen(false)}
          />

          {/* Dropdown */}
          <div
            className="absolute right-0 top-full z-50 mt-3 flex max-h-[min(78vh,640px)] w-[min(410px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-2xl shadow-slate-900/15 animate-in fade-in slide-in-from-top-3 duration-300"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-800">
                    Notifications
                  </h3>

                  {unreadCount > 0 && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 transition-all duration-300">
                      {unreadCount} new
                    </span>
                  )}
                </div>

                <p className="mt-1 text-xs text-slate-500">
                  Stay updated on your workspace activity
                </p>
              </div>

              <div className="flex items-center gap-1">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void markAllAsRead()}
                    disabled={processingId !== null}
                    title="Mark all as read"
                    aria-label="Mark all notifications as read"
                    className="rounded-lg p-2 text-slate-500 transition-all duration-200 hover:bg-emerald-50 hover:text-emerald-600 active:scale-90 disabled:opacity-50"
                  >
                    {processingId === -1 ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <CheckCheck size={18} />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close"
                  className="rounded-lg p-2 text-slate-500 transition-all duration-200 hover:rotate-90 hover:bg-slate-100 hover:text-slate-800"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Filters */}
            <div className="border-b border-slate-200 bg-slate-50 px-3 py-3">
              <div className="grid grid-cols-3 gap-2">
                {filters.map((filter) => {
                  const count =
                    filter.value === 'UNREAD'
                      ? unreadCount
                      : filter.value === 'ALL'
                        ? notifications.length
                        : notifications.filter(
                            (notification) =>
                              notification.type === filter.value,
                          ).length;

                  return (
                    <button
                      key={filter.value}
                      type="button"
                      onClick={() => setActiveFilter(filter.value)}
                      className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2.5 text-xs font-semibold transition-all duration-200 ease-out hover:-translate-y-0.5 active:scale-95 ${
                        activeFilter === filter.value
                          ? 'border-emerald-500 bg-emerald-500 text-white shadow-md shadow-emerald-500/20'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700'
                      }`}
                    >
                      {filter.label}

                      <span
                        className={`text-[10px] ${
                          activeFilter === filter.value
                            ? 'text-white/80'
                            : 'text-slate-400'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="mx-3 mt-3 flex items-start justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
                <span>{error}</span>

                <button
                  type="button"
                  onClick={() => setError('')}
                  aria-label="Dismiss error"
                  className="shrink-0 transition-colors hover:text-red-800"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* Notification List */}
            <div className="min-h-0 flex-1 overflow-y-auto">
              {isLoading && notifications.length === 0 ? (
                <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
                  <Loader2 size={18} className="animate-spin text-emerald-500" />
                  Loading notifications...
                </div>
              ) : filteredNotifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-12 text-center animate-in fade-in duration-300">
                  <div className="mb-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-slate-400">
                    <Inbox size={26} />
                  </div>

                  <p className="font-semibold text-slate-700">
                    {activeFilter === 'UNREAD'
                      ? "You're all caught up"
                      : activeFilter === 'ALL'
                        ? 'No notifications yet'
                        : `No ${filters
                            .find((filter) => filter.value === activeFilter)
                            ?.label.toLowerCase()} notifications`}
                  </p>

                  <p className="mt-1 max-w-[240px] text-xs leading-5 text-slate-500">
                    {activeFilter === 'UNREAD'
                      ? 'You have read all your notifications. New updates will appear here.'
                      : 'New workspace updates and activity will appear here.'}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredNotifications.map((notification) => (
                    <div
                      key={notification.id}
                      className={`group relative flex gap-3 px-4 py-4 transition-all duration-300 ease-out hover:translate-x-0.5 ${
                        notification.isRead
                          ? 'bg-white hover:bg-slate-50'
                          : 'bg-emerald-50/80 hover:bg-emerald-50'
                      }`}
                    >
                      {/* Unread indicator */}
                      {!notification.isRead && (
                        <span className="absolute bottom-3 left-0 top-3 w-[3px] rounded-r-full bg-emerald-500 transition-all duration-300" />
                      )}

                      {/* Icon */}
                      <div
                        className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-300 group-hover:scale-105 ${
                          notification.isRead
                            ? 'bg-slate-100 text-slate-500'
                            : 'bg-emerald-100 text-emerald-600'
                        }`}
                      >
                        {getNotificationIcon(notification.type)}
                      </div>

                      {/* Content */}
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() =>
                            void handleNotificationClick(notification)
                          }
                          disabled={processingId !== null}
                          className="w-full text-left disabled:cursor-wait"
                        >
                          <div className="flex items-start gap-2">
                            <p
                              className={`min-w-0 flex-1 text-sm transition-colors duration-200 ${
                                notification.isRead
                                  ? 'font-medium text-slate-700'
                                  : 'font-bold text-slate-900'
                              }`}
                            >
                              {notification.title}
                            </p>

                            {!notification.isRead && (
                              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-500 shadow-sm shadow-emerald-400/40 transition-transform duration-300 group-hover:scale-125" />
                            )}
                          </div>

                          <p className="mt-1 text-xs leading-5 text-slate-500">
                            {notification.message}
                          </p>
                        </button>

                        {/* Metadata and Actions */}
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                              {getTypeLabel(notification.type)}
                            </span>

                            <span className="text-slate-300">•</span>

                            <span className="text-[11px] text-slate-400">
                              {formatDate(notification.createdAt)}
                            </span>
                          </div>

                          <div className="flex items-center gap-3">
                            {!notification.isRead && (
                              <button
                                type="button"
                                disabled={processingId !== null}
                                onClick={() =>
                                  void markAsRead(notification.id)
                                }
                                className="flex items-center gap-1 text-xs font-semibold text-emerald-600 transition-all duration-200 hover:translate-y-[-1px] hover:text-emerald-700 disabled:opacity-50"
                              >
                                {processingId === notification.id ? (
                                  <Loader2
                                    size={13}
                                    className="animate-spin"
                                  />
                                ) : (
                                  <Check size={13} />
                                )}
                                Read
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={processingId !== null}
                              onClick={() =>
                                setDeleteConfirmId(notification.id)
                              }
                              title="Delete notification"
                              className="flex items-center gap-1 text-xs text-slate-400 transition-all duration-200 hover:translate-y-[-1px] hover:text-red-500 disabled:opacity-50"
                            >
                              <Trash2 size={13} />
                              Delete
                            </button>
                          </div>
                        </div>

                        {/* Delete Confirmation */}
                        {deleteConfirmId === notification.id && (
                          <div className="mt-3 rounded-xl border border-red-100 bg-red-50 p-3 animate-in fade-in slide-in-from-top-1 duration-200">
                            <p className="text-xs font-semibold text-slate-800">
                              Delete this notification?
                            </p>

                            <p className="mt-1 text-[11px] text-slate-500">
                              This action cannot be undone.
                            </p>

                            <div className="mt-3 flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmId(null)}
                                className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-500 transition-all duration-200 hover:bg-white hover:text-slate-800 active:scale-95"
                              >
                                Cancel
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  void deleteNotification(notification.id)
                                }
                                className="rounded-lg bg-red-500 px-3 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:bg-red-600 hover:shadow-md hover:shadow-red-500/20 active:scale-95"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-[11px] text-slate-500">
                Showing latest {notifications.length} notification
                {notifications.length !== 1 ? 's' : ''}
              </p>

              <button
                type="button"
                onClick={() => void loadNotifications()}
                disabled={isLoading}
                className="text-[11px] font-semibold text-slate-500 transition-all duration-200 hover:text-emerald-600 disabled:opacity-50"
              >
                {isLoading ? 'Refreshing...' : 'Refresh'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default NotificationBell;