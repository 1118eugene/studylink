import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import type { MainNavigation } from '../navigation/types';
import { api, type CuratedStudyLink } from '../services/api';
import type { Classmate, Course, Group, Resource, Session } from '../types/api';
import { EmptyState, ErrorState, LoadingState } from '../components/ScreenState';
import { CourseThumbnail } from '../components/CourseThumbnail';
import { useMobileTheme } from '../theme';
import { openSecureResource } from '../utils/externalLinks';
import { platformAlert as Alert } from '../utils/dialogs';
import { lengthError, required } from '../utils/validation';

export function CoursesScreen() {
  const { colors, styles, spacing } = useMobileTheme();
  const navigation = useNavigation<MainNavigation>();
  const [courses, setCourses] = useState<Course[]>([]);
  const [query, setQuery] = useState('');
  const [selectedSchool, setSelectedSchool] = useState('All schools');
  const [selectedProgram, setSelectedProgram] = useState('All programmes');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [busyIds, setBusyIds] = useState<number[]>([]);

  const load = useCallback(async () => {
    try {
      setError('');
      setCourses((await api.courses()).courses);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load courses.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return courses.filter((course) => {
      const schoolMatch = selectedSchool === 'All schools' || course.school === selectedSchool;
      const programMatch = selectedProgram === 'All programmes' || course.program === selectedProgram;
      const searchMatch = !needle || [course.code, course.title, course.category, course.school, course.program, course.description]
        .some((value) => String(value || '').toLowerCase().includes(needle));
      return schoolMatch && programMatch && searchMatch;
    });
  }, [courses, query, selectedProgram, selectedSchool]);
  const schools = useMemo(
    () => ['All schools', ...new Set(courses.map((course) => course.school).filter((value): value is string => Boolean(value)))],
    [courses],
  );
  const programs = useMemo(() => {
    const schoolCourses = selectedSchool === 'All schools' ? courses : courses.filter((course) => course.school === selectedSchool);
    return ['All programmes', ...new Set(schoolCourses.map((course) => course.program).filter((value): value is string => Boolean(value)))];
  }, [courses, selectedSchool]);

  async function toggleEnrollment(course: Course) {
    setBusyIds((ids) => [...ids, course.id]);
    try {
      const result = course.isEnrolled
        ? await api.withdrawCourse(course.id)
        : await api.enrollCourse(course.id);
      setCourses((current) => current.map((item) =>
        item.id === course.id ? { ...item, ...result.course, isEnrolled: !course.isEnrolled } : item,
      ));
    } catch (enrollmentError) {
      Alert.alert('Could not update enrollment', enrollmentError instanceof Error ? enrollmentError.message : 'Please try again.');
    } finally {
      setBusyIds((ids) => ids.filter((id) => id !== course.id));
    }
  }

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
    >
      <Text style={styles.title}>Courses</Text>
      <Text style={[styles.subtitle, { marginTop: 6 }]}>Find classes, enroll, and open their study hubs.</Text>
      <TextInput
        accessibilityLabel="Search courses"
        style={[styles.input, { marginTop: 18 }]}
        value={query}
        onChangeText={setQuery}
        placeholder="Search by course, school, or programme"
        placeholderTextColor={colors.muted}
        returnKeyType="search"
      />
      <Text style={styles.label}>School</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
        {schools.map((school) => (
          <Pressable
            key={school}
            accessibilityRole="button"
            accessibilityState={{ selected: selectedSchool === school }}
            style={[styles.secondaryButton, { marginRight: 8, backgroundColor: selectedSchool === school ? colors.navy : colors.brandSoft }]}
            onPress={() => {
              setSelectedSchool(school);
              setSelectedProgram('All programmes');
            }}
          >
            <Text style={[styles.secondaryButtonText, selectedSchool === school && { color: colors.buttonText }]}>{school}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <Text style={styles.label}>Programme</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
        {programs.map((program) => (
          <Pressable
            key={program}
            accessibilityRole="button"
            accessibilityState={{ selected: selectedProgram === program }}
            style={[styles.secondaryButton, { marginRight: 8, backgroundColor: selectedProgram === program ? colors.navy : colors.brandSoft }]}
            onPress={() => setSelectedProgram(program)}
          >
            <Text style={[styles.secondaryButtonText, selectedProgram === program && { color: colors.buttonText }]}>{program}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={load} /> : filtered.length === 0 ? (
        <EmptyState message="No courses match your search." />
      ) : filtered.map((course) => (
        <View key={course.id} style={styles.card}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open ${course.code}, ${course.title}`}
            onPress={() => navigation.navigate('CatalogCourseDetail', { id: course.id })}
            style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.gap }}
          >
            <CourseThumbnail imageUrl={course.image_url} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.label}>{course.code}</Text>
              <Text style={styles.cardTitle}>{course.title}</Text>
              <Text style={styles.subtitle}>
                {[course.school, course.program, course.level].filter(Boolean).join(' · ') || course.category || 'StudyLink course'}
              </Text>
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={[styles.secondaryButton, { marginTop: 12, opacity: busyIds.includes(course.id) ? 0.6 : 1 }]}
            onPress={() => toggleEnrollment(course)}
            disabled={busyIds.includes(course.id)}
          >
            <Text style={styles.secondaryButtonText}>
              {busyIds.includes(course.id) ? 'Updating...' : course.isEnrolled ? 'Withdraw' : 'Enroll'}
            </Text>
          </Pressable>
        </View>
      ))}
    </ScrollView>
  );
}

export function CatalogCourseDetailScreen({ route }: { route: { params: { id: number } } }) {
  const { colors, styles, spacing } = useMobileTheme();
  const navigation = useNavigation<MainNavigation>();
  const [course, setCourse] = useState<Course>();
  const [resources, setResources] = useState<Resource[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [classmates, setClassmates] = useState<Classmate[]>([]);
  const [detailWarning, setDetailWarning] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [topic, setTopic] = useState('');
  const [curatedLinks, setCuratedLinks] = useState<CuratedStudyLink[]>([]);
  const [fetchingLinks, setFetchingLinks] = useState(false);
  const [linkBusyUrl, setLinkBusyUrl] = useState('');
  const [showResourceForm, setShowResourceForm] = useState(false);
  const [resourceTitle, setResourceTitle] = useState('');
  const [resourceType, setResourceType] = useState('Note');
  const [resourceUrl, setResourceUrl] = useState('');
  const [resourceSource, setResourceSource] = useState('');
  const [resourceFile, setResourceFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [savingResource, setSavingResource] = useState(false);

  const load = useCallback(async () => {
    try {
      setError('');
      const result = await api.course(route.params.id);
      setCourse(result.course);
      const [resourceResult, linkResult, groupResult, sessionResult, classmateResult] = await Promise.allSettled([
        api.resources(result.course.code),
        api.aiLinks(result.course.code),
        api.groups(),
        api.sessions(),
        api.classmates(result.course.code),
      ]);
      setResources(resourceResult.status === 'fulfilled' ? resourceResult.value.resources : result.course.resources || []);
      if (linkResult.status === 'fulfilled') setCuratedLinks(linkResult.value.links);
      setGroups(groupResult.status === 'fulfilled'
        ? groupResult.value.groups.filter((group) => group.courseCode?.toUpperCase() === result.course.code.toUpperCase())
        : []);
      setSessions(sessionResult.status === 'fulfilled'
        ? sessionResult.value.sessions.filter((session) => session.courseCode?.toUpperCase() === result.course.code.toUpperCase())
        : []);
      setClassmates(classmateResult.status === 'fulfilled' ? classmateResult.value.classmates : []);
      const failures = [
        resourceResult.status === 'rejected' && !result.course.resources ? 'course materials' : '',
        linkResult.status === 'rejected' ? 'curated study links' : '',
        groupResult.status === 'rejected' ? 'study groups' : '',
        sessionResult.status === 'rejected' ? 'sessions' : '',
        classmateResult.status === 'rejected' ? 'classmates' : '',
      ].filter(Boolean);
      setDetailWarning(failures.length ? `Some course sections could not be loaded: ${failures.join(', ')}.` : '');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load this course.');
    } finally {
      setLoading(false);
    }
  }, [route.params.id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function toggleEnrollment() {
    if (!course) return;
    setSaving(true);
    try {
      const result = course.isEnrolled
        ? await api.withdrawCourse(course.id)
        : await api.enrollCourse(course.id);
      setCourse({ ...course, ...result.course, isEnrolled: !course.isEnrolled });
    } catch (enrollmentError) {
      Alert.alert('Could not update enrollment', enrollmentError instanceof Error ? enrollmentError.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  }

  async function fetchLinks() {
    if (!course) return;
    setFetchingLinks(true);
    try {
      const result = await api.fetchAiLinks(course.code, topic.trim() || course.title);
      setCuratedLinks(result.results);
    } catch (fetchError) {
      Alert.alert('Could not find study links', fetchError instanceof Error ? fetchError.message : 'Please try again.');
    } finally {
      setFetchingLinks(false);
    }
  }

  async function saveCuratedLink(link: CuratedStudyLink) {
    if (!course) return;
    setLinkBusyUrl(link.url);
    try {
      await api.acceptAiLink(course.code, link);
      setCuratedLinks((current) => current.some((item) => item.url === link.url) ? current : [...current, link]);
      Alert.alert('Link saved', 'This curated link is saved to the course.');
    } catch (saveError) {
      Alert.alert('Could not save link', saveError instanceof Error ? saveError.message : 'Please try again.');
    } finally {
      setLinkBusyUrl('');
    }
  }

  async function flagCuratedLink(link: CuratedStudyLink) {
    if (!course) return;
    setLinkBusyUrl(link.url);
    try {
      await api.flagAiLink(course.code, link, 'user_report');
      Alert.alert('Link flagged', 'This curated link was sent for review.');
    } catch (flagError) {
      Alert.alert('Could not flag link', flagError instanceof Error ? flagError.message : 'Please try again.');
    } finally {
      setLinkBusyUrl('');
    }
  }

  async function addCourseResource() {
    if (!course) return;
    const validation = required(resourceTitle, 'Title')
      || lengthError(resourceTitle, 'Title', 2, 160)
      || required(resourceSource, 'Source note')
      || (!resourceFile ? required(resourceUrl, 'URL or file') : '');
    if (validation) {
      Alert.alert('Check your details', validation);
      return;
    }

    setSavingResource(true);
    try {
      if (resourceFile) {
        if (resourceFile.size && resourceFile.size > 5 * 1024 * 1024) {
          throw new Error('Choose a file no larger than 5 MB.');
        }
        const data = await FileSystem.readAsStringAsync(resourceFile.uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        await api.uploadResourceFile({
          filename: resourceFile.name,
          data,
          title: resourceTitle.trim(),
          resourceType,
          courseCode: course.code,
          sourceNote: resourceSource.trim(),
        });
      } else {
        let parsedUrl: URL;
        try {
          parsedUrl = new URL(resourceUrl.trim());
        } catch {
          throw new Error('Enter a valid HTTPS URL.');
        }
        if (parsedUrl.protocol !== 'https:') {
          throw new Error('Resource links must use HTTPS.');
        }
        await api.createResource({
          title: resourceTitle.trim(),
          resourceType,
          url: parsedUrl.toString(),
          courseCode: course.code,
          sourceNote: resourceSource.trim(),
        });
      }

      setResourceTitle('');
      setResourceType('Note');
      setResourceUrl('');
      setResourceSource('');
      setResourceFile(null);
      setShowResourceForm(false);
      await load();
      Alert.alert('Resource shared', 'This material is now available in the course hub.');
    } catch (saveError) {
      Alert.alert('Could not share resource', saveError instanceof Error ? saveError.message : 'Please try again.');
    } finally {
      setSavingResource(false);
    }
  }

  if (loading) return <ScrollView style={styles.screen} contentContainerStyle={styles.content}><LoadingState /></ScrollView>;
  if (error || !course) return <ScrollView style={styles.screen} contentContainerStyle={styles.content}><ErrorState message={error || 'Course not found.'} onRetry={load} /></ScrollView>;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.gap }}>
        <CourseThumbnail imageUrl={course.image_url} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.label}>{course.code}</Text>
          <Text style={styles.title}>{course.title}</Text>
        </View>
      </View>
      <Text style={[styles.subtitle, { marginTop: 8, marginBottom: 18 }]}>
        {[course.school, course.program, course.level].filter(Boolean).join(' · ') || course.category || 'StudyLink course'}
      </Text>
      {detailWarning ? <Text accessibilityRole="alert" style={[styles.subtitle, { color: colors.danger, marginBottom: 12 }]}>{detailWarning}</Text> : null}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Overview</Text>
        <Text style={styles.subtitle}>{course.description || 'No course description has been added.'}</Text>
        {typeof course.enrolledCount === 'number' ? (
          <Text style={[styles.subtitle, { marginTop: 8 }]}>{course.enrolledCount} students enrolled</Text>
        ) : null}
      </View>
      <Pressable style={[styles.button, { opacity: saving ? 0.6 : 1 }]} onPress={toggleEnrollment} disabled={saving}>
        <Text style={styles.buttonText}>{saving ? 'Updating...' : course.isEnrolled ? 'Withdraw from course' : 'Enroll in course'}</Text>
      </Pressable>
      <Pressable
        style={[styles.secondaryButton, { marginTop: 10 }]}
        onPress={() => navigation.navigate('Tutor', { courseCode: course.code })}
      >
        <Text style={styles.secondaryButtonText}>Ask StudyLink AI about this course</Text>
      </Pressable>
      <View style={[styles.card, { marginTop: 18 }]}>
        <Text style={styles.cardTitle}>Curated study links</Text>
        <TextInput
          accessibilityLabel="Study link topic"
          style={styles.input}
          value={topic}
          onChangeText={setTopic}
          placeholder="Topic (optional)"
          placeholderTextColor={colors.muted}
          returnKeyType="search"
        />
        <Pressable style={styles.secondaryButton} onPress={fetchLinks} disabled={fetchingLinks}>
          <Text style={styles.secondaryButtonText}>{fetchingLinks ? 'Finding links...' : 'Find study links'}</Text>
        </Pressable>
      </View>
      {curatedLinks.length ? curatedLinks.map((link) => (
        <View style={styles.card} key={link.url}>
          <Text style={styles.cardTitle}>{link.label}</Text>
          <Text style={styles.subtitle}>{link.source} · {link.type}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            <Pressable style={[styles.secondaryButton, { flexGrow: 1 }]} onPress={() => openSecureResource(link.url)}>
              <Text style={styles.secondaryButtonText}>Open link</Text>
            </Pressable>
            <Pressable
              style={[styles.secondaryButton, { flexGrow: 1, opacity: linkBusyUrl === link.url ? 0.6 : 1 }]}
              onPress={() => saveCuratedLink(link)}
              disabled={Boolean(linkBusyUrl)}
            >
              <Text style={styles.secondaryButtonText}>Add to course</Text>
            </Pressable>
            <Pressable
              style={[styles.secondaryButton, { flexGrow: 1, opacity: linkBusyUrl === link.url ? 0.6 : 1 }]}
              onPress={() => flagCuratedLink(link)}
              disabled={Boolean(linkBusyUrl)}
            >
              <Text style={styles.secondaryButtonText}>Flag</Text>
            </Pressable>
          </View>
        </View>
      )) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 24, marginBottom: 8 }}>
        <Text style={styles.cardTitle}>Course materials</Text>
        <Pressable accessibilityRole="button" onPress={() => setShowResourceForm((current) => !current)} style={[styles.dashboardPill, { minHeight: 44 }]}>
          <Text style={styles.buttonText}>{showResourceForm ? 'Close form' : 'Add resource'}</Text>
        </Pressable>
      </View>
      {showResourceForm ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Share a course resource</Text>
          <Text style={styles.label}>Title</Text>
          <TextInput accessibilityLabel="Course resource title" style={styles.input} value={resourceTitle} onChangeText={setResourceTitle} placeholder="Resource title" placeholderTextColor={colors.muted} />
          <Text style={styles.label}>Resource type</Text>
          <TextInput accessibilityLabel="Course resource type" style={styles.input} value={resourceType} onChangeText={setResourceType} placeholder="Note, PDF, Podcast..." placeholderTextColor={colors.muted} />
          <Text style={styles.label}>HTTPS URL (optional if uploading a file)</Text>
          <TextInput accessibilityLabel="Course resource URL" style={styles.input} value={resourceUrl} onChangeText={setResourceUrl} autoCapitalize="none" keyboardType="url" placeholder="https://..." placeholderTextColor={colors.muted} />
          <Pressable
            accessibilityRole="button"
            style={[styles.secondaryButton, { marginBottom: 12 }]}
            onPress={async () => {
              try {
                const result = await DocumentPicker.getDocumentAsync({
                  type: ['application/pdf', 'text/plain', 'text/markdown', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'image/png', 'image/jpeg', 'image/webp'],
                  copyToCacheDirectory: true,
                });
                if (!result.canceled) {
                  const file = result.assets[0];
                  if (file.size && file.size > 5 * 1024 * 1024) {
                    Alert.alert('File too large', 'Choose a file no larger than 5 MB.');
                  } else {
                    setResourceFile(file);
                    setResourceUrl('');
                  }
                }
              } catch (pickerError) {
                Alert.alert('Could not open files', pickerError instanceof Error ? pickerError.message : 'Please try again.');
              }
            }}
          >
            <Text style={styles.secondaryButtonText}>{resourceFile ? `Selected: ${resourceFile.name}` : 'Choose a file (max 5 MB)'}</Text>
          </Pressable>
          {resourceFile ? (
            <Pressable accessibilityRole="button" onPress={() => setResourceFile(null)} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text style={{ color: colors.danger, fontWeight: '700' }}>Remove selected file</Text>
            </Pressable>
          ) : null}
          <Text style={styles.label}>Source note</Text>
          <TextInput accessibilityLabel="Course resource source note" style={styles.input} value={resourceSource} onChangeText={setResourceSource} placeholder="Where this material comes from" placeholderTextColor={colors.muted} />
          <Pressable accessibilityRole="button" style={[styles.button, savingResource && { opacity: 0.6 }]} onPress={() => { void addCourseResource(); }} disabled={savingResource}>
            <Text style={styles.buttonText}>{savingResource ? 'Sharing...' : 'Share resource'}</Text>
          </Pressable>
        </View>
      ) : null}
      {resources.length ? resources.map((resource) => (
        <View style={styles.card} key={resource.id}>
          <Pressable onPress={() => navigation.navigate('ResourceDetail', { id: resource.id })} style={{ minHeight: 44 }}>
            <Text style={styles.cardTitle}>{resource.title}</Text>
            <Text style={styles.subtitle}>{resource.type} · {resource.description || 'Study material'}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => openSecureResource(resource.url)}
            style={{ minHeight: 44, justifyContent: 'center' }}
          >
            <Text style={{ color: colors.blue, fontWeight: '700' }}>Open resource</Text>
          </Pressable>
        </View>
      )) : <EmptyState message="No course materials are available yet." />}
      <Text style={[styles.cardTitle, { marginTop: 24 }]}>Study groups</Text>
      {groups.length ? groups.map((group) => (
        <Pressable key={group.id} style={styles.card} onPress={() => navigation.navigate('GroupDetail', { id: group.id })}>
          <Text style={styles.cardTitle}>{group.name}</Text>
          <Text style={styles.subtitle}>{group.members} members · {group.meetingType || 'Study group'}</Text>
        </Pressable>
      )) : <EmptyState message="No study groups are linked to this course yet." />}
      <Text style={[styles.cardTitle, { marginTop: 18 }]}>Live sessions</Text>
      {sessions.length ? sessions.map((session) => (
        <Pressable key={session.id} style={styles.card} onPress={() => navigation.navigate('SessionDetail', { id: session.id })}>
          <Text style={styles.cardTitle}>{session.title}</Text>
          <Text style={styles.subtitle}>{session.startsAt || 'Date to be announced'} · {session.location || 'Online'}</Text>
        </Pressable>
      )) : <EmptyState message="No study sessions are linked to this course yet." />}
      <Text style={[styles.cardTitle, { marginTop: 18 }]}>Students enrolled</Text>
      {classmates.length ? classmates.map((classmate) => (
        <View key={classmate.id} style={styles.card}>
          <Text style={styles.cardTitle}>{classmate.name}</Text>
          <Text style={styles.subtitle}>{[classmate.major, classmate.yearOfStudy, classmate.university].filter(Boolean).join(' · ') || 'StudyLink student'}</Text>
          {classmate.bio ? <Text style={[styles.subtitle, { marginTop: 6 }]}>{classmate.bio}</Text> : null}
          <Text style={[styles.subtitle, { marginTop: 6 }]}>
            {classmate.sharedCourses.length} shared {classmate.sharedCourses.length === 1 ? 'course' : 'courses'}
          </Text>
        </View>
      )) : <EmptyState message="No classmates are available for this course yet." />}
    </ScrollView>
  );
}
