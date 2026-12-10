# StudyLink Mobile

The mobile contribution is an Expo React Native application that uses the shared StudyLink API. It is a separate native Android/iOS client, not just the Vite website, and can also run in a browser.

## Setup

```bash
npm install
npm run dev:mobile:all
```

`npm run dev:mobile:all` starts the API and Expo browser app together; press Ctrl+C to stop both. For a native simulator/device, use `npm run dev:mobile:native`. In development, the app uses the local API at port 4000 by default: `localhost` for web and iOS Simulator, and `10.0.2.2` for the Android emulator. For a physical device, set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env` to the API host reachable from that device (for example, the development computer's LAN IP) or use an HTTPS deployment. The local JSON store reports `{"status":"degraded","database":"local-fallback"}` from `/api/health`; a configured database should report `{"status":"ok","database":"connected"}`. Local JSON data persists across API restarts but is not a production database or backup. Do not put database credentials, `AUTH_SECRET`, or user passwords in this file. Production builds still require an explicit `EXPO_PUBLIC_API_URL` and a deployed persistent API/database.

Metro resolves native dependencies from the mobile workspace before the workspace root and disables hierarchical lookup. This keeps React Native and navigation on the mobile app's single React version instead of mixing it with the web workspace's React copy. On Windows, Metro uses one worker to reduce file-watcher and memory pressure during native builds.

Android builds are native React Native APKs, separate from the browser-based PWA. To build for the Android emulator, set `EXPO_PUBLIC_API_URL=http://10.0.2.2:4000` and run `.\gradlew.bat clean assembleRelease` from `apps/mobile/android`. For a real Android phone, use the computer's reachable LAN address or a deployed HTTPS API instead. Release signing credentials are supplied with `STUDYLINK_RELEASE_KEYSTORE`, `STUDYLINK_RELEASE_PASSWORD`, and optionally `STUDYLINK_RELEASE_KEY_ALIAS`; keep the keystore and its password outside the repository and back up both securely. The EAS `preview` profile is configured for internal distribution and `production` for store distribution; remote EAS builds also require an Expo project association and authenticated EAS account.

### Android emulator Fast Refresh

Install the debug app once; it loads JavaScript from Metro, so normal source edits refresh without restarting Android Studio or rebuilding the APK. Keep the local API running and set `EXPO_PUBLIC_API_URL=http://10.0.2.2:4000` in the ignored `apps/mobile/.env.local` file. From the workspace root, run:

```powershell
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:PATH = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:PATH"
.\apps\mobile\android\gradlew.bat -p .\apps\mobile\android assembleDebug -PnewArchEnabled=false
adb -s emulator-5554 install -r .\apps\mobile\android\app\build\outputs\apk\debug\app-debug.apk
adb -s emulator-5554 reverse tcp:8081 tcp:8081
npm run dev:mobile
```

Use the serial for the intended emulator/device with every install and reverse command; this avoids ambiguous targeting when a phone and emulator are connected together. Leave Metro running while editing. Fast Refresh applies JavaScript and style changes; native dependency or Android configuration changes still require a new debug build.

The APK installed by `build-phone.ps1` is a standalone native app and does not need USB, Expo Go, or Metro to run. Its API URL is selected from `STUDYLINK_API_URL`, then `EXPO_PUBLIC_API_URL`, then `apps/mobile/.env`; set one to a deployed HTTPS API for use away from the development computer. If none is configured, the script uses the computer's Wi-Fi address for a local API, which requires the phone and computer to remain on the same network and the API server to stay running.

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

Mobile users can browse, save, and share resources, including HTTPS links and file uploads up to 5 MiB (PDF, text/Markdown, Word, PowerPoint, PNG, JPEG, or WebP). Uploaded files are opened through the device's share sheet so the user can choose a compatible viewer. Hosted deployments still need durable storage and an explicit private-resource access policy.

## Verification

From the workspace root, run `npm run typecheck --workspace @studylink/mobile` or run the full `npm test` suite. Use `npm run build:mobile` to export the Expo app for web.
