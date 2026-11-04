# StudyLink requirements traceability

The source of truth is [REQUIREMENTS.md](./REQUIREMENTS.md). Status describes the repository implementation, not a production deployment or user-study result.

## Functional requirements

| Requirement | Status | Implementation evidence (file and line) | What is missing or limited |
|---|---|---|---|
| FR1 Registration and sign-in | done | `apps/api/backend/server.js:415-525`; `apps/api/backend/lib/auth.js:2-99`; `supabase/migrations/20261104120000_013_auth_status_and_resource_sources.sql:1-57` | Production identity-provider configuration is not in scope; existing legacy scrypt hashes are verified while new passwords use bcrypt. |
| FR2 Profile and preferences | done | `apps/api/backend/server.js` profile/export/delete routes; `apps/web/src/pages/Profile.tsx`; `apps/mobile/src/screens/ProfileScreen.tsx`; `apps/mobile/src/services/api.ts` | Export and deletion are in-app on both clients. Operational retention and legal review remain deployment responsibilities. |
| FR3 Course browsing and search | done | `apps/api/backend/server.js:617-640`; `apps/api/backend/lib/db.js:1108-1175`; `apps/web/src/pages/Schools.tsx`; `apps/web/src/pages/Courses.tsx`; `apps/web/src/pages/CourseDetail.tsx`; `apps/mobile/src/screens/AcademicScreen.tsx` | The catalogue still depends on real catalogue rows being seeded in the deployed database. |
| FR4 Course enrolment | done | `apps/api/backend/server.js:642-657`; `apps/api/backend/lib/db.js` course-enrolment handlers; `apps/web/src/pages/CourseDetail.tsx`; `apps/mobile/src/screens/AcademicScreen.tsx` | None identified in the tested workflow. |
| FR5 Group creation | done | `apps/api/backend/server.js:954-1048`; `apps/web/src/pages/StudyGroups.tsx` | Goal is persisted in the existing `study_groups.description` column rather than a dedicated `goal` column. |
| FR6 Joining and leaving groups | done | `apps/api/backend/server.js:1147-1195`; `apps/web/src/pages/StudyGroups.tsx`; `apps/web/src/pages/GroupDetail.tsx`; `apps/mobile/src/screens/GroupsScreen.tsx`; `apps/api/scripts/test-api.js:422-445` | Open/closed join type and capacity are checked on the server. Duplicate joins are idempotent and do not send a second owner notification. |
| FR7 Session scheduling | done | `apps/api/backend/server.js:1615-1672`; `apps/web/src/pages/Sessions.tsx` | A place or meeting URL is stored in the general `location` field; there is no dedicated meeting-link column. |
| FR8 Session response and status | done | `apps/api/backend/server.js:1674-1797`; `apps/web/src/pages/Sessions.tsx`; `apps/api/scripts/test-api.js:442-465` | Attendance is the current enrolment count; no separate attendance/check-in record is implemented. |
| FR9 Learning Hub resources and sharing | done | `apps/api/backend/server.js:1799-1988, 2175-2247`; `apps/web/src/pages/LearningHub.tsx`; `apps/web/src/pages/CourseDetail.tsx`; `apps/mobile/src/screens/ResourcesScreen.tsx`; `apps/api/scripts/test-api.js:480-548` | Uploaded bytes use local filesystem storage. A durable shared storage service is still required for production hosting; mobile upload is not offered. |
| FR10 Reporting | done | `apps/api/backend/server.js:1452-1485`; `apps/web/src/components/ReportContent.tsx`; `apps/api/scripts/test-api.js:456-497` | Reports currently target groups and resources as specified. |
| FR11 Moderation | done | `apps/api/backend/server.js:684-755, 848-872, 1487-1565`; `apps/web/src/pages/AdminUsers.tsx`; `apps/web/src/pages/ReportQueue.tsx`; `apps/web/src/pages/AuditLog.tsx`; `supabase/migrations/20261104130000_014_report_escalation.sql` | Admin role is required for moderation endpoints; escalation is persisted and audited. |
| FR12 Notifications | done | `apps/api/backend/server.js:386-414, 659-680, 1670-1738`; `apps/web/src/components/NotificationBell.tsx`; `apps/web/src/pages/NotificationCenter.tsx`; `apps/mobile/src/screens/ProfileScreen.tsx`; `apps/api/scripts/test-api.js:466-479` | Notifications are internal; they have title/message and `read_at`, rather than a JSON `payload` column. Push delivery is not configured. |
| FR13 AI study support | partial | `apps/api/backend/ai/gateway.js:1-91`; `apps/api/backend/server.js:536-560, 1197-1234, 1269-1295`; `apps/web/src/pages/StudyLinkAI.tsx`; `supabase/migrations/20261104100000_010_report_alignment.sql:11-20` | The gateway and privacy behavior are tested with a synthetic local provider. No real provider is configured or verified; deployments must supply its endpoint and key. |
| FR14 Audit logging | done | `apps/api/backend/server.js:463-475, 477-525, 692-755, 848-872`; `supabase/migrations/20261104120000_013_auth_status_and_resource_sources.sql:39-57`; `apps/api/scripts/test-api.js:588-620` | Audit entries exclude passwords. |

## Non-functional requirements

