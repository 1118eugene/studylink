import { Platform } from 'react-native';

const configuredBaseUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

const localDevelopmentBaseUrl = Platform.OS === 'android'
  ? 'http://10.0.2.2:4000'
  : Platform.OS === 'web' && typeof window !== 'undefined'
    ? `http://${window.location.hostname || 'localhost'}:4000`
    : 'http://localhost:4000';

export const API_BASE_URL = configuredBaseUrl?.replace(/\/+$/, '')
  || (__DEV__ ? localDevelopmentBaseUrl : '');
