# StudyLink automated test log

Automated tests use synthetic users, courses, resources, prompts, and an in-process mock AI provider. No production database was seeded or modified. The separate physical-device workflow used the configured local development database; its synthetic admin was demoted and its password hash cleared after testing.

## Functional requirements (FR1–FR14)

| Test | Requirement | Scenario and evidence | Result |
|---|---|---|---|
| F01 | FR1 | Signup validation and privacy-consent enforcement, bcrypt password storage, no hash in API response, successful sign-in, signed 12-hour token. `apps/api/scripts/test-api.js` | PASS |
| F02 | FR2 | Profile update, visibility, notification preferences, and audit-safe preference changes. | PASS |
| F03 | FR3 | Course listing, code search, course detail groups/resources, and SQL-injection-shaped search input. | PASS |
| F04 | FR4 | Course enrolment and withdrawal. | PASS |
| F05 | FR5 | Group creation after course enrolment and owner assignment. | PASS |
| F06 | FR6 | Join denied when not enrolled; requirements must be accepted; full group is rejected; duplicate membership is idempotent; members can leave. | PASS |
| F07 | FR7 | Member creates a session with title, start time, and location. | PASS |
| F08 | FR8 | Member enrolment, non-member rejection, cancellation status, and attendance count response. | PASS |
| F09 | FR9 | Resource creation, listing, open/access, attribution fields, uploads, type/signature/size validation. | PASS |
| F10 | FR10 | Student reports a group and a resource with a reason. | PASS |
| F11 | FR11 | Admin dismisses, removes, and escalates content; changes a role; suspends a user; and receives audit entries for moderation actions. | PASS |
| F12 | FR12 | Notifications respect preferences, can be listed/marked read, and clear after processing. | PASS |
| F13 | FR13 | Mock provider receives optional course context and bounded, redacted prompt/history/resource metadata; replies are filtered; prompt injection and harmful requests are refused; provider failure returns a safe 503 while health remains responsive; logs contain no prompt or response. | PASS |
| F14 | FR14 | Sign-in failures, sign-in success, role changes, suspensions, and moderation decisions are audited without submitted passwords. | PASS |
| G01 | FR1 | Google ID-token sign-in/up path, verified-email and audience validation, account collision protection, privacy consent, and native/web client configuration. | PARTIAL — the API fails closed with HTTP 503 when Google client IDs are absent; no live Google credential round-trip was possible. |

## Integration and security tests

| Test | Scenario | Result |
|---|---|---|
| I01 | Sign in → enrol in course → join group → schedule/enrol in session → share/open resource → report resource → administrator removes it. | PASS |
| I02 | Physical-device flow: enrol → read group rules and join → schedule session → share a source-attributed resource → report it → administrator reviews/dismisses it → verify audit entry. | PASS — screenshots and UIAutomator XML are listed in `docs/layout-audit.md`. |
| S01 | Student calls administrator user, role-change, report, and audit routes. | PASS — 403 |
| S02 | User edits another owner’s group/session. | PASS — 403 |
| S03 | Repeated failed sign-ins, temporary lockout, suspended-user sign-in, and expired JWT. | PASS |
| S04 | Disallowed extension, mismatched file signature, and upload larger than 5 MiB. | PASS — rejected |
| S05 | SQL-injection-shaped course search. | PASS — treated as a literal search |
| S06 | Validation error does not echo the submitted password; resource details do not expose another user's email/name. | PASS |
| S07 | Native auth token/user storage delegates to `expo-secure-store`; web uses `localStorage`. The sign-in email is stored separately and survives sign-out; the password is never persisted. `apps/mobile/src/services/storage.ts`, `apps/mobile/src/screens/AuthScreen.tsx`. | PASS — source path and typecheck verified; no forensic at-rest storage test was performed. |

## Build, runtime, and dependency checks

