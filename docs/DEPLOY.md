# StudyLink deployment

## Architecture

- **Frontend:** Vercel static deployment of `apps/web`.
- **Native mobile client:** Expo / React Native under `apps/mobile`, with EAS internal-preview and store build profiles.
- **API:** Node host using the repository `Dockerfile` (the included Render blueprint is an option); the container starts `apps/api/backend/server.js`.
- **Database:** Supabase Postgres. Use the Supabase session-pooler connection string for the API host.
- **Migrations:** the Docker startup runs `npm run migrate:pg --workspace=@studylink/api` before the API starts. This reads the versioned files in `supabase/migrations/` and tracks them in `schema_migrations`.

## Environment-variable checklist

Configure these names only; never put backend secrets in Vercel or a `VITE_` variable.

### Node API host

- `DATABASE_URL` — Supabase Postgres session-pooler connection string.
- `PGSSLMODE` — require encrypted Postgres transport.
- `AUTH_SECRET` — randomly generated, at least 32 bytes; keep only on the backend host.
- `GOOGLE_CLIENT_ID` — Google OAuth Web client ID used by the API to verify Google ID tokens.
- `GOOGLE_CLIENT_IDS` — optional comma-separated additional Google OAuth client IDs accepted by the API, such as Android and iOS client IDs. Keep this list aligned with the clients used by the app.
- `CORS_ORIGIN` — the exact deployed Vercel origin.
- `AI_ENABLED` — set false until the provider is configured and verified.
- `AI_PROVIDER_URL` — provider endpoint used by the gateway.
- `AI_PROVIDER_KEY` — provider credential; backend only.
- `AI_PROVIDER_MODEL` — provider model identifier; required for OpenAI-compatible chat endpoints.
- `RESEND_API_KEY` — Resend API credential used to deliver password-recovery emails; backend only.
- `RESET_EMAIL_FROM` — verified sender address for password-recovery emails.
- `FRONTEND_URL` — deployed frontend origin used to construct one-time password-reset links.

For an OpenAI-compatible chat provider, set `AI_PROVIDER_URL` to its full `/v1/chat/completions` endpoint and set `AI_PROVIDER_MODEL`; StudyLink sends the standard `model` and `messages` fields. The existing generic gateway format remains supported for other configured providers.

When AI is disabled or the provider is not configured, authenticated questions return HTTP 503; no local answer is generated and the question is not sent to an external provider. With a provider enabled, the API sends a question of at most 1,000 characters, up to eight recent turns, selected course context, and up to twelve course-resource metadata summaries. Detected email addresses, phone-like numbers, labelled IDs, credentials, and known account-name parts are redacted; this pattern-based filtering is incomplete, so students should still avoid sensitive information. The administrator status page reports configuration, not upstream availability; verify provider connectivity and privacy terms before enabling it.

### Vercel frontend

- `VITE_API_URL` — deployed API base URL.
- `VITE_GOOGLE_CLIENT_ID` — the same Google OAuth Web client ID configured on the API. Add the deployed frontend origin to its authorized JavaScript origins in Google Cloud Console.

### Expo native client

- `EXPO_PUBLIC_API_URL` — the healthy, HTTPS API origin used by native builds. Confirm `/api/health` reports a connected database before publishing a build. This value is bundled into the client and must not contain credentials.
- `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`, and `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` — public OAuth client IDs for the corresponding platforms. Add the Android package/SHA fingerprints and iOS bundle ID in Google Cloud Console, and include each ID in the API's allowed client IDs.

In development, the mobile app defaults to the local API; use `npm run dev:mobile:all` for the browser app and API together. Production/native builds require `EXPO_PUBLIC_API_URL` to point to a deployed, healthy API. The EAS preview profile is for internal distribution; the production profile is for store distribution. The project still needs an Expo project association and authenticated EAS build before an APK or store artifact can be generated.

The backend must be configured with production mode by the host/container. Do not copy secret values into this file, the repository, build arguments, or browser-visible variables.

## Deployment steps

1. Create or select the Supabase project and confirm Postgres access from the Node host. Use its session-pooler connection string for `DATABASE_URL`; configure SSL as required.
2. Deploy the repository's `Dockerfile` on the Node host. The image includes `supabase/migrations`; startup applies unapplied migrations, then starts the real API entry point. Do not run the legacy demo servers.
3. Add the Node API variables above in the host's secret/environment settings. Keep `AI_ENABLED` off unless both provider variables are configured. Set `CORS_ORIGIN` to the final Vercel origin, without a path.
4. Create Google OAuth clients in Google Cloud Console for web and the native platforms you will use. Configure the web origins, Android package/SHA fingerprints, and iOS bundle ID. To wire local values through PowerShell, run `.\scripts\configure-google-auth.ps1 -OpenGoogleConsole -WebOrigin http://localhost:5173`, then enter the public client IDs created in Google Cloud. The script updates ignored local environment files and never asks for a client secret. Configure the production Vercel and API-host variables separately as listed above. New users still need to enter their institution/programme and accept the privacy notice; existing password accounts are not automatically linked by email.
5. Deploy the repository to Vercel. Use the repository root, the existing `npm run build` build command, and `apps/web/dist` as the output directory.
6. Configure `VITE_API_URL` in the Vercel build environment, then redeploy so the built frontend targets the Node API.
7. Configure Resend with a verified sender and set `RESEND_API_KEY`, `RESET_EMAIL_FROM`, and `FRONTEND_URL` on the API host before enabling password recovery.
8. Confirm `GET /api/health` on the Node API returns `{"status":"ok","database":"connected"}`. A local JSON fallback or unreachable database is not a production success.
9. Test email signup, password recovery, Google signup/sign-in, course search, enrollment, group join, session enrollment, resource upload/report, and administrator access using synthetic accounts before inviting students.
10. Configure durable object storage before enabling production file sharing. The current upload handler writes to the API filesystem, which may be ephemeral on container hosts.

The web app is installable as a PWA from supported browsers. For a local presentation, run `npm run present:pwa` and open `http://localhost:4173`; this runs the production build with its service worker and the API. Browser installation requires a secure context; localhost is secure for local testing, and other devices require an HTTPS deployment. The Expo client includes native student workflows and an administrator console for workspace health, academic directory creation, AI-provider monitoring, users/roles, reports, and audit events. The native academic console supports URL resources; file-based academic uploads remain available only in the web dashboard. Google sign-in is unavailable until the platform OAuth client IDs are configured as described above. No store-signed Android release or hosted APK is implied by a local debug-key phone build.

## Local migration and seed

From the repository root, with local environment configuration present:

```powershell
npm run migrate
node --env-file=.env.local apps/api/scripts/seed.js
```

The seed is repeatable and labels every inserted catalogue/resource example as sample data. Do not run it against production unless the sample rows are intended. Never print `.env.local` or environment variable values in diagnostics.
