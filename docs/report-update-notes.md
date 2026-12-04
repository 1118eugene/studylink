# Report update notes

## Evidence boundary

The report DOCX is not present in this repository. `REPORT_REVIEW_CHAPTERS_1-5.md` is a review, not the original report text, so an exhaustive verbatim sentence-by-sentence correction list cannot be completed from the available files. The items below identify the report passages and outdated claims supplied for this task, with replacements that match the verified implementation. Attach the source DOCX before final submission to replace the noted passage labels with exact quotations and confirm there are no additional stale statements.

## Required corrections

| Report location or wording | Outdated claim to remove | Suggested replacement |
|---|---|---|
| Section 5.2, AI paragraph | Any statement that the assistant answers only preset prompts, is limited to a prompt catalog, or always has an answer available. | “StudyLink AI accepts free-form questions; choosing a course is optional and supplies context when available. Answers are generated only when an administrator has configured a server-side provider. If it is unavailable, StudyLink generates no substitute answer and keeps the question in the composer. AI replies show privacy and verification notices and can be reported. Automated checks used a mock provider; live-provider behavior and answer quality remain unverified.” |
| Section 5.3.9 (vii), Figure 29 description | Any description of Figure 29 as a fixed prompt-and-answer catalog or as evidence that a real provider was connected. | “Figure 29 shows the StudyLink AI interface for free-form questions, with optional course context and privacy/verification guidance. The interface supports reporting a reply. Provider-backed answers require server-side configuration; the local provider was not configured for this evaluation.” |
| “AI support catalog” | Implies that AI questions must be selected from a catalog. The phrase appears in the current FR13 baseline and AI page count label. | Replace with “free-form AI questions with optional course context.” Where the UI is meant to describe the course picker, use “available course context,” not “AI prompt catalog.” |
| FR13 | “Student picks a course from the AI support catalog and a prompt.” | “A signed-in student may submit a free-form question with optional course context. When enabled and configured, the server sends bounded, redacted request data to the configured provider, displays privacy and verification notices, allows replies to be reported, and records metadata rather than prompt or answer text. If unavailable, the question remains in the composer and no answer is generated.” |
| Any sentence saying the AI is limited to predefined prompts or the course catalog | This conflicts with the free-form request path; course selection is optional. | Replace with: “Students can ask free-form academic or general questions; course selection is optional. Course resources are supplementary context, not a restriction on questions.” |
| Figures 30–32 and administrator-screen claims | Any claim that these are working native screenshots, or the opposite claim that native administrator views do not exist. | “Native administrator views for Users and roles, Audit log, and Report review queue are implemented behind an administrator-only menu and use existing role-protected endpoints. The new native screens have not yet been visually walked on the phone; the report figures must be refreshed from a verified administrator session before being described as device evidence.” |
| NFR3 / deployment wording | A local phone demo URL using `http://` does not provide transport encryption. | “The local Android demonstration uses HTTP over USB ADB reverse forwarding and is not encrypted. Production requires a hosted HTTPS API with a valid TLS certificate and a release build configured for that HTTPS origin.” |
| Results, usability, accessibility, and provider claims | Mock-provider tests, one-device layout checks, and source implementation do not establish participant success rates, WCAG conformance, or live-provider quality. | State only the measured API/build/UI checks. Keep the 80% usability target, WCAG 2.2 evaluation, performance thresholds, iOS checks, and real-provider evaluation explicitly open. |

## Related evidence

- `ai-test-log.md` records the provider configuration blocker and mock-provider scope.
- `TEST_LOG.md` records current API, build, typecheck, E2E, and security-test results.
- `layout-audit.md` records the limited phone screenshots and explicitly identifies the full walk as outstanding.
- `parity-report.md` and `traceability-matrix.md` distinguish implemented source from device-verified behavior.
- `limitations.md` records the remaining security, dependency, transport, and evaluation risks.

## Section 5.3.9 (ii), Figure 24: dashboard and sidebar

The original report DOCX is not in this repository, so its exact current sentence cannot be quoted safely. Replace any sentence claiming the native dashboard is already a perfect match to Figure 24 with this exact wording:

> “The native dashboard presents a welcome panel with Continue learning, Ask StudyLink AI, and Open learning hub actions; four summary cards for courses enrolled, study groups, upcoming sessions, and learning resources; and Recent activity and Upcoming sessions panels. Its Menu button opens a sidebar for Schools, Courses, Learning Hub, StudyLink AI, Study Groups, Sessions, Dashboard, and Profile. Existing messages, saved-library, and support destinations remain reachable through the app navigation.”

Replace any sentence claiming that the sidebar is unavailable on mobile with:

> “The native Home screen includes a role-aware sidebar; administrator tools are shown only to administrator accounts, while student access to administrator API routes is denied by the server.”

Do not claim Figure 24 has been device-verified at both text scales until `layout-audit.md` contains the corresponding updated-build screenshots and UIAutomator bounds results. The original report DOCX is still required to identify and quote its exact superseded sentences.

## AI provider configuration wording

The checked `.env.local` has no AI variables. The gateway requires `AI_ENABLED`, `AI_PROVIDER_URL`, and `AI_PROVIDER_KEY`; `AI_PROVIDER_MODEL` is optional. No provider URL or key was supplied, so leave provider-backed answers disabled. Do not say that adding only a key will enable AI until an HTTPS-compatible provider endpoint has also been chosen and configured.
