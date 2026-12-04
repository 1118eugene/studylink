import type { CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { NavigatorScreenParams } from '@react-navigation/native';

export type MainStackParamList = {
  Auth: undefined;
  Tabs: NavigatorScreenParams<MainTabParamList> | undefined;
  More: undefined;
  GroupDetail: { id: number };
  SessionDetail: { id: number };
  ResourceDetail: { id: number };
  AcademicCourseDetail: { id: number };
  CatalogCourseDetail: { id: number };
  CatalogCourses: undefined;
  Academic: undefined;
  Tutor: { courseCode?: string } | undefined;
  Notifications: undefined;
  Library: undefined;
  Profile: undefined;
  Contact: undefined;
  AdminConsole: undefined;
  DiscoverClassmates: undefined;
  DirectMessages: { studentId: number; studentName: string };
  GroupChat: { groupId: number; groupName: string };
  GroupAdminDashboard: undefined;
};

export type MainTabParamList = {
  Home: undefined;
  Groups: undefined;
  Sessions: undefined;
  Learn: undefined;
  Admin: undefined;
};

export type MainNavigation = CompositeNavigationProp<
  NativeStackNavigationProp<MainStackParamList>,
  BottomTabNavigationProp<MainTabParamList>
>;
