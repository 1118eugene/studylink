# StudyLink

StudyLink helps students find course peers, organise study groups and sessions, and share academic resources. The repository is an npm-workspaces monorepo containing a Vite web frontend, an Expo mobile app, an Express API, and shared API contracts.

## Requirements

- Node.js 20.19+ or 22.12+
- npm
- PostgreSQL for persistent multi-user deployment (optional for local development)

## Architecture

- `apps/web`: React, TypeScript, and Vite frontend.
- `apps/mobile`: Expo / React Native application for native and web targets.
- `apps/api`: Express API, PostgreSQL/JSON data adapters, migrations, and API scripts.
- `packages/shared`: shared API contracts, moderation constants, and web/mobile study-assistant guidance and starter materials.
- `docs`: architecture, demos, workflow, and feature traceability.

The moderation workflow lets users report content and gives moderators and admins a queue to review reports and take action. Database support for reports and review workflows is in migrations `007_content_reports.sql` and `008_report_workflows.sql`.

Opening a learning resource records a persistent activity event. Student dashboards show personal 30-day material trends; administrator dashboards show aggregated student activity. Events are stored in PostgreSQL for deployments and in the retained local JSON state for development.

The card gallery is available at `/dev/cards` when running the web app in Vite development mode. Its route is omitted from production builds.

## Local development

Install dependencies at the repository root:

```bash
npm ci
npm run dev
```

The development launcher starts the API and web app on available local ports. To start them separately, use `npm run dev:api` and `npm run dev:web`. For the Expo browser app, run `npm run dev:mobile:all`; it starts both the API and mobile app, and Ctrl+C stops both. For a native simulator/device, run `npm run dev:mobile:native`. The individual `npm run dev:mobile:web` and `npm run dev:mobile` commands remain available when the API is already running.

For an installable web-app presentation, run `npm run present:pwa` and open `http://localhost:4173`. This builds the production PWA, starts it with the API, and stops both processes with Ctrl+C. In Chrome or Edge, choose the install icon in the address bar or the browser menu's **Install StudyLink** option. On iPhone/iPad, use Safari's **Share → Add to Home Screen**. For installation on another device, deploy the app over HTTPS; localhost installation only applies to the computer running the app.

The API uses its local JSON adapter when `DATABASE_URL` is not set. The adapter starts with synthetic demonstration courses, groups, sessions, and resources, then writes mutable state to `apps/api/backend/data.local.json` by default. This file is retained across local API restarts; set `STUDYLINK_DATA_PATH` to choose a different state file. The JSON adapter is for local development and tests, not production, backups, or concurrent use. For durable multi-user production, configure PostgreSQL and persistent upload storage on the deployed services.

Copy the environment examples for local app configuration as needed:

- `apps/api/.env.example` to `apps/api/.env`
- `apps/web/.env.example` to `apps/web/.env`
- `apps/mobile/.env.example` to `apps/mobile/.env`

For a mobile device, set `EXPO_PUBLIC_API_URL` to an API address reachable from that device; `localhost` only works when the API runs on the same device.

## Deployment

The app uses Supabase for PostgreSQL, Vercel for the static web frontend, and a Node host (the included Render Docker service is one option) for the Express API.

### Supabase setup

Create a Supabase PostgreSQL project and use its session-pooler connection string as the API host's `DATABASE_URL`. Set `PGSSLMODE` to require encrypted PostgreSQL connections. The API host applies the versioned files in `supabase/migrations` before starting the server.

### Vercel frontend and Node API

Connect the repository to Vercel with the repository root as the project root, `npm run build` as the build command, and `apps/web/dist` as the output directory. Set `VITE_API_URL` to the deployed Node API base URL so browser requests go directly to that service.

Deploy the included `Dockerfile` on a Node host such as Render. It applies database migrations and starts `apps/api/backend/server.js`. Configure the backend environment variables `DATABASE_URL`, `PGSSLMODE`, `AUTH_SECRET`, `CORS_ORIGIN`, `AI_ENABLED`, `AI_PROVIDER_URL`, and `AI_PROVIDER_KEY` on the Node host. Password recovery also needs `RESEND_API_KEY`, `RESET_EMAIL_FROM`, and `FRONTEND_URL` configured on that host. Configure only `VITE_API_URL` on Vercel. Set `CORS_ORIGIN` to the deployed Vercel origin.

Never set database credentials, `AUTH_SECRET`, or the AI provider key in a `VITE_` variable or in the frontend deployment. Keep local environment files out of version control.

For local development, run `.\scripts\setup-supabase-env.ps1` in PowerShell. It securely prompts for the Supabase PostgreSQL URL, generates an independent `AUTH_SECRET`, and writes ignored `.env.local`. Then run `npm run dev`.

Uploaded files currently use local filesystem storage. Vercel function storage is ephemeral, so configure durable Supabase Storage integration before relying on uploads in a deployed environment.

StudyLink has two mobile options: install the deployed website as a Progressive Web App from `/install`, or build the separate Expo React Native client in `apps/mobile` for native Android/iOS. The PWA is browser-installed and is not an APK. The Expo app has EAS preview/store profiles, but no signed APK or store release is currently published; native distribution requires an Expo project, a healthy configured API URL, and an authenticated EAS build. See [the mobile setup guide](./apps/mobile/README.md).

## Database migrations

Apply the current Supabase migrations from the repository root with:

```bash
npm run migrate
```

The command uses the configured `DATABASE_URL` and records applied filenames in `schema_migrations`. On the Render Docker service, migrations run before the API starts.
The standard API launch commands (`npm run dev`, `npm run dev:api`, and `npm start`) also apply pending migrations before starting whenever `DATABASE_URL` is configured. Without a database URL, the API keeps its existing local JSON fallback.

To insert the clearly marked synthetic sample courses and resources into a configured database, run:

```bash
node --env-file=.env.local apps/api/scripts/seed.js
```

The seed is safe to rerun and does not replace existing catalogue rows.

## Build and tests

```bash
npm run build
npm run typecheck
npm run test:api
```

`npm run test:api` runs the API integration suite against an isolated temporary JSON store; the test starts and stops its own local server and cleans up its temporary data and uploads. `npm test` runs the API tests, web build, and both client typechecks. `npm run build:mobile` exports the Expo app for web.
