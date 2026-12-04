# Android layout and installation audit

## Device and build

- Device: TECNO CM5, Android 16, 1080×2436 at 440 dpi; ADB serial `138412552J001915`.
- Font scale was checked at 1.0 and 1.3 and restored to 1.0 after testing.
- The updated arm64 APK was built and installed with `build-phone.ps1`; package `com.studylink.app`, APK `dist/StudyLink-phone.apk`. The mobile typecheck passed with `npm run typecheck --workspace @studylink/mobile`.
- Baked API origin: `http://127.0.0.1:4000`; USB forwarding uses `adb reverse tcp:4000 tcp:4000`. The configured API health check returned `{"status":"ok","database":"connected"}`.

## Dashboard, navigation, and bounds

| Screen / scenario | Evidence | Result |
|---|---|---|
| Student dashboard, font scale 1.0 | `screenshots/phone-dashboard-check.png`, `phone-dashboard-check.xml` | PASS — welcome actions, four dashboard cards, Recent activity, Upcoming sessions, and menu control are visible. UIAutomator bounds check: 0 nodes outside 1080×2436. |
| Student sidebar, font scale 1.0 | `screenshots/phone-sidebar-check.png`, `phone-sidebar-check.xml` | PASS — Schools, Courses, Learning Hub, StudyLink AI, Study Groups, Sessions, Dashboard, and Profile are present. Bounds check: 0 nodes outside display. |
| Student dashboard, font scale 1.3 | `screenshots/phone-dashboard-font-1-3.png`, matching XML | PASS — required panels and actions remain visible/wrapped; bounds check: 0 nodes outside display. |
| Student sidebar, font scale 1.3 | `screenshots/phone-sidebar-font-1-3.png`, matching XML | PASS — all eight destinations remain reachable; bounds check: 0 nodes outside display. |

## Administrator screens and access control

| Screen / scenario | Evidence | Result |
|---|---|---|
| Admin sidebar and Users and roles, font scale 1.0 | `screenshots/phone-admin-sidebar.png`, `phone-admin-sidebar.xml`; `phone-admin-users.png`, `phone-admin-users.xml` | PASS — admin navigation and user/role screen opened on device. User-list evidence is privacy-redacted. |
| Report review and audit log, font scale 1.0 | `screenshots/phone-admin-reports.png`, `phone-admin-reports.xml`; `phone-admin-report-reviewed.png`, `phone-admin-report-reviewed.xml`; `phone-admin-audit.png`, `phone-admin-audit.xml` | PASS — report was dismissed and the corresponding audit entry was visible. |
| Admin dashboard, sidebar, Users and roles, review queue, and audit log, font scale 1.3 | `screenshots/phone-admin-dashboard-font-1-3.png` and matching XML; `phone-admin-sidebar-font-1-3.png` and matching XML; `phone-admin-users-font-1-3.png` and matching XML; `phone-admin-reports-font-1-3.png` and matching XML; `phone-admin-reports-reviewed-font-1-3.png` and matching XML; `phone-admin-audit-font-1-3.png` and matching XML | PASS — admin controls remained usable; each checked screen had 0 UIAutomator nodes outside 1080×2436. User-list evidence is privacy-redacted. |
| Student/admin route authorization | `docs/TEST_LOG.md`, S01 and prior configured-API check | PASS — student received HTTP 403 from `/api/admin/users`; administrator received HTTP 200 from `/api/admin/users`, `/api/admin/audit`, and `/api/admin/reports`. The synthetic admin was then demoted to student and its password hash cleared; its temporary credential file was removed. |

## Student-to-admin phone workflow

The following phone steps passed in order; screenshots and UIAutomator XML are under `screenshots/`:

1. Enrol in APT3065: `phone-flow-enrolled.png` and `.xml`.
2. Read group rules before joining, then join APT3065 Project Team: `phone-flow-group-rules.png`, `phone-flow-group-rules-lower.png`, `phone-flow-group-join.png`, and `phone-flow-group-joined.png` (each with matching XML).
3. Schedule a group session: `phone-flow-session-created.png` and `.xml`.
4. Share a resource with source details: `phone-flow-resource-filled.png`, `phone-flow-resource-shared.png`, and `phone-flow-resource-detail.png` (each with matching XML).
5. Submit a report: `phone-flow-report-sent.png` and `.xml`.
6. As administrator, review/dismiss the report and confirm the audit entry: `phone-admin-report-reviewed.png` and `phone-admin-audit.png` (matching XML files).

Session creation initially exposed stale PostgreSQL sequences after the seed script's explicit IDs. The phone workflow passed after the seeded `users`, `study_groups`, `sessions`, and `resources` sequences were aligned in `apps/api/backend/db/seeds/001_seed.sql`; the configured local database sequences were also aligned.

## Remaining verification limits

- The phone path above verifies the requested enrol → group rules/join → schedule → source-attributed resource → report → admin review → audit flow. It does not certify every Phase C action (for example withdrawal, cancellation, notifications, profile export/delete, or every accessibility criterion).
- AI remains disabled and no provider response was fabricated. `.env.local` is missing `AI_ENABLED`, `AI_PROVIDER_URL`, and `AI_PROVIDER_KEY`; see `ai-test-log.md`.
- The original report DOCX and presentation deck are not in the repository. See `report-update-notes.md` and `sprint-evidence.md`.
- A separate earlier accidental signup mentioned in the conversation could not be identified with confidence, so it was not altered. The only synthetic account found during cleanup was the admin test account, which is now demoted with its password hash cleared.
- HTTP over USB ADB reverse forwarding is not TLS. A hosted HTTPS API URL was not provided; see `installation-notes.md`.
