import { API_BASE_URL } from '../config';
import type { CreateContentReportRequest } from '@studylink/shared';
import type { AcademicCourse, AcademicProgram, AcademicSchool, AdminAiProvider, AdminAuditEvent, AdminContentReport, AdminUser, ApiHealth, AppNotification, Classmate, Course, CourseResource, Group, GroupAdminSummary, LearningAnalytics, ManagedGroup, ProfileResponse, Resource, Session, StudentMessage, User } from '../types/api';

export type CuratedStudyLink = { label: string; url: string; type: string; source: string };
const REQUEST_TIMEOUT_MS = 15_000;

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

let token = '';
let unauthorizedHandler: (() => void) | undefined;

export function setApiToken(value: string) {
  token = value;
}

export function getApiToken() {
  return token;
}

export function setUnauthorizedHandler(handler: (() => void) | undefined) {
  unauthorizedHandler = handler;
}

function messageForStatus(status: number, fallback: string) {
  if (status === 400) return fallback || 'Please check the information and try again.';
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return 'You do not have permission to perform that action.';
  if (status === 404) return 'The requested StudyLink item could not be found.';
  if (status === 409) return fallback || 'That action conflicts with existing StudyLink data.';
  if (status >= 500) return 'StudyLink is temporarily unavailable. Please try again shortly.';
  return fallback || 'StudyLink could not complete that request.';
}

