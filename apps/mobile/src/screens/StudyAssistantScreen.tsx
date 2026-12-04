import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRoute, type RouteProp } from '@react-navigation/native';
import { buildLocalStudyReply, studyAssistantModes } from '@studylink/shared';
import { useMobileTheme } from '../theme';
import { api } from '../services/api';
import type { Course } from '../types/api';
import { EmptyState, ErrorState, LoadingState } from '../components/ScreenState';
import type { MainStackParamList } from '../navigation/types';

type TutorMessage = {
  role: 'user' | 'assistant';
  content: string;
  source?: 'safety' | 'external' | 'local';
  replyId?: number;
  privacyNotice?: string;
  verificationNotice?: string;
};

export function StudyAssistantScreen() {
  const { colors, styles, sizes, spacing } = useMobileTheme();
  const route = useRoute<RouteProp<MainStackParamList, 'Tutor'>>();
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseCode, setSelectedCourseCode] = useState(route.params?.courseCode || '');
  const [resources, setResources] = useState<Array<{ title: string; type: string; description?: string }>>([]);
  const [conversation, setConversation] = useState<TutorMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(true);
  const [asking, setAsking] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [resourceRequestVersion, setResourceRequestVersion] = useState(0);
  const [error, setError] = useState('');
  const [providerStatus, setProviderStatus] = useState<{ enabled: boolean; configured: boolean } | null>(null);
  const [reportHeadline, setReportHeadline] = useState('');
  const [reportReplyId, setReportReplyId] = useState<number | null>(null);
  const [reportReason, setReportReason] = useState<'inaccurate' | 'unsafe' | 'privacy' | 'other'>('inaccurate');
  const [reportDetails, setReportDetails] = useState('');
  const [reportError, setReportError] = useState('');
  const [reportMessage, setReportMessage] = useState('');
  const [reporting, setReporting] = useState(false);
  const hasSelectedCourse = useRef(Boolean(route.params?.courseCode));

  useEffect(() => {
    if (route.params?.courseCode) {
      hasSelectedCourse.current = true;
      setSelectedCourseCode(route.params.courseCode);
    }
  }, [route.params?.courseCode]);

  const activeCourse = useMemo(
    () => courses.find((course) => course.code === selectedCourseCode),
    [courses, selectedCourseCode],
  );
  const load = useCallback(async () => {
    setError('');
    const [courseResult, statusResult] = await Promise.allSettled([api.courses(), api.aiStatus()]);
    const failures: string[] = [];
    if (courseResult.status === 'fulfilled') {
      setCourses(courseResult.value.courses);
      setSelectedCourseCode((current) => {
        if (hasSelectedCourse.current || current) return current;
        return courseResult.value.courses[0]?.code || '';
      });
    } else {
      failures.push(courseResult.reason instanceof Error
        ? courseResult.reason.message
        : 'Course information could not be loaded.');
    }
    if (statusResult.status === 'fulfilled') {
      setProviderStatus(statusResult.value.provider);
    } else {
      setProviderStatus(null);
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
            ? `Official course materials could not be loaded. You can still ask StudyLink AI, but it may not have course-specific context. ${resourceError.message}`
            : 'Official course materials could not be loaded. You can still ask StudyLink AI, but it may not have course-specific context.');
        }
      });
    return () => { active = false; };
  }, [selectedCourseCode, resourceRequestVersion]);

  function chooseCourse(code: string) {
    if (code === selectedCourseCode) return;
    hasSelectedCourse.current = true;
    setSelectedCourseCode(code);
    setConversation([]);
    setReportHeadline('');
    setReportReplyId(null);
    setError('');
  }

  function selectStudyMode(prompt: string) {
    void sendQuestion(prompt);
  }

  async function sendQuestion(promptOverride?: string) {
    const prompt = (promptOverride ?? question).trim();
    if (!prompt || asking) return;
    if (prompt.length > 1000) {
      setError('Keep your question to 1,000 characters or fewer.');
      return;
    }
    const history = conversation.slice(-8);
    setError('');
    setAsking(true);
    try {
      if (!providerStatus?.enabled || !providerStatus.configured) {
        const courseContext = {
          code: activeCourse?.code || selectedCourseCode,
          title: activeCourse?.title || selectedCourseCode || 'General study',
          description: activeCourse?.description || '',
          topics: resources.map((resource) => resource.title),
        };
        const reply = buildLocalStudyReply({
          question: prompt,
          course: courseContext,
          resources,
          history,
        });
        setConversation((current) => [
          ...current,
          { role: 'user', content: prompt },
          {
            role: 'assistant',
            content: reply,
            source: 'local',
            privacyNotice: 'Generated on this device from the available course information. Your question was not sent to an AI provider.',
            verificationNotice: 'This is study guidance, not an official answer. Check it against your course materials.',
          },
        ]);
        setQuestion('');
        return;
      }

      const result = await api.askAi({
        ...(selectedCourseCode ? { courseCode: selectedCourseCode } : {}),
        prompt,
        messages: history,
      });
      setConversation((current) => [
        ...current,
        { role: 'user', content: prompt },
        {
          role: 'assistant',
          content: result.reply,
          source: result.source === 'safety-refusal' ? 'safety' : 'external',
          replyId: result.replyId,
          privacyNotice: result.privacyNotice,
          verificationNotice: result.verificationNotice,
        },
      ]);
      setQuestion('');
    } catch (askError) {
      setError(`${askError instanceof Error ? askError.message : 'StudyLink AI could not answer.'} Your question remains in the box; check the provider and retry.`);
    } finally {
      setAsking(false);
    }
  }

  async function submitReport() {
    if (!reportHeadline) return;
    setReporting(true);
    setReportError('');
    setReportMessage('');
    try {
      await api.reportAiResponse({
        courseCode: selectedCourseCode || 'GENERAL',
        responseHeadline: reportHeadline.slice(0, 160),
        reason: reportReason,
        details: reportDetails.trim(),
        ...(reportReplyId !== null ? { replyId: reportReplyId } : {}),
      });
      setReportMessage('Report sent. Your prompt and the full response were not included.');
      setReportDetails('');
      setReportHeadline('');
      setReportReplyId(null);
    } catch (submitError) {
      setReportError(submitError instanceof Error ? submitError.message : 'The AI response report could not be submitted.');
    } finally {
      setReporting(false);
    }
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
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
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
              ? 'Live AI status could not be checked. Offline study guidance is available on this device; your questions are not sent to an AI provider.'
              : providerStatus.enabled && providerStatus.configured
              ? 'Your question, recent chat turns, and selected course-resource summaries are sent through the server-side AI gateway after detected personal identifiers are removed. Do not include sensitive information.'
              : 'Live AI is not configured, but offline quizzes, notes, study plans, and general study guidance are available on this device. These are generated from the available course information and are not sent to an AI provider.'}
            {' '}Verify answers using official course materials and your lecturer’s instructions.
          </Text>
        </View>

        {error ? <ErrorState message={error} onRetry={load} /> : null}
        {courses.length === 0 ? <EmptyState message="No course context is available. You can still ask a general question." /> : null}
        <>
            <Text style={styles.label}>Course context</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Use general question without course context"
                accessibilityState={{ selected: selectedCourseCode === '' }}
                onPress={() => chooseCourse('')}
                style={{
                  paddingVertical: 9,
                  paddingHorizontal: 13,
                  marginRight: 8,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: selectedCourseCode === '' ? colors.navy : colors.border,
                  backgroundColor: selectedCourseCode === '' ? colors.navy : colors.surface,
                }}
              >
                <Text style={{ color: selectedCourseCode === '' ? colors.buttonText : colors.ink, fontWeight: '700' }}>
                  General question
                </Text>
              </Pressable>
              {courses.map((course) => (
                <Pressable
                  key={course.code}
                  accessibilityRole="button"
                  accessibilityLabel={`Use ${course.code} as course context`}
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

            {activeCourse ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>{activeCourse.code} · {activeCourse.title}</Text>
                <Text style={styles.subtitle}>{activeCourse.description || 'Course context for your question.'}</Text>
                <Text style={[styles.subtitle, { marginTop: 7 }]}>
                  {resources.length ? `${resources.length} linked course materials available.` : 'No linked course materials are available. You can still ask a question.'}
                </Text>
              </View>
            ) : null}

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.section }}>
              {studyAssistantModes.map((mode) => (
                <Pressable
                  key={mode.id}
                  style={[styles.secondaryButton, { marginRight: spacing.gap, minHeight: sizes.touchTarget }]}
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
                  <Text style={styles.subtitle}>Ask a course or general question, or choose an idea above. Follow up in this chat to learn step by step.</Text>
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
                    {message.role === 'user' ? 'You' : `StudyLink tutor · ${message.source === 'safety' ? 'Safety response' : message.source === 'local' ? 'Offline study helper' : 'AI tutor'}`}
                  </Text>
                  <Text selectable style={[styles.subtitle, { color: colors.ink }]}>{message.content}</Text>
                  {message.role === 'assistant' ? (
                    <>
                      <Text style={styles.subtitle}>{message.privacyNotice}</Text>
                      <Text style={styles.subtitle}>{message.verificationNotice}</Text>
                      <Pressable
                        accessibilityRole="button"
                        style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}
                        onPress={() => {
                          setReportHeadline(message.content.trim().slice(0, 160));
                          setReportReplyId(message.replyId ?? null);
                          setReportMessage('');
                          setReportError('');
                        }}
                      >
                        <Text style={{ color: colors.blue, fontWeight: '700' }}>Report this response</Text>
                      </Pressable>
                    </>
                  ) : null}
                </View>
              ))}
              {asking ? <Text accessibilityRole="text" style={styles.subtitle}>Thinking through your question…</Text> : null}
            </View>

            <Text style={styles.label}>Your message</Text>
            <TextInput
              accessibilityLabel="Your message"
              style={[styles.input, { minHeight: 100, textAlignVertical: 'top' }]}
              placeholder="Ask any course or general question without sensitive personal information…"
              placeholderTextColor={colors.muted}
              value={question}
              onChangeText={setQuestion}
              multiline
              maxLength={1000}
              editable={!asking}
            />
            <Text style={[styles.subtitle, { marginBottom: 10 }]}>{question.length}/1000 characters</Text>
            <Pressable
              accessibilityRole="button"
              style={[styles.button, { opacity: asking || !question.trim() ? 0.6 : 1 }]}
              onPress={() => void sendQuestion()}
              disabled={asking || !question.trim()}
            >
              <Text style={styles.buttonText}>{asking ? 'Thinking…' : providerStatus?.enabled && providerStatus.configured ? 'Ask StudyLink AI' : 'Get study guidance'}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center', marginTop: 8 }}
              onPress={() => {
                setConversation([]);
                setQuestion('');
                setReportHeadline('');
                setReportReplyId(null);
                setReportMessage('');
                setReportError('');
                setError('');
              }}
              disabled={!conversation.length || asking}
            >
              <Text style={{ color: colors.blue, fontWeight: '700' }}>Clear conversation</Text>
            </Pressable>
            {reportHeadline ? (
              <View style={[styles.card, { marginTop: 16 }]}>
                <Text style={styles.cardTitle}>Report this study response</Text>
                <Text style={styles.subtitle}>Only the course, response heading, reason, and optional note are sent—not your prompt or full response.</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                  {([
                    ['inaccurate', 'Inaccurate'],
                    ['unsafe', 'Unsafe'],
                    ['privacy', 'Privacy'],
                    ['other', 'Other'],
                  ] as const).map(([reason, label]) => (
                    <Pressable
                      key={reason}
                      accessibilityRole="button"
                      accessibilityState={{ selected: reportReason === reason }}
                      style={[styles.secondaryButton, reportReason === reason && { backgroundColor: colors.navy }]}
                      onPress={() => setReportReason(reason)}
                    >
                      <Text style={[styles.secondaryButtonText, reportReason === reason && { color: colors.buttonText }]}>{label}</Text>
                    </Pressable>
                  ))}
                </View>
                <TextInput
                  accessibilityLabel="Optional report details"
                  style={[styles.input, { minHeight: 88, textAlignVertical: 'top', marginTop: 12 }]}
                  value={reportDetails}
                  onChangeText={setReportDetails}
                  placeholder="Optional details (up to 500 characters)"
                  placeholderTextColor={colors.muted}
                  maxLength={500}
                  multiline
                />
                {reportError ? <Text accessibilityRole="alert" style={[styles.subtitle, { color: colors.danger }]}>{reportError}</Text> : null}
                {reportMessage ? <Text accessibilityRole="text" style={[styles.subtitle, { color: colors.success }]}>{reportMessage}</Text> : null}
                <Pressable style={[styles.button, { marginTop: 10, opacity: reporting ? 0.6 : 1 }]} onPress={() => void submitReport()} disabled={reporting}>
                  <Text style={styles.buttonText}>{reporting ? 'Sending...' : 'Send report'}</Text>
                </Pressable>
                <Pressable style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }} onPress={() => {
                  setReportHeadline('');
                  setReportReplyId(null);
                }}>
                  <Text style={{ color: colors.blue, fontWeight: '700' }}>Cancel</Text>
                </Pressable>
              </View>
            ) : null}
          </>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
