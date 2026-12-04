# Sprint and milestone evidence

`DONE` means the listed deliverable has direct evidence; `PARTIAL` means implementation or automated evidence exists but verification remains open; `NOT DONE` means no completion evidence was found.

| Item | Status | Exact evidence |
|---|---|---|
| 2.1 | DONE | `npm run test:api`; `apps/api/scripts/test-api.js` covers signup/login, password hashing, tokens, profile, courses, groups, sessions, and resources; see `docs/TEST_LOG.md`, F01–F09. |
| 2.2 | DONE | `npm run test:api`; `docs/TEST_LOG.md`, S01–S07, records student admin-route denial, ownership denial, lockout, upload/input validation, and credential-storage source check. |
| 3.1 | PARTIAL | Screens and spot checks: `apps/mobile/src/screens/AcademicScreen.tsx`, `CoursesScreen.tsx`, `GroupsScreen.tsx`; `docs/screenshots/phone-academic.png`, `phone-catalog-courses.png`, `phone-group-detail.png`, `phone-flow-learn.png`, `phone-flow-group-rules.png`, and `phone-flow-group-joined.png`. Broader school/course/hub acceptance coverage is still incomplete. |
| 3.2 | PARTIAL | `apps/mobile/src/screens/HomeScreen.tsx`, `apps/mobile/App.tsx`, `apps/mobile/src/screens/AdminConsoleScreen.tsx`; mobile typecheck and `build-phone.ps1` build/install; dashboard/sidebar 1.0/1.3 and admin screens 1.0/1.3 evidence in `docs/layout-audit.md`. Profile and full accessibility acceptance remain unverified. |
| 4.1 | PARTIAL | `apps/api/backend/ai/gateway.js`; mock-provider checks in `npm run test:api`. `.env.local` is missing `AI_ENABLED`, `AI_PROVIDER_URL`, and `AI_PROVIDER_KEY`; no live provider response was tested. |
| 4.2 | DONE | On-phone workflow: `docs/screenshots/phone-flow-enrolled.png`; `phone-flow-group-rules.png` and `phone-flow-group-joined.png`; `phone-flow-session-created.png`; `phone-flow-resource-shared.png` and `phone-flow-resource-detail.png`; `phone-flow-report-sent.png`; admin review/audit: `phone-admin-report-reviewed.png` and `phone-admin-audit.png`. Matching UIAutomator XML and full bounds/results are in `docs/layout-audit.md`. Automated regression command: `npm run test:api`. |
| 5.1 | DONE | `npm run test:api`; `docs/TEST_LOG.md`; `docs/security-test-log.md`; `docs/defect-record.md`. |
| 5.3 | PARTIAL | `docs/report-update-notes.md` contains proposed replacement wording. `docs/REPORT_REVIEW_CHAPTERS_1-5.md` records that the source report DOCX is absent, so its exact original sentences cannot be revised. |
| 5.5 | NOT DONE | No slide deck or live-demo recording is present; `docs/DEMO_SCRIPT.md` is a script, not presentation evidence. Check command: `Get-ChildItem -Path . -Recurse -File -Include *.pptx,*.ppt | Select-Object -ExpandProperty FullName`. |
| M5.1 | DONE | `npm run test:api`; `apps/api/scripts/test-api.js`; `docs/TEST_LOG.md`, F01–F09 and S01–S07. |
| M6.1 | PARTIAL | `apps/mobile/src/screens/AcademicScreen.tsx`, `CoursesScreen.tsx`, `GroupsScreen.tsx`; `docs/screenshots/phone-academic.png`, `phone-catalog-courses.png`, `phone-group-detail.png`, `phone-flow-learn.png`, `phone-flow-group-rules.png`, and `phone-flow-group-joined.png`. Remaining breadth is recorded under 3.1. |
| M7.1 | PARTIAL | `apps/api/backend/ai/gateway.js`; mock-provider checks in `npm run test:api`; missing live-provider variables `AI_ENABLED`, `AI_PROVIDER_URL`, `AI_PROVIDER_KEY`. |
| M8.1 | DONE | `docs/TEST_LOG.md`; `docs/security-test-log.md`; `docs/defect-record.md`; `npm run test:api`. |
| M9.1 | PARTIAL | `docs/report-update-notes.md`; original report DOCX unavailable per `docs/REPORT_REVIEW_CHAPTERS_1-5.md`. |
| M10.1 | NOT DONE | No presentation deck or live-demo recording found; `docs/DEMO_SCRIPT.md` is not presentation evidence. |

## Verification boundary

The phone verified the requested enrol → read group rules/join → schedule session → share source-attributed resource → report → admin review → audit path. The earlier stale PostgreSQL sequence failure is fixed by sequence synchronization in `apps/api/backend/db/seeds/001_seed.sql`. Student access to `/api/admin/users` returned HTTP 403; the admin received HTTP 200 from the users, audit, and reports endpoints. After verification, the synthetic admin was demoted to student, its password hash was cleared, and its temporary credential file was deleted.
