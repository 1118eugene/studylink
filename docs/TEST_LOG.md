# StudyLink automated test log

Tests use synthetic users, courses, resources, prompts, and an in-process mock AI provider. No production database was seeded or modified.

## Functional requirements (FR1–FR14)

| Test | Requirement | Scenario and evidence | Result |
|---|---|---|---|
| F01 | FR1 | Signup validation, bcrypt password storage, no hash in API response, successful sign-in, signed 12-hour token. `apps/api/scripts/test-api.js` | PASS |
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
| F13 | FR13 | Mock provider receives course context and a length-limited, redacted prompt; reply is filtered; provider failure returns a safe 503 while health remains responsive; environment flag is tested. | PASS |
| F14 | FR14 | Sign-in failures, sign-in success, role changes, suspensions, and moderation decisions are audited without submitted passwords. | PASS |

## Integration and security tests

| Test | Scenario | Result |
|---|---|---|
| I01 | Sign in → enrol in course → join group → schedule/enrol in session → share/open resource → report resource → administrator removes it. | PASS |
| S01 | Student calls administrator user, role-change, report, and audit routes. | PASS — 403 |
| S02 | User edits another owner’s group/session. | PASS — 403 |
| S03 | Repeated failed sign-ins, temporary lockout, suspended-user sign-in, and expired JWT. | PASS |
| S04 | Disallowed extension, mismatched file signature, and upload larger than 5 MiB. | PASS — rejected |
| S05 | SQL-injection-shaped course search. | PASS — treated as a literal search |
| S06 | Validation error does not echo the submitted password; resource details do not expose another user's email/name. | PASS |

## Build, runtime, and dependency checks

| Check | Result | Notes |
|---|---|---|
| `npm test` | PASS WITH WARNING | API integration suite, web production build, and mobile/web typechecks pass; Vite reports a 506 kB JavaScript chunk over its 500 kB advisory threshold. |
| `npm run test:e2e` | PASS | StudyLink home page and authenticated course outline → lesson → external-resource flow; verifies no horizontal overflow at 390 px. |
| `npm run build:mobile` | PASS WITH WARNINGS | Expo web export succeeds; Metro reports unsupported configuration keys, and the bundle is about 1.1 MB. This validates bundling, not a native APK. |
| JavaScript syntax checks | PASS | `server.js`, `lib/db.js`, `ai/gateway.js`, `migrate-pg.js`, and `test-api.js`. |
| Configured local `GET /api/health` | PASS | Previously returned `{"status":"ok","database":"connected"}` from the configured local API; this does not verify the public deployment. |
| Sample public API `GET /api/health` | FAIL | `https://studylink-kappa.vercel.app/api/health` returned HTTP 500 on 2026-11-05; do not use it as the native app API host. |
| Login form theme/error check | PASS | Checked both themes in the browser; sign-in text contrast exceeded 7:1 and a synthetic invalid login showed an announced error while preserving entered values. |
| Demo-server/data check | PASS | No `server.dev.js`, `server.min.js`, `backend/data.json`, or runtime references remain. |
| Start script | PASS | Root `npm start` starts `apps/api/backend/server.js`. |
| `npm audit` | PARTIAL | Latest full audit: 19 advisories (1 low, 15 moderate, 3 high). High findings include transitive Expo/Metro dependencies and the direct `zod` dependency; review safe compatible fixes and retest before major upgrades. |

The Expo/PostCSS fix offered by npm requires a breaking Expo upgrade (`expo@58.0.23`); no force upgrade was applied. Re-evaluate the mobile toolchain and `zod` upgrades separately, then rerun `npm audit`.

## Not yet verified

- Production deployment, live Supabase migration execution, and production CORS/TLS behavior were not exercised in this workspace.
- The seed script was not run against a database; run it only where the synthetic sample rows are wanted.
- Real external AI provider connectivity has not been tested; the automated test uses a local synthetic provider.
- Browser viewport layout was checked at 320, 360, and 390 CSS pixels across public pages and the main workspace routes; the authenticated course lesson E2E also verifies 390 px without horizontal overflow. This is not a substitute for testing on physical phones.
- The Expo React Native client typechecks and has EAS preview/store profiles, but no signed native package has been built or installed on a physical device. The previously documented sample API host returned HTTP 500 from `/api/health`; native builds must use a verified API origin.
- WCAG 2.2 manual checks, physical-device/browser checks, the 80% participant usability target, and supervisor-approved performance thresholds remain open.
