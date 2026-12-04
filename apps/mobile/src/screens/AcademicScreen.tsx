import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { api } from '../services/api';
import type { AcademicCourse, AcademicProgram, AcademicSchool, Course } from '../types/api';
import type { MainNavigation } from '../navigation/types';
import { EmptyState, ErrorState, LoadingState } from '../components/ScreenState';
import { CourseThumbnail } from '../components/CourseThumbnail';
import { useMobileTheme } from '../theme';
import { openSecureResource } from '../utils/externalLinks';
import { confirmAction, platformAlert as Alert } from '../utils/dialogs';
import { buildCourseStarterMaterials } from '@studylink/shared';

type CourseMaterial = {
  id: number;
  title: string;
  url?: string;
  type: string;
  description?: string;
  sourceNote?: string;
  body?: string[];
  official?: false;
};

export function AcademicScreen() {
  const { colors, styles, spacing } = useMobileTheme();
  const navigation = useNavigation<MainNavigation>();
  const [schools, setSchools] = useState<AcademicSchool[]>([]);
  const [programs, setPrograms] = useState<AcademicProgram[]>([]);
  const [courses, setCourses] = useState<AcademicCourse[]>([]);
  const [enrolledCourses, setEnrolledCourses] = useState<Course[]>([]);
  const [selectedSchool, setSelectedSchool] = useState<number>();
  const [selectedProgram, setSelectedProgram] = useState<number>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    setError('');
    const failures: string[] = [];
    await Promise.all([
      api.academicSchools().then((result) => { setSchools(result.schools); }).catch(() => { failures.push('schools'); }),
      api.academicCourses().then((result) => { setCourses(result.courses); }).catch(() => { failures.push('courses'); }),
      api.courses().then((result) => { setEnrolledCourses(result.courses.filter((course) => course.isEnrolled)); }).catch(() => { failures.push('enrolled courses'); }),
    ]);
    if (failures.length) setError(`Some academic information could not be loaded: ${failures.join(', ')}.`);
    setLoading(false);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  async function chooseSchool(id: number) { setSelectedSchool(id); setSelectedProgram(undefined); setPrograms([]); setCourses([]); setError(''); try { setPrograms((await api.academicPrograms(id)).programs); } catch (err) { setError(err instanceof Error ? err.message : 'Unable to load programs.'); } }
  async function chooseProgram(id: number) { setSelectedProgram(id); setCourses([]); setError(''); try { setCourses((await api.academicCourses(id)).courses); } catch (err) { setError(err instanceof Error ? err.message : 'Unable to load courses.'); } }
  async function withdrawCourse(course: Course) {
    const confirmed = await confirmAction('Withdraw from course?', `You will no longer be enrolled in ${course.code}.`);
    if (!confirmed) return;
    try {
      await api.withdrawCourse(course.id);
      await load();
      Alert.alert('Course withdrawn', `You are no longer enrolled in ${course.code}.`);
    } catch (err) {
      Alert.alert('Could not withdraw', err instanceof Error ? err.message : 'Please try again.');
    }
  }
  async function refresh() { setRefreshing(true); await load(); setRefreshing(false); }
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
    >
      <Text style={styles.title}>Academic hub</Text>
      <Text style={[styles.subtitle, { marginTop: 6, marginBottom: 20 }]}>
        Browse your university structure and course resources.
      </Text>
      {loading ? <LoadingState /> : (
        <>
          {error ? <ErrorState message={error} onRetry={load} /> : null}
          {enrolledCourses.length > 0 ? (
            <>
              <Text style={styles.cardTitle}>My enrolled courses</Text>
              {enrolledCourses.map((course) => (
                <View style={styles.card} key={`enrolled-${course.id}`}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.gap }}>
                    <CourseThumbnail imageUrl={course.image_url} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.cardTitle}>{course.code} · {course.title}</Text>
                      <Text style={styles.subtitle}>Currently enrolled</Text>
                    </View>
                  </View>
                  <Pressable
                    style={[styles.secondaryButton, { marginTop: 10 }]}
                    onPress={() => withdrawCourse(course)}
                  >
                    <Text style={styles.secondaryButtonText}>Withdraw</Text>
                  </Pressable>
                </View>
              ))}
            </>
          ) : null}
          <Text style={styles.cardTitle}>Schools</Text>
          {schools.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 18 }}>
              {schools.map((school) => (
                <Pressable
                  key={school.id}
                  style={[styles.secondaryButton, {
                    marginRight: 8,
                    paddingHorizontal: 14,
                    backgroundColor: selectedSchool === school.id ? colors.navy : colors.brandSoft,
                  }]}
                  onPress={() => chooseSchool(school.id)}
                >
                  <Text style={{ color: selectedSchool === school.id ? colors.surface : colors.navy, fontWeight: '700' }}>
                    {school.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : <EmptyState message="No schools have been added yet." />}
          {selectedSchool ? (
            <>
              <Text style={styles.cardTitle}>Programs</Text>
              {programs.length ? programs.map((program) => (
                <Pressable
                  key={program.id}
                  style={[styles.card, selectedProgram === program.id && { borderColor: colors.blue }]}
                  onPress={() => chooseProgram(program.id)}
                >
                  <Text style={styles.cardTitle}>{program.name}</Text>
                  <Text style={styles.subtitle}>{program.code || 'Program'}</Text>
                </Pressable>
              )) : <EmptyState message="No programs found for this school." />}
            </>
          ) : null}
          <Text style={[styles.cardTitle, { marginTop: 8 }]}>Courses</Text>
          {courses.length ? courses.map((course) => (
            <Pressable
              key={course.id}
              style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: spacing.gap }]}
              onPress={() => navigation.navigate('AcademicCourseDetail', { id: course.id })}
            >
              <CourseThumbnail imageUrl={course.image_url} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.cardTitle}>{course.code} · {course.title}</Text>
                <Text style={styles.subtitle}>{course.description || course.program_name || 'Academic course'}</Text>
              </View>
            </Pressable>
          )) : (
            <EmptyState message={selectedProgram ? 'No courses found for this program.' : 'Select a school and program to browse courses.'} />
          )}
        </>
      )}
    </ScrollView>
  );
}

