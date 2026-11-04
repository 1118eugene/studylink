# StudyLink Mobile

The mobile contribution is an Expo React Native application that uses the shared StudyLink API. It is a separate native Android/iOS client, not just the Vite website, and can also run in a browser.

## Setup

```bash
cd apps/mobile
cd ../..
npm install
copy .env.example .env
npm run dev:mobile
```

The app intentionally has no default API host. Configure `EXPO_PUBLIC_API_URL` to the healthy StudyLink API origin before running or building it; verify that `<API origin>/api/health` returns `{"status":"ok","database":"connected"}`. For a physical device, use an HTTPS deployment or the development computer's LAN IP instead of `localhost`. Do not put database credentials, `AUTH_SECRET`, or user passwords in this file. To run in a browser from the workspace root, use `npm run dev:mobile:web`.

The EAS `preview` profile in `eas.json` is configured for internal distribution and the `production` profile for store distribution. Creating an installable Android package still requires associating this app with an Expo project, setting the API URL in the build environment, and running an authenticated EAS build. No signed APK is currently published. The browser-based PWA is a separate install option and does not create an APK.

## Implemented mobile flow

- secure token persistence with Expo SecureStore;
- startup session validation through `/api/auth/me`;
- login, registration, logout, and protected navigation;
- dashboard backed by real courses, groups, sessions, and resources;
- dashboard sections that continue independently when one API request fails;
- study-group listing, details, metadata, enrollment, creation, leaving, and owner/admin deletion;
- session listing, details, agenda/preparation/attendance metadata, RSVP/cancellation, and creation;
- academic browsing from schools to programs to courses and course resources;
- resource search, detail metadata, external opening, and library saving;
- profile editing, preferences, data export, account deletion, and saved-resource listing;
- loading, empty, retry, network, and API error states;
- pull-to-refresh on list/dashboard screens.

## Backend reuse and known limitations

Activity and moderation notifications are loaded from the authenticated API and can be configured through profile preferences. Push delivery is not included. The API can be run with PostgreSQL or its local JSON development store.

Mobile users can browse resources and save them to their library; resource upload is not currently offered in the mobile interface. The API upload endpoint validates supported extensions and a 5 MiB file limit, but hosted deployments still need durable storage and an explicit private-resource access policy.

## Verification

From the workspace root, run `npm run typecheck --workspace @studylink/mobile` or run the full `npm test` suite. Use `npm run build:mobile` to export the Expo app for web.
