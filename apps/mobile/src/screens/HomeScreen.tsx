import { useCallback, useRef, useState } from 'react';
import { Modal, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { api } from '../services/api';
import type { AdminAuditEvent, AdminContentReport, AdminUser, ApiHealth, AppNotification, Course, Group, LearningAnalytics, Resource, Session } from '../types/api';
import { useMobileTheme } from '../theme';
import { EmptyState, ErrorState, LoadingState } from '../components/ScreenState';
import { CourseThumbnail } from '../components/CourseThumbnail';
import { AdminLearningActivityChart } from '../components/AdminLearningActivityChart';
import { StudentLearningActivityChart } from '../components/StudentLearningActivityChart';
import type { MainNavigation } from '../navigation/types';
import { useAuth } from '../context/AuthContext';

type DashboardData = {
  courses: Course[];
  groups: Group[];
  sessions: Session[];
  resources: Resource[];
  notifications: AppNotification[];
  reports: AdminContentReport[];
  users: AdminUser[];
  auditEvents: AdminAuditEvent[];
  learningAnalytics?: LearningAnalytics;
  health?: ApiHealth;
};
type SectionError = {
  courses?: string;
  groups?: string;
  sessions?: string;
  resources?: string;
  notifications?: string;
  moderation?: string;
  analytics?: string;
  users?: string;
  audit?: string;
  health?: string;
};
type LoadResult<T> = { data: T } | { error: unknown };

function loadSection<T>(promise: Promise<T>): Promise<LoadResult<T>> {
  return promise.then((data) => ({ data })).catch((error: unknown) => ({ error }));
}

function sectionErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Unable to load this section.';
}

