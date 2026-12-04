import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../components/Card';
import PageHeader from '../components/PageHeader';
import { apiFetch } from '../lib/apiClient';

type ManagedGroup = {
  id: number;
  name: string;
  courseCode: string;
  memberCount: number;
  messageCount: number;
  activeMembers: number;
  upcomingSessions: number;
};

type Summary = {
  totalGroups: number;
  totalMembers: number;
  activeMembers: number;
  totalMessages: number;
  upcomingSessions: number;
};

function GroupAdminDashboard() {
  const [groups, setGroups] = useState<ManagedGroup[]>([]);
  const [summary, setSummary] = useState<Summary>({
    totalGroups: 0,
    totalMembers: 0,
    activeMembers: 0,
    totalMessages: 0,
    upcomingSessions: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiFetch('/api/group-admin/dashboard')
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload?.message || 'Unable to load your group dashboard.');
        if (active) {
          setGroups(payload.groups || []);
          if (payload.summary) setSummary(payload.summary);
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load your group dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="workspace-page">
      <div className="container workspace-stack">
        <PageHeader
          eyebrow="Group administration"
          title="Manage the study groups you own."
          description="Review group activity, members, discussions, and upcoming sessions."
          stats={[
            { value: summary.totalGroups, label: 'Groups managed' },
            { value: summary.totalMembers, label: 'Members' },
            { value: summary.activeMembers, label: 'Active this week' },
            { value: summary.totalMessages, label: 'Group messages' },
            { value: summary.upcomingSessions, label: 'Upcoming sessions' },
          ]}
        />
        {loading ? <div className="workspace-loading-card"><p>Loading group activity...</p></div> : null}
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        {!loading && !error && groups.length === 0 ? (
          <div className="workspace-loading-card">
            <p>You do not own any study groups yet. Create a group to manage its activity here.</p>
            <Link to="/groups/new" className="button button-primary">Create a study group</Link>
          </div>
        ) : null}
        {!loading && groups.length > 0 ? (
          <section className="detail-panel">
            <div className="section-header">
              <h2>Your study groups</h2>
              <Link to="/groups" className="button button-secondary">Browse groups</Link>
            </div>
            <div className="detail-card-grid">
              {groups.map((group) => (
                <Card key={group.id} variant="outlined" className="detail-summary-card">
                  <p className="workspace-eyebrow">{group.courseCode || 'Study group'}</p>
                  <h3>{group.name}</h3>
                  <p>{group.memberCount} members · {group.activeMembers} active this week</p>
                  <p>{group.messageCount} messages · {group.upcomingSessions} upcoming sessions</p>
                  <div className="detail-action-row">
                    <Link to={`/groups/${group.id}`} className="button button-secondary">Manage group</Link>
                    <Link to={`/groups/${group.id}/chat`} className="button button-secondary">Open chat</Link>
                  </div>
                </Card>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </section>
  );
}

export default GroupAdminDashboard;
