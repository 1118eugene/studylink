import type { UserRole } from '@studylink/shared';

export type User = {
  id: number;
  email: string;
  name: string;
  university?: string;
  program?: string;
  role?: UserRole;
  major?: string;
  yearOfStudy?: string;
  bio?: string;
  profileVisibility?: 'members' | 'private';
  notificationPreferences?: { groups: boolean; sessions: boolean; moderation: boolean };
};

export type Group = {
  id: number;
  name: string;
  description: string;
  course: string;
  courseCode: string;
  meetingType: string;
  members: number;
  capacity?: number | null;
  joinType?: 'open' | 'closed';
  isMember?: boolean;
  image: string;
  ownerUserId: number | null;
  sessionCount: number;
  joinRequirements?: string[];
  groupRules?: string[];
  memberBenefits?: string[];
  newMemberSteps?: string[];
  whoCanJoin?: string;
  communicationChannel?: string;
  scheduleNotes?: string;
  sessions?: Session[];
  membersList?: { name: string; email: string; enrolledAt: string }[];
};

export type Session = {
  id: number;
  title: string;
  startsAt: string | null;
  time: string;
  location: string;
  group: string;
  groupId: number;
  courseCode: string;
  status: string;
  date?: string;
  dayOfWeek?: string;
  month?: string;
  enrolledCount: number;
  isEnrolled?: boolean;
  myRsvp?: 'attending' | 'maybe' | 'not_attending' | null;
  canRsvp?: boolean;
  createdByUserId?: number | null;
  groupOwnerUserId?: number | null;
  agenda: string[];
  prepNotes: string[];
  attendanceRules: string[];
};

export type Resource = {
  id: number;
  title: string;
  type: string;
  url: string;
  description: string;
  usageNotes: string;
  audience: string;
  sourceNote?: string;
  downloads: number;
  courseCode?: string;
};

export type LearningAnalytics = {
  periodDays: number;
  totalViews: number;
  activeDays: number;
  uniqueMaterials: number;
  courseOpens?: number;
  courseActiveDays?: number;
  uniqueCourses?: number;
  groupsJoined?: number;
  activeLearners?: number;
  daily: Array<{ date: string; views: number }>;
  courseDaily?: Array<{ date: string; views: number }>;
  groupDaily?: Array<{ date: string; joins: number }>;
  topMaterials: Array<{ title: string; views: number }>;
  topCourses?: Array<{ title: string; views: number }>;
};

export type Course = {
  id: number;
  code: string;
  category: string;
  title: string;
  description?: string;
  school?: string;
  program?: string;
  image_url?: string;
  level?: string;
  delivery_mode?: string;
  isEnrolled?: boolean;
  enrolledCount?: number;
};

export type Classmate = {
  id: number;
  name: string;
  initials?: string;
  university?: string;
  major?: string;
  yearOfStudy?: string;
  bio?: string;
  courses: string[];
  sharedCourses: string[];
};

export type StudentMessage = {
  id: number;
  senderId: number;
  recipientId?: number;
  groupId?: number;
  senderName?: string;
  body: string;
  createdAt: string;
};

export type GroupAdminSummary = {
  totalGroups: number;
  totalMembers: number;
  activeMembers: number;
  totalMessages: number;
  upcomingSessions: number;
};

export type ManagedGroup = {
  id: number;
  name: string;
  courseCode: string;
  memberCount: number;
  messageCount: number;
  activeMembers: number;
  upcomingSessions: number;
};

export type AcademicSchool = { id: number; name: string; short_code?: string };
export type AcademicProgram = { id: number; school_id: number; name: string; code?: string };
export type AcademicCourse = {
  id: number;
  program_id?: number;
  semester_id?: number;
  code: string;
  title: string;
  description?: string;
  image_url?: string | null;
  program_name?: string;
  program_code?: string;
  year_number?: number;
  semester_name?: string;
};
export type CourseResource = {
  id: number;
  title: string;
  url: string;
  type?: string;
  resource_type?: string;
};

export type ProfileResponse = {
  user: User;
  summary: { courseCount: number; groupCount: number; sessionCount: number; resourceCount: number; classmateCount: number };
  courses: Course[];
  groups: Group[];
  sessions: Session[];
  resources: Resource[];
};

export type AppNotification = {
  id: number;
  type: 'groups' | 'sessions' | 'moderation';
  title: string;
  message: string;
  created_at: string;
  read_at: string | null;
};

export type AdminUser = {
  id: number;
  full_name: string;
  email: string;
  role: 'student' | 'admin' | string;
  is_suspended: boolean;
  status: string | null;
  created_at: string | null;
};

export type AdminAuditEvent = {
  id: number | string;
  actor_user_id: number | null;
  actor_name: string | null;
  entity_type: string | null;
  entity_id: string | null;
  action: string;
  module: string | null;
  description: string | null;
  ip_address: string | null;
  created_at: string;
};

export type AdminContentReport = {
  id: number;
  content_type: 'group' | 'resource';
  content_id: string;
  content_title: string | null;
  reason: string;
  details: string;
  status: 'pending' | 'dismissed' | 'removed' | 'escalated';
  decision: string | null;
  created_at: string;
  reviewed_at: string | null;
  reporter_name: string;
  reporter_email: string;
};

export type AdminAiProvider = {
  actor: string;
  actorType: string;
  mode: string;
  connected: boolean;
  enabled: boolean;
  configured: boolean;
  lastSeenAt: string | null;
  statusCheckedAt: string;
  responseSource: string;
  promptPrivacy: string;
  externalRequestsTracked: boolean;
  curatedLinks: number;
  flaggedLinks: number;
  recentLinks: Array<{
    courseCode: string;
    label: string;
    url: string;
    type: string;
    source: string;
    addedAt?: string;
    addedBy?: string;
  }>;
  recentFlags: Array<{
    courseCode: string;
    url: string;
    reason: string;
    flaggedAt?: string;
    flaggedBy?: string;
  }>;
};

export type ApiHealth = { status: string; database: string };