export function AcademicCourseDetailScreen({ route }: { route: { params: { id: number } } }) {
  const { colors, styles, sizes, spacing } = useMobileTheme();
  const navigation = useNavigation<MainNavigation>();
  const [course, setCourse] = useState<AcademicCourse>();
  const [resources, setResources] = useState<CourseMaterial[]>([]);
  const [error, setError] = useState('');
  const [resourceLoadWarning, setResourceLoadWarning] = useState('');
  const [selectedSection, setSelectedSection] = useState('All');
  const sections: string[] = ['All', 'Notes', 'PDFs', 'Podcasts', 'Videos', 'Quizzes', 'Past papers'];
  const load = useCallback(async () => {
    setResourceLoadWarning('');
    try {
      const courseResponse = await api.academicCourse(route.params.id);
      setCourse(courseResponse.course);
      const [academicResult, sharedResult] = await Promise.allSettled([
        api.academicCourseResources(route.params.id),
        api.resources(courseResponse.course.code),
      ]);
      const academicResources = academicResult.status === 'fulfilled' ? academicResult.value.resources : [];
      const sharedResources = sharedResult.status === 'fulfilled' ? sharedResult.value.resources : [];
      const mergedResources = [
        ...sharedResources.map((resource, index) => ({
          id: resource.id || index + 1,
          title: resource.title,
          url: resource.url,
          type: resource.type || 'Resource',
          description: resource.description,
          sourceNote: resource.sourceNote,
        })),
        ...academicResources.map((resource) => ({
          id: resource.id,
          title: resource.title,
          url: resource.url,
          type: resource.resource_type || resource.type || 'Resource',
        })),
      ];
      setResources(mergedResources.filter((resource, index) =>
        mergedResources.findIndex((candidate) => candidate.id === resource.id) === index));
      setError('');
      setResourceLoadWarning(academicResult.status === 'rejected' || sharedResult.status === 'rejected'
        ? 'Some official course materials could not be loaded. StudyLink starter materials remain available.'
        : '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load course details.');
    }
  }, [route.params.id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  if (error) return <ScrollView style={styles.screen} contentContainerStyle={styles.content}><ErrorState message={error} onRetry={load} /></ScrollView>;
  if (!course) return <ScrollView style={styles.screen} contentContainerStyle={styles.content}><LoadingState /></ScrollView>;
  const starterMaterials = buildCourseStarterMaterials(course)
    .map((material, index): CourseMaterial => ({
      id: -index - 1,
      title: material.title,
      type: material.type,
      description: material.description,
      body: material.body,
      official: false,
    }));
  const sectionForType = (type: string) => {
    const normalized = type.toLowerCase();
    if (normalized.includes('note')) return 'Notes';
    if (normalized.includes('pdf') || normalized.includes('guide') || normalized.includes('template')) return 'PDFs';
    if (normalized.includes('podcast') || normalized.includes('audio') || normalized.includes('plan')) return 'Podcasts';
    if (normalized.includes('video') || normalized.includes('visual')) return 'Videos';
    if (normalized.includes('mcq') || normalized.includes('quiz') || normalized.includes('practice questions')) return 'Quizzes';
    if (normalized.includes('paper') || normalized.includes('exam')) return 'Past papers';
    return 'All';
  };
  const actualSections = new Set<string>(resources.map((resource) => sectionForType(resource.type)));
  const missingSections = new Set<string>(sections.slice(1).filter((section) => !actualSections.has(section)));
  const visibleMaterials = [
    ...resources,
    ...starterMaterials.filter((material) => missingSections.has(sectionForType(material.type))),
  ].filter((material) => selectedSection === 'All' || sectionForType(material.type) === selectedSection);
  const hasStarterMaterials = visibleMaterials.some((material) => material.official === false);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.gap, marginBottom: spacing.section }}>
        <CourseThumbnail imageUrl={course.image_url} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.title}>{course.code}</Text>
          <Text style={[styles.subtitle, { fontSize: 19, color: colors.ink, marginTop: 6 }]}>{course.title}</Text>
        </View>
      </View>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Academic context</Text>
        <Text style={styles.subtitle}>
          {course.program_name || 'Program not specified'}
          {course.year_number ? ` · Year ${course.year_number}` : ''}
          {course.semester_name ? ` · ${course.semester_name}` : ''}
        </Text>
      </View>
      <Text style={styles.cardTitle}>Overview</Text>
      <Text style={[styles.subtitle, { marginBottom: 20 }]}>{course.description || 'No course description has been added.'}</Text>
      <Pressable style={[styles.secondaryButton, { marginBottom: spacing.section }]} onPress={() => navigation.navigate('Tutor', { courseCode: course.code })}>
        <Text style={styles.secondaryButtonText}>Ask StudyLink AI about this course</Text>
      </Pressable>

      <Text style={styles.cardTitle}>Course materials</Text>
      {resourceLoadWarning ? (
        <View style={[styles.card, { borderLeftWidth: 4, borderLeftColor: colors.teal }]}>
          <Text style={styles.subtitle}>{resourceLoadWarning}</Text>
        </View>
      ) : null}
      {hasStarterMaterials ? (
        <View style={[styles.card, { borderLeftWidth: 4, borderLeftColor: colors.teal }]}>
          <Text style={styles.cardTitle}>StudyLink starter materials</Text>
          <Text style={styles.subtitle}>This course has gaps in verified uploads. Generated notes and practice guides are provided to help you start; they are not official lecture notes or past papers.</Text>
        </View>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: spacing.gap }}>
        {sections.map((section) => (
          <Pressable
            key={section}
            accessibilityRole="button"
            accessibilityState={{ selected: selectedSection === section }}
            onPress={() => setSelectedSection(section)}
            style={[styles.secondaryButton, {
              marginRight: spacing.gap,
              minHeight: sizes.touchTarget,
              backgroundColor: selectedSection === section ? colors.navy : colors.brandSoft,
            }]}
          >
            <Text style={[styles.secondaryButtonText, { color: selectedSection === section ? colors.buttonText : colors.navy }]}>{section}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {visibleMaterials.length ? visibleMaterials.map((material) => (
        <View style={styles.card} key={`${material.id}-${material.title}`}>
          <Text style={styles.label}>{material.type}</Text>
          <Text style={styles.cardTitle}>{material.title}</Text>
          {material.description ? <Text style={styles.subtitle}>{material.description}</Text> : null}
          {material.body?.map((line, index) => (
            <Text key={`${material.id}-line-${index}`} style={[styles.subtitle, { marginTop: 8 }]}>{line}</Text>
          ))}
          {material.url ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => openSecureResource(material.url || '')}
              style={{ minHeight: 44, justifyContent: 'center', paddingTop: 8 }}
            >
              <Text style={{ color: colors.blue, fontWeight: '700' }}>Open resource</Text>
            </Pressable>
          ) : null}
          {material.official === false ? (
            <Text style={[styles.subtitle, { color: colors.muted, fontSize: 12, marginTop: 10 }]}>Generated study aid · verify with official course sources</Text>
          ) : null}
        </View>
      )) : <EmptyState message="No materials in this section yet." />}
    </ScrollView>
  );
}
