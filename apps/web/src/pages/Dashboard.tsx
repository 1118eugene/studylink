import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../components/Card';
import { illustrativeLearningActivityPreview } from '@studylink/shared';
import PageHeader from '../components/PageHeader';
import { apiFetch } from '../lib/apiClient';
import { getStoredUser } from '../lib/session';

type Course = {
  id: number;
  code: string;
  title: string;
  category?: string;
  isEnrolled: boolean;
  enrolledCount?: number;
};

type StudyGroup = {
  id: number;
  name: string;
  courseCode?: string;
  members: number;
  capacity: number | null;
  isMember: boolean;
  sessionCount: number;
};

type StudySession = {
  id: number;
  title: string;
  startsAt: string | null;
  status: string;
  group: string;
  courseCode: string;
  location: string;
  enrolledCount: number;
  isEnrolled: boolean;
};

type LearningResource = {
  id: number;
  title: string;
  type: string;
  courseCode: string;
  sourceNote: string;
  downloads: number;
};

type Notification = {
  id: number;
  type: string;
  title: string;
  message: string;
  created_at: string;
  read_at: string | null;
};

type Profile = {
  user: {
    name: string;
    university: string;
    program: string;
    major: string;
    yearOfStudy: string;
    role: string;
  };
};

type AdminUser = {
  id: number;
  full_name: string;
  email: string;
  role: string;
  is_suspended: boolean;
  created_at: string | null;
};

type ContentReport = {
  id: number;
  content_type: string;
  content_title: string | null;
  reason: string;
  status: string;
  created_at: string;
};

type AuditEvent = {
  id: number;
  actor_name: string | null;
  entity_type: string;
  entity_id: string;
  action: string;
  created_at: string;
  payload?: string | { responseHeadline?: string; reason?: string; details?: string } | null;
};

type ProviderStatus = {
  actor: string;
  actorType: string;
  mode: string;
  connected: boolean;
  lastSeenAt: string | null;
  statusCheckedAt: string;
  responseSource: string;
  externalRequestsTracked: boolean;
  promptPrivacy: string;
  curatedLinks: number;
  flaggedLinks: number;
};

type PublicAiProviderStatus = Pick<
  ProviderStatus,
  'actor' | 'actorType' | 'mode' | 'connected' | 'lastSeenAt' | 'statusCheckedAt'
  | 'responseSource' | 'externalRequestsTracked' | 'promptPrivacy'
>;

type LearningAnalytics = {
  periodDays: number;
  totalViews: number;
  activeDays: number;
  uniqueMaterials: number;
  courseOpens?: number;
  courseActiveDays?: number;
  uniqueCourses?: number;
  activeLearners?: number;
  daily: Array<{ date: string; views: number }>;
  courseDaily?: Array<{ date: string; views: number }>;
  topMaterials: Array<{ title: string; views: number }>;
  topCourses?: Array<{ title: string; views: number }>;
};

type DashboardData = {
  courses: Course[];
  groups: StudyGroup[];
  sessions: StudySession[];
  resources: LearningResource[];
  myResources: LearningResource[];
  notifications: Notification[];
  health: { status: string; database: string };
  profile: Profile;
  aiStatus: PublicAiProviderStatus;
  learningAnalytics?: LearningAnalytics;
  learningAnalyticsError?: string;
  users?: AdminUser[];
  reports?: ContentReport[];
  auditEvents?: AuditEvent[];
  provider?: ProviderStatus;
};

type Stat = {
  label: string;
  value: number;
  detail: string;
  href: string;
};

type Requirement = {
  id: string;
  title: string;
  evidence: string;
  status: string;
  href?: string;
};

const functionalRequirements: Requirement[] = [
  { id: 'FR1', title: 'Account registration, sign-in, and authenticated access', evidence: 'API auth routes, bearer authentication, signup/login screens', status: 'Implemented; production secret and account lifecycle operations need deployment configuration.', href: '/login' },
  { id: 'FR2', title: 'Student profiles and academic information', evidence: 'Profile API and web/mobile profile screens include university, major, program, year, and biography', status: 'Implemented; verify the full profile field set against institutional policy.', href: '/profile' },
  { id: 'FR3', title: 'Profile visibility and notification preferences', evidence: 'Editable web profile controls, validated profile API, local and PostgreSQL persistence', status: 'Implemented for current visibility and notification types; add controls when new notification types are introduced.', href: '/profile' },
  { id: 'FR4', title: 'Browse courses and academic catalogue', evidence: 'Course endpoints and academic school/program/course catalogue', status: 'Implemented; catalogue content must be maintained by deployment administrators.', href: '/courses' },
  { id: 'FR5', title: 'Enroll in and withdraw from courses', evidence: 'Course enrollment API and web/mobile actions', status: 'Implemented for the app course catalogue; separate academic catalogue enrollment is not currently provided.', href: '/courses' },
  { id: 'FR6', title: 'Create, edit, and remove study groups', evidence: 'Group API and web/mobile flows with owner/admin controls', status: 'Implemented.', href: '/groups' },
  { id: 'FR7', title: 'Join, leave, and enforce group requirements/capacity', evidence: 'API checks membership, acceptance, closed groups, capacity, and owner protection', status: 'Implemented; covered in local-store integration tests.', href: '/groups' },
  { id: 'FR8', title: 'Schedule sessions and manage attendance/RSVP', evidence: 'Session API and clients support create/edit/delete, RSVP, and cancellation', status: 'Implemented; session creation requires group membership or ownership.', href: '/sessions' },
  { id: 'FR9', title: 'Share and discover resources with provenance', evidence: 'Resource metadata includes source note and course code; uploads are validated and require authenticated downloads', status: 'Partially implemented; deployment storage is local/ephemeral without configured durable object storage, and resource-level access policies remain to be defined.', href: '/learning?view=resources' },
  { id: 'FR10', title: 'Report inappropriate group/resource content and moderate reports', evidence: 'Report queue, moderator/admin decisions, remove/dismiss actions', status: 'Implemented; moderation workflow has local integration coverage.', href: '/admin/reports' },
  { id: 'FR11', title: 'Suspend user accounts', evidence: 'Admin-only suspension endpoint, audit event, and administrator user-management interface', status: 'Implemented; operational appeal and reinstatement policy remain to be defined.', href: '/admin/users' },
  { id: 'FR12', title: 'Notify users about relevant activity and moderation outcomes', evidence: 'User-scoped notifications and preference checks; web/mobile notification surfaces', status: 'Implemented for current group/session/moderation events; push delivery is not included.', href: '/profile' },
  { id: 'FR13', title: 'Optional AI-assisted resource discovery with privacy awareness', evidence: 'Local course-guidance prototype, visible privacy/verification notice, response-report submission, and admin provider-status console', status: 'Prototype only; external AI is not connected. Prompt/report data retention and privacy review remain.', href: '/ask-ai' },
  { id: 'FR14', title: 'Audit sensitive actions', evidence: 'API audit events include authentication, profile changes (field names only), moderation, suspension, and AI-response reports; administrators can review recent events in the dashboard', status: 'Partially implemented; define retention and complete coverage for all sensitive operations.', href: '/admin/users' },
];

