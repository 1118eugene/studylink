import { ActivityIndicator, View } from 'react-native';
import { Card } from './Card';
import { useMobileTheme } from '../theme';

export function LoadingState() {
  const { sizes } = useMobileTheme();
  return <View accessibilityLabel="Loading content" accessibilityRole="progressbar" style={{ minHeight: sizes.touchTarget, justifyContent: 'center', alignItems: 'flex-start' }}>
    <ActivityIndicator size="small" />
  </View>;
}

export function EmptyState({ message }: { message: string }) {
  return <Card.Empty message={message} />;
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <Card.Error message={message} onRetry={onRetry} />;
}
