import { useCallback, useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, Text as NativeText, TextInput, View, type TextProps } from 'react-native';
import { Card } from '../components/Card';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import type { AcademicCourse, AcademicProgram, AcademicSchool, AdminAiProvider, AdminAuditEvent, AdminContentReport, AdminUser, ApiHealth, LearningAnalytics } from '../types/api';
import { AdminLearningActivityChart } from '../components/AdminLearningActivityChart';
import { useMobileTheme } from '../theme';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const sections = [
  { key: 'overview', label: 'Overview' },
  { key: 'academic', label: 'Academic setup' },
  { key: 'ai', label: 'AI service' },
  { key: 'users', label: 'Users and roles' },
  { key: 'audit', label: 'Audit log' },
  { key: 'reports', label: 'Report review queue' },
] as const;

type AdminSection = typeof sections[number]['key'];
const AUDIT_PAGE_SIZE = 25;
const AUDIT_MODULES = ['auth', 'admin', 'moderation', 'profile', 'ai'];

function Text(props: TextProps) {
  return <NativeText maxFontSizeMultiplier={1.3} {...props} />;
}

function csvCell(value: unknown) {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function displayDate(value: string | null) {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Not recorded' : date.toLocaleString();
}

export function AdminConsoleScreen() {
  const { user } = useAuth();
  const { colors, styles, sizes, spacing } = useMobileTheme();
  const [section, setSection] = useState<AdminSection>(user?.role === 'moderator' ? 'reports' : 'overview');
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [events, setEvents] = useState<AdminAuditEvent[]>([]);
  const [reports, setReports] = useState<AdminContentReport[]>([]);
  const [schools, setSchools] = useState<AcademicSchool[]>([]);
  const [programs, setPrograms] = useState<AcademicProgram[]>([]);
  const [courses, setCourses] = useState<AcademicCourse[]>([]);
  const [provider, setProvider] = useState<AdminAiProvider>();
  const [health, setHealth] = useState<ApiHealth>();
  const [learningAnalytics, setLearningAnalytics] = useState<LearningAnalytics>();
  const [analyticsError, setAnalyticsError] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [programName, setProgramName] = useState('');
  const [programCode, setProgramCode] = useState('');
  const [selectedSchoolId, setSelectedSchoolId] = useState<number>();
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [selectedProgramId, setSelectedProgramId] = useState<number>();
  const [resourceTitle, setResourceTitle] = useState('');
  const [resourceUrl, setResourceUrl] = useState('');
  const [resourceSource, setResourceSource] = useState('');
  const [resourceType, setResourceType] = useState('note');
  const [selectedResourceCourseId, setSelectedResourceCourseId] = useState<number>();
  const [showReviewed, setShowReviewed] = useState(false);
  const [showAllRows, setShowAllRows] = useState(false);
  const [expandedRecordKey, setExpandedRecordKey] = useState<string>();
  const [overviewSort, setOverviewSort] = useState('Highest first');
  const [sortOrder, setSortOrder] = useState('Newest first');
  const [auditModule, setAuditModule] = useState('');
  const [auditOffset, setAuditOffset] = useState(0);
  const [auditTotal, setAuditTotal] = useState(0);
  const [exportingAudit, setExportingAudit] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const visibleSections = user?.role === 'moderator'
    ? sections.filter((item) => item.key === 'reports')
    : sections;

  const loadSection = useCallback(async () => {
    if (user?.role !== 'admin' && !(user?.role === 'moderator' && section === 'reports')) return;
    setLoading(true);
    setError('');
    try {
      if (section === 'users') {
        const result = await api.adminUsers();
        setUsers(result.users);
      } else if (section === 'audit') {
        const result = await api.adminAudit({
          limit: AUDIT_PAGE_SIZE,
          offset: auditOffset,
          module: auditModule || undefined,
        });
        setEvents(result.events);
        setAuditTotal(result.total);
      } else if (section === 'reports') {
        const result = await api.adminReports();
        setReports(result.reports);
      } else if (section === 'academic') {
        const [schoolResult, programResult, courseResult] = await Promise.all([
          api.academicSchools(),
          api.academicPrograms(),
          api.academicCourses(),
        ]);
        setSchools(schoolResult.schools);
        setPrograms(programResult.programs);
        setCourses(courseResult.courses);
      } else if (section === 'ai') {
        const [providerResult, healthResult] = await Promise.all([api.adminAiProvider(), api.health()]);
        setProvider(providerResult.provider);
        setHealth(healthResult);
      } else {
        const analyticsRequest = api.learningAnalytics().then(
          (analytics) => ({ analytics }),
          (analyticsLoadError: unknown) => ({
            error: analyticsLoadError instanceof Error ? analyticsLoadError.message : 'Learning analytics could not be loaded.',
          }),
        );
        const [userResult, reportResult, auditResult, providerResult, healthResult, analyticsResult] = await Promise.all([
          api.adminUsers(),
          api.adminReports(),
          api.adminAudit(),
          api.adminAiProvider(),
          api.health(),
          analyticsRequest,
        ]);
        setUsers(userResult.users);
        setReports(reportResult.reports);
        setEvents(auditResult.events);
        setAuditTotal(auditResult.total);
        setProvider(providerResult.provider);
        setHealth(healthResult);
        if ('analytics' in analyticsResult) {
          setLearningAnalytics(analyticsResult.analytics);
          setAnalyticsError('');
        } else {
          setLearningAnalytics(undefined);
          setAnalyticsError(analyticsResult.error);
        }
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Administrator data could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [auditModule, auditOffset, section, user?.role]);

  async function addSchool() {
    if (!schoolName.trim()) {
      setError('Enter a school name.');
      return;
    }
    setError('');
    setNotice('');
    try {
      await api.createAcademicSchool({ name: schoolName.trim(), shortCode: schoolCode.trim() || undefined });
      setSchoolName('');
      setSchoolCode('');
      setNotice('School added to the academic directory.');
      await loadSection();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'The school could not be added.');
    }
  }

  async function addProgram() {
    if (!selectedSchoolId || !programName.trim()) {
      setError('Choose a school and enter a program name.');
      return;
    }
    setError('');
    setNotice('');
    try {
      await api.createAcademicProgram({
        schoolId: selectedSchoolId,
        name: programName.trim(),
        code: programCode.trim() || undefined,
      });
      setProgramName('');
      setProgramCode('');
      setNotice('Program added to the academic directory.');
      await loadSection();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'The program could not be added.');
    }
  }

  async function addCourse() {
    if (!selectedProgramId || !courseCode.trim() || !courseTitle.trim()) {
      setError('Choose a program and enter a course code and title.');
      return;
    }
    setError('');
    setNotice('');
    try {
      await api.createAcademicCourse({
        programId: selectedProgramId,
        code: courseCode.trim(),
        title: courseTitle.trim(),
        description: 'Overview coming soon',
      });
      setCourseCode('');
      setCourseTitle('');
      setNotice('Course added to the academic directory.');
      await loadSection();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'The course could not be added.');
    }
  }

  async function addResource() {
    if (!selectedResourceCourseId || !resourceTitle.trim() || !resourceUrl.trim() || !resourceSource.trim()) {
      setError('Choose a course and enter a title, URL, and source note.');
      return;
    }
    setError('');
    setNotice('');
    try {
      await api.createAcademicResource(selectedResourceCourseId, {
        title: resourceTitle.trim(),
        url: resourceUrl.trim(),
        resourceType,
        sourceNote: resourceSource.trim(),
      });
      setResourceTitle('');
      setResourceUrl('');
      setResourceSource('');
      setNotice('Course resource added.');
      await loadSection();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'The course resource could not be added.');
    }
  }

  useEffect(() => {
    void loadSection();
  }, [loadSection]);

  async function changeRole(target: AdminUser) {
    const role = target.role === 'admin' ? 'student' : 'admin';
    setBusyId(target.id);
    setError('');
    setNotice('');
    try {
      await api.updateAdminUserRole(target.id, role);
      setNotice(`Role updated for ${target.full_name}.`);
      await loadSection();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'The user role could not be updated.');
    } finally {
      setBusyId(null);
    }
  }

  async function changeSuspension(target: AdminUser) {
    const suspended = !target.is_suspended;
    setBusyId(target.id);
    setError('');
    setNotice('');
    try {
      await api.updateAdminUserSuspension(target.id, suspended);
      setNotice(suspended ? 'The user account was suspended.' : 'The user account was restored.');
      await loadSection();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'The account status could not be updated.');
    } finally {
      setBusyId(null);
    }
  }

  async function reviewReport(report: AdminContentReport, action: 'dismiss' | 'remove' | 'escalate') {
    setBusyId(report.id);
    setError('');
    setNotice('');
    try {
      await api.reviewAdminReport(report.id, action);
      setNotice(`Report #${report.id} was ${action === 'remove' ? 'removed' : action === 'dismiss' ? 'dismissed' : 'escalated'}.`);
      await loadSection();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'The report decision could not be saved.');
    } finally {
      setBusyId(null);
    }
  }

  async function exportAudit() {
    setExportingAudit(true);
    setError('');
    try {
      if (!FileSystem.cacheDirectory) throw new Error('A temporary export location is unavailable.');
      if (!(await Sharing.isAvailableAsync())) throw new Error('File sharing is not available on this device.');
      const header = ['Time', 'User', 'Action', 'Module', 'Description', 'IP address'];
      const rows = events.map((event) => [
        event.created_at,
        event.actor_name || (event.actor_user_id ? `User ${event.actor_user_id}` : 'Anonymous'),
        event.action,
        event.module,
        event.description,
        event.ip_address,
      ]);
      const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
      const exportUri = `${FileSystem.cacheDirectory}studylink-audit-log-${Date.now()}.csv`;
      await FileSystem.writeAsStringAsync(exportUri, csv);
      await Sharing.shareAsync(exportUri, {
        dialogTitle: 'Export StudyLink audit log',
        mimeType: 'text/csv',
        UTI: 'public.comma-separated-values-text',
      });
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : 'The audit log could not be exported.');
    } finally {
      setExportingAudit(false);
    }
  }

  function confirmReportAction(report: AdminContentReport, action: 'dismiss' | 'remove' | 'escalate') {
    if (action === 'dismiss') {
      void reviewReport(report, action);
      return;
    }
    Alert.alert(
      action === 'remove' ? 'Remove reported content?' : 'Escalate this report?',
      action === 'remove'
        ? `This removes "${report.content_title || 'reported content'}" and records the decision.`
        : `Escalate report #${report.id} for further review?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: action === 'remove' ? 'Remove' : 'Escalate',
          style: action === 'remove' ? 'destructive' : 'default',
          onPress: () => { void reviewReport(report, action); },
        },
      ],
    );
  }

  if (user?.role !== 'admin' && user?.role !== 'moderator') {
    return (
      <View style={[styles.screen, styles.content]}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={styles.title}>Staff access required</Text>
        <Text maxFontSizeMultiplier={1.3} style={styles.subtitle}>These review tools are available only to moderators and administrators.</Text>
      </View>
    );
  }

  const visibleReports = reports.filter((report) => showReviewed || report.status === 'pending');
  const sortedUsers = [...users].sort((a, b) => {
    const direction = sortOrder === 'Newest first' ? -1 : 1;
    return direction * (new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime());
  });
  const sortedEvents = [...events].sort((a, b) => {
    const direction = sortOrder === 'Newest first' ? -1 : 1;
    return direction * (new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  });
  const sortedReports = [...visibleReports].sort((a, b) => {
    const direction = sortOrder === 'Newest first' ? -1 : 1;
    return direction * (new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  });
  const displayedUsers = showAllRows ? sortedUsers : sortedUsers.slice(0, 3);
  const displayedEvents = showAllRows ? sortedEvents : sortedEvents.slice(0, 3);
  const displayedReports = showAllRows ? sortedReports : sortedReports.slice(0, 3);
  const overviewStats = [
    { label: 'Accounts', value: users.length, target: 'users' as const },
    { label: 'Pending reports', value: reports.filter((report) => report.status === 'pending').length, target: 'reports' as const },
    { label: 'Recent audit events', value: events.length, target: 'audit' as const },
  ].sort((a, b) => {
    if (overviewSort === 'Highest first') return b.value - a.value;
    if (overviewSort === 'Alphabetical') return a.label.localeCompare(b.label);
    return 0;
  });

  return (
    <View style={styles.screen}>
      <View style={styles.dashboardHeader}>
        <Text maxFontSizeMultiplier={1.3} style={styles.dashboardHeaderEyebrow}>STUDYLINK · {user.role === 'moderator' ? 'MODERATION' : 'ADMINISTRATION'}</Text>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={styles.dashboardHeaderTitle}>
          {user.role === 'moderator' ? 'Moderator tools' : 'Admin tools'}
        </Text>
      </View>
      <ScrollView style={[styles.screen, styles.dashboardSheet]} contentContainerStyle={[styles.content, { paddingTop: spacing.section, paddingHorizontal: spacing.page }]}>

      <ScrollView horizontal accessibilityRole="tablist" showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }} contentContainerStyle={{ flexDirection: 'row', gap: 8, paddingRight: 8 }}>
        {visibleSections.map((item) => (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: section === item.key }}
            onPress={() => setSection(item.key)}
            style={{
              flexShrink: 0,
              minHeight: 44,
              justifyContent: 'center',
              borderColor: section === item.key ? colors.navy : colors.border,
              borderRadius: 20,
              borderWidth: 1,
              paddingHorizontal: 12,
              paddingVertical: 9,
              backgroundColor: section === item.key ? colors.surface : colors.background,
            }}
          >
            <Text maxFontSizeMultiplier={1.3} style={{ color: colors.ink, fontWeight: '700' }}>{item.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {section === 'overview' ? (
        <View style={[styles.dashboardSectionHeading, { marginTop: 0 }]}>
          <Text accessibilityRole="header" style={[styles.cardTitle, { flex: 1, fontSize: sizes.sectionTitle, marginBottom: 0 }]}>Operations snapshot</Text>
          <AdminSortDropdown sortValue={overviewSort} options={['Highest first', 'Alphabetical', 'Default']} onChange={setOverviewSort} colors={colors} styles={styles} />
        </View>
      ) : null}
      {section !== 'overview' && section !== 'academic' && section !== 'ai' ? (
        <View style={[styles.dashboardSectionHeading, { marginTop: 0 }]}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={[styles.cardTitle, { flex: 1, fontSize: sizes.sectionTitle, marginBottom: 0 }]}>
            {section === 'users' ? 'Users and roles' : section === 'audit' ? 'Audit log' : 'Report review queue'}
          </Text>
          <AdminSortDropdown sortValue={sortOrder} options={['Newest first', 'Oldest first']} onChange={setSortOrder} colors={colors} styles={styles} />
        </View>
      ) : null}

      {error ? <Text accessibilityRole="alert" style={{ color: colors.danger, marginBottom: 10 }}>{error}</Text> : null}
      {notice ? <Text accessibilityLiveRegion="polite" style={{ color: colors.success, marginBottom: 10 }}>{notice}</Text> : null}
      {loading ? <Text accessibilityRole="progressbar" style={styles.subtitle}>Loading...</Text> : null}
      {section === 'audit' ? (
        <>
          <ScrollView horizontal accessibilityRole="tablist" showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 8 }}>
            {[{ label: 'All modules', value: '' }, ...AUDIT_MODULES.map((value) => ({ label: value, value }))].map((item) => (
              <Pressable
                key={item.label}
                accessibilityRole="tab"
                accessibilityState={{ selected: auditModule === item.value }}
                onPress={() => {
                  setAuditOffset(0);
                  setAuditModule(item.value);
                }}
                style={[styles.secondaryButton, { minHeight: sizes.touchTarget, paddingVertical: spacing.gap }, auditModule === item.value && { borderColor: colors.navy }]}
              >
                <Text style={styles.secondaryButtonText}>{item.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
            <Pressable accessibilityRole="button" onPress={() => { void loadSection(); }}             style={[styles.secondaryButton, { minHeight: sizes.touchTarget }]}>
              <Text style={styles.secondaryButtonText}>Refresh</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={events.length === 0 || exportingAudit}
              onPress={() => { void exportAudit(); }}
              style={[styles.dashboardPill, { opacity: events.length === 0 || exportingAudit ? 0.55 : 1 }]}
            >
              <Text style={styles.buttonText}>{exportingAudit ? 'Preparing export…' : 'Export CSV'}</Text>
            </Pressable>
          </View>
          <Text style={[styles.subtitle, { marginBottom: 8 }]}>
            {auditTotal === 0 ? 'Showing 0 of 0 events' : `Showing ${auditOffset + 1}-${Math.min(auditOffset + events.length, auditTotal)} of ${auditTotal} events`}
          </Text>
        </>
      ) : null}
      {!loading && section === 'overview' ? (
        <>
          {analyticsError ? <Text accessibilityRole="alert" style={{ color: colors.danger, marginBottom: spacing.gap }}>Learning activity unavailable: {analyticsError}</Text> : null}
          {learningAnalytics ? <AdminLearningActivityChart analytics={learningAnalytics} /> : null}
          <View style={[styles.dashboardCard, { marginBottom: spacing.gap }]}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={[styles.cardTitle, { marginBottom: 0 }]}>Workspace health</Text>
            <Text maxFontSizeMultiplier={1.3} style={styles.subtitle}>
              API {health?.status || 'Unavailable'} · Database {health?.database || 'Unavailable'} · AI {provider?.enabled && provider.configured ? 'Configured' : provider?.enabled ? 'Needs setup' : 'Local'}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.gap }}>
            {overviewStats.map((item) => (
              <Pressable
                key={item.target}
                accessibilityRole="button"
                onPress={() => setSection(item.target)}
                style={styles.dashboardMetric}
              >
                <Text maxFontSizeMultiplier={1.3} style={{ color: colors.navy, fontSize: sizes.sectionTitle, fontWeight: '800' }}>{item.value}</Text>
                <Text maxFontSizeMultiplier={1.3} style={{ color: colors.ink, fontSize: sizes.muted, fontWeight: '600', flex: 1 }}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={[styles.dashboardCard, { marginBottom: spacing.gap }]}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={[styles.cardTitle, { marginBottom: 0 }]}>Academic directory</Text>
            <Text maxFontSizeMultiplier={1.3} style={styles.subtitle}>{schools.length} schools · {programs.length} programs · {courses.length} courses</Text>
          </View>
        </>
      ) : null}
      {!loading && section === 'academic' ? (
        <>
          <Card>
            <Text accessibilityRole="header" style={styles.cardTitle}>Add a school</Text>
            <TextInput accessibilityLabel="School name" placeholder="School name" placeholderTextColor={colors.muted} value={schoolName} onChangeText={setSchoolName} style={styles.input} />
            <TextInput accessibilityLabel="School code (optional)" placeholder="School code (optional)" placeholderTextColor={colors.muted} value={schoolCode} onChangeText={setSchoolCode} style={styles.input} />
            <Pressable accessibilityRole="button" onPress={() => { void addSchool(); }} style={styles.button}><Text style={styles.buttonText}>Add school</Text></Pressable>
          </Card>
          <Card>
            <Text accessibilityRole="header" style={styles.cardTitle}>Add a program</Text>
            <Text style={styles.subtitle}>Choose a school</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 10 }}>
              {schools.map((school) => (
                <Pressable key={school.id} accessibilityRole="radio" accessibilityState={{ checked: selectedSchoolId === school.id }} onPress={() => setSelectedSchoolId(school.id)} style={[styles.secondaryButton, selectedSchoolId === school.id && { backgroundColor: colors.brandSoft, borderColor: colors.navy }]}>
                  <Text style={styles.secondaryButtonText}>{school.name}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput accessibilityLabel="Program name" placeholder="Program name" placeholderTextColor={colors.muted} value={programName} onChangeText={setProgramName} style={styles.input} />
            <TextInput accessibilityLabel="Program code (optional)" placeholder="Program code (optional)" placeholderTextColor={colors.muted} value={programCode} onChangeText={setProgramCode} style={styles.input} />
            <Pressable accessibilityRole="button" disabled={!selectedSchoolId} onPress={() => { void addProgram(); }} style={[styles.button, !selectedSchoolId && { opacity: 0.55 }]}><Text style={styles.buttonText}>Add program</Text></Pressable>
          </Card>
          <Card>
            <Text accessibilityRole="header" style={styles.cardTitle}>Add a course</Text>
            <Text style={styles.subtitle}>Choose a program</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 10 }}>
              {programs.filter((program) => !selectedSchoolId || program.school_id === selectedSchoolId).map((program) => (
                <Pressable key={program.id} accessibilityRole="radio" accessibilityState={{ checked: selectedProgramId === program.id }} onPress={() => setSelectedProgramId(program.id)} style={[styles.secondaryButton, selectedProgramId === program.id && { backgroundColor: colors.brandSoft, borderColor: colors.navy }]}>
                  <Text style={styles.secondaryButtonText}>{program.name}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput accessibilityLabel="Course code" placeholder="Course code" placeholderTextColor={colors.muted} value={courseCode} onChangeText={setCourseCode} autoCapitalize="characters" style={styles.input} />
            <TextInput accessibilityLabel="Course title" placeholder="Course title" placeholderTextColor={colors.muted} value={courseTitle} onChangeText={setCourseTitle} style={styles.input} />
            <Pressable accessibilityRole="button" disabled={!selectedProgramId} onPress={() => { void addCourse(); }} style={[styles.button, !selectedProgramId && { opacity: 0.55 }]}><Text style={styles.buttonText}>Add course</Text></Pressable>
          </Card>
          <Card>
            <Text accessibilityRole="header" style={styles.cardTitle}>Add a course resource</Text>
            <Text style={styles.subtitle}>Choose a course</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 10 }}>
              {courses.map((course) => (
                <Pressable key={course.id} accessibilityRole="radio" accessibilityState={{ checked: selectedResourceCourseId === course.id }} onPress={() => setSelectedResourceCourseId(course.id)} style={[styles.secondaryButton, selectedResourceCourseId === course.id && { backgroundColor: colors.brandSoft, borderColor: colors.navy }]}>
                  <Text style={styles.secondaryButtonText}>{course.code}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput accessibilityLabel="Resource title" placeholder="Resource title" placeholderTextColor={colors.muted} value={resourceTitle} onChangeText={setResourceTitle} style={styles.input} />
            <TextInput accessibilityLabel="Resource URL" placeholder="https://..." placeholderTextColor={colors.muted} value={resourceUrl} onChangeText={setResourceUrl} autoCapitalize="none" keyboardType="url" style={styles.input} />
            <TextInput accessibilityLabel="Source note" placeholder="Source note" placeholderTextColor={colors.muted} value={resourceSource} onChangeText={setResourceSource} style={styles.input} />
            <TextInput accessibilityLabel="Resource type" placeholder="Resource type (e.g. note)" placeholderTextColor={colors.muted} value={resourceType} onChangeText={setResourceType} style={styles.input} />
            <Pressable accessibilityRole="button" disabled={!selectedResourceCourseId} onPress={() => { void addResource(); }} style={[styles.button, !selectedResourceCourseId && { opacity: 0.55 }]}><Text style={styles.buttonText}>Add resource</Text></Pressable>
          </Card>
          <Card variant="outlined">
            <Text accessibilityRole="header" style={styles.cardTitle}>Current directory</Text>
            <Text style={styles.subtitle}>{schools.length} schools · {programs.length} programs · {courses.length} courses</Text>
            {(showAllRows ? courses : courses.slice(0, 3)).map((course) => <Text key={course.id} style={[styles.subtitle, { marginTop: spacing.gap }]}>{course.code} · {course.title}</Text>)}
            {courses.length > 3 ? <Pressable accessibilityRole="button" onPress={() => setShowAllRows((current) => !current)} style={styles.dashboardSeeAll}><Text style={styles.secondaryButtonText}>{showAllRows ? 'Show less' : 'See all courses'}</Text></Pressable> : null}
          </Card>
        </>
      ) : null}
      {!loading && section === 'ai' ? (
        <>
          {provider ? (
            <>
              <Card>
                <Text accessibilityRole="header" style={styles.cardTitle}>AI provider status</Text>
                <Text style={styles.subtitle}>Gateway: {provider.enabled ? 'Enabled' : 'Disabled'} · Provider configuration: {provider.configured ? 'Present on API' : 'Missing'}</Text>
                <Text style={[styles.subtitle, { marginTop: 6 }]}>Response mode: {provider.mode} · Actor: {provider.actor} ({provider.actorType})</Text>
                <Text style={[styles.subtitle, { marginTop: 6 }]}>{provider.responseSource}</Text>
                <Text style={[styles.subtitle, { marginTop: 6 }]}>Prompt privacy: {provider.promptPrivacy}</Text>
                <Text style={[styles.subtitle, { marginTop: 6 }]}>Last successful request: {displayDate(provider.lastSeenAt)}</Text>
                <Text style={[styles.subtitle, { marginTop: 6 }]}>Status checked: {displayDate(provider.statusCheckedAt)}</Text>
                <Text style={[styles.subtitle, { marginTop: 6 }]}>External request analytics: {provider.externalRequestsTracked ? 'Available' : 'Not available'}</Text>
                <Text style={[styles.subtitle, { marginTop: 6 }]}>API: {health?.status || 'Unavailable'} · Database: {health?.database || 'Unavailable'}</Text>
              </Card>
              {!provider.enabled || !provider.configured ? (
                <Card variant="outlined">
                  <Text accessibilityRole="header" style={styles.cardTitle}>Live AI setup required</Text>
                  <Text style={styles.subtitle}>Configure AI_ENABLED, AI_PROVIDER_URL, and AI_PROVIDER_KEY privately on the API host. Never store provider secrets in this app.</Text>
                  <Text style={[styles.subtitle, { marginTop: 6 }]}>AI answers are not live while the provider is disabled or unconfigured.</Text>
                </Card>
              ) : null}
              <Card>
                <Text accessibilityRole="header" style={styles.cardTitle}>Curated resources · {provider.curatedLinks}</Text>
                {provider.recentLinks.length ? provider.recentLinks.map((link, index) => (
                  <View key={`${link.courseCode}-${link.url}-${index}`} style={{ borderTopColor: colors.border, borderTopWidth: 1, marginTop: 10, paddingTop: 10 }}>
                    <Text style={styles.cardTitle}>{link.label || link.url}</Text>
                    <Text style={styles.subtitle}>{link.courseCode} · {link.type || 'Resource'} · {link.source || 'Source not recorded'}</Text>
                    <Text style={styles.subtitle}>{link.addedBy || 'Contributor not recorded'} · {displayDate(link.addedAt || null)}</Text>
                  </View>
                )) : <Text style={styles.subtitle}>No curated resources have been saved.</Text>}
              </Card>
              <Card>
                <Text accessibilityRole="header" style={styles.cardTitle}>Flagged resources · {provider.flaggedLinks}</Text>
                {provider.recentFlags.length ? provider.recentFlags.map((flag, index) => (
                  <View key={`${flag.courseCode}-${flag.url}-${index}`} style={{ borderTopColor: colors.border, borderTopWidth: 1, marginTop: 10, paddingTop: 10 }}>
                    <Text style={styles.subtitle}>{flag.courseCode} · {flag.reason}</Text>
                    <Text style={styles.subtitle}>{flag.flaggedBy || 'Contributor not recorded'} · {displayDate(flag.flaggedAt || null)}</Text>
                  </View>
                )) : <Text style={styles.subtitle}>No resources have been flagged.</Text>}
              </Card>
            </>
          ) : !error ? <Text style={styles.subtitle}>AI status is not available.</Text> : null}
        </>
      ) : null}
      {!loading && !error && section === 'users' && users.length === 0 ? <Text style={styles.subtitle}>No accounts are available.</Text> : null}
      {!loading && !error && section === 'audit' && events.length === 0 ? <Text style={styles.subtitle}>No audit events are available.</Text> : null}
      {!loading && !error && section === 'reports' && visibleReports.length === 0 ? <Text style={styles.subtitle}>No reports to show.</Text> : null}

      {section === 'users' ? displayedUsers.map((target) => {
        const isCurrentUser = target.id === user.id;
        const recordKey = `user-${target.id}`;
        const expanded = expandedRecordKey === recordKey;
        return (
          <Card key={target.id} variant="outlined">
            <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpandedRecordKey(expanded ? undefined : recordKey)} style={{ minHeight: sizes.touchTarget, justifyContent: 'center' }}>
              <Text accessibilityRole="header" style={[styles.cardTitle, { marginBottom: 0 }]}>{target.full_name}</Text>
              <Text style={styles.subtitle}>{target.role} · {target.is_suspended ? 'Suspended' : 'Active'} · {target.email}</Text>
            </Pressable>
            {expanded ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.gap, marginTop: spacing.gap }}>
              <Pressable
                accessibilityRole="button"
                disabled={isCurrentUser || busyId === target.id}
                onPress={() => { void changeRole(target); }}
                style={[styles.secondaryButton, { minHeight: sizes.touchTarget, opacity: isCurrentUser ? 0.5 : 1 }]}
              >
                <Text style={styles.secondaryButtonText}>{target.role === 'admin' ? 'Make student' : 'Make administrator'}</Text>
              </Pressable>
              {target.role !== 'admin' ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={busyId === target.id}
                  onPress={() => { void changeSuspension(target); }}
                  style={[styles.secondaryButton, { minHeight: sizes.touchTarget }]}
                >
                  <Text style={styles.secondaryButtonText}>{target.is_suspended ? 'Restore access' : 'Suspend account'}</Text>
                </Pressable>
              ) : null}
            </View> : null}
          </Card>
        );
      }) : null}

      {section === 'audit' ? displayedEvents.map((event) => {
        const recordKey = `event-${event.id}`;
        const expanded = expandedRecordKey === recordKey;
        return (
          <Card key={event.id} variant="outlined">
            <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpandedRecordKey(expanded ? undefined : recordKey)} style={{ minHeight: sizes.touchTarget, justifyContent: 'center' }}>
              <Text accessibilityRole="header" style={[styles.cardTitle, { marginBottom: 0 }]}>{event.action}</Text>
              <Text style={styles.subtitle}>{event.module || 'System'} · {displayDate(event.created_at)}</Text>
            </Pressable>
            {expanded ? <>
              <Text style={styles.subtitle}>{event.actor_name || (event.actor_user_id ? `User ${event.actor_user_id}` : 'System')}</Text>
              {event.description ? <Text style={styles.subtitle}>{event.description}</Text> : null}
              <Text style={styles.subtitle}>IP address: {event.ip_address || 'Not recorded'}</Text>
            </> : null}
          </Card>
        );
      }) : null}
      {section === 'audit' && sortedEvents.length > 3 ? (
        <Pressable accessibilityRole="button" onPress={() => setShowAllRows((current) => !current)} style={styles.dashboardSeeAll}>
          <Text style={styles.secondaryButtonText}>{showAllRows ? 'Show fewer events' : 'See all events'}</Text>
        </Pressable>
      ) : null}
      {section === 'audit' ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 4 }}>
          <Pressable
            accessibilityRole="button"
            disabled={auditOffset === 0 || loading}
            onPress={() => setAuditOffset((offset) => Math.max(0, offset - AUDIT_PAGE_SIZE))}
            style={[styles.secondaryButton, { minHeight: sizes.touchTarget }, (auditOffset === 0 || loading) && { opacity: 0.55 }]}
          >
            <Text style={styles.secondaryButtonText}>Previous</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={auditOffset + AUDIT_PAGE_SIZE >= auditTotal || loading}
            onPress={() => setAuditOffset((offset) => offset + AUDIT_PAGE_SIZE)}
            style={[styles.secondaryButton, { minHeight: sizes.touchTarget }, (auditOffset + AUDIT_PAGE_SIZE >= auditTotal || loading) && { opacity: 0.55 }]}
          >
            <Text style={styles.secondaryButtonText}>Next</Text>
          </Pressable>
        </View>
      ) : null}

      {section === 'reports' ? (
        <>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: showReviewed }}
            onPress={() => setShowReviewed((current) => !current)}
            style={{ alignSelf: 'flex-start', minHeight: sizes.touchTarget, justifyContent: 'center', marginBottom: spacing.gap, paddingRight: spacing.section }}
          >
            <Text style={{ color: colors.ink }}>{showReviewed ? '☑' : '☐'} Include reviewed reports</Text>
          </Pressable>
          {displayedReports.map((report) => {
            const recordKey = `report-${report.id}`;
            const expanded = expandedRecordKey === recordKey;
            return <Card key={report.id} variant="outlined">
              <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpandedRecordKey(expanded ? undefined : recordKey)} style={{ minHeight: sizes.touchTarget, justifyContent: 'center' }}>
                <Text accessibilityRole="header" style={[styles.cardTitle, { marginBottom: 0 }]}>{report.content_title || 'Content no longer available'}</Text>
                <Text style={styles.subtitle}>{report.content_type} · {report.status} · {displayDate(report.created_at)}</Text>
              </Pressable>
              {expanded ? <>
                <Text style={styles.subtitle}>Reason: {report.reason}</Text>
                {report.details ? <Text style={styles.subtitle}>{report.details}</Text> : null}
                <Text style={styles.subtitle}>Reported by {report.reporter_name}</Text>
                {report.status === 'pending' ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.gap, marginTop: spacing.gap }}>
                  {(['dismiss', 'escalate', 'remove'] as const).map((action) => (
                    <Pressable
                      key={action}
                      accessibilityRole="button"
                      disabled={busyId === report.id}
                      onPress={() => confirmReportAction(report, action)}
                      style={[styles.secondaryButton, { minHeight: sizes.touchTarget, paddingVertical: spacing.gap, paddingHorizontal: spacing.section }]}
                    >
                      <Text style={styles.secondaryButtonText}>
                        {action === 'dismiss' ? 'Dismiss report' : action === 'remove' ? `Remove ${report.content_type}` : 'Escalate'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                ) : <Text style={styles.subtitle}>Decision: {report.decision || report.status}</Text>}
              </> : null}
            </Card>;
          })}
          {sortedReports.length > 3 ? (
            <Pressable accessibilityRole="button" onPress={() => setShowAllRows((current) => !current)} style={styles.dashboardSeeAll}>
              <Text style={styles.secondaryButtonText}>{showAllRows ? 'Show fewer reports' : 'See all reports'}</Text>
            </Pressable>
          ) : null}
        </>
      ) : null}
      {section === 'users' && sortedUsers.length > 3 ? (
        <Pressable accessibilityRole="button" onPress={() => setShowAllRows((current) => !current)} style={styles.dashboardSeeAll}>
          <Text style={styles.secondaryButtonText}>{showAllRows ? 'Show fewer accounts' : 'See all accounts'}</Text>
        </Pressable>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={() => { void loadSection(); }}
        style={[styles.secondaryButton, { alignSelf: 'flex-start', minHeight: 44, marginTop: 8 }]}
      >
        <Text maxFontSizeMultiplier={1.3} style={styles.secondaryButtonText}>Refresh</Text>
      </Pressable>
      </ScrollView>
    </View>
  );
}

function AdminSortDropdown({
  sortValue,
  options,
  onChange,
  colors,
  styles,
}: {
  sortValue: string;
  options: string[];
  onChange: (value: string) => void;
  colors: ReturnType<typeof useMobileTheme>['colors'];
  styles: ReturnType<typeof useMobileTheme>['styles'];
}) {
  const [visible, setVisible] = useState(false);
  const { sizes, spacing } = useMobileTheme();

  return (
    <>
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
          <Pressable accessibilityRole="button" accessibilityLabel="Close sorting options" onPress={() => setVisible(false)} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} />
          <View accessibilityViewIsModal style={{ backgroundColor: colors.surface, borderRadius: sizes.cardRadius, padding: spacing.card, gap: spacing.gap }}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={styles.cardTitle}>Sort records</Text>
            {options.map((option) => (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityState={{ checked: sortValue === option }}
                onPress={() => {
                  onChange(option);
                  setVisible(false);
                }}
                style={[styles.secondaryButton, { minHeight: sizes.touchTarget, justifyContent: 'flex-start' }]}
              >
                <Text maxFontSizeMultiplier={1.3} style={styles.secondaryButtonText}>{option}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
    </>
  );
}