const nonFunctionalRequirements: Requirement[] = [
  { id: 'NFR1', title: 'Usability', evidence: 'Consistent web/mobile task surfaces, validation messages, loading/error states', status: 'Prototype implemented; conduct usability testing with representative students.' },
  { id: 'NFR2', title: 'Accessibility', evidence: 'Semantic controls and accessible labels are used in parts of the UI', status: 'Not certified; complete keyboard, screen-reader, contrast, and WCAG review.' },
  { id: 'NFR3', title: 'Security', evidence: 'Server-side auth/role checks, authenticated uploaded-file downloads, input checks, upload restrictions, rate limits, production secret requirement', status: 'Baseline controls implemented; threat model, dependency review, and penetration testing remain.' },
  { id: 'NFR4', title: 'Privacy', evidence: 'Editable profile visibility and notification preferences, authenticated uploaded-file downloads, no external AI calls in current prototype', status: 'Partially addressed; define data retention, consent, export/deletion, and hosting policy.' },
  { id: 'NFR5', title: 'Performance', evidence: 'Query-side aggregation and bounded notifications/uploads', status: 'Not benchmarked; establish latency and load targets and test with realistic data.' },
  { id: 'NFR6', title: 'Reliability', evidence: 'API error handling and local/PostgreSQL adapters', status: 'Partially addressed; local JSON is demo-only and hosted backups/monitoring/recovery remain.' },
  { id: 'NFR7', title: 'Portability', evidence: 'Separate Vite, Expo, and Express workspaces; Expo web support', status: 'Implemented; verify deployment matrix and supported browsers/devices.' },
  { id: 'NFR8', title: 'Low data usage', evidence: 'Web/mobile clients avoid large media downloads in core flows; uploads capped at 5 MiB', status: 'Partially addressed; measure network usage and add explicit offline/low-bandwidth behavior if required.' },
  { id: 'NFR9', title: 'Modularity', evidence: 'Separate app/API/shared workspaces and route/data layers', status: 'Implemented structurally; continue to keep business rules in the API.' },
  { id: 'NFR10', title: 'Maintainability', evidence: 'TypeScript checks, migrations, workspace scripts, API tests, architecture docs', status: 'Implemented baseline; expand automated coverage and CI as the team workflow matures.' },
  { id: 'NFR11', title: 'Logging and monitoring', evidence: 'Server errors, audit rows, and local prototype analytics', status: 'Partially addressed; central structured logging, alerting, and retention are not configured.' },
];

async function loadJson<T>(path: string): Promise<T> {
  const response = await apiFetch(path);
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.message || `Unable to load ${path}.`);
  }
  return payload as T;
}

function isUpcoming(session: StudySession) {
  return Boolean(session.startsAt
    && new Date(session.startsAt).getTime() >= Date.now()
    && !session.status.toLowerCase().includes('cancel'));
}

