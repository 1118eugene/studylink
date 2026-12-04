# StudyLink Phase 1–8 evaluation summary

## Verified

- React dependency check: the unstaged update changed the root package manifest, web package manifest, and lockfile; `apps/mobile/package.json` was not part of that dependency update. `npm ls react react-dom --depth=0` showed no `invalid` or `ERR` entries, and Expo's dependency check passed.
- Runtime smoke check after the React upgrade: synthetic sign-in, dashboard, one course, one group, and AI page rendered in the web app.
- `npm test`: API integration suite, production web build, and mobile/web TypeScript checks passed. `npm run test:e2e` passed all four browser tests when Vite was correctly started on `127.0.0.1:5173`. Vite still warns that the main JavaScript chunk is about 580 kB, over its 500 kB advisory threshold.
- StudyLink AI API/UI: authenticated request with the provider disabled returns 503 without an answer; the web UI retains the question. Mock-provider tests cover general prompts, limits, privacy filtering, refusal, outage, report ownership, and prompt-free logging.
- Course-detail AI: removed the second locally generated answer path; its inline question form uses the authenticated gateway and sends a general question when that static catalogue entry has no server-backed course context. A fresh live browser sign-in confirmed the APT3065 course hub and its starter materials render; the inline AI submission and enrolment actions were not rechecked in that fresh session.
- Native Android build/install and layout evidence: the latest APK build succeeded, verified with APK Signature Scheme v2, and installed on a TECNO CM5 running Android 16 at 1080×2436. The current sign-in screen fits the display, and the USB-reversed phone health request reached the local API. Authenticated workflows were not exercised because no test account was available. Latest APK SHA-256: `5EEE95402FDA856D240316DBA1379A2D84680F194E3C83C1EE27B639BE14D68E`.
- Provider-disabled behavior was checked through the authenticated web API, web composer, and installed Android composer; no answer was generated and the prompt remained in both clients.
- Native administrator sections for Users and roles, Audit log, and Report queue are implemented behind an administrator-only menu and use existing role-protected endpoints. Source/typecheck evidence exists; administrator-device walkthrough and screenshots remain unverified.

## Not verified or blocked

- No real AI provider credentials/configuration are present, so provider-backed answer quality and real external data handling were not tested.
- `.env.local` is present but does not define `AI_ENABLED`, `AI_PROVIDER_URL`, `AI_PROVIDER_KEY`, or `AI_PROVIDER_MODEL`; Phase A real-provider tests remain blocked.
- Google sign-up/sign-in is implemented for web and Expo clients, but no Google OAuth client IDs are configured, so a valid live identity-token exchange remains unverified. See `docs/DEPLOY.md`.
- The full Phase C phone journey was not completed; current phone evidence is limited to the spot checks itemized in `layout-audit.md`.
- `npm audit` reports 24 dependency advisories (3 high, 17 moderate, 4 low); reported direct-package remediations require major-version upgrades and were not applied.
- A dedicated local secrets scanner is not installed. A pattern-based source scan only flagged synthetic credential fixtures in `apps/api/scripts/test-api.js`; this is not a comprehensive secrets clearance.
- A fresh signed-in browser smoke check opened the course directory and APT3065 hub; it confirmed the hub's 15-resource count and static study-aid disclaimer, but did not exercise enrolment or the complete course workflow.
- Production deployment, live migration execution, accessibility certification, performance/load targets, and external penetration testing remain outside this run.
- A local debug APK is not a signed store release.

## Worktree note

The workspace already contained staged mobile/web/API changes before this continuation. They were preserved. The React dependency changes are unstaged, and the staged `apps/mobile/package.json` change is separate from that React dependency diff.
