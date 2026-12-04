import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { MainNavigation } from '../navigation/types';
import { api } from '../services/api';
import type { Resource } from '../types/api';
import { confirmAction, platformAlert as Alert } from '../utils/dialogs';
import { openTrackedResource } from '../utils/externalLinks';
import { EmptyState, ErrorState, LoadingState } from '../components/ScreenState';
import { useMobileTheme } from '../theme';

export function LibraryScreen() {
  const { colors, styles } = useMobileTheme();
  const navigation = useNavigation<MainNavigation>();
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [removingId, setRemovingId] = useState<number>();

  const load = useCallback(async () => {
    try {
      setError('');
      setResources((await api.library()).resources);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load your library.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function remove(resource: Resource) {
    const confirmed = await confirmAction('Remove saved resource?', `Remove ${resource.title} from your library?`);
    if (!confirmed) return;
    setRemovingId(resource.id);
    try {
      await api.removeLibraryResource(resource.id);
      setResources((current) => current.filter((item) => item.id !== resource.id));
    } catch (removeError) {
      Alert.alert('Could not remove resource', removeError instanceof Error ? removeError.message : 'Please try again.');
    } finally {
      setRemovingId(undefined);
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
      <Text style={styles.title}>Saved library</Text>
      <Text style={[styles.subtitle, { marginTop: 6, marginBottom: 18 }]}>
        Resources you have saved to your StudyLink account.
      </Text>
      {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={load} /> : resources.length === 0 ? (
        <View>
          <EmptyState message="Your saved resources will appear here." />
          <Pressable style={styles.secondaryButton} onPress={() => navigation.navigate('Tabs', { screen: 'Learn' })}>
            <Text style={styles.secondaryButtonText}>Browse resources</Text>
          </Pressable>
        </View>
      ) : resources.map((resource) => (
        <View style={styles.card} key={resource.id}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open ${resource.title}`}
            onPress={() => navigation.navigate('ResourceDetail', { id: resource.id })}
            style={{ minHeight: 44 }}
          >
            <Text style={styles.cardTitle}>{resource.title}</Text>
            <Text style={styles.subtitle}>{resource.type} · {resource.courseCode || resource.audience || 'Study material'}</Text>
            {resource.description ? <Text style={[styles.subtitle, { marginTop: 6 }]}>{resource.description}</Text> : null}
          </Pressable>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            <Pressable
              accessibilityRole="button"
              onPress={() => openTrackedResource(resource.url, resource.id)}
              style={[styles.secondaryButton, { flexGrow: 1 }]}
            >
              <Text style={styles.secondaryButtonText}>Open resource</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => remove(resource)}
              disabled={removingId === resource.id}
              style={[styles.secondaryButton, { borderColor: colors.danger, flexGrow: 1, opacity: removingId === resource.id ? 0.6 : 1 }]}
            >
              <Text style={{ color: colors.danger, fontWeight: '700' }}>
                {removingId === resource.id ? 'Removing...' : 'Remove'}
              </Text>
            </Pressable>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
