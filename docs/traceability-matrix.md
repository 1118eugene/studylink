# Requirement and screen traceability matrix

Statuses distinguish source/API coverage from a complete device walkthrough. A passing integration test is not evidence that every user-facing workflow was manually exercised.

## Sidebar pages

| Item | Status | Evidence |
|---|---|---|
| Dashboard | PARTIAL — screen and earlier phone screenshot exist; full Phase C walk not completed | `apps/mobile/src/screens/HomeScreen.tsx`; `screenshots/phone-home-final.png`; `layout-audit.md` |
| Schools | PARTIAL — native screen exists and earlier screenshot exists; end-to-end search/filter walk outstanding | `apps/mobile/src/screens/AcademicScreen.tsx`; `screenshots/phone-academic.png`; `parity-report.md` |
| Courses | PARTIAL — search/enrol/withdraw are implemented; full phone flow outstanding | `apps/mobile/src/screens/CoursesScreen.tsx`; `screenshots/phone-catalog-courses.png`; `TEST_LOG.md` F03–F04 |
| Course hub | PARTIAL — course outline/lesson E2E passes and a fresh signed-in browser smoke loaded APT3065; full phone interaction remains unverified | `apps/mobile/src/screens/CoursesScreen.tsx`; `screenshots/phone-course-detail.png`; `e2e/smoke.spec.ts`; `TEST_LOG.md` |
| Messages / notifications | PARTIAL — native list/actions exist; full phone walk outstanding | `apps/mobile/src/screens/NotificationsScreen.tsx`; `screenshots/phone-messages.png`; `TEST_LOG.md` F12 |
| Learning Hub | PARTIAL — resource sharing and file API tests pass; the required phone share walk is outstanding | `apps/mobile/src/screens/ResourcesScreen.tsx`; `apps/mobile/src/screens/LibraryScreen.tsx`; `screenshots/phone-learn.png`; `TEST_LOG.md` F09 |
| StudyLink AI | PARTIAL — mock-provider and disabled-provider paths verified; real provider is unconfigured | `apps/mobile/src/screens/StudyAssistantScreen.tsx`; `screenshots/phone-ai-disabled-question-retained-verified.png`; `ai-test-log.md` |
| Study Groups | PARTIAL — API rules and earlier group screenshots exist; full create/join/leave phone walk outstanding | `apps/mobile/src/screens/GroupsScreen.tsx`; `screenshots/phone-groups.png`; `TEST_LOG.md` F05–F06 |
| Sessions | PARTIAL — API schedule/response/cancel checks pass; full phone walk outstanding | `apps/mobile/src/screens/SessionsScreen.tsx`; `screenshots/phone-sessions.png`; `TEST_LOG.md` F07–F08 |
| Profile | PARTIAL — settings/data APIs pass; complete edit/preferences/export/delete phone sequence outstanding | `apps/mobile/src/screens/ProfileScreen.tsx`; `screenshots/phone-profile.png`; `TEST_LOG.md` F02 |
| Academic Setup (administrator) | WEB ONLY — native academic browsing exists, but administrator editing is not part of the native console | `apps/web/src/pages/AdminAcademic.tsx`; `apps/mobile/src/screens/AcademicScreen.tsx`; `limitations.md` |
| User Administration | IMPLEMENTED IN NATIVE SOURCE; device verification outstanding | `apps/mobile/src/screens/AdminConsoleScreen.tsx`; `apps/api/backend/server.js` `/api/admin/users`; `TEST_LOG.md` S01 |
| AI Service (administrator) | WEB ONLY — no native provider-configuration view was added | `apps/web/src/pages/AdminAiProvider.tsx`; `limitations.md` |
| Activity & Audit (administrator) | IMPLEMENTED IN NATIVE SOURCE; device verification outstanding | `apps/mobile/src/screens/AdminConsoleScreen.tsx`; `apps/api/backend/server.js` `/api/admin/audit`; `TEST_LOG.md` S01 |
| Report Queue (administrator) | IMPLEMENTED IN NATIVE SOURCE; device verification outstanding | `apps/mobile/src/screens/AdminConsoleScreen.tsx`; `apps/api/backend/server.js` `/api/admin/reports`; `TEST_LOG.md` S01 |
| Profile navigation entry | PRESENT in student and administrator navigation; full Phase C profile walkthrough outstanding | `apps/web/src/components/Sidebar.tsx`; `apps/mobile/src/screens/MoreScreen.tsx`; `apps/mobile/src/screens/ProfileScreen.tsx` |

