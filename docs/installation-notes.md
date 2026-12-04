# Local Android installation notes

The phone build uses the repository's Windows PowerShell script and a connected Android device with USB debugging enabled.

1. Start the local API and verify `GET http://127.0.0.1:4000/api/health`.
2. With a USB-connected phone, the build script now defaults to `http://127.0.0.1:4000` and configures `adb reverse tcp:4000 tcp:4000`. Without a connected phone, it retains the Wi-Fi API address fallback. Set `STUDYLINK_API_URL` to override either default.
3. Configure the Android SDK path and device authorization in the local environment.
4. Run `powershell -ExecutionPolicy Bypass -File .\build-phone.ps1` from the project root.
5. Confirm the script reports `BUILD SUCCESSFUL`, verifies the baked API URL and APK signature/architecture, installs, and launches the app.

This workflow creates a local debug build; it does not sign a release/store package. Do not configure production provider credentials in client code. AI provider settings belong only in the backend environment.

## Transport security

The local phone demonstration uses `http://127.0.0.1:4000` through `adb reverse tcp:4000 tcp:4000`. USB forwarding is a development convenience, not TLS; HTTP traffic is not encrypted at the application transport layer. Do not use this setup for production or sensitive network access. Production requires a hosted API origin using HTTPS with a valid TLS certificate, production CORS and secrets configured server-side, and a rebuild with `STUDYLINK_API_URL` set to that HTTPS origin. No hosted HTTPS origin was supplied or tested.