async function request<T>(path: string, options: RequestInit = {}) {
  if (!API_BASE_URL) throw new Error('StudyLink API is not configured. Set EXPO_PUBLIC_API_URL and restart the app.');
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  const forwardAbort = () => controller.abort(options.signal?.reason);
  if (options.signal?.aborted) forwardAbort();
  else options.signal?.addEventListener('abort', forwardAbort, { once: true });

  let response: Response;
  let payload: Record<string, unknown> = {};
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers, signal: controller.signal });
    payload = await response.json().catch(() => ({}));
  } catch (error) {
    if (timedOut) {
      throw new Error('StudyLink did not respond within 15 seconds. Check your connection and try again.');
    }
    if (options.signal?.aborted) {
      throw new Error('StudyLink request was cancelled.');
    }
    throw new Error('Unable to reach StudyLink. Check your connection and try again.', { cause: error });
  } finally {
    clearTimeout(timeoutId);
    options.signal?.removeEventListener('abort', forwardAbort);
  }

  if (!response.ok) {
    if (response.status === 401) unauthorizedHandler?.();
    const serverMessage = typeof payload?.message === 'string' ? payload.message : '';
    throw new ApiError(messageForStatus(response.status, serverMessage), response.status);
  }
  return payload as T;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  requestPasswordReset: (email: string) =>
    request<{ message: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  signup: (fullName: string, email: string, password: string, university: string, program: string, privacyAccepted: boolean) =>
    request<{ user: User; token: string }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ fullName, email, password, university, program, privacyAccepted }),
    }),
  googleAuth: (credential: string, portal: 'student' | 'admin', profile?: { university: string; program: string; privacyAccepted: boolean }) =>
    request<{ user: User; token: string }>('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ credential, portal, ...profile }),
    }),
  me: () => request<{ user: User }>('/api/auth/me'),
  logout: () => request<{ message: string }>('/api/auth/logout', { method: 'POST' }),
  contact: (body: { name: string; email: string; subject: string; message: string }) =>
    request<{ message: string }>('/api/contact', { method: 'POST', body: JSON.stringify(body) }),
  profile: () => request<ProfileResponse>('/api/profile'),
  updateProfile: (updates: Partial<User>) =>
    request<ProfileResponse>('/api/profile', { method: 'PATCH', body: JSON.stringify(updates) }),
  exportProfile: () => request<Record<string, unknown>>('/api/profile/export'),
  deleteProfile: () => request<{ message: string }>('/api/profile', { method: 'DELETE' }),
  classmates: (courseCode?: string, search?: string) => {
    const params: string[] = [];
    if (courseCode) params.push(`courseCode=${encodeURIComponent(courseCode)}`);
    if (search) params.push(`search=${encodeURIComponent(search)}`);
    const query = params.join('&');
    return request<{ classmates: Classmate[] }>(`/api/classmates${query ? `?${query}` : ''}`);
  },
  courses: () => request<{ courses: Course[] }>('/api/courses'),
  course: (id: number) => request<{ course: Course & { school?: string; program?: string; enrolledCount?: number; resources?: Resource[] } }>(`/api/courses/${id}`),
  enrollCourse: (id: number) =>
    request<{ course: Course }>(`/api/courses/${id}/enroll`, { method: 'POST' }),
  withdrawCourse: (id: number) =>
    request<{ course: Course }>(`/api/courses/${id}/enroll`, { method: 'DELETE' }),
  groups: () => request<{ groups: Group[] }>('/api/groups'),
  group: (id: number) => request<{ group: Group & { sessions: Session[] } }>(`/api/groups/${id}`),
  createGroup: (body: Record<string, unknown>) =>
    request<{ group: Group }>('/api/groups', { method: 'POST', body: JSON.stringify(body) }),
  updateGroup: (id: number, body: Record<string, unknown>) =>
    request<{ group: Group }>(`/api/groups/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteGroup: (id: number) =>
    request<void>(`/api/groups/${id}`, { method: 'DELETE' }),
  enrollGroup: (id: number, acceptedRequirements = false) =>
    request<{ group: Group }>(`/api/groups/${id}/enroll`, { method: 'POST', body: JSON.stringify({ acceptedRequirements }) }),
  leaveGroup: (id: number) =>
    request<{ group: Group }>(`/api/groups/${id}/enroll`, { method: 'DELETE' }),
  directMessages: (studentId: number) =>
    request<{ recipient: { id: number; name: string }; messages: StudentMessage[] }>(`/api/student/direct-messages/${studentId}`),
  sendDirectMessage: (studentId: number, body: string) =>
    request<{ message: StudentMessage }>(`/api/student/direct-messages/${studentId}`, { method: 'POST', body: JSON.stringify({ body }) }),
  groupMessages: (groupId: number) =>
    request<{ messages: StudentMessage[] }>(`/api/groups/${groupId}/messages`),
  sendGroupMessage: (groupId: number, body: string) =>
    request<{ message: StudentMessage }>(`/api/groups/${groupId}/messages`, { method: 'POST', body: JSON.stringify({ body }) }),
  groupAdminDashboard: () =>
    request<{ groups: ManagedGroup[]; summary: GroupAdminSummary }>('/api/group-admin/dashboard'),
  sessions: () => request<{ sessions: Session[] }>('/api/sessions'),
  session: (id: number) => request<{ session: Session }>(`/api/sessions/${id}`),
  enrollSession: (id: number) =>
    request<{ session: Session }>(`/api/sessions/${id}/enroll`, { method: 'POST' }),
  withdrawSession: (id: number) =>
    request<{ session: Session }>(`/api/sessions/${id}/enroll`, { method: 'DELETE' }),
  setSessionRsvp: (id: number, status: 'attending' | 'maybe' | 'not_attending') =>
    request<{ rsvp: { status: 'attending' | 'maybe' | 'not_attending'; updatedAt: string } }>(`/api/sessions/${id}/rsvp`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    }),
  createSession: (body: Record<string, unknown>) =>
    request<{ session: Session }>('/api/sessions', { method: 'POST', body: JSON.stringify(body) }),
  updateSession: (id: number, body: Record<string, unknown>) =>
    request<{ session: Session }>(`/api/sessions/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteSession: (id: number) =>
    request<void>(`/api/sessions/${id}`, { method: 'DELETE' }),
  resources: (courseCode?: string) =>
    request<{ resources: Resource[] }>(`/api/resources${courseCode ? `?courseCode=${encodeURIComponent(courseCode)}` : ''}`),
  learningAnalytics: () => request<LearningAnalytics>('/api/analytics/learning'),
  resource: (id: number) => request<{ resource: Resource }>(`/api/resources/${id}`),
  viewResource: (id: number) =>
    request<{ recorded: boolean }>(`/api/resources/${id}/view`, { method: 'POST' }),
  library: () => request<{ resources: Resource[] }>('/api/my/resources'),
  removeLibraryResource: (id: number) =>
    request<void>(`/api/my/resources/${id}`, { method: 'DELETE' }),
  saveResource: (id: number) =>
    request<{ resource: Resource }>(`/api/resources/${id}/enroll`, { method: 'POST' }),
  createResource: (body: { title: string; resourceType: string; url: string; description?: string; usageNotes?: string; audience?: string; sourceNote: string; courseCode: string }) =>
    request<{ resource: Resource }>('/api/resources', { method: 'POST', body: JSON.stringify(body) }),
  uploadResourceFile: (body: { filename: string; data: string; title: string; resourceType: string; courseCode: string; sourceNote: string; description?: string }) =>
    request<{ url: string; resource: Resource }>('/api/uploads', { method: 'POST', body: JSON.stringify(body) }),
  reportContent: (body: CreateContentReportRequest) =>
    request<{ report: { id: number; status: string } }>('/api/reports', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  aiStatus: () => request<{ provider: { enabled: boolean; configured: boolean } }>('/api/ai/status'),
  aiLinks: (courseCode: string) =>
    request<{ links: CuratedStudyLink[] }>(`/api/ai/links?courseCode=${encodeURIComponent(courseCode)}`),
  fetchAiLinks: (courseCode: string, topic: string) =>
    request<{ results: CuratedStudyLink[]; cached?: boolean }>('/api/ai/fetch', {
      method: 'POST',
      body: JSON.stringify({ courseCode, topic }),
    }),
  acceptAiLink: (courseCode: string, resource: CuratedStudyLink) =>
    request<{ saved: boolean; resource: CuratedStudyLink }>('/api/ai/accept', {
      method: 'POST',
      body: JSON.stringify({ courseCode, resource }),
    }),
  flagAiLink: (courseCode: string, resource: CuratedStudyLink, reason: string) =>
    request<{ ok: boolean }>('/api/ai/flag', {
      method: 'POST',
      body: JSON.stringify({ courseCode, resource, reason }),
    }),
  reportAiResponse: (body: { courseCode: string; responseHeadline: string; reason: 'inaccurate' | 'unsafe' | 'privacy' | 'other'; details: string; replyId?: number }) =>
    request<{ report: { id: number; created_at: string } }>('/api/ai/report', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  askAi: (body: { courseCode?: string; prompt: string; messages: Array<{ role: 'user' | 'assistant'; content: string }> }) =>
    request<{
      courseCode: string;
      replyId: number;
      reply: string;
      source: string;
      privacyNotice: string;
      verificationNotice: string;
    }>('/api/ai/ask', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  notifications: () => request<{ notifications: AppNotification[] }>('/api/notifications'),
  markNotificationRead: (id: number) =>
    request<{ ok: boolean }>(`/api/notifications/${id}/read`, { method: 'PATCH' }),
  clearNotifications: () => request<void>('/api/notifications', { method: 'DELETE' }),
  academicSchools: () => request<{ schools: AcademicSchool[] }>('/api/academic/schools'),
  academicPrograms: (schoolId?: number) =>
    request<{ programs: AcademicProgram[] }>(`/api/academic/programs${schoolId ? `?schoolId=${schoolId}` : ''}`),
  academicCourses: (programId?: number) =>
    request<{ courses: AcademicCourse[] }>(`/api/academic/courses${programId ? `?programId=${programId}` : ''}`),
  academicCourse: (id: number) => request<{ course: AcademicCourse }>(`/api/academic/courses/${id}`),
  academicCourseResources: (id: number) =>
    request<{ resources: CourseResource[] }>(`/api/academic/courses/${id}/resources`),
  createAcademicSchool: (body: { name: string; shortCode?: string }) =>
    request<{ school: AcademicSchool }>('/api/academic/schools', { method: 'POST', body: JSON.stringify(body) }),
  createAcademicProgram: (body: { schoolId: number; name: string; code?: string }) =>
    request<{ program: AcademicProgram }>('/api/academic/programs', { method: 'POST', body: JSON.stringify(body) }),
  createAcademicCourse: (body: { programId: number; code: string; title: string; description: string }) =>
    request<{ course: AcademicCourse }>('/api/academic/courses', { method: 'POST', body: JSON.stringify(body) }),
  createAcademicResource: (id: number, body: { title: string; url: string; resourceType: string; sourceNote: string }) =>
    request<{ resource: CourseResource }>(`/api/academic/courses/${id}/resources`, { method: 'POST', body: JSON.stringify(body) }),
  adminAiProvider: () => request<{ provider: AdminAiProvider }>('/api/admin/ai-provider'),
  health: () => request<ApiHealth>('/api/health'),
  adminUsers: () => request<{ users: AdminUser[] }>('/api/admin/users'),
  updateAdminUserRole: (id: number, role: 'student' | 'admin') =>
    request<{ id: number; role: string }>(`/api/admin/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  updateAdminUserSuspension: (id: number, suspended: boolean) =>
    request<{ id: number; suspended: boolean }>(`/api/admin/users/${id}/suspension`, {
      method: 'PATCH',
      body: JSON.stringify({ suspended }),
    }),
  adminAudit: (options: { limit?: number; offset?: number; module?: string } = {}) => {
    const params = new URLSearchParams({
      limit: String(options.limit ?? 50),
      offset: String(options.offset ?? 0),
    });
    if (options.module) params.set('module', options.module);
    return request<{ events: AdminAuditEvent[]; total: number; limit: number; offset: number }>(`/api/admin/audit?${params}`);
  },
  adminReports: () => request<{ reports: AdminContentReport[] }>('/api/admin/reports'),
  reviewAdminReport: (id: number, action: 'dismiss' | 'remove' | 'escalate') =>
    request<{ id: number; status: string }>(`/api/admin/reports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ action }),
    }),
};
