import { useCallback, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Card } from '../components/Card';
import { EmptyState, ErrorState, LoadingState } from '../components/ScreenState';
import { useAuth } from '../context/AuthContext';
import type { MainStackParamList } from '../navigation/types';
import { api } from '../services/api';
import type { StudentMessage } from '../types/api';
import { useMobileTheme } from '../theme';

type ConversationProps = {
  mode: 'direct' | 'group';
  id: number;
  title: string;
};

function StudentConversation({ mode, id, title }: ConversationProps) {
  const { colors, styles } = useMobileTheme();
  const { user } = useAuth();
  const [messages, setMessages] = useState<StudentMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef<ScrollView>(null);

  const load = useCallback(async () => {
    try {
      setError('');
      const result = mode === 'direct' ? await api.directMessages(id) : await api.groupMessages(id);
      setMessages(result.messages.map((message) => ({
        ...message,
        senderName: Number(message.senderId) === Number(user?.id)
          ? user?.name || 'You'
          : (message.senderName || title),
      })));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load messages.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id, mode, title, user?.id, user?.name]);

  useFocusEffect(useCallback(() => {
    void load();
    const intervalId = setInterval(() => { void load(); }, 7000);
    return () => clearInterval(intervalId);
  }, [load]));

  async function send() {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError('');
    try {
      if (mode === 'direct') await api.sendDirectMessage(id, body);
      else await api.sendGroupMessage(id, body);
      setDraft('');
      await load();
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : 'Unable to send this message.');
    } finally {
      setSending(false);
    }
  }

  async function refresh() {
    setRefreshing(true);
    await load();
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
    >
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      <Text style={[styles.subtitle, { marginTop: 6, marginBottom: 12 }]}>
        {mode === 'direct'
          ? 'Direct messages are available to classmates who share an enrolled course.'
          : 'Only this group’s owner and members can read or post messages.'}
      </Text>
      <Card>
        <ScrollView
          ref={scrollRef}
          style={{ maxHeight: 420, minHeight: 180 }}
          contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {loading && messages.length === 0 ? <LoadingState /> : null}
          {!loading && messages.length === 0 ? <EmptyState message="No messages yet. Start the conversation." /> : null}
          {messages.map((message) => {
            const ownMessage = Number(message.senderId) === Number(user?.id);
            return (
              <View
                key={message.id}
                style={{
                  alignSelf: ownMessage ? 'flex-end' : 'flex-start',
                  maxWidth: '90%',
                  padding: 10,
                  borderRadius: 12,
                  backgroundColor: ownMessage ? colors.brandSoft : colors.cardMuted,
                }}
              >
                <Text style={{ color: colors.secondary, fontSize: 11, fontWeight: '700' }}>
                  {ownMessage ? 'You' : message.senderName || title}
                </Text>
                <Text selectable style={{ color: colors.ink, marginTop: 4 }}>{message.body}</Text>
                <Text style={{ color: colors.muted, fontSize: 10, marginTop: 4 }}>
                  {new Date(message.createdAt).toLocaleString()}
                </Text>
              </View>
            );
          })}
        </ScrollView>
        {error ? <ErrorState message={error} onRetry={load} /> : null}
        <TextInput
          accessibilityLabel="Write a message"
          style={[styles.input, { minHeight: 84, textAlignVertical: 'top', marginTop: 10 }]}
          value={draft}
          onChangeText={setDraft}
          multiline
          maxLength={2000}
          placeholder="Write a message..."
          placeholderTextColor={colors.muted}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 8 }}>
          <Text style={styles.subtitle}>{draft.length}/2,000</Text>
          <Pressable
            accessibilityRole="button"
            style={[styles.button, (!draft.trim() || sending) && { opacity: 0.6 }]}
            onPress={send}
            disabled={!draft.trim() || sending}
          >
            <Text style={styles.buttonText}>{sending ? 'Sending...' : 'Send message'}</Text>
          </Pressable>
        </View>
      </Card>
    </ScrollView>
  );
}

export function DirectMessagesScreen({
  route,
}: NativeStackScreenProps<MainStackParamList, 'DirectMessages'>) {
  return <StudentConversation mode="direct" id={route.params.studentId} title={route.params.studentName} />;
}

export function GroupChatScreen({
  route,
}: NativeStackScreenProps<MainStackParamList, 'GroupChat'>) {
  return <StudentConversation mode="group" id={route.params.groupId} title={route.params.groupName} />;
}