## Report figures 23–32

Figure names below follow the requirement flow and the supplied description of Figures 29–32. The source report DOCX is absent, so confirm the labels for Figures 23–28 against the original before submission.

| Figure | Screen | Status | Evidence |
|---|---|---|---|
| 23 | Sign in | SOURCE PRESENT; full phone sign-in/sign-out sequence not verified in this continuation | `apps/mobile/src/screens/AuthScreen.tsx`; `screenshots/studylink-native-android-login.png`; `TEST_LOG.md` F01 |
| 24 | Sign-up form | SOURCE PRESENT; form walkthrough and screenshot outstanding | `apps/mobile/src/screens/AuthScreen.tsx`; `TEST_LOG.md` F01 |
| 25 | Dashboard | PARTIAL — earlier phone evidence only | `screenshots/phone-home-final.png`; `layout-audit.md` |
| 26 | Schools and course directory | PARTIAL — screenshots exist; all report-path search/filter/enrol actions not verified on phone | `screenshots/phone-academic.png`; `screenshots/phone-catalog-courses.png`; `TEST_LOG.md` F03–F04 |
| 27 | Study groups | PARTIAL — earlier screenshots/API tests; full report-path walk outstanding | `screenshots/phone-groups.png`; `screenshots/phone-group-detail.png`; `TEST_LOG.md` F05–F06 |
| 28 | Sessions and shared learning resources | PARTIAL — earlier screenshots/API tests; full phone sequence outstanding | `screenshots/phone-sessions.png`; `screenshots/phone-learn.png`; `TEST_LOG.md` F07–F09 |
| 29 | StudyLink AI | PARTIAL — disabled-provider composer evidence; no live provider | `screenshots/phone-ai-disabled-question-retained-verified.png`; `ai-test-log.md` |
| 30 | Users and roles | NATIVE SOURCE IMPLEMENTED; administrator-device screenshot outstanding | `apps/mobile/src/screens/AdminConsoleScreen.tsx`; `apps/api/backend/server.js` `/api/admin/users` |
| 31 | Audit log | NATIVE SOURCE IMPLEMENTED; administrator-device screenshot outstanding | `apps/mobile/src/screens/AdminConsoleScreen.tsx`; `apps/api/backend/server.js` `/api/admin/audit` |
| 32 | Report review queue | NATIVE SOURCE IMPLEMENTED; administrator-device screenshot outstanding | `apps/mobile/src/screens/AdminConsoleScreen.tsx`; `apps/api/backend/server.js` `/api/admin/reports` |

## Functional requirements

