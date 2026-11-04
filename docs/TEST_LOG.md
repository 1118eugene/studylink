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
| `npm test` | PASS | API integration suite, web production build, mobile typecheck, and web typecheck. |
| JavaScript syntax checks | PASS | `server.js`, `lib/db.js`, `ai/gateway.js`, `migrate-pg.js`, and `test-api.js`. |
| Live `GET /api/health` | PASS | Returned `{"status":"ok","database":"connected"}` from the configured local API. |
| Login form theme/error check | PASS | Checked both themes in the browser; sign-in text contrast exceeded 7:1 and a synthetic invalid login showed an announced error while preserving entered values. |
| Demo-server/data check | PASS | No `server.dev.js`, `server.min.js`, `backend/data.json`, or runtime references remain. |
| Start script | PASS | Root `npm start` starts `apps/api/backend/server.js`. |
| `npm audit` | PARTIAL | The initial report showed 36 vulnerabilities. A non-breaking `npm audit fix` was applied; the latest full and production-dependency reports show 31 remaining (1 low, 28 moderate, 2 high). |

The remaining high findings are in the mobile/Expo dependency tree (`image-size` under Metro and PostCSS under Expo Metro). Npm reports that addressing all remaining findings requires a breaking Expo upgrade (`expo@58.0.23`); no force upgrade was applied. Re-evaluate the mobile toolchain upgrade separately and rerun `npm audit`.

## Not yet verified

- Production deployment, live Supabase migration execution, and production CORS/TLS behavior were not exercised in this workspace.
- The seed script was not run against a database; run it only where the synthetic sample rows are wanted.
- Real external AI provider connectivity has not been tested; the automated test uses a local synthetic provider.
- Browser viewport layout was checked at 320, 360, and 390 CSS pixels across public pages and the main workspace routes; no document-level horizontal overflow remained. This is not a substitute for testing on physical phones.
- WCAG 2.2 manual checks, physical-device/browser checks, the 80% participant usability target, and supervisor-approved performance thresholds remain open.
