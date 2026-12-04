import 'react-native-gesture-handler';
import { ActivityIndicator, Text, TextInput, View } from 'react-native';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { AuthScreen } from './src/screens/AuthScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { GroupsScreen, GroupDetailScreen } from './src/screens/GroupsScreen';
import { SessionsScreen, SessionDetailScreen } from './src/screens/SessionsScreen';
import { ResourcesScreen, ResourceDetailScreen } from './src/screens/ResourcesScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { AcademicScreen, AcademicCourseDetailScreen } from './src/screens/AcademicScreen';
import { StudyAssistantScreen } from './src/screens/StudyAssistantScreen';
import { MoreScreen } from './src/screens/MoreScreen';
import { CoursesScreen, CatalogCourseDetailScreen } from './src/screens/CoursesScreen';
import { LibraryScreen } from './src/screens/LibraryScreen';
import { NotificationsScreen } from './src/screens/NotificationsScreen';
import { ContactScreen } from './src/screens/ContactScreen';
import { AdminConsoleScreen } from './src/screens/AdminConsoleScreen';
import { DiscoverClassmatesScreen } from './src/screens/DiscoverClassmatesScreen';
import { DirectMessagesScreen, GroupChatScreen } from './src/screens/StudentMessagesScreen';
import { GroupAdminDashboardScreen } from './src/screens/GroupAdminDashboardScreen';
import { MobileThemeProvider, mobileSizes, useMobileTheme } from './src/theme';
import type { MainStackParamList, MainTabParamList } from './src/navigation/types';

Object.assign(Text, { defaultProps: { maxFontSizeMultiplier: mobileSizes.maxFontSizeMultiplier } });
Object.assign(TextInput, { defaultProps: { maxFontSizeMultiplier: mobileSizes.maxFontSizeMultiplier } });

const Stack = createNativeStackNavigator<MainStackParamList>();
const Tabs = createBottomTabNavigator<MainTabParamList>();

function MainTabs() {
  const { colors } = useMobileTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  return <SafeAreaView edges={['left', 'right']} style={{ flex: 1, backgroundColor: colors.background }}>
    <Tabs.Navigator initialRouteName={user?.role === 'admin' ? 'Admin' : 'Home'} screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: colors.navy,
      tabBarInactiveTintColor: colors.muted,
      tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginBottom: 2 },
      tabBarItemStyle: { minHeight: 52, minWidth: 48, paddingHorizontal: 2 },
      tabBarStyle: {
        height: 68 + insets.bottom,
        paddingBottom: Math.max(insets.bottom, 4),
        paddingTop: 6,
        backgroundColor: colors.surface,
        borderTopColor: colors.border,
      },
    }}>
      <Tabs.Screen name="Home" component={HomeScreen} options={{ title: 'Home', tabBarIcon: ({ color }) => <Text accessible={false} style={{ color, fontSize: 21, lineHeight: 25 }}>⌂</Text> }} />
      <Tabs.Screen name="Groups" component={GroupsScreen} options={{ tabBarIcon: ({ color }) => <Text accessible={false} style={{ color, fontSize: 20, lineHeight: 25 }}>♧</Text> }} />
      <Tabs.Screen name="Sessions" component={SessionsScreen} options={{ tabBarIcon: ({ color }) => <Text accessible={false} style={{ color, fontSize: 20, lineHeight: 25 }}>▦</Text> }} />
      {user?.role === 'admin' || user?.role === 'moderator'
        ? <Tabs.Screen name="Admin" component={AdminConsoleScreen} options={{ title: user?.role === 'moderator' ? 'Review' : 'Admin', tabBarIcon: ({ color }) => <Text accessible={false} style={{ color, fontSize: 20, lineHeight: 25 }}>▤</Text> }} />
        : <Tabs.Screen name="Learn" component={ResourcesScreen} options={{ title: 'Learn', tabBarIcon: ({ color }) => <Text accessible={false} style={{ color, fontSize: 20, lineHeight: 25 }}>▤</Text> }} />}
    </Tabs.Navigator>
  </SafeAreaView>;
}

