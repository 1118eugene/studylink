import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../services/api';
import type { AppNotification } from '../types/api';
import { confirmAction, platformAlert as Alert } from '../utils/dialogs';
import { EmptyState, ErrorState, LoadingState } from '../components/ScreenState';
import { useMobileTheme } from '../theme';

export function NotificationsScreen() {
  const { colors, styles } = useMobileTheme();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [clearing, setClearing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError('');
      setNotifications((await api.notifications()).notifications);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load messages.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const unreadCount = notifications.filter((item) => !item.read_at).length;
  const visible = useMemo(
    () => filter === 'unread' ? notifications.filter((item) => !item.read_at) : notifications,
    [filter, notifications],
  );

  async function markAsRead(item: AppNotification) {
    if (item.read_at) return;
    try {
      await api.markNotificationRead(item.id);
      setNotifications((current) => current.map((notification) =>
        notification.id === item.id ? { ...notification, read_at: new Date().toISOString() } : notification,
      ));
    } catch (updateError) {
      Alert.alert('Could not update message', updateError instanceof Error ? updateError.message : 'Please try again.');
    }
  }

  async function clearAll() {
    const confirmed = await confirmAction('Clear messages?', 'This removes all StudyLink messages from your inbox.');
    if (!confirmed) return;
    setClearing(true);
    try {
      await api.clearNotifications();
      setNotifications([]);
    } catch (clearError) {
      Alert.alert('Could not clear messages', clearError instanceof Error ? clearError.message : 'Please try again.');
    } finally {
      setClearing(false);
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
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
    >
      <Text style={styles.title}>Messages</Text>
      <Text style={[styles.subtitle, { marginTop: 6, marginBottom: 16 }]}>
        Course, group, session, and account updates.
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: filter === 'all' }}
          style={[styles.secondaryButton, filter === 'all' && { backgroundColor: colors.navy }]}
          onPress={() => setFilter('all')}
        >
          <Text style={[styles.secondaryButtonText, filter === 'all' && { color: colors.buttonText }]}>All ({notifications.length})</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: filter === 'unread' }}
          style={[styles.secondaryButton, filter === 'unread' && { backgroundColor: colors.navy }]}
          onPress={() => setFilter('unread')}
        >
          <Text style={[styles.secondaryButtonText, filter === 'unread' && { color: colors.buttonText }]}>Unread ({unreadCount})</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: clearing || notifications.length === 0 }}
          style={[styles.secondaryButton, { opacity: clearing || notifications.length === 0 ? 0.55 : 1 }]}
          onPress={clearAll}
          disabled={clearing || notifications.length === 0}
        >
          <Text style={styles.secondaryButtonText}>{clearing ? 'Clearing...' : 'Clear inbox'}</Text>
        </Pressable>
      </View>
      {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={load} /> : visible.length === 0 ? (
        <EmptyState message={filter === 'unread' ? 'You are all caught up.' : 'No messages yet. Updates will appear here.'} />
      ) : visible.map((item) => (
        <Pressable
          key={item.id}
          accessibilityRole="button"
          accessibilityLabel={`${item.title}. ${item.read_at ? 'Read' : 'Unread'}. ${item.message}`}
          onPress={() => markAsRead(item)}
          style={[styles.card, !item.read_at && { borderColor: colors.blue, borderLeftWidth: 4 }]}
        >
          <Text style={styles.cardTitle}>{item.title}</Text>
          <Text style={styles.subtitle}>{item.message}</Text>
          <Text style={[styles.subtitle, { fontSize: 13, marginTop: 8 }]}>
            {new Date(item.created_at).toLocaleString()} · {item.read_at ? 'Read' : 'Unread'}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
