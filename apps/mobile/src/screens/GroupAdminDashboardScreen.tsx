import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Card } from '../components/Card';
import { EmptyState, ErrorState, LoadingState } from '../components/ScreenState';
import type { MainNavigation } from '../navigation/types';
import { api } from '../services/api';
import type { GroupAdminSummary, ManagedGroup } from '../types/api';
import { useMobileTheme } from '../theme';

const emptySummary: GroupAdminSummary = {
  totalGroups: 0,
  totalMembers: 0,
  activeMembers: 0,
  totalMessages: 0,
  upcomingSessions: 0,
};

export function GroupAdminDashboardScreen() {
  const { colors, styles } = useMobileTheme();
  const navigation = useNavigation<MainNavigation>();
  const [groups, setGroups] = useState<ManagedGroup[]>([]);
  const [summary, setSummary] = useState(emptySummary);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setError('');
      const result = await api.groupAdminDashboard();
      setGroups(result.groups);
      setSummary(result.summary);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load group administration data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function refresh() {
    setRefreshing(true);
    await load();
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
    >
      <Text accessibilityRole="header" style={styles.title}>Group admin dashboard</Text>
      <Text style={[styles.subtitle, { marginTop: 6, marginBottom: 12 }]}>
        Activity and upcoming work for study groups you own.
      </Text>
      {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={load} /> : (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[
              ['Groups', summary.totalGroups],
              ['Members', summary.totalMembers],
              ['Active this week', summary.activeMembers],
              ['Messages', summary.totalMessages],
              ['Upcoming sessions', summary.upcomingSessions],
            ].map(([label, value]) => (
              <View key={String(label)} style={[styles.dashboardMetric, { backgroundColor: colors.cardMuted, padding: 10, borderRadius: 12 }]}>
                <Text style={{ color: colors.muted, fontSize: 11 }}>{label}</Text>
                <Text style={{ color: colors.ink, fontWeight: '800', fontSize: 18 }}>{value}</Text>
              </View>
            ))}
          </View>
          {groups.length === 0 ? <EmptyState message="You do not own any study groups yet." /> : groups.map((group) => (
            <Card key={group.id}>
              <Text style={styles.cardTitle}>{group.name}</Text>
              <Text style={[styles.subtitle, { marginTop: 4 }]}>{group.courseCode || 'Study group'}</Text>
              <Text style={[styles.subtitle, { marginTop: 8 }]}>
                {group.memberCount} members · {group.activeMembers} active this week
              </Text>
              <Text style={[styles.subtitle, { marginTop: 4 }]}>
                {group.messageCount} messages · {group.upcomingSessions} upcoming sessions
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                <Pressable style={styles.secondaryButton} onPress={() => navigation.navigate('GroupDetail', { id: group.id })}>
                  <Text style={styles.secondaryButtonText}>Manage group</Text>
                </Pressable>
                <Pressable style={styles.secondaryButton} onPress={() => navigation.navigate('GroupChat', { groupId: group.id, groupName: group.name })}>
                  <Text style={styles.secondaryButtonText}>Open chat</Text>
                </Pressable>
              </View>
            </Card>
          ))}
        </>
      )}
    </ScrollView>
  );
}
