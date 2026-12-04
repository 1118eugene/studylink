import { Alert, Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import { API_BASE_URL } from '../config';
import { api, getApiToken } from '../services/api';

function reserveBrowserWindow(): Window | null {
  if (Platform.OS !== 'web') return null;
  const popup = window.open('about:blank', '_blank');
  if (popup) popup.opener = null;
  return popup;
}

export async function openTrackedResource(url: string, resourceId: number) {
  const popup = reserveBrowserWindow();
  if (Platform.OS === 'web' && !popup) {
    Alert.alert('Could not open resource', 'Allow pop-ups to open this resource.');
    return;
  }

  try {
    await api.viewResource(resourceId);
  } catch (error) {
    Alert.alert('Activity could not be recorded', error instanceof Error ? error.message : 'Please try again later.');
  }
  await openSecureResource(url, popup);
}

export async function openSecureResource(url: string, reservedWindow?: Window | null) {
  let popup = reservedWindow;
  try {
    const apiBase = API_BASE_URL ? new URL(API_BASE_URL) : undefined;
    const parsed = apiBase ? new URL(url, apiBase) : new URL(url);
    const uploadMatch = apiBase && parsed.origin === apiBase.origin
      ? /^\/(?:api\/)?uploads\/([A-Za-z0-9][A-Za-z0-9_.-]*)$/.exec(parsed.pathname)
      : null;

    if (uploadMatch) {
      const token = getApiToken();
      if (!token) throw new Error('Sign in to open this StudyLink upload.');
      const downloadUrl = `${API_BASE_URL}/api/uploads/${encodeURIComponent(uploadMatch[1])}`;
      const headers = { Authorization: `Bearer ${token}` };
      if (Platform.OS === 'web' && popup === undefined) popup = reserveBrowserWindow();
      if (Platform.OS === 'web' && !popup) throw new Error('Allow pop-ups to open this StudyLink upload.');

      try {
        if (Platform.OS === 'web') {
          const response = await fetch(downloadUrl, { headers });
          if (!response.ok) throw new Error('The uploaded StudyLink resource could not be opened.');
          const objectUrl = URL.createObjectURL(await response.blob());
          popup?.location.replace(objectUrl);
          window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
          return;
        }

        if (!FileSystem.cacheDirectory) throw new Error('A temporary download location is unavailable.');
        const localFile = await FileSystem.downloadAsync(
          downloadUrl,
          `${FileSystem.cacheDirectory}${uploadMatch[1]}`,
          { headers },
        );
        if (localFile.status !== 200) throw new Error('The uploaded StudyLink resource could not be downloaded.');
        if (!(await Sharing.isAvailableAsync())) throw new Error('File sharing is not available on this device.');
        await Sharing.shareAsync(localFile.uri, { dialogTitle: 'Open StudyLink resource' });
      } catch (error) {
        popup?.close();
        throw error;
      }
      return;
    }

    if (parsed.protocol !== 'https:') throw new Error('Only secure web links are supported.');
    if (Platform.OS === 'web') {
      if (popup === undefined) popup = reserveBrowserWindow();
      if (!popup) throw new Error('Allow pop-ups to open this resource.');
      popup.location.replace(parsed.toString());
    } else {
      await WebBrowser.openBrowserAsync(parsed.toString());
    }
  } catch (error) {
    popup?.close();
    Alert.alert('Could not open resource', error instanceof Error ? error.message : 'This resource does not contain a valid secure web link.');
  }
}