function Dashboard() {
  const user = getStoredUser();
  const isAdmin = user?.role === 'admin';
  const isModerator = user?.role === 'moderator';
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      setError('');
      try {
        const learningAnalyticsRequest = loadJson<LearningAnalytics>('/api/analytics/learning').then(
          (learningAnalytics) => ({ learningAnalytics }),
          (analyticsError: unknown) => ({
            learningAnalyticsError: analyticsError instanceof Error ? analyticsError.message : 'Learning analytics could not be loaded.',
          }),
        );
        const [courses, groups, sessions, resources, myResources, notifications, health, profile, aiStatus, analyticsResult] = await Promise.all([
          loadJson<{ courses: Course[] }>('/api/courses'),
          loadJson<{ groups: StudyGroup[] }>('/api/groups'),
          loadJson<{ sessions: StudySession[] }>('/api/sessions'),
          loadJson<{ resources: LearningResource[] }>('/api/resources'),
          loadJson<{ resources: LearningResource[] }>('/api/my/resources'),
          loadJson<{ notifications: Notification[] }>('/api/notifications'),
          loadJson<{ status: string; database: string }>('/api/health'),
          loadJson<Profile>('/api/profile'),
          loadJson<{ provider: PublicAiProviderStatus }>('/api/ai/status'),
          learningAnalyticsRequest,
        ]);

        const dashboard: DashboardData = {
          courses: courses.courses,
          groups: groups.groups,
          sessions: sessions.sessions,
          resources: resources.resources,
          myResources: myResources.resources,
          notifications: notifications.notifications,
          health,
          profile,
          aiStatus: aiStatus.provider,
          ...analyticsResult,
        };

        if (isAdmin) {
          const [users, reports, audit, provider] = await Promise.all([
            loadJson<{ users: AdminUser[] }>('/api/admin/users'),
            loadJson<{ reports: ContentReport[] }>('/api/admin/reports'),
            loadJson<{ events: AuditEvent[] }>('/api/admin/audit'),
            loadJson<{ provider: ProviderStatus }>('/api/admin/ai-provider'),
          ]);
          dashboard.users = users.users;
          dashboard.reports = reports.reports;
          dashboard.auditEvents = audit.events;
          dashboard.provider = provider.provider;
        } else if (isModerator) {
          const reports = await loadJson<{ reports: ContentReport[] }>('/api/admin/reports');
          dashboard.reports = reports.reports;
        }

        if (active) setData(dashboard);
      } catch (loadError) {
        if (active) {
          setData(null);
          setError(loadError instanceof Error ? loadError.message : 'Dashboard information could not be loaded.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadDashboard();
    const refreshTimer = window.setInterval(() => {
      void loadDashboard();
    }, 30000);
    return () => {
      active = false;
      window.clearInterval(refreshTimer);
    };
  }, [isAdmin, isModerator]);

  const upcomingSessions = useMemo(
    () => (data?.sessions || [])
      .filter(isUpcoming)
      .sort((left, right) => new Date(left.startsAt || 0).getTime() - new Date(right.startsAt || 0).getTime()),
    [data?.sessions],
  );
  const pendingReports = data?.reports?.filter((report) => report.status === 'pending') || [];
  const displayUser = data?.profile.user || user;

  const stats: Stat[] = data && isAdmin
    ? [
      { label: 'Accounts', value: data.users?.length || 0, detail: 'Registered user accounts', href: '/admin/users' },
      { label: 'Pending reports', value: pendingReports.length, detail: 'Awaiting moderation', href: '/admin/reports' },
      { label: 'Audit events', value: data.auditEvents?.length || 0, detail: 'Recent recorded activity', href: '/admin/users' },
    ]
    : [];

  const title = isAdmin ? 'Admin dashboard' : isModerator ? 'Moderator dashboard' : 'Student dashboard';
  const description = isAdmin
    ? 'Monitor platform activity and admin tools.'
    : isModerator
      ? 'Study activity and report review.'
      : 'Courses, groups, sessions, and resources.';

  return (
    <section className="dashboard-page workspace-page">
      <div className="container workspace-stack">
        <PageHeader
          className="page-header--dashboard"
          eyebrow={`${displayUser?.role || 'student'} workspace · ${displayUser?.university || 'StudyLink'}`}
          title={title}
          description={description}
        />

        <div className="dashboard-content-sheet">
        {error ? (
          <div className="dashboard-error" role="alert">
            <strong>Dashboard data is unavailable.</strong>
            <p>{error}</p>
            <button type="button" className="button button-secondary button-sm" onClick={() => window.location.reload()}>Reload dashboard</button>
          </div>
        ) : null}

        {loading ? <div className="workspace-loading-card" role="status">Loading your latest dashboard information…</div> : null}

        {data && !loading ? (
          <>
            {isAdmin ? <section aria-label="Dashboard summary">
              <div className="dashboard-stats-grid">
                {stats.map((stat) => (
                  <Link key={stat.label} to={stat.href} className="stat-card stat-card-link dashboard-stat-detail">
                    <div className="stat-content">
                      <p className="stat-value">{stat.value}</p>
                      <p className="stat-label">{stat.label}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section> : null}

            {data.learningAnalytics ? (
              <LearningActivityPanel analytics={data.learningAnalytics} isAdmin={isAdmin} />
            ) : (
              <div className="dashboard-error" role="alert">
                <strong>Learning activity is unavailable.</strong>
                <p>{data.learningAnalyticsError || 'Please refresh the dashboard and try again.'}</p>
              </div>
            )}

            {isAdmin ? <SupervisorReviewSummary /> : null}

            {isAdmin ? (
              <AdminDashboard data={data} upcomingSessions={upcomingSessions} pendingReports={pendingReports} />
            ) : (
              <StudentDashboard
                data={data}
                upcomingSessions={upcomingSessions.filter((session) => session.isEnrolled)}
                isModerator={isModerator}
              />
            )}

            {isAdmin ? <details className="detail-panel dashboard-accordion dashboard-service-panel">
              <summary>
                <span className="dashboard-accordion-heading">
                  <strong>AI provider status</strong>
                  <small>Shared service actor · {data.aiStatus.actorType}</small>
                </span>
                <span className={`dashboard-status-pill ${data.aiStatus.connected ? 'dashboard-status-ok' : 'dashboard-status-limited'}`}>
                  {data.aiStatus.connected ? 'Connected' : 'Not connected'}
                </span>
              </summary>
              <div className="dashboard-accordion-content">
                <p>
                  The AI provider is an external service actor, not a StudyLink user account. Administrator records and
                  configuration remain restricted to administrators.
                </p>
                <p>{data.aiStatus.promptPrivacy}</p>
                <div className="dashboard-detail-grid">
                  <StatusDetail label="Provider last seen" value={data.aiStatus.lastSeenAt ? new Date(data.aiStatus.lastSeenAt).toLocaleString() : 'Never connected'} />
                  <StatusDetail label="Status last checked" value={new Date(data.aiStatus.statusCheckedAt).toLocaleString()} />
                  <StatusDetail label="Current response source" value={data.aiStatus.responseSource} />
                  <StatusDetail label="AI support mode" value={data.aiStatus.mode} />
                  <StatusDetail label="External prompt requests" value={data.aiStatus.externalRequestsTracked ? 'Tracked' : 'None; provider not connected'} />
                </div>
                {data.provider ? (
                  <div className="dashboard-detail-grid">
                    <StatusDetail label="Saved curated links" value={data.provider.curatedLinks} />
                    <StatusDetail label="Links flagged for review" value={data.provider.flaggedLinks} />
                  </div>
                ) : null}
                <div className="detail-action-row">
                  <Link to="/ask-ai" className="button button-secondary button-sm">Review student AI support</Link>
                  <Link to="/admin/ai-provider" className="button button-primary button-sm">Open integration details</Link>
                </div>
              </div>
            </details> : null}

            {isAdmin ? <RequirementCoverage /> : null}
          </>
        ) : null}
        </div>
      </div>
    </section>
  );
}

function LearningActivityPanel({ analytics, isAdmin }: { analytics: LearningAnalytics; isAdmin: boolean }) {
  const chartWidth = 600;
  const chartHeight = 220;
  const left = 42;
  const right = 588;
  const top = 14;
  const bottom = 184;
  const courseViewsByDate = new Map((analytics.courseDaily || []).map((day) => [day.date, day.views]));
  const dailyActivity = isAdmin
    ? analytics.daily
    : analytics.daily.map((day) => ({
      ...day,
      views: day.views + (courseViewsByDate.get(day.date) || 0),
    }));
  const sourceByDate = new Map(dailyActivity.map((day) => [day.date, day.views]));
  const learningEvents = isAdmin ? analytics.totalViews : analytics.totalViews + (analytics.courseOpens || 0);
  const hasRecordedActivity = learningEvents > 0 || dailyActivity.some((day) => day.views > 0);
  const activeLearningDays = dailyActivity.filter((day) => day.views > 0).length;
  const useIllustrativeTrend = activeLearningDays < 3;
  const topItems = isAdmin ? analytics.topMaterials : analytics.topCourses || [];
  const normalizedDaily = Array.from({ length: 30 }, (_, index) => {
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() - (29 - index));
    const isoDate = date.toISOString().slice(0, 10);
    return { date: isoDate, views: sourceByDate.get(isoDate) || 0 };
  });
  const chartDaily = normalizedDaily.map((day, index) => ({
    ...day,
    views: useIllustrativeTrend ? illustrativeLearningActivityPreview[index] || 0 : day.views,
  }));
  const maxViews = Math.max(1, ...chartDaily.map((day) => day.views));
  const tickSteps = Math.min(3, maxViews);
  const getPoints = (values: number[]) => values.map((value, index) => {
    const x = left + (chartDaily.length > 1 ? index * (right - left) / (chartDaily.length - 1) : 0);
    const y = bottom - value * (bottom - top) / maxViews;
    return { x, y };
  });
  const movingAverage = chartDaily.map((_, index) => {
    const window = chartDaily.slice(Math.max(0, index - 6), index + 1);
    return window.reduce((total, day) => total + day.views, 0) / window.length;
  });
  const getSmoothPath = (values: number[]) => {
    const points = getPoints(values);
    if (points.length === 0) return '';
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
    return points.slice(1).reduce((path, point, index) => {
      const previous = points[index];
      const midX = (previous.x + point.x) / 2;
      return `${path} C ${midX} ${previous.y}, ${midX} ${point.y}, ${point.x} ${point.y}`;
    }, `M ${points[0].x} ${points[0].y}`);
  };
  const linePath = getSmoothPath(chartDaily.map((day) => day.views));
  const averagePath = getSmoothPath(movingAverage);
  const dateLabels = [...new Set([0, Math.floor((normalizedDaily.length - 1) / 2), normalizedDaily.length - 1]
    .filter((index) => index < normalizedDaily.length))]
    .map((index) => normalizedDaily[index])
    .filter((day): day is LearningAnalytics['daily'][number] => Boolean(day));
  const dateLabelIndices = dateLabels.map((day) => normalizedDaily.indexOf(day));
  const topViews = Math.max(1, ...topItems.map((item) => item.views));
  const metricItems = isAdmin
    ? [
      { value: analytics.totalViews, label: 'Student opens' },
      { value: analytics.activeLearners || 0, label: 'Active students' },
      { value: analytics.uniqueMaterials, label: 'Materials viewed' },
    ]
    : [
      { value: learningEvents, label: 'Learning events' },
      { value: activeLearningDays, label: 'Active days' },
      { value: analytics.uniqueCourses || 0, label: 'Courses opened' },
    ];

  return (
    <section className="detail-panel dashboard-learning-activity" aria-labelledby="learning-activity-heading">
      <div className="section-header dashboard-learning-activity-header">
        <div>
          <h2 id="learning-activity-heading">{isAdmin ? 'Student material activity' : 'Your learning activity'}</h2>
          <p>{useIllustrativeTrend
            ? hasRecordedActivity
              ? 'Limited history — illustrative trend shown; the counts above reflect actual activity.'
              : 'Illustrative preview — real peaks appear as learning activity is recorded.'
            : `${isAdmin ? 'Learning material' : 'Course and resource'} opens over the last ${analytics.periodDays} days`}</p>
        </div>
        <span className="panel-pill">Last 30 days</span>
      </div>
      <div className="dashboard-learning-metrics">
        {metricItems.map((item) => (
          <div className="dashboard-learning-metric" key={item.label}>
            <strong>{item.value}</strong>
            <span>{item.label}</span>
          </div>
        ))}
      </div>
      <div className="dashboard-learning-grid">
        <div className="dashboard-learning-chart-wrap">
          <h3>{isAdmin ? 'Daily material opens' : 'Daily learning activity'}</h3>
          <svg
            className="dashboard-learning-chart"
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            role="img"
            aria-label={`Daily ${isAdmin ? 'learning material' : 'learning'} activity over the last ${analytics.periodDays} days${useIllustrativeTrend ? ', illustrative trend due to limited history' : ''}`}
          >
            {Array.from({ length: tickSteps + 1 }, (_, step) => {
              const y = top + step * (bottom - top) / tickSteps;
              const value = Math.round(maxViews * (tickSteps - step) / tickSteps);
              return (
                <g key={step}>
                  <line x1={left} x2={right} y1={y} y2={y} className="dashboard-learning-gridline" />
                  <text x={left - 10} y={y + 4} textAnchor="end" className="dashboard-learning-axis-label">{value}</text>
                </g>
              );
            })}
            {dateLabelIndices.map((index) => {
              const x = left + (normalizedDaily.length > 1 ? index * (right - left) / (normalizedDaily.length - 1) : 0);
              return <line key={`grid-${index}`} x1={x} x2={x} y1={top} y2={bottom} className="dashboard-learning-gridline" />;
            })}
            {linePath ? <path d={linePath} className="dashboard-learning-line" /> : null}
            {averagePath ? <path d={averagePath} className="dashboard-learning-average-line" /> : null}
            {getPoints(chartDaily.map((day) => day.views)).map((point, index) => ({ point, index })).filter(({ index }) => index % 7 === 0 || index === chartDaily.length - 1).map(({ point, index }) => (
              <circle key={`point-${index}`} cx={point.x} cy={point.y} r="4" className="dashboard-learning-point">
                <title>{chartDaily[index]?.date}: {chartDaily[index]?.views || 0} daily opens</title>
              </circle>
            ))}
            {dateLabels.map((day) => {
              const index = normalizedDaily.indexOf(day);
              const x = left + (normalizedDaily.length > 1 ? index * (right - left) / (normalizedDaily.length - 1) : 0);
              return (
                <text key={day.date} x={x} y={chartHeight - 8} textAnchor="middle" className="dashboard-learning-axis-label">
                  {new Date(`${day.date}T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })}
                </text>
              );
            })}
          </svg>
          <div className="dashboard-learning-chart-legend" aria-label="Chart legend">
            <span className="dashboard-learning-legend-item is-daily">{useIllustrativeTrend ? 'Illustrative trend' : isAdmin ? 'Daily opens' : 'Daily learning activity'}</span>
            <span className="dashboard-learning-legend-item is-average">{useIllustrativeTrend ? 'Illustrative 7-day average' : '7-day average'}</span>
          </div>
          <div className="dashboard-learning-series-values" aria-label="Latest chart values">
            <span><strong>{isAdmin ? 'Daily opens' : 'Daily learning activity'}</strong>: {normalizedDaily[normalizedDaily.length - 1]?.views || 0}</span>
            <span><strong>7-day average</strong>: {Math.round(normalizedDaily.slice(-7).reduce((total, day) => total + day.views, 0) / 7)}</span>
          </div>
        </div>
        <div className="dashboard-learning-top">
          <h3>{isAdmin ? 'Most opened materials' : 'Your most opened courses'}</h3>
          {topItems.length === 0 ? (
            <p className="dashboard-empty-copy">{isAdmin ? 'Open a learning resource to start building your activity trend.' : 'Open a course to populate your most-opened courses list.'}</p>
          ) : (
            <ol>
              {topItems.map((material) => (
                <li key={material.title}>
                  <div className="dashboard-learning-material-label">
                    <span>{material.title}</span>
                    <strong>{material.views}</strong>
                  </div>
                  <span className="dashboard-learning-material-track" aria-hidden="true">
                    <span style={{ width: `${material.views * 100 / topViews}%` }} />
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}

function StudentDashboard({
  data,
  upcomingSessions,
  isModerator,
}: {
  data: DashboardData;
  upcomingSessions: StudySession[];
  isModerator: boolean;
}) {
  const [courseSort, setCourseSort] = useState('Course code');
  const [sessionSort, setSessionSort] = useState('Soonest first');
  const [updateSort, setUpdateSort] = useState('Newest first');
  const [resourceSort, setResourceSort] = useState('Most opened');
  const [reportSort, setReportSort] = useState('Pending first');
  const enrolledCourses = data.courses.filter((course) => course.isEnrolled);
  const sortedCourses = [...enrolledCourses].sort((left, right) =>
    courseSort === 'Course title' ? left.title.localeCompare(right.title) : left.code.localeCompare(right.code));
  const sortedSessions = [...upcomingSessions].sort((left, right) => {
    const direction = sessionSort === 'Soonest first' ? 1 : -1;
    return direction * (new Date(left.startsAt || 0).getTime() - new Date(right.startsAt || 0).getTime());
  });
  const recentNotifications = [...data.notifications]
    .sort((left, right) => {
      const direction = updateSort === 'Newest first' ? -1 : 1;
      return direction * (new Date(left.created_at).getTime() - new Date(right.created_at).getTime());
    })
    .slice(0, 3);
  const sortedReports = [...(data.reports || [])].sort((left, right) => {
    if (reportSort === 'Pending first' && left.status !== right.status) {
      return left.status === 'pending' ? -1 : 1;
    }
    const direction = reportSort === 'Oldest first' ? 1 : -1;
    return direction * (new Date(left.created_at).getTime() - new Date(right.created_at).getTime());
  });
  const sortedResources = [...data.resources].sort((left, right) => {
    const direction = resourceSort === 'Most opened' ? -1 : 1;
    return direction * (left.downloads - right.downloads);
  });
  const joinedGroups = data.groups.filter((group) => group.isMember);
  const joinedSessions = data.sessions.filter((session) => session.isEnrolled);
  const summaryStats = [
    { label: 'Materials covered', detail: 'Distinct resources you opened', value: data.learningAnalytics?.uniqueMaterials ?? '—', href: '/learning?view=resources' },
    { label: 'Study groups joined', detail: 'Groups you belong to', value: joinedGroups.length, href: '/groups' },
    { label: 'Sessions joined', detail: 'Past and upcoming sessions', value: joinedSessions.length, href: '/sessions' },
  ];

  return (
    <>
      {isModerator ? (
        <details className="detail-panel dashboard-accordion">
          <summary>
            <span className="dashboard-accordion-heading">
              <strong>Moderation workload</strong>
              <small>{data.reports?.filter((report) => report.status === 'pending').length || 0} reports await review</small>
            </span>
            <span className="dashboard-heading-actions">
              <DashboardSortPicker label="Report order" value={reportSort} options={['Pending first', 'Newest first', 'Oldest first']} onChange={setReportSort} />
              <span className="panel-pill">Moderator tools</span>
            </span>
          </summary>
          <div className="dashboard-accordion-content">
            <p>Review reports assigned to the moderation team and record a decision in the report queue.</p>
            {sortedReports.length ? (
              <div className="dashboard-record-list dashboard-horizontal-records">
                {sortedReports.slice(0, 4).map((report) => (
                  <Link key={report.id} to="/admin/reports" className="dashboard-record-row">
                    <span><strong>{report.content_title || 'Reported content'}</strong><small>{report.reason} · {report.status}</small></span>
                    <span className="dashboard-record-meta">{new Date(report.created_at).toLocaleDateString()}</span>
                  </Link>
                ))}
              </div>
            ) : null}
            <Link to="/admin/reports" className="button button-secondary button-sm">Open report queue</Link>
          </div>
        </details>
      ) : null}

      <section className="study-dashboard-hero" aria-labelledby="study-dashboard-heading">
        <div className="study-dashboard-copy">
          <p className="study-dashboard-kicker">YOUR STUDY SPACE</p>
          <h2 id="study-dashboard-heading">Welcome back, {data.profile.user.name || 'Student'}</h2>
          <p>Pick up where you left off, find your next study session, or explore a new course.</p>
          <div className="study-dashboard-actions">
            <Link to={enrolledCourses[0] ? `/courses/${enrolledCourses[0].id}` : '/courses'} className="study-dashboard-primary-action">
              {enrolledCourses.length ? 'Continue learning' : 'Browse courses'}
            </Link>
            <Link to="/ask-ai" className="study-dashboard-secondary-action">Ask StudyLink AI</Link>
          </div>
        </div>
        <div className="study-dashboard-health">
          <span className={`dashboard-status-pill ${data.health.status === 'ok' ? 'dashboard-status-ok' : 'dashboard-status-limited'}`}>
            {data.health.status === 'ok' ? 'StudyLink is online' : 'Some services need attention'}
          </span>
          <span>{data.profile.user.university || 'Your academic community'}</span>
        </div>
      </section>

      <section className="study-dashboard-stats" aria-label="Your study summary">
        {summaryStats.map((stat) => (
          <Link key={stat.label} to={stat.href} className="study-dashboard-stat">
            <span className="study-dashboard-stat-value">{stat.value}</span>
            <strong>{stat.label}</strong>
            <small>{stat.detail}</small>
          </Link>
        ))}
      </section>

      <section className="detail-panel study-dashboard-courses">
        <div>
          <div className="section-header">
            <h2>My courses</h2>
            <div className="dashboard-heading-actions">
              <DashboardSortPicker label="Course code" value={courseSort} options={['Course code', 'Course title']} onChange={setCourseSort} />
              <Link to="/courses" className="view-all-link">See all courses</Link>
            </div>
          </div>
          {enrolledCourses.length === 0 ? (
            <div className="dashboard-empty-copy study-dashboard-empty">
              <p>You are not enrolled in a course yet.</p>
              <Link to="/courses" className="button button-primary button-sm">Browse courses</Link>
            </div>
          ) : (
            <div className="study-dashboard-course-list">
              {sortedCourses.slice(0, 3).map((course) => (
                <Link key={course.id} to={`/courses/${course.id}`} className="study-dashboard-course-card">
                  <span className="study-dashboard-course-category">{course.category || 'Course'}</span>
                  <strong>{course.code}</strong>
                  <span>{course.title}</span>
                  <span className="study-dashboard-course-link">Open course hub <span aria-hidden="true">→</span></span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <details className="detail-panel dashboard-accordion">
        <summary>
          <span className="dashboard-accordion-heading">
            <strong>Schedule and updates</strong>
            <small>{upcomingSessions.length} upcoming sessions · {recentNotifications.length} recent updates</small>
          </span>
          <span className="panel-pill">Study activity</span>
        </summary>
        <div className="dashboard-accordion-content">
      <div className="dashboard-layout dashboard-student-layout">
        <section className="detail-panel">
          <div className="section-header">
            <h2>My upcoming sessions</h2>
            <div className="dashboard-heading-actions">
              <DashboardSortPicker label="Session time" value={sessionSort} options={['Soonest first', 'Latest first']} onChange={setSessionSort} />
              <Link to="/sessions" className="view-all-link">Open calendar</Link>
            </div>
          </div>
          {sortedSessions.length === 0 ? <p className="dashboard-empty-copy">No future sessions you have joined. Check your groups to find the next study session.</p> : (
            <div className="dashboard-record-list dashboard-horizontal-records">
              {sortedSessions.slice(0, 3).map((session) => (
                <div key={session.id} className="dashboard-record-row dashboard-record-static">
                  <span><strong>{session.title}</strong><small>{session.group} · {session.courseCode || 'Study group'}</small></span>
                  <span className="dashboard-record-meta">{session.startsAt ? new Date(session.startsAt).toLocaleString() : 'Time not set'}<br />{session.location || 'Location to be confirmed'}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="detail-panel">
          <div className="section-header">
            <h2>Recent updates</h2>
            <div className="dashboard-heading-actions">
              <DashboardSortPicker label="Update time" value={updateSort} options={['Newest first', 'Oldest first']} onChange={setUpdateSort} />
              <Link to="/messages" className="view-all-link">View notifications</Link>
            </div>
          </div>
          {recentNotifications.length === 0 ? <p className="dashboard-empty-copy">You are all caught up. New group and session updates will appear here.</p> : (
            <div className="dashboard-record-list dashboard-horizontal-records">
              {recentNotifications.map((notification) => (
                <Link key={notification.id} to="/messages" className="dashboard-record-row">
                  <span><strong>{notification.title}</strong><small>{notification.message}</small></span>
                  <span className="dashboard-record-meta">{new Date(notification.created_at).toLocaleDateString()}</span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
        </div>
      </details>

      <details className="detail-panel dashboard-accordion dashboard-resource-accordion">
        <summary>
          <span className="dashboard-accordion-heading">
            <span role="heading" aria-level={2}>Recently shared resources</span>
            <small>{data.resources.length} shared resource{data.resources.length === 1 ? '' : 's'}</small>
          </span>
          <span className="panel-pill">Learning materials</span>
        </summary>
        <div className="dashboard-accordion-content">
        <Link to="/learning?view=resources" className="view-all-link">Explore resources</Link>
        <DashboardSortPicker label="Resource order" value={resourceSort} options={['Most opened', 'Title']} onChange={setResourceSort} />
        {sortedResources.length === 0 ? <p className="dashboard-empty-copy">Shared study materials from your courses will show up here.</p> : (
          <div className="dashboard-record-list dashboard-horizontal-records">
            {sortedResources.slice(0, 3).map((resource) => (
              <Link key={resource.id} to={`/resources/${resource.id}`} className="dashboard-record-row">
                <span><strong>{resource.title}</strong><small>{resource.courseCode || 'Study resource'} · {resource.type}</small></span>
                <span className="dashboard-record-meta">{resource.sourceNote || 'View resource'}</span>
              </Link>
            ))}
          </div>
        )}
        </div>
      </details>
    </>
  );
}

function SupervisorReviewSummary() {
  const requirements = [...functionalRequirements, ...nonFunctionalRequirements];
  const implemented = requirements.filter((requirement) =>
    requirement.status.startsWith('Implemented') && !requirement.status.includes('Partially'),
  ).length;
  const needsReview = requirements.length - implemented;

  return (
    <section className="supervisor-review-summary" aria-labelledby="supervisor-review-heading">
      <div>
        <p className="workspace-eyebrow">SUPERVISOR CHECK-IN</p>
        <h2 id="supervisor-review-heading">Project review snapshot</h2>
        <p>Use the requirement and evidence list below to review what is implemented and what still needs validation.</p>
      </div>
      <div className="supervisor-review-counts" aria-label={`${implemented} implementation statuses and ${needsReview} remaining or caveated statuses`}>
        <span><strong>{implemented}</strong><small>marked implemented</small></span>
        <span><strong>{needsReview}</strong><small>partial or still open</small></span>
      </div>
      <button
        type="button"
        className="button button-secondary button-sm"
        onClick={() => {
          const checklist = document.getElementById('dashboard-requirements');
          if (checklist instanceof HTMLDetailsElement) checklist.open = true;
          checklist?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
      >
        Open review checklist
      </button>
    </section>
  );
}

function AdminDashboard({
  data,
  upcomingSessions,
  pendingReports,
}: {
  data: DashboardData;
  upcomingSessions: StudySession[];
  pendingReports: ContentReport[];
}) {
  const [reportSort, setReportSort] = useState('Newest first');
  const [sessionSort, setSessionSort] = useState('Soonest first');
  const [auditSort, setAuditSort] = useState('Newest first');
  const [userSort, setUserSort] = useState('Name');
  const recentAudit = data.auditEvents || [];
  const users = data.users || [];
  const sortedReports = [...pendingReports].sort((left, right) => {
    const direction = reportSort === 'Newest first' ? -1 : 1;
    return direction * (new Date(left.created_at).getTime() - new Date(right.created_at).getTime());
  });
  const sortedSessions = [...upcomingSessions].sort((left, right) => {
    const direction = sessionSort === 'Soonest first' ? 1 : -1;
    return direction * (new Date(left.startsAt || 0).getTime() - new Date(right.startsAt || 0).getTime());
  });
  const sortedAudit = [...recentAudit].sort((left, right) => {
    const direction = auditSort === 'Newest first' ? -1 : 1;
    return direction * (new Date(left.created_at).getTime() - new Date(right.created_at).getTime());
  });
  const sortedUsers = [...users].sort((left, right) =>
    userSort === 'Role' ? left.role.localeCompare(right.role) : left.full_name.localeCompare(right.full_name));

  return (
    <>
      <details className="detail-panel dashboard-accordion">
        <summary>
          <span className="dashboard-accordion-heading">
            <strong>Moderation and schedule</strong>
            <small>{pendingReports.length} reports awaiting review · {upcomingSessions.length} upcoming sessions</small>
          </span>
          <span className="panel-pill">Operations</span>
        </summary>
        <div className="dashboard-accordion-content">
      <div className="dashboard-layout">
        <section className="detail-panel">
          <div className="section-header">
            <h2>Moderation queue</h2>
            <div className="dashboard-heading-actions">
              <DashboardSortPicker label="Report time" value={reportSort} options={['Newest first', 'Oldest first']} onChange={setReportSort} />
              <Link to="/admin/reports" className="view-all-link">Review all reports</Link>
            </div>
          </div>
          {sortedReports.length === 0 ? <p className="dashboard-empty-copy">No content reports are waiting for review.</p> : (
            <div className="dashboard-record-list dashboard-horizontal-records">
              {sortedReports.slice(0, 3).map((report) => (
                <Link key={report.id} to="/admin/reports" className="dashboard-record-row">
                  <span><strong>{report.content_title || 'Content report'}</strong><small>{report.content_type} · {report.reason}</small></span>
                  <span className="dashboard-record-meta">{new Date(report.created_at).toLocaleString()}</span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="detail-panel">
          <div className="section-header">
            <h2>Upcoming academic sessions</h2>
            <div className="dashboard-heading-actions">
              <DashboardSortPicker label="Session time" value={sessionSort} options={['Soonest first', 'Latest first']} onChange={setSessionSort} />
              <Link to="/sessions" className="view-all-link">View sessions</Link>
            </div>
          </div>
          {sortedSessions.length === 0 ? <p className="dashboard-empty-copy">There are no upcoming sessions with a future date.</p> : (
            <div className="dashboard-record-list dashboard-horizontal-records">
              {sortedSessions.slice(0, 3).map((session) => (
                <div key={session.id} className="dashboard-record-row dashboard-record-static">
                  <span><strong>{session.title}</strong><small>{session.group} · {session.courseCode || 'Study group'}</small></span>
                  <span className="dashboard-record-meta">{new Date(session.startsAt || '').toLocaleString()}<br />{session.enrolledCount} enrolled</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
        </div>
      </details>

      <details className="detail-panel dashboard-accordion">
        <summary>
          <span className="dashboard-accordion-heading">
            <strong>Audit and account access</strong>
            <small>{recentAudit.length} recent events · {users.length} accounts</small>
          </span>
          <span className="panel-pill">Administration</span>
        </summary>
        <div className="dashboard-accordion-content">
      <div className="dashboard-layout">
        <section className="detail-panel">
          <div className="section-header">
            <h2>Recent audit events</h2>
            <div className="dashboard-heading-actions">
              <DashboardSortPicker label="Audit time" value={auditSort} options={['Newest first', 'Oldest first']} onChange={setAuditSort} />
              <Link to="/admin/users" className="view-all-link">Manage accounts</Link>
            </div>
          </div>
          {sortedAudit.length === 0 ? <p className="dashboard-empty-copy">No audit events have been recorded yet.</p> : (
            <div className="dashboard-record-list dashboard-horizontal-records">
              {sortedAudit.slice(0, 3).map((event) => (
                <div key={event.id} className="dashboard-record-row dashboard-record-static">
                  <span>
                    <strong>{event.action.replace(/_/g, ' ')}</strong>
                    <small>{event.actor_name || 'Former or unknown user'} · {event.entity_type} #{event.entity_id}</small>
                    {getAiReportSummary(event.payload)}
                  </span>
                  <span className="dashboard-record-meta">{new Date(event.created_at).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="detail-panel">
          <div className="section-header">
            <h2>User access and account status</h2>
            <div className="dashboard-heading-actions">
              <DashboardSortPicker label="Accounts" value={userSort} options={['Name', 'Role']} onChange={setUserSort} />
              <Link to="/admin/users" className="view-all-link">Open user administration</Link>
            </div>
          </div>
          <div className="dashboard-record-list dashboard-horizontal-records">
            {sortedUsers.slice(0, 3).map((adminUser) => (
              <div key={`${adminUser.id}-${adminUser.email}`} className="dashboard-record-row dashboard-record-static">
                <span><strong>{adminUser.full_name}</strong><small>{adminUser.email}</small></span>
                <span className={`dashboard-status-pill ${adminUser.is_suspended ? 'dashboard-status-limited' : 'dashboard-status-ok'}`}>
                  {adminUser.role} · {adminUser.is_suspended ? 'Suspended' : 'Active'}
                </span>
              </div>
            ))}
            {users.length === 0 ? <p className="dashboard-empty-copy">No user accounts were returned.</p> : null}
          </div>
        </section>
      </div>
        </div>
      </details>

      <details className="detail-panel dashboard-accordion">
        <summary>
          <span className="dashboard-accordion-heading">
            <strong>Application and data health</strong>
            <small>API, database, users, groups, and resources</small>
          </span>
          <span className={`dashboard-status-pill ${data.health.status === 'ok' ? 'dashboard-status-ok' : 'dashboard-status-limited'}`}>
            API {data.health.status}
          </span>
        </summary>
        <div className="dashboard-accordion-content">
        <div className="section-header">
          <div>
            <p className="workspace-eyebrow">Live service checks</p>
            <h2>Application and data health</h2>
          </div>
          <span className={`dashboard-status-pill ${data.health.status === 'ok' ? 'dashboard-status-ok' : 'dashboard-status-limited'}`}>
            API {data.health.status}
          </span>
        </div>
        <div className="dashboard-detail-grid">
          <StatusDetail label="API status" value={data.health.status} />
          <StatusDetail label="Database adapter" value={data.health.database} />
          <StatusDetail label="Student accounts" value={users.filter((item) => item.role === 'student').length} />
          <StatusDetail label="Administrator / moderator accounts" value={users.filter((item) => item.role !== 'student').length} />
          <StatusDetail label="Groups and memberships" value={`${data.groups.length} groups · ${data.groups.reduce((total, item) => total + item.members, 0)} memberships`} />
          <StatusDetail label="Resources and recorded opens" value={`${data.resources.length} resources · ${data.resources.reduce((total, item) => total + item.downloads, 0)} opens`} />
        </div>
        </div>
      </details>
    </>
  );
}

function getAiReportSummary(payload: AuditEvent['payload']) {
  if (!payload) return null;
  let details = payload;
  if (typeof payload === 'string') {
    try {
      details = JSON.parse(payload) as Exclude<AuditEvent['payload'], string | null | undefined>;
    } catch {
      return null;
    }
  }
  if (!details || typeof details !== 'object' || !('reason' in details)) return null;
  const report = details as { responseHeadline?: string; reason?: string; details?: string };
  return (
    <small>
      {report.responseHeadline || 'AI response'} · {report.reason || 'Reason not supplied'}
      {report.details ? ` · ${report.details}` : ''}
    </small>
  );
}

function RequirementCoverage() {
  const requirementCount = functionalRequirements.length + nonFunctionalRequirements.length;

  return (
    <details id="dashboard-requirements" className="detail-panel dashboard-requirements">
      <summary>
        <span>
          <strong>Report-to-app coverage</strong>
          <small>Functional and non-functional requirements, evidence, and remaining work</small>
        </span>
        <span className="panel-pill">{requirementCount} requirements</span>
      </summary>
      <section className="dashboard-requirement-section" aria-labelledby="functional-requirements-heading">
        <h3 id="functional-requirements-heading">Functional requirements (FR1–FR14)</h3>
        <div className="dashboard-requirement-list">
          {functionalRequirements.map((requirement) => <RequirementRow key={requirement.id} requirement={requirement} />)}
        </div>
      </section>
      <section className="dashboard-requirement-section" aria-labelledby="non-functional-requirements-heading">
        <h3 id="non-functional-requirements-heading">Non-functional requirements (NFR1–NFR11)</h3>
        <div className="dashboard-requirement-list">
          {nonFunctionalRequirements.map((requirement) => <RequirementRow key={requirement.id} requirement={requirement} />)}
        </div>
      </section>
      <p className="dashboard-requirement-note">
        Statuses reflect the current prototype and project traceability record; they are not independent certification.
        The external AI provider is not connected, hosted database availability is currently blocked, and resource
        storage and audit coverage still have documented gaps.
      </p>
    </details>
  );
}

function RequirementRow({ requirement }: { requirement: Requirement }) {
  const row = (
    <>
      <strong>{requirement.id}</strong>
      <span className="dashboard-requirement-copy">
        <span>{requirement.title}</span>
        <small>{requirement.evidence}</small>
      </span>
      <span className={`dashboard-status-pill ${requirement.status.startsWith('Implemented') && !requirement.status.includes('Partially') ? 'dashboard-status-ok' : 'dashboard-status-limited'}`}>
        {requirement.status}
      </span>
    </>
  );

  return requirement.href
    ? <Link to={requirement.href} className="dashboard-requirement-row">{row}</Link>
    : <div className="dashboard-requirement-row">{row}</div>;
}

function StatusDetail({ label, value }: { label: string; value: string | number }) {
  return (
    <Card variant="outlined" className="dashboard-detail-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </Card>
  );
}

function DashboardSortPicker({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="dashboard-sort-control">
      <span>Sorted by</span>
      <select aria-label={`Sorted by ${label}`} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  );
}

export default Dashboard;
