import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/apiClient';
import { clearNotifications, loadNotifications, type NotificationItem } from '../lib/notifications';

type ServerNotification = {
  id: number;
  title: string;
  message: string;
  created_at: string;
  read_at: string | null;
  type: string;
};

type CenterItem = {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  readAt: string | null;
  category: string;
  serverId: number | null;
};

function NotificationCenter() {
  const [serverItems, setServerItems] = useState<ServerNotification[]>([]);
  const [localItems, setLocalItems] = useState<NotificationItem[]>(loadNotifications());
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function refresh() {
    setError('');
    try {
      const response = await apiFetch('/api/notifications');
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || 'Unable to load messages.');
      setServerItems(payload.notifications || []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load messages.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
    const handleLocalUpdate = () => setLocalItems(loadNotifications());
    window.addEventListener('StudyLinkNotificationsUpdated', handleLocalUpdate);
    return () => window.removeEventListener('StudyLinkNotificationsUpdated', handleLocalUpdate);
  }, []);

  const items = useMemo<CenterItem[]>(() => [
    ...serverItems.map((item) => ({
      id: `server-${item.id}`,
      title: item.title,
      message: item.message,
      createdAt: item.created_at,
      readAt: item.read_at,
      category: item.type,
      serverId: item.id,
    })),
    ...localItems.map((item) => ({
      id: `local-${item.id}`,
      title: item.title,
      message: item.message,
      createdAt: item.createdAt,
      readAt: null,
      category: 'update',
      serverId: null,
    })),
  ].sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()), [localItems, serverItems]);

  const unreadCount = items.filter((item) => !item.readAt).length;
  const visibleItems = filter === 'unread' ? items.filter((item) => !item.readAt) : items;

  async function markAsRead(id: number) {
    setError('');
    try {
      const response = await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.message || 'Unable to update this message.');
      }
      setServerItems((current) => current.map((item) => item.id === id
        ? { ...item, read_at: new Date().toISOString() }
        : item));
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Unable to update this message.');
    }
  }

  async function clearAll() {
    setError('');
    try {
      const response = await apiFetch('/api/notifications', { method: 'DELETE' });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.message || 'Unable to clear messages.');
      }
      clearNotifications();
      setLocalItems([]);
      setServerItems([]);
    } catch (clearError) {
      setError(clearError instanceof Error ? clearError.message : 'Unable to clear messages.');
    }
  }

  return (
    <section className="notification-center workspace-page">
      <header className="notification-center-header">
        <div>
          <p className="notification-center-kicker">StudyLink workspace</p>
          <h1>Messages</h1>
          <p>Course, group, session, and account updates for your account.</p>
        </div>
        <span className="notification-center-unread">{unreadCount} unread</span>
      </header>

      <div className="notification-center-toolbar">
        <label htmlFor="notification-filter">Show</label>
        <select
          id="notification-filter"
          value={filter}
          onChange={(event) => setFilter(event.target.value as 'all' | 'unread')}
        >
          <option value="all">All messages</option>
          <option value="unread">Unread only</option>
        </select>
        <button type="button" className="notification-center-clear" onClick={() => void clearAll()} disabled={!items.length}>
          Clear inbox
        </button>
      </div>

      {error ? <p className="notification-center-error" role="alert">{error}</p> : null}
      {loading ? <p className="notification-center-empty" role="status">Loading your messages…</p> : null}
      {!loading && visibleItems.length === 0 ? (
        <div className="notification-center-empty">
          <span className="notification-center-empty-icon" aria-hidden="true">✉</span>
          <h2>{filter === 'unread' ? 'You’re all caught up' : 'No messages yet'}</h2>
          <p>Updates for your courses and account will appear here.</p>
          <Link to="/courses" className="button button-secondary">Browse courses</Link>
        </div>
      ) : null}

      {!loading && visibleItems.length > 0 ? (
        <div className="notification-message-list">
          {visibleItems.map((item) => (
            <article
              key={item.id}
              className={`notification-message-card${item.readAt ? ' is-read' : ' is-unread'}`}
            >
              <span className="notification-message-icon" aria-hidden="true">✉</span>
              <div className="notification-message-copy">
                <div className="notification-message-meta">
                  <span className="notification-message-category">{item.category}</span>
                  {!item.readAt ? <span className="notification-message-unread-dot" aria-label="Unread" /> : null}
                  <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
                </div>
                <h2>{item.title}</h2>
                <p>{item.message}</p>
              </div>
              {item.serverId !== null && !item.readAt ? (
                <button
                  type="button"
                  className="notification-message-action"
                  onClick={() => {
                    if (item.serverId !== null) void markAsRead(item.serverId);
                  }}
                  aria-label={`Mark ${item.title} as read`}
                >
                  Mark read
                </button>
              ) : null}
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}

export default NotificationCenter;
