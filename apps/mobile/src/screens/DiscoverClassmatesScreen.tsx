import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { api } from '../services/api';
import type { Classmate } from '../types/api';
import type { MainNavigation } from '../navigation/types';
import { EmptyState, ErrorState, LoadingState } from '../components/ScreenState';
import { useMobileTheme } from '../theme';

export function DiscoverClassmatesScreen() {
  const { colors, styles } = useMobileTheme();
  const navigation = useNavigation<MainNavigation>();
  const [classmates, setClassmates] = useState<Classmate[]>([]);
  const [query, setQuery] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('All courses');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setClassmates((await api.classmates()).classmates);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load classmates.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const courseOptions = useMemo(
    () => ['All courses', ...Array.from(new Set(classmates.flatMap((classmate) => classmate.courses)))],
    [classmates],
  );
  const filteredClassmates = classmates.filter((classmate) => {
    const term = query.trim().toLowerCase();
    const matchesSearch = !term || [
      classmate.name,
      classmate.university,
      classmate.major,
      classmate.bio,
    ].some((value) => String(value || '').toLowerCase().includes(term));
    const matchesCourse = selectedCourse === 'All courses' || classmate.courses.includes(selectedCourse);
    return matchesSearch && matchesCourse;
  });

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
      <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={styles.title}>Discover classmates</Text>
      <Text maxFontSizeMultiplier={1.3} style={[styles.subtitle, { marginTop: 6, marginBottom: 12 }]}>
        Find classmates by name, university, major, or shared course.
      </Text>
      <TextInput
        accessibilityLabel="Search classmates"
        style={styles.input}
        value={query}
        onChangeText={setQuery}
        placeholder="Search name, university, or major"
        placeholderTextColor={colors.muted}
        returnKeyType="search"
      />
      <Text maxFontSizeMultiplier={1.3} style={styles.label}>Course</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
        {courseOptions.map((course) => (
          <Pressable
            key={course}
            accessibilityRole="button"
            accessibilityState={{ selected: selectedCourse === course }}
            onPress={() => setSelectedCourse(course)}
            style={[styles.secondaryButton, { minHeight: 44 }, selectedCourse === course && { backgroundColor: colors.navy }]}
          >
            <Text maxFontSizeMultiplier={1.3} style={[styles.secondaryButtonText, selectedCourse === course && { color: colors.buttonText }]}>{course}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={load} /> : filteredClassmates.length === 0 ? (
        <EmptyState message={query || selectedCourse !== 'All courses' ? 'No classmates match these filters.' : 'No classmates are available yet.'} />
      ) : filteredClassmates.map((classmate) => (
        <View key={classmate.id} style={styles.card}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View accessibilityElementsHidden style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: colors.navy, fontWeight: '800' }}>{classmate.initials || classmate.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text maxFontSizeMultiplier={1.3} style={styles.cardTitle}>{classmate.name}</Text>
              <Text maxFontSizeMultiplier={1.3} style={styles.subtitle}>{classmate.university || 'StudyLink student'}</Text>
            </View>
          </View>
          <Text maxFontSizeMultiplier={1.3} style={[styles.subtitle, { marginTop: 10 }]}>
            {[classmate.major || 'Student', classmate.yearOfStudy || 'Active learner'].join(' · ')}
          </Text>
          {classmate.bio ? <Text maxFontSizeMultiplier={1.3} style={[styles.subtitle, { marginTop: 6 }]}>{classmate.bio}</Text> : null}
          <Text maxFontSizeMultiplier={1.3} style={[styles.label, { marginTop: 10 }]}>
            {classmate.sharedCourses.length} shared {classmate.sharedCourses.length === 1 ? 'course' : 'courses'}
          </Text>
          {classmate.courses.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {classmate.courses.map((course) => (
                <View key={course} style={{ backgroundColor: colors.brandSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 }}>
                  <Text maxFontSizeMultiplier={1.3} style={{ color: classmate.sharedCourses.includes(course) ? colors.navy : colors.secondary, fontWeight: '700' }}>{course}</Text>
                </View>
              ))}
            </View>
          ) : null}
          {classmate.sharedCourses.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              style={[styles.secondaryButton, { marginTop: 12 }]}
              onPress={() => navigation.navigate('DirectMessages', { studentId: classmate.id, studentName: classmate.name })}
            >
              <Text style={styles.secondaryButtonText}>Message classmate</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
    </ScrollView>
  );
}