| Requirement | Status | Implementation evidence (file and line) | What is missing or limited |
|---|---|---|---|
| NFR1 Usability | missing | `apps/api/scripts/test-api.js` covers the underlying workflows. | The required participant study and 80% completion measurement have not been run. |
| NFR2 Accessibility | partial | Visible labels on the reviewed forms; `apps/web/src/styles/tokens.css:124-133` and `apps/web/src/styles/card-system.css:986-1000` focus-visible rules; `apps/web/src/App.tsx:135-150` mobile navigation. | No WCAG 2.2 automated/manual audit has been completed; contrast and text enlargement need formal validation across every page. |
| NFR3 Security | partial | `apps/api/backend/lib/auth.js:2-99`; `apps/api/backend/server.js:37-65, 75-104, 303-335`; upload checks at `apps/api/backend/server.js:2175-2247`. | Server-side security behavior is tested. HTTPS for the public API depends on the selected Node host and has not been verified from a deployed browser. |
| NFR4 Privacy | partial | Signup privacy acknowledgement in `apps/web/src/pages/SignUp.tsx` and `apps/mobile/src/screens/AuthScreen.tsx`; profile export/deletion in the web and mobile profile screens; native auth uses Expo SecureStore while web auth uses `localStorage`. | In-app export and deletion are implemented. A complete operational retention schedule and legal/privacy review remain outstanding; external AI only redacts known account identifiers and users are warned not to submit sensitive information. |
| NFR5 Performance | missing | No agreed performance threshold or benchmark is checked into the repository. | Agree a threshold with the supervisor, then measure core screens against it. |
| NFR6 Reliability | partial | API-backed forms retain component state and show errors in `apps/web/src/pages/SignUp.tsx`, `apps/web/src/pages/LearningHub.tsx`, and `apps/web/src/pages/StudyLinkAI.tsx`. | Error/retry and input-retention behavior has not been verified on every page. Some older views still use alerts or generic errors. |
| NFR7 Portability | partial | Responsive web layouts and mobile navigation; native Android/iOS client in `apps/mobile` with EAS profiles in `apps/mobile/eas.json`. | E2E checks cover desktop and 390 px browser width; no full 360 px, Android/iOS physical-device matrix, signed native build, or store distribution has been completed. A healthy API URL is required by native builds. |
| NFR8 Low data use | partial | Text-led course/resource views; 5 MiB upload cap is shown beside upload inputs in `apps/web/src/pages/AdminAcademic.tsx:238`, `CourseHub.tsx:218`, and `LearningHub.tsx:481`. The navigation logo now uses a 41 KiB WebP asset. | External media and the total page data budget have not been audited. |
| NFR9 Modularity | partial | AI is isolated in `apps/api/backend/ai/gateway.js` and controlled by `AI_ENABLED`; notifications use helpers in `apps/api/backend/server.js:386-414`. | Notifications do not yet have a separate runtime disable/replace interface. |
| NFR10 Maintainability | done | `apps/api/scripts/test-api.js`; root scripts in `package.json`; `docs/TEST_LOG.md`. | The documented suite currently focuses on API workflows and build/type validation. |
| NFR11 Logging | partial | Audit/security events in `apps/api/backend/server.js:463-525`; AI summary-only log writes in `apps/api/backend/server.js:471-475`. | There is no centralized structured error logger or verified retention/rotation policy for host logs. |

## Database schema gaps

The primary schema is under `supabase/migrations/`. The `ai_interactions` table is **present** in migration `20261104100000_010_report_alignment.sql`; no duplicate migration is needed.

| Spec need | Existing migration shape | Gap |
|---|---|---|
| User school/programme | `users.university` and `users.program` are free-text fields; profile visibility and notification preferences are present. | No normalized `users.school_id` or `users.program_id` foreign keys. |
| Study-group goal | `study_groups.description` is used by the API as the goal; `group_rules`, `capacity`, `join_type`, `owner_user_id`, and course fields exist. | There is no dedicated `study_groups.goal` column. |
| Session mode, place/link, capacity | `sessions.starts_at`, `location`, `status`, `agenda`, and `created_by_user_id` exist. | No distinct `mode`, `meeting_link`, or `capacity` columns. The API currently stores a place or link in `location`; session capacity is not enforced. |
| Resource moderation status | Resource type, source note, course code, and uploader (`created_by_user_id`) are represented. | No `resources.status` column; removal is performed as deletion rather than a persisted status transition. |
| Notification payload | `notifications.type`, `title`, `message`, and `read_at` are present. | No JSON `payload` column; title/message carry current notification content. |
| AI course relationship | `ai_interactions.user_id`, `course_code`, `prompt_summary`, `status`, and `created_at` exist. | `course_code` is not a foreign key to `courses.id`; there is no `course_id` column. |
| Report escalation | `content_reports` stores reporter, target, reason, status, decision, and reviewer. Migration `20261104130000_014_report_escalation.sql` adds the `escalated` status. | No schema gap remains for escalation. |

Extra existing tables retained by the application include `contact_messages`, `curated_links`, `curation_flags`, and `resource_enrollments`.

## Prioritised to-do list

1. **P0 — Production readiness:** set the production variables listed in [DEPLOY.md](./DEPLOY.md), apply migrations to the intended Supabase project, verify the hosted health endpoint, and configure durable upload storage before accepting production uploads.
2. **P1 — Schema/report alignment:** decide whether to normalize user school/programme, add dedicated group goal/session metadata, resource status, notification payload, and a persisted escalation state; add migrations and update API behavior if required.
3. **P1 — Privacy and accessibility:** account export/deletion and signup privacy acknowledgement are implemented on web and native clients; complete a WCAG 2.2 review (contrast, keyboard and enlarged text), agree the retention policy, and verify all screens at 360 px.
4. **P1 — Service validation:** configure and test the selected real AI provider, including its endpoint contract and operational failure behavior.
5. **P1 — Native distribution:** configure a healthy deployed API URL and Expo project, run an authenticated EAS preview build, and verify the install on Android; no APK is currently published.
6. **P2 — Evidence:** run the 80% usability study and agree/measure the supervisor-approved performance threshold; repeat browser testing on current Android and iOS devices.
