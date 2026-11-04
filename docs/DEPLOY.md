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
- `CORS_ORIGIN` — the exact deployed Vercel origin.
- `AI_ENABLED` — set false until the provider is configured and verified.
- `AI_PROVIDER_URL` — provider endpoint used by the gateway.
- `AI_PROVIDER_KEY` — provider credential; backend only.
- `AI_PROVIDER_MODEL` — optional provider model identifier, sent as the `model` field when set.

When external AI is disabled or either provider setting is missing, students can still generate local course guidance; their prompts are not sent to a provider. With a provider enabled, the API sends the current question, up to eight recent chat turns, and up to twelve course-resource metadata summaries. It redacts known account names and email addresses, but students should still avoid including sensitive information. The administrator status page reports configuration, not upstream availability, so verify a real request after setting up the provider.

### Vercel frontend

- `VITE_API_URL` — deployed API base URL.

### Expo native client

- `EXPO_PUBLIC_API_URL` — the healthy, HTTPS API origin used by native builds. Confirm `/api/health` reports a connected database before publishing a build. This value is bundled into the client and must not contain credentials.

The mobile source has no default API URL because the former sample Vercel URL returned HTTP 500 from `/api/health`. Set the API URL in the local Expo environment for development and in the Expo/EAS build environment for remote builds. The EAS preview profile is for internal distribution; the production profile is for store distribution. The project still needs an Expo project association and authenticated EAS build before an APK or store artifact can be generated.

The backend must be configured with production mode by the host/container. Do not copy secret values into this file, the repository, build arguments, or browser-visible variables.

## Deployment steps

1. Create or select the Supabase project and confirm Postgres access from the Node host. Use its session-pooler connection string for `DATABASE_URL`; configure SSL as required.
2. Deploy the repository's `Dockerfile` on the Node host. The image includes `supabase/migrations`; startup applies unapplied migrations, then starts the real API entry point. Do not run the legacy demo servers.
3. Add the Node API variables above in the host's secret/environment settings. Keep `AI_ENABLED` off unless both provider variables are configured. Set `CORS_ORIGIN` to the final Vercel origin, without a path.
4. Deploy the repository to Vercel. Use the repository root, the existing `npm run build` build command, and `apps/web/dist` as the output directory.
5. Configure `VITE_API_URL` in the Vercel build environment, then redeploy so the built frontend targets the Node API.
6. Confirm `GET /api/health` on the Node API returns `{"status":"ok","database":"connected"}`. A local JSON fallback or unreachable database is not a production success.
7. Test signup, login, course search, enrollment, group join, session enrollment, resource upload/report, and administrator access using synthetic accounts before inviting students.
8. Configure durable object storage before enabling production file sharing. The current upload handler writes to the API filesystem, which may be ephemeral on container hosts.

The web app is installable as a PWA from supported browsers. The separate Expo client implements the current student mobile workflows; administrator tools remain in the web dashboard, and mobile resource upload is not offered. No signed Android APK or store release is currently built or hosted. Do not describe the PWA as an APK or distribute an unsigned native build.

## Local migration and seed

From the repository root, with local environment configuration present:

```powershell
npm run migrate
node --env-file=.env.local apps/api/scripts/seed.js
```

The seed is repeatable and labels every inserted catalogue/resource example as sample data. Do not run it against production unless the sample rows are intended. Never print `.env.local` or environment variable values in diagnostics.
