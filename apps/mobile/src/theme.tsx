import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { designTokens } from '@studylink/shared';

export type ThemeMode = 'system' | 'light' | 'dark';
export type Theme = 'light' | 'dark';

export const mobileSpacing = {
  card: 10,
  gap: 8,
  section: 12,
  page: 12,
} as const;

export const mobileSizes = {
  cardRadius: 12,
  headerMaxHeight: 96,
  headerTitle: 18,
  headerLineHeight: 24,
  sectionTitle: 15,
  sectionLineHeight: 20,
  body: 13,
  bodyLineHeight: 17,
  secondary: 12,
  secondaryLineHeight: 16,
  muted: 11,
  mutedLineHeight: 15,
  compactRow: 56,
  touchTarget: 44,
  compactCardWidth: 188,
  courseCardWidth: 280,
  courseThumbnailWidth: 120,
  courseThumbnailHeight: 80,
  courseThumbnailRadius: 4,
  overviewTileMinWidth: 96,
  mediaHeight: 96,
  maxFontSizeMultiplier: 1.3,
} as const;

function createColors(theme: Theme) {
  const dark = theme === 'dark';
  return {
    navy: dark ? designTokens.color.darkBrand : '#1C2F6B',
    blue: dark ? '#79B3FF' : '#3366FF',
    teal: dark ? '#65D5CE' : '#1B8A8F',
    header: dark ? '#102448' : '#1C2F6B',
    pill: dark ? '#2E73C9' : '#3366FF',
    pillText: '#FFFFFF',
    cardMuted: dark ? '#202C3E' : '#E8EDF8',
    ink: dark ? designTokens.color.darkTextPrimary : designTokens.color.textPrimary,
    secondary: dark ? designTokens.color.darkTextSecondary : designTokens.color.textSecondary,
    muted: dark ? designTokens.color.darkTextMuted : designTokens.color.textMuted,
    surface: dark ? designTokens.color.darkSurface : designTokens.color.surface,
    background: dark ? designTokens.color.darkSurfaceSunken : designTokens.color.surfaceSunken,
    border: dark ? designTokens.color.darkBorderSubtle : designTokens.color.borderSubtle,
    borderControl: dark ? designTokens.color.darkBorderStrong : designTokens.color.controlBorder,
    brandSoft: dark ? designTokens.color.darkBrandSoft : designTokens.color.brandSoft,
    buttonText: dark ? designTokens.color.darkSurfaceSunken : '#FFFFFF',
    danger: dark ? '#FF9B90' : designTokens.color.danger,
    success: dark ? '#81D4A2' : designTokens.color.success,
  };
}

