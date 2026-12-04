import { Pressable, ScrollView, Text } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { MainNavigation } from '../navigation/types';
import { useMobileTheme } from '../theme';
import { Card } from '../components/Card';

const destinations = [
  { route: 'CatalogCourses', title: 'Course catalog', description: 'Search courses, enroll, and open a course hub.' },
  { route: 'Academic', title: 'Schools and programmes', description: 'Browse schools, programmes, courses, and materials.' },
  { route: 'DiscoverClassmates', title: 'Discover classmates', description: 'Find learners by name, major, university, or shared course.' },
  { route: 'Tutor', title: 'StudyLink AI', description: 'Ask study questions and find course resources.' },
  { route: 'Notifications', title: 'Messages', description: 'Review updates and manage your inbox.' },
  { route: 'Library', title: 'Saved library', description: 'Open or remove your saved study resources.' },
  { route: 'Profile', title: 'Profile and settings', description: 'Edit your profile, privacy, appearance, and account data.' },
  { route: 'Contact', title: 'Contact student support', description: 'Send a request to the StudyLink academic support desk.' },
] as const;

export function MoreScreen() {
  const { styles } = useMobileTheme();
  const navigation = useNavigation<MainNavigation>();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>More</Text>
      <Text style={[styles.subtitle, { marginTop: 6, marginBottom: 20 }]}>
        Study tools, your library, and account settings.
      </Text>
      {destinations.map((destination) => (
        <Card
          key={destination.route}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${destination.title}. ${destination.description}`}
            onPress={() => navigation.navigate(destination.route)}
            style={{ minHeight: 44, justifyContent: 'center' }}
          >
            <Text style={styles.cardTitle}>{destination.title}</Text>
            <Text style={styles.subtitle}>{destination.description}</Text>
          </Pressable>
        </Card>
      ))}
      <Card>
        <Text style={styles.cardTitle}>About StudyLink</Text>
        <Text style={styles.subtitle}>
          StudyLink helps university students find study partners, organize group sessions, and build academic connections across campus.
        </Text>
      </Card>
    </ScrollView>
  );
}
