import { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { buildCourseStarterMaterials, buildLocalStudyReply, studyAssistantModes } from '@studylink/shared';
import { useMobileTheme } from '../theme';
import { api } from '../services/api';
import type { Course } from '../types/api';
import { EmptyState, ErrorState, LoadingState } from '../components/ScreenState';

type TutorMessage = {
  role: 'user' | 'assistant';
  content: string;
  source?: 'local' | 'external';
};

export function StudyAssistantScreen() {
  const { colors, styles } = useMobileTheme();
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseCode, setSelectedCourseCode] = useState('');
  const [resources, setResources] = useState<Array<{ title: string; type: string; description?: string }>>([]);
  const [conversation, setConversation] = useState<TutorMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(true);
  const [asking, setAsking] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [resourceRequestVersion, setResourceRequestVersion] = useState(0);
  const [error, setError] = useState('');
  const [providerStatus, setProviderStatus] = useState<{ enabled: boolean; configured: boolean } | null>(null);

  const activeCourse = useMemo(
    () => courses.find((course) => course.code === selectedCourseCode) || courses[0],
    [courses, selectedCourseCode],
  );
  const starterMaterials = useMemo(
    () => buildCourseStarterMaterials(activeCourse || {}),
    [activeCourse, selectedCourseCode],
  );
  const chatResources = [...resources, ...starterMaterials];

  const load = useCallback(async () => {
    setError('');
    const [courseResult, statusResult] = await Promise.allSettled([api.courses(), api.aiStatus()]);
    const failures: string[] = [];
    if (courseResult.status === 'fulfilled') {
      setCourses(courseResult.value.courses);
      setSelectedCourseCode((current) => current || courseResult.value.courses[0]?.code || '');
    } else {
      failures.push(courseResult.reason instanceof Error
        ? courseResult.reason.message
        : 'Course information could not be loaded.');
    }
    if (statusResult.status === 'fulfilled') {
      setProviderStatus(statusResult.value.provider);
    } else {
      setProviderStatus(null);
      failures.push('AI provider status could not be checked; questions will stay on this device.');
    }
    setError(failures.join(' '));
    setResourceRequestVersion((current) => current + 1);
    setLoading(false);
  }, []);

  useFocusEffect(useCallback(() => {
    void load();
  }, [load]));

  useEffect(() => {
    if (!selectedCourseCode) {
      setResources([]);
      return;
    }

    let active = true;
    setResources([]);
    api.resources(selectedCourseCode)
      .then((result) => {
        if (active) setResources(result.resources);
      })
      .catch((resourceError: unknown) => {
        if (active) {
          setResources([]);
          setError(resourceError instanceof Error
            ? `Official course materials could not be loaded. Starter study aids are available. ${resourceError.message}`
            : 'Official course materials could not be loaded. Starter study aids are available.');
        }
      });
    return () => { active = false; };
  }, [selectedCourseCode, resourceRequestVersion]);

  function chooseCourse(code: string) {
    if (code === selectedCourseCode) return;
    setSelectedCourseCode(code);
    setConversation([]);
    setQuestion('');
    setError('');
  }

  function selectStudyMode(prompt: string) {
    setQuestion(prompt);
  }

  async function sendQuestion() {
    const prompt = question.trim();
    if (!prompt || !activeCourse || asking) return;
    const history = conversation.slice(-8);
    setConversation((current) => [...current, { role: 'user', content: prompt }]);
    setQuestion('');
    setError('');
    const addReply = (content: string, source: 'local' | 'external') => {
      setConversation((current) => [...current, { role: 'assistant', content, source }]);
    };

    if (providerStatus?.enabled && providerStatus.configured) {
      setAsking(true);
      try {
        const result = await api.askAi({ courseCode: activeCourse.code, prompt, messages: history });
        addReply(result.reply, 'external');
      } catch (askError) {
        const localReply = buildLocalStudyReply({ question: prompt, course: activeCourse, resources: chatResources, history });
        addReply(localReply, 'local');
        setError(`${askError instanceof Error ? askError.message : 'The AI provider could not answer.'} Local course guidance is shown instead.`);
      } finally {
        setAsking(false);
      }
      return;
    }

    addReply(buildLocalStudyReply({ question: prompt, course: activeCourse, resources: chatResources, history }), 'local');
  }

  async function refresh() {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  }

  if (loading) {
    return <ScrollView style={styles.screen} contentContainerStyle={styles.content}><LoadingState /></ScrollView>;
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[styles.content, { paddingBottom: 36 }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      >
        <Text style={styles.label}>StudyLink AI</Text>
        <Text style={styles.title}>Study tutor</Text>
        <Text style={[styles.subtitle, { marginTop: 6, marginBottom: 16 }]}>
          Ask follow-up questions, practise difficult topics, or make a study plan.
        </Text>

        <View style={[styles.card, { borderLeftWidth: 4, borderLeftColor: colors.teal }]}>
          <Text style={[styles.cardTitle, { color: colors.ink }]}>Privacy and source notice</Text>
          <Text style={styles.subtitle}>
            {providerStatus === null
              ? 'Provider status could not be checked. Questions will use local study guidance and will not be sent to a provider. Do not include sensitive information.'
              : providerStatus.enabled && providerStatus.configured
              ? 'Your question, recent chat turns, and course-resource summaries are sent to the configured AI provider after known account details are redacted. Do not include sensitive information.'
              : 'External AI is not configured. Questions stay on this device and receive local study guidance based on course information and linked materials. This is not a general-purpose live AI model.'}
            {' '}Verify answers using official course materials and your lecturer’s instructions.
          </Text>
        </View>

        {error ? <ErrorState message={error} onRetry={load} /> : null}
        {courses.length === 0 ? (
          <EmptyState message="No course is available yet. Ask your administrator to add course details, then refresh." />
        ) : (
          <>
            <Text style={styles.label}>Choose a course</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
              {courses.map((course) => (
                <Pressable
                  key={course.code}
                  accessibilityRole="button"
                  accessibilityState={{ selected: course.code === selectedCourseCode }}
                  onPress={() => chooseCourse(course.code)}
                  style={{
                    paddingVertical: 9,
                    paddingHorizontal: 13,
                    marginRight: 8,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: course.code === selectedCourseCode ? colors.navy : colors.border,
                    backgroundColor: course.code === selectedCourseCode ? colors.navy : colors.surface,
                  }}
                >
                  <Text style={{ color: course.code === selectedCourseCode ? colors.buttonText : colors.ink, fontWeight: '700' }}>
                    {course.code}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>{activeCourse?.code} · {activeCourse?.title}</Text>
              <Text style={styles.subtitle}>{activeCourse?.description || 'Course support and study practice.'}</Text>
              <Text style={[styles.subtitle, { marginTop: 7 }]}>
                {resources.length
                  ? `${resources.length} linked course materials available.`
                  : 'Starter notes, practice prompts, study plan, audio script, visual guide, and group guide available.'}
              </Text>
              {!resources.length ? (
                <Text style={[styles.subtitle, { color: colors.muted, fontSize: 12, marginTop: 6 }]}>
                  These generated study aids are not official notes or past papers.
                </Text>
              ) : null}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              {studyAssistantModes.map((mode) => (
                <Pressable
                  key={mode.id}
                  style={[styles.secondaryButton, { marginRight: 8, minHeight: 40 }]}
                  onPress={() => selectStudyMode(mode.prompt)}
                >
                  <Text style={styles.secondaryButtonText}>{mode.label}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <View accessibilityLabel="Study conversation">
              {conversation.length === 0 ? (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>What are you working through?</Text>
                  <Text style={styles.subtitle}>Ask a question or choose an action above. Follow up in this chat to learn step by step.</Text>
                </View>
              ) : conversation.map((message, index) => (
                <View
                  key={`${message.role}-${index}`}
                  style={[styles.card, {
                    alignSelf: message.role === 'user' ? 'flex-end' : 'stretch',
                    maxWidth: message.role === 'user' ? '90%' : '100%',
                    backgroundColor: message.role === 'user' ? colors.brandSoft : colors.surface,
                  }]}
                >
                  <Text style={[styles.label, { marginBottom: 7 }]}>
                    {message.role === 'user' ? 'You' : `StudyLink tutor · ${message.source === 'external' ? 'AI tutor' : 'Local guidance'}`}
                  </Text>
                  <Text selectable style={[styles.subtitle, { color: colors.ink }]}>{message.content}</Text>
                </View>
              ))}
              {asking ? <Text accessibilityRole="text" style={styles.subtitle}>Thinking through your question…</Text> : null}
            </View>

            <Text style={styles.label}>Your message</Text>
            <TextInput
              accessibilityLabel="Your message"
              style={[styles.input, { minHeight: 100, textAlignVertical: 'top' }]}
              placeholder="Ask a question or paste a practice problem without personal information…"
              placeholderTextColor={colors.muted}
              value={question}
              onChangeText={setQuestion}
              multiline
              maxLength={2000}
              editable={!asking}
            />
            <Pressable
              accessibilityRole="button"
              style={[styles.button, { opacity: asking || !question.trim() ? 0.6 : 1 }]}
              onPress={() => void sendQuestion()}
              disabled={asking || !question.trim()}
            >
              <Text style={styles.buttonText}>{asking ? 'Thinking…' : 'Send to StudyLink tutor'}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