export function HomeScreen() {
  const { colors, styles, sizes, spacing } = useMobileTheme();
  const { user } = useAuth();
  const navigation = useNavigation<MainNavigation>();
  const dashboardScroll = useRef<ScrollView>(null);
  const [data, setData] = useState<DashboardData>({
    courses: [],
    groups: [],
    sessions: [],
    resources: [],
    notifications: [],
    reports: [],
    users: [],
    auditEvents: [],
  });
  const [errors, setErrors] = useState<SectionError>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const [summarySort, setSummarySort] = useState('Default');
  const [moderationSort, setModerationSort] = useState('Pending first');
  const [courseSort, setCourseSort] = useState('Course code');
  const [activitySort, setActivitySort] = useState('Newest first');
  const [sessionSort, setSessionSort] = useState('Soonest first');
  const [resourceSort, setResourceSort] = useState('Most opened');

  const load = useCallback(async () => {
    setErrors({});
    const [coursesResult, groupsResult, sessionsResult, resourcesResult, notificationsResult, reportsResult, analyticsResult, usersResult, auditResult, healthResult] = await Promise.all([
      loadSection(api.courses()),
      loadSection(api.groups()),
      loadSection(api.sessions()),
      loadSection(api.resources()),
      loadSection(api.notifications()),
      loadSection(user?.role === 'moderator' || user?.role === 'admin' ? api.adminReports() : Promise.resolve({ reports: [] })),
      loadSection(api.learningAnalytics()),
      loadSection(user?.role === 'admin' ? api.adminUsers() : Promise.resolve({ users: [] })),
      loadSection(user?.role === 'admin' ? api.adminAudit({ limit: 50 }) : Promise.resolve({ events: [], total: 0, limit: 50, offset: 0 })),
      loadSection(api.health()),
    ]);
    const next: DashboardData = {
      courses: [],
      groups: [],
      sessions: [],
      resources: [],
      notifications: [],
      reports: [],
      users: [],
      auditEvents: [],
    };
    const nextErrors: SectionError = {};
    if ('data' in coursesResult) next.courses = coursesResult.data.courses;
    else nextErrors.courses = sectionErrorMessage(coursesResult.error);
    if ('data' in groupsResult) next.groups = groupsResult.data.groups;
    else nextErrors.groups = sectionErrorMessage(groupsResult.error);
    if ('data' in sessionsResult) next.sessions = sessionsResult.data.sessions;
    else nextErrors.sessions = sectionErrorMessage(sessionsResult.error);
    if ('data' in resourcesResult) next.resources = resourcesResult.data.resources;
    else nextErrors.resources = sectionErrorMessage(resourcesResult.error);
    if ('data' in notificationsResult) next.notifications = notificationsResult.data.notifications;
    else nextErrors.notifications = sectionErrorMessage(notificationsResult.error);
    if ('data' in reportsResult) next.reports = reportsResult.data.reports;
    else nextErrors.moderation = sectionErrorMessage(reportsResult.error);
    if ('data' in analyticsResult) next.learningAnalytics = analyticsResult.data;
    else nextErrors.analytics = sectionErrorMessage(analyticsResult.error);
    if ('data' in usersResult) next.users = usersResult.data.users;
    else nextErrors.users = sectionErrorMessage(usersResult.error);
    if ('data' in auditResult) next.auditEvents = auditResult.data.events;
    else nextErrors.audit = sectionErrorMessage(auditResult.error);
    if ('data' in healthResult) next.health = healthResult.data;
    else nextErrors.health = sectionErrorMessage(healthResult.error);
    setData(next);
    setErrors(nextErrors);
    setLoading(false);
  }, [user?.role]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const menuItems: { label: string; onPress: () => void }[] = [
    { label: 'Schools', onPress: () => navigation.navigate('Academic') },
    { label: 'Courses', onPress: () => navigation.navigate('CatalogCourses') },
    { label: 'Learning Hub', onPress: () => navigation.navigate('Tabs', { screen: 'Learn' }) },
    { label: 'StudyLink AI', onPress: () => navigation.navigate('Tutor') },
    { label: 'Study Groups', onPress: () => navigation.navigate('Tabs', { screen: 'Groups' }) },
    { label: 'Sessions', onPress: () => navigation.navigate('Tabs', { screen: 'Sessions' }) },
    { label: 'Dashboard', onPress: () => navigation.navigate('Tabs', { screen: 'Home' }) },
    { label: 'More tools and settings', onPress: () => navigation.navigate('More') },
    { label: 'Profile', onPress: () => navigation.navigate('Profile') },
    ...(user?.role === 'admin'
      ? [{ label: 'Administrator tools', onPress: () => navigation.navigate('Tabs', { screen: 'Admin' }) }]
      : user?.role === 'moderator'
        ? [{ label: 'Moderation queue', onPress: () => navigation.navigate('Tabs', { screen: 'Admin' }) }]
        : []),
  ];

  const recentActivity = [...data.notifications]
    .sort((a, b) => {
      const direction = activitySort === 'Newest first' ? -1 : 1;
      return direction * (new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    })
    .slice(0, 3);
  const enrolledCourses = data.courses.filter((course) => course.isEnrolled).sort((a, b) =>
    courseSort === 'Course title' ? a.title.localeCompare(b.title) : a.code.localeCompare(b.code));
  const upcomingSessions = data.sessions.filter((session) => {
    if (user?.role !== 'admin' && !session.isEnrolled) return false;
    if (!session.startsAt) return !['cancelled', 'completed'].includes(session.status.toLowerCase());
    const startsAt = new Date(session.startsAt).getTime();
    return Number.isFinite(startsAt) && startsAt >= Date.now();
  }).sort((a, b) => {
    const direction = sessionSort === 'Soonest first' ? 1 : -1;
    return direction * (new Date(a.startsAt || 0).getTime() - new Date(b.startsAt || 0).getTime());
  });
  const sortedResources = [...data.resources].sort((a, b) =>
    resourceSort === 'Title' ? a.title.localeCompare(b.title) : b.downloads - a.downloads);
  const sortedReports = [...data.reports].sort((a, b) => {
    if (moderationSort === 'Pending first' && a.status !== b.status) {
      return a.status === 'pending' ? -1 : 1;
    }
    const direction = moderationSort === 'Oldest first' ? 1 : -1;
    return direction * (new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  });

  const joinedGroups = data.groups.filter((group) => group.isMember);
  const joinedSessions = data.sessions.filter((session) => session.isEnrolled);
  const stats: {
    label: string;
    count: number | string;
    onPress: () => void;
  }[] = user?.role === 'admin'
    ? [
      { label: 'User accounts', count: data.users.length, onPress: () => navigation.navigate('Tabs', { screen: 'Admin' }) },
      { label: 'Pending reports', count: data.reports.filter((report) => report.status === 'pending').length, onPress: () => navigation.navigate('Tabs', { screen: 'Admin' }) },
      { label: 'Recent audit events', count: data.auditEvents.length, onPress: () => navigation.navigate('Tabs', { screen: 'Admin' }) },
    ]
    : user?.role === 'moderator'
    ? [
      { label: 'Study groups joined', count: joinedGroups.length, onPress: () => navigation.navigate('Tabs', { screen: 'Groups' }) },
      { label: 'Upcoming sessions', count: upcomingSessions.length, onPress: () => navigation.navigate('Tabs', { screen: 'Sessions' }) },
      { label: 'Pending reports', count: data.reports.filter((report) => report.status === 'pending').length, onPress: () => navigation.navigate('Tabs', { screen: 'Admin' }) },
    ]
    : [
      { label: 'Materials covered', count: data.learningAnalytics ? data.learningAnalytics.uniqueMaterials : '—', onPress: () => navigation.navigate('Tabs', { screen: 'Learn' }) },
      { label: 'Study groups joined', count: joinedGroups.length, onPress: () => navigation.navigate('Tabs', { screen: 'Groups' }) },
      { label: 'Sessions joined', count: joinedSessions.length, onPress: () => navigation.navigate('Tabs', { screen: 'Sessions' }) },
    ];
  const sortedStats = [...stats].sort((a, b) => {
    if (summarySort === 'Highest first') {
      const countA = typeof a.count === 'number' ? a.count : -1;
      const countB = typeof b.count === 'number' ? b.count : -1;
      return countB - countA;
    }
    if (summarySort === 'Alphabetical') return a.label.localeCompare(b.label);
    return 0;
  });
  const firstName = user?.name.trim().split(/\s+/)[0] || 'Student';
  const dashboardTabs = [
    { key: 'overview', label: 'Overview', onPress: () => dashboardScroll.current?.scrollTo({ y: 0, animated: true }) },
    { key: 'courses', label: 'Courses', onPress: () => navigation.navigate('CatalogCourses') },
    { key: 'groups', label: 'Study groups', onPress: () => navigation.navigate('Tabs', { screen: 'Groups' }) },
    { key: 'sessions', label: 'Sessions', onPress: () => navigation.navigate('Tabs', { screen: 'Sessions' }) },
    user?.role === 'admin' || user?.role === 'moderator'
      ? { key: 'staff', label: user.role === 'admin' ? 'Admin tools' : 'Review queue', onPress: () => navigation.navigate('Tabs', { screen: 'Admin' }) }
      : { key: 'learning', label: 'Learning', onPress: () => navigation.navigate('Tabs', { screen: 'Learn' }) },
  ];

  if (loading) {
    return (
      <View style={styles.screen}>
        <View style={styles.dashboardHeader}>
          <Text maxFontSizeMultiplier={1.3} style={styles.dashboardHeaderEyebrow}>STUDYLINK · {(user?.role || 'student').toUpperCase()}</Text>
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={styles.dashboardHeaderTitle}>
            {user?.role === 'admin' ? 'Admin dashboard' : user?.role === 'moderator' ? 'Moderator dashboard' : 'Student dashboard'}
          </Text>
        </View>
        <View style={[styles.content, styles.dashboardSheet, { justifyContent: 'center' }]}><LoadingState /></View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.dashboardHeader}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.gap }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.dashboardHeaderEyebrow}>STUDYLINK · {(user?.role || 'student').toUpperCase()}</Text>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={styles.dashboardHeaderTitle}>
              {user?.role === 'admin' ? 'Admin dashboard' : user?.role === 'moderator' ? 'Moderator dashboard' : 'Student dashboard'}
            </Text>
            <Text maxFontSizeMultiplier={1.3} style={styles.dashboardHeaderSubtitle}>Good to see you, {firstName}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.gap }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open navigation menu"
              accessibilityState={{ expanded: menuVisible }}
              onPress={() => setMenuVisible(true)}
              style={[styles.dashboardPill, { borderWidth: 1, borderColor: '#93B8EA' }]}
            >
              <Text maxFontSizeMultiplier={1.3} style={{ color: colors.pillText, fontWeight: '700' }}>Menu</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open profile"
              onPress={() => navigation.navigate('Profile')}
              style={{
                width: sizes.touchTarget,
                height: sizes.touchTarget,
                borderRadius: sizes.touchTarget / 2,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#FFFFFF',
                borderWidth: 2,
                borderColor: '#C8D9F1',
              }}
            >
              <Text maxFontSizeMultiplier={1.3} style={{ color: colors.navy, fontWeight: '800' }}>
                {user?.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'S'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
      <ScrollView
        ref={dashboardScroll}
        style={[styles.screen, styles.dashboardSheet]}
        contentContainerStyle={[styles.content, { paddingTop: spacing.section, paddingHorizontal: spacing.page }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      >
        <ScrollView
          horizontal
          accessibilityRole="tablist"
          showsHorizontalScrollIndicator={false}
          style={{ marginBottom: spacing.gap }}
          contentContainerStyle={{ flexDirection: 'row', gap: spacing.gap, paddingRight: spacing.gap }}
        >
          {dashboardTabs.map((tab) => (
            <Pressable
              key={tab.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab.key === 'overview' }}
              onPress={tab.onPress}
              style={{
                flexShrink: 0,
                minHeight: sizes.touchTarget,
                justifyContent: 'center',
                borderColor: tab.key === 'overview' ? colors.navy : colors.border,
                borderRadius: 20,
                borderWidth: 1,
                paddingHorizontal: spacing.section,
                paddingVertical: spacing.gap,
                backgroundColor: tab.key === 'overview' ? colors.surface : colors.background,
              }}
            >
              <Text maxFontSizeMultiplier={1.3} style={{ color: colors.ink, fontWeight: '700' }}>{tab.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <DashboardSectionHeading
          title={user?.role === 'admin' ? 'Operations snapshot' : 'Learning snapshot'}
          sortValue={summarySort}
          sortOptions={['Default', 'Highest first', 'Alphabetical']}
          onSortChange={setSummarySort}
          colors={colors}
          styles={styles}
        />
        {data.learningAnalytics
          ? user?.role === 'admin'
            ? <AdminLearningActivityChart analytics={data.learningAnalytics} />
            : <StudentLearningActivityChart analytics={data.learningAnalytics} />
          : null}
        {errors.analytics ? <ErrorState message={`Learning activity unavailable: ${errors.analytics}`} onRetry={load} /> : null}
        <View style={[styles.dashboardCard, { marginBottom: spacing.gap }]}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={[styles.cardTitle, { marginBottom: 0 }]}>Workspace health</Text>
          <Text maxFontSizeMultiplier={1.3} style={styles.subtitle}>
            API {data.health?.status || 'Unavailable'} · Database {data.health?.database || 'Unavailable'}
          </Text>
          {errors.health ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{errors.health}</Text> : null}
        </View>
        {user?.role === 'admin' && errors.users ? <ErrorState message={`Account totals unavailable: ${errors.users}`} onRetry={load} /> : null}
        {user?.role === 'admin' && errors.moderation ? <ErrorState message={`Report totals unavailable: ${errors.moderation}`} onRetry={load} /> : null}
        {user?.role === 'admin' && errors.audit ? <ErrorState message={`Audit totals unavailable: ${errors.audit}`} onRetry={load} /> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.gap, marginBottom: spacing.gap }}>
          {sortedStats.map((stat) => (
            <Pressable
              key={stat.label}
              accessibilityRole="button"
              accessibilityLabel={`${stat.label}: ${stat.count}`}
              onPress={stat.onPress}
              style={styles.dashboardMetric}
            >
              <Text maxFontSizeMultiplier={1.3} style={{ color: colors.navy, fontSize: sizes.sectionTitle, fontWeight: '800' }}>{stat.count}</Text>
              <Text maxFontSizeMultiplier={1.3} style={{ color: colors.secondary, fontSize: sizes.muted, lineHeight: sizes.mutedLineHeight, flex: 1, flexWrap: 'wrap' }}>{stat.label}</Text>
            </Pressable>
          ))}
        </View>
        <View style={[styles.dashboardCard, { marginBottom: spacing.section }]}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={[styles.cardTitle, { marginBottom: 0 }]}>Academic directory</Text>
          <Text maxFontSizeMultiplier={1.3} style={styles.subtitle}>
            {data.courses.length} courses · {enrolledCourses.length} enrolled
          </Text>
          <SeeAllLink label="Browse courses" onPress={() => navigation.navigate('CatalogCourses')} />
        </View>

        {user?.role === 'moderator' ? (
          <>
            <DashboardSectionHeading
              title="Moderation queue"
              sortValue={moderationSort}
              sortOptions={['Pending first', 'Newest first', 'Oldest first']}
              onSortChange={setModerationSort}
              colors={colors}
              styles={styles}
            />
            {errors.moderation ? <ErrorState message={errors.moderation} onRetry={load} /> : sortedReports.length ? (
              <>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.gap, paddingBottom: spacing.gap }}>
                  {sortedReports.slice(0, 3).map((report) => (
                    <Pressable
                      key={report.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Review report ${report.id}: ${report.content_title || 'reported content'}, ${report.status}`}
                      onPress={() => navigation.navigate('Tabs', { screen: 'Admin' })}
                      style={[styles.compactCard, { width: sizes.compactCardWidth, minHeight: sizes.compactRow }]}
                    >
                      <Text maxFontSizeMultiplier={1.3} style={styles.cardTitle}>
                        {report.content_title || `${report.content_type} report`}
                      </Text>
                      <Text maxFontSizeMultiplier={1.3} style={{ color: colors.secondary, fontSize: sizes.secondary }}>
                        {report.content_type} · {report.status} · {report.reason}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => navigation.navigate('Tabs', { screen: 'Admin' })}
                  style={styles.dashboardSeeAll}
                >
                  <Text maxFontSizeMultiplier={1.3} style={{ color: colors.blue, fontWeight: '700' }}>See all reports</Text>
                </Pressable>
              </>
            ) : <EmptyState message="No moderation reports are available." />}
          </>
        ) : null}

        <DashboardSectionHeading title="My courses" sortValue={courseSort} sortOptions={['Course code', 'Course title']} onSortChange={setCourseSort} colors={colors} styles={styles} />
        {errors.courses ? <ErrorState message={errors.courses} onRetry={load} /> : enrolledCourses.length ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.gap, paddingBottom: spacing.gap }}>
              {enrolledCourses.slice(0, 3).map((course) => (
                <Pressable
                  key={course.id}
                  accessibilityRole="button"
                  onPress={() => navigation.navigate('AcademicCourseDetail', { id: course.id })}
                  style={[styles.compactCard, { width: sizes.courseCardWidth, minHeight: sizes.compactRow, flexDirection: 'row', alignItems: 'center', gap: spacing.gap }]}
                >
                  <CourseThumbnail imageUrl={course.image_url} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text maxFontSizeMultiplier={1.3} style={[styles.cardTitle, { marginBottom: 0 }]}>{course.code} · {course.title}</Text>
                    <Text maxFontSizeMultiplier={1.3} style={{ color: colors.secondary, fontSize: sizes.secondary }}>Open course</Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
            <SeeAllLink label="See all courses" onPress={() => navigation.navigate('CatalogCourses')} />
          </>
        ) : <EmptyState message="No enrolled courses yet. Browse the course catalog to get started." />}

        <DashboardSectionHeading title="Recent activity" sortValue={activitySort} sortOptions={['Newest first', 'Oldest first']} onSortChange={setActivitySort} colors={colors} styles={styles} />
        {errors.notifications ? <ErrorState message={errors.notifications} onRetry={load} /> : recentActivity.length ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.gap, paddingBottom: spacing.gap }}>
              {recentActivity.slice(0, 3).map((item) => (
                <Pressable key={item.id} accessibilityRole="button" onPress={() => navigation.navigate('Notifications')} style={[styles.compactCard, { width: sizes.compactCardWidth, minHeight: sizes.compactRow }]}>
                  <Text maxFontSizeMultiplier={1.3} style={[styles.cardTitle, { marginBottom: 0 }]}>{item.title}</Text>
                  <Text maxFontSizeMultiplier={1.3} style={{ color: colors.secondary, fontSize: sizes.secondary }}>{item.message}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <SeeAllLink label="See all activity" onPress={() => navigation.navigate('Notifications')} />
          </>
        ) : <EmptyState message="No recent activity yet." />}

        <DashboardSectionHeading title="Upcoming sessions" sortValue={sessionSort} sortOptions={['Soonest first', 'Latest first']} onSortChange={setSessionSort} colors={colors} styles={styles} />
        {errors.sessions ? <ErrorState message={errors.sessions} onRetry={load} /> : upcomingSessions.length ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.gap, paddingBottom: spacing.gap }}>
              {upcomingSessions.slice(0, 3).map((session) => (
                <Pressable key={session.id} accessibilityRole="button" onPress={() => navigation.navigate('SessionDetail', { id: session.id })} style={[styles.compactCard, { width: sizes.compactCardWidth, minHeight: sizes.compactRow }]}>
                  <Text maxFontSizeMultiplier={1.3} style={[styles.cardTitle, { marginBottom: 0 }]}>{session.title}</Text>
                  <Text maxFontSizeMultiplier={1.3} style={{ color: colors.secondary, fontSize: sizes.secondary }}>{session.dayOfWeek || session.startsAt || 'Scheduled session'} · {session.location || 'Online'}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <SeeAllLink label="See all sessions" onPress={() => navigation.navigate('Tabs', { screen: 'Sessions' })} />
          </>
        ) : <EmptyState message="No upcoming sessions yet." />}

        <DashboardSectionHeading title="Learning resources" sortValue={resourceSort} sortOptions={['Most opened', 'Title']} onSortChange={setResourceSort} colors={colors} styles={styles} />
        {errors.resources ? <ErrorState message={errors.resources} onRetry={load} /> : sortedResources.length ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.gap, paddingBottom: spacing.gap }}>
              {sortedResources.slice(0, 3).map((resource) => (
                <Pressable key={resource.id} accessibilityRole="button" onPress={() => navigation.navigate('ResourceDetail', { id: resource.id })} style={[styles.compactCard, { width: sizes.compactCardWidth, minHeight: sizes.compactRow }]}>
                  <Text maxFontSizeMultiplier={1.3} style={[styles.cardTitle, { marginBottom: 0 }]}>{resource.title}</Text>
                  <Text maxFontSizeMultiplier={1.3} style={{ color: colors.secondary, fontSize: sizes.secondary }}>{resource.courseCode || resource.type}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <SeeAllLink label="See all resources" onPress={() => navigation.navigate('Tabs', { screen: 'Learn' })} />
          </>
        ) : <EmptyState message="No learning resources available yet." />}
      </ScrollView>

      <Modal
        animationType="slide"
        onRequestClose={() => setMenuVisible(false)}
        transparent
        visible={menuVisible}
      >
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close navigation menu"
            onPress={() => setMenuVisible(false)}
            style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#00000066' }}
          />
          <View
            accessibilityViewIsModal
            style={{
              width: '84%',
              maxWidth: 340,
              height: '100%',
              backgroundColor: colors.surface,
              borderRightColor: colors.border,
              borderRightWidth: 1,
              paddingHorizontal: 20,
              paddingTop: 32,
              paddingBottom: 24,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <Text accessibilityRole="header" style={[styles.title, { fontSize: 24 }]}>StudyLink</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close navigation menu"
                onPress={() => setMenuVisible(false)}
                hitSlop={8}
                style={{ padding: 8 }}
              >
                <Text style={[styles.secondaryButtonText, { fontSize: 16 }]}>Close</Text>
              </Pressable>
            </View>
            <ScrollView>
              {menuItems.map((item) => (
                <Pressable
                  key={item.label}
                  accessibilityRole="button"
                  onPress={() => {
                    setMenuVisible(false);
                    item.onPress();
                  }}
                  style={{
                    minHeight: 48,
                    justifyContent: 'center',
                    borderBottomColor: colors.border,
                    borderBottomWidth: 1,
                    paddingVertical: 10,
                  }}
                >
                  <Text style={[styles.cardTitle, { marginBottom: 0 }]}>{item.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function SeeAllLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors, styles, sizes } = useMobileTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.dashboardSeeAll}>
      <Text maxFontSizeMultiplier={1.3} style={{ color: colors.blue, fontSize: sizes.body, fontWeight: '700' }}>{label} ›</Text>
    </Pressable>
  );
}

function DashboardSectionHeading({
  title,
  sortValue,
  sortOptions,
  onSortChange,
  colors,
  styles,
}: {
  title: string;
  sortValue: string;
  sortOptions: string[];
  onSortChange: (value: string) => void;
  colors: ReturnType<typeof useMobileTheme>['colors'];
  styles: ReturnType<typeof useMobileTheme>['styles'];
}) {
  const [visible, setVisible] = useState(false);
  const { sizes, spacing } = useMobileTheme();

  return (
    <View style={styles.dashboardSectionHeading}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={[styles.cardTitle, { flex: 1, fontSize: sizes.sectionTitle, marginBottom: 0 }]}>{title}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Sorted by ${sortValue}. Change sorting`}
        accessibilityState={{ expanded: visible }}
        onPress={() => setVisible(true)}
        style={[styles.secondaryButton, styles.dashboardSortButton]}
      >
        <Text maxFontSizeMultiplier={1.3} style={[styles.secondaryButtonText, { fontSize: sizes.body }]}>Sorted by: {sortValue} ⌄</Text>
      </Pressable>
      <Modal transparent animationType="fade" visible={visible} onRequestClose={() => setVisible(false)}>
        <View style={{ flex: 1, justifyContent: 'center', padding: spacing.page, backgroundColor: '#0B1E35AA' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close sorting options"
            onPress={() => setVisible(false)}
            style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
          />
          <View accessibilityViewIsModal style={{ backgroundColor: colors.surface, borderRadius: sizes.cardRadius, padding: spacing.card, gap: spacing.gap }}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={styles.cardTitle}>Sort {title.toLowerCase()}</Text>
            {sortOptions.map((option) => (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityState={{ checked: sortValue === option }}
                onPress={() => {
                  onSortChange(option);
                  setVisible(false);
                }}
                style={[styles.secondaryButton, { minHeight: sizes.touchTarget, justifyContent: 'flex-start', borderColor: sortValue === option ? colors.blue : colors.border }]}
              >
                <Text maxFontSizeMultiplier={1.3} style={styles.secondaryButtonText}>{option}</Text>
              </Pressable>
            ))}
            <Pressable accessibilityRole="button" onPress={() => setVisible(false)} style={[styles.button, { minHeight: sizes.touchTarget }]}>
              <Text maxFontSizeMultiplier={1.3} style={styles.buttonText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}
