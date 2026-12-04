# Current limitations and open risks

## AI provider

- The local API is healthy, but `.env.local` does not define `AI_ENABLED`, `AI_PROVIDER_URL`, `AI_PROVIDER_KEY`, or `AI_PROVIDER_MODEL`. No real provider traffic, provider-backed response quality, or provider-side privacy behavior has been tested.
- The gateway expects a `POST` to the configured endpoint with a Bearer key and a JSON request containing `model`, `system`, `course`, `resources`, `messages`, and `prompt`. It accepts `reply`, `output`, or OpenAI-style `choices[0].message.content`. A provider-specific adapter must be chosen only after the provider and its contract are known.
- Pattern-based redaction can miss identifiers, indirect personal details, or sensitive data in formats it does not recognize. Review provider retention/training/region terms before enabling it.

## Phone coverage, administrator screens, and report

- The complete requested Phase C phone flow was not walked. Existing screenshots/UIAutomator files cover selected screens only, not every screen/action, bottom scroll, backend status, or bounds check at both font scales.
- Native Users and roles, Audit log, and Report queue sections are implemented behind an administrator-only menu and call existing admin-protected endpoints. They have not been visually verified on-device with an administrator session; Figures 30–32 must not be presented as native device evidence yet.
- Administrator academic setup and AI-provider configuration remain web-only.
- The source report DOCX is not in this repository. `report-update-notes.md` identifies known stale passages and replacement text, but cannot provide an exhaustive exact-sentence inventory until the DOCX is supplied.
- The local Android debug build and one-device smoke checks do not certify store signing, iOS behavior, other devices/OS versions, or accessibility.

## Transport and production deployment

- The local phone demo uses `http://127.0.0.1:4000` over USB ADB reverse forwarding. This is not TLS-encrypted and is only suitable for a local development demonstration. Production requires a hosted HTTPS API with a valid TLS certificate and a rebuild against that HTTPS URL. No hosted HTTPS URL was supplied.
- Before production, configure durable upload storage, production secrets, HTTPS/CORS, backups, monitoring, and retention/deletion policies.

## Secret scan

- The working tree and Git index had no matches for common private-key, cloud access key, GitHub token, or API-key patterns, and no tracked keystore/private-key file paths were found.
- `.env.example` files are tracked templates. `.env.production` is also tracked but contains only the empty `VITE_API_PROXY_TARGET` and `VITE_API_BASE_URL` slots; no values are recorded here. `.env.local` has none of the four AI provider variable names. This is a targeted pattern scan, not a guarantee against every possible secret format.

## Dependency audit (current workspace)

`npm audit` reports 24 advisories: 4 low, 17 moderate, 3 high, 0 critical. Workspace-scoped production audits report 1 high in the API (`zod`), 23 in the mobile workspace (4 low, 17 moderate, 2 high), and 0 in the web workspace. The four low findings are in the mobile CLI dependency tree. The mobile non-dev dependency tree includes build/config packages, so this classification describes the installed dependency graph and does not mean every affected tool runs in the app process. Prior safe-fix attempts did not resolve the advisories; no `--force` or major-version upgrade was applied.

