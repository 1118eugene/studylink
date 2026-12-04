import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import type { Session } from '../types/api';
import type { MainNavigation } from '../navigation/types';
import { EmptyState, ErrorState, LoadingState } from '../components/ScreenState';
import { useMobileTheme } from '../theme';
import { dateError, lengthError, required } from '../utils/validation';
import { platformAlert as Alert } from '../utils/dialogs';

function DetailList({ title, values }: { title: string; values: string[] }) {
  const { styles } = useMobileTheme();
  if (!values.length) return null;
  return <View style={styles.card}><Text style={styles.cardTitle}>{title}</Text>{values.map((item) => <Text key={item} style={[styles.subtitle, { marginTop: 6 }]}>• {item}</Text>)}</View>;
}

export function SessionsScreen() {
  const { colors, styles } = useMobileTheme();
  const navigation = useNavigation<MainNavigation>();
  const { user } = useAuth();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [groups, setGroups] = useState<{ id: number; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [sessionView, setSessionView] = useState<'upcoming' | 'my-schedule' | 'past' | 'all'>('upcoming');
  const [showForm, setShowForm] = useState(false);
  const [groupId, setGroupId] = useState('');
  const [title, setTitle] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [location, setLocation] = useState('');
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    try { setError(''); const [sessionResponse, groupResponse] = await Promise.all([api.sessions(), api.groups()]); setSessions(sessionResponse.sessions); setGroups(groupResponse.groups.map((group) => ({ id: group.id, name: group.name }))); } catch (err) { setError(err instanceof Error ? err.message : 'Unable to load sessions.'); } finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  async function toggleRsvp(session: Session) {
    try {
      if (session.isEnrolled) await api.withdrawSession(session.id);
      else await api.enrollSession(session.id);
      await load();
      Alert.alert(session.isEnrolled ? 'Enrollment cancelled' : 'Enrollment confirmed', session.isEnrolled ? 'You are no longer enrolled in this session.' : 'You are enrolled in this study session.');
    } catch (err) { Alert.alert('Could not update RSVP', err instanceof Error ? err.message : 'Please try again.'); }
  }
  async function setSessionRsvp(session: Session, status: 'attending' | 'maybe' | 'not_attending') {
    try {
      await api.setSessionRsvp(session.id, status);
      setSessions((current) => current.map((item) => item.id === session.id ? { ...item, myRsvp: status } : item));
    } catch (err) {
      Alert.alert('Could not update RSVP', err instanceof Error ? err.message : 'Please try again.');
    }
  }
  async function create() { const parsedGroupId = Number(groupId); const validation = parsedGroupId > 0 ? '' : 'Enter a valid group ID.'; const fieldValidation = validation || required(title, 'Session title') || lengthError(title, 'Session title', 2, 160) || dateError(startsAt) || required(location, 'Location'); if (fieldValidation) return Alert.alert('Check your details', fieldValidation); setSaving(true); try { await api.createSession({ groupId: parsedGroupId, title, startsAt, location }); setShowForm(false); setGroupId(''); setTitle(''); setStartsAt(''); setLocation(''); await load(); Alert.alert('Session created', 'The study session is now available to the group.'); } catch (err) { Alert.alert('Could not create session', err instanceof Error ? err.message : 'Please try again.'); } finally { setSaving(false); } }
  async function refresh() { setRefreshing(true); await load(); setRefreshing(false); }
  const visibleSessions = sessions.filter((session) => {
    const starts = session.startsAt ? new Date(session.startsAt).getTime() : Number.NaN;
    const isPast = session.status.toLowerCase() === 'completed'
      || (Number.isFinite(starts) && starts < Date.now());
    if (sessionView === 'my-schedule') {
      return Boolean(session.isEnrolled || session.myRsvp === 'attending' || session.myRsvp === 'maybe');
    }
    if (sessionView === 'past') return isPast;
    if (sessionView === 'upcoming') return !isPast;
    return true;
  });
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
    >
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1, minWidth: 180 }}>
          <Text style={styles.title}>Sessions</Text>
          <Text style={[styles.subtitle, { marginTop: 6, marginBottom: 20 }]}>
            Plan focused time with your study community.
          </Text>
        </View>
        <Pressable accessibilityRole="button" style={{ minHeight: 44, minWidth: 56, alignItems: 'center', justifyContent: 'center' }} onPress={() => setShowForm((value) => !value)}>
          <Text style={{ color: colors.blue, fontWeight: '800' }}>{showForm ? 'Close' : 'Create'}</Text>
        </Pressable>
      </View>
      {showForm && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Create a study session</Text>
          <Text style={styles.label}>Group ID</Text>
          <TextInput
            style={styles.input}
            value={groupId}
            onChangeText={setGroupId}
            keyboardType="number-pad"
            placeholder={groups.length ? `Available: ${groups.map((group) => `${group.id} ${group.name}`).join(', ')}` : 'Enter group ID'}
            placeholderTextColor={colors.muted}
          />
          <Text style={styles.label}>Title</Text>
          <TextInput style={styles.input} value={title} onChangeText={setTitle} placeholder="Session title" placeholderTextColor={colors.muted} />
          <Text style={styles.label}>Start time</Text>
          <TextInput style={styles.input} value={startsAt} onChangeText={setStartsAt} placeholder="2026-09-30T14:00:00Z" placeholderTextColor={colors.muted} />
          <Text style={styles.label}>Location</Text>
          <TextInput style={styles.input} value={location} onChangeText={setLocation} placeholder="Room or online link" placeholderTextColor={colors.muted} />
          <Pressable style={[styles.button, saving && { opacity: 0.6 }]} onPress={create} disabled={saving}>
            <Text style={styles.buttonText}>{saving ? 'Creating...' : 'Create session'}</Text>
          </Pressable>
        </View>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        {([
          ['upcoming', 'Upcoming'],
          ['my-schedule', 'My schedule'],
          ['past', 'Past'],
          ['all', 'All'],
        ] as const).map(([view, label]) => (
          <Pressable
            key={view}
            accessibilityRole="button"
            accessibilityState={{ selected: sessionView === view }}
            style={[styles.secondaryButton, sessionView === view && { backgroundColor: colors.navy }]}
            onPress={() => setSessionView(view)}
          >
            <Text style={[styles.secondaryButtonText, sessionView === view && { color: colors.buttonText }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : visibleSessions.length === 0 ? (
        <EmptyState message={sessionView === 'my-schedule' ? 'You have not RSVP’d to any sessions.' : sessionView === 'past' ? 'There are no past sessions.' : 'No study sessions are scheduled.'} />
      ) : (
        visibleSessions.map((session) => (
          <View key={session.id} style={styles.card}>
            <Pressable onPress={() => navigation.navigate('SessionDetail', { id: session.id })}>
              <Text style={styles.cardTitle}>{session.title}</Text>
              <Text style={styles.subtitle}>{session.dayOfWeek || session.startsAt || 'Date to be announced'}</Text>
              <Text style={styles.subtitle}>
                {session.location || 'Online'} · {session.group || 'Study group'} · {session.status}
              </Text>
            </Pressable>
            {session.status !== 'Cancelled' && (
              <Pressable
                style={[styles.secondaryButton, { marginTop: 12 }]}
                onPress={() => toggleRsvp(session)}
              >
                <Text style={styles.secondaryButtonText}>
                  {session.isEnrolled ? 'Cancel session enrollment' : 'Enroll in session'}
                </Text>
              </Pressable>
            )}
            {session.canRsvp && session.status !== 'Cancelled' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                {([
                  ['attending', 'Attending'],
                  ['maybe', 'Maybe'],
                  ['not_attending', "Can't attend"],
                ] as const).map(([status, label]) => (
                  <Pressable
                    key={status}
                    accessibilityRole="button"
                    accessibilityState={{ selected: session.myRsvp === status }}
                    style={[styles.secondaryButton, session.myRsvp === status && { backgroundColor: colors.navy }]}
                    onPress={() => setSessionRsvp(session, status)}
                  >
                    <Text style={[styles.secondaryButtonText, session.myRsvp === status && { color: colors.buttonText }]}>{label}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        ))
      )}
    </ScrollView>
  );
}

export function SessionDetailScreen({ route }: { route: { params: { id: number } } }) {
  const { colors, styles } = useMobileTheme();
  const navigation = useNavigation<MainNavigation>();
  const { user } = useAuth();
  const [session, setSession] = useState<Session>();
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [location, setLocation] = useState('');
  const [saving, setSaving] = useState(false);
  const [rsvpSaving, setRsvpSaving] = useState(false);
  const load = useCallback(async () => { try { setError(''); setSession((await api.session(route.params.id)).session); } catch (err) { setError(err instanceof Error ? err.message : 'Unable to load this session.'); } }, [route.params.id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  async function remove() { Alert.alert('Delete session?', 'This action cannot be undone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: async () => { try { await api.deleteSession(route.params.id); navigation.goBack(); } catch (err) { Alert.alert('Could not delete session', err instanceof Error ? err.message : 'Please try again.'); } } }]); }
  function beginEdit() { setTitle(session?.title || ''); setStartsAt(session?.startsAt || ''); setLocation(session?.location || ''); setEditing(true); }
  async function saveEdit() {
    const validation = required(title, 'Session title') || lengthError(title, 'Session title', 2, 160) || dateError(startsAt);
    if (validation) return Alert.alert('Check your details', validation);
    setSaving(true);
    try { await api.updateSession(route.params.id, { title, startsAt, location }); setEditing(false); await load(); Alert.alert('Session updated', 'Your changes have been saved.'); } catch (err) { Alert.alert('Could not update session', err instanceof Error ? err.message : 'Please try again.'); } finally { setSaving(false); }
  }
  async function toggleRsvp(currentSession: Session) {
    try {
      if (currentSession.isEnrolled) await api.withdrawSession(currentSession.id);
      else await api.enrollSession(currentSession.id);
      await load();
      Alert.alert(currentSession.isEnrolled ? 'RSVP cancelled' : 'Enrollment confirmed', currentSession.isEnrolled ? 'You are no longer attending this session.' : 'You are enrolled in this study session.');
    } catch (err) {
      Alert.alert('Could not update RSVP', err instanceof Error ? err.message : 'Please try again.');
    }
  }
  async function setCurrentSessionRsvp(status: 'attending' | 'maybe' | 'not_attending') {
    setRsvpSaving(true);
    try {
      await api.setSessionRsvp(route.params.id, status);
      await load();
    } catch (err) {
      Alert.alert('Could not update RSVP', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setRsvpSaving(false);
    }
  }
  if (error) return <ScrollView style={styles.screen} contentContainerStyle={styles.content}><ErrorState message={error} onRetry={load} /></ScrollView>;
  if (!session) return <ScrollView style={styles.screen} contentContainerStyle={styles.content}><LoadingState /></ScrollView>;
  const currentSession = session;
  const canManage = user?.role === 'admin'
    || Number(currentSession.createdByUserId) === Number(user?.id)
    || Number(currentSession.groupOwnerUserId) === Number(user?.id);
  return <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><Text style={styles.title}>{currentSession.title}</Text><Text style={[styles.subtitle, { marginVertical: 10 }]}>{currentSession.dayOfWeek || currentSession.startsAt || 'Date to be announced'} · {currentSession.location || 'Online'}</Text>{editing && <View style={styles.card}><Text style={styles.cardTitle}>Edit session</Text><Text style={styles.label}>Title</Text><TextInput style={styles.input} value={title} onChangeText={setTitle} /><Text style={styles.label}>Start time</Text><TextInput style={styles.input} value={startsAt} onChangeText={setStartsAt} placeholder="2026-09-30T14:00:00Z" placeholderTextColor={colors.muted} /><Text style={styles.label}>Location</Text><TextInput style={styles.input} value={location} onChangeText={setLocation} /><Pressable style={styles.button} onPress={saveEdit} disabled={saving}><Text style={styles.buttonText}>{saving ? 'Saving...' : 'Save changes'}</Text></Pressable></View>}<View style={styles.card}><Text style={styles.cardTitle}>Study group</Text><Text style={styles.subtitle}>{currentSession.group || 'StudyLink group'} {currentSession.courseCode ? `· ${currentSession.courseCode}` : ''}</Text><Text style={[styles.subtitle, { marginTop: 8 }]}>{currentSession.enrolledCount} enrolled · {currentSession.status}</Text></View>{currentSession.status !== 'Cancelled' && <Pressable style={[styles.secondaryButton, { marginTop: 8 }]} onPress={() => toggleRsvp(currentSession)}><Text style={styles.secondaryButtonText}>{currentSession.isEnrolled ? 'Cancel session enrollment' : 'Enroll in session'}</Text></Pressable>}{currentSession.canRsvp && currentSession.status !== 'Cancelled' ? <View style={{ marginTop: 12 }}><Text style={styles.label}>My RSVP {currentSession.myRsvp ? `· ${currentSession.myRsvp.replace('_', ' ')}` : ''}</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{([['attending', 'Attending'], ['maybe', 'Maybe'], ['not_attending', "Can't attend"]] as const).map(([status, label]) => <Pressable key={status} accessibilityRole="button" accessibilityState={{ selected: currentSession.myRsvp === status }} style={[styles.secondaryButton, currentSession.myRsvp === status && { backgroundColor: colors.navy }, rsvpSaving && { opacity: 0.6 }]} onPress={() => setCurrentSessionRsvp(status)} disabled={rsvpSaving}><Text style={[styles.secondaryButtonText, currentSession.myRsvp === status && { color: colors.buttonText }]}>{label}</Text></Pressable>)}</View></View> : null}<DetailList title="Agenda" values={currentSession.agenda} /><DetailList title="Preparation" values={currentSession.prepNotes} /><DetailList title="Attendance rules" values={currentSession.attendanceRules} />{canManage && <><Pressable style={[styles.secondaryButton, { marginTop: 8 }]} onPress={beginEdit}><Text style={styles.secondaryButtonText}>Edit session</Text></Pressable><Pressable style={[styles.secondaryButton, { borderColor: '#F0C7C4', borderWidth: 1, marginTop: 8 }]} onPress={remove}><Text style={{ color: colors.danger, fontWeight: '800' }}>Delete session</Text></Pressable></>}</ScrollView>;
}
