# StudyLink native feature parity

The web router in `apps/web/src/App.tsx` is the route source of truth. This audit maps its user-facing study workflows to the Android app (`com.studylink.app`) and the backend routes in `apps/api/backend/server.js`.

| Feature | Web route | Backend endpoint(s) | Native screen | Status |
|---|---|---|---|---|
| Sign in, account creation, password recovery, sign out | `/login`, `/signup`, `/forgot-password`, `/reset-password` | `POST /api/auth/login`, `POST /api/auth/signup`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `GET /api/auth/me`, `POST /api/auth/logout` | `AuthScreen` (recovery request), `AuthContext` | PRESENT; recovery email requires Resend configuration |
| Dashboard | `/dashboard` | `GET /api/courses`, `/api/groups`, `/api/sessions`, `/api/resources` | `HomeScreen` | PRESENT |
| Schools and academic programmes | `/schools` | `GET /api/academic/schools`, `GET /api/academic/programs`, `GET /api/academic/courses` | `AcademicScreen` | PRESENT |
| Academic course details and materials | `/schools` course detail | `GET /api/academic/courses/:id`, `GET /api/academic/courses/:id/resources` | `AcademicCourseDetailScreen` | PRESENT |
| Course catalog, classmates, search, enrollment, and course hub | `/courses`, `/courses/:id`, `/discover-classmates` | `GET /api/courses`, `GET /api/courses/:id`, `POST|DELETE /api/courses/:id/enroll`, `GET /api/classmates` | `CoursesScreen`, `CatalogCourseDetailScreen`, `DiscoverClassmatesScreen` | PRESENT |
| Study groups, discovery, membership, chat, and management | `/groups`, `/groups/new`, `/groups/:id`, `/groups/:id/chat`, `/group-admin` | `GET|POST /api/groups`, `GET|PATCH|DELETE /api/groups/:id`, `POST|DELETE /api/groups/:id/enroll`, group-message and group-admin routes | `GroupsScreen`, `GroupDetailScreen`, `GroupChatScreen`, `GroupAdminDashboardScreen` | PRESENT |
| Study sessions, attendance enrollment, RSVP status, and management | `/sessions` | `GET|POST /api/sessions`, `GET|PATCH|DELETE /api/sessions/:id`, `POST|DELETE /api/sessions/:id/enroll`, `PUT /api/sessions/:id/rsvp` | `SessionsScreen`, `SessionDetailScreen` | PRESENT |
| Learning resources, search, sharing, and uploads | `/learning`, `/resources` | `GET|POST /api/resources`, `GET /api/resources/:id`, `POST /api/uploads`, `GET /api/uploads/:filename`, `POST /api/resources/:id/enroll` | `ResourcesScreen` | PRESENT |
| Resource detail and content reports | `/resources/:id` | `GET /api/resources/:id`, `POST /api/reports` | `ResourceDetailScreen`, `ReportContentButton` | PRESENT |
| Saved library | `/learning?view=library`, `/library` | `GET /api/my/resources`, `DELETE /api/my/resources/:id` | `LibraryScreen` | PRESENT |
| Notifications and direct classmate messages | `/messages`, `/messages/direct/:studentId` | Notification routes and `GET|POST /api/student/direct-messages/:studentId` | `NotificationsScreen`, `DirectMessagesScreen` | PRESENT |
| Group-owner analytics | `/group-admin` | `GET /api/group-admin/dashboard` | `GroupAdminDashboardScreen` | PRESENT |
| Profile, privacy, appearance, export, and account deletion | `/profile` | `GET|PATCH|DELETE /api/profile`, `GET /api/profile/export` | `ProfileScreen` | PRESENT |
| StudyLink AI and curated course links | `/ask-ai` | `GET /api/ai/status`, authenticated `POST /api/ai/ask`, `GET /api/ai/links`, `POST /api/ai/fetch`, `/api/ai/accept`, `/api/ai/flag`, `/api/ai/report` | `StudyAssistantScreen`, course hub | PRESENT; General question is supported; an unavailable provider produces no fabricated answer |
| Student support contact form | `/contact` | `POST /api/contact` | `ContactScreen` (sign-in screen and More) | PRESENT |
| Administrator users, audit, and report queue | `/admin/users`, `/admin/audit`, `/admin/reports` | `GET /api/admin/users`, role/suspension PATCH routes, `GET /api/admin/audit`, reports GET/PATCH routes | `AdminConsoleScreen` (admin-only, three sections) | SOURCE IMPLEMENTED; device verification outstanding |
| Administrator academic setup and AI service | `/admin/academic`, `/admin/ai-provider` | Academic admin routes and `GET /api/admin/ai-provider` | No native configuration screens | WEB ONLY |
| Public marketing and install pages | `/`, `/about`, `/install` | `GET /`, `GET /api/downloads/studylink-android.apk` | None | PARTIAL |
| Development card gallery | `/dev/cards` | None | None | PARTIAL |

## Route inventory

Web routes found: `/`, `/login`, `/admin/login`, `/signup`, `/forgot-password`, `/reset-password`, `/about`, `/contact`, `/install`, `/dev/cards`, `/dashboard`, `/messages`, `/messages/direct/:studentId`, `/activity`, `/schools`, `/courses`, `/courses/:id`, `/discover-classmates`, `/ask-ai`, `/admin/academic`, `/admin/ai-provider`, `/admin/users`, `/admin/audit`, `/admin/reports`, `/groups`, `/groups/new`, `/groups/:id`, `/groups/:id/chat`, `/group-admin`, `/sessions`, `/learning`, `/resources`, `/library`, `/resources/:id`, `/profile`, and the wildcard redirect.

