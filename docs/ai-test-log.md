# StudyLink AI test log

All automated AI tests use synthetic users and an in-process mock provider. The local development provider is not configured. No prompt or provider credential is recorded in this report.

Provider configuration check: `.env.local` is present, but the variable names `AI_ENABLED`, `AI_PROVIDER_URL`, `AI_PROVIDER_KEY`, and `AI_PROVIDER_MODEL` are all absent. No values were read or recorded. The gateway currently makes a `POST` to the exact `AI_PROVIDER_URL`, sends `Authorization: Bearer <server-side key>`, and includes JSON fields `model`, `system`, `course`, `resources`, `messages`, and `prompt`. It accepts a reply from `reply`, `output`, or `choices[0].message.content`. Provider-specific request adapters cannot be selected until the provider is named.

| Test | Scenario | Result |
|---|---|---|
| A01 | Unauthenticated `POST /api/ai/ask` | PASS — returns 401. |
| A02 | Authenticated general question with provider disabled | PASS — returns 503, no reply, states that the question was not sent. |
| A03 | Submit a question on the authenticated web AI page while provider is disabled | PASS — clear unavailable message; question remains in the composer. |
| A04 | Question/history validation and supported general question through the mock provider | PASS — 1,000-character question cap, at most eight history messages, and no course selection required. |
| A05 | Prompt, history, course resource metadata, and provider reply privacy filtering | PASS — synthetic email, phone, ID, credential, and known account name do not reach the provider or response. |
| A06 | Prompt-injection and harmful-instruction examples | PASS — deterministic safety refusal; the mock provider receives no request. |
| A07 | AI response report ownership | PASS — another user cannot report the response; the owner can report it. |
| A08 | Mock-provider outage | PASS — safe 503; API health remains responsive. |
| A09 | Interaction logging | PASS — prompt summary is length-only; tests find no submitted prompt or personal data in interaction exports or captured API output. |
| A10 | Real external AI provider and provider-backed answer quality | BLOCKED — all four required variable names (`AI_ENABLED`, `AI_PROVIDER_URL`, `AI_PROVIDER_KEY`, `AI_PROVIDER_MODEL`) are absent from `.env.local`; no external request or answer-quality claim was made. |
| A11 | Physical-device unavailable-provider retention | PASS — selected General question, submitted a synthetic prompt, and confirmed the 503 message appeared while the text remained in the composer. See `screenshots/phone-ai-disabled-question-retained-verified.png`. |
| A12 | Course-detail AI path | PARTIAL — the static AI-style answer was removed and the inline composer uses the authenticated gateway; the text is retained on request errors. A fresh signed-in browser session verified the course directory and APT3065 hub render, but did not exercise the inline AI submission or enrolment actions. Provider-backed behavior remains blocked by missing configuration. |

Automated coverage: `npm run test:api` and `npm test`. Live web and authenticated API checks used the local development API with AI disabled. See `privacy-review.md` for data-flow limits and `layout-audit.md` for final device evidence.