function AuthRoute() {
  const { colors } = useMobileTheme();
  return <SafeAreaView edges={['left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
    <AuthScreen />
  </SafeAreaView>;
}

function AppContent() {
  const { user, loading } = useAuth();
  const { colors, theme } = useMobileTheme();
  const baseNavigationTheme = theme === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...baseNavigationTheme,
    colors: {
      ...baseNavigationTheme.colors,
      primary: colors.navy,
      background: colors.background,
      card: colors.surface,
      text: colors.ink,
      border: colors.border,
    },
  };
  if (loading) return <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}><ActivityIndicator size="large" color={colors.navy} /><Text style={{ color: colors.muted, marginTop: 12 }}>Loading StudyLink...</Text></SafeAreaView>;
  if (!user) return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
    <NavigationContainer theme={navigationTheme}><Stack.Navigator screenOptions={{
      headerShown: false,
      statusBarBackgroundColor: colors.background,
      headerStyle: { backgroundColor: colors.surface },
      headerTintColor: colors.navy,
      headerTitleStyle: { color: colors.ink },
      contentStyle: { backgroundColor: colors.background },
    }}>
      <Stack.Screen name="Auth" component={AuthRoute} />
      <Stack.Screen name="Contact" component={ContactScreen} options={{ headerShown: true, title: 'Contact StudyLink' }} />
    </Stack.Navigator></NavigationContainer>
  </SafeAreaView>;
  return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
    <NavigationContainer theme={navigationTheme}><Stack.Navigator screenOptions={{
      statusBarBackgroundColor: colors.background,
      headerStyle: { backgroundColor: colors.surface },
      headerTintColor: colors.navy,
      headerTitleStyle: { color: colors.ink },
      contentStyle: { backgroundColor: colors.background },
    }}>
    <Stack.Screen name="Tabs" component={MainTabs} options={{ headerShown: false }} />
    <Stack.Screen name="More" component={MoreScreen} options={{ title: 'More' }} />
    <Stack.Screen name="CatalogCourses" component={CoursesScreen} options={{ title: 'Courses' }} />
    <Stack.Screen name="CatalogCourseDetail" component={CatalogCourseDetailScreen} options={{ title: 'Course hub' }} />
    <Stack.Screen name="Academic" component={AcademicScreen} options={{ title: 'Academic hub' }} />
    <Stack.Screen name="DiscoverClassmates" component={DiscoverClassmatesScreen} options={{ title: 'Discover classmates' }} />
    <Stack.Screen name="DirectMessages" component={DirectMessagesScreen} options={{ title: 'Direct messages' }} />
    <Stack.Screen name="GroupChat" component={GroupChatScreen} options={{ title: 'Group chat' }} />
    <Stack.Screen name="GroupAdminDashboard" component={GroupAdminDashboardScreen} options={{ title: 'Group administration' }} />
    <Stack.Screen name="Tutor" component={StudyAssistantScreen} options={{ title: 'StudyLink AI' }} />
    <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: 'Messages' }} />
    <Stack.Screen name="Library" component={LibraryScreen} options={{ title: 'Saved library' }} />
    <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
    <Stack.Screen name="GroupDetail" component={GroupDetailScreen} options={{ title: 'Study group' }} />
    <Stack.Screen name="SessionDetail" component={SessionDetailScreen} options={{ title: 'Study session' }} />
    <Stack.Screen name="ResourceDetail" component={ResourceDetailScreen} options={{ title: 'Resource' }} />
    <Stack.Screen name="AcademicCourseDetail" component={AcademicCourseDetailScreen} options={{ title: 'Academic course' }} />
    <Stack.Screen name="Contact" component={ContactScreen} options={{ title: 'Contact StudyLink' }} />
    {user?.role === 'admin' || user?.role === 'moderator'
      ? <Stack.Screen name="AdminConsole" component={AdminConsoleScreen} options={{ title: user?.role === 'moderator' ? 'Moderation queue' : 'Administrator tools' }} />
      : null}
    </Stack.Navigator></NavigationContainer>
  </SafeAreaView>;
}

function AppStatusBar() {
  const { theme } = useMobileTheme();
  return <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />;
}

export default function App() {
  return <SafeAreaProvider><MobileThemeProvider><AuthProvider><AppStatusBar /><AppContent /></AuthProvider></MobileThemeProvider></SafeAreaProvider>;
}
