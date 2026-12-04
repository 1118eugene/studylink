# StudyLink AI privacy review

## Current configuration

The local development API reports AI as disabled and unconfigured. An authenticated AI request returns 503, creates no answer, and explicitly says the question was not sent. The main web and mobile AI composers keep the question after this error. The course-detail AI composer also uses the server gateway and retains the question on request errors; its final browser check was limited by a stale development token and is noted in `ai-test-log.md`.

## When a provider is configured

The backend sends a bounded prompt, up to eight recent turns, selected course context, and up to twelve course-resource metadata summaries through the server-side gateway. It does not send an uploaded file's contents. Detected email addresses, phone-like numbers, labelled IDs, credentials, and known account-name parts are redacted from prompt/history/resource metadata; returned provider text is filtered for the known name/email and markup.

The request is authenticated and rate-limited. Requests are capped at 1,000 characters; the provider call has a 15-second timeout. The configured provider URL must use HTTPS in production. Provider errors return a generic message, not provider payloads or credentials.

## Persistence and notices

AI interaction rows store user ID, course code, prompt-length summary, status, and timestamp—not question or response text. Operational logs contain metadata (user ID, course code, question length, timestamp, status, latency). An AI response report stores its heading, reason, optional user note, course code, and reply ID; it does not store the full prompt or answer.

The UI tells users not to include sensitive personal information and advises verification against official materials. A question remains in the composer when AI is unavailable.

## Limitations and actions

- Pattern-based redaction can miss identifiers, indirect personal details, or sensitive data in formats it does not recognize. Users should not submit sensitive information.
- Configure and review the external provider's retention, training, region, contractual, and deletion terms before enabling it.
- Define retention/deletion for AI metadata and reports, review the privacy notice with the institution, and test the actual provider data path before production.
- The development configuration has no real provider; no external AI traffic or quality claim is part of this verification.