Native screens and stack/tab destinations: `AuthScreen`, `HomeScreen`, `GroupsScreen`, `GroupDetailScreen`, `GroupChatScreen`, `DirectMessagesScreen`, `GroupAdminDashboardScreen`, `SessionsScreen`, `SessionDetailScreen`, `ResourcesScreen`, `ResourceDetailScreen`, `AcademicScreen`, `AcademicCourseDetailScreen`, `CoursesScreen`, `CatalogCourseDetailScreen`, `StudyAssistantScreen`, `NotificationsScreen`, `LibraryScreen`, `ProfileScreen`, `MoreScreen`, `ContactScreen`, and `AdminConsoleScreen`. The five visible tabs are Home, Groups, Sessions, Learn, and More; administrator tools appear from More only for an administrator. The three admin sections use the existing protected API endpoints. Their native rendering has not yet been verified on an administrator session.

## Backend endpoint inventory

- Authentication: `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `GET /api/auth/me`, `POST /api/auth/logout`.
- AI: `GET /api/ai/status`, `POST /api/ai/ask`, `POST /api/ai/fetch`, `POST /api/ai/report`, `POST /api/ai/accept`, `GET /api/ai/links`, `POST /api/ai/flag`.
- Downloads and contact: `GET /api/downloads/studylink-android.apk`, `POST /api/contact`.
- Profile and account data: `GET /api/profile`, `GET /api/profile/export`, `GET /api/me/export`, `GET /api/account/export`, `PATCH /api/profile`, `DELETE /api/profile`, `DELETE /api/me`, `DELETE /api/account`.
- Courses and classmates: `GET /api/classmates`, `GET /api/courses`, `GET /api/courses/:id`, `POST|DELETE /api/courses/:id/enroll`.
- Notifications: `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `DELETE /api/notifications`.
- Administration: `GET /api/admin/users`, `PATCH /api/admin/users/:id/role`, `PATCH /api/admin/users/:id/suspension`, `GET /api/admin/audit`, `GET /api/admin/ai-provider`, `GET /api/admin/reports`, `PATCH /api/admin/reports/:id`.
- Groups: `GET /api/groups`, `GET /api/groups/:id`, `POST /api/groups`, `PATCH /api/groups/:id`, `DELETE /api/groups/:id`, `POST|DELETE /api/groups/:id/enroll`, `GET|POST /api/groups/:id/messages`, `GET /api/group-admin/dashboard`.
- Content reports: `POST /api/reports`.
- Sessions: `GET /api/sessions`, `GET /api/sessions/:id`, `POST /api/sessions`, `PATCH /api/sessions/:id`, `DELETE /api/sessions/:id`, `POST|DELETE /api/sessions/:id/enroll`, `PUT /api/sessions/:id/rsvp`.
- Direct messages: `GET|POST /api/student/direct-messages/:studentId` (restricted to classmates who share an enrolled course).
- Resources: `GET /api/resources`, `GET /api/resources/:id`, `GET /api/my/resources`, `DELETE /api/my/resources/:id`, `POST /api/resources`, `PATCH /api/resources/:id`, `DELETE /api/resources/:id`, `POST /api/resources/:id/enroll`.
- Academic data: `GET|POST /api/academic/schools`, `GET|POST /api/academic/programs`, `GET /api/academic/courses`, `GET /api/academic/courses/:id`, `POST /api/academic/courses`, `GET|POST /api/academic/courses/:id/resources`.
- Uploads and service routes: `GET /api/health`, `POST /api/uploads`, `GET /api/uploads/:filename`, `GET /`.

## Exclusions and limitations

- Native users/roles, audit, and report-review sections are implemented and the menu entry is hidden unless the signed-in user has the administrator role. The API independently enforces administrator authorization. Native device testing with an administrator account remains outstanding. Academic-data administration and AI-provider configuration remain web-only; they are not exposed in student navigation.
- Landing/about/install pages and the development card gallery are web presentation or development surfaces, not signed-in study workflows. The Android download endpoint is likewise consumed by the web install page. The student support form itself is available natively.
- The web `/messages` page and native Messages destination remain notification centers. Peer-to-peer messages open from shared-course classmate discovery; group chat is available to group owners and members. Direct conversations are limited to students sharing an enrolled course, and group conversations are membership-authorized.
- Session enrollment and RSVP intent are separate: enrollment tracks attendance registration, while RSVP records `attending`, `maybe`, or `not_attending`.

## Status interpretation

`PRESENT` means the matching native screen and API integration are present in the inspected source; it does not assert that every action has passed an end-to-end test. `SOURCE IMPLEMENTED; device verification outstanding` identifies the new native admin views without claiming a completed phone walk. Hardware, API, and layout validation evidence is recorded separately in `docs/layout-audit.md` and `docs/TEST_LOG.md`.

## Verification state

The mobile TypeScript check and Expo SDK dependency check pass. Device installation, authenticated API exercise, screenshots, and measured layout verification are recorded in `docs/layout-audit.md` and the final task report.