function createStyles(colors: ReturnType<typeof createColors>) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: mobileSpacing.page, paddingBottom: designTokens.spacing.xxxl, width: '100%', maxWidth: 760, alignSelf: 'center' },
    dashboardSheet: {
      flex: 1,
      marginTop: -mobileSpacing.gap,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      backgroundColor: colors.surface,
    },
    dashboardHeader: {
      backgroundColor: colors.header,
      borderBottomLeftRadius: 24,
      borderBottomRightRadius: 24,
      paddingHorizontal: mobileSpacing.page,
      paddingTop: mobileSpacing.gap / 2,
      paddingBottom: mobileSpacing.gap,
      gap: mobileSpacing.gap / 2,
    },
    dashboardHeaderEyebrow: { color: '#C8D9F1', fontSize: mobileSizes.muted, fontWeight: '700', letterSpacing: 0.6 },
    dashboardHeaderTitle: { color: '#FFFFFF', fontSize: mobileSizes.headerTitle, lineHeight: mobileSizes.headerLineHeight, fontWeight: '800', flexShrink: 1 },
    dashboardHeaderSubtitle: { color: '#E1EBF7', fontSize: mobileSizes.body, lineHeight: mobileSizes.bodyLineHeight },
    dashboardPill: {
      backgroundColor: colors.pill,
      borderRadius: 999,
      minHeight: mobileSizes.touchTarget,
      minWidth: mobileSizes.touchTarget,
      paddingHorizontal: mobileSpacing.section,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dashboardCard: {
      backgroundColor: colors.cardMuted,
      borderRadius: mobileSizes.cardRadius,
      borderWidth: 1,
      borderColor: colors.border,
      padding: mobileSpacing.card,
    },
    compactCard: {
      backgroundColor: colors.cardMuted,
      borderRadius: mobileSizes.cardRadius,
      borderWidth: 1,
      borderColor: colors.border,
      padding: mobileSpacing.card,
    },
    dashboardSectionHeading: {
      minHeight: mobileSizes.touchTarget,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: mobileSpacing.gap,
      marginTop: mobileSpacing.section,
      marginBottom: mobileSpacing.gap,
    },
    dashboardSortButton: {
      minHeight: mobileSizes.touchTarget,
      paddingVertical: mobileSpacing.gap,
      paddingHorizontal: mobileSpacing.section,
      flexShrink: 0,
    },
    dashboardMetric: {
      flex: 1,
      minWidth: mobileSizes.overviewTileMinWidth,
      minHeight: mobileSizes.compactRow,
      flexDirection: 'row',
      alignItems: 'center',
      gap: mobileSpacing.gap,
      padding: mobileSpacing.card,
      backgroundColor: colors.cardMuted,
      borderRadius: mobileSizes.cardRadius,
      borderWidth: 1,
      borderColor: colors.border,
    },
    dashboardSeeAll: {
      minHeight: mobileSizes.touchTarget,
      justifyContent: 'center',
      alignSelf: 'flex-start',
      paddingHorizontal: mobileSpacing.gap,
    },
    title: { color: colors.ink, fontSize: mobileSizes.headerTitle, lineHeight: mobileSizes.headerLineHeight, fontWeight: '700' },
    subtitle: { color: colors.secondary, fontSize: mobileSizes.body, lineHeight: mobileSizes.bodyLineHeight },
    card: { backgroundColor: colors.cardMuted, borderRadius: mobileSizes.cardRadius, borderWidth: 1, borderColor: colors.border, padding: mobileSpacing.card, marginBottom: mobileSpacing.gap },
    cardTitle: { color: colors.ink, fontSize: mobileSizes.sectionTitle, lineHeight: mobileSizes.sectionLineHeight, fontWeight: '600', marginBottom: mobileSpacing.gap / 2 },
    label: { color: colors.secondary, fontSize: mobileSizes.muted, fontWeight: '600', letterSpacing: 0.4, marginBottom: mobileSpacing.gap / 2, textTransform: 'uppercase' },
    input: { backgroundColor: colors.surface, borderColor: colors.borderControl, borderWidth: 1, borderRadius: mobileSizes.cardRadius, paddingHorizontal: mobileSpacing.gap, paddingVertical: mobileSpacing.gap, color: colors.ink, fontSize: 16, marginBottom: mobileSpacing.gap, minHeight: mobileSizes.touchTarget },
    button: { backgroundColor: colors.pill, borderRadius: 999, paddingVertical: mobileSpacing.gap, paddingHorizontal: mobileSpacing.section, alignItems: 'center', minHeight: mobileSizes.touchTarget, justifyContent: 'center' },
    buttonText: { color: colors.buttonText, fontSize: mobileSizes.body, fontWeight: '700' },
    secondaryButton: { backgroundColor: colors.brandSoft, borderColor: colors.borderControl, borderWidth: 1, borderRadius: 999, paddingVertical: mobileSpacing.gap, paddingHorizontal: mobileSpacing.section, alignItems: 'center', minHeight: mobileSizes.touchTarget, justifyContent: 'center' },
    secondaryButtonText: { color: colors.navy, fontSize: mobileSizes.body, fontWeight: '700' },
  });
}

type MobileThemeContextValue = {
  theme: Theme;
  mode: ThemeMode;
  colors: ReturnType<typeof createColors>;
  styles: ReturnType<typeof createStyles>;
  spacing: typeof mobileSpacing;
  sizes: typeof mobileSizes;
  toggleTheme: () => void;
};

const MobileThemeContext = createContext<MobileThemeContextValue | null>(null);
const storageKey = 'studylink-theme';

async function readStoredMode(): Promise<ThemeMode> {
  if (Platform.OS === 'web') {
    const stored = window.localStorage.getItem(storageKey);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  }
  const stored = await SecureStore.getItemAsync(storageKey);
  return stored === 'light' || stored === 'dark' ? stored : 'system';
}

async function storeMode(mode: ThemeMode) {
  if (Platform.OS === 'web') {
    if (mode === 'system') window.localStorage.removeItem(storageKey);
    else window.localStorage.setItem(storageKey, mode);
    return;
  }
  if (mode === 'system') await SecureStore.deleteItemAsync(storageKey);
  else await SecureStore.setItemAsync(storageKey, mode);
}

export function MobileThemeProvider({ children }: { children: ReactNode }) {
  const systemTheme = useColorScheme();
  const [mode, setMode] = useState<ThemeMode>('system');
  const theme: Theme = mode === 'system' ? systemTheme ?? 'light' : mode;

  useEffect(() => {
    let active = true;
    readStoredMode()
      .then((storedMode) => {
        if (active) setMode(storedMode);
      })
      .catch((error: unknown) => {
        console.warn('StudyLink could not read the saved mobile theme preference.', error);
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleTheme = useCallback(() => {
    const nextMode: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setMode(nextMode);
    storeMode(nextMode).catch((error: unknown) => {
      console.warn('StudyLink could not save the mobile theme preference.', error);
    });
  }, [theme]);

  const value = useMemo(() => {
    const colors = createColors(theme);
    return { theme, mode, colors, styles: createStyles(colors), spacing: mobileSpacing, sizes: mobileSizes, toggleTheme };
  }, [theme, mode, toggleTheme]);

  return <MobileThemeContext.Provider value={value}>{children}</MobileThemeContext.Provider>;
}

export function useMobileTheme() {
  const value = useContext(MobileThemeContext);
  if (!value) throw new Error('useMobileTheme must be used within MobileThemeProvider.');
  return value;
}

export const colors = createColors('light');
export const styles = createStyles(colors);
