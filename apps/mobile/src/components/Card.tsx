import { useEffect, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { designTokens } from '@studylink/shared';
import { useMobileTheme } from '../theme';

type CardProps = {
  children: ReactNode;
  variant?: 'elevated' | 'outlined' | 'filled' | 'feature';
  selected?: boolean;
  disabled?: boolean;
  onPress?: PressableProps['onPress'];
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

function Card({ children, variant = 'elevated', selected = false, disabled = false, onPress, accessibilityLabel, style }: CardProps) {
  const { theme, colors, sizes, spacing } = useMobileTheme();
  const dark = theme === 'dark';
  const surface = colors.surface;
  const border = colors.border;
  const shadow = dark ? undefined : variant === 'elevated' || variant === 'feature' ? {
    shadowColor: '#101828',
    shadowOpacity: variant === 'feature' ? 0.1 : 0.06,
    shadowRadius: variant === 'feature' ? 8 : 3,
    shadowOffset: { width: 0, height: variant === 'feature' ? 4 : 1 },
    elevation: variant === 'feature' ? 3 : 1,
  } : undefined;
  const cardStyle = [
    styles.card,
    {
      backgroundColor: variant === 'filled' ? colors.background : surface,
      borderColor: selected ? colors.navy : border,
      borderRadius: sizes.cardRadius,
      padding: spacing.card,
      marginBottom: spacing.gap,
      minHeight: onPress ? sizes.touchTarget : undefined,
    },
    variant === 'feature' && styles.feature,
    selected && styles.selected,
    disabled && styles.disabled,
    shadow,
    style,
  ];
  if (!onPress) return <View style={cardStyle}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [cardStyle, pressed && !disabled && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

function Header({ overline, title, subtitle, trailing }: { overline?: ReactNode; title: ReactNode; subtitle?: ReactNode; trailing?: ReactNode }) {
  const { theme, colors, sizes, spacing } = useMobileTheme();
  const dark = theme === 'dark';
  return <View style={[styles.header, { gap: spacing.gap, marginBottom: spacing.section }]}>
    {overline ? <Text style={[styles.label, { color: colors.secondary, fontSize: sizes.muted, marginBottom: spacing.gap / 2 }]}>{overline}</Text> : null}
    <View style={[styles.headerRow, { gap: spacing.gap }]}><View style={[styles.headerCopy, { gap: spacing.gap / 2 }]}><Text accessibilityRole="header" style={[styles.title, { color: colors.ink, fontSize: sizes.sectionTitle, lineHeight: sizes.sectionLineHeight }]}>{title}</Text>{subtitle ? <Text style={[styles.meta, { color: colors.secondary, fontSize: sizes.secondary, lineHeight: sizes.secondaryLineHeight }]}>{subtitle}</Text> : null}</View>{trailing}</View>
  </View>;
}

function Title({ children }: { children: ReactNode }) {
  const { colors, sizes } = useMobileTheme();
  return <Text accessibilityRole="header" style={[styles.title, { color: colors.ink, fontSize: sizes.sectionTitle, lineHeight: sizes.sectionLineHeight }]}>{children}</Text>;
}

function Body({ children, style }: { children: ReactNode; style?: object }) {
  const { spacing } = useMobileTheme();
  return <View style={[styles.body, { gap: spacing.section }, style]}>{children}</View>;
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  const { colors, sizes, spacing } = useMobileTheme();
  return <View style={[styles.section, { gap: spacing.gap }]}><Text style={[styles.label, { color: colors.secondary, fontSize: sizes.muted }]}>{label}</Text><View style={[styles.sectionContent, { gap: spacing.gap }]}>{children}</View></View>;
}

function Meta({ children }: { children: ReactNode }) {
  const { colors, sizes } = useMobileTheme();
  return <Text style={[styles.meta, { color: colors.secondary, fontSize: sizes.secondary, lineHeight: sizes.secondaryLineHeight }]}>{children}</Text>;
}

function Chips({ children, label = 'Details' }: { children: ReactNode; label?: string }) {
  const { spacing } = useMobileTheme();
  return <View accessibilityLabel={label} style={[styles.chips, { gap: spacing.gap }]}>{children}</View>;
}

function Footer({ children }: { children: ReactNode }) {
  const { spacing } = useMobileTheme();
  return <View style={[styles.footer, { gap: spacing.gap, marginTop: spacing.gap }]}>{children}</View>;
}

function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'brand' | 'success' | 'warning' | 'danger' }) {
  const { theme, colors, sizes, spacing } = useMobileTheme();
  const dark = theme === 'dark';
  const tones = {
    neutral: { background: colors.surface, border: colors.borderControl, text: colors.secondary },
    brand: { background: colors.brandSoft, border: colors.navy, text: colors.navy },
    success: { background: dark ? '#173B2A' : '#E7F4EC', border: colors.success, text: colors.success },
    warning: { background: dark ? '#4B3713' : '#FFF3D6', border: dark ? '#FFD27C' : '#7A4B00', text: dark ? '#FFD27C' : '#7A4B00' },
    danger: { background: dark ? '#4D2424' : '#FDECEA', border: colors.danger, text: colors.danger },
  }[tone];
  return <View style={[styles.badge, { backgroundColor: tones.background, borderColor: tones.border, paddingHorizontal: spacing.gap, paddingVertical: spacing.gap / 2 }]}><Text style={[styles.badgeText, { color: tones.text, fontSize: sizes.muted }]}>{children}</Text></View>;
}

function Media({ src, alt = '', placeholder }: { src?: string | ImageSourcePropType | null; alt?: string; placeholder?: ReactNode }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const { colors, sizes } = useMobileTheme();
  if (!src || failed) return <View accessibilityLabel={alt || 'Image unavailable'} style={[styles.mediaFallback, { backgroundColor: colors.brandSoft, height: sizes.mediaHeight }]}><Text style={[styles.mediaFallbackText, { color: colors.navy }]}>{placeholder || '✦'}</Text></View>;
  const source = typeof src === 'string' ? { uri: src } : src;
  return <Image source={source} accessibilityLabel={alt} style={[styles.media, { height: sizes.mediaHeight }]} resizeMode="cover" onError={() => setFailed(true)} />;
}

function Skeleton({ media = false, lines = 2 }: { media?: boolean; lines?: number }) {
  const { colors, sizes, spacing } = useMobileTheme();
  const skeletonColor = colors.border;
  return <View accessibilityRole="progressbar" accessibilityLabel="Loading" style={[styles.skeletonCard, { backgroundColor: colors.surface, borderColor: colors.border, padding: spacing.card, gap: spacing.gap }]}>{media ? <View style={[styles.skeleton, styles.skeletonMedia, { backgroundColor: skeletonColor, height: sizes.mediaHeight }]} /> : null}<View style={[styles.skeleton, styles.skeletonTitle, { backgroundColor: skeletonColor }]} />{Array.from({ length: Math.max(1, lines) }, (_, index) => <View key={index} style={[styles.skeleton, styles.skeletonLine, index === lines - 1 && styles.skeletonShort, { backgroundColor: skeletonColor }]} />)}</View>;
}

function Empty({ message, action }: { icon?: ReactNode; message: string; action?: ReactNode }) {
  const { colors, spacing, sizes } = useMobileTheme();
  return <View style={{ minHeight: sizes.touchTarget, justifyContent: 'center', paddingVertical: spacing.gap }}>
    <Text style={[styles.meta, { color: colors.secondary, fontSize: sizes.secondary, lineHeight: sizes.secondaryLineHeight }]}>{message}</Text>
    {action}
  </View>;
}

function Error({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { colors, spacing, sizes } = useMobileTheme();
  return <View accessibilityRole="alert" style={{ minHeight: sizes.touchTarget, justifyContent: 'center', gap: spacing.gap, paddingVertical: spacing.gap }}>
    <Text style={[styles.meta, { color: colors.danger, fontSize: sizes.secondary, lineHeight: sizes.secondaryLineHeight }]}>{message}</Text>
    {onRetry ? <Pressable accessibilityRole="button" onPress={onRetry} style={[styles.retry, { minHeight: sizes.touchTarget, paddingHorizontal: spacing.gap }]}><Text style={[styles.retryText, { color: colors.navy, fontSize: sizes.body }]}>{'Retry'}</Text></Pressable> : null}
  </View>;
}

function Expandable({ children, lines = 3, label = 'Show more' }: { children: string; lines?: number; label?: string }) {
  const [expanded, setExpanded] = useState(false);
  const { colors, sizes } = useMobileTheme();
  return <View><Text numberOfLines={expanded ? undefined : lines} style={[styles.sectionText, { color: colors.ink, fontSize: sizes.body, lineHeight: sizes.bodyLineHeight }]}>{children}</Text><Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded((value) => !value)} style={styles.expandButton}><Text style={[styles.retryText, { color: colors.navy, fontSize: sizes.body }]}>{expanded ? 'Show less' : label}</Text></Pressable></View>;
}

const styles = StyleSheet.create({
  card: { width: '100%', borderWidth: 1 },
  feature: { borderLeftWidth: 4 },
  selected: { borderWidth: 2 },
  disabled: { opacity: 0.6 },
  pressed: { transform: [{ scale: 0.99 }], opacity: 0.92 },
  header: { gap: 8, marginBottom: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: designTokens.spacing.md },
  headerCopy: { flex: 1, gap: designTokens.spacing.xs },
  title: { color: '#0F172A', fontSize: 15, lineHeight: 19, fontWeight: '600' },
  body: { gap: designTokens.spacing.md },
  section: { gap: designTokens.spacing.xs },
  sectionContent: { gap: designTokens.spacing.xs },
  label: { color: '#475569', fontSize: designTokens.typography.overline, fontWeight: '600', letterSpacing: 0.4, textTransform: 'uppercase' },
  sectionText: { color: '#0F172A', fontSize: 13, lineHeight: 17, fontWeight: '400' },
  meta: { color: '#475569', fontSize: 12, lineHeight: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: designTokens.spacing.sm },
  footer: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: designTokens.spacing.sm, marginTop: designTokens.spacing.md },
  badge: { borderWidth: 1, borderRadius: designTokens.radius.full, paddingHorizontal: designTokens.spacing.sm, paddingVertical: designTokens.spacing.xxs, alignSelf: 'flex-start' },
  badge_neutral: { backgroundColor: '#FFFFFF', borderColor: '#475569' },
  badge_brand: { backgroundColor: '#E7F0F8', borderColor: '#123C69' },
  badge_success: { backgroundColor: '#E7F4EC', borderColor: '#17643A' },
  badge_warning: { backgroundColor: '#FFF3D6', borderColor: '#7A4B00' },
  badge_danger: { backgroundColor: '#FDECEA', borderColor: '#B42318' },
  badgeText: { fontSize: designTokens.typography.meta, fontWeight: '600' },
  badgeText_neutral: { color: '#475569' },
  badgeText_brand: { color: '#123C69' },
  badgeText_success: { color: '#17643A' },
  badgeText_warning: { color: '#7A4B00' },
  badgeText_danger: { color: '#B42318' },
  media: { width: '100%', height: 96, borderRadius: designTokens.radius.sm, marginBottom: designTokens.spacing.sm },
  mediaFallback: { width: '100%', height: 96, borderRadius: designTokens.radius.sm, marginBottom: designTokens.spacing.sm, backgroundColor: '#E7F0F8', alignItems: 'center', justifyContent: 'center' },
  mediaFallbackText: { color: '#123C69', fontSize: 24 },
  skeletonCard: { gap: 8, borderRadius: 12, padding: 10, backgroundColor: '#FFFFFF', borderColor: '#475569', borderWidth: 1, marginBottom: 8 },
  skeleton: { backgroundColor: '#D8DEE7', borderRadius: designTokens.radius.xs },
  skeletonMedia: { height: 96 },
  skeletonTitle: { width: '58%', height: 20 },
  skeletonLine: { width: '100%', height: 12 },
  skeletonShort: { width: '72%' },
  state: { alignItems: 'center', justifyContent: 'center', gap: designTokens.spacing.sm },
  stateIcon: { color: '#123C69', fontSize: 24 },
  error: { borderColor: '#B42318', backgroundColor: '#FDECEA' },
  retry: { minHeight: 44, justifyContent: 'center', paddingHorizontal: designTokens.spacing.md },
  retryText: { color: '#123C69', fontSize: 14, fontWeight: '600' },
  expandButton: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
});

export const CardPrimitive = Object.assign(Card, { Header, Title, Body, Section, Meta, Chips, Footer, Badge, Media, Skeleton, Empty, Error, Expandable });
export { CardPrimitive as Card };
