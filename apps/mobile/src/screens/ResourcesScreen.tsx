import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { api } from '../services/api';
import type { Resource } from '../types/api';
import type { MainNavigation } from '../navigation/types';
import { EmptyState, ErrorState, LoadingState } from '../components/ScreenState';
import { useMobileTheme } from '../theme';
import { platformAlert as Alert } from '../utils/dialogs';
import { openTrackedResource } from '../utils/externalLinks';
import { ReportContentButton } from '../components/ReportContentButton';
import { required, lengthError } from '../utils/validation';

export function ResourcesScreen() {
  const { colors, styles } = useMobileTheme();
  const navigation = useNavigation<MainNavigation>();
  const [resources, setResources] = useState<Resource[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [savedIds, setSavedIds] = useState<number[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState('Note');
  const [newUrl, setNewUrl] = useState('');
  const [newFile, setNewFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newSourceNote, setNewSourceNote] = useState('');
  const load = useCallback(async () => { try { setError(''); setResources((await api.resources()).resources); } catch (err) { setError(err instanceof Error ? err.message : 'Unable to load resources.'); } finally { setLoading(false); } }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const filtered = resources.filter((item) => `${item.title} ${item.description} ${item.type}`.toLowerCase().includes(query.toLowerCase()));
  async function save(id: number) { if (savedIds.includes(id)) return; try { await api.saveResource(id); setSavedIds((current) => [...current, id]); Alert.alert('Saved to library', 'You can find this resource in your profile library.'); } catch (err) { Alert.alert('Could not save resource', err instanceof Error ? err.message : 'Please try again.'); } }
  async function createResource() {
    const validation = required(newTitle, 'Title')
      || lengthError(newTitle, 'Title', 2, 160)
      || required(newType, 'Resource type')
      || (!newFile ? required(newUrl, 'URL or file') : '')
      || required(newCourseCode, 'Course code')
      || required(newSourceNote, 'Source note');
    if (validation) return Alert.alert('Check your details', validation);
    setSaving(true);
    try {
      if (newFile) {
        if (newFile.size && newFile.size > 5 * 1024 * 1024) {
          throw new Error('Choose a file no larger than 5 MB.');
        }
        const data = await FileSystem.readAsStringAsync(newFile.uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        await api.uploadResourceFile({
          filename: newFile.name,
          data,
          title: newTitle.trim(),
          resourceType: newType.trim(),
          courseCode: newCourseCode.trim().toUpperCase(),
          sourceNote: newSourceNote.trim(),
        });
      } else {
        let parsedUrl: URL;
        try { parsedUrl = new URL(newUrl.trim()); }
        catch { throw new Error('Enter a valid HTTPS URL.'); }
        if (parsedUrl.protocol !== 'https:') {
          throw new Error('Resource links must use HTTPS.');
        }
        await api.createResource({
          title: newTitle.trim(),
          resourceType: newType.trim(),
          url: parsedUrl.toString(),
          courseCode: newCourseCode.trim().toUpperCase(),
          sourceNote: newSourceNote.trim(),
        });
      }
      setNewTitle('');
      setNewType('Note');
      setNewUrl('');
      setNewFile(null);
      setNewCourseCode('');
      setNewSourceNote('');
      setShowForm(false);
      await load();
      Alert.alert('Resource shared', 'Your link is now available in StudyLink.');
    } catch (createError) {
      Alert.alert('Could not share resource', createError instanceof Error ? createError.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  }
  async function refresh() { setRefreshing(true); await load(); setRefreshing(false); }
  return <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}><Text style={styles.title}>Resources</Text><Text style={[styles.subtitle, { marginTop: 6 }]}>Search, save, and share study materials.</Text><TextInput style={[styles.input, { marginTop: 18 }]} placeholder="Search resources" placeholderTextColor={colors.muted} value={query} onChangeText={setQuery} returnKeyType="search" /><Pressable style={[styles.secondaryButton, { marginBottom: 16 }]} onPress={() => setShowForm((value) => !value)}><Text style={styles.secondaryButtonText}>{showForm ? 'Close share form' : 'Share a resource'}</Text></Pressable>{showForm ? <View style={styles.card}><Text style={styles.cardTitle}>Share a resource</Text><Text style={styles.label}>Title</Text><TextInput style={styles.input} value={newTitle} onChangeText={setNewTitle} placeholder="Resource title" placeholderTextColor={colors.muted} /><Text style={styles.label}>Type (uploads: Note, PDF, Podcast, MCQ, Past Paper)</Text><TextInput style={styles.input} value={newType} onChangeText={setNewType} placeholder="Note, PDF, Podcast..." placeholderTextColor={colors.muted} /><Text style={styles.label}>  HTTPS URL (optional if uploading a file)</Text><TextInput style={styles.input} value={newUrl} onChangeText={setNewUrl} autoCapitalize="none" keyboardType="url" placeholder="https://..." placeholderTextColor={colors.muted} /><Pressable style={[styles.secondaryButton, { marginBottom: 12 }]} onPress={async () => { try { const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'text/plain', 'text/markdown', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'image/png', 'image/jpeg', 'image/webp'], copyToCacheDirectory: true }); if (!result.canceled) { const file = result.assets[0]; if (file.size && file.size > 5 * 1024 * 1024) { Alert.alert('File too large', 'Choose a file no larger than 5 MB.'); } else { setNewFile(file); setNewUrl(''); } } } catch (pickerError) { Alert.alert('Could not open files', pickerError instanceof Error ? pickerError.message : 'Please try again.'); } }}><Text style={styles.secondaryButtonText}>{newFile ? `Selected: ${newFile.name}` : 'Choose a file (max 5 MB)'}</Text></Pressable>{newFile ? <Pressable style={{ minHeight: 44, justifyContent: 'center' }} onPress={() => setNewFile(null)}><Text style={{ color: colors.danger, fontWeight: '700' }}>Remove selected file</Text></Pressable> : null}<Text style={styles.label}>Course code</Text><TextInput style={styles.input} value={newCourseCode} onChangeText={setNewCourseCode} autoCapitalize="characters" placeholder="e.g. APT3065" placeholderTextColor={colors.muted} /><Text style={styles.label}>Source note</Text><TextInput style={styles.input} value={newSourceNote} onChangeText={setNewSourceNote} multiline placeholder="Where this material comes from" placeholderTextColor={colors.muted} /><Pressable style={[styles.button, saving && { opacity: 0.6 }]} onPress={createResource} disabled={saving}><Text style={styles.buttonText}>{saving ? 'Sharing...' : 'Share resource'}</Text></Pressable></View> : null}{loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={load} /> : filtered.length === 0 ? <EmptyState message="No matching resources found." /> : filtered.map((resource) => { const saved = savedIds.includes(resource.id); return <View style={styles.card} key={resource.id}><Pressable onPress={() => navigation.navigate('ResourceDetail', { id: resource.id })} style={{ minHeight: 44 }}><Text style={styles.cardTitle}>{resource.title}</Text><Text style={styles.subtitle}>{resource.type} · {resource.description || 'Study material'}</Text></Pressable><Pressable style={[styles.secondaryButton, { marginTop: 12, opacity: saved ? 0.65 : 1 }]} onPress={() => save(resource.id)} disabled={saved}><Text style={styles.secondaryButtonText}>{saved ? 'Saved' : 'Save resource'}</Text></Pressable><Pressable onPress={() => openTrackedResource(resource.url, resource.id)} style={{ paddingTop: 12, minHeight: 44, justifyContent: 'center' }}><Text style={{ color: colors.blue, fontWeight: '700' }}>Open resource</Text></Pressable></View>; })}</ScrollView>;
}

export function ResourceDetailScreen({ route }: { route: { params: { id: number } } }) {
  const { colors, styles } = useMobileTheme();
  const [resource, setResource] = useState<Resource>();
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const load = useCallback(async () => { try { setResource((await api.resource(route.params.id)).resource); } catch (err) { setError(err instanceof Error ? err.message : 'Unable to load this resource.'); } }, [route.params.id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  if (error) return <ScrollView style={styles.screen} contentContainerStyle={styles.content}><ErrorState message={error} onRetry={load} /></ScrollView>;
  if (!resource) return <ScrollView style={styles.screen} contentContainerStyle={styles.content}><LoadingState /></ScrollView>;
  return <ScrollView style={styles.screen} contentContainerStyle={styles.content}><Text style={styles.title}>{resource.title}</Text><Text style={[styles.subtitle, { marginVertical: 12 }]}>{resource.description || 'StudyLink resource'}</Text><View style={styles.card}><Text style={styles.cardTitle}>Resource information</Text><Text style={styles.subtitle}>Type: {resource.type || 'Not specified'}</Text>{resource.courseCode && <Text style={[styles.subtitle, { marginTop: 7 }]}>Course: {resource.courseCode}</Text>}{resource.audience && <Text style={[styles.subtitle, { marginTop: 7 }]}>Audience: {resource.audience}</Text>}{resource.usageNotes && <Text style={[styles.subtitle, { marginTop: 7 }]}>How to use it: {resource.usageNotes}</Text>}{resource.sourceNote && <Text style={[styles.subtitle, { marginTop: 7 }]}>Source and attribution: {resource.sourceNote}</Text>}<Text style={[styles.subtitle, { marginTop: 7 }]}>Saved/accessed by {resource.downloads} students</Text></View><Pressable style={styles.button} onPress={() => openTrackedResource(resource.url, resource.id)}><Text style={styles.buttonText}>Open resource</Text></Pressable><Pressable style={[styles.secondaryButton, { marginTop: 12, opacity: saved ? 0.65 : 1 }]} disabled={saved} onPress={async () => { try { await api.saveResource(resource.id); setSaved(true); Alert.alert('Saved to library', 'This resource is now in your library.'); } catch (err) { Alert.alert('Could not save resource', err instanceof Error ? err.message : 'Please try again.'); } }}><Text style={styles.secondaryButtonText}>{saved ? 'Saved to library' : 'Save to library'}</Text></Pressable><ReportContentButton contentType="resource" contentId={resource.id} /></ScrollView>;
}
