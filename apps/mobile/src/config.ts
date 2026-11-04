const configuredBaseUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

export const API_BASE_URL = (configuredBaseUrl || 'https://studylink-kappa.vercel.app').replace(/\/+$/, '');
