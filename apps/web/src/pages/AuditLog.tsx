import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { apiFetch } from '../lib/apiClient';
import { getStoredUser } from '../lib/session';

type AuditEvent = {
  id: number | string;
  actor_user_id: number | null;
  actor_name: string | null;
  entity_type: string | null;
  entity_id: string | null;
  action: string;
  module: string | null;
  description: string | null;
  ip_address: string | null;
  created_at: string;
};

const PAGE_SIZE = 25;
const MODULES = ['auth', 'admin', 'moderation', 'profile', 'ai'];
const cellStyle: CSSProperties = { padding: '0.5rem', textAlign: 'left', borderBottom: '1px solid rgba(128,128,128,0.3)', whiteSpace: 'nowrap' };

function csvCell(value: unknown) {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

function actorLabel(event: AuditEvent) {
  return event.actor_name || (event.actor_user_id ? 'User ' + event.actor_user_id : 'Anonymous');
}

function AuditLog() {
  const currentUser = getStoredUser();
  const isAdmin = currentUser?.role === 'admin';
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [moduleFilter, setModuleFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
      if (moduleFilter) params.set('module', moduleFilter);
      const response = await apiFetch('/api/admin/audit?' + params.toString());
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || 'Unable to load the audit log.');
      setEvents(payload.events || []);
      setTotal(Number(payload.total || 0));
      setUpdatedAt(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load the audit log.');
    } finally {
      setLoading(false);
    }
  }, [offset, moduleFilter]);

  useEffect(() => {
    if (!isAdmin) {
      setLoading(false);
      return undefined;
    }
    void load();
    const timer = window.setInterval(() => { void load(); }, 20000);
    return () => window.clearInterval(timer);
  }, [isAdmin, load]);

  function exportCsv() {
    const header = ['Time', 'User', 'Action', 'Module', 'Description', 'IP address'];
    const rows = events.map((event) => [event.created_at, actorLabel(event), event.action, event.module, event.description, event.ip_address]);
    const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'studylink-audit-log-' + new Date().toISOString().slice(0, 10) + '.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  const from = total === 0 ? 0 : offset + 1;
  const to = Math.min(offset + events.length, total);

  return (
    <section className="workspace-page">
      <div className="container workspace-stack">
        <div className="section-block">
          <h1>Audit log</h1>
          <p className="page-description">Security-relevant events recorded by the system. Entries are read-only and cannot be edited or deleted here.</p>
        </div>
        {!isAdmin ? <p role="alert">Administrator access is required to view the audit log.</p> : null}
        {error ? <p role="alert" className="form-error">{error}</p> : null}
        {isAdmin ? (
          <div className="detail-panel" role="region" aria-label="Audit log">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end', marginBottom: '1rem' }}>
              <label>
                Module
                <select value={moduleFilter} onChange={(event) => { setOffset(0); setModuleFilter(event.target.value); }}>
                  <option value="">All modules</option>
                  {MODULES.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
              <button type="button" className="button button-secondary" onClick={() => { void load(); }}>Refresh</button>
              <button type="button" className="button button-secondary" onClick={exportCsv} disabled={events.length === 0}>Export CSV</button>
            </div>
            <p aria-live="polite">
              {loading ? 'Loading audit log...' : 'Showing ' + from + '-' + to + ' of ' + total + ' events' + (updatedAt ? '. Updated ' + updatedAt.toLocaleTimeString() + '.' : '')}
            </p>
            {!loading && events.length === 0 && !error ? <p>No events match this filter.</p> : null}
            {events.length > 0 ? (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th scope="col" style={cellStyle}>Time</th>
                      <th scope="col" style={cellStyle}>User</th>
                      <th scope="col" style={cellStyle}>Action</th>
                      <th scope="col" style={cellStyle}>Module</th>
                      <th scope="col" style={cellStyle}>Description</th>
                      <th scope="col" style={cellStyle}>IP address</th>
                    </tr>
                  </thead>
                  <tbody>
                    {events.map((event) => (
                      <tr key={event.id}>
                        <td style={cellStyle}>{new Date(event.created_at).toLocaleString()}</td>
                        <td style={cellStyle}>{actorLabel(event)}</td>
                        <td style={cellStyle}>{event.action}</td>
                        <td style={cellStyle}>{event.module || '-'}</td>
                        <td style={{ ...cellStyle, whiteSpace: 'normal' }}>{event.description || '-'}</td>
                        <td style={cellStyle}>{event.ip_address || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            <div className="audit-pagination">
              <button type="button" className="button button-secondary" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>Previous</button>
              <button type="button" className="button button-secondary" disabled={offset + PAGE_SIZE >= total} onClick={() => setOffset(offset + PAGE_SIZE)}>Next</button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export default AuditLog;