| Check | Result | Notes |
|---|---|---|
| `npm test` | PASS WITH WARNING | API integration suite, web production build, and mobile/web typechecks pass; Vite reports a 588 kB JavaScript chunk over its 500 kB advisory threshold. |
| `npm run test:e2e` | PASS | 7/7 browser tests pass, including the responsive student dashboard, supervisor review checklist, Google-unconfigured signup fallback, and course outline → lesson → external-resource flow. |
| `npm run build:mobile` | PASS | Expo web export succeeds with the Google auth flow bundled (about 1.25 MB). This validates bundling, not live Google login or a native APK. |
| JavaScript syntax checks | PASS | `server.js`, `lib/db.js`, `ai/gateway.js`, `migrate-pg.js`, and `test-api.js`. |
| Configured local `GET /api/health` | PASS | Previously returned `{"status":"ok","database":"connected"}` from the configured local API; this does not verify the public deployment. |
| Sample public API `GET /api/health` | FAIL | `https://studylink-kappa.vercel.app/api/health` returned HTTP 500 on 2026-11-05; do not use it as the native app API host. |
| Login form theme/error check | PASS | Checked both themes in the browser; sign-in text contrast exceeded 7:1 and a synthetic invalid login showed an announced error while preserving entered values. |
| Demo-server/data check | PASS | No `server.dev.js`, `server.min.js`, `backend/data.json`, or runtime references remain. |
| Start script | PASS | Root `npm start` starts `apps/api/backend/server.js`. |
| `npm audit` | PARTIAL | Current audit: 24 advisories (4 low, 17 moderate, 3 high, 0 critical). Remaining packages, severity, dependency scope, and remediation notes are listed in `limitations.md`; no forced or major upgrade was applied. |

The Expo dependency tree and direct API `zod` dependency require compatibility review. Some nested packages are reported by npm as having non-major fixes, but the automatic safe fix and targeted update commands left the workspace unchanged. Do not describe the audit as clean; re-evaluate these dependencies and rerun the audit after any lockfile change.

## Not yet verified

- Production deployment, live Supabase migration execution, and production CORS/TLS behavior were not exercised in this workspace.
- Live Google sign-up/sign-in remains unverified because no Google OAuth client IDs are configured. Configure the web/native client IDs as described in `docs/DEPLOY.md`, apply the new Google identity migration, then test with a synthetic account. Existing password accounts are not automatically linked by email.
- The seed script was not run against a database; run it only where the synthetic sample rows are wanted.
- Real external AI provider connectivity has not been tested; the automated test uses a local synthetic provider.
- Browser viewport layout was checked at 320, 360, and 390 CSS pixels across public pages and the main workspace routes; the authenticated course lesson E2E also verifies 390 px without horizontal overflow. This is not a substitute for testing on physical phones.
- A new native APK build/install after the dashboard changes is recorded in `docs/layout-audit.md`; this is a local debug build, not a signed store release. The configured API returned HTTP 200 from `/api/health`.
- The authenticated web page and API, plus the installed Android app, were checked with the provider disabled: the API returned 503 without a reply, and both composers retained the question. Details and device evidence are in `docs/ai-test-log.md` and `docs/layout-audit.md`.
- Fresh signed-in browser smoke check: the course directory loaded and the APT3065 hub rendered its 15-resource count and static study-aid disclaimer. This was a partial route check only; enrolment and the full course workflow were not exercised.
- The native administrator sections for Users and roles, Audit log, and Report review queue were opened on the phone at font scales 1.0 and 1.3. A student token received HTTP 403 from `/api/admin/users`; the synthetic administrator received HTTP 200 from `/api/admin/users`, `/api/admin/audit`, and `/api/admin/reports`. The synthetic admin was demoted and its password hash cleared after the check. See `docs/layout-audit.md`.
- The requested phone flow through report review and audit logging passed. A session creation attempt exposed stale PostgreSQL sequences because the seed SQL inserts explicit IDs; sequence synchronization was added for `users`, `study_groups`, `sessions`, and `resources` in `apps/api/backend/db/seeds/001_seed.sql`. The configured local database sequences were aligned before the successful retry.
- Dashboard/sidebar bounds checks passed at font scales 1.0 and 1.3; see `docs/layout-audit.md`. Remaining physical-device coverage includes other Phase C actions and a full accessibility audit.
- WCAG 2.2 manual checks, physical-device/browser checks, the 80% participant usability target, and supervisor-approved performance thresholds remain open.