| Requirement | Status | Evidence |
|---|---|---|
| FR1 Registration and sign-in | API PASS; complete phone signup/login/logout sequence outstanding | `apps/api/scripts/test-api.js`; `apps/mobile/src/screens/AuthScreen.tsx`; `TEST_LOG.md` F01 |
| FR2 Profile and preferences | API PASS; full phone settings/export/delete walkthrough outstanding | `apps/api/scripts/test-api.js`; `apps/mobile/src/screens/ProfileScreen.tsx`; `TEST_LOG.md` F02 |
| FR3 Course browsing and search | API PASS; full phone query/filter walkthrough outstanding | `apps/api/scripts/test-api.js`; `apps/mobile/src/screens/CoursesScreen.tsx`; `TEST_LOG.md` F03 |
| FR4 Course enrolment | API PASS; phone enrol and withdraw sequence outstanding | `apps/api/scripts/test-api.js`; `apps/mobile/src/screens/CoursesScreen.tsx`; `TEST_LOG.md` F04 |
| FR5 Group creation | API PASS; phone create flow outstanding | `apps/api/scripts/test-api.js`; `apps/mobile/src/screens/GroupsScreen.tsx`; `TEST_LOG.md` F05 |
| FR6 Group join and leave rules | API PASS, including rules acceptance and capacity; complete phone flow outstanding | `apps/api/scripts/test-api.js`; `apps/mobile/src/screens/GroupsScreen.tsx`; `TEST_LOG.md` F06 |
| FR7 Session scheduling | API PASS; phone scheduling form walkthrough outstanding | `apps/api/scripts/test-api.js`; `apps/mobile/src/screens/SessionsScreen.tsx`; `TEST_LOG.md` F07 |
| FR8 Session response and status | API PASS; phone response/cancel sequence outstanding | `apps/api/scripts/test-api.js`; `apps/mobile/src/screens/SessionsScreen.tsx`; `TEST_LOG.md` F08 |
| FR9 Learning Hub resources and sharing | API/upload PASS; share-note/link/file phone walkthrough outstanding | `apps/api/scripts/test-api.js`; `apps/mobile/src/screens/ResourcesScreen.tsx`; `TEST_LOG.md` F09 |
| FR10 Reporting | API PASS; report submission phone path outstanding | `apps/api/scripts/test-api.js`; `apps/mobile/src/services/api.ts`; `TEST_LOG.md` F10 |
| FR11 Moderation | API PASS; native report queue is source implemented but not device verified | `apps/api/scripts/test-api.js`; `apps/mobile/src/screens/AdminConsoleScreen.tsx`; `TEST_LOG.md` F11 |
| FR12 Notifications | API PASS; complete phone notification sequence outstanding | `apps/api/scripts/test-api.js`; `apps/mobile/src/screens/NotificationsScreen.tsx`; `TEST_LOG.md` F12 |
| FR13 Optional AI study support | PARTIAL — free-form interface and safeguards tested with mock; provider unavailable and real answers unverified | `apps/api/backend/ai/gateway.js`; `apps/api/scripts/test-api.js`; `ai-test-log.md` |
| FR14 Audit logging | API PASS; native read-only audit view is source implemented, not device verified | `apps/api/scripts/test-api.js`; `apps/mobile/src/screens/AdminConsoleScreen.tsx`; `TEST_LOG.md` F14 |

## Non-functional requirements

| Requirement | Status | Evidence |
|---|---|---|
| NFR1 Usability (80% participant target) | NOT EVALUATED — no participant study | `evaluation-summary.md`; `limitations.md` |
| NFR2 Accessibility and enlarged text | PARTIAL — Home layout fixed at scale 1.3; no full WCAG 2.2 audit | `layout-audit.md`; `defect-record.md` |
| NFR3 Security and encrypted transport | PARTIAL — auth/rate-limit/token checks pass; local phone demo uses unencrypted HTTP over USB forwarding | `TEST_LOG.md` S01–S04; `installation-notes.md`; `limitations.md` |
| NFR4 Privacy and data rights | PARTIAL — privacy notices, redaction tests, export/delete paths exist; retention/legal review remains | `privacy-review.md`; `TEST_LOG.md` F13 and F02 |
| NFR5 Performance threshold | NOT MEASURED — supervisor-approved threshold not provided | `limitations.md`; `TEST_LOG.md` |
| NFR6 Reliability and input retention | PARTIAL — AI failure keeps typed question; API integration covers key error paths, but not every phone form | `ai-test-log.md`; `TEST_LOG.md`; `layout-audit.md` |
| NFR7 Android/iOS portability | PARTIAL — one Android device and web checks; iOS and device matrix unverified | `layout-audit.md`; `limitations.md` |
| NFR8 Low data use | PARTIAL — 5 MiB upload cap and file validation; data-use target not measured | `apps/api/backend/server.js`; `TEST_LOG.md` S04; `limitations.md` |
| NFR9 Replaceable AI and notifications | PARTIAL — AI can be disabled/configured server-side; real-provider swap not tested | `apps/api/backend/ai/gateway.js`; `ai-test-log.md`; `architecture.md` |
| NFR10 Maintainability and tests | PASS for local API suite, web build, and mobile/web typechecks; other quality gates remain | `TEST_LOG.md`; `package.json` |
| NFR11 Privacy-conscious logging | PASS in synthetic API tests; operational production log review remains open | `apps/api/scripts/test-api.js`; `security-test-log.md`; `privacy-review.md` |

## Verification limits

`npm test` and the four browser E2E tests pass in the current workspace. The complete Phase C phone walk, administrator-device verification, real-provider tests, production HTTPS deployment, and report-DOCX sentence audit remain outstanding; do not convert the source-present rows into device-pass claims.
