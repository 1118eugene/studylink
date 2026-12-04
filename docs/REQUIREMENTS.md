# StudyLink – requirements baseline (from the final-year report, Chapters 3–5)

The app must implement everything below. Anything not yet built is a gap to fix.

## 1. Purpose and scope

StudyLink is a mobile-friendly study group coordination and academic networking system for university students. One connected workflow: **course → study group → session → shared resources**, with optional AI study support. It does not replace the university LMS, manage grades, or claim to raise marks.

Three weaknesses the app must solve:

1. Study groups are student-led (students can discover and create groups for a course with visible goal, rules and capacity).
2. Course content, group communication, scheduling and resources are connected in one workflow.
3. Student-shared material shows its source and can be reported and moderated.
Plus: secure sign-in and role-based access control.

## 2. Actors

- **Student** (can become a group owner by creating a group)
- **Moderator/Administrator** (moderation; administrators also manage users and roles and review the audit log)
- **AI Provider** (external; reached only through a gateway)

Notifications are a **process inside the system**, not an actor.

## 3. Architecture (4 modules)

1. Access and Security – authentication, authorisation (role + ownership checks), audit logger, rate limiting
2. Academic Content – schools and courses directory, Learning Hub (notes, PDFs, podcasts, MCQs, past papers), StudyLink AI
3. Collaboration – study groups, sessions (schedule, enrol, attendance count), dashboard and profile
4. Data and Services – database, file storage, notifications, AI gateway

## 4. Functional requirements

- **FR1 Registration and sign-in:** register with name, email, institution, programme; sign in with email and password. Passwords stored only as salted hashes. Signed token returned for later requests.
- **FR2 Profile and preferences:** view and edit profile; set visibility and notification preferences; changes apply immediately.
- **FR3 Course browsing and search:** browse and search courses by code, title, school or programme; course page lists its study groups.
- **FR4 Course enrolment:** enrol in and withdraw from a course; record the enrolment date.
- **FR5 Group creation:** an enrolled student creates a study group with name, goal, rules, capacity and join type; creator becomes owner.
- **FR6 Joining and leaving groups:** show goal, rules and capacity before joining; check rules and capacity on the server when joining; members can leave at any time.
- **FR7 Session scheduling:** a group member creates a session with title, date, time, place or meeting link, agenda; shown to members in local time.
- **FR8 Session response and status:** members enrol in a session; creator can mark it cancelled; status visible to all members; attendance count shown.
- **FR9 Learning Hub resources and sharing:** share a note, link or file with title, type and source note; enforce file type and size limits before upload; show uploader, course and source on every item.
- **FR10 Reporting:** any signed-in user can report a group or resource with a reason; report stored with status.
- **FR11 Moderation:** administrator reviews reports, removes content or dismisses with a recorded decision; administrator can suspend a user.
- **FR12 Notifications:** notify relevant users when someone joins a group, when a session is created or changed, and when a report decision is made, respecting preferences.
- **FR13 AI study support (optional):** a signed-in student may submit a free-form academic or general question with optional course context. When enabled and configured, the server sends bounded, privacy-filtered request data to the configured provider, displays privacy and verification notices, allows replies to be reported, and records interaction metadata without prompt or answer text. If unavailable, the question remains in the composer and no answer is generated.
- **FR14 Audit logging:** record sign-in, moderation actions, role changes and suspensions with timestamp, actor and ip address; never record passwords.

## 5. Non-functional requirements

- **NFR1 Usability:** at least 80% of test participants complete: find a group, join it, view a session, open a resource, without help.
- **NFR2 Accessibility:** no critical keyboard, label or contrast issue (WCAG 2.2); text readable when enlarged.
- **NFR3 Security:** protected actions need a valid token and the correct role; tokens expire; passwords salted hashes; sign-in rate limited; uploads validated for type and size; secrets outside the repository; encrypted connection client to API.
- **NFR4 Privacy:** collect only documented fields; show a notice where data is collected; users can correct or remove their data (Kenya Data Protection Act 2019).
- **NFR5 Performance:** core screens respond within a threshold agreed with the supervisor.
- **NFR6 Reliability:** on failure keep the user's input and show what happened and what to do next.
- **NFR7 Portability:** works on current Android and iOS browsers/devices; layouts adapt to screen size (mobile first).
- **NFR8 Low data use:** text first, small images, file size limits stated.
- **NFR9 Modularity:** AI support and notifications behind interfaces so either can be disabled or replaced.
- **NFR10 Maintainability:** documented code, version control, tests for authentication, join rules and moderation.
- **NFR11 Logging:** log errors and security events without passwords or unnecessary personal data.

## 6. Data model (report ERD → current Supabase tables)

| Report entity | Current table(s) | Notes |
|---|---|---|
| SCHOOLS | `schools` | |
| COURSES | `courses` | Also `programs`, `years`, and `semesters` exist (keep). |
| ENROLMENTS | `course_enrollments` | |
| USERS | `users` | Must have role (`student`/`moderator`/`admin`), status, `password_hash`, school/programme, visibility. |
| RESOURCES | `resources`, `course_resources` | Needs type, `source_note`, uploader, and status. |
| STUDY_GROUPS | `study_groups` | Name, goal, rules/requirements, capacity, join type, owner, course. |
| GROUP_MEMBERS | `group_enrollments` | Role and `joined_at`. |
| SESSIONS | `sessions` | Group, creator, title, agenda, date/time, mode, place/link, status, capacity. |
| SESSION_ENROLMENTS | `session_enrollments` | |
| REPORTS | `content_reports` | Reporter, target, reason, status, reviewer. |
| AUDIT_LOG | `audit_logs` | User, action, module, description, IP address, timestamp. |
| NOTIFICATIONS | `notifications` | Type, payload, read flag, preferences. |
| AI_INTERACTIONS | `ai_interactions` | User, course, prompt summary (no personal data), timestamp. |

Extra tables already present: `contact_messages`, `curated_links`, `curation_flags`, `resource_enrollments` (keep and document them).

## 7. Processes (data flow diagrams)

- **1.0 Authentication and Account Management:** 1.1 validate registration, 1.2 hash password and create account, 1.3 verify credentials (rate limited), 1.4 issue signed token, 1.5 check role and permissions
- **2.0 Course, Learning Hub and AI Support:** 2.1 browse schools and courses, 2.2 enrol, 2.3 serve Learning Hub resources, 2.4 build AI prompt with course context, 2.5 return filtered, logged AI guidance
- **3.0 Study Group and Session Coordination:** 3.1 search groups, 3.2 create group, 3.3 validate join rules (capacity, enrolment), 3.4 add or remove member, 3.5 schedule session, 3.6 enrol in session and count attendance
- **4.0 Moderation, Administration and Audit:** 4.1 receive report, 4.2 review and decide, 4.3 remove content or suspend user, 4.4 manage users and roles, 4.5 send notification, 4.6 write audit log entry

## 8. Screens (mobile first)

Sign in / Sign up · Dashboard · Schools · Course directory · Study groups · Study sessions · StudyLink AI · Profile and settings · **Administrator:** Users and roles · Audit log · Report review queue

## 9. Build order (matches the Gantt chart)

Sprint 1 Backend (database + authentication; course, group and session services) → Sprint 2 Frontend (courses, Learning Hub, group screens; sessions, dashboard, administrator screens) → Sprint 3 Integration (resources, moderation, AI assistant; API integration and error handling) → Testing (functional, integration, security, accessibility, privacy, user acceptance)
