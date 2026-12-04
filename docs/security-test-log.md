# StudyLink security test log

Security checks were run against the local application with synthetic data. They are regression tests, not a penetration test or a claim of production certification.

| Area | Check | Result |
|---|---|---|
| Authentication | Unauthenticated AI request | PASS — 401. |
| AI input bounds | Prompt over 1,000 characters and history over eight messages | PASS — rejected. |
| AI rate limit | Per-user request limiter is applied before provider work | IMPLEMENTED; stress/threshold behavior not load-tested. |
| Prompt privacy | Synthetic email, phone, student ID, password, and account name in question/history | PASS — redacted before provider call. |
| Provider reply privacy | Mock reply containing synthetic name/email | PASS — filtered before returning to client. |
| Prompt safety | Prompt-injection and harmful-instruction test cases | PASS — refusal, no mock-provider request. |
| AI report ownership | A different user submits another user's reply ID | PASS — 404; owner report succeeds. |
| Disabled provider | Authenticated local request while unconfigured | PASS — 503, no fabricated response; question not sent. |
| Interaction logs | Export and captured API output inspected for question/PII | PASS — summary-only metadata. |
| Existing API checks | Role/ownership denial, login lockout, malformed upload, SQL-shaped course search | PASS in `apps/api/scripts/test-api.js`. |
| Dependency advisory review | `npm audit` | PARTIAL — 24 advisories (4 low, 17 moderate, 3 high); available high-finding fixes require major upgrades. No forced or major upgrade was applied. |
| External attack surface | Deployed HTTPS, dependency exploitation, penetration testing | NOT TESTED. |

`npm run test:api` and `npm test` pass. Regex-based redaction is a best-effort safeguard and is not a substitute for avoiding sensitive content or using a provider-approved privacy policy.