| Vulnerable package | Severity | Dependency scope | Risk / remediation status |
|---|---|---|---|
| `@expo/cli` | Moderate | Mobile non-dev dependency tree via Expo; also a direct dev dependency used for builds | Expo CLI/toolchain advisory; npm's suggested remediation is a major upgrade. |
| `@expo/config` | Moderate | Mobile non-dev dependency tree; build/config tooling, transitive | Vulnerable through config plugins, glob, deepmerge, and sucrase; remediation follows the Expo major toolchain update. |
| `@expo/config-plugins` | Moderate | Mobile non-dev dependency tree; build tooling, transitive | Includes glob/xcode advisory paths; update with a compatible Expo SDK/toolchain. |
| `@expo/fingerprint` | Moderate | Mobile non-dev dependency tree; build tooling, transitive | Glob/minimatch advisory path; no compatible update applied. |
| `@expo/metro-config` | Moderate | Mobile non-dev dependency tree; Metro build tooling, transitive | Includes vulnerable glob/minimatch/PostCSS versions; current suggested fix upgrades Expo CLI major. |
| `@expo/prebuild-config` | Moderate | Mobile non-dev dependency tree; Expo build tooling, transitive | npm reports a non-major fix, but the safe update attempt left the lockfile unchanged; verify compatible Expo patch before updating. |
| `@react-native-community/cli` | Low | Mobile dev-only CLI; direct dev dependency | npm's suggested fix is a breaking CLI major-version change. |
| `@react-native-community/cli-config` | Low | Mobile dev-only CLI tooling, transitive | Inherits the CLI/deepmerge advisory; update with the supported CLI toolchain. |
| `@react-native-community/cli-doctor` | Low | Mobile dev-only CLI tooling, transitive | npm reports a non-major fix, but the targeted update made no change; verify the Expo/RN-compatible release. |
| `deepmerge` | Low | Mobile non-dev dependency tree; Expo config/build tooling, transitive | Prototype-poisoning advisory; npm's suggested path is a breaking CLI/toolchain update. |
| `expo` | Moderate | Mobile non-dev dependency; direct framework dependency | Findings are transitive in the Expo CLI/config/autolinking tree; SDK 58 remediation is a major upgrade from the current SDK. |
| `expo-asset` | Moderate | Mobile non-dev dependency tree; runtime asset package, transitive | npm reports a non-major fix, but the targeted update made no change; verify the SDK-compatible patch. |
| `expo-auth-session` | Moderate | Mobile non-dev dependency; direct Google sign-in flow | Update with a compatible Expo SDK; keep the auth-session flow regression-tested. |
| `expo-constants` | Moderate | Mobile non-dev dependency tree; runtime configuration package, transitive | Expo config advisory path; suggested remediation requires a major Expo SDK change. |
| `expo-linking` | Moderate | Mobile non-dev dependency tree; auth-session redirect handling, transitive | Update with the compatible Expo SDK/toolchain. |
| `expo-modules-autolinking` | Moderate | Mobile non-dev dependency tree; native build tooling, transitive | Glob advisory path; update with the compatible Expo SDK/toolchain. |
| `glob` | Moderate | Mobile non-dev dependency tree; Expo/Metro build tooling, transitive | Cancellation-bypass advisory; current suggested Expo CLI remediation is a major upgrade. |
| `image-size` | High | Mobile non-dev dependency tree; Metro build tooling, transitive | Image parser denial-of-service advisories; npm reports a non-major fix, but the update attempt left it unchanged. Recheck the Metro-compatible patched release. |
| `minimatch` | Moderate | Mobile non-dev dependency tree; Expo/Metro build tooling, transitive | Potential globparts denial of service; suggested fix requires the major Expo CLI update. |
| `postcss` | High | Mobile non-dev dependency tree; Metro build tooling, transitive | CSS XSS/source-map file disclosure advisories in Expo Metro's older copy; suggested Expo CLI remediation is a major upgrade. The web production dependency audit is clean. |
| `sucrase` | Moderate | Mobile non-dev dependency tree; Expo build tooling, transitive | Inherits the glob advisory; update with the supported Expo toolchain. |
| `uuid` | Moderate | Mobile non-dev dependency tree; native build tooling, transitive | Bounds-check advisory through xcode; suggested fix follows the major Expo CLI update. |
| `xcode` | Moderate | Mobile non-dev dependency tree; native build tooling, transitive | Includes the vulnerable uuid dependency; update with the compatible Expo toolchain. |
| `zod` | High | API runtime dependency; direct dependency | Oversized constrained-collection memory-exhaustion advisory affects the current Zod 3 line; npm proposes Zod 4, a major compatibility change. |

No audit fix should be claimed until `npm audit` is rerun and reports the affected advisories removed. Keep the API `zod` upgrade isolated and test validation behavior before considering the major-version change.

## Evaluation

- Accessibility certification, the NFR1 80% participant usability target, agreed performance thresholds, iOS checks, and external penetration testing remain open.
- Pattern-based privacy filtering and synthetic mock-provider tests are not a substitute for provider-contract review or production privacy/legal review.
