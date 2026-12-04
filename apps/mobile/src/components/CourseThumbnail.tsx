import { useEffect, useState } from 'react';
import { Image } from 'react-native';
import { useMobileTheme } from '../theme';

const FALLBACK_COURSE_IMAGE = 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=900&q=80';

function isHttpImageUrl(value: string | null | undefined): value is string {
  return Boolean(value && /^https?:\/\/\S+$/i.test(value.trim()));
}

export function CourseThumbnail({ imageUrl }: { imageUrl?: string | null }) {
  const { colors, sizes } = useMobileTheme();
  const [failed, setFailed] = useState(false);
  const validImageUrl = isHttpImageUrl(imageUrl) ? imageUrl.trim() : '';
  const sourceUri = failed || !validImageUrl ? FALLBACK_COURSE_IMAGE : validImageUrl;

  useEffect(() => setFailed(false), [imageUrl]);

  return (
    <Image
      accessibilityIgnoresInvertColors
      accessible={false}
      source={{ uri: sourceUri }}
      resizeMode="cover"
      onError={() => {
        if (sourceUri !== FALLBACK_COURSE_IMAGE) setFailed(true);
      }}
      style={{
        width: sizes.courseThumbnailWidth,
        height: sizes.courseThumbnailHeight,
        borderRadius: sizes.courseThumbnailRadius,
        backgroundColor: colors.brandSoft,
      }}
    />
  );
}
